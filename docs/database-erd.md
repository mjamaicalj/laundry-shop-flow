# LaundryShopFlow Database ERD

```mermaid
erDiagram
    direction LR
    USERS |o--o{ ORDERS : customer
    USERS ||--o{ ORDERS : staff
    SERVICES ||--o{ ORDERS : provides
    USERS ||--o{ ORDER_STATUS_HISTORY : updates
    ORDERS ||--o{ ORDER_STATUS_HISTORY : records
    ORDERS ||--o{ PAYMENTS : receives
    ORDERS ||--o{ EMAIL_NOTIFICATIONS : generates

    USERS {
        integer id
        varchar full_name
        varchar email
        text password_hash
        varchar phone
        varchar role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    SERVICES {
        integer id
        varchar name
        text description
        numeric rate_per_kg
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    ORDERS {
        integer id
        varchar claim_number
        integer customer_id
        integer staff_id
        integer service_id
        varchar customer_name
        varchar contact_number
        numeric weight
        numeric rate_per_kg
        numeric additional_fee
        numeric total_price
        varchar status
        text notes
        timestamptz expected_pickup_at
        timestamptz ready_at
        timestamptz claimed_at
        timestamptz created_at
        timestamptz updated_at
        varchar delivery_method
        numeric delivery_fee
        varchar delivery_barangay
        text delivery_address
        varchar delivery_contact
        varchar delivery_status
        timestamptz delivered_at
    }

    ORDER_STATUS_HISTORY {
        integer id
        integer order_id
        integer changed_by
        varchar status
        text remarks
        timestamptz changed_at
    }

    PAYMENTS {
        integer id
        integer order_id
        numeric amount
        varchar payment_method
        varchar payment_status
        varchar reference_number
        boolean is_test_mode
        timestamptz paid_at
        timestamptz created_at
        varchar provider
        varchar provider_request_id
        varchar provider_payment_id
        varchar provider_method
        text checkout_url
    }

    EMAIL_NOTIFICATIONS {
        integer id
        integer order_id
        varchar notification_type
        varchar recipient
        varchar status
        varchar provider
        varchar provider_id
        varchar idempotency_key
        varchar email_mode
        integer attempts
        text error_message
        timestamptz last_attempt_at
        timestamptz accepted_at
        timestamptz created_at
        timestamptz updated_at
    }

    USER_SESSIONS {
        varchar sid
        json sess
        timestamp expire
    }
```