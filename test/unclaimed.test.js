import test from 'node:test';

import assert from 'node:assert/strict';

import { getPool } from '../src/db/connection.js';

import {
    validateUnclaimedFilters,
    getUnclaimedOrders
} from '../src/services/unclaimed.service.js';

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
// SAMPLE TEST RECORDS
// =========================================

const sampleSummary = {
    awaiting_pickup: 3,
    overdue_pickups: 1,
    on_schedule: 1,
    unscheduled: 1
};

const sampleOrder = {
    id: 17,
    claim_number: 'DEMO-LSF-017',
    customer_name: 'Julia Torres',
    service_name: 'White Clothes Wash',
    status: 'ready',
    pickup_status: 'unscheduled',
    waiting_hours: 24,
    total_price: '435.00'
};

// =========================================
// FILTER VALIDATION TESTS
// =========================================

test('Accepts default filters', () => {

    assert.deepEqual(

        validateUnclaimedFilters(),

        {
            search: '',
            status: '',
            page: 1
        }

    );

});

test('Trims search keyword', () => {

    const result = validateUnclaimedFilters({

        search: '  Julia  '

    });

    assert.equal(result.search, 'Julia');

});

test('Accepts overdue pickup filter', () => {

    const result = validateUnclaimedFilters({

        status: 'overdue'

    });

    assert.equal(result.status, 'overdue');

});

test('Accepts on-schedule pickup filter', () => {

    const result = validateUnclaimedFilters({

        status: 'on_schedule'

    });

    assert.equal(result.status, 'on_schedule');

});

test('Accepts unscheduled pickup filter', () => {

    const result = validateUnclaimedFilters({

        status: 'unscheduled'

    });

    assert.equal(result.status, 'unscheduled');

});

test('Rejects invalid pickup filter', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            status: 'invalid'

        }),

        { status: 400 }

    );

});

test('Rejects non-string search keyword', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            search: 12345

        }),

        { status: 400 }

    );

});

test('Accepts maximum search length', () => {

    const keyword = 'A'.repeat(150);

    assert.equal(

        validateUnclaimedFilters({

            search: keyword

        }).search,

        keyword

    );

});

test('Rejects search keyword above maximum length', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            search: 'A'.repeat(151)

        }),

        { status: 400 }

    );

});

// =========================================
// PAGINATION VALIDATION
// =========================================

test('Converts page string into a number', () => {

    const result = validateUnclaimedFilters({

        page: '2'

    });

    assert.equal(result.page, 2);

});

test('Rejects page zero', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            page: '0'

        }),

        { status: 400 }

    );

});

test('Rejects negative page number', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            page: '-1'

        }),

        { status: 400 }

    );

});

test('Rejects decimal page number', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            page: '1.5'

        }),

        { status: 400 }

    );

});

test('Rejects excessively large page number', () => {

    assert.throws(

        () => validateUnclaimedFilters({

            page: '1000001'

        }),

        { status: 400 }

    );

});

// =========================================
// AUTHORIZATION TESTS
// =========================================

test('Rejects unauthenticated access', async () => {

    await assert.rejects(

        getUnclaimedOrders(null),

        { status: 401 }

    );

});

test('Rejects unauthorized customer access', async () => {

    await assert.rejects(

        getUnclaimedOrders(customer),

        { status: 403 }

    );

});

test('Rejects invalid filters before database query', async () => {

    await assert.rejects(

        getUnclaimedOrders(owner, {

            status: 'invalid'

        }),

        { status: 400 }

    );

});

// =========================================
// MOCK DATABASE HELPER
// =========================================

function mockDatabase(t, orders, summary = sampleSummary) {

    const pool = getPool();

    return t.mock.method(

        pool,

        'query',

        async (sql, parameters) => {

            if (sql.includes('AS awaiting_pickup')) {

                assert.match(
                    sql,
                    /WHERE status = 'ready'/
                );

                return {

                    rows: [summary]

                };

            }

            assert.match(
                sql,
                /WHERE o\.status = 'ready'/
            );

            assert.match(
                sql,
                /LIMIT \$3/
            );

            return {

                rows: orders

            };

        }

    );

}

// =========================================
// OWNER DATA RETRIEVAL
// =========================================

test('Owner can retrieve unclaimed laundry records', async t => {

    const mockQuery = mockDatabase(

        t,

        [sampleOrder]

    );

    const result = await getUnclaimedOrders(owner);

    assert.deepEqual(

        result.summary,

        sampleSummary

    );

    assert.deepEqual(

        result.orders,

        [sampleOrder]

    );

    assert.equal(result.page, 1);

    assert.equal(result.hasMore, false);

    assert.equal(

        mockQuery.mock.callCount(),

        2

    );

});

// =========================================
// STAFF ACCESS
// =========================================

test('Staff can retrieve unclaimed laundry records', async t => {

    mockDatabase(t, [sampleOrder]);

    const result = await getUnclaimedOrders(staff);

    assert.equal(result.orders.length, 1);

    assert.equal(

        result.orders[0].status,

        'ready'

    );

});

// =========================================
// SEARCH FILTER PARAMETERS
// =========================================

test('Passes search and pickup filters to database', async t => {

    const mockQuery = mockDatabase(

        t,

        [sampleOrder]

    );

    await getUnclaimedOrders(owner, {

        search: 'Julia',

        status: 'unscheduled',

        page: '1'

    });

    const orderCall = mockQuery.mock.calls.find(

        call => call.arguments[0].includes(

            'WITH unclaimed_orders'

        )

    );

    assert.ok(orderCall);

    assert.deepEqual(

        orderCall.arguments[1],

        ['Julia', 'unscheduled', 51, 0]

    );

});

// =========================================
// EMPTY RESULT
// =========================================

test('Returns empty list when no orders match', async t => {

    mockDatabase(t, []);

    const result = await getUnclaimedOrders(owner);

    assert.deepEqual(result.orders, []);

    assert.equal(result.hasMore, false);

});

// =========================================
// PAGINATION LIMIT
// =========================================

test('Returns maximum of 50 records per page', async t => {

    const records = Array.from(

        { length: 51 },

        (_, index) => ({

            ...sampleOrder,

            id: index + 1

        })

    );

    mockDatabase(t, records);

    const result = await getUnclaimedOrders(owner);

    assert.equal(result.orders.length, 50);

    assert.equal(result.hasMore, true);

});

// =========================================
// PAGINATION OFFSET
// =========================================

test('Calculates correct offset for second page', async t => {

    const mockQuery = mockDatabase(

        t,

        [sampleOrder]

    );

    const result = await getUnclaimedOrders(owner, {

        page: '2'

    });

    const orderCall = mockQuery.mock.calls.find(

        call => call.arguments[0].includes(

            'WITH unclaimed_orders'

        )

    );

    assert.ok(orderCall);

    assert.deepEqual(

        orderCall.arguments[1],

        ['', '', 51, 50]

    );

    assert.equal(result.page, 2);

});

// =========================================
// DATABASE ERROR HANDLING
// =========================================

test('Propagates database connection errors', async t => {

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

        getUnclaimedOrders(owner),

        /Database unavailable/

    );

});