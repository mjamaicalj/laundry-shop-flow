import { Router } from 'express';

import {

    requireAuth,

    allowRoles

} from '../middleware/auth.js';

import {

    getUnclaimedOrders

} from '../services/unclaimed.service.js';

const router = Router();

// Prevent caching of private records.

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();

});

// Authentication.

router.use(requireAuth);

// Owner and Staff only.

router.use(
    allowRoles('owner', 'staff')
);

// =========================================
// GET /api/unclaimed
// =========================================

router.get('/', async (req, res, next) => {

    try {

        const result = await getUnclaimedOrders(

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

export default router;