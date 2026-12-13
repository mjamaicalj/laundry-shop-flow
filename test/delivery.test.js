import test from 'node:test';
import assert from 'node:assert/strict';

import {
    DELIVERY_FEE,
    DELIVERY_MUNICIPALITY,
    DELIVERY_PROVINCE,
    DELIVERY_BARANGAYS,
    DELIVERY_STATUSES,
    calculateDeliveryFee
} from '../src/utils/delivery.js';

import {
    calculateOrderPrice
} from '../src/utils/pricing.js';

// DELIVERY CONFIGURATION

test('Delivery fee is fixed at PHP 50', () => {
    assert.equal(DELIVERY_FEE, 50);
});

test('Delivery area is Lingayen Pangasinan', () => {
    assert.equal(DELIVERY_MUNICIPALITY, 'Lingayen');
    assert.equal(DELIVERY_PROVINCE, 'Pangasinan');
});

test('Contains 32 unique configured barangays', () => {
    assert.equal(DELIVERY_BARANGAYS.length, 32);
    assert.equal(new Set(DELIVERY_BARANGAYS).size, 32);
});

test('Contains supported delivery statuses', () => {
    assert.deepEqual(DELIVERY_STATUSES, [
        'pending',
        'out_for_delivery',
        'delivered'
    ]);
});

// DELIVERY FEE VALIDATION

test('Default delivery method is free store pickup', () => {
    assert.equal(calculateDeliveryFee(), 0);
});

test('Store pickup has zero delivery fee', () => {
    assert.equal(calculateDeliveryFee('self_pickup'), 0);
});

test('Valid home delivery costs PHP 50', () => {
    assert.equal(
        calculateDeliveryFee('delivery', 'Poblacion'),
        50
    );
});

test('All configured barangays accept delivery', () => {
    for (const barangay of DELIVERY_BARANGAYS) {
        assert.equal(
            calculateDeliveryFee('delivery', barangay),
            50
        );
    }
});

test('Rejects unsupported delivery locations', () => {
    assert.throws(
        () => calculateDeliveryFee('delivery', 'Dagupan'),
        { status: 400 }
    );
});

test('Rejects missing delivery barangay', () => {
    assert.throws(
        () => calculateDeliveryFee('delivery', ''),
        { status: 400 }
    );
});

test('Rejects invalid delivery method', () => {
    assert.throws(
        () => calculateDeliveryFee('unknown'),
        { status: 400 }
    );
});

test('Rejects null delivery method', () => {
    assert.throws(
        () => calculateDeliveryFee(null),
        { status: 400 }
    );
});

// ORDER PRICING

test('Calculates store pickup order total', () => {
    const result = calculateOrderPrice(5, 60, 0, 0);
    assert.equal(result.total, 300);
    assert.equal(result.deliveryFee, 0);
});

test('Calculates home delivery order total', () => {
    const result = calculateOrderPrice(5, 60, 0, 50);
    assert.equal(result.total, 350);
});

test('Includes additional fee and home delivery', () => {
    const result = calculateOrderPrice(5, 60, 25, 50);
    assert.equal(result.total, 375);
});

test('Returns complete delivery price breakdown', () => {
    assert.deepEqual(
        calculateOrderPrice(5, 60, 25, 50),
        {
            weight: 5,
            ratePerKg: 60,
            subtotal: 300,
            additionalFee: 25,
            deliveryFee: 50,
            total: 375
        }
    );
});

test('Calculates decimal weight with delivery', () => {
    const result = calculateOrderPrice(2.5, 60, 0, 50);
    assert.equal(result.total, 200);
});

test('Rounds fractional cents with delivery', () => {
    const result = calculateOrderPrice(1.25, 45.50, 0, 50);
    assert.equal(result.total, 106.88);
});

test('Rejects unauthorized delivery fee amounts', () => {
    for (const fee of [-50, 1, 25, 49, 51, 100]) {
        assert.throws(
            () => calculateOrderPrice(5, 60, 0, fee),
            { status: 400 }
        );
    }
});

test('Rejects invalid delivery fee data types', () => {
    for (const fee of ['50', null, NaN, Infinity]) {
        assert.throws(
            () => calculateOrderPrice(5, 60, 0, fee),
            { status: 400 }
        );
    }
});

test('Rejects invalid weight even with valid delivery fee', () => {
    assert.throws(
        () => calculateOrderPrice(0, 60, 0, 50),
        { status: 400 }
    );
});

test('Combines delivery validation and order pricing', () => {
    const fee = calculateDeliveryFee(
        'delivery',
        'Poblacion'
    );

    const result = calculateOrderPrice(5, 60, 25, fee);

    assert.equal(result.deliveryFee, 50);
    assert.equal(result.total, 375);
});