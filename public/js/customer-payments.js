(() => {

    'use strict';

    const $ = id => document.getElementById(id);

    const currency = new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    });

    let activeRequest = null;
    let loadVersion = 0;

    // =====================================
    // PAYMENT FORMATTING
    // =====================================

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

    function formatDate(value) {

        if (!value) return 'Not available';

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return 'Not available';
        }

        return date.toLocaleString('en-PH', {
            timeZone: 'Asia/Manila',
            dateStyle: 'medium',
            timeStyle: 'short'
        });
    }

    // =====================================
    // PAYMENT HISTORY
    // =====================================

    function renderHistory(payments) {

        const container = $('customer-payment-history');

        container.replaceChildren();

        if (payments.length === 0) {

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

            date.textContent =
                formatDate(
                    payment.paid_at || payment.created_at
                );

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

        document.getElementById(
            'customer-delivery-breakdown'
        )?.remove();

        const totalRow =
            $('customer-payment-total').parentElement;

        const delivery =
            summary.delivery_method === 'delivery';

        totalRow.querySelector('span').textContent =
            delivery
                ? 'Total Amount'
                : 'Total Laundry Price';

        // =================================
        // DELIVERY PAYMENT BREAKDOWN
        // =================================

        if (delivery) {

            const breakdown = document.createElement('div');

            breakdown.id = 'customer-delivery-breakdown';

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

        // =================================
        // PAYMENT INFORMATION
        // =================================

        $('customer-payment-claim').textContent =
            `Claim Number: ${summary.claim_number}`;

        $('customer-payment-balance').textContent =
            money(summary.balance);

        $('customer-payment-total').textContent =
            money(summary.total_amount);

        $('customer-payment-paid').textContent =
            money(summary.paid_amount);

        const status = $('customer-payment-status');

        status.textContent =
            statusLabel(summary.payment_status);

        status.classList.toggle(
            'paid',
            summary.payment_status === 'paid'
        );

        // =================================
        // HIDE CASH CARD WHEN FULLY PAID
        // =================================

        const instructions =
            $('customer-payment-instructions');

        const cashCard =
            instructions.closest('.payment-method-card');

        const fullyPaid =
            summary.payment_status === 'paid' ||
            Number(summary.balance) <= 0;

        if (cashCard) {

            cashCard.hidden = fullyPaid;

            if (fullyPaid) {

                cashCard.style.setProperty(
                    'display',
                    'none',
                    'important'
                );

            } else {

                cashCard.style.removeProperty('display');
            }
        }

        instructions.textContent = fullyPaid
            ? ''
            : 'Please settle your remaining balance at the laundry shop.';

        // =================================
        // TRANSACTION HISTORY
        // =================================

        renderHistory(summary.payments);

        $('customer-payment-content').hidden = false;

        $('customer-payment-message').hidden = true;
    }

    // =====================================
    // LOAD AUTHORIZED PAYMENT INFORMATION
    // =====================================

    async function load(orderId) {

        const panel = $('customer-payment-panel');

        if (!panel) return;

        activeRequest?.abort();

        const version = ++loadVersion;

        panel.hidden = !orderId;

        $('customer-payment-content').hidden = true;

        $('customer-payment-history').replaceChildren();

        $('customer-payment-claim').textContent = '';

        if (!orderId) return;

        const controller = new AbortController();

        activeRequest = controller;

        const message = $('customer-payment-message');

        message.hidden = false;

        message.classList.remove('error');

        message.textContent =
            'Loading your payment information...';

        try {

            const response = await fetch(
                `/api/payments/orders/${encodeURIComponent(orderId)}`,
                {
                    credentials: 'same-origin',

                    cache: 'no-store',

                    signal: AbortSignal.any([
                        controller.signal,
                        AbortSignal.timeout(30000)
                    ])
                }
            );

            // =================================
            // HANDLE EXPIRED SESSION
            // =================================

            if (response.status === 401) {

                sessionStorage.removeItem(
                    'lsf_workspace_role'
                );

                window.location.replace('/');

                return;
            }

            const data = await response.json();

            if (!response.ok || data.success === false) {

                throw new Error(
                    data.message ||
                    'Unable to retrieve payment details.'
                );
            }

            if (
                !data.summary ||
                !Array.isArray(data.summary.payments)
            ) {

                throw new Error(
                    'Invalid payment response.'
                );
            }

            if (version !== loadVersion) return;

            renderSummary(data.summary);

            // =================================
            // AUTOMATIC PAYMENT STATUS REFRESH
            // =================================

            for (let attempt = 0; attempt < 15; attempt++) {

                const pendingOnline =
                    data.summary.payments.some(
                        payment =>
                            ['online', 'gcash'].includes(
                                payment.payment_method
                            ) &&
                            payment.payment_status === 'pending'
                    );

                if (
                    !pendingOnline ||
                    Number(data.summary.balance) <= 0
                ) {
                    break;
                }

                await new Promise(
                    resolve => setTimeout(resolve, 3000)
                );

                if (
                    version !== loadVersion ||
                    controller.signal.aborted
                ) {
                    return;
                }

                const updatedResponse = await fetch(
                    `/api/payments/orders/${encodeURIComponent(orderId)}`,
                    {
                        credentials: 'same-origin',

                        cache: 'no-store',

                        signal: AbortSignal.any([
                            controller.signal,
                            AbortSignal.timeout(30000)
                        ])
                    }
                );

                if (!updatedResponse.ok) break;

                const updated = await updatedResponse.json();

                if (
                    version !== loadVersion ||
                    controller.signal.aborted
                ) {
                    return;
                }

                if (
                    !updated.success ||
                    !Array.isArray(updated.summary?.payments)
                ) {
                    break;
                }

                data.summary = updated.summary;

                renderSummary(data.summary);

                // Refresh HitPay checkout after payment.

                if (Number(data.summary.balance) <= 0) {

                    window.LsfHitPayCheckout?.load(orderId);

                    break;
                }
            }

        } catch (error) {

            if (
                version !== loadVersion ||
                controller.signal.aborted
            ) {
                return;
            }

            message.hidden = false;

            message.classList.add('error');

            message.textContent =
                error.message ||
                'Unable to load payment information.';

        } finally {

            if (activeRequest === controller) {

                activeRequest = null;
            }
        }
    }

    // =====================================
    // PUBLIC CUSTOMER PAYMENT FUNCTIONS
    // =====================================

    window.LsfCustomerPayments = { load };

})();