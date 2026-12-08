import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
    calculateLaundryPrice
} from '../../src/utils/pricing.js';

// =========================================
// LOAD ORIGINAL AI-GENERATED CODE
// =========================================

const baselineSource = readFileSync(
    new URL(
        '../../ai-slop/laundry-dashboard/script.js',
        import.meta.url
    ),
    'utf8'
);

// Execute the original browser script
// using simulated browser elements.

function calculateBaseline(weight, addon = 'none') {

    const elements = new Map();

    const document = {
        getElementById(id) {

            if (!elements.has(id)) {
                elements.set(id, {
                    value: '',
                    textContent: '',
                    hidden: false,
                    addEventListener() {},
                    replaceChildren() {},
                    classList: {
                        toggle() {}
                    }
                });
            }

            return elements.get(id);
        },

        querySelectorAll() {
            return [];
        }
    };

    document.getElementById('service').value = 'washDry';

    document.getElementById('weight').value = String(weight);

    document.getElementById('addon').value = addon;

    document.getElementById('statusFilter').value = 'all';

    const context = vm.createContext({
        document,
        localStorage: {
            getItem() {
                return '[]';
            },
            setItem() {}
        },
        Intl,
        console
    });

    vm.runInContext(
        baselineSource,
        context,
        { timeout: 1000 }
    );

    return vm.runInContext(
        'calculate()',
        context,
        { timeout: 1000 }
    );
}

// =========================================
// SHARED COMPARISON CASES
// =========================================

const cases = [
    {
        name: 'Standard laundry weight',
        weight: 5,
        expected: 300
    },
    {
        name: 'Decimal laundry weight',
        weight: 2.5,
        expected: 150
    },
    {
        name: 'Express additional fee',
        weight: 5,
        addon: 'express',
        fee: 50,
        expected: 350
    },
    {
        name: 'Minimum positive weight',
        weight: 0.01,
        expected: 0.60
    },
    {
        name: 'Maximum allowed weight',
        weight: 1000,
        expected: 60000
    },
    {
        name: 'Zero weight',
        weight: 0,
        invalid: true
    },
    {
        name: 'Negative weight',
        weight: -5,
        invalid: true
    },
    {
        name: 'Non-numeric weight',
        weight: 'abc',
        invalid: true
    },
    {
        name: 'Empty weight',
        weight: '',
        invalid: true
    },
    {
        name: 'Excessive weight',
        weight: 1001,
        invalid: true
    },
    {
        name: 'Excessive decimal precision',
        weight: 2.555,
        invalid: true
    }
];

// =========================================
// ORIGINAL AI SLOP TESTS
// =========================================

for (const item of cases) {

    test(`AI Slop: ${item.name}`, () => {

        const result = calculateBaseline(
            item.weight,
            item.addon || 'none'
        );

        if (item.invalid) {

            assert.equal(
                result.weight,
                0,
                'Invalid weight must not be accepted'
            );

        } else {

            assert.equal(
                result.total,
                item.expected
            );
        }
    });
}

// =========================================
// ENGINEERED SYSTEM TESTS
// =========================================

for (const item of cases) {

    test(`Engineered: ${item.name}`, () => {

        if (item.invalid) {

            assert.throws(() =>
                calculateLaundryPrice(
                    item.weight,
                    60,
                    item.fee || 0
                )
            );

        } else {

            const result = calculateLaundryPrice(
                item.weight,
                60,
                item.fee || 0
            );

            assert.equal(
                result.total,
                item.expected
            );
        }
    });
}