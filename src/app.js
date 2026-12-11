import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// =========================================
// MIDDLEWARE
// =========================================

import {
    sessionMiddleware
} from './middleware/session.js';

// =========================================
// ROUTE IMPORTS
// =========================================

import notificationsRoutes from './routes/notifications.routes.js';

import unclaimedRoutes from './routes/unclaimed.routes.js';

import claimsRoutes from './routes/claims.routes.js';

import authRoutes from './routes/auth.routes.js';

import dashboardRoutes from './routes/dashboard.routes.js';

import ordersRoutes from './routes/orders.routes.js';

import paymentsRoutes from './routes/payments.routes.js';

import hitpayWebhookRoutes
    from './routes/hitpay-webhook.routes.js';

import servicesRoutes from './routes/services.routes.js';

import staffRoutes from './routes/staff.routes.js';

import staffDashboardRoutes from './routes/staff-dashboard.routes.js';


// =========================================
// APPLICATION FACTORY
// =========================================

export function createApp({
    sessionHandler = sessionMiddleware
} = {}) {

    const app = express();
    app.set('trust proxy', 1);

    const __filename = fileURLToPath(
        import.meta.url
    );

    const __dirname = path.dirname(
        __filename
    );

    // =====================================
    // SECURITY AND REQUEST MIDDLEWARE
    // =====================================

    app.use(helmet({

    contentSecurityPolicy: {

        directives: {

            imgSrc: ["'self'", "data:", "blob:"]

        }

    }

}));

// HITPAY WEBHOOK — BEFORE JSON PARSING

app.use('/api/webhooks', hitpayWebhookRoutes);

app.use(express.json({
    limit: '100kb'
}));


    app.use(express.json({
        limit: '100kb'
    }));

    app.use(express.urlencoded({

        extended: true,

        limit: '100kb'

    }));

    // =====================================
    // FRONTEND STATIC FILES
    // =====================================

    app.use(express.static(

        path.join(__dirname, '../public')

    ));

    // =====================================
    // HEALTH CHECK API
    // =====================================

    app.get('/api/health', (req, res) => {

        res.status(200).json({

            success: true,

            system: 'LaundryShopFlow',

            message: 'Server is running successfully'

        });

    });

    // =====================================
    // SESSION MIDDLEWARE
    // =====================================

    app.use('/api', sessionHandler);

    // =====================================
    // AUTHENTICATION API
    // =====================================

    app.use('/api/auth', authRoutes);

    // =====================================
    // DASHBOARD AND ANALYTICS API
    // =====================================

    app.use('/api/dashboard', dashboardRoutes);

    // =====================================
    // LAUNDRY ORDER MANAGEMENT API
    // =====================================

    app.use('/api/orders', ordersRoutes);
    app.use('/api/payments', paymentsRoutes);
    app.use('/api/claims', claimsRoutes);
    app.use('/api/unclaimed', unclaimedRoutes);
    app.use('/api/notifications', notificationsRoutes);
    // =====================================
    // LAUNDRY SERVICES API
    // =====================================

    app.use('/api/services', servicesRoutes);
    app.use('/api/staff', staffRoutes);
    app.use('/api/staff-operations', staffDashboardRoutes);

    // =====================================
    // UNKNOWN API ENDPOINTS
    // =====================================

    app.use('/api', (req, res) => {

        res.status(404).json({

            success: false,

            message: 'API endpoint not found.'

        });

    });

    // =====================================
    // GLOBAL ERROR HANDLING MIDDLEWARE
    // =====================================

    app.use((error, req, res, next) => {

        if (res.headersSent) {

            return next(error);

        }

        const allowedStatuses = [
    400,
    401,
    403,
    404,
    409,
    413,
    415,
    429,
    502,
    503
];
        const status = allowedStatuses.includes(
            error.status
        )

            ? error.status

            : 500;

        if (status === 500) {
    console.error('Application error:', error.code || error.name);
    console.error('Error message:', error.message);
    console.error('Error position:', error.position);
}

        let message = error.message;

        if (status === 500) {

            message =
                'An internal server error occurred.';

        }

        if (

            status === 400 &&

            error.type === 'entity.parse.failed'

        ) {

            message = 'Invalid JSON request.';

        }

        res.status(status).json({

            success: false,

            message

        });

    });

    return app;

}

// =========================================
// EXPORT APPLICATION
// =========================================

export default createApp();