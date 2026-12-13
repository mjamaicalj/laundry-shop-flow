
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

        const notificationSchema = await readFile(
            new URL('./notifications.sql', import.meta.url),
            'utf8'
        );

        client = await pool.connect();

        await client.query('BEGIN');

        // Initialize the main database tables.
        await client.query(schema);

        // Initialize the email notification table.
        await client.query(notificationSchema);

        // Initialize HitPay payment schema.

const hitpaySchema = await readFile(
    new URL('./hitpay.sql', import.meta.url),
    'utf8'
);

await client.query(hitpaySchema);

        // Initialize home delivery schema.
        const deliverySchema = await readFile(
            new URL('./delivery.sql', import.meta.url),
            'utf8'
        );

        await client.query(deliverySchema);

        await client.query('COMMIT');

        console.log('====================================');
        console.log(' LaundryShopFlow Database Setup');
        console.log('====================================');
        console.log('Database initialized successfully.');
        console.log('Main database schema initialized.');
        console.log('Email notification schema initialized.');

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
