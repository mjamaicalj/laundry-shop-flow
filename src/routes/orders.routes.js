import { Router } from 'express';

import {

    requireAuth,

    allowRoles

} from '../middleware/auth.js';

import {

    listOrders,

    getOrderById,

    createOrder,

    updateOrder,

    updateOrderStatus,

    deleteOrder

} from '../services/orders.service.js';

const router = Router();

// =========================================
// AUTHENTICATION AND SECURITY
// =========================================

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();

});

router.use(requireAuth);

router.use(

    allowRoles('owner', 'staff', 'customer')

);

// Require JSON for requests that change records

router.use((req, res, next) => {

    const writeMethods = [

        'POST',

        'PUT',

        'PATCH',

        'DELETE'

    ];

    if (writeMethods.includes(req.method)) {

        if (
            req.get('Sec-Fetch-Site') === 'cross-site'
        ) {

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
// GET ALL ALLOWED ORDERS
// =========================================

router.get('/', async (req, res, next) => {

    try {

        const result = await listOrders(

            req.user,

            req.query

        );

        res.status(200).json({

            success: true,

            ...result

        });

    } catch (error) {

        next(error);

    }

});

// =========================================
// GET SINGLE ORDER
// =========================================

router.get('/:id', async (req, res, next) => {

    try {

        const result = await getOrderById(

            req.user,

            req.params.id

        );

        res.status(200).json({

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
// UPDATE ORDER DETAILS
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

            res.status(200).json({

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
// =========================================

router.patch(

    '/:id/status',

    allowRoles('owner', 'staff'),

    async (req, res, next) => {

        try {

            const order = await updateOrderStatus(

                req.user,

                req.params.id,

                req.body

            );

            res.status(200).json({

                success: true,

                message: 'Laundry status updated successfully.',

                order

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

export default router;