import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    sessionMiddleware
} from './middleware/session.js';

import authRoutes from './routes/auth.routes.js';
export function createApp({
    sessionHandler = sessionMiddleware
} = {}) {

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Security middleware
app.use(helmet());

// Built-in Express middleware
app.use(express.json({ limit: '100kb' }));

app.use(express.urlencoded({
    extended: true,
    limit: '100kb'
}));

// Serve frontend files
app.use(express.static(
    path.join(__dirname, '../public')
));

// Health API
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        system: 'LaundryShopFlow',
        message: 'Server is running successfully'
    });
});

// Session middleware
app.use('/api', sessionHandler);

// Authentication API routes
app.use('/api/auth', authRoutes);

// Handle unknown API endpoints
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found.'
    });
});

// Centralized error-handling middleware
app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    const allowedStatuses = [
        400, 401, 403, 404,
        409, 413, 415, 429
    ];

    const status = allowedStatuses.includes(error.status)
        ? error.status
        : 500;

    if (status === 500) {
        console.error(
            'Application error:',
            error.code || error.name
        );
    }

    let message = error.message;

    if (status === 500) {
        message = 'An internal server error occurred.';
    }

    if (status === 400 && error.type === 'entity.parse.failed') {
        message = 'Invalid JSON request.';
    }

    res.status(status).json({
        success: false,
        message
    });
});

return app;
}

export default createApp();