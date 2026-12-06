import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    getNotificationHistory
} from '../services/notifications.service.js';

const router = Router();

router.use((req, res, next) => {

    res.set('Cache-Control', 'no-store');

    next();

});

router.use(requireAuth);

router.use(allowRoles('owner'));

router.get('/', async (req, res, next) => {

    try {

        const result = await getNotificationHistory(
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