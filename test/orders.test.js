import test from 'node:test';

import assert from 'node:assert/strict';

import {

    validateOrderInput,

    generateClaimNumber,

    validateStatusTransition,

    createOrder,

    deleteOrder

} from '../src/services/orders.service.js';

const validOrder = {

    customer_name: 'Demo Customer',

    customer_contact: '09123456789',

    service_id: 1,

    weight: 5,

    additional_fee: 50

};

// =========================================
// ORDER VALIDATION TESTS
// =========================================

test('Accepts valid laundry order information', () => {

    const result = validateOrderInput(validOrder);

    assert.equal(result.customerName, 'Demo Customer');

    assert.equal(result.serviceId, 1);

    assert.equal(result.weight, 5);

    assert.equal(result.additionalFee, 50);

});

test('Accepts an existing customer ID', () => {

    const result = validateOrderInput({

        ...validOrder,

        customer_id: 10

    });

    assert.equal(result.customerId, 10);

});

test('Rejects missing walk-in customer name', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            customer_name: ''

        }),

        /Customer name is required/

    );

});

test('Rejects invalid service ID', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            service_id: 'abc'

        })

    );

});

test('Rejects zero weight', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            weight: 0

        })

    );

});

test('Rejects negative weight', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            weight: -3

        })

    );

});

test('Rejects negative additional fee', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            additional_fee: -50

        })

    );

});

test('Rejects invalid customer contact', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            customer_contact: 'invalid'

        })

    );

});

test('Rejects invalid expected pickup date', () => {

    assert.throws(

        () => validateOrderInput({

            ...validOrder,

            expected_pickup_at: 'invalid-date'

        })

    );

});

test('Accepts valid expected pickup timestamp', () => {

    const result = validateOrderInput({

        ...validOrder,

        expected_pickup_at: '2026-12-06T15:00:00+08:00'

    });

    assert.equal(

        result.expectedPickup,

        '2026-12-06T07:00:00.000Z'

    );

});

test('Accepts minimum positive weight', () => {

    const result = validateOrderInput({

        ...validOrder,

        weight: 0.01

    });

    assert.equal(result.weight, 0.01);

});

test('Accepts maximum allowed weight', () => {

    const result = validateOrderInput({

        ...validOrder,

        weight: 1000

    });

    assert.equal(result.weight, 1000);

});

// =========================================
// CLAIM NUMBER TESTS
// =========================================

test('Generates a valid claim number format', () => {

    const number = generateClaimNumber();

    assert.match(number, /^LSF-[A-F0-9]{16}$/);

});

test('Generates distinct sample claim numbers', () => {

    const numbers = new Set();

    for (let i = 0; i < 100; i++) {

        numbers.add(generateClaimNumber());

    }

    assert.equal(numbers.size, 100);

});

// =========================================
// STATUS TRANSITION TESTS
// =========================================

test('Allows received to washing', () => {

    assert.equal(

        validateStatusTransition('received', 'washing'),

        true

    );

});

test('Allows washing to drying', () => {

    assert.equal(

        validateStatusTransition('washing', 'drying'),

        true

    );

});

test('Allows drying to folding', () => {

    assert.equal(

        validateStatusTransition('drying', 'folding'),

        true

    );

});

test('Allows folding to ready', () => {

    assert.equal(

        validateStatusTransition('folding', 'ready'),

        true

    );

});

test('Allows ready to claimed', () => {

    assert.equal(

        validateStatusTransition('ready', 'claimed'),

        true

    );

});

test('Rejects skipping laundry stages', () => {

    assert.throws(

        () => validateStatusTransition('received', 'ready'),

        error => error.status === 409

    );

});

test('Rejects backward laundry status', () => {

    assert.throws(

        () => validateStatusTransition('ready', 'washing'),

        error => error.status === 409

    );

});

test('Rejects duplicate status update', () => {

    assert.throws(

        () => validateStatusTransition('washing', 'washing'),

        error => error.status === 409

    );

});

test('Rejects unknown laundry status', () => {

    assert.throws(

        () => validateStatusTransition('received', 'unknown'),

        error => error.status === 400

    );

});

// =========================================
// ASYNCHRONOUS AUTHORIZATION TESTS
// =========================================

test('Rejects customer creating an order directly', async () => {

    await assert.rejects(

        createOrder({

            id: 1,

            role: 'customer'

        }, validOrder),

        error => error.status === 403

    );

});

test('Rejects staff deleting an order', async () => {

    await assert.rejects(

        deleteOrder({

            id: 2,

            role: 'staff'

        }, 1),

        error => error.status === 403

    );

});