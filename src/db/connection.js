import pg from 'pg';
import net from 'node:net';
import { loadEnvFile } from 'node:process';

const { Pool } = pg;

// Network connection troubleshooting
net.setDefaultAutoSelectFamily(false);

// Load environment variables
try {
    loadEnvFile();
} catch (error) {
    if (error.code !== 'ENOENT') {
        throw error;
    }
}

let pool;

export function getPool() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is missing');
    }

    if (!pool) {
        pool = new Pool({
            connectionString: process.env.DATABASE_URL,
            enableChannelBinding: true,
            max: 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 60000
        });

        pool.on('error', (error) => {
            console.error(
                'Database connection error:',
                error.code
            );
        });
    }

    return pool;
}