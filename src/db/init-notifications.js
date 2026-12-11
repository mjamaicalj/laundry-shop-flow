import { readFile } from 'node:fs/promises';
import { getPool } from './connection.js';

async function initializeNotifications() {

    const pool = getPool();

    try {

        const sql = await readFile(
            new URL('./notifications.sql', import.meta.url),
            'utf8'
        );

        await pool.query(sql);

        console.log(
            'Email notifications table created successfully.'
        );

        const result = await pool.query(`
            SELECT COUNT(*)::integer AS total
            FROM email_notifications
        `);

        console.log(
            'Total notification records:',
            result.rows[0].total
        );

    } catch (error) {

        console.error(
            'Notification migration failed:',
            error.message
        );

        process.exitCode = 1;

    } finally {

        await pool.end();

    }

}

initializeNotifications();