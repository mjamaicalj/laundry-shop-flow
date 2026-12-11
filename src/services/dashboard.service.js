import { getPool } from '../db/connection.js';

// Retrieve dashboard statistics based on the user's role
export async function getDashboardData(user) {

    const pool = getPool();

    // Customers can only access their own laundry orders
    const customerId =
        user.role === 'customer'
            ? user.id
            : null;

    const summaryQuery = `
        SELECT
            COUNT(*)::int AS total_orders,

            COUNT(*) FILTER (
                WHERE status IN (
                    'received',
                    'washing',
                    'drying',
                    'folding'
                )
            )::int AS in_progress,

            COUNT(*) FILTER (
                WHERE status = 'ready'
            )::int AS ready,

            COUNT(*) FILTER (
                WHERE status = 'claimed'
            )::int AS claimed

        FROM orders

        WHERE (
            $1::integer IS NULL
            OR customer_id = $1
        )
    `;

    const recentOrdersQuery = `
        SELECT
            orders.id,
            orders.claim_number,
            orders.customer_name,
            services.name AS service_name,
            orders.weight,
            orders.status,
            orders.created_at

        FROM orders

        INNER JOIN services
            ON services.id = orders.service_id

        WHERE (
            $1::integer IS NULL
            OR orders.customer_id = $1
        )

        ORDER BY orders.created_at DESC,
                 orders.id DESC

        LIMIT 10
    `;

    // Execute independent queries concurrently
    const [summaryResult, ordersResult] =
        await Promise.all([

            pool.query(
                summaryQuery,
                [customerId]
            ),

            pool.query(
                recentOrdersQuery,
                [customerId]
            )

        ]);

    return {

        summary: summaryResult.rows[0],

        recentOrders: ordersResult.rows

    };

}