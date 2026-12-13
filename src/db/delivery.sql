ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS delivery_method
        VARCHAR(20) NOT NULL DEFAULT 'self_pickup',
    ADD COLUMN IF NOT EXISTS delivery_fee
        NUMERIC(10,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS delivery_barangay
        VARCHAR(100),
    ADD COLUMN IF NOT EXISTS delivery_address
        TEXT,
    ADD COLUMN IF NOT EXISTS delivery_contact
        VARCHAR(20),
    ADD COLUMN IF NOT EXISTS delivery_status
        VARCHAR(30),
    ADD COLUMN IF NOT EXISTS delivered_at
        TIMESTAMPTZ;

DO $$
DECLARE
    constraint_name TEXT;
BEGIN
    FOR constraint_name IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'orders'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%total_price%'
          AND pg_get_constraintdef(oid) ILIKE '%additional_fee%'
          AND pg_get_constraintdef(oid) NOT ILIKE '%delivery_fee%'
    LOOP
        EXECUTE format(
            'ALTER TABLE orders DROP CONSTRAINT %I',
            constraint_name
        );
    END LOOP;
END $$;

ALTER TABLE orders
    DROP CONSTRAINT IF EXISTS orders_delivery_total_check,
    DROP CONSTRAINT IF EXISTS orders_delivery_method_check,
    DROP CONSTRAINT IF EXISTS orders_delivery_fee_check,
    DROP CONSTRAINT IF EXISTS orders_delivery_status_check,
    DROP CONSTRAINT IF EXISTS orders_delivery_details_check;

ALTER TABLE orders
    ADD CONSTRAINT orders_delivery_total_check
        CHECK (
            total_price = ROUND(
                weight * rate_per_kg
                + additional_fee
                + delivery_fee, 2
            )
        ),

    ADD CONSTRAINT orders_delivery_method_check
        CHECK (
            delivery_method IN ('self_pickup', 'delivery')
        ),

    ADD CONSTRAINT orders_delivery_fee_check
        CHECK (
            (delivery_method = 'self_pickup' AND delivery_fee = 0)
            OR
            (delivery_method = 'delivery' AND delivery_fee = 50)
        ),

    ADD CONSTRAINT orders_delivery_status_check
        CHECK (
            delivery_status IS NULL
            OR delivery_status IN (
                'pending',
                'out_for_delivery',
                'delivered'
            )
        ),

    ADD CONSTRAINT orders_delivery_details_check
        CHECK (
            (
                delivery_method = 'self_pickup'
                AND delivery_status IS NULL
                AND delivered_at IS NULL
            )
            OR
            (
                delivery_method = 'delivery'
                AND COALESCE(TRIM(delivery_barangay), '') <> ''
                AND COALESCE(TRIM(delivery_address), '') <> ''
                AND COALESCE(TRIM(delivery_contact), '') <> ''
                AND delivery_status IS NOT NULL
                AND (
                    (delivery_status = 'delivered'
                     AND delivered_at IS NOT NULL)
                    OR
                    (delivery_status <> 'delivered'
                     AND delivered_at IS NULL)
                )
            )
        );

CREATE INDEX IF NOT EXISTS idx_orders_delivery_status
ON orders(delivery_status);