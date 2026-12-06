import test from 'node:test';

import assert from 'node:assert/strict';

import {
    calculateLaundryPrice
} from '../src/utils/pricing.js';

// =========================================
// POSITIVE TEST CASES
// =========================================

test('Calculates standard laundry price', () => {

    const result = calculateLaundryPrice(5, 60);

    assert.equal(result.total, 300);

});

test('Calculates decimal laundry weight', () => {

    const result = calculateLaundryPrice(2.5, 60);

    assert.equal(result.total, 150);

});

test('Includes additional laundry fee', () => {

    const result = calculateLaundryPrice(

        5, 60, 50

    );

    assert.equal(result.total, 350);

});

test('Accepts numeric strings from forms', () => {

    const result = calculateLaundryPrice(

        '5.50', '60.00', '25.00'

    );

    assert.equal(result.total, 355);

});

test('Returns complete price breakdown', () => {

    const result = calculateLaundryPrice(

        5, 60, 50

    );

    assert.deepEqual(result, {

        weight: 5,

        ratePerKg: 60,

        subtotal: 300,

        additionalFee: 50,

        total: 350

    });

});

// =========================================
// BOUNDARY TEST CASES
// =========================================

test('Handles minimum positive laundry weight', () => {

    const result = calculateLaundryPrice(

        0.01, 60

    );

    assert.equal(result.total, 0.60);

});

test('Rounds fractional cent correctly', () => {

    const result = calculateLaundryPrice(

        1.25, 45.50

    );

    assert.equal(result.total, 56.88);

});

test('Accepts maximum allowed weight', () => {

    const result = calculateLaundryPrice(

        1000, 60

    );

    assert.equal(result.total, 60000);

});

// =========================================
// NEGATIVE TEST CASES
// =========================================

test('Rejects zero laundry weight', () => {

    assert.throws(

        () => calculateLaundryPrice(0, 60),

        /greater than zero/

    );

});

test('Rejects negative laundry weight', () => {

    assert.throws(

        () => calculateLaundryPrice(-5, 60)

    );

});

test('Rejects invalid laundry weight', () => {

    assert.throws(

        () => calculateLaundryPrice('abc', 60)

    );

});

test('Rejects empty laundry weight', () => {

    assert.throws(

        () => calculateLaundryPrice('', 60)

    );

});

test('Rejects zero service rate', () => {

    assert.throws(

        () => calculateLaundryPrice(5, 0),

        /greater than zero/

    );

});

test('Rejects negative additional fee', () => {

    assert.throws(

        () => calculateLaundryPrice(5, 60, -50)

    );

});

test('Rejects excessive decimal places', () => {

    assert.throws(

        () => calculateLaundryPrice(2.555, 60)

    );

});

test('Rejects weight above allowed limit', () => {

    assert.throws(

        () => calculateLaundryPrice(1001, 60)

    );

});

test('Rejects null input', () => {

    assert.throws(

        () => calculateLaundryPrice(null, 60)

    );

});

test('Rejects infinite values', () => {

    assert.throws(

        () => calculateLaundryPrice(Infinity, 60)

    );

});