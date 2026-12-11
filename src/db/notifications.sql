CREATE TABLE IF NOT EXISTS email_notifications (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_id INTEGER NOT NULL
        REFERENCES orders(id) ON DELETE RESTRICT,

    notification_type VARCHAR(50)
        NOT NULL DEFAULT 'ready_for_pickup',

    recipient VARCHAR(254),

    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    provider VARCHAR(50) NOT NULL DEFAULT 'Resend',

    provider_id VARCHAR(255),

    idempotency_key VARCHAR(255) NOT NULL UNIQUE,

    email_mode VARCHAR(20) NOT NULL,

    attempts INTEGER NOT NULL DEFAULT 0,

    error_message TEXT,

    last_attempt_at TIMESTAMPTZ,

    accepted_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_notification_status
        CHECK (status IN (
            'pending', 'sending', 'accepted',
            'failed', 'skipped'
        )),

    CONSTRAINT valid_email_mode
        CHECK (email_mode IN (
            'disabled', 'test', 'live'
        )),

    CONSTRAINT valid_notification_attempts
        CHECK (attempts >= 0),

    CONSTRAINT unique_order_notification
        UNIQUE (order_id, notification_type)
);

CREATE INDEX IF NOT EXISTS idx_email_notifications_status
    ON email_notifications(status);

CREATE INDEX IF NOT EXISTS idx_email_notifications_created
    ON email_notifications(created_at DESC);