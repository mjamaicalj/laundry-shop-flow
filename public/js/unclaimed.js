// =========================================
// LAUNDRYSHOPFLOW — UNCLAIMED LAUNDRY
// =========================================

const $ = id => document.getElementById(id);

let currentPage = 1;
let hasMore = false;
let loading = false;

let activeFilters = {
    search: '',
    status: ''
};

const pickupLabels = {
    overdue: 'Overdue',
    on_schedule: 'On Schedule',
    unscheduled: 'No Schedule'
};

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

function formatDate(value, fallback = 'Not scheduled') {

    if (!value) return fallback;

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

function formatWaiting(hours) {

    if (hours === null || hours === undefined) {

        return 'Unavailable';

    }

    const total = Number(hours);

    if (!Number.isFinite(total) || total < 0) {

        return 'Unavailable';

    }

    if (total === 0) {

        return 'Less than 1 hour';

    }

    const days = Math.floor(total / 24);

    const remainingHours = total % 24;

    if (days > 0) {

        return `${days}d ${remainingHours}h`;

    }

    return `${remainingHours}h`;

}

function showMessage(message, type = '') {

    const element = $('page-message');

    element.textContent = message;

    element.className =
        `order-message ${type}`;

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
// RENDER ACCOUNT INFORMATION
// =========================================

function renderAccount(user) {

    window.syncWorkspaceNavigation?.(user);

    const role = user.role === 'owner'
        ? 'Owner'
        : 'Staff';

    setText('sidebar-name', user.full_name);

    setText('sidebar-role', role);

    setText(
        'workspace-label',
        `${role.toUpperCase()} WORKSPACE`
    );

    const initials = user.full_name

        .split(/\s+/)

        .slice(0, 2)

        .map(part => part.charAt(0))

        .join('')

        .toUpperCase();

    setText('user-avatar', initials);

}

// =========================================
// SUMMARY CARDS
// =========================================

function renderSummary(summary) {

    setText(
        'awaiting-pickup',
        summary.awaiting_pickup
    );

    setText(
        'overdue-pickups',
        summary.overdue_pickups
    );

    setText(
        'on-schedule',
        summary.on_schedule
    );

    setText(
        'unscheduled',
        summary.unscheduled
    );

}

// =========================================
// TABLE HELPERS
// =========================================

function createCell(value, className = '') {

    const cell = document.createElement('td');

    cell.textContent = value ?? '—';

    if (className) {

        cell.className = className;

    }

    return cell;

}

function createPickupBadge(status) {

    const allowedStatuses = [

        'overdue',
        'on_schedule',
        'unscheduled'

    ];

    const safeStatus = allowedStatuses.includes(status)
        ? status
        : 'unknown';

    const badge = document.createElement('span');

    badge.className =
        `pickup-badge pickup-${safeStatus}`;

    badge.textContent =
        pickupLabels[safeStatus] || 'Unknown';

    return badge;

}

// =========================================
// CREATE ACTION LINKS
// =========================================

function createActionLink(label, href, type) {

    const link = document.createElement('a');

    link.className = 'pickup-action';

    link.href = href;

    const icon = type === 'verify'

        ? `
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.7"
                 aria-hidden="true">

                <rect x="3" y="3" width="7" height="7" rx="1"/>
                <rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/>
                <path d="M14 14h3v3h-3zM21 14v7h-7"/>

            </svg>
        `

        : `
            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.7"
                 aria-hidden="true">

                <rect x="5" y="3" width="14" height="18" rx="2"/>
                <path d="M8 8h8M8 12h8M8 16h5"/>

            </svg>
        `;

    link.innerHTML = icon;

    const text = document.createElement('span');

    text.textContent = label;

    link.append(text);

    return link;

}

// =========================================
// RENDER UNCLAIMED ORDERS
// =========================================

function renderOrders(orders) {

    const body = $('unclaimed-table-body');

    body.replaceChildren();

    setText(

        'record-count',

        `${orders.length} records on this page`

    );

    if (orders.length === 0) {

        const row = document.createElement('tr');

        const cell = createCell(

            'No matching unclaimed laundry records found.',

            'empty-cell'

        );

        cell.colSpan = 9;

        row.append(cell);

        body.append(row);

        return;

    }

    for (const order of orders) {

        const row = document.createElement('tr');

        row.append(

            createCell(
                order.claim_number,
                'claim-cell'
            ),

            createCell(order.customer_name),

            createCell(order.service_name),

            createCell(
                formatDate(
                    order.ready_at,
                    'Unavailable'
                )
            ),

            createCell(
                formatDate(
                    order.expected_pickup_at
                )
            ),

            createCell(
                formatWaiting(order.waiting_hours),
                'waiting-cell'
            )

        );

        // PICKUP STATUS

        const statusCell = document.createElement('td');

        statusCell.append(

            createPickupBadge(order.pickup_status)

        );

        row.append(statusCell);

        // TOTAL AMOUNT

        row.append(

            createCell(

                currency(order.total_price),

                'amount-cell'

            )

        );

        // ACTION BUTTONS

        const actions = document.createElement('td');

        const wrapper = document.createElement('div');

        wrapper.className = 'pickup-actions';

        const claimNumber =
            encodeURIComponent(order.claim_number);

        wrapper.append(

            createActionLink(

                'Verify Claim',

                `/claim-lookup.html?claim_number=${claimNumber}`,

                'verify'

            ),

            createActionLink(

                'Claim Stub',

                `/claim-stub.html?id=${encodeURIComponent(order.id)}`,

                'stub'

            )

        );

        actions.append(wrapper);

        row.append(actions);

        body.append(row);

    }

}

// =========================================
// PAGINATION
// =========================================

function updatePagination() {

    setText(
        'page-label',
        `Page ${currentPage}`
    );

    $('previous-page').disabled =
        loading || currentPage <= 1;

    $('next-page').disabled =
        loading || !hasMore;

}

// =========================================
// LOADING STATE
// =========================================

function setLoading(value) {

    loading = value;

    $('refresh-button').disabled = value;

    $('search-button').disabled = value;

    $('clear-filters').disabled = value;

    $('search-input').disabled = value;

    $('pickup-filter').disabled = value;

    $('refresh-button').textContent = value

        ? 'Loading...'

        : 'Refresh Records';

    updatePagination();

}

// =========================================
// LOAD DATABASE RECORDS
// =========================================

async function loadOrders(targetPage = 1) {

    if (loading) return false;

    setLoading(true);

    showMessage('');

    try {

        const query = new URLSearchParams({

            search: activeFilters.search,

            status: activeFilters.status,

            page: String(targetPage)

        });

        const result = await requestApi(

            `/api/unclaimed?${query}`

        );

        renderSummary(result.summary);

        renderOrders(result.orders);

        currentPage = result.page;

        hasMore = result.hasMore;

        $('unclaimed-content').hidden = false;

        return true;

    } catch (error) {

        showMessage(

            error.name === 'TimeoutError'

                ? 'Request timed out. Please try again.'

                : error.message,

            'error'

        );

        return false;

    } finally {

        setLoading(false);

    }

}

// =========================================
// SEARCH AND FILTER EVENTS
// =========================================

$('filter-form').addEventListener(

    'submit',

    async event => {

        event.preventDefault();

        const previousFilters = activeFilters;

        activeFilters = {

            search: $('search-input').value.trim(),

            status: $('pickup-filter').value

        };

        const success = await loadOrders(1);

        if (!success) {

            activeFilters = previousFilters;

            $('search-input').value =
                previousFilters.search;

            $('pickup-filter').value =
                previousFilters.status;

        }

    }

);

$('clear-filters').addEventListener(

    'click',

    async () => {

        const previousFilters = activeFilters;

        $('filter-form').reset();

        activeFilters = {

            search: '',

            status: ''

        };

        const success = await loadOrders(1);

        if (!success) {

            activeFilters = previousFilters;

            $('search-input').value =
                previousFilters.search;

            $('pickup-filter').value =
                previousFilters.status;

        }

    }

);

$('refresh-button').addEventListener(

    'click',

    () => loadOrders(currentPage)

);

$('previous-page').addEventListener(

    'click',

    () => {

        if (currentPage > 1) {

            loadOrders(currentPage - 1);

        }

    }

);

$('next-page').addEventListener(

    'click',

    () => {

        if (hasMore) {

            loadOrders(currentPage + 1);

        }

    }

);

// =========================================
// MOBILE NAVIGATION
// =========================================

$('menu-toggle').addEventListener(

    'click',

    () => {

        const isOpen =
            $('sidebar').classList.toggle('open');

        $('menu-toggle').setAttribute(

            'aria-expanded',

            String(isOpen)

        );

    }

);

document.addEventListener(

    'keydown',

    event => {

        if (event.key === 'Escape') {

            $('sidebar').classList.remove('open');

            $('menu-toggle').setAttribute(
                'aria-expanded',
                'false'
            );

        }

    }

);

// =========================================
// SIGN OUT
// =========================================

$('logout-button').addEventListener(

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

            showMessage(error.message, 'error');

        }

    }

);

// =========================================
// INITIALIZATION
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

        renderAccount(user);

        setText(

            'current-date',

            new Intl.DateTimeFormat('en-PH', {

                month: 'long',

                day: 'numeric',

                year: 'numeric',

                timeZone: 'Asia/Manila'

            }).format(new Date())

        );

        $('refresh-button').hidden = false;

        await loadOrders();

    } catch (error) {

        showMessage(error.message, 'error');

    }

}

initialize();