import { getPool } from '../db/connection.js';

// =========================================
// UNCLAIMED LAUNDRY SERVICE
// =========================================

const PAGE_SIZE = 50;

const pickupStatuses = [
    '',
    'overdue',
    'on_schedule',
    'unscheduled'
];

function unclaimedError(message, status = 400) {

    const error = new Error(message);

    error.status = status;

    return error;

}

// =========================================
// VALIDATE SEARCH FILTERS
// =========================================

export function validateUnclaimedFilters(
    filters = {}
) {

    const search = filters.search ?? '';

    const status = filters.status ?? '';

    const page = filters.page ?? '1';

    if (
        typeof search !== 'string' ||
        search.trim().length > 150
    ) {

        throw unclaimedError(
            'Invalid search keyword.'
        );

    }

    if (!pickupStatuses.includes(status)) {

        throw unclaimedError(
            'Invalid pickup status.'
        );

    }

    if (
        !/^\d+$/.test(String(page)) ||
        !Number.isSafeInteger(Number(page)) ||
        Number(page) < 1 ||
        Number(page) > 1000000
    ) {

        throw unclaimedError(
            'Invalid page number.'
        );

    }

    return {

        search: search.trim(),

        status,

        page: Number(page)

    };

}

// =========================================
// GET UNCLAIMED LAUNDRY RECORDS
// =========================================

export async function getUnclaimedOrders(
    user,
    filters = {}
) {

    // Authentication and authorization.

    if (!user) {

        throw unclaimedError(
            'Authentication required.',
            401
        );

    }

    if (!['owner', 'staff'].includes(user.role)) {

        throw unclaimedError(
            'You are not authorized to access unclaimed laundry records.',
            403
        );

    }

    const {

        search,

        status,

        page

    } = validateUnclaimedFilters(filters);

    const pool = getPool();

    const offset = (page - 1) * PAGE_SIZE;

    // Retrieve summary and records concurrently.

    const [summaryResult, ordersResult] =
        await Promise.all([

        // =================================
        // SUMMARY COUNTS
        // =================================

        pool.query(`

            SELECT

                COUNT(*)::integer
                    AS awaiting_pickup,

                COUNT(*) FILTER (

                    WHERE expected_pickup_at < NOW()

                )::integer
                    AS overdue_pickups,

                COUNT(*) FILTER (

                    WHERE expected_pickup_at >= NOW()

                )::integer
                    AS on_schedule,

                COUNT(*) FILTER (

                    WHERE expected_pickup_at IS NULL

                )::integer
                    AS unscheduled

            FROM orders

            WHERE status = 'ready' AND delivery_method = 'self_pickup'

        `),

        // =================================
        // UNCLAIMED ORDER RECORDS
        // =================================

        pool.query(`

            WITH unclaimed_orders AS (

                SELECT

                    o.id,

                    o.claim_number,

                    o.customer_name,

                    o.contact_number,

                    s.name AS service_name,

                    o.weight,

                    o.total_price,

                    o.status,

                    o.created_at,

                    o.ready_at,

                    o.expected_pickup_at,

                    CASE

                        WHEN o.expected_pickup_at IS NULL
                            THEN 'unscheduled'

                        WHEN o.expected_pickup_at < NOW()
                            THEN 'overdue'

                        ELSE 'on_schedule'

                    END AS pickup_status,

                    CASE

                        WHEN o.ready_at IS NULL
                            THEN NULL

                        ELSE GREATEST(

                            0,

                            FLOOR(

                                EXTRACT(
                                    EPOCH FROM (NOW() - o.ready_at)
                                ) / 3600

                            )

                        )::integer

                    END AS waiting_hours

                FROM orders o

                INNER JOIN services s
                    ON s.id = o.service_id

                WHERE o.status = 'ready' AND o.delivery_method = 'self_pickup'

            )

            SELECT *

            FROM unclaimed_orders

            WHERE (

                $1::text = ''

                OR claim_number ILIKE '%' || $1 || '%'

                OR customer_name ILIKE '%' || $1 || '%'

                OR service_name ILIKE '%' || $1 || '%'

            )

            AND (

                $2::text = ''

                OR pickup_status = $2

            )

            ORDER BY

                CASE pickup_status

                    WHEN 'overdue' THEN 1

                    WHEN 'on_schedule' THEN 2

                    ELSE 3

                END,

                ready_at ASC NULLS LAST,

                id ASC

            LIMIT $3

            OFFSET $4

        `, [

            search,

            status,

            PAGE_SIZE + 1,

            offset

        ])

    ]);

    const hasMore =
        ordersResult.rows.length > PAGE_SIZE;

    const orders =
        ordersResult.rows.slice(0, PAGE_SIZE);

    return {

        summary: summaryResult.rows[0],

        orders,

        page,

        hasMore

    };

}