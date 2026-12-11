
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';
import { hitpayService } from '../src/services/hitpay.service.js';
import {
    synchronizeHitPayPayment
} from '../src/services/hitpay-webhook.service.js';

// Isolated mock configuration
process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/test';

process.env.HITPAY_MODE = 'sandbox';

process.env.HITPAY_BASE_URL =
    'https://api.sandbox.hit-pay.com';

const pool = getPool();

after(async () => {
    await pool.end();
});

function setup(t, options = {}) {

    const payment = {
        id: 1,
        order_id: 10,
        provider: 'HitPay',
        provider_request_id: 'TEST-REQUEST-001',
        payment_method: 'online',
        payment_status: 'pending',
        reference_number: 'TEST-LSF-001',
        is_test_mode: true,
        amount: '100.00',
        ...options.local
    };

    const remote = {
        id: 'TEST-REQUEST-001',
        reference_number: 'TEST-LSF-001',
        currency: 'PHP',
        amount: '100.00',
        status: 'completed',
        payments: [{
            id: 'TEST-TRANSACTION-001',
            status: 'succeeded',
            amount: '100.00',
            currency: 'php',
            payment_type: 'gcash'
        }],
        ...options.remote
    };

    const updates = [];

    t.mock.method(
        hitpayService,
        'getPaymentRequest',
        async () => remote
    );

    t.mock.method(pool, 'query', async () => ({
        rowCount: 1,
        rows: [{
            id: payment.id,
            order_id: payment.order_id
        }]
    }));

    const client = {

        async query(sql, values = []) {

            const statement = sql.trim();

            if (statement.includes('UPDATE payments')) {

                updates.push(values);

                return { rowCount: 1 };
            }

            if (statement.includes('SUM(amount)')) {

                return {
                    rows: [{ total: '0.00' }]
                };
            }

            if (statement.includes('FROM orders')) {

                return {
                    rowCount: 1,
                    rows: [{
                        id: 10,
                        total_price: '100.00'
                    }]
                };
            }

            if (statement.includes('FROM payments')) {

                return {
                    rowCount: 1,
                    rows: [payment]
                };
            }

            if (
                ['BEGIN', 'COMMIT', 'ROLLBACK']
                    .includes(statement)
            ) {
                return {};
            }

            throw new Error('Unexpected SQL: ' + statement);
        },

        release() {}
    };

    t.mock.method(pool, 'connect', async () => client);

    return updates;
}

test('Successful GCash payment becomes paid', async t => {

    const updates = setup(t);

    const result = await synchronizeHitPayPayment(
        'TEST-REQUEST-001'
    );

    assert.equal(result.status, 'paid');
    assert.equal(updates.length, 1);
    assert.equal(updates[0][0], 'paid');
    assert.equal(updates[0][2], 'TEST-TRANSACTION-001');
    assert.equal(updates[0][3], 'gcash');
});

test('Duplicate confirmation does not record another payment', async t => {

    const updates = setup(t, {
        local: { payment_status: 'paid' }
    });

    const result = await synchronizeHitPayPayment(
        'TEST-REQUEST-001'
    );

    assert.equal(result.duplicate, true);
    assert.equal(updates.length, 0);
});

test('Rejects mismatched payment amount', async t => {

    const updates = setup(t, {
        remote: { amount: '1.00' }
    });

    await assert.rejects(
        synchronizeHitPayPayment('TEST-REQUEST-001'),
        /mismatch/i
    );

    assert.equal(updates.length, 0);
});

test('Pending transaction remains unpaid', async t => {

    const updates = setup(t, {
        remote: {
            status: 'pending',
            payments: []
        }
    });

    const result = await synchronizeHitPayPayment(
        'TEST-REQUEST-001'
    );

    assert.equal(result.status, 'pending');
    assert.equal(updates.length, 0);
});

test('Failed transaction is not marked paid', async t => {

    const updates = setup(t, {
        remote: {
            status: 'failed',
            payments: []
        }
    });

    const result = await synchronizeHitPayPayment(
        'TEST-REQUEST-001'
    );

    assert.equal(result.status, 'failed');
    assert.equal(updates[0][0], 'failed');
});

test('Expired transaction is treated as cancelled', async t => {

    const updates = setup(t, {
        remote: {
            status: 'expired',
            payments: []
        }
    });

    const result = await synchronizeHitPayPayment(
        'TEST-REQUEST-001'
    );

    assert.equal(result.status, 'cancelled');
    assert.equal(updates[0][0], 'cancelled');
});
