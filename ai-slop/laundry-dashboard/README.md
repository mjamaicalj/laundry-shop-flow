# LaundryShopFlow — Front-end dashboard

Open `index.html` in a modern browser, or use the VS Code Live Server extension. No npm dependencies or database are required.

## Files
- `index.html` — dashboard, order form and order table
- `style.css` — responsive layout and styling
- `script.js` — automatic calculator, order CRUD, filters, status tracking and localStorage

## Sample rates
- Wash only: PHP 40/kg
- Wash & dry: PHP 60/kg
- Wash, dry & fold: PHP 80/kg
- Express: PHP 50/order
- Pickup & delivery: PHP 80/order

Total = weight × service rate + selected add-on. Example: 5 kg wash & dry + express = PHP 350.

These are example prices, editable in `SERVICES` and `ADDONS` in `script.js` (also update the displayed option labels in `index.html`). Order value is the sum of recorded order prices, not actual cash collected. Data is browser-local and can be lost if browser storage is cleared. The dashboard does not include authentication, server-side storage or payments.
