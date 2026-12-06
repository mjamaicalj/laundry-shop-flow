import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getDashboardData
} from '../services/dashboard.service.js';

import {
    getOwnerAnalytics
} from '../services/analytics.service.js';

const router = Router();

// =========================================
// PREVENT CACHING OF PRIVATE DATA
// =========================================

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();

});

// =========================================
// DASHBOARD OVERVIEW
// OWNER, STAFF AND CUSTOMER
// =========================================

router.get(

    '/overview',

    requireAuth,

    allowRoles(
        'owner',
        'staff',
        'customer'
    ),

    async (req, res, next) => {

        try {

            const dashboard =
                await getDashboardData(req.user);

            res.status(200).json({

                success: true,

                user: req.user,

                summary: dashboard.summary,

                recentOrders:
                    dashboard.recentOrders

            });

        } catch (error) {

            next(error);

        }

    }

);

// =========================================
// OWNER-ONLY BUSINESS ANALYTICS
// =========================================

router.get(

    '/analytics',

    requireAuth,

    allowRoles('owner'),

    async (req, res, next) => {

        try {

            const analytics =
                await getOwnerAnalytics();

            res.status(200).json({

                success: true,

                analytics

            });

        } catch (error) {

            next(error);

        }

    }

);

export default router;