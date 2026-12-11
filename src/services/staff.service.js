import { getPool } from '../db/connection.js';

import { hashPassword } from '../utils/password.js';

import {
    isValidEmail,
    normalizeEmail
} from './auth.service.js';


// =========================================
// STAFF MANAGEMENT HELPERS
// =========================================

const STAFF_COLUMNS = `
    id,
    full_name,
    email,
    phone,
    role,
    is_active,
    created_at,
    updated_at
`;

function staffError(message, status = 400) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function validateStaffId(value) {
    const id = Number(value);

    if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {
        throw staffError('Invalid staff ID.');
    }

    return id;
}

export function validateStaffInput(
    data,
    requirePassword = false
) {
    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw staffError('Invalid request data.');
    }

    const fullName =
        typeof data.full_name === 'string'
            ? data.full_name.trim()
            : '';

    const email = normalizeEmail(data.email);

    const phone =
        typeof data.phone === 'string'
            ? data.phone.trim()
            : '';

    if (
        fullName.length < 2 ||
        fullName.length > 150
    ) {
        throw staffError(
            'Full name must contain 2 to 150 characters.'
        );
    }

    if (
        !isValidEmail(email) ||
        email.length > 150
    ) {
        throw staffError(
            'Please provide a valid email address.'
        );
    }

    if (
        data.phone != null &&
        typeof data.phone !== 'string'
    ) {
        throw staffError('Invalid phone number.');
    }

    if (
        phone &&
        !/^[0-9+() -]{7,20}$/.test(phone)
    ) {
        throw staffError(
            'Please provide a valid phone number.'
        );
    }

    if (
        data.role !== undefined &&
        data.role !== 'staff'
    ) {
        throw staffError(
            'Only staff accounts can be managed here.',
            403
        );
    }

    if (requirePassword) {
        if (
            typeof data.password !== 'string' ||
            data.password.length < 8 ||
            Buffer.byteLength(
                data.password,
                'utf8'
            ) > 72
        ) {
            throw staffError(
                'Password must contain at least 8 characters and not exceed 72 bytes.'
            );
        }
    }

    return {
        fullName,
        email,
        phone: phone || null
    };
}

function handleDatabaseError(error) {
    if (error.code === '23505') {
        throw staffError(
            'An account with this email already exists.',
            409
        );
    }

    throw error;
}


// =========================================
// LIST AND SEARCH STAFF
// =========================================

export async function listStaff(filters = {}) {
    const search =
        typeof filters.search === 'string'
            ? filters.search.trim()
            : '';

    const status = filters.status || 'all';

    if (search.length > 150) {
        throw staffError('Search text is too long.');
    }

    if (
        !['all', 'active', 'inactive']
            .includes(status)
    ) {
        throw staffError('Invalid staff status.');
    }

    const conditions = ["role = 'staff'"];
    const values = [];

    if (search) {
        values.push(search);

        const parameter = `$${values.length}`;

        conditions.push(`
            (
                STRPOS(
                    LOWER(full_name),
                    LOWER(${parameter})
                ) > 0
                OR STRPOS(
                    LOWER(email),
                    LOWER(${parameter})
                ) > 0
                OR STRPOS(
                    COALESCE(phone, ''),
                    ${parameter}
                ) > 0
            )
        `);
    }

    if (status !== 'all') {
        values.push(status === 'active');

        conditions.push(
            `is_active = $${values.length}`
        );
    }

    const pool = getPool();

    const [summaryResult, staffResult] =
        await Promise.all([

            pool.query(`
                SELECT
                    COUNT(*)::int AS total_staff,

                    COUNT(*) FILTER (
                        WHERE is_active = TRUE
                    )::int AS active_staff,

                    COUNT(*) FILTER (
                        WHERE is_active = FALSE
                    )::int AS inactive_staff

                FROM users
                WHERE role = 'staff'
            `),

            pool.query(`
                SELECT ${STAFF_COLUMNS}
                FROM users

                WHERE ${conditions.join(' AND ')}

                ORDER BY full_name ASC, id ASC
            `, values)

        ]);

    return {
        summary: summaryResult.rows[0],
        staff: staffResult.rows
    };
}


// =========================================
// CREATE STAFF ACCOUNT
// =========================================

export async function createStaff(data) {
    const input = validateStaffInput(data, true);

    const passwordHash = await hashPassword(
        data.password
    );

    try {
        const result = await getPool().query(`
            INSERT INTO users (
                full_name,
                email,
                password_hash,
                phone,
                role,
                is_active
            )

            VALUES ($1, $2, $3, $4, 'staff', TRUE)

            RETURNING ${STAFF_COLUMNS}
        `, [
            input.fullName,
            input.email,
            passwordHash,
            input.phone
        ]);

        return result.rows[0];

    } catch (error) {
        handleDatabaseError(error);
    }
}


// =========================================
// UPDATE STAFF INFORMATION
// =========================================

export async function updateStaff(id, data) {
    const staffId = validateStaffId(id);

    const input = validateStaffInput(data);

    try {
        const result = await getPool().query(`
            UPDATE users

            SET
                full_name = $1,
                email = $2,
                phone = $3,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $4
                AND role = 'staff'

            RETURNING ${STAFF_COLUMNS}
        `, [
            input.fullName,
            input.email,
            input.phone,
            staffId
        ]);

        if (!result.rows.length) {
            throw staffError(
                'Staff account not found.',
                404
            );
        }

        return result.rows[0];

    } catch (error) {
        handleDatabaseError(error);
    }
}


// =========================================
// ACTIVATE OR DEACTIVATE STAFF
// =========================================

export async function setStaffAvailability(
    id,
    isActive
) {
    const staffId = validateStaffId(id);

    if (typeof isActive !== 'boolean') {
        throw staffError(
            'Account availability must be true or false.'
        );
    }

    const result = await getPool().query(`
        UPDATE users

        SET
            is_active = $1,
            updated_at = CURRENT_TIMESTAMP

        WHERE id = $2
            AND role = 'staff'

        RETURNING ${STAFF_COLUMNS}
    `, [
        isActive,
        staffId
    ]);

    if (!result.rows.length) {
        throw staffError(
            'Staff account not found.',
            404
        );
    }

    return result.rows[0];
}