
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';

import { getPool } from '../src/db/connection.js';
import { createApp } from '../src/app.js';

import {
    hitpayService
} from '../src/services/hitpay.service.js';

// TEST CONFIGURATION ONLY

process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/test';

process.env.HITPAY_MODE = 'sandbox';

process.env.HITPAY_BASE_URL =
    'https://api.sandbox.hit-pay.com';

process.env.HITPAY_WEBHOOK_SALT =
    'laundryshopflow-test-webhook-salt';

process.env.HITPAY_CHECKOUT_ENABLED = 'false';

const pool = getPool();

after(async () => {
    await pool.end();
});

function sign(body) {

    return createHmac(
        'sha256',
        process.env.HITPAY_WEBHOOK_SALT
    )
        .update(body)
        .digest('hex');
}

test('HitPay webhook HTTP security', async t => {

    // Mock provider response.

    const provider = t.mock.method(
        hitpayService,
        'getPaymentRequest',
        async id => ({
            id,
            reference_number: 'TEST-REFERENCE',
            status: 'completed',
            amount: '150.00',
            currency: 'PHP'
        })
    );

    // Mock database lookup.
    // Never connect to the actual database.

    t.mock.method(pool, 'query', async () => ({
        rows: [],
        rowCount: 0
    }));

    t.mock.method(pool, 'connect', async () => {
        throw new Error('Unexpected database connection.');
    });

    const app = createApp({

        sessionHandler(req, res, next) {
            req.session = {};
            next();
        }
    });

    const server = app.listen(0, '127.0.0.1');

    await once(server, 'listening');

    const url =
        `http://127.0.0.1:${server.address().port}` +
        '/api/webhooks/hitpay';

    async function request(body, signature) {

        const headers = {
            'Content-Type': 'application/json'
        };

        if (signature !== undefined) {

            headers['Hitpay-Signature'] = signature;
        }

        const response = await fetch(url, {
            method: 'POST',
            headers,
            body
        });

        return {
            status: response.status,
            body: await response.json()
        };
    }

    const body = JSON.stringify({
        id: 'TEST-PAYMENT-001',
        status: 'completed',
        amount: '150.00',
        currency: 'PHP'
    });

    try {

        await t.test(
            'Rejects missing signature — 401',
            async () => {

                const result = await request(body);

                assert.equal(result.status, 401);
                assert.equal(result.body.success, false);
            }
        );

        await t.test(
            'Rejects invalid signature — 401',
            async () => {

                const result = await request(
                    body,
                    '0'.repeat(64)
                );

                assert.equal(result.status, 401);
            }
        );

        await t.test(
            'Rejects tampered payment amount — 401',
            async () => {

                const modified = body.replace(
                    '150.00',
                    '1.00'
                );

                const result = await request(
                    modified,
                    sign(body)
                );

                assert.equal(result.status, 401);
            }
        );

        await t.test(
            'Rejects invalid JSON — 400',
            async () => {

                const malformed = '{"id":';

                const result = await request(
                    malformed,
                    sign(malformed)
                );

                assert.equal(result.status, 400);
            }
        );

        await t.test(
            'Rejects missing payment request ID — 400',
            async () => {

                const invalid = JSON.stringify({
                    status: 'completed'
                });

                const result = await request(
                    invalid,
                    sign(invalid)
                );

                assert.equal(result.status, 400);
            }
        );

        await t.test(
            'Invalid requests never contact the provider',
            () => {

                assert.equal(
                    provider.mock.callCount(),
                    0
                );
            }
        );

        await t.test(
            'Safely ignores unrelated verified payment — 200',
            async () => {

                const result = await request(
                    body,
                    sign(body)
                );

                assert.equal(result.status, 200);
                assert.equal(result.body.success, true);
                assert.equal(result.body.status, 'ignored');

                assert.equal(
                    provider.mock.callCount(),
                    1
                );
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
