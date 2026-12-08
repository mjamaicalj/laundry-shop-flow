import { Router } from 'express';

import {
    requireAuth,
    allowRoles
} from '../middleware/auth.js';

import {
    listStaff,
    createStaff,
    updateStaff,
    setStaffAvailability
} from '../services/staff.service.js';

const router = Router();


// =========================================
// SECURITY MIDDLEWARE
// =========================================

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

router.use(
    requireAuth,
    allowRoles('owner')
);

router.use((req, res, next) => {
    const writeMethods = [
        'POST',
        'PUT',
        'PATCH',
        'DELETE'
    ];

    if (!writeMethods.includes(req.method)) {
        return next();
    }

    if (
        req.get('Sec-Fetch-Site') === 'cross-site'
    ) {
        return res.status(403).json({
            success: false,
            message: 'Cross-site requests are not allowed.'
        });
    }

    if (
        req.method !== 'DELETE' &&
        !req.is('application/json')
    ) {
        return res.status(415).json({
            success: false,
            message: 'Content-Type must be application/json.'
        });
    }

    next();
});


// =========================================
// GET ALL STAFF
// =========================================

router.get('/', async (req, res, next) => {
    try {
        const result = await listStaff(req.query);

        res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {
        next(error);
    }
});


// =========================================
// CREATE STAFF
// =========================================

router.post('/', async (req, res, next) => {
    try {
        const staff = await createStaff(req.body);

        res.status(201).json({
            success: true,
            message: 'Staff account created successfully.',
            staff
        });

    } catch (error) {
        next(error);
    }
});


// =========================================
// UPDATE STAFF INFORMATION
// =========================================

router.put('/:id', async (req, res, next) => {
    try {
        const staff = await updateStaff(
            req.params.id,
            req.body
        );

        res.status(200).json({
            success: true,
            message: 'Staff information updated successfully.',
            staff
        });

    } catch (error) {
        next(error);
    }
});


// =========================================
// UPDATE ACCOUNT AVAILABILITY
// =========================================

router.patch(
    '/:id/availability',
    async (req, res, next) => {
        try {
            const staff =
                await setStaffAvailability(
                    req.params.id,
                    req.body?.is_active
                );

            res.status(200).json({
                success: true,

                message: staff.is_active
                    ? 'Staff account activated.'
                    : 'Staff account deactivated.',

                staff
            });

        } catch (error) {
            next(error);
        }
    }
);

export default router;