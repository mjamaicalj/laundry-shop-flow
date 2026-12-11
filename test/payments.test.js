import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import {
    calculatePaymentBalance,
    getPaymentSummary,
    recordCashPayment
} from '../src/services/payments.service.js';

// =========================================
// TEST CONFIGURATION
// =========================================

process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/test';

const pool = getPool();

const owner = { id: 1, role: 'owner' };
const staff = { id: 21, role: 'staff' };
const customer = { id: 41, role: 'customer' };

const sampleOrder = {
    id: 24,
    customer_id: 41,
    claim_number: 'TEST-LSF-024',
    total_price: '200.00',
    status: 'received'
};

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
// PAYMENT BALANCE TESTS
// =========================================

test('Calculates unpaid order balance', () => {

    const result = calculatePaymentBalance(200);

    assert.equal(result.total_amount, 200);
    assert.equal(result.paid_amount, 0);
    assert.equal(result.balance, 200);
    assert.equal(result.payment_status, 'unpaid');
});

test('Calculates fully paid order balance', () => {

    const result = calculatePaymentBalance(200, [
        {
            amount: '200.00',
            payment_status: 'paid'
        }
    ]);

    assert.equal(result.balance, 0);
    assert.equal(result.payment_status, 'paid');
});

test('Calculates partially paid balance', () => {

    const result = calculatePaymentBalance(200, [
        {
            amount: '50.00',
            payment_status: 'paid'
        }
    ]);

    assert.equal(result.paid_amount, 50);
    assert.equal(result.balance, 150);
    assert.equal(result.payment_status, 'partially_paid');
});

test('Pending payment does not count as paid', () => {

    const result = calculatePaymentBalance(200, [
        {
            amount: '200.00',
            payment_status: 'pending'
        }
    ]);

    assert.equal(result.paid_amount, 0);
    assert.equal(result.balance, 200);
    assert.equal(result.payment_status, 'pending');
});

test('Ignores failed and cancelled payments', () => {

    const result = calculatePaymentBalance(200, [
        {
            amount: '100.00',
            payment_status: 'failed'
        },
        {
            amount: '100.00',
            payment_status: 'cancelled'
        }
    ]);

    assert.equal(result.paid_amount, 0);
    assert.equal(result.balance, 200);
});

test('Handles decimal amounts accurately', () => {

    const result = calculatePaymentBalance('200.35', [
        {
            amount: '100.15',
            payment_status: 'paid'
        }
    ]);

    assert.equal(result.balance, 100.20);
});

test('Rejects invalid monetary values', () => {

    assert.throws(() =>
        calculatePaymentBalance('invalid')
    );
});

test('Rejects negative monetary values', () => {

    assert.throws(() =>
        calculatePaymentBalance(-200)
    );
});

test('Balance does not become negative', () => {

    const result = calculatePaymentBalance(200, [
        {
            amount: '250.00',
            payment_status: 'paid'
        }
    ]);

    assert.equal(result.balance, 0);
});

// =========================================
// PAYMENT SUMMARY TESTS
// =========================================

test('Owner can retrieve payment summary', async t => {

    t.mock.method(pool, 'query', async sql => {

        if (sql.includes('FROM orders')) {
            return queryResult([sampleOrder]);
        }

        if (sql.includes('FROM payments')) {
            return queryResult([]);
        }

        throw new Error('Unexpected query');
    });

    const result = await getPaymentSummary(owner, 24);

    assert.equal(result.order_id, 24);
    assert.equal(result.balance, 200);
});

test('Customer can view their own payment summary', async t => {

    t.mock.method(pool, 'query', async (sql, values) => {

        if (sql.includes('FROM orders')) {

            assert.equal(values[1], customer.id);

            return queryResult([sampleOrder]);
        }

        if (sql.includes('FROM payments')) {
            return queryResult([]);
        }

        throw new Error('Unexpected query');
    });

    const result = await getPaymentSummary(customer, 24);

    assert.equal(result.balance, 200);
});

test('Customer cannot view another customer payment', async t => {

    t.mock.method(pool, 'query', async (sql, values) => {

        assert.ok(sql.includes('customer_id = $2'));

        assert.equal(values[1], customer.id);

        return queryResult([]);
    });

    await assert.rejects(
        () => getPaymentSummary(customer, 25),
        { status: 404 }
    );
});

test('Rejects invalid order ID', async () => {

    await assert.rejects(
        () => getPaymentSummary(owner, 'invalid'),
        { status: 400 }
    );
});

test('Rejects unauthorized payment summary access', async () => {

    await assert.rejects(
        () => getPaymentSummary(null, 24),
        { status: 403 }
    );
});

// =========================================
// MOCK DATABASE TRANSACTIONS
// =========================================

function mockTransaction(t, options = {}) {

    const order = options.order === undefined
        ? { ...sampleOrder }
        : options.order;

    const payments = (options.payments || [])
        .map(payment => ({ ...payment }));

    const commands = [];

    let released = false;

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

                return queryResult(order ? [order] : []);
            }

            if (query.includes('FROM payments')) {

                return queryResult(
                    payments.map(payment => ({ ...payment }))
                );
            }

            if (query.startsWith('UPDATE payments')) {

                for (const payment of payments) {

                    if (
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
                    throw new Error('Database insert failed');
                }

                const payment = {
                    id: 100,
                    order_id: values[0],
                    amount: values[1],
                    payment_method: 'cash',
                    payment_status: 'paid',
                    reference_number: values[2],
                    is_test_mode: false
                };

                payments.push(payment);

                return queryResult([payment]);
            }

            throw new Error('Unexpected database query');
        },

        release() {
            released = true;
        }
    };

    t.mock.method(pool, 'connect', async () => client);

    return {
        commands,
        payments,
        isReleased: () => released
    };
}

// =========================================
// CASH PAYMENT TESTS
// =========================================

test('Owner can record cash payment', async t => {

    const mock = mockTransaction(t);

    const result = await recordCashPayment(owner, 24);

    assert.equal(result.payment.amount, '200.00');

    assert.equal(result.payment.payment_method, 'cash');

    assert.equal(result.payment.payment_status, 'paid');

    assert.equal(result.summary.balance, 0);

    assert.match(
        result.payment.reference_number,
        /^CASH-/
    );

    assert.ok(mock.commands.includes('COMMIT'));

    assert.equal(mock.isReleased(), true);
});

test('Staff can record cash payment', async t => {

    mockTransaction(t);

    const result = await recordCashPayment(staff, 24);

    assert.equal(result.summary.payment_status, 'paid');
});

test('Customer cannot record cash payment', async () => {

    await assert.rejects(
        () => recordCashPayment(customer, 24),
        { status: 403 }
    );
});

test('Rejects duplicate payment for fully paid order', async t => {

    const mock = mockTransaction(t, {
        payments: [
            {
                amount: '200.00',
                payment_method: 'cash',
                payment_status: 'paid'
            }
        ]
    });

    await assert.rejects(
        () => recordCashPayment(owner, 24),
        { status: 409 }
    );

    assert.ok(mock.commands.includes('ROLLBACK'));

    assert.equal(
        mock.commands.some(sql =>
            sql.startsWith('INSERT INTO payments')
        ),
        false
    );
});

test('Records only the remaining unpaid balance', async t => {

    mockTransaction(t, {
        payments: [
            {
                amount: '50.00',
                payment_method: 'cash',
                payment_status: 'paid'
            }
        ]
    });

    const result = await recordCashPayment(owner, 24);

    assert.equal(result.payment.amount, '150.00');

    assert.equal(result.summary.balance, 0);
});

test('Rejects cash while GCash payment is pending', async t => {

    const mock = mockTransaction(t, {
        payments: [
            {
                amount: '200.00',
                payment_method: 'gcash',
                payment_status: 'pending'
            }
        ]
    });

    await assert.rejects(
        () => recordCashPayment(owner, 24),
        { status: 409 }
    );

    assert.ok(mock.commands.includes('ROLLBACK'));
});

test('Cancels previous pending cash placeholder', async t => {

    const mock = mockTransaction(t, {
        payments: [
            {
                amount: '200.00',
                payment_method: 'cash',
                payment_status: 'pending'
            }
        ]
    });

    const result = await recordCashPayment(owner, 24);

    assert.equal(
        mock.payments[0].payment_status,
        'cancelled'
    );

    assert.equal(result.summary.paid_amount, 200);

    assert.equal(result.summary.balance, 0);
});

test('Rejects payment for nonexistent order', async t => {

    mockTransaction(t, {
        order: null
    });

    await assert.rejects(
        () => recordCashPayment(owner, 999999),
        { status: 404 }
    );
});

test('Rejects payment for already claimed laundry', async t => {

    mockTransaction(t, {
        order: {
            ...sampleOrder,
            status: 'claimed'
        }
    });

    await assert.rejects(
        () => recordCashPayment(owner, 24),
        { status: 409 }
    );
});

test('Rolls back payment when database insert fails', async t => {

    const mock = mockTransaction(t, {
        failInsert: true
    });

    await assert.rejects(
        () => recordCashPayment(owner, 24),
        /Database insert failed/
    );

    assert.ok(mock.commands.includes('ROLLBACK'));

    assert.equal(
        mock.commands.includes('COMMIT'),
        false
    );

    assert.equal(mock.isReleased(), true);
});