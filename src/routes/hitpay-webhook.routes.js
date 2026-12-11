
import express, { Router } from 'express';

import {
    verifyHitPaySignature
} from '../utils/hitpay-signature.js';

import {
    synchronizeHitPayPayment
} from '../services/hitpay-webhook.service.js';

const router = Router();

// =========================================
// HITPAY EVENT WEBHOOK
// =========================================

router.post(
    '/hitpay',

    express.raw({
        type: 'application/json',
        limit: '100kb',
        inflate: false
    }),

    async (req, res, next) => {

        try {

            res.set('Cache-Control', 'no-store');

            if (
                process.env.HITPAY_MODE !== 'sandbox' ||
                !process.env.HITPAY_WEBHOOK_SALT
            ) {
                return res.status(503).json({
                    success: false,
                    message: 'Webhook is not configured.'
                });
            }

            const signature =
                req.get('Hitpay-Signature');

            const valid = verifyHitPaySignature(
                req.body,
                signature,
                process.env.HITPAY_WEBHOOK_SALT
            );

            if (!valid) {

                return res.status(401).json({
                    success: false,
                    message: 'Invalid webhook signature.'
                });
            }

            let payload;

            try {

                payload = JSON.parse(
                    req.body.toString('utf8')
                );

            } catch {

                return res.status(400).json({
                    success: false,
                    message: 'Invalid webhook payload.'
                });
            }

            if (
                !payload ||
                typeof payload.id !== 'string' ||
                !/^[a-zA-Z0-9-]{1,150}$/.test(payload.id)
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid payment request ID.'
                });
            }

            const result =
                await synchronizeHitPayPayment(
                    payload.id
                );

            return res.status(200).json({
                success: true,
                ...result
            });

        } catch (error) {

            next(error);
        }
    }
);

export default router;
