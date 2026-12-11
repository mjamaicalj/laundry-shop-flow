import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import { createApp } from '../src/app.js';

import {
    validateStaffInput,
    listStaff,
    createStaff,
    updateStaff,
    setStaffAvailability
} from '../src/services/staff.service.js';

import {
    verifyPassword
} from '../src/utils/password.js';


// =========================================
// TEST CONFIGURATION
// =========================================

// Database queries are mocked.
// No real staff records will be modified.

process.env.DATABASE_URL ||= 
    'postgresql://test:test@localhost:5432/test';

const pool = getPool();

const validStaff = {
    full_name: 'Demo Staff',
    email: 'demo.staff@example.com',
    phone: '09000000000',
    password: 'DemoPassword123!'
};

const sampleStaff = {
    id: 101,
    full_name: 'Demo Staff',
    email: 'demo.staff@example.com',
    phone: '09000000000',
    role: 'staff',
    is_active: true
};

after(async () => {
    await pool.end();
});


// =========================================
// INPUT VALIDATION TESTS
// =========================================

test('accepts valid staff information', () => {
    const result = validateStaffInput(
        validStaff,
        true
    );

    assert.equal(
        result.fullName,
        'Demo Staff'
    );

    assert.equal(
        result.email,
        'demo.staff@example.com'
    );
});

test('normalizes staff email and name', () => {
    const result = validateStaffInput({
        ...validStaff,
        full_name: '  Demo Staff  ',
        email: '  DEMO.STAFF@EXAMPLE.COM  '
    });

    assert.equal(result.fullName, 'Demo Staff');

    assert.equal(
        result.email,
        'demo.staff@example.com'
    );
});

test('rejects missing staff information', () => {
    assert.throws(
        () => validateStaffInput(null),
        /Invalid request data/
    );
});

test('rejects a name shorter than two characters', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            full_name: 'A'
        }),
        /Full name/
    );
});

test('accepts the maximum name length', () => {
    const result = validateStaffInput({
        ...validStaff,
        full_name: 'A'.repeat(150)
    });

    assert.equal(
        result.fullName.length,
        150
    );
});

test('rejects a name exceeding 150 characters', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            full_name: 'A'.repeat(151)
        }),
        /Full name/
    );
});

test('rejects invalid email addresses', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            email: 'invalid-email'
        }),
        /valid email/
    );
});

test('rejects invalid phone numbers', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            phone: 'invalid-phone'
        }),
        /valid phone/
    );
});

test('allows an optional empty phone number', () => {
    const result = validateStaffInput({
        ...validStaff,
        phone: ''
    });

    assert.equal(result.phone, null);
});

test('rejects passwords below eight characters', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            password: '1234567'
        }, true),
        /Password/
    );
});

test('accepts an eight-character password', () => {
    assert.doesNotThrow(() => {
        validateStaffInput({
            ...validStaff,
            password: 'Test1234'
        }, true);
    });
});

test('rejects passwords exceeding 72 bytes', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            password: 'A'.repeat(73)
        }, true),
        /Password/
    );
});

test('prevents creating an owner through staff management', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            role: 'owner'
        }, true),
        error => error.status === 403
    );
});

test('prevents changing a staff role to customer', () => {
    assert.throws(
        () => validateStaffInput({
            ...validStaff,
            role: 'customer'
        }),
        error => error.status === 403
    );
});


// =========================================
// STAFF SERVICE TESTS
// =========================================

test('returns staff records and summary counts', async t => {
    t.mock.method(
        pool,
        'query',
        async sql => {
            if (sql.includes('COUNT(*)')) {
                return {
                    rows: [{
                        total_staff: 1,
                        active_staff: 1,
                        inactive_staff: 0
                    }]
                };
            }

            return {
                rows: [sampleStaff]
            };
        }
    );

    const result = await listStaff();

    assert.equal(
        result.summary.total_staff,
        1
    );

    assert.equal(result.staff.length, 1);

    assert.equal(
        result.staff[0].role,
        'staff'
    );
});

test('rejects invalid staff status filters', async () => {
    await assert.rejects(
        listStaff({
            status: 'unknown'
        }),
        error => error.status === 400
    );
});

test('rejects excessively long search text', async () => {
    await assert.rejects(
        listStaff({
            search: 'A'.repeat(151)
        }),
        error => error.status === 400
    );
});

test('creates staff with a hashed password', async t => {
    t.mock.method(
        pool,
        'query',
        async (sql, values) => {
            assert.ok(
                sql.includes('INSERT INTO users')
            );

            assert.notEqual(
                values[2],
                validStaff.password
            );

            assert.equal(
                await verifyPassword(
                    validStaff.password,
                    values[2]
                ),
                true
            );

            return {
                rows: [sampleStaff]
            };
        }
    );

    const result = await createStaff(validStaff);

    assert.equal(result.role, 'staff');

    assert.equal(
        result.password_hash,
        undefined
    );
});

test('rejects duplicate staff email addresses', async t => {
    t.mock.method(
        pool,
        'query',
        async () => {
            const error = new Error(
                'Duplicate email'
            );

            error.code = '23505';

            throw error;
        }
    );

    await assert.rejects(
        createStaff(validStaff),
        error => error.status === 409
    );
});

test('updates existing staff information', async t => {
    t.mock.method(
        pool,
        'query',
        async (sql, values) => {
            assert.ok(
                sql.includes("role = 'staff'")
            );

            assert.equal(values[3], 101);

            return {
                rows: [{
                    ...sampleStaff,
                    full_name: values[0]
                }]
            };
        }
    );

    const result = await updateStaff(
        101,
        {
            ...validStaff,
            full_name: 'Updated Staff'
        }
    );

    assert.equal(
        result.full_name,
        'Updated Staff'
    );
});

test('rejects an invalid staff ID', async () => {
    await assert.rejects(
        updateStaff(0, validStaff),
        error => error.status === 400
    );
});

test('returns not found for a missing staff account', async t => {
    t.mock.method(
        pool,
        'query',
        async () => ({
            rows: []
        })
    );

    await assert.rejects(
        updateStaff(99999, validStaff),
        error => error.status === 404
    );
});

test('deactivates a staff account', async t => {
    t.mock.method(
        pool,
        'query',
        async (sql, values) => {
            assert.equal(values[0], false);

            assert.ok(
                sql.includes("role = 'staff'")
            );

            return {
                rows: [{
                    ...sampleStaff,
                    is_active: false
                }]
            };
        }
    );

    const result = await setStaffAvailability(
        101,
        false
    );

    assert.equal(result.is_active, false);
});

test('reactivates a staff account', async t => {
    t.mock.method(
        pool,
        'query',
        async () => ({
            rows: [{
                ...sampleStaff,
                is_active: true
            }]
        })
    );

    const result = await setStaffAvailability(
        101,
        true
    );

    assert.equal(result.is_active, true);
});

test('rejects invalid availability values', async () => {
    await assert.rejects(
        setStaffAvailability(101, 'false'),
        error => error.status === 400
    );
});


// =========================================
// REST API AND AUTHORIZATION TESTS
// =========================================

test('Staff Management REST API', async t => {

    t.mock.method(
        pool,
        'query',
        async (sql, values = []) => {

            // Mock authenticated users.

            if (sql.includes('AND is_active = TRUE')) {
                const roles = {
                    1: 'owner',
                    2: 'staff',
                    3: 'customer'
                };

                const role = roles[values[0]];

                return {
                    rows: role
                        ? [{
                            id: values[0],
                            full_name: 'Test User',
                            email: 'test@example.com',
                            role
                        }]
                        : []
                };
            }

            if (sql.includes('COUNT(*)')) {
                return {
                    rows: [{
                        total_staff: 1,
                        active_staff: 1,
                        inactive_staff: 0
                    }]
                };
            }

            if (sql.includes('INSERT INTO users')) {
                return {
                    rows: [sampleStaff]
                };
            }

            if (sql.includes('UPDATE users')) {
                return {
                    rows: []
                };
            }

            if (
                sql.includes('FROM users') &&
                sql.includes("role = 'staff'")
            ) {
                return {
                    rows: [sampleStaff]
                };
            }

            throw new Error(
                'Unexpected database query'
            );
        }
    );

    // Test-only session middleware.
    // This is not used by the live application.

    const app = createApp({
        sessionHandler(req, res, next) {
            const userId = Number(
                req.get('x-test-user')
            );

            req.session = userId
                ? { userId }
                : {};

            next();
        }
    });

    const server = app.listen(
        0,
        '127.0.0.1'
    );

    try {
        await new Promise((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });

        const base =
            `http://127.0.0.1:${server.address().port}`;

        await t.test(
            'Owner can list staff - 200',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        headers: {
                            'x-test-user': '1'
                        }
                    }
                );

                const result = await response.json();

                assert.equal(response.status, 200);
                assert.equal(result.success, true);
                assert.equal(result.staff.length, 1);
            }
        );

        await t.test(
            'Unauthenticated requests are rejected - 401',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`
                );

                const result = await response.json();

                assert.equal(response.status, 401);
                assert.equal(result.success, false);
            }
        );

        await t.test(
            'Staff cannot manage staff accounts - 403',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        headers: {
                            'x-test-user': '2'
                        }
                    }
                );

                assert.equal(response.status, 403);
            }
        );

        await t.test(
            'Customer cannot manage staff accounts - 403',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        headers: {
                            'x-test-user': '3'
                        }
                    }
                );

                assert.equal(response.status, 403);
            }
        );

        await t.test(
            'Owner can create a staff account - 201',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        method: 'POST',

                        headers: {
                            'x-test-user': '1',
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify(validStaff)
                    }
                );

                const result = await response.json();

                assert.equal(response.status, 201);
                assert.equal(result.staff.role, 'staff');

                assert.equal(
                    result.staff.password_hash,
                    undefined
                );
            }
        );

        await t.test(
            'Invalid staff information is rejected - 400',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        method: 'POST',

                        headers: {
                            'x-test-user': '1',
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify({
                            full_name: ''
                        })
                    }
                );

                const result = await response.json();

                assert.equal(response.status, 400);
                assert.equal(result.success, false);
            }
        );

        await t.test(
            'Missing staff account returns 404',
            async () => {
                const response = await fetch(
                    `${base}/api/staff/99999/availability`,
                    {
                        method: 'PATCH',

                        headers: {
                            'x-test-user': '1',
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify({
                            is_active: false
                        })
                    }
                );

                assert.equal(response.status, 404);
            }
        );

        await t.test(
            'Cross-site account creation is rejected - 403',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        method: 'POST',

                        headers: {
                            'x-test-user': '1',
                            'Content-Type': 'application/json',
                            'Sec-Fetch-Site': 'cross-site'
                        },

                        body: JSON.stringify(validStaff)
                    }
                );

                assert.equal(response.status, 403);
            }
        );

        await t.test(
            'Unsupported content type is rejected - 415',
            async () => {
                const response = await fetch(
                    `${base}/api/staff`,
                    {
                        method: 'POST',

                        headers: {
                            'x-test-user': '1',
                            'Content-Type': 'text/plain'
                        },

                        body: 'Invalid request'
                    }
                );

                assert.equal(response.status, 415);
            }
        );

    } finally {
        await new Promise(resolve => {
            server.close(resolve);
        });
    }
});