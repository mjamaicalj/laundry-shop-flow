import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import {
    register,
    login,
    logout,
    getCurrentUser
} from '../controllers/auth.controller.js';

import {
    requireAuth
} from '../middleware/auth.js';


const router = Router();

// Prevent caching of authentication responses
router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

// Limit repeated authentication attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,

    message: {
        success: false,
        message: 'Too many attempts. Please try again later.'
    }
});

// Require JSON for authentication requests
function requireJson(req, res, next) {
    if (!req.is('application/json')) {
        return res.status(415).json({
            success: false,
            message: 'Content-Type must be application/json.'
        });
    }

    next();
}

// Reject cross-site browser requests
function rejectCrossSite(req, res, next) {
    if (req.get('Sec-Fetch-Site') === 'cross-site') {
        return res.status(403).json({
            success: false,
            message: 'Cross-site request is not allowed.'
        });
    }

    next();
}

// Public authentication routes
router.post(
    '/register',
    rejectCrossSite,
    requireJson,
    authLimiter,
    register
);

router.post(
    '/login',
    rejectCrossSite,
    requireJson,
    authLimiter,
    login
);

// Protected authentication routes
router.get(
    '/me',
    requireAuth,
    getCurrentUser
);

router.post(
    '/logout',
    rejectCrossSite,
    requireJson,
    requireAuth,
    logout
);

// Owner-only business analytics

export default router;

