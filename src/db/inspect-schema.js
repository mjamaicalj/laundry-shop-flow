import { getPool } from './connection.js';

const pool = getPool();

try {
    const columns = await pool.query(`
        SELECT
            table_name,
            column_name,
            data_type,
            is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position
    `);

    console.log('\n=== DATABASE TABLES AND COLUMNS ===');

    console.table(columns.rows);

    const relationships = await pool.query(`
        SELECT
            tc.table_name,
            kcu.column_name,
            ccu.table_name AS referenced_table,
            ccu.column_name AS referenced_column
        FROM information_schema.table_constraints tc

        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.constraint_schema = kcu.constraint_schema

        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
            AND tc.constraint_schema = ccu.constraint_schema

        WHERE tc.constraint_type = 'FOREIGN KEY'
            AND tc.table_schema = 'public'

        ORDER BY tc.table_name, kcu.column_name
    `);

    console.log('\n=== FOREIGN KEY RELATIONSHIPS ===');

    console.table(relationships.rows);

    const keys = await pool.query(`
        SELECT
            tc.table_name,
            kcu.column_name,
            tc.constraint_type
        FROM information_schema.table_constraints tc

        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.constraint_schema = kcu.constraint_schema

        WHERE tc.table_schema = 'public'
            AND tc.constraint_type IN (
                'PRIMARY KEY',
                'UNIQUE'
            )

        ORDER BY tc.table_name, tc.constraint_type
    `);

    console.log('\n=== PRIMARY AND UNIQUE KEYS ===');

    console.table(keys.rows);

} catch (error) {

    console.error(
        'Database inspection failed:',
        error.code || error.name
    );

    process.exitCode = 1;

} finally {

    await pool.end();
}