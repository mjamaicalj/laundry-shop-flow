import {
    registerCustomer,
    loginUser
} from '../services/auth.service.js';

// Handle customer registration
export async function register(req, res, next) {
    try {
        const user = await registerCustomer(req.body);

        res.status(201).json({
            success: true,
            message: 'Customer account created successfully.',
            user
        });

    } catch (error) {
        next(error);
    }
}

// Handle user login
export async function login(req, res, next) {
    try {
        const user = await loginUser(req.body);

        // Regenerate session to prevent session fixation
        await new Promise((resolve, reject) => {
            req.session.regenerate(error => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });

        req.session.userId = user.id;

        // Save authenticated session
        await new Promise((resolve, reject) => {
            req.session.save(error => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });

        res.status(200).json({
            success: true,
            message: 'Login successful.',
            user
        });

    } catch (error) {
        next(error);
    }
}

// Retrieve current authenticated user
export function getCurrentUser(req, res) {
    res.status(200).json({
        success: true,
        user: req.user
    });
}

// Handle user logout
export async function logout(req, res, next) {
    try {
        await new Promise((resolve, reject) => {
            req.session.destroy(error => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });

        res.clearCookie('lsf.sid', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            path: '/'
        });

        res.status(200).json({
            success: true,
            message: 'Logout successful.'
        });

    } catch (error) {
        next(error);
    }
}