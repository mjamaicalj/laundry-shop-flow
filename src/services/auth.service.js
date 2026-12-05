import { getPool } from '../db/connection.js';

import {
    hashPassword,
    verifyPassword
} from '../utils/password.js';

// Create an error with an HTTP status code
function authError(message, status) {
    const error = new Error(message);
    error.status = status;
    return error;
}

// Validate email format
export function isValidEmail(email) {
    return (
        typeof email === 'string' &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    );
}

// Normalize email address
export function normalizeEmail(email) {
    return typeof email === 'string'
        ? email.trim().toLowerCase()
        : '';
}

// Register a customer account
export async function registerCustomer(data = {}) {
        if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw authError(
            'Invalid request data.',
            400
        );
    }
    const fullName =
        typeof data.full_name === 'string'
            ? data.full_name.trim()
            : '';

    const email = normalizeEmail(data.email);
    const password = data.password;

    const phone =
        typeof data.phone === 'string'
            ? data.phone.trim()
            : null;

    if (fullName.length < 2 || fullName.length > 150) {
        throw authError(
            'Full name must contain 2 to 150 characters.',
            400
        );
    }

    if (!isValidEmail(email)) {
        throw authError(
            'Please provide a valid email address.',
            400
        );
    }

    if (
        typeof password !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password, 'utf8') > 72
    ) {
        throw authError(
            'Password must contain at least 8 characters and not exceed 72 bytes.',
            400
        );
    }

    if (phone && !/^[0-9+() -]{7,20}$/.test(phone)) {
        throw authError(
            'Please provide a valid phone number.',
            400
        );
    }

    if (data.role !== undefined && data.role !== 'customer') {
        throw authError(
            'Public registration is limited to customers.',
            403
        );
    }

    const passwordHash = await hashPassword(password);

    try {
        const result = await getPool().query(
            `INSERT INTO users (
                full_name,
                email,
                password_hash,
                phone,
                role
            )
            VALUES ($1, $2, $3, $4, 'customer')
            RETURNING id, full_name, email, phone, role`,
            [
                fullName,
                email,
                passwordHash,
                phone || null
            ]
        );

        return result.rows[0];

    } catch (error) {
        if (error.code === '23505') {
            throw authError(
                'An account with this email already exists.',
                409
            );
        }

        throw error;
    }
}

// Authenticate an existing account
export async function loginUser(data = {}) {
        if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw authError(
            'Invalid request data.',
            400
        );
    }
    const email = normalizeEmail(data.email);
    const password = data.password;

    if (
        !isValidEmail(email) ||
        typeof password !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password, 'utf8') > 72
    ) {
        throw authError(
            'Please provide a valid email and password.',
            400
        );
    }

    const result = await getPool().query(
        `SELECT
            id,
            full_name,
            email,
            password_hash,
            role,
            is_active
         FROM users
         WHERE email = $1`,
        [email]
    );

    const user = result.rows[0];

    if (!user || !user.is_active) {
        throw authError(
            'Invalid email or password.',
            401
        );
    }

    const validPassword = await verifyPassword(
        password,
        user.password_hash
    );

    if (!validPassword) {
        throw authError(
            'Invalid email or password.',
            401
        );
    }

    return {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
    };
}