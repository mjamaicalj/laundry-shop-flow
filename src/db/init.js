import { readFile } from 'node:fs/promises';
import { getPool } from './connection.js';

async function initializeDatabase() {
    let pool;
    let client;

    try {
        pool = getPool();

        const schema = await readFile(
            new URL('./schema.sql', import.meta.url),
            'utf8'
        );

        client = await pool.connect();

        await client.query('BEGIN');

        await client.query(schema);

        await client.query('COMMIT');

        console.log('====================================');
        console.log(' LaundryShopFlow Database Setup');
        console.log('====================================');
        console.log('Database initialized successfully.');
        console.log('All required initial tables created.');

    } catch (error) {
        if (client) {
            await client.query('ROLLBACK');
        }

        console.error('Database initialization failed.');
        console.error('Error code:', error.code || 'UNKNOWN');
        process.exitCode = 1;

    } finally {
        if (client) {
            client.release();
        }

        if (pool) {
            await pool.end();
        }
    }
}

initializeDatabase();