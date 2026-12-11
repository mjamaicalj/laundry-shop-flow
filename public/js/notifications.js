const $ = (id) => document.getElementById(id);

let notifications = [];
let loading = false;

let activeFilters = {
    search: '',
    status: ''
};

const allowedStatuses = [
    'pending',
    'sending',
    'accepted',
    'failed',
    'skipped'
];

// =========================================
// API REQUEST HELPER
// =========================================

async function requestApi(path, options = {}) {

    const response = await fetch(path, {
        ...options,
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(30000)
    });

    if (response.status === 401) {
        window.location.replace('/');
        throw new Error('Your session has expired.');
    }

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error('Invalid server response.');
    }

    if (!response.ok || !data.success) {
        throw new Error(
            data.message || 'Unable to complete the request.'
        );
    }

    return data;
}

// =========================================
// DISPLAY HELPERS
// =========================================

function showMessage(message, isError = false) {

    const element = $('page-message');

    element.textContent = message;
    element.classList.toggle('error', isError);
    element.hidden = !message;
}

function formatDate(value) {

    if (!value) {
        return 'Not available';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Not available';
    }

    return new Intl.DateTimeFormat('en-PH', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    }).format(date);
}

function capitalize(value) {

    const text = String(value || '');

    return text.charAt(0).toUpperCase() +
        text.slice(1);
}

function createCell(value) {

    const cell = document.createElement('td');

    cell.textContent = value ?? 'Not available';

    return cell;
}

function createStatusBadge(status) {

    const badge = document.createElement('span');

    badge.className = 'notification-status';

    if (allowedStatuses.includes(status)) {
        badge.classList.add(status);
    }

    badge.textContent = capitalize(status);

    return badge;
}

// =========================================
// ACCOUNT AND SIDEBAR
// =========================================

function renderAccount(user) {

    window.syncWorkspaceNavigation?.(user);

    const name = $('sidebar-name');

    if (name) {
        name.textContent = user.full_name;
    }

    const role = $('sidebar-role');

    if (role) {
        role.textContent = 'Owner';
    }

    const avatar = $('sidebar-avatar');

    if (avatar) {

        avatar.textContent = user.full_name
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map(word => word[0])
            .join('')
            .toUpperCase();
    }

    document.querySelectorAll(
        '.sidebar-navigation a'
    ).forEach(link => {

        link.classList.remove('active');
        link.removeAttribute('aria-current');

    });

    const navigation =
        $('notifications-navigation');

    if (navigation) {

        navigation.hidden = false;

        navigation.classList.add('active');

        navigation.setAttribute(
            'aria-current',
            'page'
        );
    }
}

// =========================================
// SUMMARY CARDS
// =========================================

function renderSummary(summary) {

    $('total-notifications').textContent =
        summary.total_notifications ?? 0;

    $('accepted-count').textContent =
        summary.accepted ?? 0;

    $('failed-count').textContent =
        summary.failed ?? 0;

    $('skipped-count').textContent =
        summary.skipped ?? 0;

    $('processing-count').textContent =
        summary.processing ?? 0;
}

// =========================================
// NOTIFICATION HISTORY TABLE
// =========================================

function renderNotifications(records) {

    const tbody =
        $('notifications-table-body');

    tbody.replaceChildren();

    $('record-count').textContent =
        `${records.length} record(s) shown`;

    if (records.length === 0) {

        const row = document.createElement('tr');

        const cell = document.createElement('td');

        cell.colSpan = 8;

        cell.className = 'notification-empty';

        cell.textContent =
            'No matching notification records found.';

        row.append(cell);

        tbody.append(row);

        return;
    }

    records.forEach(record => {

        const row = document.createElement('tr');

        row.append(
            createCell(record.claim_number),
            createCell(record.customer_name),
            createCell('Ready for Pickup')
        );

        const statusCell =
            document.createElement('td');

        statusCell.append(
            createStatusBadge(record.status)
        );

        row.append(
            statusCell,
            createCell(capitalize(record.email_mode)),
            createCell(record.attempts),
            createCell(formatDate(record.created_at))
        );

        const actionCell =
            document.createElement('td');

        const button =
            document.createElement('button');

        button.type = 'button';

        button.className =
            'notification-details-button';

        button.textContent = 'View Details';

        button.addEventListener('click', () => {
            openDetails(record);
        });

        actionCell.append(button);

        row.append(actionCell);

        tbody.append(row);
    });
}

// =========================================
// NOTIFICATION DETAILS
// =========================================

function openDetails(record) {

    const details = $('notification-details');

    details.replaceChildren();

    const fields = [

        ['Claim Number', record.claim_number],

        ['Customer', record.customer_name],

        ['Notification', 'Ready for Pickup'],

        ['Status', capitalize(record.status)],

        ['Provider', record.provider],

        ['Provider Reference',
            record.provider_id || 'Not available'],

        ['Email Mode', capitalize(record.email_mode)],

        ['Sending Attempts', record.attempts],

        ['Created At', formatDate(record.created_at)],

        ['Last Attempt',
            formatDate(record.last_attempt_at)],

        ['Accepted At',
            formatDate(record.accepted_at)],

        ['Remarks',
            record.error_message || 'No remarks']

    ];

    fields.forEach(([label, value]) => {

        const row = document.createElement('div');

        row.className =
            'notification-detail-row';

        const term = document.createElement('dt');

        term.textContent = label;

        const description =
            document.createElement('dd');

        description.textContent =
            value ?? 'Not available';

        row.append(term, description);

        details.append(row);
    });

    $('notification-dialog').showModal();
}

// =========================================
// LOAD NOTIFICATION HISTORY
// =========================================

async function loadNotifications(
    filters = activeFilters
) {

    if (loading) {
        return;
    }

    loading = true;

    $('refresh-button').disabled = true;

    showMessage('Loading notification history...');

    try {

        const params = new URLSearchParams({
            search: filters.search,
            status: filters.status
        });

        const data = await requestApi(
            `/api/notifications?${params.toString()}`
        );

        notifications = data.notifications;

        activeFilters = { ...filters };

        renderSummary(data.summary);

        renderNotifications(notifications);

        $('notification-workspace').hidden = false;

        showMessage('');

    } catch (error) {

        showMessage(error.message, true);

    } finally {

        loading = false;

        $('refresh-button').disabled = false;
    }
}

// =========================================
// FILTER EVENTS
// =========================================

$('filter-form').addEventListener(
    'submit',
    async event => {

        event.preventDefault();

        await loadNotifications({

            search: $('search-input').value.trim(),

            status: $('status-filter').value

        });
    }
);

$('clear-filters').addEventListener(
    'click',
    async () => {

        $('filter-form').reset();

        await loadNotifications({
            search: '',
            status: ''
        });
    }
);

$('refresh-button').addEventListener(
    'click',
    () => loadNotifications()
);

// =========================================
// DIALOG EVENTS
// =========================================

$('close-details').addEventListener(
    'click',
    () => $('notification-dialog').close()
);

$('done-details').addEventListener(
    'click',
    () => $('notification-dialog').close()
);

// =========================================
// MOBILE NAVIGATION
// =========================================

const sidebar =
    document.querySelector('.sidebar');

$('menu-toggle').addEventListener('click', () => {

    if (!sidebar) {
        return;
    }

    const isOpen = sidebar.classList.toggle(
        'notifications-open'
    );

    $('menu-toggle').setAttribute(
        'aria-expanded',
        String(isOpen)
    );
});

document.addEventListener('keydown', event => {

    if (event.key === 'Escape') {

        sidebar?.classList.remove(
            'notifications-open'
        );

        $('menu-toggle').setAttribute(
            'aria-expanded',
            'false'
        );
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

            window.location.replace('/');

        } catch (error) {

            showMessage(error.message, true);
        }
    }
);

// =========================================
// INITIALIZE OWNER WORKSPACE
// =========================================

async function initialize() {

    showMessage('Loading notification history...');

    try {

        const account = await requestApi('/api/auth/me');

        if (account.user.role !== 'owner') {

            window.location.replace('/dashboard.html');

            return;
        }

        renderAccount(account.user);

        const dateElement = $('current-date');

        if (dateElement) {

            dateElement.textContent =
                new Intl.DateTimeFormat('en-PH', {
                    timeZone: 'Asia/Manila',
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                }).format(new Date());
        }

        await loadNotifications({
            search: '',
            status: ''
        });

    } catch (error) {

        console.error(
            'Notification initialization failed:',
            error
        );

        showMessage(
            error.message || 'Unable to load notifications.',
            true
        );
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