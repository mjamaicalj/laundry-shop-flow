
const SANDBOX_URL =
    'https://api.sandbox.hit-pay.com';

const CHECKOUT_HOST =
    'checkout.sandbox.hit-pay.com';

// =========================================
// HITPAY ERROR HANDLER
// =========================================

function hitpayError(message, status = 502) {

    const error = new Error(message);

    error.status = status;

    return error;
}

// =========================================
// VALIDATE PAYMENT AMOUNT
// =========================================

function normalizeAmount(value) {

    const text = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {

        throw hitpayError(
            'Invalid payment amount.',
            400
        );
    }

    const amount = Number(text);

    if (
        !Number.isFinite(amount) ||
        amount <= 0.30 ||
        amount > 999999999.99
    ) {

        throw hitpayError(
            'Payment amount is outside the allowed range.',
            400
        );
    }

    return amount.toFixed(2);
}

// =========================================
// VALIDATE SANDBOX CHECKOUT URL
// =========================================

function validateCheckoutUrl(value) {

    let url;

    try {

        url = new URL(value);
        console.log('Checkout protocol:', url.protocol);
console.log('Checkout hostname:', url.hostname);
console.log('Checkout port:', url.port || 'default');

    } catch {

        throw hitpayError(
            'Invalid checkout URL received.'
        );
    }

    if (
        url.protocol !== 'https:' ||
        url.hostname !== CHECKOUT_HOST ||
        url.username ||
        url.password ||
        url.port
    ) {

        throw hitpayError(
            'Only HitPay sandbox checkout is allowed.'
        );
    }

    return url.href;
}

// =========================================
// CREATE HITPAY SERVICE
// =========================================

export function createHitPayService({
    fetchImpl = globalThis.fetch,
    env = process.env
} = {}) {

    function getConfiguration() {

        if (
            env.HITPAY_MODE !== 'sandbox' ||
            env.HITPAY_BASE_URL !== SANDBOX_URL
        ) {

            throw hitpayError(
                'Only HitPay sandbox mode is allowed.',
                503
            );
        }

        if (!env.HITPAY_API_KEY || !env.HITPAY_SALT) {

            throw hitpayError(
                'HitPay configuration is incomplete.',
                503
            );
        }

        return {
            apiKey: env.HITPAY_API_KEY,
            returnUrl:
                env.HITPAY_RETURN_URL ||
                'http://localhost:3000/customer-dashboard.html'
        };
    }

    // =====================================
    // SEND API REQUEST
    // =====================================

    async function request(
        path,
        method = 'GET',
        body
    ) {

        const config = getConfiguration();

        const headers = {
            'X-BUSINESS-API-KEY': config.apiKey,
            'X-Requested-With': 'XMLHttpRequest',
            Accept: 'application/json'
        };

        if (body !== undefined) {

            headers['Content-Type'] =
                'application/x-www-form-urlencoded';
        }

        try {

            const response = await fetchImpl(
                `${SANDBOX_URL}${path}`,
                {
                    method,
                    headers,

                    ...(body !== undefined
                        ? { body }
                        : {}),

                    signal: AbortSignal.timeout(15000),

                    redirect: 'error'
                }
            );

            if (response.status === 429) {

                throw hitpayError(
                    'Payment service is busy. Please try again later.',
                    503
                );
            }

            if (!response.ok) {

    console.error(
        'HitPay API HTTP status:',
        response.status
    );

    if (response.status === 422) {

        const details = await response.text();

        console.error(
            'HitPay validation details:',
            details.slice(0, 2000)
        );
    }

    throw hitpayError(
        'HitPay could not process the payment request.'
    );
}

            return await response.json();

        } catch (error) {

            if (error.status) {
                throw error;
            }

            throw hitpayError(
                'HitPay is temporarily unavailable. Payment status must be verified before retrying.',
                503
            );
        }
    }

    // =====================================
    // CREATE HOSTED CHECKOUT
    // =====================================

    async function createCheckout({
        amount,
        referenceNumber
    }) {

        const config = getConfiguration();

        const payableAmount =
            normalizeAmount(amount);

        if (
            typeof referenceNumber !== 'string' ||
            !/^[A-Z0-9-]{1,150}$/.test(referenceNumber)
        ) {

            throw hitpayError(
                'Invalid payment reference.',
                400
            );
        }

        const body = new URLSearchParams();

        body.set('amount', payableAmount);
body.set('currency', 'PHP');
body.append('payment_methods[]', 'gcash');
body.set('generate_qr', 'false');


        body.set(
            'purpose',
            'LaundryShopFlow Sandbox Payment'
        );

        body.set(
            'reference_number',
            referenceNumber
        );

        body.set(
            'redirect_url',
            config.returnUrl
        );


        body.set(
            'allow_repeated_payments',
            'false'
        );

        body.set('send_email', 'false');

        body.set('send_sms', 'false');

        body.set('expires_after', '30 mins');

        const result = await request(
            '/v1/payment-requests',
            'POST',
            body
        );

        if (
            !result ||
            typeof result.id !== 'string' ||
            !/^[a-zA-Z0-9-]{1,150}$/.test(result.id) ||
            result.status !== 'pending' ||
            String(result.currency).toUpperCase() !== 'PHP' ||
            result.reference_number !== referenceNumber ||
            result.allow_repeated_payments === true ||
            result.allow_repeated_payments === 'true' ||
            Number(result.amount) !== Number(payableAmount)
        ) {

            throw hitpayError(
                'Invalid payment request response from HitPay.'
            );
        }

        return {
            provider: 'HitPay',

            provider_request_id: result.id,

            checkout_url: validateCheckoutUrl(
                result.url
            ),

            reference_number: referenceNumber,

            amount: payableAmount,

            currency: 'PHP',

            payment_status: 'pending',

            is_test_mode: true
        };
    }

    // =====================================
    // RETRIEVE PROVIDER PAYMENT STATUS
    // =====================================

    async function getPaymentRequest(requestId) {

        if (
            typeof requestId !== 'string' ||
            !/^[a-zA-Z0-9-]{1,150}$/.test(requestId)
        ) {

            throw hitpayError(
                'Invalid HitPay payment request ID.',
                400
            );
        }

        const result = await request(
            `/v1/payment-requests/${encodeURIComponent(requestId)}`
        );

        if (
            !result ||
            result.id !== requestId ||
            String(result.currency).toUpperCase() !== 'PHP'
        ) {

            throw hitpayError(
                'Invalid payment verification response.'
            );
        }

        return result;
    }

    return {
        createCheckout,
        getPaymentRequest
    };
}

// =========================================
// REUSABLE HITPAY SERVICE INSTANCE
// =========================================

export const hitpayService =
    createHitPayService();
