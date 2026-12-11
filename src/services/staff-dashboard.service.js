import { getPool } from '../db/connection.js';

// =========================================
// STAFF OPERATIONAL DASHBOARD
// =========================================

export async function getStaffDashboard() {

    const pool = getPool();

    const [summaryResult, ordersResult] =
        await Promise.all([

            pool.query(`
                SELECT

                    COUNT(*) FILTER (
                        WHERE
                            (created_at AT TIME ZONE
                                'Asia/Manila')::date =
                            (CURRENT_TIMESTAMP AT TIME ZONE
                                'Asia/Manila')::date
                    )::int AS received_today,

                    COUNT(*) FILTER (
                        WHERE status IN (
                            'washing',
                            'drying',
                            'folding'
                        )
                    )::int AS in_progress,

                    COUNT(*) FILTER (
                        WHERE status = 'ready'
                    )::int AS ready_for_pickup,

                    COUNT(*) FILTER (
                        WHERE status = 'claimed'
                        AND
                            (claimed_at AT TIME ZONE
                                'Asia/Manila')::date =
                            (CURRENT_TIMESTAMP AT TIME ZONE
                                'Asia/Manila')::date
                    )::int AS claimed_today,

                    COUNT(*) FILTER (
                        WHERE status = 'received'
                    )::int AS received,

                    COUNT(*) FILTER (
                        WHERE status = 'washing'
                    )::int AS washing,

                    COUNT(*) FILTER (
                        WHERE status = 'drying'
                    )::int AS drying,

                    COUNT(*) FILTER (
                        WHERE status = 'folding'
                    )::int AS folding,

                    COUNT(*) FILTER (
                        WHERE status = 'ready'
                    )::int AS ready,

                    COUNT(*) FILTER (
                        WHERE status = 'claimed'
                    )::int AS claimed,

                    COUNT(*) FILTER (
                        WHERE status = 'ready'
                        AND expected_pickup_at IS NOT NULL
                        AND expected_pickup_at < CURRENT_TIMESTAMP
                    )::int AS overdue_pickups

                FROM orders
            `),

            pool.query(`
                SELECT
                    o.id,
                    o.claim_number,
                    o.customer_name,
                    s.name AS service_name,
                    o.weight,
                    o.status,
                    o.created_at,
                    o.expected_pickup_at

                FROM orders o

                INNER JOIN services s
                    ON s.id = o.service_id

                ORDER BY
                    o.created_at DESC,
                    o.id DESC

                LIMIT 10
            `)

        ]);

    return {
        summary: summaryResult.rows[0],
        recent_orders: ordersResult.rows
    };
}