import { getPool } from '../db/connection.js';

// =========================================
// SERVICE ERROR HANDLING
// =========================================

function serviceError(message, status = 400) {

    const error = new Error(message);

    error.status = status;

    return error;

}

// =========================================
// OWNER AUTHORIZATION
// =========================================

function requireOwner(user) {

    if (!user) {

        throw serviceError(
            'Authentication required.',
            401
        );

    }

    if (user.role !== 'owner') {

        throw serviceError(
            'Only the owner can manage laundry services.',
            403
        );

    }

}

// =========================================
// SERVICE ID VALIDATION
// =========================================

function validateServiceId(value) {

    if (
        !/^\d+$/.test(String(value)) ||
        !Number.isSafeInteger(Number(value)) ||
        Number(value) < 1 ||
        Number(value) > 2147483647
    ) {

        throw serviceError('Invalid service ID.');

    }

    return Number(value);

}

// =========================================
// SERVICE INPUT VALIDATION
// =========================================

export function validateServiceInput(data) {

    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {

        throw serviceError('Invalid service information.');

    }

    const name = typeof data.name === 'string'
        ? data.name.trim()
        : '';

    if (name.length < 2 || name.length > 150) {

        throw serviceError(
            'Service name must contain 2 to 150 characters.'
        );

    }

    if (
        data.description !== undefined &&
        data.description !== null &&
        typeof data.description !== 'string'
    ) {

        throw serviceError('Invalid service description.');

    }

    const description =
        (data.description ?? '').trim();

    if (description.length > 1000) {

        throw serviceError(
            'Description cannot exceed 1000 characters.'
        );

    }

    const rawRate = String(data.rate_per_kg ?? '').trim();

    if (!/^\d+(\.\d{1,2})?$/.test(rawRate)) {

        throw serviceError(
            'Enter a valid rate with up to two decimal places.'
        );

    }

    const rate = Number(rawRate);

    if (
        !Number.isFinite(rate) ||
        rate <= 0 ||
        rate > 100000
    ) {

        throw serviceError(
            'Service rate must be greater than zero and not exceed ₱100,000.'
        );

    }

    return {
        name,
        description,
        rate_per_kg: rate
    };

}

// =========================================
// LIST ALL SERVICES — OWNER ONLY
// =========================================

export async function listManagedServices(
    user,
    filters = {}
) {

    requireOwner(user);

    const search = filters.search ?? '';
    const status = filters.status ?? '';

    if (
        typeof search !== 'string' ||
        search.length > 150
    ) {

        throw serviceError('Invalid search value.');

    }

    if (!['', 'active', 'inactive'].includes(status)) {

        throw serviceError('Invalid availability filter.');

    }

    const pool = getPool();

    const [services, summary] = await Promise.all([

        pool.query(`
            SELECT
                id,
                name,
                description,
                rate_per_kg,
                is_active,
                created_at,
                updated_at
            FROM services
            WHERE (
                $1::text = ''
                OR name ILIKE '%' || $1::text || '%'
                OR description ILIKE '%' || $1::text || '%'
            )
            AND (
                $2::text = ''
                OR ($2::text = 'active' AND is_active = TRUE)
                OR ($2::text = 'inactive' AND is_active = FALSE)
            )
            ORDER BY is_active DESC, name ASC, id ASC
        `, [search.trim(), status]),

        pool.query(`
            SELECT
                COUNT(*)::integer AS total_services,

                COUNT(*) FILTER (
                    WHERE is_active = TRUE
                )::integer AS active_services,

                COUNT(*) FILTER (
                    WHERE is_active = FALSE
                )::integer AS inactive_services

            FROM services
        `)

    ]);

    return {
        services: services.rows,
        summary: summary.rows[0]
    };

}

// =========================================
// CREATE SERVICE
// =========================================

export async function createService(user, data) {

    requireOwner(user);

    const service = validateServiceInput(data);

    const pool = getPool();

    try {

        const result = await pool.query(`
            INSERT INTO services (
                name,
                description,
                rate_per_kg,
                is_active
            )
            VALUES ($1, $2, $3, TRUE)
            RETURNING *
        `, [
            service.name,
            service.description,
            service.rate_per_kg
        ]);

        return result.rows[0];

    } catch (error) {

        if (error.code === '23505') {

            throw serviceError(
                'A service with this name already exists.',
                409
            );

        }

        throw error;

    }

}

// =========================================
// UPDATE SERVICE
// =========================================

export async function updateService(user, id, data) {

    requireOwner(user);

    const serviceId = validateServiceId(id);

    const service = validateServiceInput(data);

    const pool = getPool();

    try {

        const result = await pool.query(`
            UPDATE services

            SET
                name = $1,
                description = $2,
                rate_per_kg = $3,
                updated_at = NOW()

            WHERE id = $4

            RETURNING *
        `, [
            service.name,
            service.description,
            service.rate_per_kg,
            serviceId
        ]);

        if (result.rowCount === 0) {

            throw serviceError(
                'Laundry service not found.',
                404
            );

        }

        return result.rows[0];

    } catch (error) {

        if (error.code === '23505') {

            throw serviceError(
                'A service with this name already exists.',
                409
            );

        }

        throw error;

    }

}

// =========================================
// ACTIVATE OR DEACTIVATE SERVICE
// =========================================

export async function updateServiceAvailability(
    user,
    id,
    data
) {

    requireOwner(user);

    const serviceId = validateServiceId(id);

    if (typeof data?.is_active !== 'boolean') {

        throw serviceError(
            'Service availability must be true or false.'
        );

    }

    const pool = getPool();

    const result = await pool.query(`
        UPDATE services

        SET
            is_active = $1::boolean,
            updated_at = NOW()

        WHERE id = $2

        RETURNING *
    `, [
        data.is_active,
        serviceId
    ]);

    if (result.rowCount === 0) {

        throw serviceError(
            'Laundry service not found.',
            404
        );

    }

    return result.rows[0];

}