const $ = id => document.getElementById(id);

let editingStaff = null;
let selectedStaff = null;

let savingStaff = false;
let changingAvailability = false;

let latestRequest = 0;


// =========================================
// API REQUEST HELPER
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
// MESSAGE AND ACCOUNT HELPERS
// =========================================

function showMessage(id, message = '', type = '') {

    const element = $(id);

    element.textContent = message;

    element.className = [
        'order-message',
        type
    ].filter(Boolean).join(' ');
}

function renderAccount(user) {

    window.syncWorkspaceNavigation?.(user);

    const name = $('sidebar-name');
    const role = $('profile-role');
    const avatar = $('user-avatar');

    if (name) name.textContent = user.full_name;
    if (role) role.textContent = 'Owner';

    if (avatar) {

        avatar.textContent = user.full_name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word.charAt(0).toUpperCase())
            .join('');
    }
}

function handleError(error, messageId = 'page-message') {

    if (error.status === 401) {

        window.location.replace('/?account=login');
        return;
    }

    if (error.status === 403) {

        window.location.replace('/dashboard.html');
        return;
    }

    showMessage(
        messageId,
        error.name === 'TimeoutError'
            ? 'Request timed out. Please try again.'
            : error.message,
        'error'
    );
}


// =========================================
// STAFF SUMMARY AND TABLE
// =========================================

function renderSummary(summary) {

    $('total-staff').textContent =
        summary.total_staff ?? 0;

    $('active-staff').textContent =
        summary.active_staff ?? 0;

    $('inactive-staff').textContent =
        summary.inactive_staff ?? 0;
}

function createCell(value) {

    const cell = document.createElement('td');

    cell.textContent = value ?? '-';

    return cell;
}

function createStatusBadge(isActive) {

    const badge = document.createElement('span');

    badge.className = isActive
        ? 'service-status active'
        : 'service-status inactive';

    badge.textContent = isActive
        ? 'Active'
        : 'Inactive';

    return badge;
}

function createActionButton(label, type, callback) {

    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'order-secondary';

    if (type === 'deactivate') {
        button.classList.add('staff-deactivate');
    }

    const icons = {

        edit: `
            <path d="m16 3 5 5M4 20l5-1L21 7l-5-5L4 14Z"/>
        `,

        activate: `
            <circle cx="12" cy="12" r="9"/>
            <path d="m8 12 3 3 5-6"/>
        `,

        deactivate: `
            <circle cx="12" cy="12" r="9"/>
            <path d="M10 8v8M14 8v8"/>
        `
    };

    // SVG markup is fixed application content.

    button.innerHTML = `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.7"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">
            ${icons[type]}
        </svg>
    `;

    const text = document.createElement('span');

    text.textContent = label;

    button.appendChild(text);

    button.addEventListener('click', callback);

    return button;
}

function renderStaff(staff) {

    const tbody = $('staff-table-body');

    tbody.replaceChildren();

    $('record-count').textContent =
        `${staff.length} ${staff.length === 1
            ? 'record'
            : 'records'}`;

    if (!staff.length) {

        const row = document.createElement('tr');
        const cell = createCell('No staff accounts found.');

        cell.colSpan = 5;
        cell.className = 'empty-cell';

        row.appendChild(cell);
        tbody.appendChild(row);

        return;
    }

    staff.forEach(member => {

        const row = document.createElement('tr');

        row.appendChild(
            createCell(member.full_name)
        );

        row.appendChild(
            createCell(member.email)
        );

        row.appendChild(
            createCell(member.phone || '-')
        );

        const statusCell = document.createElement('td');

        statusCell.appendChild(
            createStatusBadge(member.is_active)
        );

        row.appendChild(statusCell);

        const actionCell = document.createElement('td');

        const actions = document.createElement('div');

        actions.className = 'staff-actions';

        actions.appendChild(
            createActionButton(
                'Edit',
                'edit',
                () => openStaffForm(member)
            )
        );

        actions.appendChild(
            createActionButton(
                member.is_active
                    ? 'Deactivate'
                    : 'Activate',

                member.is_active
                    ? 'deactivate'
                    : 'activate',

                () => openAvailabilityDialog(member)
            )
        );

        actionCell.appendChild(actions);
        row.appendChild(actionCell);

        tbody.appendChild(row);
    });
}

async function loadStaff() {

    const requestId = ++latestRequest;

    const params = new URLSearchParams({
        search: $('staff-search').value.trim(),
        status: $('status-filter').value
    });

    showMessage(
        'page-message',
        'Loading staff accounts...'
    );

    try {

        const result = await requestApi(
            `/api/staff?${params.toString()}`
        );

        if (requestId !== latestRequest) return false;

        renderSummary(result.summary);
        renderStaff(result.staff);

        $('staff-content').hidden = false;
        $('new-staff').hidden = false;

        showMessage('page-message');

        return true;

    } catch (error) {

        if (requestId === latestRequest) {
            handleError(error);
        }

        return false;
    }
}


// =========================================
// CREATE / EDIT STAFF
// =========================================

function resetPasswordVisibility() {

    $('staff-password').type = 'password';

    $('toggle-password').setAttribute(
        'aria-label',
        'Show password'
    );

    $('toggle-password').setAttribute(
        'aria-pressed',
        'false'
    );
}

function openStaffForm(member = null) {

    editingStaff = member;

    $('staff-form').reset();

    resetPasswordVisibility();

    showMessage('form-message');

    $('form-title').textContent = member
        ? 'Edit Staff'
        : 'New Staff';

    $('save-staff').textContent = member
        ? 'Save Changes'
        : 'Create Staff';

    $('password-field').hidden = Boolean(member);

    $('staff-password').required = !member;
    $('staff-password').disabled = Boolean(member);

    if (member) {

        $('staff-name').value = member.full_name;
        $('staff-email').value = member.email;
        $('staff-phone').value = member.phone || '';
    }

    $('staff-dialog').showModal();
}

function closeStaffForm() {

    if (!savingStaff) {
        $('staff-dialog').close();
    }
}

async function saveStaff(event) {

    event.preventDefault();

    if (savingStaff) return;

    const member = editingStaff;

    const payload = {

        full_name: $('staff-name').value.trim(),

        email: $('staff-email').value.trim(),

        phone: $('staff-phone').value.trim()
    };

    if (!member) {
        payload.password = $('staff-password').value;
    }

    savingStaff = true;

    const button = $('save-staff');

    button.disabled = true;
    button.textContent = 'Saving...';

    showMessage('form-message');

    try {

        const result = await requestApi(

            member
                ? `/api/staff/${member.id}`
                : '/api/staff',

            {
                method: member ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            }
        );

        $('staff-dialog').close();

        const refreshed = await loadStaff();

        if (refreshed) {

            showMessage(
                'page-message',
                result.message,
                'success'
            );

        } else {

            showMessage(
                'page-message',
                'Account saved, but the list could not be refreshed. Please reload the page.',
                'error'
            );
        }

    } catch (error) {

        handleError(error, 'form-message');

    } finally {

        savingStaff = false;

        button.disabled = false;

        button.textContent = member
            ? 'Save Changes'
            : 'Create Staff';
    }
}


// =========================================
// ACTIVATE / DEACTIVATE STAFF
// =========================================

function openAvailabilityDialog(member) {

    selectedStaff = member;

    const activate = !member.is_active;

    $('availability-title').textContent = activate
        ? 'Activate Staff'
        : 'Deactivate Staff';

    $('availability-description').textContent = activate
        ? 'This staff member will regain access to the system.'
        : 'This staff member will no longer be able to access protected system features.';

    $('availability-name').textContent =
        member.full_name;

    $('availability-email').textContent =
        member.email;

    const button = $('confirm-availability');

    button.textContent = activate
        ? 'Activate'
        : 'Deactivate';

    button.classList.toggle(
        'activate-confirm',
        activate
    );

    showMessage('availability-message');

    $('availability-dialog').showModal();
}

function closeAvailabilityDialog() {

    if (!changingAvailability) {
        $('availability-dialog').close();
    }
}

async function updateAvailability(event) {

    event.preventDefault();

    if (!selectedStaff || changingAvailability) {
        return;
    }

    const member = selectedStaff;

    const activate = !member.is_active;

    changingAvailability = true;

    const button = $('confirm-availability');

    button.disabled = true;
    button.textContent = 'Updating...';

    showMessage('availability-message');

    try {

        const result = await requestApi(
            `/api/staff/${member.id}/availability`,
            {
                method: 'PATCH',

                body: JSON.stringify({
                    is_active: activate
                })
            }
        );

        $('availability-dialog').close();

        const refreshed = await loadStaff();

        showMessage(
            'page-message',

            refreshed
                ? result.message
                : 'Account status updated. Please reload the page.',

            refreshed ? 'success' : 'error'
        );

    } catch (error) {

        handleError(
            error,
            'availability-message'
        );

    } finally {

        changingAvailability = false;

        button.disabled = false;

        button.textContent = activate
            ? 'Activate'
            : 'Deactivate';
    }
}


// =========================================
// EVENT LISTENERS
// =========================================

function bindEvents() {

    $('new-staff').addEventListener(
        'click',
        () => openStaffForm()
    );

    $('staff-form').addEventListener(
        'submit',
        saveStaff
    );

    $('close-staff').addEventListener(
        'click',
        closeStaffForm
    );

    $('cancel-staff').addEventListener(
        'click',
        closeStaffForm
    );

    $('staff-dialog').addEventListener(
        'cancel',
        event => {
            if (savingStaff) event.preventDefault();
        }
    );

    $('staff-dialog').addEventListener(
        'close',
        () => {
            $('staff-form').reset();
            resetPasswordVisibility();
        }
    );

    $('availability-form').addEventListener(
        'submit',
        updateAvailability
    );

    $('close-availability').addEventListener(
        'click',
        closeAvailabilityDialog
    );

    $('cancel-availability').addEventListener(
        'click',
        closeAvailabilityDialog
    );

    $('availability-dialog').addEventListener(
        'cancel',
        event => {
            if (changingAvailability) {
                event.preventDefault();
            }
        }
    );

    $('filter-form').addEventListener(
        'submit',
        event => {
            event.preventDefault();
            loadStaff();
        }
    );

    $('clear-filters').addEventListener(
        'click',
        () => {
            $('staff-search').value = '';
            $('status-filter').value = 'all';
            loadStaff();
        }
    );

    $('toggle-password').addEventListener(
        'click',
        () => {

            const password = $('staff-password');

            const visible =
                password.type === 'password';

            password.type = visible
                ? 'text'
                : 'password';

            $('toggle-password').setAttribute(
                'aria-label',
                visible
                    ? 'Hide password'
                    : 'Show password'
            );

            $('toggle-password').setAttribute(
                'aria-pressed',
                String(visible)
            );
        }
    );

    $('logout-button')?.addEventListener(
        'click',
        async () => {

            try {

                await requestApi(
                    '/api/auth/logout',
                    {
                        method: 'POST',
                        body: JSON.stringify({})
                    }
                );

                window.location.replace('/');

            } catch (error) {

                handleError(error);
            }
        }
    );
}


// =========================================
// INITIALIZE PAGE
// =========================================

async function initialize() {

    bindEvents();

    const dateLabel = $('current-date');

    if (dateLabel) {

        dateLabel.textContent =
            new Intl.DateTimeFormat('en-PH', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'Asia/Manila'
            }).format(new Date());
    }

    try {

        const result = await requestApi(
            '/api/auth/me'
        );

        if (result.user.role !== 'owner') {

            window.location.replace(
                '/dashboard.html'
            );

            return;
        }

        renderAccount(result.user);

        await loadStaff();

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