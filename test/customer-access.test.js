
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import { getPool } from '../src/db/connection.js';
import { createApp } from '../src/app.js';

// =========================================
// TEST CONFIGURATION
// =========================================

process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/test';

const pool = getPool();

const customer = {
    id: 41,
    full_name: 'Test Customer',
    email: 'customer@example.test',
    role: 'customer',
    is_active: true
};

const sampleOrders = [
    {
        id: 1,
        customer_id: 41,
        claim_number: 'TEST-LSF-001',
        service_name: 'Wash and Dry',
        weight: '5.00',
        total_price: '300.00',
        status: 'received'
    },
    {
        id: 2,
        customer_id: 42,
        claim_number: 'TEST-LSF-002',
        service_name: 'Wash and Fold',
        weight: '3.00',
        total_price: '240.00',
        status: 'ready'
    }
];

// Simulate PostgreSQL query responses.

function queryResult(rows) {
    return {
        rows,
        rowCount: rows.length
    };
}

after(async () => {
    await pool.end();
});

// =========================================
// CUSTOMER AUTHORIZATION TEST SUITE
// =========================================

test('Customer API access and ownership', async t => {

    // =====================================
    // MOCK DATABASE QUERIES
    // =====================================

    t.mock.method(pool, 'query', async (sql, values = []) => {

        const query = sql.replace(/\s+/g, ' ').trim();

        // Authentication lookup.

        if (/\bFROM users\b/i.test(query)) {

            return queryResult(
                Number(values[0]) === customer.id
                    ? [customer]
                    : []
            );
        }

        // Laundry status history.

        if (/\bFROM order_status_history\b/i.test(query)) {

            const orderId = Number(values[0]);

            return queryResult(
                orderId === 1
                    ? [
                        {
                            order_id: 1,
                            status: 'received',
                            remarks: 'Order received.'
                        }
                    ]
                    : []
            );
        }

        // Single order and customer ownership.

        if (
            /\bFROM orders\b/i.test(query) &&
            query.includes('o.customer_id = $2')
        ) {

            const orderId = Number(values[0]);
            const customerId = Number(values[1]);

            assert.equal(
                customerId,
                customer.id,
                'Customer ownership filter is required.'
            );

            const rows = sampleOrders.filter(order =>
                order.id === orderId &&
                order.customer_id === customerId
            );

            return queryResult(rows);
        }

        // Customer order list.

        if (
            /\bFROM orders\b/i.test(query) &&
            query.includes('o.customer_id = $1')
        ) {

            const customerId = Number(values[0]);

            assert.equal(
                customerId,
                customer.id,
                'Authenticated customer ID is required.'
            );

            const rows = sampleOrders.filter(order =>
                order.customer_id === customerId
            );

            return queryResult(rows);
        }

        throw new Error(
            'Unexpected database query during testing.'
        );
    });

    // =====================================
    // TEST-ONLY SESSION MIDDLEWARE
    // =====================================

    const app = createApp({

        sessionHandler(req, res, next) {

            req.session =
                req.get('X-Test-Session') === 'customer'
                    ? { userId: customer.id }
                    : {};

            next();
        }
    });

    const server = app.listen(0, '127.0.0.1');

    try {

        await once(server, 'listening');

        const baseUrl =
            `http://127.0.0.1:${server.address().port}`;

        // =================================
        // HTTP REQUEST HELPER
        // =================================

        async function request(
            path,
            method = 'GET',
            body,
            authenticated = true
        ) {

            const headers = {};

            if (authenticated) {
                headers['X-Test-Session'] = 'customer';
            }

            if (body !== undefined) {
                headers['Content-Type'] =
                    'application/json';
            }

            const response = await fetch(
                `${baseUrl}${path}`,
                {
                    method,
                    headers,

                    ...(body !== undefined
                        ? { body: JSON.stringify(body) }
                        : {})
                }
            );

            const contentType =
                response.headers.get('content-type') || '';

            const responseBody =
                contentType.includes('application/json')
                    ? await response.json()
                    : await response.arrayBuffer();

            return {
                status: response.status,
                body: responseBody
            };
        }

        // =================================
        // POSITIVE TEST CASES
        // =================================

        await t.test(
            'Customer can access their own profile',
            async () => {

                const result = await request(
                    '/api/auth/me'
                );

                assert.equal(result.status, 200);

                assert.equal(
                    result.body.user.role,
                    'customer'
                );
            }
        );

        await t.test(
            'Customer receives only their own orders',
            async () => {

                const result = await request(
                    '/api/orders'
                );

                assert.equal(result.status, 200);
                assert.equal(result.body.orders.length, 1);
                assert.equal(result.body.orders[0].id, 1);

                assert.equal(
                    result.body.orders[0].customer_id,
                    customer.id
                );
            }
        );

        await t.test(
            'Customer can view their own order details',
            async () => {

                const result = await request(
                    '/api/orders/1'
                );

                assert.equal(result.status, 200);
                assert.equal(result.body.order.id, 1);
            }
        );

        // =================================
        // OWNERSHIP PROTECTION
        // =================================

        await t.test(
            'Customer cannot view another customer order',
            async () => {

                const result = await request(
                    '/api/orders/2'
                );

                assert.equal(result.status, 404);
            }
        );

        await t.test(
            'Customer cannot generate another customer QR',
            async () => {

                const result = await request(
                    '/api/orders/2/claim-qr'
                );

                assert.equal(result.status, 404);
            }
        );

        await t.test(
            'Nonexistent laundry order returns 404',
            async () => {

                const result = await request(
                    '/api/orders/999999'
                );

                assert.equal(result.status, 404);
            }
        );

        // =================================
        // RESTRICTED MANAGEMENT ENDPOINTS
        // =================================

        const restrictedEndpoints = [
            '/api/dashboard/analytics',
            '/api/staff',
            '/api/staff-operations',
            '/api/notifications',
            '/api/unclaimed',
            '/api/orders/customers',
            '/api/services/manage'
        ];

        for (const endpoint of restrictedEndpoints) {

            await t.test(
                `Customer cannot access ${endpoint}`,
                async () => {

                    const result = await request(endpoint);

                    assert.equal(result.status, 403);
                }
            );
        }

        // =================================
        // RESTRICTED WRITE OPERATIONS
        // =================================

        await t.test(
            'Customer cannot create laundry orders',
            async () => {

                const result = await request(
                    '/api/orders',
                    'POST',
                    {
                        customer_id: 41,
                        service_id: 1,
                        weight: 5
                    }
                );

                assert.equal(result.status, 403);
            }
        );

        await t.test(
            'Customer cannot modify laundry orders',
            async () => {

                const result = await request(
                    '/api/orders/1',
                    'PUT',
                    {
                        weight: 10
                    }
                );

                assert.equal(result.status, 403);
            }
        );

        await t.test(
            'Customer cannot change laundry status',
            async () => {

                const result = await request(
                    '/api/orders/1/status',
                    'PATCH',
                    {
                        status: 'ready'
                    }
                );

                assert.equal(result.status, 403);
            }
        );

        await t.test(
            'Customer cannot delete laundry orders',
            async () => {

                const result = await request(
                    '/api/orders/1',
                    'DELETE'
                );

                assert.equal(result.status, 403);
            }
        );

        // =================================
        // UNAUTHENTICATED ACCESS
        // =================================

        await t.test(
            'Unauthenticated user cannot list orders',
            async () => {

                const result = await request(
                    '/api/orders',
                    'GET',
                    undefined,
                    false
                );

                assert.equal(result.status, 401);
            }
        );

        await t.test(
            'Unauthenticated user cannot view order details',
            async () => {

                const result = await request(
                    '/api/orders/1',
                    'GET',
                    undefined,
                    false
                );

                assert.equal(result.status, 401);
            }
        );

    } finally {

        await new Promise((resolve, reject) => {

            server.close(error => {

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }

            });
        });
    }
});
