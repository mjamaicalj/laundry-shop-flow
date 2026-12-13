
# LaundryShopFlow

### Laundry Shop Order Tracking System

**ELEC3 — Node.js | CS-20**
Pangasinan State University
School Year 2026–2027

LaundryShopFlow is a web-based laundry shop management
system designed to streamline order processing, pricing,
customer tracking, payments, laundry release, and
business monitoring.

**Live Website:**
https://laundry-shop-flow.onrender.com/

**GitHub Repository:**
https://github.com/mjamaicalj/laundry-shop-flow

**Development Status:** Core system implemented.
GCash sandbox integration, final deployment, and
reviewed contributor integration remain pending.

The latest local implementation includes features
that are not yet deployed to the live website.

---

## 2. Problem Statement, Objectives and Intended Users

### Problem Statement

Traditional laundry shops may rely on handwritten
records, manual price calculations, and physical
claim stubs. These practices can result in inaccurate
charges, misplaced records, delayed customer
notifications, and difficulty monitoring unclaimed
laundry and daily sales.

LaundryShopFlow addresses these challenges through
a centralized and database-connected system.

### General Objective

To develop a secure, responsive, and efficient
laundry shop order tracking system using Node.js
and modern web development technologies.

### Specific Objectives

- Automate laundry order recording and price calculation.
- Provide secure account access based on user roles.
- Monitor laundry processing stages and pickup schedules.
- Generate unique claim numbers and digital QR codes.
- Track unclaimed laundry orders.
- Record payments and outstanding balances.
- Prevent laundry release before full payment.
- Provide automatic ready-for-pickup notifications.
- Generate daily sales and business analytics.
- Provide customers with personal order and payment records.
- Integrate a sandbox GCash payment provider.

### Intended Users

| User | Responsibilities |
|---|---|
| Owner | Manages business operations, staff, services, pricing, payments, analytics and notifications. |
| Staff | Accepts laundry orders, updates processing stages, records cash payments and releases eligible laundry. |
| Customer | Tracks personal laundry orders, views claim stubs and monitors payment information. |

---

## 3. System Features

### Authentication and Authorization

- Customer registration.
- Secure login and logout.
- Password hashing using bcrypt.
- Session-based authentication.
- Role-based authorization.
- Protected customer records.
- Authentication rate limiting.

![Authentication Evidence](docs/screenshots/auth-session-success.png)

### Owner Dashboard

- Business overview and operational statistics.
- Daily sales monitoring.
- Monthly sales comparison.
- Outstanding payment balances.
- Popular laundry services.
- Staff account management.
- Service and pricing management.

### Staff Portal

- Dedicated operational dashboard.
- Laundry order intake.
- Processing status updates.
- Ready-for-pickup monitoring.
- Claim lookup and laundry release.
- Authorized cash payment recording.

### Customer Portal

- Dedicated customer dashboard.
- Personal laundry records.
- Laundry progress tracking.
- Search and status filtering.
- Digital claim stubs.
- Payment information and transaction history.
- Customer data isolation.

### Laundry Order Management

- Create, retrieve, update and delete eligible orders.
- Walk-in and registered customer support.
- Automatic price calculation.
- Additional service fees.
- Unique laundry claim numbers.
- Expected pickup schedules.
- Search and status filtering.
- Processing status history.

![Laundry Order API](docs/screenshots/orders-api-status-filter.png)

### Laundry Processing Stages

Received → Washing → Drying → Folding →
Ready for Pickup → Claimed

The backend validates status transitions to prevent
unauthorized or invalid changes.

### Claim Stub and QR Code

- Unique claim number generation.
- Digital and printable claim stubs.
- External QR code generation through goQR.
- Authorized claim lookup.

![Claim Lookup](docs/screenshots/claim-lookup.png)

### Unclaimed Laundry Monitoring

- Ready-for-pickup order monitoring.
- Overdue pickup identification.
- Search and filtering.
- Expected pickup schedule information.

![Unclaimed Laundry](docs/screenshots/unclaimed-laundry.png)

### Cash Payment Management

- Owner and Staff payment recording.
- Server-calculated outstanding balances.
- Unique payment references.
- Payment transaction history.
- Duplicate payment prevention.
- Customer payment information.
- Database transaction protection.

### Laundry Release Validation

Laundry can only be marked as Claimed when:

1. Its current processing status is Ready.
2. Confirmed payments cover the total laundry price.
3. The authenticated user is authorized to release it.

Unpaid, partially paid, and ineligible laundry
orders cannot be released.

### Email Notifications

- Automatic ready-for-pickup email requests.
- Resend API integration.
- Test-mode email configuration.
- Notification history.
- Duplicate notification prevention.
- Owner notification monitoring.

![Email Notification](docs/screenshots/automatic-ready-notification.png)

### GCash Sandbox Integration

- HitPay GCash sandbox payment integration.
- Secure provider-hosted checkout.
- Server-calculated outstanding balances.
- Automatic server-side payment verification.
- Signed webhook processing.
- Duplicate payment prevention.
- Expired checkout renewal.
- Automatic payment status and balance updates.

Sandbox checkout and automatic payment confirmation were verified on the private Render deployment. Signed webhook processing passed automated and synthetic request tests. Actual provider webhook delivery remains unconfirmed.

No real-money transactions are processed.

![HitPay Sandbox Checkout](docs/screenshots/hitpay-gcash-sandbox-checkout.png)

![GCash Payment Success](docs/screenshots/hitpay-gcash-payment-success.png)

### Home Delivery and Store Pickup

LaundryShopFlow supports store pickup and fixed-rate
home delivery within Lingayen, Pangasinan.

- Customer-initiated home delivery requests.
- Fixed PHP 50 home delivery fee.
- Authorized delivery management by Owner and Staff.
- Delivery progress monitoring.
- Updated order totals and outstanding balances.
- Separate laundry processing and delivery tracking.
- Integration with the existing order and payment workflows.

### Enhanced Laundry Progress Tracker

- Unified progress tracking for Owner, Staff and Customer.
- Responsive SVG-based progress indicators.
- Deep Matcha icons and completed-stage indicators.
- Visual monitoring of laundry processing and delivery.
- Consistent tracking presentation across authorized portals.

### Enhanced Order and Customer Management

- Separate walk-in and registered customer selection.
- Automatic registered customer lookup.
- Customer information autofill.
- Improved order action dropdown menus.
- Floating Glassmorphism notifications.

### Enhanced Payment Verification

- Normalization of comma-formatted HitPay payment amounts.
- Improved pending payment recovery.
- Automatic payment status synchronization.
- Updated outstanding payment balances.
- Checkout and cash payment instructions hidden
  when an order is fully paid.
- Sandbox transactions only.

### Server-Side Pricing Calculation

The backend computes laundry charges using validated
weight, service rates, additional fees and delivery fees.

Formula:

Total = (Weight x Rate per kg) + Additional Fee + Delivery Fee

The delivery fee is PHP 0 for pickup and PHP 50 for
home delivery.

Integer-based decimal calculations are used to reduce
floating-point calculation errors.

Example:

| Description | Amount |
|---|---:|
| Laundry weight | 5 kg |
| Example rate per kilogram | PHP 35.00 |
| Laundry subtotal | PHP 175.00 |
| Additional fee | PHP 0.00 |
| Delivery fee | PHP 50.00 |
| Total | PHP 225.00 |

The service rate above is illustrative. Actual rates
depend on the configured laundry service.


### Responsive User Interface

The engineered system uses a consistent Deep Matcha
theme with responsive layouts, organized navigation,
accessible controls, and shared modal styling.

![Engineered Desktop](docs/screenshots/engineered-desktop.png)

![Engineered Mobile](docs/screenshots/engineered-mobile.png)

---

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Frontend and backend programming |
| Node.js v22.17.0 | Server-side JavaScript runtime |
| Express.js 5 | HTTP server and REST API |
| HTML5 | User interface structure |
| CSS3 | Responsive interface styling |
| Fetch API | Asynchronous HTTP requests |
| PostgreSQL | Relational database |
| Neon | Cloud database hosting |
| pg | PostgreSQL connectivity |
| bcrypt | Password hashing |
| express-session | Session authentication |
| connect-pg-simple | Persistent session storage |
| express-rate-limit | Request rate limiting |
| Helmet | HTTP security headers |
| node:test | Automated testing |
| node:assert | Test assertions |
| Thunder Client | Manual REST API testing |
| Git | Version control |
| GitHub | Repository and collaboration |
| Render | Application hosting |
| goQR | External QR generation |
| Resend | External email notification service |
| HitPay | GCash sandbox payment gateway |

---

## 5. System Architecture

Architecture Page:

https://laundry-shop-flow.onrender.com/architecture/

Local architecture documentation:

[Architecture Documentation](docs/architecture.html)

### Architecture Overview

```mermaid
flowchart TD
    A[Owner] --> D[Browser Interface]
    B[Staff] --> D
    C[Customer] --> D

    D --> E[Render HTTPS Hosting]
    E --> F[HTML CSS JavaScript]
    F --> G[Node.js and Express REST API]

    G --> H[Authentication and Authorization]
    H --> I[Routes and Controllers]
    I --> J[Business Logic Services]

    J --> K[(Neon PostgreSQL)]
    J --> L[goQR API]
    J --> M[Resend Email API]
    J --> N[HitPay GCash Sandbox API]
```

### Application Structure

```text
laundry-shop-flow/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── controllers/
│   ├── routes/
│   ├── services/
│   ├── middleware/
│   ├── db/
│   └── utils/
├── public/
│   ├── css/
│   ├── js/
│   ├── images/
│   ├── architecture/
│   └── compare/
├── test/
├── docs/
├── ai-slop/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

### Architecture Layers

1. Users
2. Hosting and Delivery
3. Frontend
4. Backend
5. Database
6. External Services

The architecture page includes the deployment
pipeline, runtime workflows, component statuses,
light and dark modes, and database ERD.

The architecture documents the implemented system, including HitPay sandbox payments and workflows verified through local testing and private Render deployment.

---

## 6. Node.js Course Topics Mapping

| Course Topic | Actual File or Function | Application |
|---|---|---|
| Variables and constants | src/utils/pricing.js — calculateLaundryPrice() | Defines pricing inputs and calculated values. |
| Data types and operators | src/utils/pricing.js — calculateLaundryPrice() | Performs numeric calculations and validation. |
| Conditional statements | src/services/orders.service.js — updateOrderStatus() | Validates processing stages and release eligibility. |
| Loops | public/js/customer-dashboard.js — renderTrackingOptions() | Creates order tracking options. |
| Arrays and objects | public/js/customer-dashboard.js — renderOrders() | Filters and displays laundry records. |
| Functions and methods | src/utils/pricing.js — calculateLaundryPrice() | Accepts parameters and returns pricing results. |
| Arrow functions | src/services/payments.service.js — calculatePaymentBalance() | Filters and reduces payment records. |
| Array methods | src/services/payments.service.js — calculatePaymentBalance() | Calculates confirmed payment totals. |
| Callback functions | src/server.js — app.listen() | Executes a callback when the HTTP server starts. |
| EventEmitter listener | src/db/connection.js — pool.on('error') | Handles PostgreSQL pool errors. |
| Event handlers | public/js/sidebar.js — initializeMobileSidebar() | Handles navigation and keyboard events. |
| Synchronous programming | src/utils/pricing.js — calculateLaundryPrice() | Performs immediate calculation without network access. |
| Asynchronous programming | src/services/orders.service.js — listOrders() | Retrieves database records without blocking the event loop. |
| Promise chaining | public/js/main.js, lines 962-991 | Uses then(), catch() and finally(). |
| Promise.all() | src/services/analytics.service.js, line 17 | Executes independent asynchronous operations concurrently. |
| Async/await | src/services/payments.service.js — recordCashPayment() | Handles asynchronous database transactions. |
| Error handling | src/app.js — global error middleware | Provides centralized API error responses. |
| Throw statements | src/services/orders.service.js — updateOrderStatus() | Rejects invalid release attempts. |
| Try/catch/finally | src/services/payments.service.js — recordCashPayment() | Handles failures and releases database connections. |
| ES Modules | src/app.js and service modules | Organizes reusable code using import and export. |
| NPM scripts | package.json | Provides consistent installation, development, testing and seeding commands. |
| Built-in file system module | src/db/init.js | Reads database initialization SQL using node:fs/promises. |
| Built-in path module | src/app.js | Handles filesystem paths using node:path. |
| Built-in crypto module | src/services/payments.service.js and src/services/checkout.service.js | Generates unique payment references. |
| Cryptographic signature verification | src/utils/hitpay-signature.js | Verifies HitPay webhook signatures. |
| Built-in HTTP server | src/server.js | Starts the Express web application. |
| REST and HTTP methods | src/routes/orders.routes.js | Implements GET, POST, PUT, PATCH and DELETE. |
| Built-in middleware | src/app.js — express.json() | Parses JSON request bodies. |
| Custom middleware | src/middleware/auth.js | Authenticates users and validates roles. |
| Third-party middleware | src/app.js — Helmet | Adds HTTP security headers. |
| Automated testing | test/ | Tests business logic, security and API behavior. |
| Git and GitHub | Project repository | Tracks source changes, branches and reviewed contributions. |

### ES Modules and CommonJS

LaundryShopFlow uses ES Modules through
"type": "module" in package.json.

ES Modules use import and export, while CommonJS
uses require() and module.exports.

### Blocking and Non-Blocking Operations

Price calculation is synchronous because it only
performs immediate mathematical operations.

Database queries, external API requests, and file
reading use asynchronous operations to avoid
blocking the application while waiting for I/O.

---

## 7. RESTful API Documentation

### Base URLs

Local:

http://localhost:3000/api

Deployed:

https://laundry-shop-flow.onrender.com/api

### System Health

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/health | Check application availability | None | 200, health status | Public |

### Authentication

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| POST | /api/auth/register | Register customer | Customer details | 201, created customer | Public |
| POST | /api/auth/login | Authenticate user | email, password | 200, authenticated user | Public |
| GET | /api/auth/me | Retrieve profile | None | 200, user object | All |
| POST | /api/auth/logout | End session | {} | 200, success | All |

### Dashboard and Analytics

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/dashboard/overview | Dashboard information | None | 200, summary and recentOrders | All |
| GET | /api/dashboard/analytics | Business analytics | None | 200, analytics | Owner |
| GET | /api/staff-operations | Staff operations | None | 200, operational summary | Staff |

### Laundry Orders

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/orders | List permitted orders | None | 200, orders and pagination | All |
| GET | /api/orders/:id | Retrieve order details | None | 200, order | All, ownership restricted |
| POST | /api/orders | Create laundry order | Order details | 201, created order | Owner, Staff |
| PUT | /api/orders/:id | Update eligible order | Updated order details | 200, updated order | Owner, Staff |
| PATCH | /api/orders/:id/status | Update laundry status | status, remarks | 200, updated order | Owner, Staff |
| DELETE | /api/orders/:id | Delete eligible order | None | 204, no content | Owner |
| GET | /api/orders/customers | Find customers | None | 200, customer records | Owner, Staff |
| GET | /api/orders/:id/claim-qr | Generate claim QR | None | 200, PNG image | Authorized users |

### Services and Pricing

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/services | List active services | None | 200, services | All |
| GET | /api/services/manage | Retrieve managed services | None | 200, service records | Owner |
| POST | /api/services | Create service | Service details | 201, created service | Owner |
| PUT | /api/services/:id | Update service | Service details | 200, updated service | Owner |
| PATCH | /api/services/:id/availability | Update service availability | Availability information | Updated service | Owner |

### Staff Management

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/staff | List staff accounts | None | 200, staff records | Owner |
| POST | /api/staff | Create staff account | Staff account details | 201, created staff | Owner |
| PUT | /api/staff/:id | Update staff account | Updated account details | 200, updated staff | Owner |
| PATCH | /api/staff/:id/availability | Change account availability | Availability information | 200, updated staff | Owner |

### Claim Verification

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/claims/lookup | Find laundry by claim number | None | Matching order details | Authorized users |

### Monitoring

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/unclaimed | Monitor unclaimed laundry | None | 200, laundry records | Owner, Staff |
| GET | /api/notifications | Retrieve notification history | None | 200, summary and notifications | Owner |

### Payments

| Method | Endpoint | Description | Request Body | Sample Response | Role |
|---|---|---|---|---|---|
| GET | /api/payments/orders/:orderId | Retrieve payment details | None | 200, summary | All, ownership restricted |
| POST | /api/payments/orders/:orderId/cash | Record remaining cash balance | {} | 201, payment and summary | Owner, Staff |
| POST | /api/payments/orders/:orderId/checkout | Create or resume HitPay sandbox checkout | Server-calculated payment | Checkout details | Customer, ownership restricted |
| POST | /api/webhooks/hitpay | Process signed HitPay payment notifications | Raw JSON payload | Webhook processing result | Signature-authenticated provider |

The application implements RESTful API endpoints for authentication, order management, payments, delivery, analytics and other operational modules. Endpoints are documented according to their HTTP methods and authorization requirements.

### Customer Lookup and Delivery API

| Method | Endpoint | Authorized Roles | Description |
|---|---|---|---|
| GET | /api/orders/customers | Owner, Staff | Search active registered customers |
| PATCH | /api/orders/:id/delivery-request | Customer | Request home delivery |
| PATCH | /api/orders/:id/delivery-status | Owner, Staff | Update delivery status |

These endpoints require authenticated sessions and
appropriate role permissions.

Requests that modify records require JSON content,
except DELETE requests. Cross-site modification
requests are rejected.


### Example Order Creation Request

```json
{
    "customer_name": "Demo Customer",
    "customer_contact": "09000000000",
    "service_id": 1,
    "weight": 5,
    "additional_fee": 0,
    "notes": "Demonstration order"
}
```

### Example Cash Payment Request

POST /api/payments/orders/24/cash

```json
{}
```

The payment amount is calculated by the server
using the outstanding database balance.

### Example Payment Response

Illustrative response excerpt:

```json
{
    "success": true,
    "message": "Cash payment recorded successfully.",
    "summary": {
        "total_amount": 200,
        "paid_amount": 200,
        "balance": 0,
        "payment_status": "paid"
    }
}
```

### HTTP Status Codes

| Code | Description |
|---|---|
| 200 | Successful request |
| 201 | Resource successfully created |
| 204 | Successful deletion without response body |
| 400 | Invalid request or input |
| 401 | Authentication required |
| 403 | Unauthorized operation |
| 404 | Resource not found or inaccessible |
| 409 | Conflict or ineligible transaction |
| 413 | Request body too large |
| 415 | Unsupported media type |
| 429 | Too many requests |
| 500 | Internal server error |

---

## 8. External API Integration

### goQR API

Website: https://goqr.me/api/

Purpose:

- Generates QR codes for laundry claim numbers.
- Supports digital claim stubs.
- Provides image-based QR responses.

API key: Not required.

QR generation is performed through the backend,
with authorized order access.

### Resend Email API

Website: https://resend.com/

Purpose:

- Sends ready-for-pickup email notifications.
- Records provider acceptance and transaction history.
- Supports configured test recipients.

API key: Required.

Development uses test-mode notifications directed
to the configured recipient.

An accepted response indicates that the provider
accepted the email request, not confirmed delivery.

### HitPay GCash Sandbox API

Website: https://hit-pay.com/

Purpose:

- Provides secure GCash sandbox checkout.
- Verifies payment transactions through the provider API.
- Processes authenticated webhook notifications.
- Updates confirmed payments and outstanding balances.
- Prevents duplicate payment transactions.

API key: Required.

Webhook signature secret: Required.

All online transactions use sandbox mode.
Sandbox checkout and automatic payment verification were confirmed on Render Testing. Actual provider webhook delivery and official deployment remain pending.

No real-money payments are processed.

---

## 9. Installation and Run Instructions

### Requirements

- Node.js 22 or newer.
- NPM.
- Git.
- PostgreSQL database.
- Configured environment variables.

### Clone the Repository

```bash
git clone https://github.com/mjamaicalj/laundry-shop-flow.git
cd laundry-shop-flow
```

For the current development version:

```bash
git switch feature/backend-setup
```

Latest local changes will become available after
reviewed integration into the repository.

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit the .env file using your own database
configuration and environment secrets.

### Initialize the Database

```bash
node --env-file=.env src/db/init.js
node --env-file=.env src/db/init-notifications.js
```

### Seed Sample Records

```bash
npm run seed
```

Use a dedicated development or demonstration database
when initializing or seeding sample data.

### Run the Application

```bash
npm start
```

### Development Mode

```bash
npm run dev
```

Local URL:

http://localhost:3000/

### Run Automated Tests

```bash
npm test
```

---

## 10. Environment Variables

The following variables correspond to .env.example.

| Variable | Description |
|---|---|
| PORT | HTTP server port |
| NODE_ENV | Application environment |
| DATABASE_URL | PostgreSQL connection string |
| DEMO_SEED_PASSWORD | Password used for fictional sample accounts |
| SESSION_SECRET | Secret used for session authentication |
| EMAIL_MODE | Email configuration: disabled, test or live |
| RESEND_API_KEY | Resend API secret key |
| EMAIL_FROM | Configured sender address |
| EMAIL_TEST_RECIPIENT | Authorized email recipient for testing |
| HITPAY_MODE | Sandbox payment environment |
| HITPAY_API_KEY | HitPay sandbox API key |
| HITPAY_SALT | HitPay signature secret |
| HITPAY_WEBHOOK_SALT | HitPay webhook signature secret |
| HITPAY_BASE_URL | HitPay sandbox API URL |
| HITPAY_RETURN_URL | Customer return URL |
| HITPAY_CHECKOUT_ENABLED | Enables or disables online checkout |

Example configuration:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://USERNAME:PASSWORD@HOST/DATABASE?sslmode=require
DEMO_SEED_PASSWORD=
SESSION_SECRET=
EMAIL_MODE=disabled
RESEND_API_KEY=
EMAIL_FROM="LaundryShopFlow <onboarding@resend.dev>"
EMAIL_TEST_RECIPIENT=
```

Actual credentials and API keys must never be
committed to GitHub.

HitPay online payments are configured for sandbox use only. Actual credentials must be stored securely in the environment configuration.

---

## 11. Database Setup and Sample Data

LaundryShopFlow uses Neon PostgreSQL for
persistent relational data storage.

### Entity-Relationship Diagram

![Database ERD](docs/laundryshopflow-erd.png)

The ERD has been verified against the current PostgreSQL schema, including all seven tables, 72 columns and seven foreign key relationships.

### Database Tables

| Table | Purpose |
|---|---|
| users | Owner, Staff and Customer accounts |
| services | Laundry services and rates |
| orders | Laundry order transactions |
| order_status_history | Processing status changes |
| payments | Payment records and references |
| email_notifications | Email notification history |
| user_sessions | Persistent authentication sessions |

### Foreign Key Relationships

| Parent Table | Child Table | Foreign Key |
|---|---|---|
| users | orders | customer_id |
| users | orders | staff_id |
| services | orders | service_id |
| orders | payments | order_id |
| orders | order_status_history | order_id |
| users | order_status_history | changed_by |
| orders | email_notifications | order_id |

The user_sessions table is auxiliary session storage
without a declared foreign key.

The inspected database contains seven tables,
72 columns and seven foreign key relationships.

### Home Delivery Database Extension

The existing orders table was extended to support
store pickup and fixed-rate home delivery without
requiring a separate delivery table.

| Column | Data Type | Description |
|---|---|---|
| delivery_method | VARCHAR(20) | self_pickup or delivery |
| delivery_fee | NUMERIC(10,2) | PHP 0 or PHP 50 |
| delivery_barangay | VARCHAR(100) | Selected delivery barangay |
| delivery_address | TEXT | Complete delivery address |
| delivery_contact | VARCHAR(20) | Delivery contact number |
| delivery_status | VARCHAR(30) | Current delivery status |
| delivered_at | TIMESTAMPTZ | Delivery completion timestamp |

#### Delivery Database Constraints

- Valid delivery methods are self_pickup and delivery.
- Store pickup has no delivery charge.
- Home delivery has a fixed PHP 50 charge.
- Delivery requires a barangay, address and contact number.
- Valid delivery statuses are pending, out_for_delivery
  and delivered.
- Completed deliveries require a completion timestamp.
- The total order price includes the delivery fee.
- An index supports delivery status queries.

#### Delivery Service Coverage

Home delivery is restricted to the 32 barangays
configured for Lingayen, Pangasinan.

Barangay eligibility is validated by the backend.
Unsupported delivery locations are rejected.

#### Database Migration

Migration file: src/db/delivery.sql

The database initialization process executes the
main schema, notification schema, HitPay schema
and delivery schema within a database transaction.

Existing orders without delivery information default
to self_pickup with a PHP 0 delivery fee when the
new columns are first added.

Database initialization command:

    npm run db:init

Production migrations require database backup and
schema compatibility verification before execution.
Production records must not be reseeded.


### Sample User Accounts

Verified on December 9, 2026.

| Role | Required Minimum | Actual Records |
|---|---:|---:|
| Owner | 20 | 20 |
| Staff | 20 | 21 |
| Customer | 20 | 22 |
| Total | 60 | 63 |

### Database Record Counts

| Table | Actual Records |
|---|---:|
| users | 63 |
| services | 21 |
| orders | 22 |
| order_status_history | 80 |
| payments | 29 |
| email_notifications | 1 |

All inspected core record counts meet the required
minimum of 20.

Email notifications are recorded through actual
notification processing. Only one notification
record existed during the latest inspection.

Payment counts include sample and demonstration
records, not exclusively actual financial sales.

### Sample Login Accounts

| Role | Email |
|---|---|
| Owner | owner01@laundryshop.example |
| Staff | staff01@laundryshop.example |
| Customer | customer01@laundryshop.example |

The demonstration password is configured through
DEMO_SEED_PASSWORD and provided separately to
authorized evaluators.

### Seed Command

```bash
npm run seed
```

The seed process uses fictional sample accounts
and hashed passwords.

---

## 12. Testing

### Testing Tools

- Node.js built-in test runner.
- Node.js assertion library.
- Mocked database operations.
- Mocked external API requests.
- Thunder Client.
- Manual browser testing.

### Automated Testing Coverage

- Authentication and authorization.
- Password hashing and validation.
- Application health endpoint.
- Laundry pricing.
- Laundry order validation.
- Status transitions.
- Claim lookup.
- QR code generation.
- Email service integration.
- Unclaimed laundry monitoring.
- Staff account management.
- Staff Dashboard.
- Customer access control.
- Customer order ownership.
- Payment balance calculation.
- Cash payment recording.
- Duplicate payment prevention.
- Laundry release validation.
- Database error handling.

### Latest Complete Automated Test Results

Verified on December 9, 2026.

| Result | Count |
|---|---:|
| Total tests | 318 |
| Passed | 318 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| TODO | 0 |

Test execution duration: approximately 5.39 seconds.

[Complete Test Results](docs/test-results-release.txt)

### Additional Verified Results

| Test Category | Result |
|---|---|
| Customer API authorization | 10/10 passed |
| Customer order ownership | 4/4 passed |
| Customer automated security | 20/20 passed, including parent test |
| Cash payment automated testing | 24/24 passed |
| Laundry release automated testing | 14/14 passed |
| AI baseline pricing comparison | 10/11 passed |
| Engineered pricing comparison | 11/11 passed |

### Manual REST API Testing

Thunder Client was used to verify authentication,
dashboard retrieval, order CRUD operations,
and cash payment recording.

### Laundry Release Testing

The following scenarios were tested:

- Ready but unpaid laundry: release rejected.
- Ready and fully paid laundry: release allowed.
- Customer release attempts: unauthorized.
- Invalid processing transitions: rejected.

### Test Evidence

![Final Automated Test Results](docs/screenshots/final-automated-tests.png)

All 318 automated tests passed with zero failures.

![Customer Security Tests](docs/screenshots/customer-automated-tests.png)

![Staff Management Tests](docs/screenshots/staff-management-tests.png)

All 318 automated tests passed on December 13, 2026, including 22 additional delivery and pricing regression tests. Private Render testing confirmed sandbox checkout, automatic payment updates and test email delivery. Official deployment remains pending.

### Run Tests

```bash
npm test
```

Save the test output:

```bash
node --test --test-reporter=tap test/*.test.js
```

---

## 13. Deployment

### Hosting Platform

Render Web Service

Live application:

https://laundry-shop-flow.onrender.com/

### Database Hosting

Neon PostgreSQL.

The hosted database provides persistent storage
independent of the web service's local filesystem.

### Deployment Process

1. Develop and test locally.
2. Commit reviewed changes to GitHub.
3. Push changes to the repository.
4. Configure Render environment variables.
5. Deploy the application.
6. Verify the live system and external APIs.

### Start Command

```bash
npm start
```

### Free-Tier Considerations

- Idle web services may experience cold starts.
- Hosted resources have usage limitations.
- Persistent records must not depend on temporary
  local application storage.
- External APIs may impose usage restrictions.

### Current Deployment Status

The latest LaundryShopFlow implementation was deployed
and tested using a separate Render testing service and
an independent Neon PostgreSQL database.

Testing website:
https://laundry-shop-flow-testing.onrender.com/

Official application:
https://laundry-shop-flow.onrender.com/

### Latest Verified Improvements

- HitPay GCash sandbox checkout and payment return URL.
- Automatic payment status and outstanding balance updates.
- Payment verification without manual browser refresh.
- Resend ready-for-pickup test email delivery.
- Separate Walk-in and Registered Customer selection.
- Dynamic registered customer lookup and search.
- Automatic customer information autofill.
- Floating Glassmorphism notifications for order actions.
- Bottom-right success, processing and error notifications.
- Existing responsive Deep Matcha interface.

### Final Verification Results

| Verification | Result |
|---|---|
| Automated system tests | 318/318 passed |
| Failed tests | 0 |
| Test execution time | Approximately 5.39 seconds |
| Sandbox payment checkout | Verified |
| Automatic payment confirmation | Verified |
| Test email delivery | Verified |
| Separate Render testing deployment | Verified |
| Actual provider webhook delivery | Not independently confirmed |
| Contributor integration | Pending reviewed pull requests |
| Latest official deployment | Pending contributor integration |

The webhook signature and payment synchronization
logic passed automated testing. Actual provider
webhook delivery remains to be independently verified.

No real-money payments are processed.

The official system will be deployed after reviewed
member contributions are merged into the main branch.


---

## 14. AI Slop vs. Engineered System Comparison

### Original AI Prompt

"Gumawa ng laundry shop order management dashboard
gamit ang HTML, CSS, at JavaScript na may laundry
order form at automatic price calculator."

### Original AI Implementation

The original AI-generated source code was preserved
without modification in:

ai-slop/laundry-dashboard/

The baseline provides a basic laundry order form,
automatic price calculation, and browser localStorage.

It is retained exclusively for local evaluation
and comparison.

The original runnable AI version is not deployed
as a public application.

### Desktop Comparison

| Original AI Version | Engineered Version |
|---|---|
| ![AI Desktop](docs/screenshots/ai-desktop.png) | ![Engineered Desktop](docs/screenshots/engineered-desktop.png) |

Viewport: 1366 × 768.

### Mobile Comparison

| Original AI Version | Engineered Version |
|---|---|
| ![AI Mobile](docs/screenshots/ai-mobile.png) | ![Engineered Mobile](docs/screenshots/engineered-mobile.png) |

Viewport: 390 × 844.

### Engineering Comparison

| Criteria | Original AI Version | Engineered Version |
|---|---|---|
| Code Structure | Basic HTML, CSS and JavaScript files | Modular routes, services, controllers, middleware and utilities |
| Readability | Combined client-side functionality | Meaningful names, separated responsibilities and reusable functions |
| Validation | Basic browser validation | Frontend and server-side validation |
| Error Handling | Limited visible error feedback | Descriptive messages and centralized API errors |
| Security | No authentication or backend authorization | Hashed passwords, sessions, protected routes and role checks |
| Accessibility | Basic form controls | Labels, accessible dialog controls and keyboard navigation |
| Responsiveness | Initial responsive dashboard | Reviewed responsive dashboards, navigation and modals |
| Performance | Browser-local processing | Asynchronous I/O, indexed database queries and pagination; comparative performance not benchmarked |
| Tests | Baseline failed one comparative pricing test | Passed all 11 comparative pricing tests and 318 complete system tests |
| Documentation | Basic README | Architecture, ERD, API documentation, testing evidence and implementation notes |

### Automated Feature Comparison

Selected feature: Automatic laundry price calculation.

| Version | Passed | Failed |
|---|---:|---:|
| Original AI baseline | 10 | 1 |
| Engineered version | 11 | 0 |

The original version accepted excessive decimal
precision in laundry weight input.

The engineered version correctly rejected this
invalid input.

![Comparative Tests](docs/screenshots/ai-comparison-test-results.png)

### Comparison Page

https://laundry-shop-flow.onrender.com/compare/

Additional documentation:

[Original Baseline Test Results](docs/ai-slop-test-results.md)

---

## 15. AI Usage Disclosure

ChatGPT was used to assist with:

- Initial AI baseline generation.
- Project planning and requirement analysis.
- JavaScript and Node.js implementation.
- Interface design and responsive styling.
- Database and API integration.
- Debugging and error correction.
- Automated test preparation.
- Architecture documentation.
- Technical documentation.

The original AI-generated implementation was
preserved separately for comparative evaluation.

The engineered system underwent iterative
implementation, review, testing and correction.

Contributors are expected to understand, test,
review, and explain the code associated with
their actual contributions.

---

## 16. Contributors

| Name | GitHub Username | Contribution |
|---|---|---|
| Ma. Jamaica LJ J. Lago | mjamaicalj | Repository owner, core development, backend, database, portals, payment implementation, testing and documentation |

Additional contributors and their specific
contributions will be documented after their
individual changes, testing, and reviewed
Pull Requests have been completed.

### Collaboration Workflow

1. Complete and verify the system implementation.
2. Identify meaningful contributor tasks.
3. Prepare assigned files and testing instructions.
4. Develop changes in individual feature branches.
5. Submit individual Pull Requests.
6. Review and test submitted changes.
7. Merge approved contributions.
8. Verify the integrated system.

Original development work and contributor changes
will be attributed accurately.

### Finalization Checklist

- [x] Core system implementation.
- [x] HitPay GCash sandbox payment integration.
- [x] Automatic payment verification.
- [x] Signed webhook processing tested locally.
- [x] System architecture and ERD documentation.
- [x] REST API endpoint listing.
- [x] Environment variables documentation.
- [x] Node.js syllabus mapping.
- [x] Automated testing: 318 tests passed.
- [x] NPM startup health checks.
- [x] Complete screenshot evidence.
- [ ] Final security review.
- [ ] Individual contributor Pull Requests.
- [ ] Final Render deployment.
- [ ] Actual provider webhook delivery verification.
- [ ] Final live system testing.

---

**LaundryShopFlow**

From wash to wear, handled with care.
