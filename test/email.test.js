import test from 'node:test';
import assert from 'node:assert/strict';

import {
    createEmailService
} from '../src/services/email.service.js';

import {
    createReadyEmail
} from '../src/utils/email-template.js';

// =========================================
// SAMPLE DATA AND MOCK CONFIGURATION
// =========================================

const sampleOrder = {
    id: 17,
    claim_number: 'DEMO-LSF-017',
    customer_name: 'Sample Customer',
    service_name: 'White Clothes Wash',
    weight: '5.50',
    total_price: '435.00',
    status: 'ready',
    expected_pickup_at: null
};

const testEnvironment = {
    EMAIL_MODE: 'test',
    RESEND_API_KEY: 'mock-api-key',
    EMAIL_FROM: 'LaundryShopFlow <onboarding@resend.dev>',
    EMAIL_TEST_RECIPIENT: 'tester@example.com'
};

function mockSuccess() {

    return new Response(
        JSON.stringify({
            id: 'mock-email-001'
        }),
        {
            status: 200,
            headers: {
                'Content-Type': 'application/json'
            }
        }
    );
}

function unexpectedFetch() {
    assert.fail('External API must not be called.');
}

// =========================================
// EMAIL TEMPLATE TESTS
// =========================================

// TEST 1

test('Email template contains claim number', () => {

    const email = createReadyEmail(
        sampleOrder,
        true
    );

    assert.ok(
        email.subject.includes(
            sampleOrder.claim_number
        )
    );

    assert.ok(
        email.html.includes(
            sampleOrder.claim_number
        )
    );
});

// TEST 2

test('Test email contains test mode label', () => {

    const email = createReadyEmail(
        sampleOrder,
        true
    );

    assert.ok(email.subject.includes('[TEST]'));
});

// TEST 3

test('Email template escapes unsafe HTML', () => {

    const email = createReadyEmail({
        ...sampleOrder,
        customer_name: '<script>alert(1)</script>'
    }, true);

    assert.ok(!email.html.includes('<script>'));

    assert.ok(
        email.html.includes('&lt;script&gt;')
    );
});

// =========================================
// SUCCESSFUL EMAIL API TESTS
// =========================================

// TEST 4

test('Email API returns accepted on success', async () => {

    const send = createEmailService({
        env: testEnvironment,
        fetchImpl: async () => mockSuccess()
    });

    const result = await send(
        sampleOrder,
        null
    );

    assert.equal(result.status, 'accepted');
    assert.equal(result.provider, 'Resend');
    assert.equal(result.providerId, 'mock-email-001');
});

// TEST 5

test('Test mode uses configured test recipient', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async (url, options) => {

            const body = JSON.parse(options.body);

            assert.equal(
                url,
                'https://api.resend.com/emails'
            );

            assert.equal(options.method, 'POST');

            assert.deepEqual(
                body.to,
                ['tester@example.com']
            );

            return mockSuccess();
        }
    });

    const result = await send(
        sampleOrder,
        'customer@example.com'
    );

    assert.equal(result.status, 'accepted');
});

// TEST 6

test('Live mode uses customer email address', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            EMAIL_MODE: 'live'
        },

        fetchImpl: async (url, options) => {

            const body = JSON.parse(options.body);

            assert.deepEqual(
                body.to,
                ['customer@example.com']
            );

            return mockSuccess();
        }
    });

    const result = await send(
        sampleOrder,
        'customer@example.com'
    );

    assert.equal(result.status, 'accepted');
});

// TEST 7

test('Email API uses an idempotency key', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async (url, options) => {

            assert.equal(
                options.headers['Idempotency-Key'],
                'laundry-ready/DEMO-LSF-017'
            );

            return mockSuccess();
        }
    });

    const result = await send(
        sampleOrder,
        null,
        {
            idempotencyKey:
                'laundry-ready/DEMO-LSF-017'
        }
    );

    assert.equal(result.status, 'accepted');
});

// =========================================
// VALIDATION TESTS
// =========================================

// TEST 8

test('Disabled email mode skips notification', async () => {

    const send = createEmailService({

        env: {
            EMAIL_MODE: 'disabled'
        },

        fetchImpl: unexpectedFetch
    });

    const result = await send(
        sampleOrder,
        null
    );

    assert.equal(result.status, 'skipped');
});

// TEST 9

test('Non-ready laundry orders are rejected', async () => {

    const send = createEmailService({
        env: testEnvironment,
        fetchImpl: unexpectedFetch
    });

    await assert.rejects(
        () => send({
            ...sampleOrder,
            status: 'washing'
        }, null),
        {
            status: 400
        }
    );
});

// TEST 10

test('Invalid email mode is rejected', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            EMAIL_MODE: 'invalid'
        },

        fetchImpl: unexpectedFetch
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 500
        }
    );
});

// TEST 11

test('Missing API key is rejected', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            RESEND_API_KEY: ''
        },

        fetchImpl: unexpectedFetch
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 500
        }
    );
});

// TEST 12

test('Invalid test recipient is rejected', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            EMAIL_TEST_RECIPIENT: 'invalid-email'
        },

        fetchImpl: unexpectedFetch
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 500
        }
    );
});

// TEST 13

test('Missing customer email is skipped in live mode', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            EMAIL_MODE: 'live'
        },

        fetchImpl: unexpectedFetch
    });

    const result = await send(
        sampleOrder,
        null
    );

    assert.equal(result.status, 'skipped');
});

// TEST 14

test('Fictional customer email is skipped', async () => {

    const send = createEmailService({

        env: {
            ...testEnvironment,
            EMAIL_MODE: 'live'
        },

        fetchImpl: unexpectedFetch
    });

    const result = await send(
        sampleOrder,
        'customer01@laundryshop.example'
    );

    assert.equal(result.status, 'skipped');
});

// =========================================
// EXTERNAL API ERROR HANDLING TESTS
// =========================================

// TEST 15

test('Provider rejection is handled', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async () =>

            new Response('{}', {
                status: 401
            })
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 502
        }
    );
});

// TEST 16

test('API rate limit is handled', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async () =>

            new Response('{}', {
                status: 429
            })
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 503
        }
    );
});

// TEST 17

test('API timeout is handled', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async () => {

            throw new DOMException(
                'Request timed out',
                'TimeoutError'
            );
        }
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 503
        }
    );
});

// TEST 18

test('Network failure is handled', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async () => {

            throw new TypeError(
                'Network request failed'
            );
        }
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 503
        }
    );
});

// TEST 19

test('Invalid provider response is rejected', async () => {

    const send = createEmailService({

        env: testEnvironment,

        fetchImpl: async () =>

            new Response(
                JSON.stringify({}),
                {
                    status: 200
                }
            )
    });

    await assert.rejects(
        () => send(sampleOrder, null),
        {
            status: 502
        }
    );
});