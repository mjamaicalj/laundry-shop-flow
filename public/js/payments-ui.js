(() => {

    'use strict';

    // =====================================
    // PAYMENT STATE
    // =====================================

    let dialog;
    let activeOrderId = null;
    let currentSummary = null;
    let busy = false;
    let rolePromise = null;
    let loadVersion = 0;

    const $ = id => document.getElementById(id);

    const currency = new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    });

    function money(value) {
        return currency.format(Number(value));
    }

    function statusLabel(status) {

        const labels = {
            unpaid: 'Unpaid',
            pending: 'Pending',
            partially_paid: 'Partially Paid',
            paid: 'Paid',
            failed: 'Failed',
            cancelled: 'Cancelled'
        };

        return labels[status] || 'Unknown';
    }

    // =====================================
    // API REQUEST
    // =====================================

    async function request(url, options = {}) {

        const response = await fetch(url, {
            ...options,
            credentials: 'same-origin',
            cache: 'no-store',
            signal: AbortSignal.timeout(30000)
        });

        const data = await response.json();

        if (!response.ok || data.success === false) {

            throw new Error(
                data.message || 'Payment request failed.'
            );
        }

        return data;
    }

    // =====================================
    // PAYMENT MODAL
    // =====================================

    function createDialog() {

        if (dialog) return;

        dialog = document.createElement('dialog');

        dialog.id = 'lsf-payment-dialog';

        dialog.className = 'lsf-payment-dialog';

        dialog.setAttribute(
            'aria-labelledby',
            'payment-dialog-title'
        );

        dialog.innerHTML = `
            <div class="payment-content">

                <div class="payment-heading">

                    <div>
                        <h2 id="payment-dialog-title">
                            Payment Details
                        </h2>

                        <p id="payment-claim-number">
                            Loading order...
                        </p>
                    </div>

                    <button
                        type="button"
                        id="payment-close"
                        class="payment-close"
                        aria-label="Close payment details">
                        &times;
                    </button>

                </div>

                <p id="payment-message"
                   class="payment-message"
                   role="status"
                   aria-live="polite">
                    Loading payment details...
                </p>

                <div id="payment-details-content" hidden>

                    <div class="payment-balance-card">
                        <span>Outstanding Balance</span>
                        <strong id="payment-balance"></strong>
                    </div>

                    <div class="payment-summary-row">
                        <span>Total Price</span>
                        <strong id="payment-total"></strong>
                    </div>

                    <div class="payment-summary-row">
                        <span>Amount Paid</span>
                        <strong id="payment-paid"></strong>
                    </div>

                    <div class="payment-summary-row">
                        <span>Payment Status</span>

                        <strong
                            id="payment-status"
                            class="payment-status-label">
                        </strong>
                    </div>

                    <div id="payment-cash-section">

                        <div class="payment-method-card">

                            <div class="payment-method-icon"
                                 aria-hidden="true">
                                &#8369;
                            </div>

                            <div>
                                <strong>Cash Payment</strong>
                                <small>
                                    Record cash received at the shop.
                                </small>
                            </div>

                        </div>

                        <label class="payment-confirmation">

                            <input
                                type="checkbox"
                                id="payment-confirm-cash">

                            <span>
                                I confirm that the full remaining
                                cash balance has been received.
                            </span>

                        </label>

                        <button
                            type="button"
                            id="payment-submit"
                            class="payment-submit"
                            disabled>

                            Record Cash Payment

                        </button>

                    </div>

                    <section class="payment-history">

                        <h3>Transaction History</h3>

                        <div id="payment-history-list"></div>

                    </section>

                </div>

            </div>
        `;

        document.body.append(dialog);

        $('payment-close').addEventListener(
            'click',
            () => {

                if (!busy) dialog.close();
            }
        );

        dialog.addEventListener('cancel', event => {

            if (busy) event.preventDefault();
        });

        dialog.addEventListener('close', () => {

            activeOrderId = null;
            currentSummary = null;
            loadVersion++;
        });

        $('payment-confirm-cash').addEventListener(
            'change',
            updateButton
        );

        $('payment-submit').addEventListener(
            'click',
            submitCashPayment
        );
    }

    // =====================================
    // PAYMENT MESSAGE
    // =====================================

    function showMessage(message, error = false) {

        const element = $('payment-message');

        element.textContent = message;

        element.hidden = !message;

        element.classList.toggle('error', error);
    }

    // =====================================
    // PAYMENT ELIGIBILITY
    // =====================================

    function canRecordCash() {

        if (!currentSummary) return false;

        const pendingOnline =
    currentSummary.payments.some(payment =>
        ['gcash', 'online'].includes(payment.payment_method) &&
        payment.payment_status === 'pending'
    );

        return (
            Number(currentSummary.balance) > 0 &&
            currentSummary.laundry_status !== 'claimed' &&
          !pendingOnline
        );
    }

    function updateButton() {

        $('payment-submit').disabled =
            busy ||
            !canRecordCash() ||
            !$('payment-confirm-cash').checked;
    }

    // =====================================
    // TRANSACTION HISTORY
    // =====================================

    function renderHistory(payments) {

        const container = $('payment-history-list');

        container.replaceChildren();

        if (!payments.length) {

            const empty = document.createElement('p');

            empty.className = 'payment-history-empty';

            empty.textContent =
                'No payment transactions yet.';

            container.append(empty);

            return;
        }

        for (const payment of payments) {

            const item = document.createElement('article');

            item.className = 'payment-history-item';

            const heading = document.createElement('strong');

           const method =
    payment.payment_method === 'online'
        ? 'HitPay (Sandbox)'
        : payment.payment_method === 'gcash'
            ? 'GCash'
            : payment.payment_method === 'cash'
                ? 'Cash'
                : 'Unknown';

            heading.textContent =
                `${method} - ${money(payment.amount)}`;

            const status = document.createElement('span');

            status.textContent =
                statusLabel(payment.payment_status);

            if (payment.is_test_mode) {
                status.textContent += ' (Test mode)';
            }

            const reference = document.createElement('small');

            reference.textContent =
                `Reference: ${payment.reference_number || 'Not assigned'}`;

            const date = document.createElement('small');

            const timestamp =
                payment.paid_at || payment.created_at;

            date.textContent = timestamp
                ? new Date(timestamp).toLocaleString('en-PH', {
                    timeZone: 'Asia/Manila'
                })
                : 'Date unavailable';

            item.append(
                heading,
                status,
                reference,
                date
            );

            container.append(item);
        }
    }

    // =====================================
    // RENDER PAYMENT SUMMARY
    // =====================================

    function renderSummary(summary) {

        currentSummary = summary;

        document.getElementById(
            'operator-delivery-breakdown'
        )?.remove();

        const totalRow = $('payment-total').parentElement;

        const delivery =
            summary.delivery_method === 'delivery';

        totalRow.querySelector('span').textContent =
            delivery ? 'Total Amount' : 'Total Price';

        if (delivery) {

            const breakdown = document.createElement('div');

            breakdown.id = 'operator-delivery-breakdown';

            const subtotal =
                Number(summary.total_amount) -
                Number(summary.additional_fee || 0) -
                Number(summary.delivery_fee || 0);

            const fields = [
                ['Laundry Subtotal', subtotal],
                ['Additional Fee', summary.additional_fee || 0],
                ['Delivery Fee', summary.delivery_fee]
            ];

            for (const [label, value] of fields) {

                const row = document.createElement('div');

                row.className = 'payment-summary-row';

                const name = document.createElement('span');
                name.textContent = label;

                const amount = document.createElement('strong');
                amount.textContent = money(value);

                row.append(name, amount);

                breakdown.append(row);
            }

            totalRow.before(breakdown);
        }

        $('payment-claim-number').textContent =
            `Claim Number: ${summary.claim_number}`;

        $('payment-total').textContent =
            money(summary.total_amount);

        $('payment-paid').textContent =
            money(summary.paid_amount);

        $('payment-balance').textContent =
            money(summary.balance);

        const status = $('payment-status');

        status.textContent =
            statusLabel(summary.payment_status);

        status.classList.toggle(
            'paid',
            summary.payment_status === 'paid'
        );

        $('payment-confirm-cash').checked = false;

        $('payment-cash-section').hidden =
            !canRecordCash();

        renderHistory(summary.payments);

        $('payment-details-content').hidden = false;

        updateButton();
    }

    // =====================================
    // LOAD PAYMENT DETAILS
    // =====================================

    async function loadSummary(notice = '') {

        const orderId = activeOrderId;
        const version = ++loadVersion;

        currentSummary = null;

        $('payment-details-content').hidden = true;

        showMessage('Loading payment details...');

        try {

            const data = await request(
                `/api/payments/orders/${encodeURIComponent(orderId)}`
            );

            if (
                version !== loadVersion ||
                !dialog.open
            ) return;

            renderSummary(data.summary);

            const summary = data.summary;

            if (notice) {

                showMessage(notice);

            } else if (summary.payment_status === 'paid') {

                showMessage(
                    'This laundry order is fully paid.'
                );

            } else if (!canRecordCash()) {

                showMessage(
                    'Cash payment is unavailable for this order.'
                );

            } else {

                showMessage('');
            }

        } catch (error) {

            if (
                version !== loadVersion ||
                !dialog.open
            ) return;

            showMessage(
                notice
                    ? `${notice} Unable to refresh payment details.`
                    : error.message,
                true
            );
        }
    }

    // =====================================
    // OPEN PAYMENT MODAL
    // =====================================

    async function openPayment(orderId) {

        createDialog();

        if (dialog.open || busy) return;

        activeOrderId = orderId;

        $('payment-claim-number').textContent =
            `Order #${orderId}`;

        dialog.showModal();

        await loadSummary();
    }

    // =====================================
    // RECORD CASH PAYMENT
    // =====================================

    async function submitCashPayment() {

        if (
            busy ||
            !canRecordCash() ||
            !$('payment-confirm-cash').checked
        ) return;

        busy = true;

        $('payment-close').disabled = true;

        $('payment-confirm-cash').disabled = true;

        $('payment-submit').textContent =
            'Recording Payment...';

        updateButton();

        try {

            const data = await request(
                `/api/payments/orders/${encodeURIComponent(activeOrderId)}/cash`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({})
                }
            );

            await loadSummary(
                data.message ||
                'Cash payment recorded successfully.'
            );

        } catch (error) {

            await loadSummary(
                `${error.message} Payment status has been rechecked.`
            );

        } finally {

            busy = false;

            $('payment-close').disabled = false;

            $('payment-confirm-cash').disabled = false;

            $('payment-submit').textContent =
                'Record Cash Payment';

            updateButton();
        }
    }

    // =====================================
    // ADD PAYMENT ACTION TO EXISTING ORDERS
    // =====================================

    async function mount() {

        try {

            if (!rolePromise) {

                rolePromise = request('/api/auth/me')
                    .then(data => data.user.role)
                    .catch(error => {

                        rolePromise = null;

                        throw error;
                    });
            }

            const role = await rolePromise;

            if (!['owner', 'staff'].includes(role)) {
                return;
            }

            const claimLinks = document.querySelectorAll(
                '#orders-table-body a.claim-stub-action'
            );

            for (const link of claimLinks) {

                const orderId = new URL(link.href)
                    .searchParams.get('id');

                if (!orderId || !/^\d+$/.test(orderId)) {
                    continue;
                }

                if (
                    link.parentElement.querySelector(
                        '.payment-action'
                    )
                ) continue;

                const button =
                    document.createElement('button');

                button.type = 'button';

                button.className =
                    'order-action payment-action';

                button.title = 'View payment details';

                button.setAttribute(
                    'aria-label',
                    `View payment details for order ${orderId}`
                );

                button.innerHTML = `
    <svg viewBox="0 0 32 32"
         fill="none"
         stroke="currentColor"
         stroke-width="1.7"
         stroke-linecap="round"
         stroke-linejoin="round"
         aria-hidden="true">

        <path d="M5 11V8a3 3 0 0 1 3-3l16-2v7
                 M5 11h21a2 2 0 0 1 2 2v13H8
                 a3 3 0 0 1-3-3z"/>

        <path d="M28 15h-8a4 4 0 0 0 0 8h8"/>

        <circle cx="20" cy="19" r=".8"
                fill="currentColor"/>

    </svg>
`;

                button.addEventListener('click', () => {
                    openPayment(orderId);
                });

                link.after(button);
            }

        } catch (error) {

            console.error(
                'Unable to initialize payment actions:',
                error.message
            );
        }
    }

    window.LsfPayments = { mount };

})();