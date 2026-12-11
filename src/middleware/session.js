import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';

import { getPool } from '../db/connection.js';

const PostgreSQLStore = connectPgSimple(session);

let middleware;

export function sessionMiddleware(req, res, next) {
    try {
        if (!middleware) {
            const secret = process.env.SESSION_SECRET;

            if (!secret || secret.length < 32) {
                throw new Error(
                    'A secure SESSION_SECRET is required.'
                );
            }

            const isProduction =
                process.env.NODE_ENV === 'production';

            middleware = session({
                store: new PostgreSQLStore({
                    pool: getPool(),
                    tableName: 'user_sessions',
                    createTableIfMissing: true
                }),

                name: 'lsf.sid',

                secret,

                resave: false,

                saveUninitialized: false,

                cookie: {
                    httpOnly: true,
                    secure: isProduction,
                    sameSite: 'strict',
                    maxAge: 8 * 60 * 60 * 1000,
                    path: '/'
                }
            });
        }

        return middleware(req, res, next);

    } catch (error) {
        next(error);
    }
}