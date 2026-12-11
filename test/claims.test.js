import test from 'node:test';

import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import {
    normalizeClaimNumber,
    findOrderByClaimNumber
} from '../src/services/claims.service.js';

// =========================================
// TEST USERS
// =========================================

const owner = {
    id: 1,
    role: 'owner'
};

const staff = {
    id: 21,
    role: 'staff'
};

const customer = {
    id: 41,
    role: 'customer'
};

// =========================================
// SAMPLE ORDER FIXTURE
// =========================================

const sampleOrder = {
    id: 17,
    claim_number: 'DEMO-LSF-017',
    customer_name: 'Julia Torres',
    service_name: 'White Clothes Wash',
    weight: '5.50',
    rate_per_kg: '70.00',
    additional_fee: '50.00',
    total_price: '435.00',
    status: 'ready',
    expected_pickup_at: null
};

// =========================================
// CLAIM NUMBER VALIDATION
// =========================================

test('Accepts a valid claim number', () => {

    assert.equal(
        normalizeClaimNumber('DEMO-LSF-017'),
        'DEMO-LSF-017'
    );

});

test('Converts lowercase claim number to uppercase', () => {

    assert.equal(
        normalizeClaimNumber('demo-lsf-017'),
        'DEMO-LSF-017'
    );

});

test('Removes unnecessary spaces', () => {

    assert.equal(
        normalizeClaimNumber('  DEMO-LSF-017  '),
        'DEMO-LSF-017'
    );

});

test('Rejects empty claim number', () => {

    assert.throws(

        () => normalizeClaimNumber(''),

        { status: 400 }

    );

});

test('Rejects missing claim number', () => {

    assert.throws(

        () => normalizeClaimNumber(undefined),

        { status: 400 }

    );

});

test('Rejects non-string claim number', () => {

    assert.throws(

        () => normalizeClaimNumber(12345),

        { status: 400 }

    );

});

test('Rejects unsupported special characters', () => {

    assert.throws(

        () => normalizeClaimNumber('ABC@123'),

        { status: 400 }

    );

});

test('Rejects SQL injection input', () => {

    assert.throws(

        () => normalizeClaimNumber(
            "' OR 1=1 --"
        ),

        { status: 400 }

    );

});

test('Rejects claim number below minimum length', () => {

    assert.throws(

        () => normalizeClaimNumber('AB'),

        { status: 400 }

    );

});

test('Accepts maximum claim number length', () => {

    const claimNumber = 'A'.repeat(64);

    assert.equal(

        normalizeClaimNumber(claimNumber),

        claimNumber

    );

});

test('Rejects claim number above maximum length', () => {

    assert.throws(

        () => normalizeClaimNumber(
            'A'.repeat(65)
        ),

        { status: 400 }

    );

});

// =========================================
// AUTHORIZATION TESTS
// =========================================

test('Rejects unauthenticated claim lookup', async () => {

    await assert.rejects(

        findOrderByClaimNumber(
            null,
            'DEMO-LSF-017'
        ),

        { status: 401 }

    );

});

test('Rejects customer access to claim verification', async () => {

    await assert.rejects(

        findOrderByClaimNumber(
            customer,
            'DEMO-LSF-017'
        ),

        { status: 403 }

    );

});

test('Rejects invalid claim number before database lookup', async () => {

    await assert.rejects(

        findOrderByClaimNumber(
            owner,
            'INVALID@123'
        ),

        { status: 400 }

    );

});

// =========================================
// DATABASE LOOKUP TESTS
// =========================================

test('Owner can retrieve an existing laundry order', async t => {

    const pool = getPool();

    const mockQuery = t.mock.method(

        pool,

        'query',

        async (sql, parameters) => {

            assert.match(
                sql,
                /WHERE o\.claim_number = \$1/
            );

            assert.deepEqual(
                parameters,
                ['DEMO-LSF-017']
            );

            return {
                rows: [sampleOrder]
            };

        }

    );

    const order = await findOrderByClaimNumber(

        owner,

        'DEMO-LSF-017'

    );

    assert.deepEqual(order, sampleOrder);

    assert.equal(
        mockQuery.mock.callCount(),
        1
    );

});

test('Staff can verify a claim number', async t => {

    const pool = getPool();

    t.mock.method(

        pool,

        'query',

        async () => ({

            rows: [sampleOrder]

        })

    );

    const order = await findOrderByClaimNumber(

        staff,

        'DEMO-LSF-017'

    );

    assert.equal(
        order.claim_number,
        'DEMO-LSF-017'
    );

    assert.equal(
        order.status,
        'ready'
    );

});

test('Normalizes claim number before querying database', async t => {

    const pool = getPool();

    t.mock.method(

        pool,

        'query',

        async (sql, parameters) => {

            assert.deepEqual(

                parameters,

                ['DEMO-LSF-017']

            );

            return {

                rows: [sampleOrder]

            };

        }

    );

    const order = await findOrderByClaimNumber(

        owner,

        '  demo-lsf-017  '

    );

    assert.equal(order.id, 17);

});

test('Returns not found for nonexistent claim number', async t => {

    const pool = getPool();

    t.mock.method(

        pool,

        'query',

        async () => ({

            rows: []

        })

    );

    await assert.rejects(

        findOrderByClaimNumber(

            owner,

            'INVALID-999'

        ),

        { status: 404 }

    );

});

test('Propagates database errors for centralized error handling', async t => {

    const pool = getPool();

    t.mock.method(

        pool,

        'query',

        async () => {

            throw new Error(
                'Database unavailable'
            );

        }

    );

    await assert.rejects(

        findOrderByClaimNumber(

            owner,

            'DEMO-LSF-017'

        ),

        /Database unavailable/

    );

});