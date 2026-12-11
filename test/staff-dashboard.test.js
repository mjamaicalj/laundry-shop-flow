import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import { createApp } from '../src/app.js';

import {
    getStaffDashboard
} from '../src/services/staff-dashboard.service.js';


// =========================================
// TEST CONFIGURATION
// =========================================

process.env.DATABASE_URL ||=
    'postgresql://test:test@localhost:5432/test';

const pool = getPool();

const sampleSummary = {
    received_today: 5,
    in_progress: 10,
    ready_for_pickup: 7,
    claimed_today: 3,
    received: 4,
    washing: 4,
    drying: 3,
    folding: 3,
    ready: 7,
    claimed: 3,
    overdue_pickups: 2
};

const sampleOrder = {
    id: 1,
    claim_number: 'TEST-LSF-001',
    customer_name: 'Demo Customer',
    service_name: 'Wash and Fold',
    weight: '5.00',
    status: 'received'
};

const emptySummary = Object.fromEntries(
    Object.keys(sampleSummary).map(key => [key, 0])
);

after(async () => {
    await pool.end();
});


// =========================================
// SERVICE TESTS
// =========================================

test('returns staff operational statistics', async t => {

    t.mock.method(pool, 'query', async sql => {

        if (sql.includes('COUNT(*)')) {
            return {
                rows: [sampleSummary]
            };
        }

        return {
            rows: [sampleOrder]
        };
    });

    const result = await getStaffDashboard();

    assert.equal(
        result.summary.received_today,
        5
    );

    assert.equal(
        result.summary.in_progress,
        10
    );

    assert.equal(
        result.summary.ready_for_pickup,
        7
    );

    assert.equal(
        result.summary.claimed_today,
        3
    );

    assert.equal(
        result.summary.overdue_pickups,
        2
    );
});

test('returns recent laundry orders', async t => {

    t.mock.method(pool, 'query', async sql => {

        if (sql.includes('COUNT(*)')) {
            return {
                rows: [sampleSummary]
            };
        }

        assert.ok(sql.includes('LIMIT 10'));

        return {
            rows: [sampleOrder]
        };
    });

    const result = await getStaffDashboard();

    assert.equal(
        result.recent_orders.length,
        1
    );

    assert.equal(
        result.recent_orders[0].claim_number,
        'TEST-LSF-001'
    );
});

test('handles an empty laundry database', async t => {

    t.mock.method(pool, 'query', async sql => {

        if (sql.includes('COUNT(*)')) {
            return {
                rows: [emptySummary]
            };
        }

        return {
            rows: []
        };
    });

    const result = await getStaffDashboard();

    assert.deepEqual(
        result.summary,
        emptySummary
    );

    assert.deepEqual(
        result.recent_orders,
        []
    );
});

test('uses Philippine timezone for daily statistics', async t => {

    t.mock.method(pool, 'query', async sql => {

        if (sql.includes('COUNT(*)')) {

            assert.ok(
                sql.includes('Asia/Manila')
            );

            return {
                rows: [sampleSummary]
            };
        }

        return {
            rows: []
        };
    });

    await getStaffDashboard();
});

test('does not request financial analytics', async t => {

    t.mock.method(pool, 'query', async sql => {

        assert.ok(
            !sql.includes('total_price')
        );

        assert.ok(
            !sql.includes('payments')
        );

        assert.ok(
            !sql.includes('password_hash')
        );

        return {
            rows: sql.includes('COUNT(*)')
                ? [sampleSummary]
                : [sampleOrder]
        };
    });

    await getStaffDashboard();
});

test('rejects a failed database operation', async t => {

    t.mock.method(pool, 'query', async () => {

        throw new Error(
            'Database unavailable'
        );
    });

    await assert.rejects(
        getStaffDashboard(),
        /Database unavailable/
    );
});


// =========================================
// REST API AND AUTHORIZATION TESTS
// =========================================

test('Staff Operations REST API', async t => {

    let databaseFailure = false;

    t.mock.method(
        pool,
        'query',
        async (sql, values = []) => {

            // Mock authenticated accounts.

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
                            full_name: 'Demo User',
                            email: 'demo@example.com',
                            role
                        }]
                        : []
                };
            }

            if (databaseFailure) {

                throw new Error(
                    'Simulated database failure'
                );
            }

            if (sql.includes('COUNT(*)')) {

                return {
                    rows: [sampleSummary]
                };
            }

            if (sql.includes('FROM orders')) {

                return {
                    rows: [sampleOrder]
                };
            }

            throw new Error(
                'Unexpected database query'
            );
        }
    );

    // Test-only session middleware.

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

        const endpoint =
            `${base}/api/staff-operations`;


        await t.test(
            'Staff can access operational dashboard - 200',
            async () => {

                const response = await fetch(endpoint, {
                    headers: {
                        'x-test-user': '2'
                    }
                });

                const result = await response.json();

                assert.equal(response.status, 200);

                assert.equal(result.success, true);

                assert.equal(
                    result.summary.in_progress,
                    10
                );

                assert.equal(
                    result.recent_orders.length,
                    1
                );
            }
        );


        await t.test(
            'Unauthenticated access is rejected - 401',
            async () => {

                const response = await fetch(
                    endpoint
                );

                assert.equal(response.status, 401);

                const result = await response.json();

                assert.equal(result.success, false);
            }
        );


        await t.test(
            'Owner cannot access staff-only endpoint - 403',
            async () => {

                const response = await fetch(endpoint, {
                    headers: {
                        'x-test-user': '1'
                    }
                });

                assert.equal(response.status, 403);
            }
        );


        await t.test(
            'Customer cannot access staff operations - 403',
            async () => {

                const response = await fetch(endpoint, {
                    headers: {
                        'x-test-user': '3'
                    }
                });

                assert.equal(response.status, 403);
            }
        );


        await t.test(
            'Unavailable account is rejected - 401',
            async () => {

                const response = await fetch(endpoint, {
                    headers: {
                        'x-test-user': '999'
                    }
                });

                assert.equal(response.status, 401);
            }
        );


        await t.test(
            'Operational records are not cached',
            async () => {

                const response = await fetch(endpoint, {
                    headers: {
                        'x-test-user': '2'
                    }
                });

                assert.equal(response.status, 200);

                assert.equal(
                    response.headers.get('cache-control'),
                    'no-store'
                );
            }
        );


        await t.test(
            'Unknown endpoint returns 404',
            async () => {

                const response = await fetch(
                    `${endpoint}/unknown`,
                    {
                        headers: {
                            'x-test-user': '2'
                        }
                    }
                );

                const result = await response.json();

                assert.equal(response.status, 404);

                assert.equal(result.success, false);
            }
        );


        await t.test(
            'Database failure returns a safe JSON error - 500',
            async () => {

                databaseFailure = true;

                try {

                    const response = await fetch(endpoint, {
                        headers: {
                            'x-test-user': '2'
                        }
                    });

                    const result = await response.json();

                    assert.equal(response.status, 500);

                    assert.equal(result.success, false);

                    assert.equal(
                        result.message,
                        'An internal server error occurred.'
                    );

                } finally {

                    databaseFailure = false;
                }
            }
        );

    } finally {

        await new Promise(resolve => {

            server.close(resolve);
        });
    }
});