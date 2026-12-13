import { Router } from 'express';
import { getPool } from '../db/connection.js';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    generateClaimQr
} from '../services/qr.service.js';

import {
    notifyLaundryReady
} from '../services/notifications.service.js';

import {
    listOrders,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    requestDelivery,
    updateDeliveryStatus,
    deleteOrder
} from '../services/orders.service.js';

const router = Router();

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

router.use(requireAuth);

router.use(
    allowRoles('owner', 'staff', 'customer')
);

// =========================================
// PROTECT REQUESTS THAT MODIFY RECORDS
// =========================================

router.use((req, res, next) => {

    const writeMethods = [
        'POST', 'PUT', 'PATCH', 'DELETE'
    ];

    if (writeMethods.includes(req.method)) {

        if (req.get('Sec-Fetch-Site') === 'cross-site') {
            return res.status(403).json({
                success: false,
                message: 'Cross-site request denied.'
            });
        }

        if (
            req.method !== 'DELETE' &&
            !req.is('application/json')
        ) {
            return res.status(415).json({
                success: false,
                message: 'JSON request body required.'
            });
        }
    }

    next();
});

// =========================================
// REGISTERED CUSTOMER LOOKUP
// =========================================

router.get(
    '/customers',
    allowRoles('owner', 'staff'),
    async (req, res, next) => {
        try {

            const search = req.query.search ?? '';

            if (
                typeof search !== 'string' ||
                search.length > 150
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid customer search.'
                });
            }

            const result = await getPool().query(`
                SELECT id, full_name, email, phone
                FROM users
                WHERE role = 'customer'
                AND is_active = TRUE
                AND (
                    $1::text = ''
                    OR full_name ILIKE '%' || $1 || '%'
                    OR email ILIKE '%' || $1 || '%'
                )
                ORDER BY full_name, id
                LIMIT 100
            `, [search.trim()]);

            res.json({
                success: true,
                customers: result.rows
            });

        } catch (error) {
            next(error);
        }
    }
);

// =========================================
// READ ALL PERMITTED ORDERS
// =========================================

router.get('/', async (req, res, next) => {
    try {

        const result = await listOrders(
            req.user,
            req.query
        );

        res.json({
            success: true,
            ...result
        });

    } catch (error) {
        next(error);
    }
});

// =========================================
// READ ORDER DETAILS AND HISTORY
// =========================================

router.get('/:id', async (req, res, next) => {
    try {

        const result = await getOrderById(
            req.user,
            req.params.id
        );

        res.json({
            success: true,
            ...result
        });

    } catch (error) {
        next(error);
    }
});

// =========================================
// CREATE ORDER
// =========================================

router.post(
    '/',
    allowRoles('owner', 'staff'),
    async (req, res, next) => {
        try {

            const order = await createOrder(
                req.user,
                req.body
            );

            res.location(`/api/orders/${order.id}`);

            res.status(201).json({
                success: true,
                message: 'Laundry order created successfully.',
                order
            });

        } catch (error) {
            next(error);
        }
    }
);

// =========================================
// UPDATE ORDER
// =========================================

router.put(
    '/:id',
    allowRoles('owner', 'staff'),
    async (req, res, next) => {
        try {

            const order = await updateOrder(
                req.user,
                req.params.id,
                req.body
            );

            res.json({
                success: true,
                message: 'Laundry order updated successfully.',
                order
            });

        } catch (error) {
            next(error);
        }
    }
);

// =========================================
// UPDATE LAUNDRY STATUS
// WITH AUTOMATIC EMAIL NOTIFICATION
// =========================================

router.patch(
    '/:id/status',
    allowRoles('owner', 'staff'),
    async (req, res, next) => {

        try {

            // Save the new laundry status first.

            const order = await updateOrderStatus(
                req.user,
                req.params.id,
                req.body
            );

            let notification = {
                status: 'skipped',
                reason: 'No notification required.'
            };

            // Automatically notify when laundry is ready.

            if (order.status === 'ready') {

                console.log(
                    'Triggering ready notification:',
                    order.claim_number
                );

                try {

                    notification =
                        await notifyLaundryReady(order);

                    console.log(
                        'Notification result:',
                        notification.status
                    );

                } catch (error) {

                    console.error(
                        'Notification failed:',
                        error.status || 'UNKNOWN_ERROR'
                    );

                    notification = {
                        status: 'failed',
                        message: 'Status updated, but email notification failed.'
                    };

                }

            }

            // Return successful status update
            // even when notification fails.

            res.json({
                success: true,
                message: 'Laundry status updated successfully.',
                order,
                notification
            });

        } catch (error) {
            next(error);
        }

    }
);

// =========================================
// DELETE ORDER — OWNER ONLY
// =========================================

router.delete(
    '/:id',
    allowRoles('owner'),
    async (req, res, next) => {
        try {

            await deleteOrder(
                req.user,
                req.params.id
            );

            res.status(204).end();

        } catch (error) {
            next(error);
        }
    }
);

// =========================================
// GENERATE AUTHORIZED ORDER CLAIM QR CODE
// =========================================

router.get('/:id/claim-qr', async (req, res, next) => {

    try {

        const result = await getOrderById(
            req.user,
            req.params.id
        );

        const order = result.order;

        const image = await generateClaimQr(
            order.claim_number
        );

        res.set('Cache-Control', 'private, no-store');

        res.type('png');

        res.status(200).send(image);

    } catch (error) {

        if ([502, 503].includes(error.status)) {

            return res.status(error.status).json({
                success: false,
                message: error.message
            });

        }

        next(error);

    }

});


// =========================================
// REQUEST HOME DELIVERY - CUSTOMER ONLY
// =========================================

router.patch(
    '/:id/delivery-request',
    allowRoles('customer'),
    async (req, res, next) => {
        try {
            const order = await requestDelivery(
                req.user,
                req.params.id,
                req.body
            );

            res.json({
                success: true,
                message: 'Home delivery requested successfully.',
                order
            });

        } catch (error) {
            next(error);
        }
    }
);


// =========================================
// DELIVERY STATUS - OWNER AND STAFF ONLY
// =========================================

router.patch(
    '/:id/delivery-status',
    allowRoles('owner', 'staff'),
    async (req, res, next) => {
        try {

            const order = await updateDeliveryStatus(
                req.user,
                req.params.id,
                req.body
            );

            res.json({
                success: true,
                message: 'Delivery status updated successfully.',
                order
            });

        } catch (error) {
            next(error);
        }
    }
);

export default router;