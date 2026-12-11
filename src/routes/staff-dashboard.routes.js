import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getStaffDashboard
} from '../services/staff-dashboard.service.js';

const router = Router();

// Prevent caching of operational records.

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();
});

// Staff-only access.

router.use(
    requireAuth,
    allowRoles('staff')
);

// GET STAFF DASHBOARD

router.get('/', async (req, res, next) => {

    try {

        const result = await getStaffDashboard();

        res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {

        next(error);
    }

});

export default router;