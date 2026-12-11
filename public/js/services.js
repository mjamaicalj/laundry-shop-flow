// =========================================
// LAUNDRYSHOPFLOW — SERVICES & PRICING
// =========================================

const $ = id => document.getElementById(id);

const serviceDialog = $('service-dialog');

const availabilityDialog = $('availability-dialog');

const serviceForm = $('service-form');

let currentUser = null;
let editingService = null;
let services = [];
let loading = false;
let saving = false;
let actionBusy = false;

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

function message(id, text = '', type = '') {

    const element = $(id);

    element.textContent = text;

    element.className = `order-message ${type}`;

}

function currency(value) {

    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(Number(value));

}

function createCell(value) {

    const cell = document.createElement('td');

    cell.textContent = value ?? '—';

    return cell;

}

// =========================================
// REST API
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

    if (response.status === 401) {

        window.location.replace('/');

        throw new Error('Your session has expired.');

    }

    const result = await response.json();

    if (!response.ok || !result.success) {

        throw new Error(
            result.message || 'Request failed.'
        );

    }

    return result;

}

// =========================================
// AUTHENTICATED OWNER
// =========================================

function renderAccount(user) {
    window.syncWorkspaceNavigation?.(user);

    currentUser = user;

    const initials = user.full_name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0].toUpperCase())
        .join('');

    setText('sidebar-name', user.full_name);

    setText('user-avatar', initials);

    $('new-service').hidden = false;

}

// =========================================
// SOFT ELEVATED ACTION BUTTONS
// =========================================

function actionButton(label, action, id, danger = false) {

    const button = document.createElement('button');

    const icons = {

        edit: `
            <path d="m15 5 4 4"/>
            <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4
                     L8 20l-5 1z"/>
        `,

        deactivate: `
            <circle cx="12" cy="12" r="9"/>
            <path d="M10 8v8M14 8v8"/>
        `,

        activate: `
            <circle cx="12" cy="12" r="9"/>
            <path d="m8 12 3 3 5-6"/>
        `

    };

    button.type = 'button';

    button.className =
        `order-action${
            danger ? ' danger' : ''
        }${
            action === 'activate' ? ' action-status' : ''
        }`;

    button.dataset.action = action;

    button.dataset.id = id;

    button.title = label;

    button.setAttribute('aria-label', label);

    button.innerHTML = `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            ${icons[action] || ''}

        </svg>
    `;

    const text = document.createElement('span');

    text.textContent = label;

    button.append(text);

    return button;

}

// =========================================
// RENDER SUMMARY
// =========================================

function renderSummary(summary) {

    setText('total-services', summary.total_services);

    setText('active-services', summary.active_services);

    setText('inactive-services', summary.inactive_services);

}

// =========================================
// RENDER SERVICES
// =========================================

function renderServices(records) {

    const body = $('services-table-body');

    body.replaceChildren();

    setText(
        'record-count',
        `${records.length} records`
    );

    if (records.length === 0) {

        const row = document.createElement('tr');

        const cell = createCell(
            'No matching laundry services found.'
        );

        cell.colSpan = 5;

        cell.className = 'empty-cell';

        row.append(cell);

        body.append(row);

        return;

    }

    for (const service of records) {

        const row = document.createElement('tr');

        row.append(

            createCell(service.name),

            createCell(
                service.description || 'No description'
            ),

            createCell(
                `${currency(service.rate_per_kg)}/kg`
            )

        );

        const statusCell = document.createElement('td');

        const statusBadge = document.createElement('span');

        statusBadge.className =
            `service-status ${
                service.is_active ? 'active' : 'inactive'
            }`;

        statusBadge.textContent =
            service.is_active ? 'Active' : 'Inactive';

        statusCell.append(statusBadge);

        row.append(statusCell);

        const actions = document.createElement('td');

        const wrapper = document.createElement('div');

        wrapper.className = 'order-actions';

        wrapper.append(
            actionButton('Edit', 'edit', service.id)
        );

        if (service.is_active) {

            wrapper.append(

                actionButton(
                    'Deactivate',
                    'deactivate',
                    service.id,
                    true
                )

            );

        } else {

            wrapper.append(

                actionButton(
                    'Activate',
                    'activate',
                    service.id
                )

            );

        }

        actions.append(wrapper);

        row.append(actions);

        body.append(row);

    }

}

// =========================================
// LOAD SERVICES FROM DATABASE
// =========================================

async function loadServices() {

    if (loading) return false;

    loading = true;

    message('page-message', 'Loading laundry services...');

    try {

        const query = new URLSearchParams(filters);

        const result = await api(
            `/api/services/manage?${query.toString()}`
        );

        services = result.services;

        renderSummary(result.summary);

        renderServices(services);

        $('services-content').hidden = false;

        message('page-message');

        return true;

    } catch (error) {

        message(
            'page-message',
            error.message,
            'error'
        );

        return false;

    } finally {

        loading = false;

    }

}

// =========================================
// SEARCH AND FILTER SERVICES
// =========================================

$('filter-form').addEventListener('submit', event => {

    event.preventDefault();

    if (loading || saving || actionBusy) return;

    filters.search = $('service-search').value.trim();

    filters.status = $('availability-filter').value;

    loadServices();

});

$('clear-filters').addEventListener('click', () => {

    if (loading || saving || actionBusy) return;

    $('filter-form').reset();

    filters.search = '';

    filters.status = '';

    loadServices();

});

// =========================================
// PRICE PREVIEW
// =========================================

function updateRatePreview() {

    const rate = Number($('service-rate').value);

    if (
        !Number.isFinite(rate) ||
        rate <= 0 ||
        rate > 100000
    ) {

        setText('rate-preview', '₱0.00');

        return;

    }

    setText('rate-preview', currency(rate));

}

$('service-rate').addEventListener(
    'input',
    updateRatePreview
);

// =========================================
// CREATE / EDIT SERVICE FORM
// =========================================

function openServiceForm(service = null) {

    if (currentUser?.role !== 'owner') return;

    editingService = service;

    serviceForm.reset();

    message('form-message');

    if (service) {

        setText('form-title', 'Edit Service');

        setText('save-service', 'Save Changes');

        $('service-name').value =
            service.name;

        $('service-description').value =
            service.description || '';

        $('service-rate').value =
            service.rate_per_kg;

    } else {

        setText('form-title', 'New Service');

        setText('save-service', 'Create Service');

    }

    updateRatePreview();

    serviceDialog.showModal();

}

$('new-service').addEventListener('click', () => {

    if (!saving && !actionBusy && !loading) {

        openServiceForm();

    }

});

// =========================================
// FORM VALIDATION
// =========================================

function validateForm(data) {

    const name = data.name.trim();

    const description = data.description.trim();

    const rawRate = data.rate_per_kg.trim();

    const rate = Number(rawRate);

    if (name.length < 2 || name.length > 150) {

        throw new Error(
            'Service name must contain 2 to 150 characters.'
        );

    }

    if (description.length > 1000) {

        throw new Error(
            'Description cannot exceed 1000 characters.'
        );

    }

    if (
        !/^\d+(\.\d{1,2})?$/.test(rawRate) ||
        !Number.isFinite(rate) ||
        rate <= 0 ||
        rate > 100000
    ) {

        throw new Error(
            'Enter a valid positive service rate.'
        );

    }

    return {

        name,

        description,

        rate_per_kg: rawRate

    };

}

// =========================================
// SAVE SERVICE
// =========================================

serviceForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (saving) return;

    saving = true;

    $('save-service').disabled = true;

    $('cancel-service').disabled = true;

    $('close-service').disabled = true;

    try {

        const rawData = Object.fromEntries(
            new FormData(serviceForm)
        );

        const data = validateForm(rawData);

        const endpoint = editingService
            ? `/api/services/${editingService.id}`
            : '/api/services';

        const method = editingService ? 'PUT' : 'POST';

        message('form-message', 'Saving laundry service...');

        const result = await api(
            endpoint,
            method,
            data
        );

        serviceDialog.close();

        $('filter-form').reset();

        filters.search = '';

        filters.status = '';

        const refreshed = await loadServices();

        message(

            'page-message',

            refreshed
                ? result.message
                : `${result.message} Please refresh the page.`,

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

        $('save-service').disabled = false;

        $('cancel-service').disabled = false;

        $('close-service').disabled = false;

    }

});

function closeServiceForm() {

    if (!saving) {

        serviceDialog.close();

    }

}

$('cancel-service').addEventListener(
    'click',
    closeServiceForm
);

$('close-service').addEventListener(
    'click',
    closeServiceForm
);

serviceDialog.addEventListener('cancel', event => {

    if (saving) {

        event.preventDefault();

    }

});

// =========================================
// CUSTOM AVAILABILITY CONFIRMATION
// =========================================

function confirmAvailability(service) {

    return new Promise(resolve => {

        const activating = !service.is_active;

        setText(

            'availability-title',

            activating
                ? 'Activate service'
                : 'Deactivate service'

        );

        setText(

            'availability-description',

            activating
                ? 'Make this laundry service available for new orders?'
                : 'Remove this service from the available order options?'

        );

        setText(
            'availability-name',
            service.name
        );

        setText(

            'availability-current',

            `Current status: ${
                service.is_active ? 'Active' : 'Inactive'
            }`

        );

        setText(
            'availability-rate',
            currency(service.rate_per_kg)
        );

        setText(

            'availability-note',

            activating
                ? 'Customers and staff can use this service for new orders.'
                : 'Existing orders will remain unchanged. You may activate this service again at any time.'

        );

        const confirmButton = $('confirm-availability');

        confirmButton.textContent = activating
            ? 'Activate Service'
            : 'Deactivate Service';

        confirmButton.classList.toggle(
            'activate-confirm',
            activating
        );

        availabilityDialog.returnValue = 'cancel';

        availabilityDialog.addEventListener(

            'close',

            () => {

                resolve(
                    availabilityDialog.returnValue ===
                    'confirm'
                );

            },

            { once: true }

        );

        availabilityDialog.showModal();

    });

}

availabilityDialog.addEventListener('cancel', event => {

    event.preventDefault();

    availabilityDialog.close('cancel');

});

// =========================================
// ACTIVATE / DEACTIVATE SERVICE
// =========================================

async function changeAvailability(service) {

    if (currentUser?.role !== 'owner') return;

    const confirmed = await confirmAvailability(service);

    if (!confirmed) return;

    const result = await api(

        `/api/services/${service.id}/availability`,

        'PATCH',

        {
            is_active: !service.is_active
        }

    );

    const refreshed = await loadServices();

    message(

        'page-message',

        refreshed
            ? result.message
            : `${result.message} Please refresh the page.`,

        'success'

    );

}

// =========================================
// TABLE ACTION BUTTONS
// =========================================

$('services-table-body').addEventListener(

    'click',

    async event => {

        const button = event.target.closest(
            'button[data-action]'
        );

        if (
            !button ||
            actionBusy ||
            saving ||
            loading ||
            currentUser?.role !== 'owner'
        ) {

            return;

        }

        const service = services.find(

            item => String(item.id) === button.dataset.id

        );

        if (!service) return;

        actionBusy = true;

        button.disabled = true;

        try {

            if (button.dataset.action === 'edit') {

                openServiceForm(service);

            } else if (

                ['activate', 'deactivate'].includes(
                    button.dataset.action
                )

            ) {

                await changeAvailability(service);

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
// INITIALIZE SERVICES PAGE
// =========================================

async function initialize() {

    setText(

        'current-date',

        new Intl.DateTimeFormat('en-PH', {

            month: 'short',

            day: 'numeric',

            year: 'numeric',

            timeZone: 'Asia/Manila'

        }).format(new Date())

    );

    message('page-message', 'Checking your account...');

    try {

        const result = await api('/api/auth/me');

        if (result.user.role !== 'owner') {

            window.location.replace('/dashboard.html');

            return;

        }

        renderAccount(result.user);

        await loadServices();

    } catch (error) {

        message(
            'page-message',
            error.message,
            'error'
        );

    }

}

initialize();