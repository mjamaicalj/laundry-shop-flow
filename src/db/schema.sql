-- LaundryShopFlow
-- CS-20 Laundry Shop Order Tracking System

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) NOT NULL
        CHECK (role IN ('owner', 'staff', 'customer')),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 2. LAUNDRY SERVICES TABLE
CREATE TABLE IF NOT EXISTS services (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    rate_per_kg NUMERIC(10,2) NOT NULL
        CHECK (rate_per_kg > 0),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 3. LAUNDRY ORDERS TABLE
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    claim_number VARCHAR(50) UNIQUE NOT NULL,

    customer_id INTEGER REFERENCES users(id),
    staff_id INTEGER NOT NULL REFERENCES users(id),
    service_id INTEGER NOT NULL REFERENCES services(id),

    customer_name VARCHAR(150) NOT NULL,
    contact_number VARCHAR(20),

    weight NUMERIC(8,2) NOT NULL
        CHECK (weight > 0),

    rate_per_kg NUMERIC(10,2) NOT NULL
        CHECK (rate_per_kg > 0),

    additional_fee NUMERIC(10,2) DEFAULT 0 NOT NULL
        CHECK (additional_fee >= 0),

    total_price NUMERIC(12,2) NOT NULL
        CHECK (
            total_price =
            ROUND(weight * rate_per_kg + additional_fee, 2)
        ),

    status VARCHAR(30) DEFAULT 'received' NOT NULL
        CHECK (status IN (
            'received',
            'washing',
            'drying',
            'folding',
            'ready',
            'claimed'
        )),

    notes TEXT,
    expected_pickup_at TIMESTAMPTZ,
    ready_at TIMESTAMPTZ,
    claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 4. ORDER STATUS HISTORY TABLE
CREATE TABLE IF NOT EXISTS order_status_history (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_id INTEGER NOT NULL
        REFERENCES orders(id),

    changed_by INTEGER NOT NULL
        REFERENCES users(id),

    status VARCHAR(30) NOT NULL
        CHECK (status IN (
            'received',
            'washing',
            'drying',
            'folding',
            'ready',
            'claimed'
        )),

    remarks TEXT,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 5. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS payments (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_id INTEGER NOT NULL
        REFERENCES orders(id),

    amount NUMERIC(12,2) NOT NULL
        CHECK (amount > 0),

    payment_method VARCHAR(20) NOT NULL
        CHECK (payment_method IN ('cash', 'gcash')),

    payment_status VARCHAR(20) DEFAULT 'pending' NOT NULL
        CHECK (payment_status IN (
            'pending',
            'paid',
            'failed',
            'cancelled'
        )),

    reference_number VARCHAR(150) UNIQUE,
    is_test_mode BOOLEAN DEFAULT FALSE NOT NULL,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,

    CHECK (
        payment_method <> 'gcash'
        OR is_test_mode = TRUE
    )
);

-- INDEXES FOR FASTER SEARCHING AND REPORTING

CREATE INDEX IF NOT EXISTS idx_orders_customer
ON orders(customer_id);

CREATE INDEX IF NOT EXISTS idx_orders_staff
ON orders(staff_id);

CREATE INDEX IF NOT EXISTS idx_orders_status
ON orders(status);

CREATE INDEX IF NOT EXISTS idx_orders_created
ON orders(created_at);

CREATE INDEX IF NOT EXISTS idx_status_history_order
ON order_status_history(order_id);

CREATE INDEX IF NOT EXISTS idx_payments_order
ON payments(order_id);

CREATE INDEX IF NOT EXISTS idx_payments_paid_at
ON payments(paid_at);