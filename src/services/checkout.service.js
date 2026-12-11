
import { randomUUID } from 'node:crypto';

import { getPool } from '../db/connection.js';

import {
    calculatePaymentBalance
} from './payments.service.js';

import {
    hitpayService
} from './hitpay.service.js';

import {
    synchronizeHitPayPayment
} from './hitpay-webhook.service.js';

// =========================================
// ERROR HANDLER
// =========================================

function checkoutError(message, status = 400) {
    const error = new Error(message);
    error.status = status;
    return error;
}

// =========================================
// CREATE CUSTOMER ONLINE CHECKOUT
// =========================================

export async function createOnlineCheckout(user, orderId) {

    if (!user || user.role !== 'customer') {
        throw checkoutError('Access denied.', 403);
    }

    const id = Number(orderId);

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {
        throw checkoutError('Invalid order ID.');
    }

    // Allow sandbox payments only.

    if (
        process.env.HITPAY_MODE !== 'sandbox' ||
        process.env.HITPAY_CHECKOUT_ENABLED !== 'true' ||
        process.env.HITPAY_BASE_URL !==
            'https://api.sandbox.hit-pay.com' ||
        !process.env.HITPAY_API_KEY ||
        !process.env.HITPAY_SALT
    ) {
        throw checkoutError(
            'Sandbox checkout is unavailable.',
            503
        );
    }
const pool = getPool();

// Verify existing HitPay requests before reusing checkout.

const existing = await pool.query(`
    SELECT p.provider_request_id
    FROM payments p
    JOIN orders o ON o.id = p.order_id
    WHERE p.order_id = $1
    AND o.customer_id = $2
    AND p.provider = 'HitPay'
    AND p.is_test_mode = TRUE
    AND p.payment_method = 'online'
    AND p.payment_status = 'pending'
    AND p.provider_request_id IS NOT NULL
`, [id, user.id]);

for (const payment of existing.rows) {

    const remote = await hitpayService.getPaymentRequest(
        payment.provider_request_id
    );

    if (remote.status === 'expired') {

        const uncertainPayment = (remote.payments ?? []).some(
            p => ![
                'requires_payment_method',
                'failed',
                'cancelled',
                'canceled',
                'expired'
            ].includes(p.status)
        );

        if (uncertainPayment) {
            throw checkoutError(
                'Previous payment requires verification.',
                409
            );
        }

        await synchronizeHitPayPayment(
            payment.provider_request_id
        );

    } else if (remote.status === 'completed') {

        await synchronizeHitPayPayment(
            payment.provider_request_id
        );
    }
}

const client = await pool.connect();

    let reservation;

    try {

        await client.query('BEGIN');

        // Verify ownership and lock the order.

        const orderResult = await client.query(`
            SELECT
                id,
                customer_id,
                claim_number,
                total_price,
                status
            FROM orders
            WHERE id = $1
            AND customer_id = $2
            FOR UPDATE
        `, [id, user.id]);

        if (orderResult.rowCount === 0) {
            throw checkoutError(
                'Order not found.',
                404
            );
        }

        const order = orderResult.rows[0];

        if (order.status === 'claimed') {
            throw checkoutError(
                'This laundry order has already been claimed.',
                409
            );
        }

        // Calculate the outstanding balance.

        const paymentResult = await client.query(`
            SELECT *
            FROM payments
            WHERE order_id = $1
            ORDER BY id DESC
        `, [id]);

        const payments = paymentResult.rows;

        const summary = calculatePaymentBalance(
            order.total_price,
            payments
        );

        if (summary.balance <= 0) {
            throw checkoutError(
                'This order is already fully paid.',
                409
            );
        }

        if (summary.balance <= 0.30) {
            throw checkoutError(
                'Payment amount is below the checkout limit.',
                400
            );
        }

        // Prevent duplicate pending online payments.

        const pendingPayments = payments.filter(
            payment =>
                ['gcash', 'online'].includes(
                    payment.payment_method
                ) &&
                payment.payment_status === 'pending'
        );

        if (pendingPayments.length > 0) {

            const pending = pendingPayments[0];

            if (
                pendingPayments.length === 1 &&
                pending.provider === 'HitPay' &&
                pending.provider_request_id &&
                pending.checkout_url
            ) {

                await client.query('COMMIT');

                return {
                    payment_id: pending.id,
                    reference_number:
                        pending.reference_number,
                    checkout_url:
                        pending.checkout_url,
                    amount: pending.amount,
                    currency: 'PHP',
                    payment_status: 'pending',
                    is_test_mode: true,
                    reused: true
                };
            }

            throw checkoutError(
                'An online payment is awaiting verification. Please contact the shop.',
                409
            );
        }

        const reference =
            `HITPAY-${randomUUID().toUpperCase()}`;

        const amount =
            summary.balance.toFixed(2);

        // Reserve the payment before contacting HitPay.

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
        `, [id, amount, reference]);

        reservation = insertResult.rows[0];

        await client.query('COMMIT');

    } catch (error) {

        await client.query('ROLLBACK');

        throw error;

    } finally {

        client.release();
    }

    // =====================================
    // CREATE HITPAY SANDBOX CHECKOUT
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
            AND provider_request_id IS NULL
            RETURNING *
        `, [
            checkout.provider_request_id,
            checkout.checkout_url,
            reservation.id
        ]);

        if (result.rowCount !== 1) {
            throw checkoutError(
                'Payment request requires verification.',
                503
            );
        }

        const payment = result.rows[0];

        return {
            payment_id: payment.id,
            reference_number:
                payment.reference_number,
            checkout_url:
                payment.checkout_url,
            amount: payment.amount,
            currency: 'PHP',
            payment_status:
                payment.payment_status,
            is_test_mode: true,
            reused: false
        };

    } catch (error) {

        // Retain the pending record until verified.
        // Prevent duplicate payment requests.

        console.error(
    'HitPay checkout requires verification:',
    {
        paymentId: reservation.id,
        status: error.status || 500,
        message: error.message
    }
);

        throw checkoutError(
            'Payment request could not be confirmed. Please contact the shop before retrying.',
            503
        );
    }
}
