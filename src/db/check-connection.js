import { getPool } from './connection.js';

async function testConnection() {
    let pool;

    try {
        pool = getPool();

        const result = await pool.query(`
            SELECT
                current_database() AS database,
                NOW() AS server_time
        `);

        console.log('================================');
        console.log(' LaundryShopFlow Database Test');
        console.log('================================');
        console.log('Status: Connected successfully');
        console.log('Database:', result.rows[0].database);
        console.log('Server time:', result.rows[0].server_time);

    } catch (error) {
        console.error('Database connection failed.');
        console.error('Error code:', error.code || 'CONFIG_ERROR');
        process.exitCode = 1;

        console.error(
    'Error details:',
    error.message.replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED]')
);

    } finally {
        if (pool) {
            await pool.end();
        }
    }
}

testConnection();