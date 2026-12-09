import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getPaymentSummary,
    recordCashPayment
} from '../services/payments.service.js';

const router = Router();

// =========================================
// PAYMENT SECURITY
// =========================================

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();
});

router.use(requireAuth);

router.use(
    allowRoles('owner', 'staff', 'customer')
);

// =========================================
// VIEW PAYMENT SUMMARY
// =========================================

router.get(
    '/orders/:orderId',

    async (req, res, next) => {

        try {

            const summary = await getPaymentSummary(
                req.user,
                req.params.orderId
            );

            res.status(200).json({
                success: true,
                summary
            });

        } catch (error) {

            next(error);
        }
    }
);

// =========================================
// RECORD CASH PAYMENT
// OWNER AND STAFF ONLY
// =========================================

router.post(
    '/orders/:orderId/cash',

    allowRoles('owner', 'staff'),

    async (req, res, next) => {

        try {

            if (
                req.get('Sec-Fetch-Site') === 'cross-site'
            ) {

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

            // Payment amount must come from the database.
            // Client-supplied amounts are not accepted.

            if (
                !req.body ||
                Array.isArray(req.body) ||
                typeof req.body !== 'object' ||
                Object.keys(req.body).length !== 0
            ) {

                return res.status(400).json({
                    success: false,
                    message: 'Send an empty JSON object. The payment amount is calculated by the server.'
                });
            }

            const result = await recordCashPayment(
                req.user,
                req.params.orderId
            );

            res.status(201).json({
                success: true,
                message: 'Cash payment recorded successfully.',
                ...result
            });

        } catch (error) {

            next(error);
        }
    }
);

export default router;
