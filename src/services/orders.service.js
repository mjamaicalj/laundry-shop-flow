import { randomBytes } from 'node:crypto';

import { getPool } from '../db/connection.js';

import {
    calculateLaundryPrice,
    calculateOrderPrice
} from '../utils/pricing.js';

import {
    calculateDeliveryFee
} from '../utils/delivery.js';

// =========================================
// LAUNDRY ORDER CONFIGURATION
// =========================================

const ORDER_STATUSES = [

    'received',
    'washing',
    'drying',
    'folding',
    'ready',
    'claimed'

];

function orderError(message, status = 400) {

    const error = new Error(message);

    error.status = status;

    return error;

}

// =========================================
// INPUT VALIDATION
// =========================================

function positiveId(value, label) {

    const id = Number(value);

    if (
        !['number', 'string'].includes(typeof value) ||
        !/^\d+$/.test(String(value).trim()) ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647
    ) {

        throw orderError(`${label} is invalid.`);

    }

    return id;

}

function textValue(value, label, maximum, required = false) {

    if (value === undefined || value === null) {

        if (required) {

            throw orderError(`${label} is required.`);

        }

        return '';

    }

    if (typeof value !== 'string') {

        throw orderError(`${label} must be text.`);

    }

    const text = value.trim();

    if (required && !text) {

        throw orderError(`${label} is required.`);

    }

    if (text.length > maximum) {

        throw orderError(
            `${label} must not exceed ${maximum} characters.`
        );

    }

    return text;

}

export function resolveDelivery(data, existing = {}) {

    const method =
        data.delivery_method ??
        existing.delivery_method ??
        'self_pickup';

    if (!['self_pickup', 'delivery'].includes(method)) {
        throw orderError('Invalid delivery method.');
    }

    if (method === 'self_pickup') {
        return {
            method,
            fee: 0,
            barangay: null,
            address: null,
            contact: null,
            status: null
        };
    }

    if (
        data.delivery_municipality !== undefined &&
        data.delivery_municipality !== 'Lingayen'
    ) {
        throw orderError(
            'Delivery is only available within Lingayen.'
        );
    }

    const barangay = textValue(
        data.delivery_barangay ??
        existing.delivery_barangay,
        'Delivery barangay',
        100,
        true
    );

    const address = textValue(
        data.delivery_address ??
        existing.delivery_address,
        'Delivery address',
        500,
        true
    );

    const contact = textValue(
        data.delivery_contact ??
        existing.delivery_contact,
        'Delivery contact',
        20,
        true
    );

    if (
        !/^[0-9+()\s-]{7,20}$/.test(contact) ||
        contact.replace(/\D/g, '').length < 7
    ) {
        throw orderError(
            'Enter a valid delivery contact number.'
        );
    }

    return {
        method,
        fee: calculateDeliveryFee(method, barangay),
        barangay,
        address,
        contact,
        status: 'pending'
    };
}

export function validateOrderInput(data = {}) {

    if (!data || typeof data !== 'object' ||
        Array.isArray(data)) {

        throw orderError('Invalid order information.');

    }

    const serviceId = positiveId(
        data.service_id,
        'Laundry service'
    );

    const customerId =
        data.customer_id === undefined ||
        data.customer_id === null ||
        data.customer_id === ''

            ? null

            : positiveId(
                data.customer_id,
                'Customer ID'
            );

    const customerName = textValue(

        data.customer_name,

        'Customer name',

        150,

        customerId === null

    );

    const customerContact = textValue(

        data.customer_contact,

        'Customer contact',

        20

    );

    if (
        customerContact &&
        !/^[0-9+()\s-]{7,20}$/.test(customerContact)
    ) {

        throw orderError(
            'Enter a valid customer contact number.'
        );

    }

    const notes = textValue(
        data.notes,
        'Notes',
        2000
    );

    // Validate weight and additional fee.
    // Actual rate will come from the database.

    const pricing = calculateLaundryPrice(

        data.weight,

        1,

        data.additional_fee ?? 0

    );

    let expectedPickup = null;

    if (data.expected_pickup_at) {

        const value = data.expected_pickup_at;

        if (
            typeof value !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
            Number.isNaN(Date.parse(value))
        ) {

            throw orderError(
                'Expected pickup date must include a valid date, time and timezone.'
            );

        }

        expectedPickup = new Date(value).toISOString();

    }

    return {

        serviceId,

        customerId,

        customerName,

        customerContact,

        weight: pricing.weight,

        additionalFee: pricing.additionalFee,

        notes,

        expectedPickup

    };

}

// =========================================
// GENERATE UNIQUE CLAIM NUMBER
// =========================================

export function generateClaimNumber() {

    return `LSF-${randomBytes(8)
        .toString('hex')
        .toUpperCase()}`;

}

// =========================================
// VALIDATE LAUNDRY STATUS TRANSITION
// =========================================

export function validateStatusTransition(
    currentStatus,
    nextStatus
) {

    if (
        !ORDER_STATUSES.includes(currentStatus) ||
        !ORDER_STATUSES.includes(nextStatus)
    ) {

        throw orderError('Invalid laundry status.');

    }

    const currentIndex =
        ORDER_STATUSES.indexOf(currentStatus);

    const nextIndex =
        ORDER_STATUSES.indexOf(nextStatus);

    if (nextIndex !== currentIndex + 1) {

        throw orderError(

            `Cannot change status from ${currentStatus} to ${nextStatus}.`,

            409

        );

    }

    return true;

}

// =========================================
// ROLE VALIDATION
// =========================================

function requireOperator(user) {

    if (!user || !['owner', 'staff'].includes(user.role)) {

        throw orderError('Access denied.', 403);

    }

}

// =========================================
// DATABASE TRANSACTION HELPER
// =========================================

async function withTransaction(work) {

    const client = await getPool().connect();

    try {

        await client.query('BEGIN');

        const result = await work(client);

        await client.query('COMMIT');

        return result;

    } catch (error) {

        await client.query('ROLLBACK');

        throw error;

    } finally {

        client.release();

    }

}

// =========================================
// RETRIEVE ACTIVE LAUNDRY SERVICES
// =========================================

export async function getAvailableServices() {

    const result = await getPool().query(`

        SELECT
            id,
            name,
            description,
            rate_per_kg

        FROM services

        WHERE is_active = TRUE

        ORDER BY name ASC

    `);

    return result.rows;

}

// =========================================
// RETRIEVE CUSTOMER INFORMATION
// =========================================

async function resolveCustomer(client, input) {

    if (input.customerId === null) {

        return {

            name: input.customerName,

            contact: input.customerContact

        };

    }

    const result = await client.query(`

        SELECT full_name, phone

        FROM users

        WHERE id = $1

        AND role = 'customer'

        AND is_active = TRUE

    `, [input.customerId]);

    if (result.rowCount === 0) {

        throw orderError(
            'Customer account not found.',
            404
        );

    }

    return {

        name: result.rows[0].full_name,

        contact:
            input.customerContact ||
            result.rows[0].phone ||
            ''

    };

}

// =========================================
// GET CURRENT SERVICE PRICE
// =========================================

async function getService(client, serviceId) {

    const result = await client.query(`

        SELECT id, name, rate_per_kg

        FROM services

        WHERE id = $1

        AND is_active = TRUE

    `, [serviceId]);

    if (result.rowCount === 0) {

        throw orderError(
            'Laundry service not available.',
            404
        );

    }

    return result.rows[0];

}

// =========================================
// RECORD ORDER STATUS HISTORY
// =========================================

async function recordHistory(

    client,

    orderId,

    userId,

    status,

    remarks

) {

    await client.query(`

        INSERT INTO order_status_history (

            order_id,

            changed_by,

            status,

            remarks

        )

        VALUES ($1, $2, $3, $4)

    `, [

        orderId,

        userId,

        status,

        remarks

    ]);

}

// =========================================
// READ — LIST LAUNDRY ORDERS
// =========================================

export async function listOrders(user, filters = {}) {

    if (!user ||
        !['owner', 'staff', 'customer'].includes(user.role)) {

        throw orderError('Access denied.', 403);

    }

    const customerId =
        user.role === 'customer' ? user.id : null;

    const search = textValue(
        filters.search,
        'Search',
        150
    );

    const status = filters.status || null;

    if (status && !ORDER_STATUSES.includes(status)) {

        throw orderError('Invalid status filter.');

    }

    const page = positiveId(
        filters.page ?? 1,
        'Page'
    );

    const limit = 50;

    const offset = (page - 1) * limit;

    const result = await getPool().query(`

        SELECT

            o.id,

            o.claim_number,

            o.customer_name,

            s.name AS service_name,

            o.weight,

            o.rate_per_kg,

            o.additional_fee,
            o.delivery_method,
            o.delivery_fee,
            o.delivery_status,

            o.total_price,

            o.status,

            o.expected_pickup_at,

            o.created_at

        FROM orders o

        INNER JOIN services s
            ON s.id = o.service_id

        WHERE (

            $1::integer IS NULL

            OR o.customer_id = $1

        )

        AND (

            $2::text IS NULL

            OR o.status = $2

        )

        AND (

            $3::text = ''

            OR o.claim_number ILIKE '%' || $3 || '%'

            OR o.customer_name ILIKE '%' || $3 || '%'

            OR s.name ILIKE '%' || $3 || '%'

        )

        ORDER BY o.created_at DESC, o.id DESC

        LIMIT $4 OFFSET $5

    `, [

        customerId,

        status,

        search,

        limit + 1,

        offset

    ]);

    return {

        orders: result.rows.slice(0, limit),

        page,

        hasMore: result.rows.length > limit

    };

}

// =========================================
// READ — SINGLE ORDER AND STATUS HISTORY
// =========================================

export async function getOrderById(user, orderId) {

    const id = positiveId(orderId, 'Order ID');

    if (!user ||
        !['owner', 'staff', 'customer'].includes(user.role)) {

        throw orderError('Access denied.', 403);

    }

    const customerId =
        user.role === 'customer' ? user.id : null;

    const pool = getPool();

    const result = await pool.query(`

        SELECT

            o.*,

            o.contact_number AS customer_contact,

            s.name AS service_name

        FROM orders o

        INNER JOIN services s
            ON s.id = o.service_id

        WHERE o.id = $1

        AND (

            $2::integer IS NULL

            OR o.customer_id = $2

        )

    `, [id, customerId]);

    if (result.rowCount === 0) {

        throw orderError('Laundry order not found.', 404);

    }

    const history = await pool.query(`

        SELECT

            status,

            remarks,

            changed_at

        FROM order_status_history

        WHERE order_id = $1

        ORDER BY changed_at ASC, id ASC

    `, [id]);

    return {

        order: result.rows[0],

        history: history.rows

    };

}

// =========================================
// CREATE — NEW LAUNDRY ORDER
// =========================================

export async function createOrder(user, data) {

    requireOperator(user);

    const input = validateOrderInput(data);

    return withTransaction(async client => {

        const service = await getService(

            client,

            input.serviceId

        );

        const customer = await resolveCustomer(

            client,

            input

        );

        // Always calculate the price on the server.

        const delivery = resolveDelivery(data);

        const pricing = calculateOrderPrice(
            input.weight,
            service.rate_per_kg,
            input.additionalFee,
            delivery.fee
        );

        const claimNumber = generateClaimNumber();

        const result = await client.query(`

            INSERT INTO orders (

                claim_number,

                customer_id,

                staff_id,

                service_id,

                customer_name,

                contact_number,

                weight,

                rate_per_kg,

                additional_fee,

                total_price,

                status,

                notes,

                expected_pickup_at,
                delivery_method,
                delivery_fee,
                delivery_barangay,
                delivery_address,
                delivery_contact,
                delivery_status
            )
            VALUES (

                $1, $2, $3, $4, $5, $6,

                $7, $8, $9, $10,

                'received',

                $11, $12,
                $13, $14, $15, $16, $17, $18
            )

            RETURNING *

        `, [

            claimNumber,

            input.customerId,

            user.id,

            input.serviceId,

            customer.name,

            customer.contact,

            pricing.weight,

            pricing.ratePerKg,

            pricing.additionalFee,

            pricing.total,

            input.notes,

            input.expectedPickup,
            delivery.method,
            delivery.fee,
            delivery.barangay,
            delivery.address,
            delivery.contact,
            delivery.status
        ]);

        const order = result.rows[0];

        await recordHistory(

            client,

            order.id,

            user.id,

            'received',

            'Laundry order created.'

        );

        return order;

    });

}

// =========================================
// LOCK AN EXISTING ORDER
// =========================================

async function lockOrder(client, orderId) {

    const id = positiveId(orderId, 'Order ID');

    const result = await client.query(`

        SELECT *

        FROM orders

        WHERE id = $1

        FOR UPDATE

    `, [id]);

    if (result.rowCount === 0) {

        throw orderError(
            'Laundry order not found.',
            404
        );

    }

    return result.rows[0];

}

// =========================================
// CHECK FOR EXISTING PAYMENTS
// =========================================

async function hasPaymentRecords(client, orderId) {

    const result = await client.query(`

        SELECT EXISTS (

            SELECT 1

            FROM payments

            WHERE order_id = $1

        ) AS has_payments

    `, [orderId]);

    return result.rows[0].has_payments;

}

// =========================================
// UPDATE — EDIT LAUNDRY ORDER
// =========================================

export async function updateOrder(user, orderId, data) {

    requireOperator(user);

    const input = validateOrderInput(data);

    return withTransaction(async client => {

        const existing = await lockOrder(

            client,

            orderId

        );

        if (existing.status !== 'received') {

            throw orderError(

                'Only received orders can be edited.',

                409

            );

        }

        if (await hasPaymentRecords(client, existing.id)) {

            throw orderError(

                'Orders with payment records cannot be edited.',

                409

            );

        }

        // Preserve the original rate unless
        // the laundry service has been changed.

        const rate =
            existing.service_id === input.serviceId

                ? existing.rate_per_kg

                : (await getService(
                    client,
                    input.serviceId
                )).rate_per_kg;

        const customer = await resolveCustomer(

            client,

            input

        );

        const delivery = resolveDelivery(data, existing);

        const pricing = calculateOrderPrice(
            input.weight,
            rate,
            input.additionalFee,
            delivery.fee
        );

        const result = await client.query(`

            UPDATE orders

            SET

                customer_id = $1,

                service_id = $2,

                customer_name = $3,

                contact_number = $4,

                weight = $5,

                rate_per_kg = $6,

                additional_fee = $7,

                total_price = $8,

                notes = $9,

                expected_pickup_at = $10,
                delivery_method = $12,
                delivery_fee = $13,
                delivery_barangay = $14,
                delivery_address = $15,
                delivery_contact = $16,
                delivery_status = $17,
                delivered_at = NULL,

                updated_at = NOW()

            WHERE id = $11

            RETURNING *

        `, [

            input.customerId,

            input.serviceId,

            customer.name,

            customer.contact,

            pricing.weight,

            pricing.ratePerKg,

            pricing.additionalFee,

            pricing.total,

            input.notes,

            input.expectedPickup,
            existing.id,
            delivery.method,
            delivery.fee,
            delivery.barangay,
            delivery.address,
            delivery.contact,
            delivery.status
        ]);

        return result.rows[0];

    });

}

// =========================================
// UPDATE — LAUNDRY STATUS
// =========================================

export async function updateOrderStatus(
    user,
    orderId,
    data = {}
) {

    requireOperator(user);

    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {

        throw orderError('Invalid status information.');
    }

    const remarks = textValue(
        data.remarks,
        'Status remarks',
        500
    );

    return withTransaction(async client => {

        const existing = await lockOrder(
            client,
            orderId
        );

        // =====================================
        // VALIDATE LAUNDRY STATUS TRANSITION
        // =====================================

        validateStatusTransition(
            existing.status,
            data.status
        );

        // =====================================
        // LAUNDRY RELEASE PAYMENT VALIDATION
        // =====================================

        if (data.status === 'claimed') {

            if (existing.delivery_method === 'delivery') {
                throw orderError(
                    'Complete the home delivery process instead.',
                    409
                );
            }

            const paymentResult = await client.query(`

                SELECT

                    COALESCE(SUM(amount), 0) >= (

                        SELECT total_price

                        FROM orders

                        WHERE id = $1

                    ) AS fully_paid

                FROM payments

                WHERE order_id = $1

                AND payment_status = 'paid'

            `, [existing.id]);

            const fullyPaid =
                paymentResult.rows[0]?.fully_paid === true;

            if (!fullyPaid) {

                throw orderError(
                    'Laundry cannot be released until the full payment is settled.',
                    409
                );
            }
        }

        // =====================================
        // UPDATE LAUNDRY STATUS
        // =====================================

        const result = await client.query(`

            UPDATE orders

            SET

                status = $1::varchar,

                ready_at = CASE

                    WHEN $1::varchar = 'ready'

                    THEN NOW()

                    ELSE ready_at

                END,

                claimed_at = CASE

                    WHEN $1::varchar = 'claimed'

                    THEN NOW()

                    ELSE claimed_at

                END,

                updated_at = NOW()

            WHERE id = $2

            RETURNING *

        `, [
            data.status,
            existing.id
        ]);

        // =====================================
        // RECORD LAUNDRY STATUS HISTORY
        // =====================================

        await recordHistory(
            client,
            existing.id,
            user.id,
            data.status,
            remarks || `Order changed to ${data.status}.`
        );

        return result.rows[0];

    });

}

// =========================================
// DELETE — ELIGIBLE LAUNDRY ORDER
// OWNER ONLY
// =========================================

export async function deleteOrder(user, orderId) {

    if (!user || user.role !== 'owner') {

        throw orderError('Access denied.', 403);

    }

    return withTransaction(async client => {

        const existing = await lockOrder(

            client,

            orderId

        );

        if (existing.status !== 'received') {

            throw orderError(

                'Only received orders can be deleted.',

                409

            );

        }

        if (await hasPaymentRecords(client, existing.id)) {

            throw orderError(

                'Orders with payment records cannot be deleted.',

                409

            );

        }

        await client.query(`

            DELETE FROM order_status_history

            WHERE order_id = $1

        `, [existing.id]);

        await client.query(`

            DELETE FROM orders

            WHERE id = $1

        `, [existing.id]);

        return true;

    });

}

// =========================================
// CUSTOMER HOME DELIVERY REQUEST
// =========================================

export async function requestDelivery(
    user,
    orderId,
    data = {}
) {
    if (!user || user.role !== 'customer') {
        throw orderError('Access denied.', 403);
    }

    if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw orderError('Invalid delivery information.');
    }

    return withTransaction(async client => {

        const existing = await lockOrder(client, orderId);

        if (Number(existing.customer_id) !== Number(user.id)) {
            throw orderError('Laundry order not found.', 404);
        }

        if (existing.status === 'claimed') {
            throw orderError(
                'Claimed laundry is not eligible for delivery.',
                409
            );
        }

        if (existing.delivery_method === 'delivery') {
            throw orderError(
                'Home delivery is already requested.',
                409
            );
        }

        if (await hasPaymentRecords(client, existing.id)) {
            throw orderError(
                'Delivery cannot be requested after payment has started.',
                409
            );
        }

        const delivery = resolveDelivery({
            ...data,
            delivery_method: 'delivery'
        });

        const pricing = calculateOrderPrice(
            existing.weight,
            existing.rate_per_kg,
            existing.additional_fee,
            delivery.fee
        );

        const result = await client.query(`
            UPDATE orders
            SET
                delivery_method = $1,
                delivery_fee = $2,
                delivery_barangay = $3,
                delivery_address = $4,
                delivery_contact = $5,
                delivery_status = $6,
                total_price = $7,
                updated_at = NOW()
            WHERE id = $8
            RETURNING *
        `, [
            delivery.method,
            delivery.fee,
            delivery.barangay,
            delivery.address,
            delivery.contact,
            delivery.status,
            pricing.total,
            existing.id
        ]);

        return result.rows[0];
    });
}

// =========================================
// UPDATE HOME DELIVERY STATUS
// =========================================

export async function updateDeliveryStatus(
    user,
    orderId,
    data = {}
) {
    requireOperator(user);

    if (
        !data ||
        !['out_for_delivery', 'delivered'].includes(data.status)
    ) {
        throw orderError('Invalid delivery status.');
    }

    return withTransaction(async client => {

        const existing = await lockOrder(client, orderId);

        if (existing.delivery_method !== 'delivery') {
            throw orderError(
                'This order is for self pickup.',
                409
            );
        }

        if (existing.status !== 'ready') {
            throw orderError(
                'Laundry must be ready before delivery.',
                409
            );
        }

        const transitions = {
            pending: 'out_for_delivery',
            out_for_delivery: 'delivered'
        };

        if (
            transitions[existing.delivery_status] !== data.status
        ) {
            throw orderError(
                'Invalid delivery status transition.',
                409
            );
        }

        const paymentResult = await client.query(`
            SELECT
                COALESCE(SUM(amount), 0) >= (
                    SELECT total_price
                    FROM orders
                    WHERE id = $1
                ) AS fully_paid
            FROM payments
            WHERE order_id = $1
            AND payment_status = 'paid'
        `, [existing.id]);

        if (
            paymentResult.rows[0]?.fully_paid !== true
        ) {
            throw orderError(
                'Full payment is required before delivery.',
                409
            );
        }

        const result = await client.query(`
            UPDATE orders
            SET
                delivery_status = $1::varchar,
                delivered_at = CASE
                    WHEN $1::varchar = 'delivered'
                    THEN NOW()
                    ELSE delivered_at
                END,
                status = CASE
                    WHEN $1::varchar = 'delivered'
                    THEN 'claimed'
                    ELSE status
                END,
                claimed_at = CASE
                    WHEN $1::varchar = 'delivered'
                    THEN NOW()
                    ELSE claimed_at
                END,
                updated_at = NOW()
            WHERE id = $2
            RETURNING *
        `, [data.status, existing.id]);

        if (data.status === 'delivered') {
            await recordHistory(
                client,
                existing.id,
                user.id,
                'claimed',
                'Laundry successfully delivered to customer.'
            );
        }

        return result.rows[0];
    });
}
