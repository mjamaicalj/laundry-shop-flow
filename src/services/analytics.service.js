import { getPool } from '../db/connection.js';

// =========================================
// OWNER BUSINESS ANALYTICS
// =========================================

export async function getOwnerAnalytics() {

    const pool = getPool();

    const [
        salesResult,
        monthlyResult,
        balanceResult,
        servicesResult,
        pickupResult
    ] = await Promise.all([

        // =================================
        // DAILY SALES — LAST SEVEN DAYS
        // =================================

        pool.query(`
            WITH calendar AS (
                SELECT
                    (NOW() AT TIME ZONE 'Asia/Manila')::date
                    - n AS sale_date

                FROM generate_series(0, 6) AS days(n)
            )

            SELECT
                TO_CHAR(
                    c.sale_date,
                    'YYYY-MM-DD'
                ) AS date,

                COALESCE(
                    SUM(p.amount),
                    0
                )::numeric(12,2) AS revenue,

                COUNT(p.id)::int AS transactions

            FROM calendar c

            LEFT JOIN payments p

                ON p.payment_status = 'paid'

                AND p.paid_at >= (
                    c.sale_date::timestamp
                    AT TIME ZONE 'Asia/Manila'
                )

                AND p.paid_at < (
                    (c.sale_date + 1)::timestamp
                    AT TIME ZONE 'Asia/Manila'
                )

            GROUP BY c.sale_date

            ORDER BY c.sale_date ASC
        `),

        // =================================
        // MONTHLY COLLECTIONS
        // =================================

        pool.query(`
            WITH periods AS (

                SELECT DATE_TRUNC(
                    'month',
                    NOW() AT TIME ZONE 'Asia/Manila'
                ) AS month_start

            )

            SELECT

                COALESCE(
                    SUM(amount) FILTER (

                        WHERE paid_at >= (
                            month_start
                            AT TIME ZONE 'Asia/Manila'
                        )

                        AND paid_at <= NOW()

                    ),
                    0
                ) AS current_month,

                COALESCE(
                    SUM(amount) FILTER (

                        WHERE paid_at >= (
                            (month_start - INTERVAL '1 month')
                            AT TIME ZONE 'Asia/Manila'
                        )

                        AND paid_at < (
                            month_start
                            AT TIME ZONE 'Asia/Manila'
                        )

                    ),
                    0
                ) AS previous_month

            FROM payments

            CROSS JOIN periods

            WHERE payment_status = 'paid'
        `),

        // =================================
        // OUTSTANDING BALANCES
        // =================================

        pool.query(`
            WITH paid_totals AS (

                SELECT
                    order_id,
                    SUM(amount) AS paid_amount

                FROM payments

                WHERE payment_status = 'paid'

                GROUP BY order_id

            )

            SELECT

                COALESCE(
                    SUM(
                        GREATEST(
                            o.total_price -
                            COALESCE(p.paid_amount, 0),
                            0
                        )
                    ),
                    0
                ) AS outstanding_balance,

                COUNT(*) FILTER (

                    WHERE o.total_price >
                    COALESCE(p.paid_amount, 0)

                )::int AS unpaid_orders

            FROM orders o

            LEFT JOIN paid_totals p
                ON p.order_id = o.id
        `),

        // =================================
        // MOST POPULAR SERVICES
        // =================================

        pool.query(`
            SELECT

                s.id,

                s.name,

                COUNT(o.id)::int AS order_count

            FROM services s

            INNER JOIN orders o
                ON o.service_id = s.id

            GROUP BY s.id, s.name

            ORDER BY
                order_count DESC,
                s.name ASC

            LIMIT 5
        `),

        // =================================
        // PICKUP MONITORING
        // =================================

        pool.query(`
            SELECT

                COUNT(*) FILTER (

                    WHERE status = 'ready' AND delivery_method = 'self_pickup'

                )::int AS awaiting_pickup,

                COUNT(*) FILTER (

                    WHERE status = 'ready' AND delivery_method = 'self_pickup'

                    AND expected_pickup_at IS NOT NULL

                    AND expected_pickup_at < NOW()

                )::int AS overdue_pickup,

                COUNT(*) FILTER (
                    WHERE delivery_method = 'delivery'
                )::int AS total_deliveries,

                COUNT(*) FILTER (
                    WHERE delivery_status = 'pending'
                )::int AS pending_delivery,

                COUNT(*) FILTER (
                    WHERE delivery_status = 'out_for_delivery'
                )::int AS out_for_delivery,

                COUNT(*) FILTER (
                    WHERE delivery_status = 'delivered'
                )::int AS completed_delivery,

                COALESCE(
                    SUM(delivery_fee) FILTER (
                        WHERE delivery_method = 'delivery'
                        AND total_price <= (
                            SELECT COALESCE(SUM(p.amount), 0)
                            FROM payments p
                            WHERE p.order_id = orders.id
                            AND p.payment_status = 'paid'
                        )
                    ),
                    0
                ) AS collected_delivery_fees

            FROM orders
        `)

    ]);

    // =====================================
    // PROCESS DAILY SALES DATA
    // =====================================

    const dailySales = salesResult.rows.map(row => ({

        date: row.date,

        revenue: Number(row.revenue),

        transactions: Number(row.transactions)

    }));

    const today = dailySales.at(-1) || {

        revenue: 0,

        transactions: 0

    };

    const weeklyRevenue = dailySales.reduce(

        (total, day) => total + day.revenue,

        0

    );

    // =====================================
    // PROCESS ADDITIONAL ANALYTICS
    // =====================================

    const monthly = monthlyResult.rows[0];

    const balance = balanceResult.rows[0];

    const pickup = pickupResult.rows[0];

    const popularServices = servicesResult.rows.map(
        service => ({

            id: service.id,

            name: service.name,

            order_count: Number(
                service.order_count
            )

        })
    );

    // =====================================
    // RETURN COMPLETE OWNER ANALYTICS
    // =====================================

    return {

        todayRevenue: today.revenue,

        todayTransactions: today.transactions,

        weeklyRevenue: Number(
            weeklyRevenue.toFixed(2)
        ),

        dailySales,

        currentMonthRevenue: Number(
            monthly.current_month
        ),

        previousMonthRevenue: Number(
            monthly.previous_month
        ),

        outstandingBalance: Number(
            balance.outstanding_balance
        ),

        unpaidOrders: Number(
            balance.unpaid_orders
        ),

        popularServices,

        totalDeliveries: Number(
            pickup.total_deliveries || 0
        ),

        pendingDelivery: Number(
            pickup.pending_delivery || 0
        ),

        outForDelivery: Number(
            pickup.out_for_delivery || 0
        ),

        completedDelivery: Number(
            pickup.completed_delivery || 0
        ),

        collectedDeliveryFees: Number(
            pickup.collected_delivery_fees || 0
        ),

        awaitingPickup: Number(
            pickup.awaiting_pickup
        ),

        overduePickup: Number(
            pickup.overdue_pickup
        )

    };

}