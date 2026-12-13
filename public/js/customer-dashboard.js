'use strict';

// =========================================
// CUSTOMER PORTAL STATE
// =========================================

const $ = id => document.getElementById(id);

const stages = [
    'received',
    'washing',
    'drying',
    'folding',
    'ready',
    'claimed'
];

let customerOrders = [];

const currency = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP'
});

function statusLabel(status) {

    const labels = {
        received: 'Received',
        washing: 'Washing',
        drying: 'Drying',
        folding: 'Folding',
        ready: 'Ready for Pickup',
        claimed: 'Claimed'
    };

    return labels[status] || 'Unknown';
}

function formatDate(value) {

    if (!value) return 'Not yet scheduled';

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

// =========================================
// API REQUEST
// =========================================

async function request(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000)
    });

    if (response.status === 401) {

        sessionStorage.removeItem('lsf_workspace_role');

        window.location.replace('/');

        throw new Error('Please sign in again.');
    }

    const data = await response.json();

    if (!response.ok || data.success === false) {

        throw new Error(
            data.message || 'Unable to complete request.'
        );
    }

    return data;
}

// =========================================
// CUSTOMER AUTHENTICATION
// =========================================

async function loadCustomer() {

    const data = await request('/api/auth/me');

    const user = data.user;

    if (!user || user.role !== 'customer') {

        window.location.replace('/dashboard.html');

        return null;
    }

    sessionStorage.setItem(
        'lsf_workspace_role',
        'customer'
    );

    window.syncWorkspaceNavigation?.(user);

    $('sidebar-name').textContent = user.full_name;

    $('customer-welcome').textContent =
        `Welcome back, ${user.full_name.split(' ')[0]}!`;

    $('user-avatar').textContent = user.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0])
        .join('')
        .toUpperCase();

    return user;
}

// =========================================
// LOAD CUSTOMER ORDERS
// =========================================

async function loadOrders() {

    const allOrders = [];

    const seen = new Set();

    let page = 1;

    while (true) {

        const data = await request(
            `/api/orders?page=${page}&limit=50`
        );

        if (!Array.isArray(data.orders)) {

            throw new Error(
                'Unexpected order response.'
            );
        }

        if (data.orders.length === 0) break;

        let added = 0;

        for (const order of data.orders) {

            const id = String(order.id);

            if (!seen.has(id)) {

                seen.add(id);

                allOrders.push(order);

                added++;
            }
        }

        if (added === 0) {

            throw new Error(
                'Unable to retrieve all order pages.'
            );
        }

        if (data.orders.length < 50) break;

        page++;
    }

    customerOrders = allOrders;
}

// =========================================
// SUMMARY CARDS
// =========================================

function renderSummary() {

    $('total-orders').textContent =
        customerOrders.length;

    $('progress-orders').textContent =
        customerOrders.filter(order =>
            [
                'received',
                'washing',
                'drying',
                'folding'
            ].includes(order.status)
        ).length;

    $('ready-orders').textContent =
        customerOrders.filter(order =>
            order.status === 'ready'
        ).length;

    $('claimed-orders').textContent =
        customerOrders.filter(order =>
            order.status === 'claimed'
        ).length;
}

// =========================================
// TRACKING SELECTOR
// =========================================

function renderTrackingOptions() {

    const select = $('tracking-order');

    const previous = select.value;

    select.replaceChildren();

    for (const order of customerOrders) {

        const option = document.createElement('option');

        option.value = String(order.id);

        option.textContent =
            `${order.claim_number} - ${customerOrderStatus(order)}`;

        select.append(option);
    }

    if (customerOrders.some(order =>
        String(order.id) === previous
    )) {
        select.value = previous;
    }

    select.disabled = customerOrders.length === 0;

    renderTracking();
}

// =========================================
// LAUNDRY PROGRESS
// =========================================

const customerDeliveryBarangays = [
    'Aliwekwek', 'Baay', 'Balangobong',
    'Balococ', 'Bantayan', 'Basing',
    'Capandanan', 'Domalandan Center',
    'Domalandan East', 'Domalandan West',
    'Dorongan', 'Dulag', 'Estanza',
    'Lasip', 'Libsong East', 'Libsong West',
    'Malawa', 'Malimpuec', 'Maniboc',
    'Matalava', 'Naguelguel', 'Namolan',
    'Pangapisan North', 'Pangapisan Sur',
    'Poblacion', 'Quibaol', 'Rosario',
    'Sabangan', 'Talogtog', 'Tonton',
    'Tumbar', 'Wawa'
];

const customerDeliveryLabels = {
    pending: 'Pending Delivery',
    out_for_delivery: 'Out for Delivery',
    delivered: 'Delivered'
};

let deliveryRequestBusy = false;

function selectedCustomerOrder() {
    return customerOrders.find(order =>
        String(order.id) === $('tracking-order').value
    );
}

function customerOrderStatus(order) {

    if (order.delivery_method === 'delivery') {

        if (order.delivery_status === 'delivered') {
            return 'Delivered';
        }

        if (order.delivery_status === 'out_for_delivery') {
            return 'Out for Delivery';
        }

        if (order.status === 'ready') {
            return 'Ready for Delivery';
        }
    }

    return statusLabel(order.status);
}

function renderCustomerDelivery(order) {

    const delivery =
        order.delivery_method === 'delivery';

    $('customer-delivery-form').reset();
    $('customer-delivery-form').hidden = true;

    $('customer-delivery-message').textContent = '';

    $('customer-delivery-method').textContent =
        delivery ? 'Home Delivery' : 'Self Pickup';

    $('request-delivery-button').hidden =
        delivery || order.status === 'claimed';

    $('customer-delivery-progress').hidden = !delivery;

    $('customer-delivery-progress').textContent =
        delivery
            ? customerDeliveryLabels[order.delivery_status] ||
              'Pending Delivery'
            : '';

    $('delivery-current-total').textContent =
        currency.format(Number(order.total_price));

    $('delivery-new-total').textContent =
        currency.format(Number(order.total_price) + 50);

    if (delivery) {

        $('tracking-pickup').textContent =
            order.delivery_status === 'delivered'
                ? 'Your laundry has been delivered.'
                : 'Delivery within Lingayen, Pangasinan.';
    }
}

for (const barangay of customerDeliveryBarangays) {

    const option = document.createElement('option');

    option.value = barangay;
    option.textContent = barangay;

    $('customer-delivery-barangay').append(option);
}

$('request-delivery-button').addEventListener('click', () => {

    $('customer-delivery-form').hidden = false;
    $('request-delivery-button').hidden = true;

    $('customer-delivery-message').textContent =
        'Delivery is available before payment only.';
});

$('cancel-delivery-button').addEventListener('click', () => {

    const order = selectedCustomerOrder();

    if (order && !deliveryRequestBusy) {
        renderCustomerDelivery(order);
    }
});

$('customer-delivery-form').addEventListener(
    'submit',
    async event => {

        event.preventDefault();

        if (deliveryRequestBusy) return;

        const order = selectedCustomerOrder();

        if (!order) return;

        const button = $('confirm-delivery-button');

        deliveryRequestBusy = true;

        button.disabled = true;

        $('tracking-order').disabled = true;
        $('refresh-dashboard').disabled = true;
        $('cancel-delivery-button').disabled = true;

        $('customer-delivery-message').textContent =
            'Processing delivery request...';

        try {

            await request(
                `/api/orders/${encodeURIComponent(order.id)}/delivery-request`,
                {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        delivery_method: 'delivery',
                        delivery_municipality: 'Lingayen',
                        delivery_barangay:
                            $('customer-delivery-barangay').value,
                        delivery_address:
                            $('customer-delivery-address').value.trim(),
                        delivery_contact:
                            $('customer-delivery-contact').value.trim()
                    })
                }
            );

            await refreshDashboard();

            $('customer-delivery-message').textContent =
                'Home delivery successfully requested.';

        } catch (error) {

            $('customer-delivery-message').textContent =
                error.message ||
                'Unable to request home delivery.';

        } finally {

            deliveryRequestBusy = false;

            button.disabled = false;

            $('tracking-order').disabled =
                customerOrders.length === 0;

            $('refresh-dashboard').disabled = false;
            $('cancel-delivery-button').disabled = false;
        }
    }
);

function renderTracking() {

    const order = customerOrders.find(item =>
        String(item.id) === $('tracking-order').value
    );

    $('tracking-content').hidden = !order;

    $('tracking-empty').hidden = Boolean(order);

    window.LsfCustomerPayments?.load(order?.id);
    window.LsfHitPayCheckout?.load(order?.id);

    if (!order) return;

    $('tracking-claim').textContent =
        order.claim_number;

    $('tracking-status').textContent =
        customerOrderStatus(order);

    const currentStage = stages.indexOf(order.status);

    const container = $('tracking-stages');

    container.replaceChildren();

    stages.forEach((stage, index) => {

        const item = document.createElement('li');

        item.className = 'tracking-stage';

        if (index < currentStage) {
            item.classList.add('completed');
        }

        if (index === currentStage) {

            item.classList.add('current');

            item.setAttribute('aria-current', 'step');
        }

        const marker = document.createElement('span');

        marker.className = 'stage-marker';

        marker.textContent =
            index < currentStage ? '✓' : index + 1;

        const label = document.createElement('span');

        label.textContent =
            order.delivery_method === 'delivery' && stage === 'ready'
                ? 'Ready for Delivery'
                : order.delivery_method === 'delivery' && stage === 'claimed'
                    ? 'Delivered'
                    : statusLabel(stage);

        item.append(marker, label);

        container.append(item);
    });

    $('tracking-pickup').textContent =
        order.status === 'claimed'
            ? 'This laundry order has been collected.'
            : `Expected pickup: ${formatDate(
                order.expected_pickup_at
            )}`;

    renderCustomerDelivery(order);

    $('tracking-stub').href =
        `/claim-stub.html?id=${encodeURIComponent(order.id)}`;
}

// =========================================
// CUSTOMER ORDER TABLE
// =========================================

function createCell(row, value) {

    const cell = document.createElement('td');

    cell.textContent = value ?? '—';

    row.append(cell);

    return cell;
}

function renderOrders() {

    const search = $('order-search')
        .value.trim().toLowerCase();

    const filter = $('order-filter').value;

    const visible = customerOrders.filter(order => {

        const matchesSearch = String(order.claim_number)
            .toLowerCase()
            .includes(search);

        const matchesStatus =
            !filter || order.status === filter;

        return matchesSearch && matchesStatus;
    });

    const body = $('customer-orders-body');

    body.replaceChildren();

    if (visible.length === 0) {

        const row = document.createElement('tr');

        const cell = createCell(
            row,
            'No laundry orders found.'
        );

        cell.colSpan = 6;

        cell.className = 'empty-cell';

        body.append(row);
    }

    for (const order of visible) {

        const row = document.createElement('tr');

        createCell(row, order.claim_number);

        createCell(row, order.service_name);

        createCell(row, `${order.weight} kg`);

        createCell(
            row,
            currency.format(Number(order.total_price))
        );

        const statusCell = createCell(row, '');

        const badge = document.createElement('span');

        badge.className = 'customer-status';

        if (stages.includes(order.status)) {
            badge.classList.add(order.status);
        }

        badge.textContent = customerOrderStatus(order);

        statusCell.append(badge);

        const action = createCell(row, '');

        const link = document.createElement('a');

        link.className = 'customer-primary';

        link.href =
            `/claim-stub.html?id=${encodeURIComponent(order.id)}`;

        link.textContent = 'View Stub';

        action.append(link);

        body.append(row);
    }

    $('order-count').textContent =
        `Showing ${visible.length} of ${customerOrders.length} orders`;
}

// =========================================
// REFRESH CUSTOMER DASHBOARD
// =========================================

async function refreshDashboard() {

    const button = $('refresh-dashboard');

    button.disabled = true;

    $('customer-message').hidden = false;

    $('customer-message').textContent =
        'Loading your laundry records...';

    try {

        const user = await loadCustomer();

        if (!user) return;

        await loadOrders();

        renderSummary();

        renderTrackingOptions();

        renderOrders();

        $('customer-content').hidden = false;

        $('customer-message').hidden = true;

    } catch (error) {

        customerOrders = [];

        $('customer-content').hidden = true;

        $('customer-message').textContent =
            error.message || 'Unable to load your orders.';

    } finally {

        button.disabled = false;
    }
}

// =========================================
// SIGN OUT
// =========================================

async function logout() {

    $('logout-button').disabled = true;

    try {

        await request('/api/auth/logout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: '{}'
        });

        sessionStorage.removeItem('lsf_workspace_role');

        window.location.replace('/');

    } catch (error) {

        $('customer-message').hidden = false;

        $('customer-message').textContent = error.message;

        $('logout-button').disabled = false;
    }
}

// =========================================
// EVENT LISTENERS
// =========================================

$('tracking-order').addEventListener(
    'change',
    renderTracking
);

$('order-search').addEventListener(
    'input',
    renderOrders
);

$('order-filter').addEventListener(
    'change',
    renderOrders
);

$('refresh-dashboard').addEventListener(
    'click',
    refreshDashboard
);

$('logout-button').addEventListener(
    'click',
    logout
);

$('current-date').textContent =
    new Date().toLocaleDateString('en-PH', {
        timeZone: 'Asia/Manila',
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });

refreshDashboard();