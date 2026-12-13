
import { getPool } from '../db/connection.js';

import { hitpayService } from './hitpay.service.js';

function webhookError(message, status = 400) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function toCents(value, fromHitPay = false) {

    const raw = String(value ?? '').trim();

    const grouped =
        /^\d{1,3}(?:,\d{3})+\.\d{2}0*$/.test(raw);

    const text =
        fromHitPay && grouped
            ? raw.replaceAll(',', '')
            : raw;

    const match =
        /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(text);

    if (!match) {

        throw webhookError(
            'Invalid payment amount.'
        );
    }

    const cents =
        Number(match[1]) * 100 +
        Number(
            (match[2] || '').padEnd(2, '0')
        );

    if (!Number.isSafeInteger(cents)) {

        throw webhookError(
            'Invalid payment amount.'
        );
    }

    return cents;
}

// =========================================
// VERIFY PAYMENT WITH HITPAY
// =========================================

export async function synchronizeHitPayPayment(requestId) {

    if (
        process.env.HITPAY_MODE !== 'sandbox' ||
        process.env.HITPAY_BASE_URL !==
            'https://api.sandbox.hit-pay.com'
    ) {
        throw webhookError(
            'Only sandbox payments are allowed.',
            503
        );
    }

    // Retrieve the authoritative payment result.

    const remote =
        await hitpayService.getPaymentRequest(requestId);

    const pool = getPool();

    const lookup = await pool.query(`
        SELECT id, order_id
        FROM payments
        WHERE provider = 'HitPay'
        AND payment_method = 'online'
        AND is_test_mode = TRUE
        AND (
            provider_request_id = $1
            OR (
                provider_request_id IS NULL
                AND reference_number = $2
            )
        )
    `, [
        requestId,
        remote.reference_number
    ]);

    // Ignore unrelated sandbox transactions.

    if (lookup.rowCount === 0) {

        return {
            status: 'ignored'
        };
    }

    if (lookup.rowCount !== 1) {
        throw webhookError(
            'Payment reference conflict.',
            409
        );
    }

    const matched = lookup.rows[0];

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        // Use the same order lock as cash payments
        // and laundry release validation.

        const orderResult = await client.query(`
            SELECT id, total_price
            FROM orders
            WHERE id = $1
            FOR UPDATE
        `, [matched.order_id]);

        if (orderResult.rowCount !== 1) {
            throw webhookError('Order not found.', 404);
        }

        const result = await client.query(`
            SELECT *
            FROM payments
            WHERE id = $1
            FOR UPDATE
        `, [matched.id]);

        if (result.rowCount !== 1) {
            throw webhookError('Payment not found.', 404);
        }

        const payment = result.rows[0];

        // Validate provider, reference and amount.

        if (
            payment.provider !== 'HitPay' ||
            payment.payment_method !== 'online' ||
            payment.is_test_mode !== true ||
            remote.id !== requestId ||
            (
                payment.provider_request_id &&
                payment.provider_request_id !== requestId
            ) ||
            remote.reference_number !==
                payment.reference_number ||
            String(remote.currency).toUpperCase() !== 'PHP' ||
            toCents(remote.amount, true) !== toCents(payment.amount)
        ) {
            throw webhookError(
                'Payment verification mismatch.',
                409
            );
        }

        // Duplicate webhooks must not record
        // the same payment more than once.

        if (payment.payment_status === 'paid') {

            await client.query('COMMIT');

            return {
                status: 'paid',
                duplicate: true
            };
        }

        let nextStatus;
        let providerPaymentId = null;
        let providerMethod = null;

        // =================================
        // SUCCESSFUL PAYMENT
        // =================================

        if (remote.status === 'completed') {

            if (payment.payment_status !== 'pending') {
                throw webhookError(
                    'Payment requires manual reconciliation.',
                    409
                );
            }

            const successfulPayments =
                (Array.isArray(remote.payments)
                    ? remote.payments
                    : []
                ).filter(item =>
                    item.status === 'succeeded'
                );

            if (successfulPayments.length !== 1) {
                throw webhookError(
                    'Successful payment details could not be verified.',
                    409
                );
            }

            const confirmed = successfulPayments[0];

            if (
                typeof confirmed.id !== 'string' ||
                !confirmed.id ||
                confirmed.id.length > 150 ||
                String(confirmed.currency)
                    .toUpperCase() !== 'PHP' ||
                toCents(confirmed.amount, true) !==
                    toCents(payment.amount)
            ) {
                throw webhookError(
                    'Confirmed transaction does not match.',
                    409
                );
            }

            const paidResult = await client.query(`
                SELECT COALESCE(SUM(amount), 0) AS total
                FROM payments
                WHERE order_id = $1
                AND payment_status = 'paid'
                AND id <> $2
            `, [
                payment.order_id,
                payment.id
            ]);

            const paidCents =
                toCents(paidResult.rows[0].total);

            const orderCents =
                toCents(orderResult.rows[0].total_price);

            if (
                paidCents + toCents(payment.amount) >
                orderCents
            ) {
                throw webhookError(
                    'Payment exceeds the remaining balance.',
                    409
                );
            }

            nextStatus = 'paid';

            providerPaymentId = confirmed.id;

            providerMethod =
                typeof confirmed.payment_type === 'string'
                    ? confirmed.payment_type.slice(0, 50)
                    : null;

        } else if (remote.status === 'failed') {

            nextStatus = 'failed';

        } else if (
            ['expired', 'canceled', 'inactive']
                .includes(remote.status)
        ) {

            nextStatus = 'cancelled';

        } else if (remote.status === 'pending') {

            await client.query('COMMIT');

            return {
                status: 'pending'
            };

        } else {

            throw webhookError(
                'Unrecognized provider payment status.',
                502
            );
        }

        // Do not overwrite an existing terminal record.

        if (payment.payment_status !== 'pending') {

            await client.query('COMMIT');

            return {
                status: payment.payment_status,
                duplicate: true
            };
        }

        // =================================
        // UPDATE VERIFIED PAYMENT RECORD
        // =================================

        await client.query(`
            UPDATE payments
            SET
                payment_status = $1::varchar,
                provider_request_id = $2,
                provider_payment_id = $3,
                provider_method = $4,
                paid_at = CASE
                    WHEN $1::varchar = 'paid'
                    THEN CURRENT_TIMESTAMP
                    ELSE paid_at
                END
            WHERE id = $5
        `, [
            nextStatus,
            requestId,
            providerPaymentId,
            providerMethod,
            payment.id
        ]);

        await client.query('COMMIT');

        return {
            payment_id: payment.id,
            status: nextStatus,
            duplicate: false
        };

    } catch (error) {

        await client.query('ROLLBACK');

        throw error;

    } finally {

        client.release();
    }
}
