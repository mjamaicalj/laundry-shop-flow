import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import {
    updateOrderStatus
} from '../src/services/orders.service.js';

// =========================================
// TEST CONFIGURATION
// =========================================

process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/test';

const pool = getPool();

const owner = { id: 1, role: 'owner' };
const staff = { id: 21, role: 'staff' };
const customer = { id: 41, role: 'customer' };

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
// MOCK DATABASE TRANSACTION
// =========================================

function mockRelease(t, options = {}) {

    const order = {
        id: 100,
        status: 'ready',
        total_price: '200.00',
        ...options.order
    };

    const payments = options.payments || [];

    const commands = [];

    let released = false;

    const client = {

        async query(sql, values = []) {

            const query = sql
                .replace(/\s+/g, ' ')
                .trim();

            commands.push(query);

            if (
                ['BEGIN', 'COMMIT', 'ROLLBACK']
                    .includes(query)
            ) {

                return queryResult([]);
            }

            // Retrieve locked laundry order.

            if (query.includes('FOR UPDATE')) {

                return queryResult([order]);
            }

            // Check confirmed payment balance.

            if (query.includes('AS fully_paid')) {

                assert.equal(Number(values[0]), order.id);

                assert.match(
                    query,
                    /payment_status\s*=\s*'paid'/
                );

                if (options.failPaymentQuery) {

                    throw new Error(
                        'Payment verification failed'
                    );
                }

                const paidCents = payments
                    .filter(payment =>
                        payment.payment_status === 'paid'
                    )
                    .reduce(
                        (sum, payment) =>
                            sum +
                            Math.round(
                                Number(payment.amount) * 100
                            ),
                        0
                    );

                const totalCents = Math.round(
                    Number(order.total_price) * 100
                );

                return queryResult([
                    {
                        fully_paid:
                            paidCents >= totalCents
                    }
                ]);
            }

            // Simulate successful status update.

            if (query.startsWith('UPDATE orders')) {

                return queryResult([
                    {
                        ...order,
                        status: values[0]
                    }
                ]);
            }

            // Simulate status history recording.

            if (
                query.startsWith(
                    'INSERT INTO order_status_history'
                )
            ) {

                return queryResult([]);
            }

            throw new Error(
                `Unexpected database query: ${query}`
            );
        },

        release() {
            released = true;
        }
    };

    t.mock.method(
        pool,
        'connect',
        async () => client
    );

    return {
        commands,
        isReleased: () => released
    };
}

// =========================================
// SUCCESSFUL RELEASE TESTS
// =========================================

test('Owner can release fully paid ready laundry', async t => {

    const mock = mockRelease(t, {
        payments: [
            {
                amount: '200.00',
                payment_status: 'paid'
            }
        ]
    });

    const result = await updateOrderStatus(
        owner,
        100,
        { status: 'claimed' }
    );

    assert.equal(result.status, 'claimed');

    assert.ok(mock.commands.includes('COMMIT'));

    assert.equal(mock.isReleased(), true);
});

test('Staff can release fully paid ready laundry', async t => {

    mockRelease(t, {
        payments: [
            {
                amount: '200.00',
                payment_status: 'paid'
            }
        ]
    });

    const result = await updateOrderStatus(
        staff,
        100,
        { status: 'claimed' }
    );

    assert.equal(result.status, 'claimed');
});

test('Multiple confirmed payments can settle full balance', async t => {

    mockRelease(t, {
        payments: [
            {
                amount: '50.00',
                payment_status: 'paid'
            },
            {
                amount: '150.00',
                payment_status: 'paid'
            }
        ]
    });

    const result = await updateOrderStatus(
        owner,
        100,
        { status: 'claimed' }
    );

    assert.equal(result.status, 'claimed');
});

// =========================================
// INVALID PAYMENT TESTS
// =========================================

const invalidPayments = [
    {
        name: 'Unpaid order cannot be released',
        payments: []
    },
    {
        name: 'Partially paid order cannot be released',
        payments: [
            {
                amount: '100.00',
                payment_status: 'paid'
            }
        ]
    },
    {
        name: 'Pending payment cannot authorize release',
        payments: [
            {
                amount: '200.00',
                payment_status: 'pending'
            }
        ]
    },
    {
        name: 'Failed payment cannot authorize release',
        payments: [
            {
                amount: '200.00',
                payment_status: 'failed'
            }
        ]
    },
    {
        name: 'Cancelled payment cannot authorize release',
        payments: [
            {
                amount: '200.00',
                payment_status: 'cancelled'
            }
        ]
    },
    {
        name: 'One cent remaining balance prevents release',
        payments: [
            {
                amount: '199.99',
                payment_status: 'paid'
            }
        ]
    }
];

for (const item of invalidPayments) {

    test(item.name, async t => {

        const mock = mockRelease(t, {
            payments: item.payments
        });

        await assert.rejects(

            () => updateOrderStatus(
                owner,
                100,
                { status: 'claimed' }
            ),

            {
                status: 409
            }
        );

        assert.ok(
            mock.commands.includes('ROLLBACK')
        );

        assert.equal(
            mock.commands.some(sql =>
                sql.startsWith('UPDATE orders')
            ),
            false
        );

        assert.equal(mock.isReleased(), true);
    });
}

// =========================================
// STATUS AND AUTHORIZATION TESTS
// =========================================

test('Paid laundry cannot skip washing stages', async t => {

    const mock = mockRelease(t, {
        order: {
            status: 'washing'
        },
        payments: [
            {
                amount: '200.00',
                payment_status: 'paid'
            }
        ]
    });

    await assert.rejects(
        () => updateOrderStatus(
            owner,
            100,
            { status: 'claimed' }
        )
    );

    assert.equal(
        mock.commands.some(sql =>
            sql.startsWith('UPDATE orders')
        ),
        false
    );
});

test('Claimed laundry cannot be released again', async t => {

    const mock = mockRelease(t, {
        order: {
            status: 'claimed'
        }
    });

    await assert.rejects(
        () => updateOrderStatus(
            owner,
            100,
            { status: 'claimed' }
        )
    );

    assert.equal(
        mock.commands.some(sql =>
            sql.startsWith('UPDATE orders')
        ),
        false
    );
});

test('Customer cannot release laundry', async () => {

    await assert.rejects(
        () => updateOrderStatus(
            customer,
            100,
            { status: 'claimed' }
        ),
        { status: 403 }
    );
});

test('Unpaid laundry can continue normal processing', async t => {

    const mock = mockRelease(t, {
        order: {
            status: 'received'
        },
        payments: []
    });

    const result = await updateOrderStatus(
        staff,
        100,
        { status: 'washing' }
    );

    assert.equal(result.status, 'washing');

    assert.equal(
        mock.commands.some(sql =>
            sql.includes('AS fully_paid')
        ),
        false
    );

    assert.ok(mock.commands.includes('COMMIT'));
});

test('Payment verification failure prevents release', async t => {

    const mock = mockRelease(t, {
        failPaymentQuery: true
    });

    await assert.rejects(
        () => updateOrderStatus(
            owner,
            100,
            { status: 'claimed' }
        ),
        /Payment verification failed/
    );

    assert.ok(mock.commands.includes('ROLLBACK'));

    assert.equal(
        mock.commands.some(sql =>
            sql.startsWith('UPDATE orders')
        ),
        false
    );

    assert.equal(mock.isReleased(), true);
});