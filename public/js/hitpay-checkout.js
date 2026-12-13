(() => {

    let requestVersion = 0;
    let currentOrderId = null;
    let observer = null;
    let refreshTimer = null;
    let observedPanel = null;

    // =========================================
    // GET CHECKOUT CONTAINER
    // =========================================

    function getContainer() {

        const panel = document.getElementById(
            'customer-payment-panel'
        );

        if (!panel) return null;

        let container = document.getElementById(
            'hitpay-checkout-panel'
        );

        if (!container) {

            container = document.createElement('div');

            container.id = 'hitpay-checkout-panel';

            panel.appendChild(container);
        }

        return container;
    }

    // =========================================
    // HIDE CHECKOUT BUTTON AND SANDBOX NOTE
    // =========================================

    function hideCheckout(container) {

        if (!container) return;

        container.replaceChildren();

        container.hidden = true;

        container.style.display = 'none';
    }

    // =========================================
    // NORMALIZE PAYMENT AMOUNT
    // =========================================

    function parseAmount(value) {

        if (value === null || value === undefined) {
            return NaN;
        }

        const text = String(value)
            .trim()
            .replace(/^₱\s*/, '');

        if (
            !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
                .test(text)
        ) {
            return NaN;
        }

        return Number(text.replaceAll(',', ''));
    }

    // =========================================
    // CHECK IF PAYMENT IS STILL ALLOWED
    // =========================================

    function canPay(summary) {

        if (!summary) return false;

        const balance = parseAmount(
            summary.balance
        );

        const paymentStatus = String(
            summary.payment_status ?? ''
        )
            .trim()
            .toLowerCase()
            .replace(/[\s-]+/g, '_');

        const laundryStatus = String(
            summary.laundry_status ?? ''
        )
            .trim()
            .toLowerCase();

        // Hide checkout when fully paid.

        if (
            paymentStatus === 'paid' ||
            paymentStatus === 'fully_paid'
        ) {
            return false;
        }

        // Hide checkout when no remaining balance.

        if (
            !Number.isFinite(balance) ||
            balance <= 0
        ) {
            return false;
        }

        // Hide checkout for claimed orders.

        if (laundryStatus === 'claimed') {
            return false;
        }

        return true;
    }

    // =========================================
    // API REQUEST
    // =========================================

    async function request(path, options = {}) {

        const response = await fetch(path, {

            credentials: 'same-origin',

            cache: 'no-store',

            signal: AbortSignal.timeout(25000),

            ...options
        });

        const result = await response.json();

        if (
            !response.ok ||
            result.success !== true
        ) {

            throw new Error(
                result.message ||
                'Payment service is temporarily unavailable.'
            );
        }

        return result;
    }

    // =========================================
    // MONITOR PAYMENT PANEL UPDATES
    // =========================================

    function observePaymentPanel() {

        const panel = document.getElementById(
            'customer-payment-panel'
        );

        if (!panel || observedPanel === panel) {
            return;
        }

        if (observer) {
            observer.disconnect();
        }

        observedPanel = panel;

        observer = new MutationObserver(
            mutations => {

                const checkout = document.getElementById(
                    'hitpay-checkout-panel'
                );

                const externalUpdate = mutations.some(
                    mutation => {

                        if (
                            checkout &&
                            checkout.contains(mutation.target)
                        ) {
                            return false;
                        }

                        const changedNodes = [
                            ...mutation.addedNodes,
                            ...mutation.removedNodes
                        ];

                        if (
                            changedNodes.length > 0 &&
                            changedNodes.every(
                                node =>
                                    node.id ===
                                    'hitpay-checkout-panel'
                            )
                        ) {
                            return false;
                        }

                        return true;
                    }
                );

                if (!externalUpdate || !currentOrderId) {
                    return;
                }

                clearTimeout(refreshTimer);

                refreshTimer = setTimeout(() => {

                    if (currentOrderId) {
                        load(currentOrderId);
                    }

                }, 300);
            }
        );

        observer.observe(panel, {

            childList: true,

            subtree: true,

            characterData: true
        });
    }

    // =========================================
    // LOAD CUSTOMER ONLINE PAYMENT
    // =========================================

    async function load(orderId) {

        const version = ++requestVersion;

        currentOrderId = null;

        clearTimeout(refreshTimer);

        const container = getContainer();

        if (!container) return;

        hideCheckout(container);

        const id = Number(orderId);

        if (
            !Number.isInteger(id) ||
            id <= 0
        ) {
            return;
        }

        currentOrderId = id;

        observePaymentPanel();

        try {

            const result = await request(
                `/api/payments/orders/${id}`
            );

            if (version !== requestVersion) {
                return;
            }

            const summary = result.summary;

            // Hide cash payment card when fully paid.

const cashCard = document.getElementById(
    'customer-cash-payment-card'
);

if (cashCard) {

    const balance = parseAmount(summary.balance);

    const paymentStatus = String(
        summary.payment_status ?? ''
    )
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');

    const fullyPaid =
        paymentStatus === 'paid' ||
        paymentStatus === 'fully_paid' ||
        (Number.isFinite(balance) && balance <= 0);

    if (fullyPaid) {

        cashCard.hidden = true;

        cashCard.style.display = 'none';

    } else {

        cashCard.hidden = false;

        cashCard.style.removeProperty('display');
    }
}

            // =================================
            // FULLY PAID = NO PAYMENT BUTTON
            // =================================

            if (!canPay(summary)) {

                hideCheckout(container);

                return;
            }

            // =================================
            // CREATE PAYMENT BUTTON
            // =================================

            const button =
                document.createElement('button');

            button.type = 'button';

            button.className =
                'hitpay-checkout-button';

            const payments = Array.isArray(
                summary.payments
            )
                ? summary.payments
                : [];

            const pendingOnline = payments.some(
                payment =>

                    ['online', 'gcash'].includes(
                        String(
                            payment.payment_method
                        ).toLowerCase()
                    ) &&

                    String(
                        payment.payment_status
                    ).toLowerCase() === 'pending'
            );

            const buttonText = pendingOnline
                ? 'Resume Online Payment'
                : 'Pay Online (Test Mode)';

            button.textContent = buttonText;

            // =================================
            // SANDBOX NOTE
            // =================================

            const note =
                document.createElement('p');

            note.className =
                'hitpay-checkout-note';

            note.textContent =
                'HitPay Sandbox - No real money will be charged.';

            // =================================
            // PAYMENT MESSAGE
            // =================================

            const message =
                document.createElement('p');

            message.className =
                'hitpay-checkout-message';

            message.setAttribute(
                'role',
                'status'
            );

            // =================================
            // CHECKOUT BUTTON ACTION
            // =================================

            button.addEventListener(
                'click',
                async () => {

                    if (
                        version !== requestVersion ||
                        button.disabled
                    ) {
                        return;
                    }

                    button.disabled = true;

                    button.textContent =
                        'Preparing checkout...';

                    message.textContent = '';

                    try {

                        // Verify latest balance before
                        // creating another checkout.

                        const latest = await request(
                            `/api/payments/orders/${id}`
                        );

                        if (version !== requestVersion) {
                            return;
                        }

                        if (!canPay(latest.summary)) {

                            hideCheckout(container);

                            return;
                        }

                        const payment = await request(
                            `/api/payments/orders/${id}/checkout`,
                            {
                                method: 'POST',

                                headers: {
                                    'Content-Type':
                                        'application/json'
                                },

                                body: JSON.stringify({})
                            }
                        );

                        if (version !== requestVersion) {
                            return;
                        }

                        const checkout = payment.checkout;

                        if (
                            !checkout ||
                            checkout.is_test_mode !== true
                        ) {

                            throw new Error(
                                'Only sandbox payments are allowed.'
                            );
                        }

                        const url = new URL(
                            checkout.checkout_url
                        );

                        const allowedHosts = new Set([
                            'checkout.sandbox.hit-pay.com',
                            'securecheckout.sandbox.hit-pay.com'
                        ]);

                        if (
                            url.protocol !== 'https:' ||
                            !allowedHosts.has(url.hostname) ||
                            url.username ||
                            url.password ||
                            url.port
                        ) {

                            throw new Error(
                                'Invalid sandbox checkout link.'
                            );
                        }

                        window.location.assign(url.href);

                    } catch (error) {

                        if (version !== requestVersion) {
                            return;
                        }

                        // Recheck payment status if the
                        // checkout request was rejected.

                        try {

                            const updated = await request(
                                `/api/payments/orders/${id}`
                            );

                            if (version !== requestVersion) {
                                return;
                            }

                            if (!canPay(updated.summary)) {

                                hideCheckout(container);

                                return;
                            }

                        } catch {

                            // Preserve the original error.
                        }

                        if (version !== requestVersion) {
                            return;
                        }

                        message.textContent =
                            error.message ||
                            'Unable to open sandbox checkout.';

                        button.disabled = false;

                        button.textContent = buttonText;
                    }
                }
            );

            // =================================
            // SHOW AVAILABLE PAYMENT OPTIONS
            // =================================

            container.append(
                button,
                note,
                message
            );

            container.hidden = false;

            container.style.removeProperty('display');

        } catch (error) {

            if (version !== requestVersion) {
                return;
            }

            hideCheckout(container);

            console.error(
                '[HitPay Checkout]',
                error.message
            );
        }
    }

    // =========================================
    // REFRESH AFTER RETURNING FROM HITPAY
    // =========================================

    window.addEventListener('pageshow', event => {

        if (event.persisted && currentOrderId) {

            load(currentOrderId);
        }
    });

    document.addEventListener(
        'visibilitychange',
        () => {

            if (
                document.visibilityState === 'visible' &&
                currentOrderId
            ) {

                load(currentOrderId);
            }
        }
    );

    // =========================================
    // PUBLIC CHECKOUT FUNCTIONS
    // =========================================

    window.LsfHitPayCheckout = {

        load,

        refresh() {

            if (currentOrderId) {
                return load(currentOrderId);
            }
        },

        hide() {

            requestVersion++;

            currentOrderId = null;

            clearTimeout(refreshTimer);

            hideCheckout(
                document.getElementById(
                    'hitpay-checkout-panel'
                )
            );
        }
    };

})();