import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

// Hash a password before saving it to the database
export async function hashPassword(password) {
    if (typeof password !== 'string' || password.length < 8) {
        throw new Error(
            'Password must contain at least 8 characters.'
        );
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
        throw new Error(
            'Password must not exceed 72 bytes.'
        );
    }

    return await bcrypt.hash(password, SALT_ROUNDS);
}

// Verify a password during login
export async function verifyPassword(password, passwordHash) {
    if (
        typeof password !== 'string' ||
        typeof passwordHash !== 'string' ||
        password.length < 8 ||
        Buffer.byteLength(password, 'utf8') > 72
    ) {
        return false;
    }

    return await bcrypt.compare(password, passwordHash);
}