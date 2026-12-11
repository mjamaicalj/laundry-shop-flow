import { getPool } from '../db/connection.js';
import { sendReadyNotification } from './email.service.js';

// AUTOMATIC EMAIL NOTIFICATION WITH HISTORY

export async function notifyLaundryReady(order) {

    if (!order || order.status !== 'ready') {
        return {
            status: 'skipped',
            reason: 'Laundry order is not ready.'
        };
    }

    const mode = process.env.EMAIL_MODE || 'disabled';

    if (!['disabled', 'test', 'live'].includes(mode)) {
        return {
            status: 'failed',
            message: 'Invalid email mode configuration.'
        };
    }

    const pool = getPool();

    let notificationId = null;
    let providerAccepted = false;

    try {

        const result = await pool.query(`
            SELECT
                s.name AS service_name,
                u.email AS customer_email
            FROM orders o
            INNER JOIN services s
                ON s.id = o.service_id
            LEFT JOIN users u
                ON u.id = o.customer_id
            WHERE o.id = $1
        `, [order.id]);

        if (result.rows.length === 0) {
            return {
                status: 'skipped',
                reason: 'Order not found.'
            };
        }

        const details = result.rows[0];

        const recipient =
            mode === 'test'
                ? process.env.EMAIL_TEST_RECIPIENT
                : mode === 'live'
                    ? details.customer_email
                    : null;

        const idempotencyKey =
            `laundry-ready/${order.claim_number}`;

        // Create a notification record.

        const record = await pool.query(`
            INSERT INTO email_notifications (
                order_id,
                notification_type,
                recipient,
                status,
                idempotency_key,
                email_mode,
                attempts,
                last_attempt_at
            )
            VALUES (
                $1,
                'ready_for_pickup',
                $2,
                'sending',
                $3,
                $4,
                $5,
                NOW()
            )
            ON CONFLICT (
                order_id,
                notification_type
            )
            DO NOTHING
            RETURNING id
        `, [
            order.id,
            recipient || null,
            idempotencyKey,
            mode,
            mode === 'disabled' ? 0 : 1
        ]);

        // Prevent duplicate notification sending.

        if (record.rows.length === 0) {

            const existing = await pool.query(`
                SELECT status, provider_id
                FROM email_notifications
                WHERE order_id = $1
                AND notification_type =
                    'ready_for_pickup'
            `, [order.id]);

            return {
                status:
                    existing.rows[0]?.status || 'skipped',

                providerId:
                    existing.rows[0]?.provider_id || null,

                reason:
                    'Notification record already exists.'
            };
        }

        notificationId = record.rows[0].id;

        // Send the actual email through Resend.

        const notification = await sendReadyNotification(
            {
                ...order,
                service_name: details.service_name
            },
            details.customer_email,
            {
                idempotencyKey
            }
        );

        providerAccepted =
            notification.status === 'accepted';

        // Save the result in the database.

        await pool.query(`
            UPDATE email_notifications
            SET
                status = $1::varchar,
                provider_id = $2,
                error_message = $3,
                accepted_at = CASE
                    WHEN $1::varchar = 'accepted'
                    THEN NOW()
                    ELSE NULL
                END,
                updated_at = NOW()
            WHERE id = $4
        `, [
            notification.status,
            notification.providerId || null,
            notification.reason || null,
            notificationId
        ]);

        console.log(
            'Notification recorded:',
            order.claim_number,
            notification.status
        );

        return notification;

    } catch (error) {

        console.error(
            'Notification processing error:',
            error.status || error.code || 'UNKNOWN'
        );

        if (providerAccepted) {
            return {
                status: 'accepted',
                warning:
                    'Email accepted, but history update failed.'
            };
        }

        if (notificationId) {

            try {

                await pool.query(`
                    UPDATE email_notifications
                    SET
                        status = 'failed',
                        error_message = $1,
                        updated_at = NOW()
                    WHERE id = $2
                `, [
                    'Email notification could not be completed.',
                    notificationId
                ]);

            } catch (databaseError) {

                console.error(
                    'Notification history update failed:',
                    databaseError.code || 'UNKNOWN'
                );

            }
        }

        return {
            status: 'failed',
            message:
                'Laundry status updated, but email notification failed.'
        };
    }
}

// RETRIEVE NOTIFICATION HISTORY

export async function getNotificationHistory(
    user,
    filters = {}
) {

    if (!user || user.role !== 'owner') {

        const error = new Error('Access denied.');

        error.status = user ? 403 : 401;

        throw error;
    }

    const search = filters.search ?? '';
    const status = filters.status ?? '';

    const allowedStatuses = [
        '',
        'pending',
        'sending',
        'accepted',
        'failed',
        'skipped'
    ];

    if (
        typeof search !== 'string' ||
        search.length > 150 ||
        !allowedStatuses.includes(status)
    ) {

        const error = new Error(
            'Invalid notification filters.'
        );

        error.status = 400;

        throw error;
    }

    const pool = getPool();

    const [summaryResult, historyResult] =
        await Promise.all([

            pool.query(`
                SELECT

                    COUNT(*)::integer
                        AS total_notifications,

                    COUNT(*) FILTER (
                        WHERE status = 'accepted'
                    )::integer AS accepted,

                    COUNT(*) FILTER (
                        WHERE status = 'failed'
                    )::integer AS failed,

                    COUNT(*) FILTER (
                        WHERE status = 'skipped'
                    )::integer AS skipped,

                    COUNT(*) FILTER (
                        WHERE status IN (
                            'pending', 'sending'
                        )
                    )::integer AS processing

                FROM email_notifications
            `),

            pool.query(`
                SELECT
                    n.id,
                    o.claim_number,
                    o.customer_name,
                    n.notification_type,
                    n.status,
                    n.provider,
                    n.provider_id,
                    n.email_mode,
                    n.attempts,
                    n.error_message,
                    n.created_at,
                    n.last_attempt_at,
                    n.accepted_at

                FROM email_notifications n

                INNER JOIN orders o
                    ON o.id = n.order_id

                WHERE (
                    $1::text = ''
                    OR o.claim_number ILIKE
                        '%' || $1 || '%'
                    OR o.customer_name ILIKE
                        '%' || $1 || '%'
                )

                AND (
                    $2::text = ''
                    OR n.status = $2
                )

                ORDER BY
                    n.created_at DESC,
                    n.id DESC

                LIMIT 100

            `, [
                search.trim(),
                status
            ])
        ]);

    return {
        summary: summaryResult.rows[0],
        notifications: historyResult.rows
    };
}