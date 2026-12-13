// =========================================
// LAUNDRYSHOPFLOW — CLAIM LOOKUP
// =========================================

const $ = id => document.getElementById(id);

const statuses = [
    'received',
    'washing',
    'drying',
    'folding',
    'ready',
    'claimed'
];

let searching = false;

// =========================================
// HELPER FUNCTIONS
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

function showMessage(message, type = '') {

    const element = $('lookup-message');

    element.textContent = message;

    element.className =
        `lookup-message ${type}`;

}

// =========================================
// REST API REQUEST
// =========================================

async function requestApi(path, options = {}) {

    const response = await fetch(path, {

        credentials: 'same-origin',

        cache: 'no-store',

        signal: AbortSignal.timeout(30000),

        ...options

    });

    if (response.status === 401) {

        window.location.replace('/');

        throw new Error('Your session has expired.');

    }

    const result = await response.json();

    if (!response.ok || !result.success) {

        const error = new Error(

            result.message ||
            'Unable to complete your request.'

        );

        error.status = response.status;

        throw error;

    }

    return result;

}

// =========================================
// RESET SEARCH RESULT
// =========================================

function resetResult() {

    $('order-result').hidden = true;

    $('empty-result').hidden = false;

    $('claim-stub-link').removeAttribute('href');

}

// =========================================
// PICKUP STATUS INFORMATION
// =========================================

function renderPickupNotice(status) {

    const notice = $('pickup-notice');

    notice.className = 'pickup-notice';

    if (status === 'ready') {

        notice.textContent =
            'Laundry is ready for pickup. Verify the customer and payment before releasing the order.';

    } else if (status === 'claimed') {

        notice.classList.add('neutral');

        notice.textContent =
            'This laundry order has already been claimed.';

    } else {

        notice.classList.add('warning');

        notice.textContent =
            'This laundry order is not yet ready for pickup.';

    }

}

// =========================================
// DISPLAY ORDER INFORMATION
// =========================================

function renderOrder(order) {

    setText(
        'result-claim-number',
        order.claim_number
    );

    setText(
        'result-customer',
        order.customer_name
    );

    setText(
        'result-service',
        order.service_name
    );

    setText(
        'result-weight',
        `${Number(order.weight).toFixed(2)} kg`
    );

    setText(
        'result-rate',
        currency(order.rate_per_kg)
    );

    setText(
        'result-fee',
        currency(order.additional_fee)
    );

    setText(
        'result-received',
        formatDate(order.created_at)
    );

    setText(
        'result-pickup',
        formatDate(order.expected_pickup_at)
    );

    setText(
        'result-total',
        currency(order.total_price)
    );

    const status = statuses.includes(order.status)
        ? order.status
        : 'unknown';

    const statusBadge = $('result-status');

    statusBadge.className =
        `order-status status-${status}`;

    statusBadge.textContent =
        status.charAt(0).toUpperCase() +
        status.slice(1);

    renderPickupNotice(status);

    const delivery = order.delivery_method === 'delivery';

    document.querySelectorAll(
        '.lookup-delivery-detail'
    ).forEach(item => item.remove());

    $('result-pickup').parentElement.hidden = delivery;

    if (delivery) {

        const labels = {
            pending: 'Pending Delivery',
            out_for_delivery: 'Out for Delivery',
            delivered: 'Delivered'
        };

        const details = document.querySelector('.lookup-details');

        const fields = [
            ['Receiving Method', 'Home Delivery'],
            ['Barangay', order.delivery_barangay],
            ['Municipality', 'Lingayen, Pangasinan'],
            ['Delivery Address', order.delivery_address],
            ['Delivery Contact', order.delivery_contact],
            ['Delivery Status', labels[order.delivery_status]],
            ['Delivery Fee', currency(order.delivery_fee)]
        ];

        for (const [label, value] of fields) {

            const row = document.createElement('div');

            row.className = 'lookup-delivery-detail';

            const dt = document.createElement('dt');
            dt.textContent = label;

            const dd = document.createElement('dd');
            dd.textContent = value || 'Not available';

            row.append(dt, dd);
            details.append(row);
        }

        const notice = $('pickup-notice');

        notice.className = 'pickup-notice';

        if (order.delivery_status === 'delivered') {

            statusBadge.textContent = 'Delivered';

            notice.textContent =
                'This laundry order has been delivered.';

        } else if (order.delivery_status === 'out_for_delivery') {

            statusBadge.textContent = 'Out for Delivery';

            notice.textContent =
                'This laundry order is out for delivery.';

        } else if (order.status === 'ready') {

            statusBadge.textContent = 'Ready for Delivery';

            notice.textContent =
                'Verify full payment before dispatching the laundry.';

        } else {

            notice.classList.add('warning');

            notice.textContent =
                'Home delivery requested. Laundry is still being processed.';
        }
    }

    $('claim-stub-link').href =
        `/claim-stub.html?id=${encodeURIComponent(order.id)}`;

    $('empty-result').hidden = true;

    $('order-result').hidden = false;

}

// =========================================
// SEARCH CLAIM NUMBER
// =========================================

async function searchClaim(event) {

    event.preventDefault();

    if (searching) return;

    resetResult();

    const claimNumber = $('claim-input')
        .value
        .trim()
        .toUpperCase();

    if (!/^[A-Z0-9-]{3,64}$/.test(claimNumber)) {

        showMessage(
            'Please enter a valid claim number.',
            'error'
        );

        return;

    }

    $('claim-input').value = claimNumber;

    searching = true;

    $('search-button').disabled = true;
    $('clear-button').disabled = true;
    $('claim-input').disabled = true;

    $('search-button').textContent = 'Searching...';

    showMessage('');

    try {

        const query = new URLSearchParams({

            claim_number: claimNumber

        });

        const result = await requestApi(

            `/api/claims/lookup?${query}`

        );

        renderOrder(result.order);

        showMessage(
            'Laundry order found successfully.',
            'success'
        );

    } catch (error) {

        resetResult();

        showMessage(

            error.name === 'TimeoutError'
                ? 'Request timed out. Please try again.'
                : error.message,

            'error'

        );

    } finally {

        searching = false;

        $('search-button').disabled = false;
        $('clear-button').disabled = false;
        $('claim-input').disabled = false;

        $('search-button').textContent = 'Find Order';

    }

}

// =========================================
// CLEAR FORM
// =========================================

$('clear-button').addEventListener('click', () => {

    $('lookup-form').reset();

    showMessage('');

    resetResult();

    $('claim-input').focus();

});

$('lookup-form').addEventListener(
    'submit',
    searchClaim
);

// =========================================
// MOBILE SIDEBAR
// =========================================

$('menu-toggle').addEventListener('click', () => {

    $('sidebar')?.classList.toggle('open');

});

document.addEventListener('keydown', event => {

    if (event.key === 'Escape') {

        $('sidebar')?.classList.remove('open');

    }

});

// =========================================
// LOGOUT
// =========================================

$('logout-button')?.addEventListener(
    'click',
    async () => {

        try {

            await requestApi('/api/auth/logout', {

                method: 'POST',

                headers: {

                    'Content-Type': 'application/json'

                },

                body: JSON.stringify({})

            });

            sessionStorage.removeItem(
                'lsf_workspace_role'
            );

            window.location.replace('/');

        } catch (error) {

            alert(error.message);

        }

    }
);

// =========================================
// AUTHENTICATION AND INITIALIZATION
// =========================================

async function initialize() {

    try {

        const result = await requestApi(
            '/api/auth/me'
        );

        const user = result.user;

        if (!['owner', 'staff'].includes(user.role)) {

            window.location.replace('/dashboard.html');

            return;

        }

        window.syncWorkspaceNavigation?.(user);

        const name = $('sidebar-name');

        if (name) {

            name.textContent = user.full_name;

        }

        const role = $('sidebar-role');

        if (role) {

            role.textContent =
                user.role === 'owner'
                    ? 'Owner'
                    : 'Staff';

        }

        const avatar = $('user-avatar');
        if (avatar) {

            avatar.textContent = user.full_name

                .split(/\s+/)

                .slice(0, 2)

                .map(part => part.charAt(0))

                .join('')

                .toUpperCase();

        }

        setText('page-message', '');

$('lookup-workspace').hidden = false;

const params = new URLSearchParams(
    window.location.search
);

const claimNumber = params.get('claim_number');

if (
    claimNumber &&
    /^[A-Z0-9-]{3,64}$/i.test(claimNumber)
) {

    $('claim-input').value =
        claimNumber.toUpperCase();

    $('lookup-form').requestSubmit();

} else {

    $('claim-input').focus();

}

    } catch (error) {

        setText('page-message', error.message);

        $('page-message').className = 'error';

    }

}

initialize();