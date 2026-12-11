import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getPaymentSummary,
    recordCashPayment
} from '../services/payments.service.js';

import {
    createOnlineCheckout
} from '../services/checkout.service.js';

import { getPool } from '../db/connection.js';

import {
    synchronizeHitPayPayment
} from '../services/hitpay-webhook.service.js';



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


// =========================================
// VIEW PAYMENT SUMMARY
// AUTOMATIC HITPAY VERIFICATION
// =========================================

router.get(
    '/orders/:orderId',

    async (req, res, next) => {

        try {

            // Verify access to the requested order.
            let summary = await getPaymentSummary(
                req.user,
                req.params.orderId
            );

            if (process.env.HITPAY_MODE === 'sandbox') {

                const pool = getPool();

                const pending = await pool.query(`
                    SELECT id, provider_request_id
                    FROM payments
                    WHERE order_id = $1
                    AND payment_status = 'pending'
                    AND LOWER(provider::text) = 'hitpay'
                    AND payment_method = 'online'
                    AND is_test_mode = TRUE
                    AND provider_request_id IS NOT NULL
                `, [req.params.orderId]);

                for (const payment of pending.rows) {

                    try {

                        await synchronizeHitPayPayment(
                            payment.provider_request_id
                        );

                    } catch (error) {

                        console.error(
                            '[HITPAY VERIFY]',
                            payment.id,
                            error.message
                        );
                    }
                }

                // Retrieve the updated payment summary.
                if (pending.rows.length > 0) {

                    summary = await getPaymentSummary(
                        req.user,
                        req.params.orderId
                    );
                }
            }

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


// =========================================
// HITPAY SANDBOX CHECKOUT
// CUSTOMER ONLY
// =========================================

router.post(
    '/orders/:orderId/checkout',

    allowRoles('customer'),

    async (req, res, next) => {

        try {

            if (
                process.env.HITPAY_MODE !== 'sandbox' ||
                process.env.HITPAY_CHECKOUT_ENABLED !== 'true'
            ) {

                return res.status(503).json({
                    success: false,
                    message: 'Sandbox checkout is temporarily unavailable.'
                });
            }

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

            if (
                !req.body ||
                Array.isArray(req.body) ||
                typeof req.body !== 'object' ||
                Object.keys(req.body).length !== 0
            ) {

                return res.status(400).json({
                    success: false,
                    message: 'The payment amount is calculated by the server.'
                });
            }

            const checkout = await createOnlineCheckout(
                req.user,
                req.params.orderId
            );

            res.status(checkout.reused ? 200 : 201).json({
                success: true,
                message: 'Sandbox checkout created successfully.',
                checkout
            });

        } catch (error) {

            next(error);

        }
    }
);


export default router;
