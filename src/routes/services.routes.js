import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getAvailableServices
} from '../services/orders.service.js';

import {
    listManagedServices,
    createService,
    updateService,
    updateServiceAvailability
} from '../services/services.service.js';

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

router.use((req, res, next) => {

    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {

        if (req.get('Sec-Fetch-Site') === 'cross-site') {

            return res.status(403).json({
                success: false,
                message: 'Cross-site request denied.'
            });

        }

        if (!req.is('application/json')) {

            return res.status(415).json({
                success: false,
                message: 'JSON request body required.'
            });

        }

    }

    next();

});

// =========================================
// GET AVAILABLE LAUNDRY SERVICES
// =========================================

router.get('/', async (req, res, next) => {

    try {

        const services = await getAvailableServices();

        res.json({
            success: true,
            services
        });

    } catch (error) {

        next(error);

    }

});

// =========================================
// GET ALL MANAGED SERVICES
// =========================================

router.get(
    '/manage',
    allowRoles('owner'),
    async (req, res, next) => {

        try {

            const result = await listManagedServices(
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

    }
);

// =========================================
// CREATE LAUNDRY SERVICE
// =========================================

router.post(
    '/',
    allowRoles('owner'),
    async (req, res, next) => {

        try {

            const service = await createService(
                req.user,
                req.body
            );

            res.status(201).json({
                success: true,
                message: 'Laundry service created successfully.',
                service
            });

        } catch (error) {

            next(error);

        }

    }
);

// =========================================
// UPDATE LAUNDRY SERVICE
// =========================================

router.put(
    '/:id',
    allowRoles('owner'),
    async (req, res, next) => {

        try {

            const service = await updateService(
                req.user,
                req.params.id,
                req.body
            );

            res.json({
                success: true,
                message: 'Laundry service updated successfully.',
                service
            });

        } catch (error) {

            next(error);

        }

    }
);

// =========================================
// UPDATE SERVICE AVAILABILITY
// =========================================

router.patch(
    '/:id/availability',
    allowRoles('owner'),
    async (req, res, next) => {

        try {

            const service = await updateServiceAvailability(
                req.user,
                req.params.id,
                req.body
            );

            res.json({
                success: true,

                message: service.is_active
                    ? 'Laundry service activated successfully.'
                    : 'Laundry service deactivated successfully.',

                service
            });

        } catch (error) {

            next(error);

        }

    }
);

export default router;