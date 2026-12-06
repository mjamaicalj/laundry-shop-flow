import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    findOrderByClaimNumber
} from '../services/claims.service.js';

const router = Router();

// Prevent caching of private order information.

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();

});

// Authentication and role protection.

router.use(requireAuth);

router.use(
    allowRoles('owner', 'staff')
);

// =========================================
// GET /api/claims/lookup
// =========================================

router.get('/lookup', async (req, res, next) => {

    try {

        const order = await findOrderByClaimNumber(

            req.user,

            req.query.claim_number

        );

        res.status(200).json({

            success: true,

            message: 'Laundry order found.',

            order

        });

    } catch (error) {

        next(error);

    }

});

export default router;