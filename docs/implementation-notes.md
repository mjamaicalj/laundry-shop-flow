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

- User authentication and role-based authorization
- Owner Dashboard and business analytics
- Staff Dashboard and staff account management
- Customer Dashboard and personal order tracking
- Laundry order management and CRUD operations
- Automatic laundry price calculation
- Services and pricing management
- Laundry processing status tracking
- Claim stub and QR code generation
- Unclaimed laundry monitoring
- Email notification integration in test mode
- PostgreSQL database integration
- Responsive desktop and mobile interfaces
- System Architecture and draft ERD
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

## Database Records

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

## Verified Testing Results

| Testing | Result |
|---|---|
| Customer API authorization | 10/10 passed |
| Customer order ownership | 4/4 passed |
| Customer automated security tests | 20/20 passed, including parent test |
| Original AI pricing comparison | 10/11 passed |
| Engineered pricing comparison | 11/11 passed |
| Thunder Client CRUD testing | Completed |

Complete system test output: docs/test-results.txt

Final full-suite verification is pending.

## External APIs

- goQR: Laundry claim QR code generation
- Resend: Laundry-ready email notifications in test mode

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

## Pending Implementation

- Cash payment integration
- GCash sandbox payment integration
- Payment webhook verification
- Customer payment status
- Laundry release validation
- Final architecture and ERD updates
- Final system testing and README integration

## AI Usage Disclosure

ChatGPT was used to assist with development, debugging,
interface improvements, automated testing, and
documentation. The original AI-generated implementation
was preserved separately for comparative evaluation.
