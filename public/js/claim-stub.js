// =========================================
// LAUNDRYSHOPFLOW CLAIM STUB
// =========================================

const $ = id => document.getElementById(id);

const params = new URLSearchParams(
    window.location.search
);

const orderId = params.get('id');

let currentOrder = null;
let qrObjectUrl = null;
let loadingQr = false;

// =========================================
// HELPERS
// =========================================

function setText(id, value) {

    $(id).textContent = value ?? '—';

}

function currency(value) {

    return new Intl.NumberFormat('en-PH', {

        style: 'currency',

        currency: 'PHP'

    }).format(Number(value));

}

function formatDate(value) {

    if (!value) return 'Not scheduled';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return 'Unavailable';

    }

    return new Intl.DateTimeFormat('en-PH', {

        month: 'short',

        day: 'numeric',

        year: 'numeric',

        hour: 'numeric',

        minute: '2-digit',

        timeZone: 'Asia/Manila'

    }).format(date);

}

function formatStatus(status) {

    if (!status) return 'Unknown';

    return status.charAt(0).toUpperCase() +
        status.slice(1);

}

function showMessage(text, type = '') {

    const element = $('page-message');

    element.textContent = text;

    element.className = type;

}

// =========================================
// FETCH ORDER DETAILS
// =========================================

async function getOrder() {

    const response = await fetch(

        `/api/orders/${encodeURIComponent(orderId)}`,

        {

            credentials: 'same-origin',

            cache: 'no-store',

            signal: AbortSignal.timeout(30000)

        }

    );

    if (response.status === 401) {

        window.location.replace('/');

        throw new Error('Your session has expired.');

    }

    const result = await response.json();

    if (!response.ok || !result.success) {

        throw new Error(

            result.message ||
            'Unable to retrieve laundry order.'

        );

    }

    return result.order;

}

// =========================================
// DISPLAY ACTUAL ORDER INFORMATION
// =========================================

function renderOrder(order) {

    setText('claim-number', order.claim_number);

    setText('customer-name', order.customer_name);

    setText('service-name', order.service_name);

    setText(

        'weight',

        `${Number(order.weight).toFixed(2)} kg`

    );

    setText(

        'rate',

        currency(order.rate_per_kg)

    );

    setText(

        'additional-fee',

        currency(order.additional_fee)

    );

    setText(

        'received-date',

        formatDate(order.created_at)

    );

    setText(

        'pickup-date',

        formatDate(order.expected_pickup_at)

    );

    setText(

        'order-status',

        formatStatus(order.status)

    );

    setText(

        'total-amount',

        currency(order.total_price)

    );

    const delivery = order.delivery_method === 'delivery';

    document.querySelectorAll(
        '.stub-delivery-detail'
    ).forEach(item => item.remove());

    $('pickup-date').parentElement.hidden = delivery;

    document.querySelector('.claim-identity > p')
        .textContent = delivery
            ? 'Keep this claim number for delivery verification.'
            : 'Present this claim number upon pickup.';

    if (delivery) {

        const details = document.querySelector('.detail-list');

        const fields = [
            ['Receiving Method', 'Home Delivery'],
            ['Laundry Subtotal', currency(
                Number(order.total_price) -
                Number(order.additional_fee || 0) -
                Number(order.delivery_fee || 0)
            )],
            ['Delivery Fee', currency(order.delivery_fee)]
        ];

        for (const [label, value] of fields) {

            const row = document.createElement('div');

            row.className = 'stub-delivery-detail';

            if (label === 'Delivery Fee') {
                row.id = 'stub-delivery-fee';
            }

            const dt = document.createElement('dt');
            dt.textContent = label;

            const dd = document.createElement('dd');
            dd.textContent = value;

            row.append(dt, dd);
            details.append(row);
        }
    }

    $('claim-stub').hidden = false;

}

// =========================================
// GENERATE QR IMAGE
// =========================================

async function loadQrCode() {

    if (loadingQr || !currentOrder) return;

    loadingQr = true;

    const image = $('claim-qr');

    $('retry-qr').hidden = true;

    $('print-button').disabled = true;

    image.hidden = true;

    $('qr-message').hidden = false;

    setText(

        'qr-message',

        'Generating QR code...'

    );

    try {

        const response = await fetch(

            `/api/orders/${encodeURIComponent(orderId)}/claim-qr`,

            {

                credentials: 'same-origin',

                cache: 'no-store',

                signal: AbortSignal.timeout(15000)

            }

        );

        if (response.status === 401) {

            window.location.replace('/');

            throw new Error('Your session has expired.');

        }

        if (!response.ok) {

            throw new Error(

                'QR code is temporarily unavailable.'

            );

        }

        const blob = await response.blob();

        if (blob.type !== 'image/png') {

            throw new Error('Invalid QR image.');

        }

        if (qrObjectUrl) {

            URL.revokeObjectURL(qrObjectUrl);

        }

        qrObjectUrl = URL.createObjectURL(blob);

        image.src = qrObjectUrl;

        await image.decode();

        image.hidden = false;

        $('qr-message').hidden = true;

        $('print-button').disabled = false;

    } catch (error) {

        setText(

            'qr-message',

            error.message

        );

        $('retry-qr').hidden = false;

    } finally {

        loadingQr = false;

    }

}

// =========================================
// PRINT AND RETRY BUTTONS
// =========================================

$('print-button').addEventListener('click', () => {

    if (currentOrder && !$('claim-qr').hidden) {

        window.print();

    }

});

$('retry-qr').addEventListener('click', loadQrCode);

// =========================================
// INITIALIZE CLAIM STUB
// =========================================

async function initialize() {

    if (

        !orderId ||

        !/^\d+$/.test(orderId) ||

        Number(orderId) <= 0 ||

        Number(orderId) > 2147483647

    ) {

        showMessage(

            'Invalid or missing laundry order ID.',

            'error'

        );

        return;

    }

    try {

        currentOrder = await getOrder();

        renderOrder(currentOrder);

        showMessage('');

        await loadQrCode();

    } catch (error) {

        showMessage(

            error.message,

            'error'

        );

    }

}

initialize();