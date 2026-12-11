import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import session from 'express-session';

import { createApp } from '../src/app.js';
import { getPool } from '../src/db/connection.js';
import { hashPassword } from '../src/utils/password.js';

import {
    isValidEmail,
    normalizeEmail,
    registerCustomer,
    loginUser
} from '../src/services/auth.service.js';

import {
    allowRoles
} from '../src/middleware/auth.js';

// EMAIL VALIDATION TESTS

test('Valid email is accepted', () => {
    assert.equal(
        isValidEmail('customer@example.com'),
        true
    );
});

test('Invalid email is rejected', () => {
    assert.equal(isValidEmail('invalid-email'), false);
});

test('Email length boundary is validated', () => {
    assert.equal(
        isValidEmail('a'.repeat(248) + '@x.com'),
        true
    );

    assert.equal(
        isValidEmail('a'.repeat(249) + '@x.com'),
        false
    );
});

// EMAIL NORMALIZATION TESTS

test('Email is normalized correctly', () => {
    assert.equal(
        normalizeEmail(' CUSTOMER@EXAMPLE.COM '),
        'customer@example.com'
    );
});

test('Invalid email data is normalized safely', () => {
    assert.equal(normalizeEmail(null), '');
    assert.equal(normalizeEmail(123), '');
});

test('Empty email is handled correctly', () => {
    assert.equal(normalizeEmail(''), '');
});

// ASYNCHRONOUS VALIDATION TESTS

test('Registration rejects invalid request data', async () => {
    await assert.rejects(
        registerCustomer(null),
        error => error.status === 400
    );
});

test('Login rejects invalid request data', async () => {
    await assert.rejects(
        loginUser(null),
        error => error.status === 400
    );
});

// ROLE-BASED ACCESS TESTS

function checkRole(role, allowedRoles) {
    let status = 200;

    const req = role
        ? { user: { role } }
        : {};

    const res = {
        status(code) {
            status = code;
            return this;
        },

        json() {
            return this;
        }
    };

    allowRoles(...allowedRoles)(
        req,
        res,
        () => {
            status = 200;
        }
    );

    return status;
}

test('Owner can access owner resources', () => {
    assert.equal(
        checkRole('owner', ['owner']),
        200
    );
});

test('Staff can access permitted resources', () => {
    assert.equal(
        checkRole('staff', ['owner', 'staff']),
        200
    );
});

test('Customer cannot access owner resources', () => {
    assert.equal(
        checkRole('customer', ['owner']),
        403
    );
});

test('Staff cannot access owner-only resources', () => {
    assert.equal(
        checkRole('staff', ['owner']),
        403
    );
});

test('Unauthenticated user is rejected', () => {
    assert.equal(
        checkRole(null, ['owner']),
        401
    );
});

// AUTOMATED AUTHENTICATION API TESTS

test('Authentication API workflow', async t => {
    process.env.NODE_ENV = 'test';

    process.env.DATABASE_URL =
        'postgresql://test:test@127.0.0.1/test';

    const pool = getPool();
    const users = new Map();

    let nextId = 1;

    const sampleHash = await hashPassword(
        'LaundryTest123!'
    );

    // Create temporary mock users
    for (const role of ['owner', 'staff']) {
        const email = `${role}@example.test`;

        users.set(email, {
            id: nextId++,
            full_name: `Test ${role}`,
            email,
            password_hash: sampleHash,
            role,
            is_active: true
        });
    }

    // Mock database queries
    t.mock.method(pool, 'query', async (sql, values) => {
        if (sql.includes('INSERT INTO users')) {
            const [name, email, hash, phone] = values;

            if (users.has(email)) {
                const error = new Error('Duplicate email');
                error.code = '23505';
                throw error;
            }

            const user = {
                id: nextId++,
                full_name: name,
                email,
                password_hash: hash,
                phone,
                role: 'customer',
                is_active: true
            };

            users.set(email, user);

            return {
                rows: [{
                    id: user.id,
                    full_name: user.full_name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role
                }]
            };
        }

        if (sql.includes('WHERE email = $1')) {
            const user = users.get(values[0]);

            return {
                rows: user ? [user] : []
            };
        }

        if (sql.includes('WHERE id = $1')) {
            const user = [...users.values()].find(
                item => item.id === values[0]
            );

            return {
                rows: user ? [{
                    id: user.id,
                    full_name: user.full_name,
                    email: user.email,
                    role: user.role
                }] : []
            };
        }

        throw new Error('Unexpected test query.');
    });

    // Temporary session storage for testing only
    const app = createApp({
        sessionHandler: session({
            name: 'lsf.sid',
            secret: 'automated-test-secret-not-for-production',
            resave: false,
            saveUninitialized: false,
            cookie: {
                httpOnly: true,
                secure: false,
                sameSite: 'strict'
            }
        })
    });

    const server = app.listen(0, '127.0.0.1');

    try {
        await once(server, 'listening');

        const baseUrl =
            `http://127.0.0.1:${server.address().port}`;

        async function request(path, options = {}) {
            const response = await fetch(
                `${baseUrl}/api/auth${path}`,
                options
            );

            return {
                status: response.status,
                headers: response.headers,
                body: await response.json()
            };
        }

        function post(path, body, cookie) {
            return request(path, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(cookie ? { Cookie: cookie } : {})
                },
                body: JSON.stringify(body)
            });
        }

        const customer = {
            full_name: 'AB',
            email: 'customer@example.test',
            password: '12345678'
        };

        let cookie;

        await t.test('Customer registration returns 201', async () => {
            const result = await post('/register', customer);

            assert.equal(result.status, 201);
            assert.equal(result.body.success, true);
            assert.equal(result.body.user.role, 'customer');

            assert.equal(
                'password_hash' in result.body.user,
                false
            );
        });

        await t.test('Duplicate email returns 409', async () => {
            const result = await post('/register', customer);

            assert.equal(result.status, 409);
            assert.equal(result.body.success, false);
        });

        await t.test('Invalid email returns 400', async () => {
            const result = await post('/register', {
                ...customer,
                email: 'invalid-email'
            });

            assert.equal(result.status, 400);
        });

        await t.test('Short password returns 400', async () => {
            const result = await post('/register', {
                ...customer,
                password: '1234567'
            });

            assert.equal(result.status, 400);
        });

        await t.test('Public owner registration returns 403', async () => {
            const result = await post('/register', {
                ...customer,
                role: 'owner'
            });

            assert.equal(result.status, 403);
        });

        await t.test('Customer login returns 200', async () => {
            const result = await post('/login', {
                email: customer.email,
                password: customer.password
            });

            assert.equal(result.status, 200);
            assert.equal(result.body.user.role, 'customer');

            const sessionCookie =
                result.headers.get('set-cookie');

            assert.ok(sessionCookie);

            cookie = sessionCookie.split(';')[0];
        });

        await t.test('Owner login returns correct role', async () => {
            const result = await post('/login', {
                email: 'owner@example.test',
                password: 'LaundryTest123!'
            });

            assert.equal(result.status, 200);
            assert.equal(result.body.user.role, 'owner');
        });

        await t.test('Staff login returns correct role', async () => {
            const result = await post('/login', {
                email: 'staff@example.test',
                password: 'LaundryTest123!'
            });

            assert.equal(result.status, 200);
            assert.equal(result.body.user.role, 'staff');
        });

        await t.test('Wrong password returns 401', async () => {
            const result = await post('/login', {
                email: customer.email,
                password: 'WrongPassword123'
            });

            assert.equal(result.status, 401);
        });

        await t.test('Authenticated profile returns 200', async () => {
            const result = await request('/me', {
                headers: { Cookie: cookie }
            });

            assert.equal(result.status, 200);

            assert.equal(
                result.body.user.email,
                customer.email
            );
        });

        await t.test('Missing session returns 401', async () => {
            const result = await request('/me');

            assert.equal(result.status, 401);
        });

        await t.test('Logout destroys the session', async () => {
            const result = await post('/logout', {}, cookie);

            assert.equal(result.status, 200);

            const profile = await request('/me', {
                headers: { Cookie: cookie }
            });

            assert.equal(profile.status, 401);
        });

        await t.test('Unknown endpoint returns 404', async () => {
            const result = await request('/nonexistent');

            assert.equal(result.status, 404);
            assert.equal(result.body.success, false);
        });

    } finally {
        await new Promise((resolve, reject) => {
            server.close(error => {
                if (error) reject(error);
                else resolve();
            });
        });

        await pool.end();
    }
});