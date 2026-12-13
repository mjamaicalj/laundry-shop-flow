import { getPool } from '../db/connection.js';

// =========================================
// CLAIM LOOKUP ERROR HANDLER
// =========================================

function claimError(message, status = 400) {

    const error = new Error(message);

    error.status = status;

    return error;

}

// =========================================
// VALIDATE CLAIM NUMBER
// =========================================

export function normalizeClaimNumber(value) {

    if (typeof value !== 'string') {

        throw claimError(
            'Claim number is required.'
        );

    }

    const claimNumber = value.trim().toUpperCase();

    if (!/^[A-Z0-9-]{3,64}$/.test(claimNumber)) {

        throw claimError(
            'Please enter a valid claim number.'
        );

    }

    return claimNumber;

}

// =========================================
// FIND ORDER BY CLAIM NUMBER
// =========================================

export async function findOrderByClaimNumber(
    user,
    value
) {

    // Authentication check.

    if (!user) {

        throw claimError(
            'Authentication required.',
            401
        );

    }

    // Only authorized laundry personnel.

    if (!['owner', 'staff'].includes(user.role)) {

        throw claimError(
            'You are not authorized to verify claim numbers.',
            403
        );

    }

    const claimNumber = normalizeClaimNumber(value);

    const pool = getPool();

    const result = await pool.query(

        `
        SELECT

            o.id,
            o.claim_number,
            o.customer_name,
            s.name AS service_name,
            o.weight,
            o.rate_per_kg,
            o.additional_fee,
            o.delivery_method,
            o.delivery_fee,
            o.delivery_barangay,
            o.delivery_address,
            o.delivery_contact,
            o.delivery_status,
            o.delivered_at,
            o.total_price,
            o.status,
            o.expected_pickup_at,
            o.created_at,
            o.ready_at,
            o.claimed_at

        FROM orders o

        INNER JOIN services s
            ON s.id = o.service_id

        WHERE o.claim_number = $1

        LIMIT 1
        `,

        [claimNumber]

    );

    if (result.rows.length === 0) {

        throw claimError(
            'No laundry order found with this claim number.',
            404
        );

    }

    return result.rows[0];

}