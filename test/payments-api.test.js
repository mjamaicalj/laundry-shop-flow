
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

const users = [
    {
        id: 1,
        full_name: 'Test Owner',
        email: 'owner@example.test',
        role: 'owner'
    },
    {
        id: 21,
        full_name: 'Test Staff',
        email: 'staff@example.test',
        role: 'staff'
    },
    {
        id: 41,
        full_name: 'Test Customer',
        email: 'customer@example.test',
        role: 'customer'
    }
];

const orders = [
    {
        id: 24,
        customer_id: 41,
        claim_number: 'TEST-LSF-024',
        total_price: '200.00',
        status: 'ready'
    },
    {
        id: 25,
        customer_id: 42,
        claim_number: 'TEST-LSF-025',
        total_price: '300.00',
        status: 'ready'
    }
];

after(async () => {
    await pool.end();
});

function queryResult(rows) {
    return {
        rows,
        rowCount: rows.length
    };
}

// =========================================
// MOCK DATABASE AND HTTP SERVER
// =========================================

async function setup(t, options = {}) {

    const payments = [];
    const commands = [];

    let released = false;
    let transactionCount = 0;

    t.mock.method(pool, 'query', async (
        sql,
        values = []
    ) => {

        const query = sql.replace(/\s+/g, ' ').trim();

        // Authentication lookup.

        if (/\bFROM users\b/i.test(query)) {

            return queryResult(
                users.filter(user =>
                    user.id === Number(values[0])
                )
            );
        }

        // Payment summary and customer ownership.

        if (/\bFROM orders\b/i.test(query)) {

            let rows = orders.filter(order =>
                order.id === Number(values[0])
            );

            if (
    values.length > 1 &&
    values[1] !== null &&
    values[1] !== undefined
) {

    assert.match(
        query,
        /customer_id\s*=\s*\$2/
    );

    rows = rows.filter(order =>
        order.customer_id === Number(values[1])
    );
}

            return queryResult(rows);
        }

        if (/\bFROM payments\b/i.test(query)) {

            return queryResult(
                payments.filter(payment =>
                    payment.order_id === Number(values[0])
                )
            );
        }

        throw new Error('Unexpected database query.');
    });

    // Simulated database transaction.

    const client = {

        async query(sql, values = []) {

            const query = sql.replace(/\s+/g, ' ').trim();

            commands.push(query);

            if (
                ['BEGIN', 'COMMIT', 'ROLLBACK']
                    .includes(query)
            ) {
                return queryResult([]);
            }

            if (query.includes('FROM orders')) {

                assert.ok(query.includes('FOR UPDATE'));

                return queryResult(
                    orders.filter(order =>
                        order.id === Number(values[0])
                    )
                );
            }

            if (query.includes('FROM payments')) {

                return queryResult(
                    payments.filter(payment =>
                        payment.order_id === Number(values[0])
                    )
                );
            }

            if (query.startsWith('UPDATE payments')) {

                for (const payment of payments) {

                    if (
                        payment.order_id === Number(values[0]) &&
                        payment.payment_method === 'cash' &&
                        payment.payment_status === 'pending'
                    ) {
                        payment.payment_status = 'cancelled';
                    }
                }

                return queryResult([]);
            }

            if (query.startsWith('INSERT INTO payments')) {

                if (options.failInsert) {
                    throw new Error('Simulated database failure.');
                }

                const payment = {
                    id: payments.length + 100,
                    order_id: Number(values[0]),
                    amount: values[1],
                    payment_method: 'cash',
                    payment_status: 'paid',
                    reference_number: values[2],
                    is_test_mode: false
                };

                payments.push(payment);

                return queryResult([payment]);
            }

            throw new Error('Unexpected transaction query.');
        },

        release() {
            released = true;
        }
    };

    t.mock.method(pool, 'connect', async () => {

        transactionCount++;

        return client;
    });

    // Test-only session middleware.

    const app = createApp({

        sessionHandler(req, res, next) {

            const role = req.get('X-Test-Session');

            const user = users.find(
                account => account.role === role
            );

            req.session = user
                ? { userId: user.id }
                : {};

            next();
        }
    });

    const server = app.listen(0, '127.0.0.1');

    t.after(async () => {

        await new Promise((resolve, reject) => {

            server.close(error => {

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });
    });

    await once(server, 'listening');

    const baseUrl =
        `http://127.0.0.1:${server.address().port}`;

    // HTTP request helper.

    async function request(path, {
        method = 'GET',
        role = 'owner',
        body,
        headers = {}
    } = {}) {

        const requestHeaders = {};

        if (role) {
            requestHeaders['X-Test-Session'] = role;
        }

        if (body !== undefined) {
            requestHeaders['Content-Type'] =
                'application/json';
        }

        Object.assign(requestHeaders, headers);

        const response = await fetch(
            `${baseUrl}/api/payments${path}`,
            {
                method,
                headers: requestHeaders,

                ...(body !== undefined
                    ? { body: JSON.stringify(body) }
                    : {})
            }
        );

        assert.match(
            response.headers.get('content-type') || '',
            /application\/json/
        );

        return {
            status: response.status,
            body: await response.json(),
            headers: response.headers
        };
    }

    return {
        request,
        payments,
        commands,
        isReleased: () => released,
        transactionCount: () => transactionCount
    };
}

function assertError(result, expectedStatus) {

    assert.equal(result.status, expectedStatus);

    assert.equal(result.body.success, false);

    assert.equal(
        typeof (result.body.message ?? result.body.error),
        'string'
    );
}

// =========================================
// PAYMENT SUMMARY TESTS
// =========================================

test('Owner can retrieve payment summary — 200', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/24');

    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    assert.equal(result.body.summary.order_id, 24);
    assert.equal(result.body.summary.total_amount, 200);
    assert.equal(result.body.summary.balance, 200);

    assert.match(
        result.headers.get('cache-control') || '',
        /no-store/
    );
});

test('Customer can retrieve own payment summary — 200', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/24', {
        role: 'customer'
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.summary.order_id, 24);
    assert.equal(result.body.summary.balance, 200);
});

test('Customer cannot view another customer payment — 404', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/25', {
        role: 'customer'
    });

    assertError(result, 404);
});

test('Nonexistent order returns 404', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/999999');

    assertError(result, 404);
});

test('Invalid payment summary order ID returns 400', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/invalid');

    assertError(result, 400);
});

// =========================================
// AUTHENTICATION AND AUTHORIZATION
// =========================================

test('Unauthenticated payment summary returns 401', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/24', {
        role: null
    });

    assertError(result, 401);
});

test('Unauthenticated cash recording returns 401', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        role: null,
        body: {}
    });

    assertError(result, 401);
    assert.equal(api.transactionCount(), 0);
});

test('Customer cash recording is forbidden — 403', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        role: 'customer',
        body: {}
    });

    assertError(result, 403);
    assert.equal(api.transactionCount(), 0);
    assert.equal(api.payments.length, 0);
});

// =========================================
// SUCCESSFUL CASH PAYMENT
// =========================================

test('Owner can record cash payment — 201', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {}
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.success, true);

    assert.equal(
        Number(result.body.payment.amount),
        200
    );

    assert.equal(
        result.body.payment.payment_method,
        'cash'
    );

    assert.match(
        result.body.payment.reference_number,
        /^CASH-/
    );

    assert.equal(result.body.summary.balance, 0);

    assert.equal(
        result.body.summary.payment_status,
        'paid'
    );

    assert.ok(api.commands.includes('COMMIT'));
    assert.equal(api.isReleased(), true);

    // Verify the updated balance through GET.

    const summary = await api.request('/orders/24');

    assert.equal(summary.status, 200);
    assert.equal(summary.body.summary.balance, 0);
});

test('Staff can record cash payment — 201', async t => {

    const { request } = await setup(t);

    const result = await request('/orders/24/cash', {
        method: 'POST',
        role: 'staff',
        body: {}
    });

    assert.equal(result.status, 201);

    assert.equal(
        result.body.summary.payment_status,
        'paid'
    );
});

// =========================================
// CASH PAYMENT CONFLICTS
// =========================================

test('Duplicate cash payment returns 409', async t => {

    const api = await setup(t);

    const first = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {}
    });

    assert.equal(first.status, 201);

    const second = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {}
    });

    assertError(second, 409);

    assert.equal(api.payments.length, 1);
    assert.ok(api.commands.includes('ROLLBACK'));
});

test('Cash payment for nonexistent order returns 404', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/999999/cash', {
        method: 'POST',
        body: {}
    });

    assertError(result, 404);

    assert.equal(api.payments.length, 0);
    assert.ok(api.commands.includes('ROLLBACK'));
});

test('Cash payment with invalid order ID returns 400', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/invalid/cash', {
        method: 'POST',
        body: {}
    });

    assertError(result, 400);
    assert.equal(api.payments.length, 0);
});

// =========================================
// REQUEST VALIDATION AND SECURITY
// =========================================

test('Rejects client-supplied payment amount — 400', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: { amount: 1 }
    });

    assertError(result, 400);

    assert.equal(api.transactionCount(), 0);
    assert.equal(api.payments.length, 0);
});

test('Rejects array request body — 400', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: []
    });

    assertError(result, 400);
    assert.equal(api.transactionCount(), 0);
});

test('Rejects unsupported content type — 415', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {},
        headers: {
            'Content-Type': 'text/plain'
        }
    });

    assertError(result, 415);
    assert.equal(api.transactionCount(), 0);
});

test('Rejects cross-site payment request — 403', async t => {

    const api = await setup(t);

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {},
        headers: {
            'Sec-Fetch-Site': 'cross-site'
        }
    });

    assertError(result, 403);

    assert.equal(api.transactionCount(), 0);
    assert.equal(api.payments.length, 0);
});

// =========================================
// DATABASE FAILURE HANDLING
// =========================================

test('Payment database failure returns 500 and rolls back', async t => {

    const api = await setup(t, {
        failInsert: true
    });

    const result = await api.request('/orders/24/cash', {
        method: 'POST',
        body: {}
    });

    assertError(result, 500);

    assert.ok(api.commands.includes('ROLLBACK'));

    assert.equal(
        api.commands.includes('COMMIT'),
        false
    );

    assert.equal(api.payments.length, 0);
    assert.equal(api.isReleased(), true);
});
