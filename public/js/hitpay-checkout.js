(() => {
    let requestVersion = 0;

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

    async function request(path, options = {}) {
        const response = await fetch(path, {
            credentials: 'same-origin',
            cache: 'no-store',
            signal: AbortSignal.timeout(25000),
            ...options
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
            throw new Error(
                result.message ||
                'Payment service is temporarily unavailable.'
            );
        }

        return result;
    }

    async function load(orderId) {
        const version = ++requestVersion;
        const container = getContainer();

        if (!container) return;

        container.replaceChildren();
        container.hidden = true;

        if (
            !Number.isInteger(Number(orderId)) ||
            Number(orderId) <= 0
        ) {
            return;
        }

        try {
            const result = await request(
                `/api/payments/orders/${orderId}`
            );

            if (version !== requestVersion) return;

            const summary = result.summary;

            if (
                Number(summary.balance) <= 0 ||
                summary.laundry_status === 'claimed'
            ) {
                return;
            }

            const button = document.createElement('button');

            button.type = 'button';
            button.className = 'hitpay-checkout-button';

            const pendingOnline =
                (summary.payments || []).some(payment =>
                    ['online', 'gcash'].includes(
                        payment.payment_method
                    ) &&
                    payment.payment_status === 'pending'
                );

            const buttonText = pendingOnline
                ? 'Resume Online Payment'
                : 'Pay Online (Test Mode)';

            button.textContent = buttonText;

            const note = document.createElement('p');

            note.className = 'hitpay-checkout-note';
            note.textContent =
                'HitPay Sandbox - No real money will be charged.';

            const message = document.createElement('p');

            message.className = 'hitpay-checkout-message';
            message.setAttribute('role', 'status');

            button.addEventListener('click', async () => {
                if (version !== requestVersion) return;

                button.disabled = true;
                button.textContent = 'Preparing checkout...';
                message.textContent = '';

                try {
                    const payment = await request(
                        `/api/payments/orders/${orderId}/checkout`,
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({})
                        }
                    );

                    if (version !== requestVersion) return;

                    const checkout = payment.checkout;

                    if (checkout.is_test_mode !== true) {
                        throw new Error(
                            'Only sandbox payments are allowed.'
                        );
                    }

                    const url = new URL(checkout.checkout_url);

                    if (
                        url.protocol !== 'https:' ||
                        url.hostname !== 'checkout.sandbox.hit-pay.com' ||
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
                    if (version !== requestVersion) return;

                    message.textContent =
                        error.message ||
                        'Unable to open sandbox checkout.';

                    button.disabled = false;
                    button.textContent = buttonText;
                }
            });

            container.append(button, note, message);
            container.hidden = false;

        } catch (error) {
            if (version !== requestVersion) return;

            container.hidden = true;
            console.error('[HitPay Checkout]', error.message);
        }
    }

    window.LsfHitPayCheckout = { load };

})();
