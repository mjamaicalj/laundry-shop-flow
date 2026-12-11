import { getPool } from '../db/connection.js';

// Check if the user is authenticated
export async function requireAuth(req, res, next) {
    try {
        const userId = req.session?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Authentication is required.'
            });
        }

        const result = await getPool().query(
            `SELECT id, full_name, email, role
             FROM users
             WHERE id = $1
             AND is_active = TRUE`,
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Account is unavailable.'
            });
        }

        req.user = result.rows[0];

        next();

    } catch (error) {
        next(error);
    }
}

// Check if the user has an allowed role
export function allowRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication is required.'
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to access this resource.'
            });
        }

        next();
    };
}