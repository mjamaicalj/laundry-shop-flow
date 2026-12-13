import { randomUUID } from 'node:crypto';
import { getPool } from '../db/connection.js';

// =========================================
// PAYMENT ERROR HANDLER
// =========================================

function paymentError(message, status = 400) {
    const error = new Error(message);
    error.status = status;
    return error;
}

// =========================================
// VALIDATE ORDER ID
// =========================================

function validateOrderId(value) {

    const id = Number(value);

    if (
        !Number.isInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {
        throw paymentError('Invalid order ID.');
    }

    return id;
}

// =========================================
// MONEY CONVERSION
// =========================================

function toCents(value) {

    const text = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        throw paymentError('Invalid monetary value.');
    }

    const cents = Math.round(Number(text) * 100);

    if (!Number.isSafeInteger(cents)) {
        throw paymentError('Invalid monetary amount.');
    }

    return cents;
}

// =========================================
// CALCULATE PAYMENT BALANCE
// =========================================

export function calculatePaymentBalance(
    totalPrice,
    payments = []
) {

    const totalCents = toCents(totalPrice);

    const paidCents = payments
        .filter(payment =>
            payment.payment_status === 'paid'
        )
        .reduce(
            (sum, payment) =>
                sum + toCents(payment.amount),
            0
        );

    const balanceCents = Math.max(
        totalCents - paidCents,
        0
    );

    let status = 'unpaid';

    if (balanceCents === 0) {
        status = 'paid';
    } else if (paidCents > 0) {
        status = 'partially_paid';
    } else if (
        payments.some(payment =>
            payment.payment_status === 'pending'
        )
    ) {
        status = 'pending';
    }

    return {
        total_amount: totalCents / 100,
        paid_amount: paidCents / 100,
        balance: balanceCents / 100,
        payment_status: status
    };
}

// =========================================
// RETRIEVE ORDER PAYMENTS
// =========================================

async function findPayments(client, orderId) {

    const result = await client.query(`
        SELECT
            id,
            order_id,
            amount,
            payment_method,
            payment_status,
            reference_number,
            is_test_mode,
            paid_at,
            created_at
        FROM payments
        WHERE order_id = $1
        ORDER BY created_at DESC, id DESC
    `, [orderId]);

    return result.rows;
}

// =========================================
// VIEW PAYMENT SUMMARY
// =========================================

export async function getPaymentSummary(
    user,
    orderId
) {

    if (
        !user ||
        !['owner', 'staff', 'customer'].includes(user.role)
    ) {
        throw paymentError('Access denied.', 403);
    }

    const id = validateOrderId(orderId);

    const customerId =
        user.role === 'customer' ? user.id : null;

    const pool = getPool();

    const result = await pool.query(`
        SELECT
            id,
            customer_id,
            claim_number,
            weight,
            rate_per_kg,
            additional_fee,
            delivery_method,
            delivery_fee,
            total_price,
            status
        FROM orders
        WHERE id = $1
        AND (
            $2::integer IS NULL
            OR customer_id = $2
        )
    `, [id, customerId]);

    if (result.rowCount === 0) {
        throw paymentError('Order not found.', 404);
    }

    const order = result.rows[0];

    const payments = await findPayments(pool, id);

    return {
        order_id: order.id,
        claim_number: order.claim_number,
        laundry_status: order.status,
        delivery_method: order.delivery_method || 'self_pickup',
        delivery_fee: Number(order.delivery_fee || 0),
        additional_fee: Number(order.additional_fee || 0),
        ...calculatePaymentBalance(
            order.total_price,
            payments
        ),
        payments
    };
}

// =========================================
// RECORD CASH PAYMENT
// =========================================

export async function recordCashPayment(
    user,
    orderId
) {

    if (
        !user ||
        !['owner', 'staff'].includes(user.role)
    ) {
        throw paymentError('Access denied.', 403);
    }

    const id = validateOrderId(orderId);

    const pool = getPool();

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        // Lock the order to prevent simultaneous payments.

        const result = await client.query(`
            SELECT
                id,
                claim_number,
                total_price,
                status
            FROM orders
            WHERE id = $1
            FOR UPDATE
        `, [id]);

        if (result.rowCount === 0) {
            throw paymentError('Order not found.', 404);
        }

        const order = result.rows[0];

        const payments = await findPayments(
            client,
            id
        );

        const summary = calculatePaymentBalance(
            order.total_price,
            payments
        );

        if (summary.balance <= 0) {

            throw paymentError(
                'This order is already fully paid.',
                409
            );
        }

        if (order.status === 'claimed') {

            throw paymentError(
                'This laundry order has already been claimed.',
                409
            );
        }

        // Do not accept cash while an online payment
        // is still awaiting confirmation.

        const pendingOnlinePayment = payments.some(
    payment =>
        ['gcash', 'online'].includes(payment.payment_method) &&
        payment.payment_status === 'pending'
);

if (pendingOnlinePayment) {

    throw paymentError(
        'An online payment is still pending.',
        409
    );
}

        // Replace previous unpaid cash placeholders.
        // Preserve the original payment history.

        await client.query(`
            UPDATE payments
            SET payment_status = 'cancelled'
            WHERE order_id = $1
            AND payment_method = 'cash'
            AND payment_status = 'pending'
        `, [id]);

        const reference =
            `CASH-${randomUUID().toUpperCase()}`;

        const amount = summary.balance.toFixed(2);

        const paymentResult = await client.query(`
            INSERT INTO payments (
                order_id,
                amount,
                payment_method,
                payment_status,
                reference_number,
                is_test_mode,
                paid_at
            )
            VALUES (
                $1,
                $2,
                'cash',
                'paid',
                $3,
                FALSE,
                CURRENT_TIMESTAMP
            )
            RETURNING *
        `, [id, amount, reference]);

        const payment = paymentResult.rows[0];

        const updatedPayments = await findPayments(
            client,
            id
        );

        const updatedSummary = calculatePaymentBalance(
            order.total_price,
            updatedPayments
        );

        await client.query('COMMIT');

        return {
            payment,
            summary: updatedSummary
        };

    } catch (error) {

        await client.query('ROLLBACK');

        throw error;

    } finally {

        client.release();
    }
}
