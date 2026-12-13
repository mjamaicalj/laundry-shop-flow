const SANDBOX_URL =
    'https://api.sandbox.hit-pay.com';

const CHECKOUT_HOSTS = new Set([
    'checkout.sandbox.hit-pay.com',
    'securecheckout.sandbox.hit-pay.com'
]);

// =========================================
// HITPAY ERROR HANDLER
// =========================================

function hitpayError(code, status = 502, upstreamStatus) {

    console.error(
        'HitPay sandbox:',
        code,
        upstreamStatus ?? ''
    );

    const error = new Error(
        'HitPay request could not be verified.'
    );

    error.status = status;
    error.code = code;

    return error;
}

// =========================================
// VALIDATE PAYMENT REQUEST ID
// =========================================

function validId(id) {

    return (
        typeof id === 'string' &&
        /^[a-zA-Z0-9-]{1,150}$/.test(id)
    );
}

// =========================================
// VALIDATE AND NORMALIZE PAYMENT AMOUNT
// =========================================

function normalizeAmount(value, source = 'input') {

    const raw = String(value ?? '').trim();

const text =
    source === 'HitPay' &&
    /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)
        ? raw.replaceAll(',', '')
        : raw;

    const match =
        /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(text);

    if (match) {

        const cents =
            Number(match[1]) * 100 +
            Number(
                (match[2] || '').padEnd(2, '0')
            );

        if (
            Number.isSafeInteger(cents) &&
            cents > 30 &&
            cents <= 99999999999
        ) {

            return (
                Math.floor(cents / 100) +
                '.' +
                String(cents % 100).padStart(2, '0')
            );
        }
    }

    console.error(
        'Invalid HitPay amount:',
        {
            source,
            type: typeof value,
            length: text.length,
            decimalPlaces:
                text.split('.')[1]?.length ?? 0
        }
    );

    throw hitpayError(
        'INVALID_AMOUNT',
        400
    );
}

// =========================================
// VALIDATE SANDBOX CHECKOUT URL
// =========================================

export function sandboxUrl(value) {

    let url;

    try {

        url = new URL(value);

    } catch {

        throw hitpayError(
            'INVALID_URL'
        );
    }

    if (
        url.protocol !== 'https:' ||
        !CHECKOUT_HOSTS.has(url.hostname) ||
        url.username ||
        url.password ||
        url.port
    ) {

        throw hitpayError(
            'UNTRUSTED_URL'
        );
    }

    return url.href;
}

// =========================================
// VERIFY PAYMENT DETAILS
// =========================================

export function checkMatch(remote, payment) {

    if (!remote || !payment) {

        throw hitpayError(
            'MISSING_PAYMENT_DETAILS'
        );
    }

    if (!validId(remote.id)) {

        throw hitpayError(
            'INVALID_REQUEST_ID'
        );
    }

    if (
        remote.reference_number !==
        payment.reference_number
    ) {

        throw hitpayError(
            'REFERENCE_MISMATCH'
        );
    }

    if (
        String(remote.currency).toUpperCase()
        !== 'PHP'
    ) {

        throw hitpayError(
            'CURRENCY_MISMATCH'
        );
    }

    const remoteAmount = normalizeAmount(
        remote.amount,
        'HitPay'
    );

    const localAmount = normalizeAmount(
        payment.amount,
        'Local payment'
    );

    if (remoteAmount !== localAmount) {

        throw hitpayError(
            'AMOUNT_MISMATCH'
        );
    }

    if (
        ![false, 'false', 0, '0'].includes(
            remote.allow_repeated_payments
        )
    ) {

        throw hitpayError(
            'REPEATED_PAYMENT_SETTING_INVALID'
        );
    }
}

// =========================================
// CREATE HITPAY SERVICE
// =========================================

export function createHitPayService({
    fetchImpl = globalThis.fetch,
    env = process.env
} = {}) {

    // =====================================
    // SEND HITPAY API REQUEST
    // =====================================

    async function request(path, body) {

        if (
            env.HITPAY_MODE !== 'sandbox' ||
            env.HITPAY_BASE_URL !== SANDBOX_URL ||
            !env.HITPAY_API_KEY ||
            !env.HITPAY_SALT
        ) {

            throw hitpayError(
                'CONFIG',
                503
            );
        }

        const headers = {

            'X-BUSINESS-API-KEY':
                env.HITPAY_API_KEY,

            'X-Requested-With':
                'XMLHttpRequest',

            Accept: 'application/json'
        };

        if (body) {

            headers['Content-Type'] =
                'application/x-www-form-urlencoded';
        }

        let response;

        try {

            response = await fetchImpl(
                `${SANDBOX_URL}${path}`,
                {
                    method: body ? 'POST' : 'GET',

                    headers,

                    ...(body !== undefined
                        ? { body }
                        : {}),

                    signal:
                        AbortSignal.timeout(15000),

                    redirect: 'error'
                }
            );

        } catch (error) {

            throw hitpayError(
                error.name === 'TimeoutError'
                    ? 'TIMEOUT'
                    : 'NETWORK',
                503
            );
        }

        if (!response.ok) {

            throw hitpayError(
                body
                    ? 'CREATE_HTTP'
                    : 'LOOKUP_HTTP',

                response.status === 429
                    ? 503
                    : 502,

                response.status
            );
        }

        try {

            return await response.json();

        } catch {

            throw hitpayError(
                'INVALID_JSON'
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

        if (
            !validId(referenceNumber) ||
            referenceNumber !==
                referenceNumber.toUpperCase()
        ) {

            throw hitpayError(
                'INVALID_REFERENCE',
                400
            );
        }

        const payableAmount = normalizeAmount(
            amount,
            'Checkout amount'
        );

        const body = new URLSearchParams();

        body.set(
            'amount',
            payableAmount
        );

        body.set(
            'currency',
            'PHP'
        );

        body.append(
            'payment_methods[]',
            'gcash'
        );

        body.set(
            'generate_qr',
            'false'
        );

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
            env.HITPAY_RETURN_URL ||
            'http://localhost:3000/customer-dashboard.html'
        );

        body.set(
            'allow_repeated_payments',
            'false'
        );

        body.set(
            'send_email',
            'false'
        );

        body.set(
            'send_sms',
            'false'
        );

        body.set(
            'expires_after',
            '30 mins'
        );

        const result = await request(
            '/v1/payment-requests',
            body
        );

        // Verify the returned payment details.

        checkMatch(result, {
            amount: payableAmount,
            reference_number: referenceNumber
        });

        if (result.status !== 'pending') {

            throw hitpayError(
                'NOT_PENDING'
            );
        }

        const checkoutUrl = sandboxUrl(
            result.url
        );

        console.log(
            'HitPay sandbox checkout created successfully.'
        );

        return {

            provider: 'HitPay',

            provider_request_id:
                result.id,

            checkout_url:
                checkoutUrl,

            reference_number:
                referenceNumber,

            amount:
                payableAmount,

            currency:
                'PHP',

            payment_status:
                'pending',

            is_test_mode:
                true
        };
    }

    // =====================================
    // RETRIEVE PROVIDER PAYMENT STATUS
    // =====================================

    async function getPaymentRequest(requestId) {

        if (!validId(requestId)) {

            throw hitpayError(
                'INVALID_ID',
                400
            );
        }

        const result = await request(
            `/v1/payment-requests/${encodeURIComponent(requestId)}`
        );

        if (
            !result ||
            result.id !== requestId ||
            String(result.currency).toUpperCase()
                !== 'PHP'
        ) {

            throw hitpayError(
                'INVALID_LOOKUP'
            );
        }

        return result;
    }

    // =====================================
    // RECOVER MISSING PAYMENT REQUEST
    // =====================================

    async function findByReference(reference) {

        if (!validId(reference)) {

            throw hitpayError(
                'INVALID_REFERENCE',
                409
            );
        }

        const page = await request(
            '/v1/payment-requests?per_page=10&search=' +
            encodeURIComponent(reference)
        );

        const rows = Array.isArray(page)
            ? page
            : page?.data;

        const meta = page?.meta ?? page;

        // Prevent ambiguous payment recovery.

        if (
            !Array.isArray(rows) ||

            rows.length !== 1 ||

            rows[0]?.reference_number !==
                reference ||

            Number(meta?.total ?? 1) !== 1 ||

            Number(meta?.last_page ?? 1) !== 1 ||

            page.next_page_url ||

            page.links?.next ||

            meta.next_page_url
        ) {

            throw hitpayError(
                'NO_UNIQUE_MATCH',
                409
            );
        }

        const result =
            await getPaymentRequest(
                rows[0].id
            );

        if (
            result.reference_number !==
            reference
        ) {

            throw hitpayError(
                'REFERENCE_MISMATCH',
                409
            );
        }

        console.log(
            'HitPay payment request found by reference.'
        );

        return result;
    }

    // =====================================
    // EXPOSE SERVICE FUNCTIONS
    // =====================================

    return {
        createCheckout,
        getPaymentRequest,
        findByReference
    };
}

// =========================================
// REUSABLE HITPAY SERVICE INSTANCE
// =========================================

export const hitpayService =
    createHitPayService();