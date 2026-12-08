const $ = id => document.getElementById(id);

let loadingOperations = false;


// =========================================
// API REQUEST
// =========================================

async function requestApi(path, options = {}) {

    const response = await fetch(path, {

        ...options,

        credentials: 'same-origin',
        cache: 'no-store',

        signal: AbortSignal.timeout(30000),

        headers: {
            Accept: 'application/json',

            ...(options.body
                ? { 'Content-Type': 'application/json' }
                : {}),

            ...options.headers
        }
    });

    const result = await response.json();

    if (!response.ok || result.success === false) {

        const error = new Error(
            result.message || 'Request failed.'
        );

        error.status = response.status;

        throw error;
    }

    return result;
}


// =========================================
// HELPERS
// =========================================

function setText(id, value) {

    const element = $(id);

    if (element) {
        element.textContent = value;
    }
}

function showMessage(message = '', type = '') {

    const element = $('operations-message');

    element.textContent = message;

    element.className = [
        'order-message',
        type
    ].filter(Boolean).join(' ');
}

function handleError(error) {

    if (error.status === 401) {

        window.location.replace('/');
        return;
    }

    if (error.status === 403) {

        window.location.replace('/dashboard.html');
        return;
    }

    showMessage(
        error.name === 'TimeoutError'
            ? 'Request timed out. Please try again.'
            : error.message,
        'error'
    );
}

function formatDate(value) {

    if (!value) return '-';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '-';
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


// =========================================
// STAFF ACCOUNT
// =========================================

function renderAccount(user) {

    window.syncWorkspaceNavigation?.(user);

    const initials = user.full_name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join('');

    setText('sidebar-name', user.full_name);

    setText('user-avatar', initials);

    const accountRole = document.querySelector(
        '.sidebar-account-info small'
    );

    if (accountRole) {
        accountRole.textContent = 'Staff';
    }

    const workspaceLabel = document.querySelector(
        '.workspace-label'
    );

    if (workspaceLabel) {
        workspaceLabel.textContent = 'STAFF WORKSPACE';
    }

    const navigation = document.querySelector(
        '.sidebar-navigation'
    );

    if (navigation) {

        navigation.querySelectorAll('a')
            .forEach(link => {

                link.classList.remove('active');

                link.removeAttribute('aria-current');

                const path = new URL(
                    link.href
                ).pathname;

                if (
                    path === '/dashboard.html' ||
                    path === '/staff-dashboard.html'
                ) {

                    link.href = '/staff-dashboard.html';

                    link.classList.add('active');

                    link.setAttribute(
                        'aria-current',
                        'page'
                    );
                }
            });
    }

    const firstName = user.full_name
        .trim()
        .split(/\s+/)[0];

    setText(
        'staff-welcome',
        `Welcome, ${firstName}. Manage and monitor daily laundry operations.`
    );
}


// =========================================
// OPERATIONAL STATISTICS
// =========================================

function renderSummary(summary) {

    const fields = {

        'received-today':
            summary.received_today,

        'processing-orders':
            summary.in_progress,

        'ready-for-pickup':
            summary.ready_for_pickup,

        'claimed-today':
            summary.claimed_today,

        'stage-received':
            summary.received,

        'stage-washing':
            summary.washing,

        'stage-drying':
            summary.drying,

        'stage-folding':
            summary.folding,

        'stage-ready':
            summary.ready,

        'stage-claimed':
            summary.claimed,

        'overdue-pickups':
            summary.overdue_pickups
    };

    Object.entries(fields).forEach(
        ([id, value]) => {

            setText(id, value ?? 0);
        }
    );
}


// =========================================
// RECENT ORDERS
// =========================================

function createCell(value) {

    const cell = document.createElement('td');

    cell.textContent = value ?? '-';

    return cell;
}

function createStatusBadge(status) {

    const allowedStatuses = [
        'received',
        'washing',
        'drying',
        'folding',
        'ready',
        'claimed'
    ];

    const badge = document.createElement('span');

    badge.className = 'operation-status';

    if (allowedStatuses.includes(status)) {

        badge.classList.add(status);

        badge.textContent =
            status.charAt(0).toUpperCase() +
            status.slice(1);

    } else {

        badge.textContent = 'Unknown';
    }

    return badge;
}

function renderOrders(orders) {

    const tbody = $('operations-table-body');

    tbody.replaceChildren();

    if (!orders.length) {

        const row = document.createElement('tr');

        const cell = createCell(
            'No laundry orders found.'
        );

        cell.colSpan = 6;

        cell.className = 'empty-cell';

        row.appendChild(cell);

        tbody.appendChild(row);

        return;
    }

    orders.forEach(order => {

        const row = document.createElement('tr');

        row.appendChild(
            createCell(order.claim_number)
        );

        row.appendChild(
            createCell(order.customer_name)
        );

        row.appendChild(
            createCell(order.service_name)
        );

        row.appendChild(
            createCell(`${order.weight} kg`)
        );

        const statusCell =
            document.createElement('td');

        statusCell.appendChild(
            createStatusBadge(order.status)
        );

        row.appendChild(statusCell);

        row.appendChild(
            createCell(
                formatDate(order.created_at)
            )
        );

        tbody.appendChild(row);
    });
}


// =========================================
// LOAD DASHBOARD
// =========================================

async function loadOperations() {

    if (loadingOperations) return;

    loadingOperations = true;

    const button = $('refresh-operations');

    button.disabled = true;

    button.textContent = 'Refreshing...';

    showMessage(
        'Loading operational statistics...'
    );

    try {

        const result = await requestApi(
            '/api/staff-operations'
        );

        renderSummary(result.summary);

        renderOrders(result.recent_orders);

        $('operations-content').hidden = false;

        showMessage();

    } catch (error) {

        handleError(error);

    } finally {

        loadingOperations = false;

        button.disabled = false;

        button.textContent = 'Refresh Dashboard';
    }
}


// =========================================
// LOGOUT
// =========================================

async function logout() {

    const button = $('logout-button');

    button.disabled = true;

    try {

        await requestApi(
            '/api/auth/logout',
            {
                method: 'POST',
                body: JSON.stringify({})
            }
        );

        window.syncWorkspaceNavigation?.(null);

        window.location.replace('/');

    } catch (error) {

        handleError(error);

    } finally {

        button.disabled = false;
    }
}


// =========================================
// INITIALIZE
// =========================================

async function initialize() {

    const dateLabel = new Intl.DateTimeFormat(
        'en-PH',
        {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'Asia/Manila'
        }
    ).format(new Date());

    setText('current-date', dateLabel);

    try {

        const result = await requestApi(
            '/api/auth/me'
        );

        if (result.user.role !== 'staff') {

            window.location.replace(
                '/dashboard.html'
            );

            return;
        }

        renderAccount(result.user);

        $('refresh-operations').addEventListener(
            'click',
            loadOperations
        );

        $('logout-button')?.addEventListener(
            'click',
            logout
        );

        await loadOperations();

    } catch (error) {

        handleError(error);
    }
}

if (document.readyState === 'loading') {

    document.addEventListener(
        'DOMContentLoaded',
        initialize,
        { once: true }
    );

} else {

    initialize();
}