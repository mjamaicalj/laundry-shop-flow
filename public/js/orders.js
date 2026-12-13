// =========================================
// LAUNDRYSHOPFLOW ORDER MANAGEMENT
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

const orderForm = $('order-form');
const orderDialog = $('order-dialog');
const detailsDialog = $('details-dialog');

let currentUser = null;
let services = [];
let customers = [];
let editingOrder = null;
let selectedOrder = null;
let currentPage = 1;
let hasMore = false;
let loading = false;
let actionBusy = false;
let saving = false;
let statusSaving = false;
let customerSearching = false;

const filters = {
    search: '',
    status: ''
};

// =========================================
// REUSABLE HELPERS
// =========================================

function setText(id, value) {
    $(id).textContent = value ?? '—';
}

let lsfGlassToast = null;
let lsfToastTimer = null;
let lsfToastSource = null;

function dismissGlassToast() {

    clearTimeout(lsfToastTimer);

    if (!lsfGlassToast) return;

    const toast = lsfGlassToast;

    lsfGlassToast = null;
    lsfToastSource = null;

    toast.classList.add('toast-leaving');

    setTimeout(() => {
        toast.remove();
    }, 200);
}

function showGlassToast(id, text, type) {

    dismissGlassToast();

    const value = String(type).toLowerCase();
    const content = String(text);

    const failed =
        type === true ||
        /error|danger|fail/.test(value) ||
        /failed|unable to|access denied/i.test(content);

    const success =
        /success|^ok$/.test(value) ||
        /successfully/i.test(content);

    const processing =
        !failed && !success &&
        /saving|updating|deleting|processing|loading|please wait|recording|creating/i.test(content);

    const state = failed
        ? 'error'
        : success
            ? 'success'
            : processing
                ? 'loading'
                : 'info';

    const titles = {
        success: 'Success!',
        error: 'Action Failed',
        loading: 'Processing...',
        info: 'Notification'
    };

    const symbols = {
        success: '\u2713',
        error: '!',
        loading: '\u21BB',
        info: 'i'
    };

    const toast = document.createElement('div');

    toast.className = `lsf-glass-toast toast-${state}`;

    toast.setAttribute(
        'role',
        failed ? 'alert' : 'status'
    );

    toast.setAttribute('aria-atomic', 'true');

    const icon = document.createElement('div');
    icon.className = 'lsf-toast-icon';
    icon.textContent = symbols[state];
    icon.setAttribute('aria-hidden', 'true');

    const body = document.createElement('div');
    body.className = 'lsf-toast-body';

    const title = document.createElement('strong');
    title.textContent = titles[state];

    const description = document.createElement('p');
    description.textContent = content;

    body.append(title, description);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'lsf-toast-close';
    close.textContent = '\u00D7';
    close.setAttribute('aria-label', 'Close notification');

    close.addEventListener('click', () => {
        if (lsfGlassToast === toast) {
            dismissGlassToast();
        }
    });

    toast.append(icon, body, close);

    if (state === 'success' || state === 'loading') {

        const progress = document.createElement('div');

        progress.className = 'lsf-toast-progress';

        toast.append(progress);
    }

    const dialogs = document.querySelectorAll('dialog[open]');

    const host =
        dialogs[dialogs.length - 1] || document.body;

    // Native popover keeps the notification
    // above the modal and its blurred backdrop.

    if (typeof toast.showPopover === 'function') {
        toast.setAttribute('popover', 'manual');
    }

    host.append(toast);

    if (typeof toast.showPopover === 'function') {
        toast.showPopover();
    }

    lsfGlassToast = toast;
    lsfToastSource = id;

    if (host !== document.body) {

        host.addEventListener('close', () => {

            if (lsfGlassToast !== toast) return;

            document.body.append(toast);

            if (typeof toast.showPopover === 'function') {
                toast.showPopover();
            }

        }, { once: true });
    }

    if (state === 'success' || state === 'info') {

        lsfToastTimer = setTimeout(
            dismissGlassToast,
            state === 'success' ? 4000 : 6000
        );
    }
}

function message(id, text = '', type = '') {

    const element = $(id);

    element.textContent = text;
    element.className = `order-message ${type}`;

    if (!text) {

        if (
            lsfToastSource === id &&
            lsfGlassToast?.classList.contains('toast-loading')
        ) {
            dismissGlassToast();
        }

        return;
    }

    try {

        showGlassToast(id, text, type);

        element.classList.add('lsf-toast-moved');

    } catch (error) {

        // Keep the original message visible
        // if the floating notification fails.

        console.error('[Toast]', error.message);
    }
}

function currency(value) {

    if (value === null || value === undefined ||
        !Number.isFinite(Number(value))) {
        return '—';
    }

    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(Number(value));

}

function formatDate(value, includeTime = false) {

    if (!value) return 'Not scheduled';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Unavailable';
    }

    const options = {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Manila'
    };

    if (includeTime) {
        options.hour = 'numeric';
        options.minute = '2-digit';
    }

    return new Intl.DateTimeFormat(
        'en-PH',
        options
    ).format(date);

}

function toLocalPickup(value) {

    if (!value) return '';

    const time = Date.parse(value);

    if (Number.isNaN(time)) return '';

    // Philippine time is UTC+8.
    return new Date(time + 8 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16);

}

function statusLabel(status) {

    if (status === 'ready') {
        return 'Ready for Pickup';
    }

    return status
        ? status.charAt(0).toUpperCase() + status.slice(1)
        : 'Unknown';

}

function canManage() {

    return currentUser &&
        ['owner', 'staff'].includes(currentUser.role);

}

function createCell(value) {
    const cell = document.createElement('td');
    cell.textContent = value ?? '—';
    return cell;
}

function addOption(select, value, label) {

    const option = document.createElement('option');

    option.value = String(value);
    option.textContent = label;

    select.append(option);

    return option;

}

// =========================================
// REST API REQUESTS
// =========================================

async function api(endpoint, method = 'GET', data) {

    const options = {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
        headers: {
            Accept: 'application/json'
        }
    };

    if (data !== undefined) {
        options.headers['Content-Type'] =
            'application/json';

        options.body = JSON.stringify(data);
    }

    const response = await fetch(endpoint, options);

    // DELETE returns 204 with no JSON body.
    if (response.status === 204) {
        return { success: true };
    }

    if (response.status === 401) {
        window.location.replace('/');
        throw new Error('Your session has expired.');
    }

    const result = await response.json();

    if (!response.ok || !result.success) {

        const error = new Error(
            result.message || 'Request failed.'
        );

        error.status = response.status;

        throw error;
    }

    return result;

}

// =========================================
// AUTHENTICATED ACCOUNT
// =========================================

function renderAccount(user) {
    window.syncWorkspaceNavigation?.(user);

    currentUser = user;

    const servicesNavigation = document.getElementById(
    'services-navigation'
);

if (servicesNavigation) {
    servicesNavigation.hidden = user.role !== 'owner';
}

    const role = user.role;

    const initials = user.full_name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0].toUpperCase())
        .join('');

    setText('sidebar-name', user.full_name);
    setText('sidebar-role', role);
    setText('user-avatar', initials);

    setText(
        'workspace-label',
        `${role.toUpperCase()} WORKSPACE`
    );

    $('new-order').hidden = !canManage();

    if (role === 'customer') {

        setText('page-title', 'My Laundry Orders');

        setText(
            'page-description',
            'Track your own laundry orders and pickup status.'
        );

        setText('orders-navigation', 'My Laundry');

    }

}

// =========================================
// RENDER ORDER TABLE
// =========================================

function actionButton(label, action, id, danger = false) {

    const button = document.createElement('button');

    const actionType = label === 'Status'
        ? 'status'
        : action;

    const icons = {

        view: `
            <path d="M2 12s3.5-7 10-7 10 7 10 7
                     -3.5 7-10 7-10-7-10-7z"/>
            <circle cx="12" cy="12" r="3"/>
        `,

        edit: `
            <path d="m15 5 4 4"/>
            <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4
                     L8 20l-5 1z"/>
        `,

        status: `
            <path d="M20 7a9 9 0 0 0-15 1"/>
            <path d="M20 3v5h-5"/>
            <path d="M4 17a9 9 0 0 0 15-1"/>
            <path d="M4 21v-5h5"/>
        `,

        delete: `
            <path d="M3 6h18"/>
            <path d="M9 6V3h6v3"/>
            <path d="m5 6 1 15h12l1-15"/>
            <path d="M10 10v7M14 10v7"/>
        `

    };

    const displayLabel = actionType === 'status'
        ? 'Update Status'
        : label;

    button.type = 'button';

    button.className =
        `order-action action-${actionType}${
            danger ? ' danger' : ''
        }`;

    button.dataset.action = action;
    button.dataset.id = id;

    button.title = displayLabel;

    button.setAttribute(
        'aria-label',
        displayLabel
    );

    button.innerHTML = `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            ${icons[actionType] || ''}

        </svg>
    `;

    const text = document.createElement('span');

    text.textContent = displayLabel;

    button.append(text);

    return button;

}

// =========================================
// RENDER LAUNDRY ORDER RECORDS
// =========================================
function renderOrders(orders) {

    const body = $('orders-table-body');

    body.replaceChildren();

    setText(
        'record-count',
        `${orders.length} records on this page`
    );

    if (orders.length === 0) {

        const row = document.createElement('tr');

        const cell = createCell(
            'No matching laundry orders found.'
        );

        cell.colSpan = 8;
        cell.className = 'empty-cell';

        row.append(cell);
        body.append(row);

        return;
    }

    for (const order of orders) {

        const row = document.createElement('tr');

        row.append(
            createCell(order.claim_number),
            createCell(order.customer_name),
            createCell(order.service_name),
            createCell(
                `${Number(order.weight).toFixed(2)} kg`
            ),
            createCell(currency(order.total_price))
        );

        // ORDER STATUS

        const statusCell = document.createElement('td');

        const statusBadge = document.createElement('span');

        const status = statuses.includes(order.status)
            ? order.status
            : 'unknown';

        statusBadge.className =
            `order-status status-${status}`;

        statusBadge.textContent = orderStatusLabel(order);

        statusCell.append(statusBadge);

        row.append(
            statusCell,
            createCell(
                formatDate(order.expected_pickup_at, true)
            )
        );

        // ACTION BUTTONS

        const actions = document.createElement('td');

        const wrapper = document.createElement('div');

        wrapper.className = 'order-actions';

        // VIEW

        wrapper.append(
            actionButton('View', 'view', order.id)
        );

        // EDIT

        if (canManage() && order.status === 'received') {

            wrapper.append(
                actionButton('Edit', 'edit', order.id)
            );

        }

        // UPDATE STATUS

        if (
            canManage() &&
            statuses.includes(order.status) &&
            order.status !== 'claimed'
        ) {

            wrapper.append(
                actionButton('Status', 'view', order.id)
            );

        }

        // CLAIM STUB

        const claimButton = document.createElement('a');

        claimButton.className =
            'order-action claim-stub-action';

        claimButton.href =
            `/claim-stub.html?id=${encodeURIComponent(order.id)}`;

        claimButton.title = 'View and print claim stub';

        claimButton.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"
                 viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.8"
                 stroke-linecap="round"
                 stroke-linejoin="round"
                 aria-hidden="true">

                <rect x="3" y="3"
                      width="7" height="7" rx="1"/>

                <rect x="14" y="3"
                      width="7" height="7" rx="1"/>

                <rect x="3" y="14"
                      width="7" height="7" rx="1"/>

                <path d="M14 14h3v3h-3z"/>

                <path d="M21 14v3"/>

                <path d="M14 21h3"/>

                <path d="M21 21v-1"/>

            </svg>

            <span>Claim Stub</span>
        `;

        wrapper.append(claimButton);

        // DELETE — OWNER ONLY

        if (
            currentUser.role === 'owner' &&
            order.status === 'received'
        ) {

            wrapper.append(
                actionButton(
                    'Delete',
                    'delete',
                    order.id,
                    true
                )
            );

        }

        actions.append(wrapper);
        row.append(actions);
        body.append(row);

    }

}




// =========================================
// LOAD AND FILTER ORDERS
// =========================================



function initializeActionDropdowns() {

    document.querySelectorAll(
        '#orders-table-body .order-actions'
    ).forEach(wrapper => {

        if (wrapper.querySelector('.action-menu-trigger')) {
            return;
        }

        const buttons = Array.from(
            wrapper.querySelectorAll('button, a')
        );

        if (!buttons.length) return;

        const trigger = document.createElement('button');

        trigger.type = 'button';

        trigger.className =
            'order-action action-view action-menu-trigger';

        trigger.setAttribute('aria-expanded', 'false');

        trigger.innerHTML = `
            <span>Actions</span>
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="2"
                 stroke-linecap="round"
                 stroke-linejoin="round">
                <path d="m6 9 6 6 6-6"/>
            </svg>
        `;

        const menu = document.createElement('div');

        menu.className = 'order-action-menu';

        menu.setAttribute('popover', 'auto');

        buttons.forEach(button => {

            button.style.removeProperty('display');

            if (button.classList.contains('payment-action')) {

                if (!button.querySelector('span')) {

                    const label = document.createElement('span');

                    label.textContent = 'Payment';

                    button.append(label);
                }
            }

            button.removeAttribute('title');
            menu.append(button);

        });

        const deleteButton = menu.querySelector('.danger');

        if (deleteButton) {
            menu.append(deleteButton);
        }

        wrapper.append(trigger, menu);

        trigger.popoverTargetElement = menu;

        menu.addEventListener('toggle', () => {

            const opened = menu.matches(':popover-open');

            trigger.setAttribute(
                'aria-expanded',
                String(opened)
            );

            if (!opened) return;

            const rect = trigger.getBoundingClientRect();

            const left = Math.max(
                8,
                Math.min(
                    rect.right - menu.offsetWidth,
                    window.innerWidth - menu.offsetWidth - 8
                )
            );

            const below = rect.bottom + 6;

            const top =
                below + menu.offsetHeight <= window.innerHeight - 8
                    ? below
                    : Math.max(
                        8,
                        rect.top - menu.offsetHeight - 6
                    );

            menu.style.left = `${left}px`;
            menu.style.top = `${top}px`;

        });

        menu.addEventListener('click', event => {

            const action = event.target.closest('button, a');

            if (action && menu.matches(':popover-open')) {
                menu.hidePopover();
            }

        });

    });

}

async function loadOrders() {

    if (loading) return false;

    loading = true;

    $('previous-page').disabled = true;
    $('next-page').disabled = true;

    message('page-message', 'Loading laundry orders...');

    try {

        const query = new URLSearchParams({
            search: filters.search,
            status: filters.status,
            page: String(currentPage)
        });

        const result = await api(
            `/api/orders?${query.toString()}`
        );

        hasMore = result.hasMore;

        renderOrders(result.orders);
        await window.LsfPayments?.mount();
initializeActionDropdowns();

        setText('page-indicator', `Page ${currentPage}`);

        $('orders-content').hidden = false;

        message('page-message');

        return true;

    } catch (error) {

        hasMore = false;

        $('orders-table-body').replaceChildren();

        setText('record-count', 'Unavailable');

        message('page-message', error.message, 'error');

        return false;

    } finally {

        loading = false;

        $('previous-page').disabled = currentPage <= 1;
        $('next-page').disabled = !hasMore;

    }

}

$('filter-form').addEventListener('submit', event => {

    event.preventDefault();

    if (loading) return;

    filters.search = $('order-search').value.trim();

    filters.status = $('status-filter').value;

    currentPage = 1;

    loadOrders();

});

$('clear-filters').addEventListener('click', () => {

    if (loading) return;

    $('filter-form').reset();

    filters.search = '';
    filters.status = '';

    currentPage = 1;

    loadOrders();

});

$('previous-page').addEventListener('click', () => {

    if (currentPage > 1 && !loading) {
        currentPage--;
        loadOrders();
    }

});

$('next-page').addEventListener('click', () => {

    if (hasMore && !loading) {
        currentPage++;
        loadOrders();
    }

});

// =========================================
// LOAD AVAILABLE SERVICES
// =========================================

async function loadServices() {

    const result = await api('/api/services');

    services = result.services;

    const select = $('service-id');

    select.replaceChildren();

    addOption(select, '', 'Select a service');

    for (const service of services) {

        addOption(
            select,
            service.id,
            `${service.name} — ${currency(service.rate_per_kg)}/kg`
        );

    }

    // Preserve the original service when editing
    // an order linked to an inactive service.
    if (
        editingOrder &&
        !services.some(
            service => String(service.id) ===
                String(editingOrder.service_id)
        )
    ) {

        addOption(
            select,
            editingOrder.service_id,
            `${editingOrder.service_name} (original service)`
        );

    }

}

// =========================================
// REGISTERED CUSTOMER LOOKUP
// =========================================

async function loadCustomers(search = '') {

    const select = $('customer-id');

    const previousId = select.value;

    const previousLabel =
        select.selectedOptions[0]?.textContent;

    const query = new URLSearchParams({ search });

    const result = await api(
        `/api/orders/customers?${query.toString()}`
    );

    customers = result.customers;

    select.replaceChildren();

    addOption(select, '', 'Select registered customer');

    for (const customer of customers) {

        addOption(
            select,
            customer.id,
            `${customer.full_name} — ${customer.email}`
        );

    }

    // Keep the existing customer selection
    // when the search results change.
    if (
        previousId &&
        !customers.some(
            customer => String(customer.id) === previousId
        )
    ) {

        addOption(
            select,
            previousId,
            previousLabel || 'Previously selected customer'
        );

    }

    select.value = previousId;

}

function updateCustomerFields() {

    const id = $('customer-id').value;

    const registered = id !== '';

    const nameInput = $('customer-name');

    nameInput.readOnly = registered;

    nameInput.required = !registered;

    const customer = customers.find(
        item => String(item.id) === id
    );

    if (customer) {

        nameInput.value = customer.full_name;

        $('customer-contact').value =
            customer.phone || '';

    } else if (!registered) {

        nameInput.value = '';

        $('customer-contact').value = '';

    }

}

$('customer-id').addEventListener(
    'change',
    updateCustomerFields
);

let customerSearchTimer = null;

function syncCustomerType() {
    const registered =
        $('customer-type').value === 'registered';

    $('registered-customer-fields').hidden = !registered;
    $('customer-id').required = registered;
    $('customer-id').disabled = !registered;
}

function queueCustomerSearch() {
    clearTimeout(customerSearchTimer);

    customerSearchTimer = setTimeout(async () => {

        if (
            saving ||
            !orderDialog.open ||
            $('customer-type').value !== 'registered'
        ) return;

        if (customerSearching) {
            queueCustomerSearch();
            return;
        }

        customerSearching = true;

        $('save-order').disabled = true;
        $('customer-type').disabled = true;
        $('customer-id').disabled = true;

        try {
            await loadCustomers(
                $('customer-search').value.trim()
            );

        } catch (error) {
            message('form-message', error.message, true);

        } finally {
            customerSearching = false;
            $('save-order').disabled = false;
            $('customer-type').disabled = false;
            syncCustomerType();
        }

    }, 350);
}

$('customer-type').addEventListener('change', () => {

    clearTimeout(customerSearchTimer);

    $('customer-id').value = '';
    $('customer-search').value = '';

    updateCustomerFields();
    syncCustomerType();

    if ($('customer-type').value === 'registered') {
        queueCustomerSearch();
    }
});

$('customer-search').addEventListener(
    'input',
    queueCustomerSearch
);

// =========================================
// AUTOMATIC PRICE CALCULATOR
// =========================================

function getSelectedRate() {

    const serviceId = $('service-id').value;

    if (!serviceId) return null;

    // Existing orders retain their original rate
    // if the service has not been changed.
    if (
        editingOrder &&
        String(editingOrder.service_id) === serviceId
    ) {

        return Number(editingOrder.rate_per_kg);

    }

    const service = services.find(
        item => String(item.id) === serviceId
    );

    return service
        ? Number(service.rate_per_kg)
        : null;

}

function decimalToUnits(value, maximum) {

    const text = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        return null;
    }

    const number = Number(text);

    if (!Number.isFinite(number) || number > maximum) {
        return null;
    }

    return Math.round(number * 100);

}

const deliveryBarangays = [
    'Aliwekwek',
    'Baay',
    'Balangobong',
    'Balococ',
    'Bantayan',
    'Basing',
    'Capandanan',
    'Domalandan Center',
    'Domalandan East',
    'Domalandan West',
    'Dorongan',
    'Dulag',
    'Estanza',
    'Lasip',
    'Libsong East',
    'Libsong West',
    'Malawa',
    'Malimpuec',
    'Maniboc',
    'Matalava',
    'Naguelguel',
    'Namolan',
    'Pangapisan North',
    'Pangapisan Sur',
    'Poblacion',
    'Quibaol',
    'Rosario',
    'Sabangan',
    'Talogtog',
    'Tonton',
    'Tumbar',
    'Wawa'
];

for (const barangay of deliveryBarangays) {
    addOption(
        $('delivery-barangay'),
        barangay,
        barangay
    );
}

function syncDeliveryFields() {

    const enabled =
        $('delivery-method').value === 'delivery';

    $('delivery-fields').hidden = !enabled;

    $('delivery-fields').style.display =
        enabled ? '' : 'none';

    $('delivery-price-line').hidden = !enabled;

    $('delivery-price-line').style.display =
        enabled ? '' : 'none';

    for (const id of [
        'delivery-barangay',
        'delivery-address',
        'delivery-contact'
    ]) {
        $(id).required = enabled;
        $(id).disabled = !enabled;
    }

    setText(
        'price-delivery-fee',
        currency(enabled ? 50 : 0)
    );
}

$('delivery-method').addEventListener('change', () => {

    if (
        $('delivery-method').value === 'delivery' &&
        !$('delivery-contact').value
    ) {
        $('delivery-contact').value =
            $('customer-contact').value;
    }

    calculatePreview();
});

function calculatePreview() {

    syncDeliveryFields();

    const rate = getSelectedRate();

    const weightUnits = decimalToUnits(
        $('weight').value,
        1000
    );

    const rateCents = decimalToUnits(
        rate,
        100000
    );

    const feeCents = decimalToUnits(
        $('additional-fee').value,
        100000
    );

    setText(
        'price-rate',
        rate === null ? '—' : `${currency(rate)}/kg`
    );

    setText(
        'price-weight',
        weightUnits === null
            ? '—'
            : `${(weightUnits / 100).toFixed(2)} kg`
    );

    setText(
        'price-fee',
        feeCents === null
            ? '—'
            : currency(feeCents / 100)
    );

    if (
        weightUnits === null ||
        weightUnits <= 0 ||
        rateCents === null ||
        rateCents <= 0 ||
        feeCents === null
    ) {

        setText('price-subtotal', '—');
        setText('price-total', '—');

        return false;

    }

    const subtotalCents = Math.round(
        weightUnits * rateCents / 100
    );

    const deliveryCents =
        $('delivery-method').value === 'delivery'
            ? 5000
            : 0;

    const totalCents =
        subtotalCents + feeCents + deliveryCents;

    setText(
        'price-subtotal',
        currency(subtotalCents / 100)
    );

    setText(
        'price-total',
        currency(totalCents / 100)
    );

    return true;

}

$('service-id').addEventListener(
    'change',
    calculatePreview
);

$('weight').addEventListener(
    'input',
    calculatePreview
);

$('additional-fee').addEventListener(
    'input',
    calculatePreview
);

// =========================================
// OPEN CREATE OR EDIT ORDER FORM
// =========================================

async function openOrderForm(order = null) {

    if (!canManage()) return;

    editingOrder = order;

    orderForm.reset();

    $('delivery-method').value = 'self_pickup';
    syncDeliveryFields();
    clearTimeout(customerSearchTimer);
    $('customer-type').value = 'walkin';
    syncCustomerType();

    $('customer-id').replaceChildren();

    addOption(
        $('customer-id'),
        '',
        'Select registered customer'
    );

    $('customer-name').readOnly = false;
    $('customer-name').required = true;

    $('customer-search').value = '';
    $('additional-fee').value = '0';

    message('form-message');

    await Promise.all([
        loadServices(),
        loadCustomers()
    ]);

    if (order) {

        setText('form-title', 'Edit Laundry Order');
        setText('save-order', 'Save Changes');

        if (
            order.customer_id &&
            !customers.some(
                item => String(item.id) ===
                    String(order.customer_id)
            )
        ) {

            addOption(
                $('customer-id'),
                order.customer_id,
                `${order.customer_name} (existing customer)`
            );

        }

        $('customer-id').value = order.customer_id ?? '';

        $('customer-type').value =
            order.customer_id ? 'registered' : 'walkin';

        syncCustomerType();

        $('customer-name').value =
            order.customer_name || '';

        $('customer-contact').value =
            order.customer_contact || '';

        $('customer-name').readOnly =
            Boolean(order.customer_id);

        $('customer-name').required =
            !order.customer_id;

        $('service-id').value = order.service_id;

        $('weight').value = order.weight;

        $('additional-fee').value =
            order.additional_fee;

        $('expected-pickup').value =
            toLocalPickup(order.expected_pickup_at);

        $('order-notes').value = order.notes || '';

    } else {

        setText('form-title', 'New Laundry Order');

        setText('save-order', 'Create Order');

    }

    if (order) {
        $('delivery-method').value =
            order.delivery_method || 'self_pickup';

        $('delivery-barangay').value =
            order.delivery_barangay || '';

        $('delivery-address').value =
            order.delivery_address || '';

        $('delivery-contact').value =
            order.delivery_contact || '';
    }

    calculatePreview();

    orderDialog.showModal();

}

$('new-order').addEventListener('click', async () => {

    if (actionBusy) return;

    actionBusy = true;

    $('new-order').disabled = true;

    try {

        await openOrderForm();

    } catch (error) {

        message(
            'page-message',
            error.message,
            'error'
        );

    } finally {

        actionBusy = false;

        $('new-order').disabled = false;

    }

});

// =========================================
// CREATE OR UPDATE ORDER
// =========================================

orderForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (saving || customerSearching) return;

    if (!calculatePreview()) {

        message(
            'form-message',
            'Enter valid laundry pricing information.',
            'error'
        );

        return;
    }

    const data = Object.fromEntries(
        new FormData(orderForm)
    );

    data.customer_id = data.customer_id || null;

    // Send pickup time with explicit Philippine timezone.
    data.expected_pickup_at =
        data.expected_pickup_at
            ? `${data.expected_pickup_at}:00+08:00`
            : null;

    // The browser does NOT send the final price.
    // The backend calculates it again from its database.

    const endpoint = editingOrder
        ? `/api/orders/${editingOrder.id}`
        : '/api/orders';

    const method = editingOrder ? 'PUT' : 'POST';

    saving = true;

    $('save-order').disabled = true;
    $('cancel-order').disabled = true;
    $('close-order').disabled = true;
    $('find-customer').disabled = true;

    message(
        'form-message',
        'Saving laundry order...'
    );

    try {

        const result = await api(
            endpoint,
            method,
            data
        );

        orderDialog.close();

        currentPage = 1;

        // Show newly created order regardless
        // of previous search filters.
        $('filter-form').reset();

        filters.search = '';
        filters.status = '';

        const refreshed = await loadOrders();

        message(
            'page-message',
            `${result.message} Claim number: ${
                result.order.claim_number
            }${refreshed ? '' : ' Please refresh the order list.'}`,
            'success'
        );

    } catch (error) {

        message(
            'form-message',
            error.message,
            'error'
        );

    } finally {

        saving = false;

        $('save-order').disabled = false;
        $('cancel-order').disabled = false;
        $('close-order').disabled = false;
        $('find-customer').disabled = false;

    }

});

function closeOrderDialog() {

    if (!saving && !customerSearching) {
        orderDialog.close();
    }

}

$('cancel-order').addEventListener(
    'click',
    closeOrderDialog
);

$('close-order').addEventListener(
    'click',
    closeOrderDialog
);

orderDialog.addEventListener('cancel', event => {

    if (saving || customerSearching) {
        event.preventDefault();
    }

});

// =========================================
// ORDER STATUS TIMELINE
// =========================================

// =========================================
// CLEAN MATCHA TRACKER ICONS
// STAFF AND OWNER
// =========================================

function createOrderProgressIcon(iconName) {

    const icons = {

        basket:
            'M2 10h20l-3 10H5z ' +
            'M6 10l4-7 M18 10l-4-7 ' +
            'M9 14v2 M15 14v2',

        wash:
            'M6 2h12q2 0 2 2v16q0 2-2 2H6' +
            'q-2 0-2-2V4q0-2 2-2Z ' +
            'M4 7h16 M7 4.5h1 ' +
            'M12 10a4.5 4.5 0 1 0 .01 0 ' +
            'M8 15q2-2 4 0t4 0',

        sun:
            'M12 7a5 5 0 1 0 .01 0 ' +
            'M12 2v2 M12 20v2 ' +
            'M2 12h2 M20 12h2 ' +
            'M5 5l1.5 1.5 ' +
            'M17.5 17.5L19 19 ' +
            'M19 5l-1.5 1.5 ' +
            'M6.5 17.5L5 19',

        fold:
            'M6 4h12a2.7 2.7 0 0 1 0 5.4H6' +
            'a2.7 2.7 0 0 1 0-5.4 ' +
            'M6 9.4a2.7 2.7 0 0 0 0 5.4h12' +
            'a2.7 2.7 0 0 0 0-5.4 ' +
            'M6 14.8a2.7 2.7 0 0 0 0 5.4h12' +
            'a2.7 2.7 0 0 0 0-5.4 ' +
            'M15 7h3 M6 12h3',

        box:
            'M12 2l9 5v10l-9 5-9-5V7z ' +
            'M3 7l9 5 9-5 M12 12v10 ' +
            'M7.5 4.5l9 5',

        clock:
            'M12 2a10 10 0 1 0 .01 0 ' +
            'M12 6v6l4 2',

        truck:
            'M2 5h12v12H9 ' +
            'M14 9h5l3 4v4h-2 ' +
            'M14 17h2 M5 17H3 ' +
            'M1 9h7 M2 13h4 ' +
            'M7 15a2 2 0 1 0 .01 0 ' +
            'M18 15a2 2 0 1 0 .01 0',

        home:
            'M2 11l10-9 10 9 ' +
            'M5 9v12h5v-7h4v7h5V9',

        check:
            'M12 2a10 10 0 1 0 .01 0 ' +
            'M7 12l3 3 7-7'
    };

    const namespace =
        'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(
        namespace,
        'svg'
    );

    const path = document.createElementNS(
        namespace,
        'path'
    );

    svg.setAttribute('viewBox', '0 0 24 24');

    svg.setAttribute('aria-hidden', 'true');

    path.setAttribute(
        'd',
        icons[iconName] || icons.check
    );

    svg.append(path);

    return svg;
}

// =========================================
// APPLY MATCHA TRACKER DESIGN
// =========================================

function styleOrderTrackers(order) {

    const delivery =
        order.delivery_method === 'delivery';

    const laundry = $('status-timeline');

    const deliveryBar = $('delivery-timeline');

    const laundryIcons = [
        'basket',
        'wash',
        'sun',
        'fold',
        'box',
        'check'
    ];

    const deliveryIcons = [
        'clock',
        'truck',
        'home'
    ];

    // Delivery orders use five laundry stages.
    // Delivery completion has its own tracker.

    if (
        delivery &&
        laundry.children.length === 6
    ) {

        const last = laundry.lastElementChild;

        const done =
            last.classList.contains('completed');

        last.remove();

        if (done) {

            laundry.lastElementChild
                .classList.add('completed');
        }
    }

    // Apply icons and counters to both trackers.

    for (const bar of [laundry, deliveryBar]) {

        const steps = [...bar.children];

        const heading =
            bar.previousElementSibling;

        heading.removeAttribute('data-progress');

        if (!steps.length) continue;

        const icons =
            bar === laundry
                ? laundryIcons
                : deliveryIcons;

        const count = steps.filter(
            step =>
                step.classList.contains('completed')
        ).length;

        heading.dataset.progress =
            `${count} of ${steps.length}`;

        heading.classList.add(
            'matcha-progress-heading'
        );

        bar.classList.add(
            'matcha-order-tracker'
        );

        bar.style.gridTemplateColumns =
            `repeat(${steps.length}, minmax(0, 1fr))`;

        steps.forEach((step, index) => {

            const circle =
                step.querySelector('.timeline-circle');

            if (!circle) return;

            const icon =
                createOrderProgressIcon(icons[index]);

            circle.replaceChildren(icon);

            // Remove active highlight once
            // all stages are completed.

            if (count === steps.length) {

                step.classList.remove('current');

                step.removeAttribute('aria-current');
            }
        });
    }
}


function renderTimeline(currentStatus) {

    const container = $('status-timeline');

    container.replaceChildren();

    const currentIndex = statuses.indexOf(currentStatus);

    statuses.forEach((status, index) => {

        const step = document.createElement('div');

        step.className = 'timeline-step';

        if (index <= currentIndex) {
            step.classList.add('completed');
        }

        if (index === currentIndex) {
            step.classList.add('current');
            step.setAttribute('aria-current', 'step');
        }

        const circle = document.createElement('span');

        circle.className = 'timeline-circle';

        circle.textContent =
            index <= currentIndex ? '\u2713' : index + 1;

        const label = document.createElement('span');

        label.textContent = statusLabel(status);

        step.append(circle, label);
        container.append(step);

    });

}

// =========================================
// VIEW ORDER DETAILS AND HISTORY
// =========================================

function deliveryStatusLabel(status) {
    return ({
        pending: 'Pending Delivery',
        out_for_delivery: 'Out for Delivery',
        delivered: 'Delivered'
    })[status] || 'Unavailable';
}

function orderStatusLabel(order) {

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

function renderDeliveryTimeline(order) {

    const enabled =
        order.delivery_method === 'delivery';

    const section = $('delivery-progress');

    section.hidden = !enabled;
    section.style.display = enabled ? '' : 'none';

    const container = $('delivery-timeline');

    container.replaceChildren();

    if (!enabled) return;

    const steps = [
        'pending',
        'out_for_delivery',
        'delivered'
    ];

    const currentIndex =
        steps.indexOf(order.delivery_status);

    steps.forEach((step, index) => {

        const item = document.createElement('div');

        item.className = 'timeline-step';

        if (index <= currentIndex) {
            item.classList.add('completed');
        }

        if (index === currentIndex) {
            item.classList.add('current');
            item.setAttribute('aria-current', 'step');
        }

        const circle = document.createElement('span');

        circle.className = 'timeline-circle';

        circle.textContent =
            index <= currentIndex ? '\u2713' : index + 1;

        const label = document.createElement('span');

        label.textContent = deliveryStatusLabel(step);

        item.append(circle, label);
        container.append(item);
    });
}

function renderDetails(result) {

    const order = result.order;

    selectedOrder = order;

    setText(
        'details-claim-number',
        order.claim_number
    );

    const details = $('order-details');

    details.replaceChildren();

    const fields = [
        ['Customer', order.customer_name],
        ['Contact', order.customer_contact || 'Not provided'],
        ['Service', order.service_name],
        ['Weight', `${Number(order.weight).toFixed(2)} kg`],
        ['Rate per kg', currency(order.rate_per_kg)],
        ['Receiving Method',
            order.delivery_method === 'delivery'
                ? 'Home Delivery'
                : 'Self Pickup'],

        ...(order.delivery_method === 'delivery' ? [
            ['Barangay', order.delivery_barangay],
            ['Municipality', 'Lingayen, Pangasinan'],
            ['Delivery Address', order.delivery_address],
            ['Delivery Contact', order.delivery_contact],
            ['Delivery Status',
                deliveryStatusLabel(order.delivery_status)]
        ] : []),

        ['Laundry Subtotal',
            currency(
                Number(order.total_price) -
                Number(order.additional_fee || 0) -
                Number(order.delivery_fee || 0)
            )],

        ['Additional Fee', currency(order.additional_fee)],

        ...(order.delivery_method === 'delivery' ? [
            ['Delivery Fee', currency(order.delivery_fee)]
        ] : []),
        ['Total Price', currency(order.total_price)],
        ['Status', orderStatusLabel(order)],
        ['Date Received', formatDate(order.created_at, true)],
        ...(order.delivery_method !== 'delivery' ? [
            ['Expected Pickup',
                formatDate(order.expected_pickup_at, true)]
        ] : []),
        ['Ready At', order.ready_at
            ? formatDate(order.ready_at, true)
            : 'Not yet ready'],
        ['Claimed At', order.claimed_at
            ? formatDate(order.claimed_at, true)
            : 'Not yet claimed'],
        ['Notes', order.notes || 'No additional notes']
    ];

    for (const [label, value] of fields) {

        const item = document.createElement('div');

        item.className = 'detail-item';

        const dt = document.createElement('dt');
        dt.textContent = label;

        const dd = document.createElement('dd');
        dd.textContent = value;

        item.append(dt, dd);
        details.append(item);

    }

    renderTimeline(order.status);

    renderDeliveryTimeline(order);

    if (order.delivery_method === 'delivery') {

        const readyStep = $('status-timeline')
            .children[4]?.lastElementChild;

        if (readyStep) {
            readyStep.textContent = 'Ready for Delivery';
        }
    }

    styleOrderTrackers(order);
    const history = $('order-history');

    history.replaceChildren();

    if (result.history.length === 0) {

        const empty = document.createElement('p');
        empty.textContent = 'No status history recorded.';

        history.append(empty);

    }

    for (const record of result.history) {

        const item = document.createElement('div');

        item.className = 'history-item';

        const status = document.createElement('strong');

        status.textContent = statusLabel(record.status);

        const date = document.createElement('small');

        date.textContent = formatDate(
            record.changed_at,
            true
        );

        const remarks = document.createElement('p');

        remarks.textContent =
            record.remarks || 'No remarks.';

        item.append(status, date, remarks);

        history.append(item);

    }

    const index = statuses.indexOf(order.status);

    const deliveryUpdate =
        order.delivery_method === 'delivery' &&
        order.status === 'ready';

    const nextStatus = deliveryUpdate
        ? ({
            pending: 'out_for_delivery',
            out_for_delivery: 'delivered'
        })[order.delivery_status]
        : index >= 0
            ? statuses[index + 1]
            : undefined;

    document.querySelector('label[for="next-status"]')
        .textContent = deliveryUpdate
            ? 'Next delivery status'
            : 'Next laundry status';

    const remarksLabel =
        document.querySelector('label[for="status-remarks"]');

    remarksLabel.style.display =
        deliveryUpdate ? 'none' : '';

    $('status-remarks').style.display =
        deliveryUpdate ? 'none' : '';

    $('status-remarks').disabled = deliveryUpdate;

    setText(
        'save-status',
        deliveryUpdate
            ? 'Update Delivery Status'
            : 'Update Status'
    );

    $('status-form').hidden =
        !canManage() || !nextStatus;

    $('next-status').replaceChildren();

    if (nextStatus) {

        addOption(
            $('next-status'),
            nextStatus,
            deliveryUpdate ? deliveryStatusLabel(nextStatus) : statusLabel(nextStatus)
        );

    }

    $('status-remarks').value = '';

}

async function showOrderDetails(id) {

    message('details-message');

    const result = await api(`/api/orders/${id}`);

    renderDetails(result);

    if (!detailsDialog.open) {
        detailsDialog.showModal();
    }

}

// =========================================
// UPDATE ORDER STATUS
// =========================================

$('status-form').addEventListener('submit', async event => {

    event.preventDefault();

    if (statusSaving || !selectedOrder || !canManage()) {
        return;
    }

    statusSaving = true;

    $('save-status').disabled = true;
    $('close-details').disabled = true;

    message(
        'details-message',
        'Updating laundry status...'
    );

    try {

        const id = selectedOrder.id;

        const result = await api(
            selectedOrder.delivery_method === 'delivery' &&
            selectedOrder.status === 'ready'
                ? `/api/orders/${id}/delivery-status`
                : `/api/orders/${id}/status`,
            'PATCH',
            {
                status: $('next-status').value,
                remarks: $('status-remarks').value.trim()
            }
        );

        await showOrderDetails(id);

        await loadOrders();

        message(
            'details-message',
            result.message,
            'success'
        );

    } catch (error) {

        message(
            'details-message',
            error.message,
            'error'
        );

    } finally {

        statusSaving = false;

        $('save-status').disabled = false;
        $('close-details').disabled = false;

    }

});

$('close-details').addEventListener('click', () => {

    if (!statusSaving) {
        detailsDialog.close();
    }

});

detailsDialog.addEventListener('cancel', event => {

    if (statusSaving) {
        event.preventDefault();
    }

});

// =========================================
// CUSTOM DELETE CONFIRMATION MODAL
// =========================================

function confirmDeleteOrder(order) {

    return new Promise(resolve => {

        const dialog = document.createElement('dialog');

        dialog.className = 'delete-dialog';

        dialog.setAttribute(
            'aria-labelledby',
            'delete-modal-title'
        );

        dialog.setAttribute(
            'aria-describedby',
            'delete-modal-description'
        );

        dialog.innerHTML = `
            <form method="dialog">

                <header class="delete-header">

                    <div class="delete-header-icon">

                        <svg viewBox="0 0 24 24"
                             fill="none"
                             stroke="currentColor"
                             stroke-width="1.5"
                             stroke-linecap="round"
                             stroke-linejoin="round"
                             aria-hidden="true">

                            <path d="M3 6h18"/>
                            <path d="M9 6V3h6v3"/>
                            <path d="M5 6l1 15h12l1-15"/>
                            <path d="M10 10v7M14 10v7"/>

                        </svg>

                    </div>

                    <div>

                        <span class="delete-eyebrow">
                            LAUNDRY ORDERS
                        </span>

                        <h2 id="delete-modal-title">
                            Confirm deletion
                        </h2>

                    </div>

                    <button type="submit"
                            value="cancel"
                            class="delete-close"
                            aria-label="Close confirmation">

                        ×

                    </button>

                </header>

                <div class="delete-content">

                    <p class="delete-description"
                       id="delete-modal-description">

                        Are you sure you want to delete
                        this laundry order?

                    </p>

                    <div class="delete-order-preview">

                        <div class="delete-order-info">

                            <span class="delete-detail-label">
                                ORDER DETAILS
                            </span>

                            <strong class="delete-customer-name"
                                    id="delete-customer-name">
                            </strong>

                            <span class="delete-order-meta"
                                  id="delete-service">
                            </span>

                            <span class="delete-order-meta"
                                  id="delete-claim">
                            </span>

                            <span class="delete-order-meta"
                                  id="delete-status">
                            </span>

                        </div>

                        <div class="delete-amount">

                            <span>Total amount</span>

                            <strong id="delete-total">
                            </strong>

                        </div>

                    </div>

                    <div class="delete-warning">

                        <svg viewBox="0 0 24 24"
                             fill="none"
                             stroke="currentColor"
                             stroke-width="1.6"
                             stroke-linecap="round"
                             stroke-linejoin="round"
                             aria-hidden="true">

                            <path d="M12 3L2 21h20L12 3z"/>
                            <path d="M12 9v5M12 17v.1"/>

                        </svg>

                        <span>
                            This action is permanent and
                            cannot be undone.
                        </span>

                    </div>

                    <div class="delete-actions">

                        <button type="submit"
                                value="cancel"
                                class="delete-cancel"
                                autofocus>

                            Cancel

                        </button>

                        <button type="submit"
                                value="delete"
                                class="delete-confirm">

                            <svg viewBox="0 0 24 24"
                                 fill="none"
                                 stroke="currentColor"
                                 stroke-width="1.6"
                                 stroke-linecap="round"
                                 stroke-linejoin="round"
                                 aria-hidden="true">

                                <path d="M3 6h18"/>
                                <path d="M9 6V3h6v3"/>
                                <path d="M5 6l1 15h12l1-15"/>
                                <path d="M10 10v7M14 10v7"/>

                            </svg>

                            Delete order

                        </button>

                    </div>

                </div>

            </form>
        `;

        // Safely display actual database information.

        dialog.querySelector(
            '#delete-customer-name'
        ).textContent = order.customer_name;

        dialog.querySelector(
            '#delete-service'
        ).textContent =
            `${order.service_name} · ${
                Number(order.weight).toFixed(2)
            } kg`;

        dialog.querySelector(
            '#delete-claim'
        ).textContent =
            `Claim: ${order.claim_number}`;

        dialog.querySelector(
            '#delete-status'
        ).textContent =
            `Status: ${statusLabel(order.status)}`;

        dialog.querySelector(
            '#delete-total'
        ).textContent =
            currency(order.total_price);

        document.body.append(dialog);

        dialog.returnValue = 'cancel';

        dialog.addEventListener('close', () => {

            const confirmed =
                dialog.returnValue === 'delete';

            dialog.remove();

            resolve(confirmed);

        }, { once: true });

        dialog.addEventListener('cancel', event => {

            event.preventDefault();

            dialog.close('cancel');

        });

        dialog.showModal();

    });

}

// =========================================
// DELETE LAUNDRY ORDER
// =========================================

async function removeOrder(id) {

    if (currentUser.role !== 'owner') return;

    // Retrieve actual order details.
    const result = await api(`/api/orders/${id}`);

    const order = result.order;

    if (order.status !== 'received') {

        throw new Error(
            'Only received orders can be deleted.'
        );

    }

    // Display custom confirmation instead
    // of the browser confirmation popup.

    const confirmed = await confirmDeleteOrder(order);

    if (!confirmed) return;

    await api(
        `/api/orders/${id}`,
        'DELETE'
    );

    currentPage = 1;

    const refreshed = await loadOrders();

    message(
        'page-message',
        refreshed
            ? 'Laundry order deleted successfully.'
            : 'Order deleted. Please refresh the order list.',
        'success'
    );

}

// =========================================
// ORDER TABLE BUTTON EVENTS
// =========================================

$('orders-table-body').addEventListener(
    'click',
    async event => {

        const button = event.target.closest(
            'button[data-action]'
        );

        if (!button || actionBusy) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        actionBusy = true;
        button.disabled = true;

        try {

            if (action === 'view') {

                await showOrderDetails(id);

            } else if (action === 'edit' && canManage()) {

                const result = await api(
                    `/api/orders/${id}`
                );

                await openOrderForm(result.order);

            } else if (action === 'delete') {

                await removeOrder(id);

            }

        } catch (error) {

            message(
                'page-message',
                error.message,
                'error'
            );

        } finally {

            actionBusy = false;
            button.disabled = false;

        }

    }
);

// =========================================
// SIDEBAR AND LOGOUT
// =========================================

$('menu-toggle').addEventListener('click', () => {

    const opened = $('sidebar')
        .classList.toggle('is-open');

    $('menu-toggle').setAttribute(
        'aria-expanded',
        String(opened)
    );

});

document.addEventListener('keydown', event => {

    if (
        event.key === 'Escape' &&
        $('sidebar').classList.contains('is-open')
    ) {

        $('sidebar').classList.remove('is-open');

        $('menu-toggle').setAttribute(
            'aria-expanded',
            'false'
        );

        $('menu-toggle').focus();

    }

});

$('logout-button').addEventListener('click', async () => {

    $('logout-button').disabled = true;

    try {

        await api('/api/auth/logout', 'POST', {});

        window.location.replace('/');

    } catch (error) {

        message(
            'page-message',
            error.message,
            'error'
        );

    } finally {

        $('logout-button').disabled = false;

    }

});

// =========================================
// INITIALIZE ORDER MANAGEMENT PAGE
// =========================================

async function initialize() {

    setText(
        'current-date',
        formatDate(new Date())
    );

    message('page-message', 'Checking your account...');

    try {

        const result = await api('/api/auth/me');

        renderAccount(result.user);

        await loadOrders();

    } catch (error) {

        message(
            'page-message',
            error.message,
            'error'
        );

    }

}

initialize();