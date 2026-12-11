
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import {
    verifyHitPaySignature
} from '../src/utils/hitpay-signature.js';

// Fictional test credentials only.

const salt = 'laundryshopflow-test-salt';

const body = Buffer.from(JSON.stringify({
    id: 'TEST-PAYMENT-001',
    status: 'completed',
    amount: '150.00',
    currency: 'PHP'
}));

const signature = createHmac('sha256', salt)
    .update(body)
    .digest('hex');

test('Accepts a valid webhook signature', () => {

    assert.equal(
        verifyHitPaySignature(body, signature, salt),
        true
    );
});

test('Rejects an invalid signature', () => {

    assert.equal(
        verifyHitPaySignature(body, '0'.repeat(64), salt),
        false
    );
});

test('Rejects a modified payment amount', () => {

    const modified = Buffer.from(JSON.stringify({
        id: 'TEST-PAYMENT-001',
        status: 'completed',
        amount: '1.00',
        currency: 'PHP'
    }));

    assert.equal(
        verifyHitPaySignature(modified, signature, salt),
        false
    );
});

test('Rejects an incorrect webhook salt', () => {

    assert.equal(
        verifyHitPaySignature(
            body,
            signature,
            'incorrect-salt'
        ),
        false
    );
});

test('Rejects a missing signature', () => {

    assert.equal(
        verifyHitPaySignature(body, undefined, salt),
        false
    );
});

test('Rejects malformed signatures', () => {

    assert.equal(
        verifyHitPaySignature(body, 'invalid', salt),
        false
    );
});

test('Rejects a missing salt', () => {

    assert.equal(
        verifyHitPaySignature(body, signature, ''),
        false
    );
});

test('Rejects a non-buffer request body', () => {

    assert.equal(
        verifyHitPaySignature(
            body.toString(),
            signature,
            salt
        ),
        false
    );
});
