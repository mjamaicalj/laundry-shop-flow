import { Router } from 'express';

import {

    requireAuth,

    allowRoles

} from '../middleware/auth.js';

import {

    getAvailableServices

} from '../services/orders.service.js';

const router = Router();

router.get(

    '/',

    requireAuth,

    allowRoles('owner', 'staff', 'customer'),

    async (req, res, next) => {

        try {

            res.set('Cache-Control', 'no-store');

            const services =
                await getAvailableServices();

            res.status(200).json({

                success: true,

                services

            });

        } catch (error) {

            next(error);

        }

    }

);

export default router;