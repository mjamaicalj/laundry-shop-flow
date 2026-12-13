# LaundryShopFlow — Implementation Documentation

**Developer:** Ma. Jamaica LJ J. Lago  
**GitHub:** mjamaicalj

## Project Description

LaundryShopFlow is a web-based laundry shop order tracking
system that provides secure account management, automated
pricing, laundry tracking, customer services, and business
monitoring.

Live URL: https://laundry-shop-flow.onrender.com/

## Implemented Functionalities

- Secure user authentication and role-based authorization
- Owner Dashboard and business analytics
- Staff Dashboard and staff account management
- Customer Dashboard and personal order tracking
- Walk-in and registered customer management
- Registered customer lookup and automatic form population
- Laundry order management and CRUD operations
- Server-side laundry price calculation
- Services and pricing management
- Enhanced SVG laundry progress tracker
- Store pickup and home delivery
- Fixed PHP 50 delivery fee within Lingayen
- Delivery address and barangay validation
- Delivery status monitoring
- Claim stub and QR code generation
- Unclaimed laundry monitoring
- Authorized cash payment recording
- HitPay GCash sandbox checkout
- Automatic payment verification
- Payment amount normalization
- Pending payment recovery
- Outstanding balance calculation
- Duplicate payment prevention
- Signed webhook processing
- Fully paid laundry release validation
- Email notification integration in test mode
- PostgreSQL database integration
- Persistent PostgreSQL session storage
- Responsive Deep Matcha interface
- Floating Glassmorphism notifications
- Improved order action dropdown menus
- Updated System Architecture and ERD
- AI Slop vs. Engineered System comparison
- Automated testing and REST API testing

## Technology Stack

- Node.js v22.17.0
- Express.js
- HTML, CSS, and JavaScript
- PostgreSQL and Neon
- bcrypt
- express-session
- connect-pg-simple
- express-rate-limit
- Helmet
- Node.js built-in test runner
- Thunder Client
- Git and GitHub
- Render

## Node.js Course Topics Mapping

| Topic | File or Function |
|---|---|
| Variables, constants and operators | src/utils/pricing.js |
| Data types and validation | validateOrderInput() |
| Functions and return values | calculateLaundryPrice() |
| Arrays and objects | renderOrders() |
| Loops | renderTrackingOptions() |
| Arrow functions | renderSummary() |
| Callback functions | initializeMobileSidebar() |
| Synchronous programming | calculateLaundryPrice() |
| Asynchronous programming | listOrders() |
| Promises | public/js/main.js |
| Async/await | getOrderById() |
| Error handling | src/app.js |
| ES Modules | src/routes/ and src/services/ |
| NPM packages and scripts | package.json |
| REST API | src/routes/orders.routes.js |
| Middleware | src/middleware/auth.js |
| Automated testing | test/ |
| Git collaboration | GitHub repository |

Application-side Node.js callback usage and CommonJS
awareness remain subject to final documentation review.

## Historical Database Records

Verified on December 9, 2026.

| Record | Count |
|---|---:|
| Owner accounts | 20 |
| Staff accounts | 21 |
| Customer accounts | 22 |
| Total users | 63 |
| Services | 21 |
| Laundry orders | 20 |
| Order status history | 73 |
| Payment sample records | 20 |
| Email notification records | 0 |

Notification history requires further verification.
Payment sample records do not establish completed
payment integration.

## Previous Verified Testing Results

| Testing | Result |
|---|---|
| Customer API authorization | 10/10 passed |
| Customer order ownership | 4/4 passed |
| Customer automated security tests | 20/20 passed, including parent test |
| Original AI pricing comparison | 10/11 passed |
| Engineered pricing comparison | 11/11 passed |
| Thunder Client CRUD testing | Completed |

Complete system test output: docs/test-results-release.txt

Final full-suite verification is pending.

## External APIs

- goQR API: Laundry claim QR code generation.
- Resend API: Ready-for-pickup notifications in test mode.
- HitPay Sandbox API: Hosted GCash checkout, payment
  verification and payment status synchronization.
- Signed webhook processing: Payment event validation
  and duplicate transaction prevention.

Online payments are restricted to sandbox transactions.
Actual provider webhook delivery requires final verification.

## Project Documentation

Architecture:
https://laundry-shop-flow.onrender.com/architecture/

AI Comparison:
https://laundry-shop-flow.onrender.com/compare/

## Running the System

```bash
npm install
npm start
npm run dev
npm test
npm run seed
```

## Final Release Verification

The core application modules, payment integrations,
home delivery and enhanced progress tracking have
been implemented.

Remaining release verification activities:

- Latest full automated test suite execution
- Delivery workflow regression testing
- Payment synchronization regression testing
- Actual provider webhook delivery verification
- Updated system screenshots
- Database schema compatibility verification
- Official database backup and migration
- Reviewed GitHub release integration
- Official Render deployment and smoke testing

Historical test results and database record counts
must not be presented as current release results
until verified again.

## Security Implementation

### Authentication and Session Management

- Password hashing using bcrypt.
- Session-based authentication using express-session.
- PostgreSQL session storage using connect-pg-simple.
- Automatic creation of the user_sessions table when needed.
- SESSION_SECRET requires at least 32 characters.
- HTTP-only session cookies.
- Secure cookies in production mode.
- SameSite Strict cookie protection.
- Eight-hour session cookie lifetime.
- Role-based authorization for Owner, Staff and Customer.

### Application Security

- Helmet HTTP security headers.
- Authentication and authorization middleware.
- Server-side input validation.
- Parameterized SQL queries.
- Centralized error handling.
- Cross-site order modification protection.
- Customer order ownership verification.
- Signed payment webhook processing.
- Database transaction and integrity constraints.

## Pricing and Delivery Implementation

Total Price = (Weight x Rate per kg) + Additional Fee + Delivery Fee

Outstanding Balance = Total Price - Confirmed Payments

| Delivery Method | Fee |
|---|---:|
| Store Pickup | PHP 0 |
| Home Delivery | PHP 50 |

Home delivery is restricted to the 32 configured
barangays of Lingayen, Pangasinan.

Delivery statuses:

- Pending
- Out for Delivery
- Delivered

## Database Architecture

The application defines six core relational tables:

- users
- services
- orders
- order_status_history
- payments
- email_notifications

An additional user_sessions table is managed by
connect-pg-simple for persistent authentication sessions.

The orders table contains delivery information,
while the payments table contains HitPay provider
identifiers and hosted checkout information.


## AI Usage Disclosure

ChatGPT was used to assist with development, debugging,
interface improvements, automated testing, and
documentation. The original AI-generated implementation
was preserved separately for comparative evaluation.


## Final Release Testing Results

Testing Date: December 13, 2026

| Metric | Result |
|---|---:|
| Automated Test Files | 19 |
| Total Tests | 318 |
| Passed | 318 |
| Failed | 0 |
| Skipped | 0 |
| Cancelled | 0 |
| Passing Rate | 100% |
| Delivery Regression Tests | 22 |
| Execution Time | 8.20 seconds |
| Exit Code | 0 |

The automated tests were executed using an isolated
testing configuration with mocked database operations
and external API responses.

The original AI Slop comparison remains separate
from the complete engineered system test suite.

See docs/final-release-testing.md for the complete report.

Official deployment and live workflow verification
remain separate release requirements.
