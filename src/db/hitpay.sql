
-- =========================================
-- LAUNDRYSHOPFLOW HITPAY SANDBOX MIGRATION
-- =========================================

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS provider VARCHAR(50),
    ADD COLUMN IF NOT EXISTS provider_request_id VARCHAR(150),
    ADD COLUMN IF NOT EXISTS provider_payment_id VARCHAR(150),
    ADD COLUMN IF NOT EXISTS provider_method VARCHAR(50),
    ADD COLUMN IF NOT EXISTS checkout_url TEXT;

-- Expand the supported payment methods.

ALTER TABLE payments
    DROP CONSTRAINT IF EXISTS payments_payment_method_check,
    DROP CONSTRAINT IF EXISTS payments_check;

ALTER TABLE payments
    ADD CONSTRAINT payments_payment_method_check
        CHECK (
            payment_method IN (
                'cash',
                'gcash',
                'online'
            )
        ),

    ADD CONSTRAINT payments_check
        CHECK (
            payment_method = 'cash'
            OR is_test_mode = TRUE
        );

-- Prevent duplicate provider payment requests.

CREATE UNIQUE INDEX IF NOT EXISTS
    idx_payments_provider_request
ON payments(provider, provider_request_id)
WHERE provider_request_id IS NOT NULL;

-- Prevent duplicate provider transaction references.

CREATE UNIQUE INDEX IF NOT EXISTS
    idx_payments_provider_payment
ON payments(provider, provider_payment_id)
WHERE provider_payment_id IS NOT NULL;
