# AI Slop - Baseline Test Results

## 1. Project Information

- Project Name: LaundryShopFlow
- Case Study: CS-20 Laundry Shop Order Tracking System
- Course: ELEC3 - Node.js
- AI Tool Used: ChatGPT
- Version: Original AI-generated output
- Testing Method: Manual Functional Testing

## 2. Original AI Prompt

"Gumawa ng laundry shop order management dashboard gamit ang HTML, CSS, at JavaScript na may laundry order form at automatic price calculator."

## 3. Testing Objective

The objective of this testing is to evaluate the original AI-generated laundry order management dashboard, particularly its automatic price calculation, input validation, functionality, and user interface.

The original version serves as the baseline for identifying strengths, limitations, and areas for improvement before developing the properly engineered system.

## 4. Manual Test Results

| Test Case | Input | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| Valid Weight | 5 kg at PHP 60/kg | PHP 300.00 | PHP 300.00 | PASS |
| Decimal Weight | 2.5 kg at PHP 60/kg | PHP 150.00 | PHP 150.00 | PASS |
| Additional Service | 5 kg with PHP 50 express fee | PHP 350.00 | PHP 350.00 | PASS |
| Zero Weight | 0 kg | Reject invalid input | Automatically focuses on the invalid weight field without a clear error message. | PASS |
| Negative Weight | -5 kg | Reject invalid input | Automatically focuses on the invalid weight field without a clear error message. | PASS |
| Empty Weight | Blank input | Reject empty input | Automatically focuses on the required weight field without a clear error message. | PASS |

## 5. Initial Observations

### Strengths

- Clean blue-and-white dashboard design.
- Dashboard summary cards.
- Functional laundry order form.
- Real-time automatic price calculation.
- Support for decimal laundry weights.
- Inclusion of additional service fees.
- Basic form validation.
- Automatic focus on invalid input fields.
- Browser localStorage for laundry records.
- Desktop and mobile layouts.

### Limitations

- Clear and descriptive validation messages are not consistently displayed for invalid weight inputs.
- Automatically focusing on invalid fields may not sufficiently explain the problem to users.
- Data is stored in browser localStorage rather than a centralized database.
- No Node.js and Express backend.
- No server-side input validation.
- No authentication and registration.
- No role-based access control.
- No RESTful API.
- No external API integration.
- No online payment integration.
- Automated unit testing has not yet been completed.

## 6. Proposed Engineering Improvements

### 6.1 User Interface and User Experience

The engineered system will follow a modern and professional laundry service website design inspired by the selected blue-and-white laundry website UI reference.

The proposed improvements include:

- Professional public landing page with a navigation bar, hero section, service pricing, and clear call-to-action buttons.
- How It Works, order tracking, FAQ, and contact sections.
- Login and registration pages.
- Dedicated Owner, Staff, and Customer dashboards.
- Organized sidebar navigation, dashboard cards, and charts.
- Visual laundry status tracking and digital claim stubs.
- Consistent typography, icons, colors, and spacing.
- Descriptive validation messages, loading indicators, and empty states.
- Accessible and responsive desktop, tablet, and mobile layouts.
- Light and dark mode.

The selected UI reference will serve as design inspiration rather than an exact copy.

### 6.2 Functional and Technical Improvements

| Component | Proposed Improvement |
|---|---|
| Backend | Implement Node.js and Express with modular architecture. |
| Database | Replace browser localStorage with a centralized and persistent database. |
| Authentication | Implement secure login, registration, and password hashing. |
| User Roles | Implement Owner, Staff, and Customer portals with role-based access control. |
| Order Intake | Develop complete database-connected laundry order management. |
| Price Computation | Implement validated server-side calculations and live frontend estimates. |
| Service Management | Allow authorized users to manage laundry services and rates. |
| Status Tracking | Implement Received, Washing, Drying, Folding, Ready for Pickup, and Claimed statuses. |
| Status History | Record timestamps for laundry status changes. |
| Claim Stub Lookup | Generate unique claim numbers and provide order lookup functionality. |
| External API | Integrate QR code generation for digital claim stubs. |
| Unclaimed Laundry | Implement unclaimed laundry monitoring and reporting. |
| Payments | Implement cash payment recording and sandbox online payment integration with verified payment references. |
| Daily Sales | Generate daily sales reports based on recorded payments. |
| Customer History | Provide account-based order and transaction history. |
| Notifications | Provide order status and pickup notifications. |
| Receipts | Generate printable and digital receipts. |
| RESTful API | Implement resource-based CRUD endpoints, JSON responses, and appropriate HTTP status codes. |
| Middleware | Implement built-in, custom, third-party, and error-handling middleware. |
| Sample Data | Provide at least 20 sample accounts per role and 20 records per main database table. |
| Architecture | Develop the required responsive system architecture page. |
| Deployment | Deploy the reviewed and tested system on a suitable free-tier hosting platform. |

### 6.3 Engineering Comparison Criteria

| Criteria | Original AI Version | Planned Engineered Version |
|---|---|---|
| Code Structure | Basic HTML, CSS, and JavaScript files | Modular and organized backend and frontend structure |
| Readability | Requires further review | Meaningful names and reusable functions |
| Validation | Basic browser form validation | Frontend and backend validation |
| Error Handling | Limited visible error feedback | Descriptive messages and consistent API errors |
| Security | No backend authentication | Password hashing, authorization, and protected routes |
| Accessibility | Requires further review | Accessible forms, keyboard navigation, and readable contrast |
| Responsiveness | Initial responsive layout | Reviewed and tested desktop and mobile layouts |
| Performance | Not yet evaluated | Efficient asynchronous operations and optimized resources |
| Tests | Initial manual testing | Automated business logic, API, and external API tests |
| Documentation | Basic README | Complete technical documentation and testing evidence |

### 6.4 Proposed Additional Features

- Sales analytics and business reports.
- Staff and customer account management.
- Walk-in customer order processing.
- Laundry queue management.
- Customer price estimator.
- Search, filtering, and sorting.
- Inventory management and low-stock alerts.
- Expense recording and profit summary.
- Customer feedback and ratings.
- Activity logs.
- Shop settings and operating hours.

Additional features will be implemented after the mandatory course and case study requirements have been addressed.

### 6.5 Testing and Verification Plan

- Positive, negative, and boundary test cases.
- Automated business logic testing.
- Resolved and rejected Promise testing.
- RESTful API endpoint testing.
- Mocked external API testing.
- Sandbox payment success, failure, and cancellation testing.
- Authentication and authorization testing.
- Frontend and backend validation testing.
- Accessibility and responsiveness testing.
- Before-and-after automated feature comparison.
- Live deployment testing.

All proposed improvements will be considered completed only after successful implementation and verification.

## 7. Screenshot Evidence

### Desktop View

![AI Slop Desktop](screenshots/ai-desktop.png)

### Desktop Full Page

![AI Slop Desktop Full Page](screenshots/ai-desktop-full.png)

### Mobile View

![AI Slop Mobile](screenshots/ai-mobile.png)

### Mobile Full Page

![AI Slop Mobile Full Page](screenshots/ai-mobile-full.png)

## 8. Initial Testing Conclusion

The original AI-generated version demonstrated functional automatic price calculation and basic input validation.

Valid laundry weights and additional service fees produced the expected price estimates. Invalid weight inputs were rejected, and the form automatically focused on the affected input field.

However, the lack of clear and descriptive validation messages during invalid weight submissions indicated an area for usability improvement.

The original version also lacked backend processing, centralized database storage, authentication, role-based access control, RESTful API functionality, external API integration, and online payment processing.

These observations will serve as the basis for developing a properly engineered, secure, functional, and tested LaundryShopFlow system.

## 9. Next Steps

- Develop the Node.js and Express backend.
- Implement database integration.
- Develop the improved landing page and user dashboards.
- Implement all mandatory CS-20 case study features.
- Apply all required ELEC3 syllabus topics.
- Implement authentication and role-based access control.
- Develop the RESTful API.
- Integrate the external API and sandbox payment provider.
- Generate the required sample database records.
- Perform automated testing on both versions.
- Capture engineered UI screenshots using the same desktop and mobile dimensions.
- Complete the before-and-after comparison table using actual results.
- Develop the required Compare page.
- Develop the System Architecture page.
- Complete the required README sections.
- Deploy and test the engineered system online.
- Complete GitHub collaboration requirements.
- Prepare the presentation and defense.

## 10. AI Usage Disclosure

ChatGPT was used to generate the initial laundry order management dashboard using a single short prompt.

The original AI-generated source code is preserved without modification in the `ai-slop/laundry-dashboard/` directory.

The original version is intended solely for local testing, evaluation, and comparison. It will not be publicly deployed.

ChatGPT was also used to assist with project planning and baseline documentation.

The engineered version will undergo code review, improvements, validation, and automated testing before deployment.

Final AI usage, engineering improvements, and test results will be documented in the main project README.


## 11. Engineered System Implementation

The original AI-generated dashboard was preserved
as the unreviewed baseline implementation.

The engineered LaundryShopFlow application extends
the prototype with:

- Modular Node.js and Express architecture.
- PostgreSQL database integration.
- Secure authentication and role authorization.
- Owner, Staff and Customer dashboards.
- Registered and walk-in customer management.
- Server-side pricing and validation.
- Enhanced laundry progress tracking.
- Store pickup and fixed-rate home delivery.
- Cash and HitPay GCash sandbox payments.
- Automatic payment verification.
- QR claim and paid-order release validation.
- Resend email notifications in test mode.
- Automated tests and REST API documentation.
- Responsive Deep Matcha user interface.

### Historical Comparative Results

| Version | Passed | Failed | Passing Rate |
|---|---:|---:|---:|
| Original AI Slop | 10/11 | 1 | 90.91% |
| Engineered System | 11/11 | 0 | 100% |

The original calculator accepted excessive decimal
precision. The engineered pricing utility rejects
weights with more than two decimal places.

The comparison covers 11 shared pricing scenarios
and does not represent the entire application test suite.

Final release test results are documented separately.
