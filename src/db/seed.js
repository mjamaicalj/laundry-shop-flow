import { getPool } from './connection.js';
import { hashPassword } from '../utils/password.js';

// Sample user names
const firstNames = [
    'Andrea', 'Joshua', 'Nicole', 'Daniel',
    'Sofia', 'Gabriel', 'Angela', 'Michael',
    'Patricia', 'Christian', 'Isabel', 'Nathan',
    'Camille', 'Adrian', 'Bianca', 'Miguel',
    'Julia', 'Ethan', 'Hannah', 'Lucas'
];

const lastNames = [
    'Reyes', 'Santos', 'Cruz', 'Garcia',
    'Ramos', 'Mendoza', 'Torres', 'Flores',
    'Rivera', 'Castillo', 'Aquino', 'Diaz',
    'Villanueva', 'Bautista', 'Navarro',
    'Del Rosario', 'Fernandez', 'Gonzales',
    'Perez', 'Morales'
];

// Required user roles
const roles = ['owner', 'staff', 'customer'];

// Sample laundry services and rates per kilogram
const services = [
    ['Wash Only', 40],
    ['Wash and Dry', 60],
    ['Wash Dry and Fold', 80],
    ['Premium Wash', 90],
    ['Delicate Wash', 100],
    ['Express Wash', 110],
    ['Baby Clothes Wash', 85],
    ['School Uniform Wash', 65],
    ['Office Wear Wash', 75],
    ['Sportswear Wash', 70],
    ['Towel Wash', 60],
    ['Bedsheet Wash', 80],
    ['Blanket Wash', 100],
    ['Comforter Wash', 120],
    ['Curtain Wash', 90],
    ['Denim Wash', 75],
    ['White Clothes Wash', 70],
    ['Colored Clothes Wash', 65],
    ['Hypoallergenic Wash', 95],
    ['Heavy Fabric Wash', 115]
];

// Laundry workflow
const statuses = [
    'received',
    'washing',
    'drying',
    'folding',
    'ready',
    'claimed'
];

async function seedDatabase() {
    let pool;
    let client;
    let transactionStarted = false;

    try {
        const demoPassword =
            process.env.DEMO_SEED_PASSWORD;

        if (
            !demoPassword ||
            demoPassword.length < 12
        ) {
            throw new Error(
                'Set a demo password with at least 12 characters in .env'
            );
        }

        pool = getPool();
        client = await pool.connect();

        await client.query('BEGIN');
        transactionStarted = true;

        console.log('Seeding sample user accounts...');

        const userIds = {
            owner: [],
            staff: [],
            customer: []
        };

        // Create 20 accounts for each role
        for (const [roleIndex, role] of roles.entries()) {
            for (let i = 0; i < 20; i++) {
                const number = String(i + 1)
                    .padStart(2, '0');

                const fullName =
                    `${firstNames[i]} ${
                        lastNames[(i + roleIndex * 5) % 20]
                    }`;

                const email =
                    `${role}${number}@laundryshop.example`;

                const existing = await client.query(
                    `SELECT id, role
                     FROM users
                     WHERE email = $1`,
                    [email]
                );

                let userId;

                if (existing.rows.length > 0) {
                    if (existing.rows[0].role !== role) {
                        throw new Error(
                            'Sample account role conflict.'
                        );
                    }

                    userId = existing.rows[0].id;

                } else {
                    const passwordHash =
                        await hashPassword(demoPassword);

                    const result = await client.query(
                        `INSERT INTO users
                         (
                            full_name,
                            email,
                            password_hash,
                            role
                         )
                         VALUES ($1, $2, $3, $4)
                         RETURNING id`,
                        [
                            fullName,
                            email,
                            passwordHash,
                            role
                        ]
                    );

                    userId = result.rows[0].id;
                }

                userIds[role].push(userId);
            }

            console.log(`${role}: 20 sample accounts ready`);
        }

        // Create 20 laundry services
        console.log('Seeding laundry services...');

        const serviceRecords = [];

        for (const [name, rate] of services) {
            await client.query(
                `INSERT INTO services
                 (name, description, rate_per_kg)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (name) DO NOTHING`,
                [
                    name,
                    `Sample ${name} laundry service`,
                    rate
                ]
            );

            const result = await client.query(
                `SELECT id, rate_per_kg
                 FROM services
                 WHERE name = $1`,
                [name]
            );

            serviceRecords.push(result.rows[0]);
        }

        console.log('20 sample services ready');

        // Create 20 laundry orders
        console.log('Seeding laundry orders...');

        for (let i = 0; i < 20; i++) {
            const number = String(i + 1)
                .padStart(3, '0');

            const claimNumber = `DEMO-LSF-${number}`;

            const customerId = userIds.customer[i];
            const staffId = userIds.staff[i];

            const service = serviceRecords[i];

            const weight = 2 + (i % 9) * 0.5;
            const rate = Number(service.rate_per_kg);

            const additionalFee =
                i % 4 === 0 ? 50 : 0;

            const totalPrice = Number(
                (weight * rate + additionalFee)
                    .toFixed(2)
            );

            const statusIndex = i % statuses.length;
            const status = statuses[statusIndex];

            const createdAt = new Date(
                Date.now() -
                (i % 7 + 1) * 24 * 60 * 60 * 1000
            );

            const statusTime = step =>
                new Date(
                    createdAt.getTime() +
                    step * 30 * 60 * 1000
                );

            const readyAt =
                statusIndex >= 4 ? statusTime(4) : null;

            const claimedAt =
                statusIndex === 5 ? statusTime(5) : null;

            const customer = await client.query(
                `SELECT full_name
                 FROM users
                 WHERE id = $1`,
                [customerId]
            );

            const order = await client.query(
                `INSERT INTO orders (
                    claim_number,
                    customer_id,
                    staff_id,
                    service_id,
                    customer_name,
                    weight,
                    rate_per_kg,
                    additional_fee,
                    total_price,
                    status,
                    notes,
                    created_at,
                    updated_at,
                    ready_at,
                    claimed_at
                 )
                 VALUES (
                    $1, $2, $3, $4, $5,
                    $6, $7, $8, $9, $10,
                    $11, $12, $13, $14, $15
                 )
                 ON CONFLICT (claim_number)
                 DO NOTHING
                 RETURNING id`,
                [
                    claimNumber,
                    customerId,
                    staffId,
                    service.id,
                    customer.rows[0].full_name,
                    weight,
                    rate,
                    additionalFee,
                    totalPrice,
                    status,
                    'Demonstration laundry order',
                    createdAt,
                    statusTime(statusIndex),
                    readyAt,
                    claimedAt
                ]
            );

            // Prevent duplicate sample orders
            if (order.rows.length === 0) {
                continue;
            }

            const orderId = order.rows[0].id;

            // Create chronological status history
            for (let j = 0; j <= statusIndex; j++) {
                await client.query(
                    `INSERT INTO order_status_history (
                        order_id,
                        changed_by,
                        status,
                        remarks,
                        changed_at
                     )
                     VALUES ($1, $2, $3, $4, $5)`,
                    [
                        orderId,
                        staffId,
                        statuses[j],
                        'Sample status update',
                        statusTime(j)
                    ]
                );
            }

            // Create sample cash payment records
            const paymentStatus =
                status === 'claimed' || i % 2 === 0
                    ? 'paid'
                    : 'pending';

            await client.query(
                `INSERT INTO payments (
                    order_id,
                    amount,
                    payment_method,
                    payment_status,
                    reference_number,
                    is_test_mode,
                    paid_at,
                    created_at
                 )
                 VALUES (
                    $1, $2, $3, $4,
                    $5, $6, $7, $8
                 )`,
                [
                    orderId,
                    totalPrice,
                    'cash',
                    paymentStatus,
                    `DEMO-PAY-${number}`,
                    true,
                    paymentStatus === 'paid'
                        ? createdAt
                        : null,
                    createdAt
                ]
            );
        }

        await client.query('COMMIT');
        transactionStarted = false;

        console.log('\n====================================');
        console.log(' LaundryShopFlow Database Seeding');
        console.log('====================================');
        console.log('Sample data prepared successfully.');

        // Verify actual user counts
        const roleCounts = await client.query(
            `SELECT role, COUNT(*)::int AS total
             FROM users
             GROUP BY role
             ORDER BY role`
        );

        console.log('\nUser Accounts:');
        console.table(roleCounts.rows);

        // Verify actual database record counts
        const tables = [
            'users',
            'services',
            'orders',
            'order_status_history',
            'payments'
        ];

        const counts = [];

        for (const table of tables) {
            const result = await client.query(
                `SELECT COUNT(*)::int AS total
                 FROM ${table}`
            );

            counts.push({
                table,
                records: result.rows[0].total
            });
        }

        console.log('\nDatabase Records:');
        console.table(counts);

    } catch (error) {
        if (client && transactionStarted) {
            await client.query('ROLLBACK');
        }

        console.error('Database seeding failed.');
        console.error(
            'Error code:',
            error.code || 'SEED_ERROR'
        );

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

seedDatabase();