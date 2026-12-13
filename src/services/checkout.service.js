import { randomUUID } from 'node:crypto';

import { getPool } from '../db/connection.js';

import {
    calculatePaymentBalance
} from './payments.service.js';

import {
    hitpayService,
    checkMatch,
    sandboxUrl
} from './hitpay.service.js';

import {
    synchronizeHitPayPayment
} from './hitpay-webhook.service.js';

// =========================================
// ERROR HANDLER
// =========================================

function fail(message, status = 409) {

    const error = new Error(message);

    error.status = status;

    throw error;
}

function hold() {

    fail(
        'An online payment is awaiting verification. Please contact the shop.'
    );
}

// =========================================
// FORMAT CHECKOUT RESPONSE
// =========================================

function checkoutResult(payment, reused) {

    return {

        payment_id: payment.id,

        reference_number:
            payment.reference_number,

        checkout_url:
            sandboxUrl(payment.checkout_url),

        amount: payment.amount,

        currency: 'PHP',

        payment_status: 'pending',

        is_test_mode: true,

        reused
    };
}

// =========================================
// PAYMENT VALIDATION
// =========================================

function isPending(payment) {

    return (
        ['online', 'gcash'].includes(
            payment.payment_method
        ) &&
        payment.payment_status === 'pending'
    );
}

function isEligible(payment) {

    return (
        payment.provider === 'HitPay' &&
        payment.is_test_mode === true &&
        payment.payment_method === 'online'
    );
}

// =========================================
// CREATE CUSTOMER ONLINE CHECKOUT
// =========================================

export async function createOnlineCheckout(
    user,
    orderId
) {

    if (!user || user.role !== 'customer') {

        fail('Access denied.', 403);
    }

    const id = Number(orderId);

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {

        fail('Invalid order ID.', 400);
    }

    // Sandbox only.

    if (
        process.env.HITPAY_MODE !== 'sandbox' ||

        process.env.HITPAY_CHECKOUT_ENABLED
            !== 'true' ||

        process.env.HITPAY_BASE_URL !==
            'https://api.sandbox.hit-pay.com' ||

        !process.env.HITPAY_API_KEY ||
        !process.env.HITPAY_SALT
    ) {

        fail(
            'Sandbox checkout is unavailable.',
            503
        );
    }

    const pool = getPool();

    // =====================================
    // FIND EXISTING PENDING PAYMENT
    // =====================================

    const existing = await pool.query(`
        SELECT p.*
        FROM payments p
        JOIN orders o
            ON o.id = p.order_id
        WHERE p.order_id = $1
        AND o.customer_id = $2
        AND p.payment_status = 'pending'
        AND p.payment_method IN ('online', 'gcash')
    `, [id, user.id]);

    const prior = existing.rows[0];

    let verified;

    // =====================================
    // RECOVER EXISTING HITPAY CHECKOUT
    // =====================================

    if (prior) {

        if (
            existing.rows.length !== 1 ||
            !isEligible(prior)
        ) {

            hold();
        }

        let remote;

        try {

            if (prior.provider_request_id) {

                remote =
                    await hitpayService.getPaymentRequest(
                        prior.provider_request_id
                    );

            } else {

                // Recover using the existing
                // LaundryShopFlow reference.

                remote =
                    await hitpayService.findByReference(
                        prior.reference_number
                    );
            }

            checkMatch(remote, prior);

        } catch (error) {

            console.error(
                'HitPay recovery:',
                prior.id,
                error.code || error.name
            );

            hold();
        }

        if (
            ![
                'pending',
                'completed',
                'expired'
            ].includes(remote.status)
        ) {

            hold();
        }

        // Prevent duplicate payment attempts.

        if (
            remote.status !== 'completed' &&
            remote.payments !== undefined
        ) {

            if (!Array.isArray(remote.payments)) {

                hold();
            }

            const uncertainPayment =
                remote.payments.some(
                    payment =>
                        ![
                            'requires_payment_method',
                            'failed',
                            'cancelled',
                            'canceled',
                            'expired'
                        ].includes(payment?.status)
                );

            if (uncertainPayment) {

                hold();
            }
        }

        const checkoutUrl =
            remote.status === 'pending'
                ? sandboxUrl(remote.url)
                : null;

        // Restore missing request ID and URL.

        const saved = await pool.query(`
            UPDATE payments
            SET
                provider_request_id = $1,
                checkout_url = $2
            WHERE id = $3
            AND order_id = $4
            AND reference_number = $5
            AND amount = $6
            AND provider = 'HitPay'
            AND is_test_mode = TRUE
            AND payment_method = 'online'
            AND payment_status = 'pending'
            AND (
                provider_request_id IS NULL
                OR provider_request_id = $1
            )
            RETURNING id
        `, [
            remote.id,
            checkoutUrl,
            prior.id,
            id,
            prior.reference_number,
            prior.amount
        ]);

        if (saved.rowCount !== 1) {

            hold();
        }

        // Resume an active checkout.

        if (remote.status === 'pending') {

            verified = {
                id: remote.id,
                url: checkoutUrl
            };

        } else {

            // Synchronize completed or
            // expired payment requests.

            await synchronizeHitPayPayment(
                remote.id
            );

            if (remote.status === 'completed') {

                fail(
                    'Payment received by HitPay. Refresh your order to check its status.'
                );
            }
        }
    }

    // =====================================
    // DATABASE TRANSACTION
    // =====================================

    const client = await pool.connect();

    let reservation;

    try {

        await client.query('BEGIN');

        // Verify ownership and lock order.

        const orderResult = await client.query(`
            SELECT *
            FROM orders
            WHERE id = $1
            AND customer_id = $2
            FOR UPDATE
        `, [id, user.id]);

        const order = orderResult.rows[0];

        if (!order) {

            fail('Order not found.', 404);
        }

        if (order.status === 'claimed') {

            fail(
                'This laundry order has already been claimed.'
            );
        }

        // =================================
        // CALCULATE OUTSTANDING BALANCE
        // =================================

        const paymentResult = await client.query(`
            SELECT *
            FROM payments
            WHERE order_id = $1
            ORDER BY id DESC
            FOR UPDATE
        `, [id]);

        const payments = paymentResult.rows;

        const summary = calculatePaymentBalance(
            order.total_price,
            payments
        );

        const balance = summary.balance;

        if (balance <= 0) {

            fail(
                'This order is already fully paid.'
            );
        }

        if (
            !Number.isFinite(balance) ||
            balance <= 0.30 ||
            balance > 999999999.99
        ) {

            fail(
                'Payment amount outside checkout limits.',
                400
            );
        }

        // =================================
        // PREVENT DUPLICATE PAYMENTS
        // =================================

        const active =
            payments.filter(isPending);

        if (active.length > 0 || verified) {

            const payment = active[0];

            if (
                !verified ||

                active.length !== 1 ||

                !isEligible(payment) ||

                payment.id !== prior.id ||

                payment.reference_number !==
                    prior.reference_number ||

                payment.provider_request_id !==
                    verified.id ||

                payment.checkout_url !==
                    verified.url ||

                Number(payment.amount) !==
                    Number(balance.toFixed(2))
            ) {

                hold();
            }

            await client.query('COMMIT');

            return checkoutResult(
                payment,
                true
            );
        }

        // =================================
        // CREATE NEW PAYMENT RESERVATION
        // =================================

        const reference =
            `HITPAY-${randomUUID().toUpperCase()}`;

        const amount = balance.toFixed(2);

        const insertResult = await client.query(`
            INSERT INTO payments (
                order_id,
                amount,
                payment_method,
                payment_status,
                reference_number,
                is_test_mode,
                provider
            )
            VALUES (
                $1,
                $2,
                'online',
                'pending',
                $3,
                TRUE,
                'HitPay'
            )
            RETURNING *
        `, [
            id,
            amount,
            reference
        ]);

        reservation = insertResult.rows[0];

        await client.query('COMMIT');

    } catch (error) {

        await client.query('ROLLBACK');

        throw error;

    } finally {

        client.release();
    }

    // =====================================
    // CREATE NEW HITPAY SANDBOX CHECKOUT
    // =====================================

    try {

        const checkout =
            await hitpayService.createCheckout({

                amount: reservation.amount,

                referenceNumber:
                    reservation.reference_number
            });

        const result = await pool.query(`
            UPDATE payments
            SET
                provider_request_id = $1,
                checkout_url = $2
            WHERE id = $3
            AND provider = 'HitPay'
            AND payment_status = 'pending'
            AND is_test_mode = TRUE
            AND provider_request_id IS NULL
            AND reference_number = $4
            AND amount = $5
            RETURNING *
        `, [
            checkout.provider_request_id,
            checkout.checkout_url,
            reservation.id,
            reservation.reference_number,
            reservation.amount
        ]);

        if (result.rowCount !== 1) {

            hold();
        }

        return checkoutResult(
            result.rows[0],
            false
        );

    } catch (error) {

        console.error(
            'HitPay checkout requires verification:',
            reservation.id,
            error.code || error.name
        );

        fail(
            'Checkout could not be confirmed. Refresh and use Pay Online to check the existing request.',
            503
        );
    }
}