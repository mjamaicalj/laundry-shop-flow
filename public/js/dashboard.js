// =========================================
// LAUNDRYSHOPFLOW
// COMPLETE ROLE-BASED DASHBOARD
// DEEP MATCHA GLASS EDITION
// =========================================

const dashboardMessage =
    document.querySelector('#dashboard-message');

const dashboardData =
    document.querySelector('#dashboard-data');

const refreshButton =
    document.querySelector('#refresh-button');

const logoutButton =
    document.querySelector('#logout-button');

const menuToggle =
    document.querySelector('#menu-toggle');

const sidebar =
    document.querySelector('#sidebar');

const tableBody =
    document.querySelector('#orders-table-body');

let loading = false;

// =========================================
// ROLE CONFIGURATION
// =========================================

const roleSettings = {

    owner: {

        heading: 'OWNER WORKSPACE',

        description:
            'Monitor your business performance and daily laundry operations.',

        orders: 'Laundry Orders',

        tableTitle: 'Recent Laundry Orders'

    },

    staff: {

        heading: 'STAFF WORKSPACE',

        description:
            'Monitor laundry transactions and daily operations.',

        orders: 'Laundry Orders',

        tableTitle: 'Recent Laundry Orders'

    },

    customer: {

        heading: 'CUSTOMER WORKSPACE',

        description:
            'Follow your laundry journey from drop-off to pickup.',

        orders: 'My Laundry',

        tableTitle: 'My Recent Laundry Orders'

    }

};

// =========================================
// VALID LAUNDRY ORDER STATUSES
// =========================================

const validStatuses = new Set([

    'received',

    'washing',

    'drying',

    'folding',

    'ready',

    'claimed'

]);

// =========================================
// DISPLAY FEEDBACK MESSAGE
// =========================================

function showMessage(text = '', type = '') {

    dashboardMessage.textContent = text;

    dashboardMessage.className =
        `message ${type}`;

}

// =========================================
// SET TEXT CONTENT SAFELY
// =========================================

function setText(id, value) {

    const element =
        document.getElementById(id);

    if (!element) {

        throw new Error(
            `Missing dashboard element: ${id}`
        );

    }

    element.textContent = value;

}

// =========================================
// DATE FORMAT
// =========================================

function formatDate(value) {

    if (!value) return 'Unavailable';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return 'Unavailable';

    }

    return new Intl.DateTimeFormat('en-PH', {

        month: 'short',

        day: 'numeric',

        year: 'numeric',

        timeZone: 'Asia/Manila'

    }).format(date);

}

// =========================================
// CURRENCY FORMAT
// =========================================

function formatCurrency(amount) {

    const value = Number(amount);

    if (!Number.isFinite(value)) {

        return 'Unavailable';

    }

    return new Intl.NumberFormat('en-PH', {

        style: 'currency',

        currency: 'PHP',

        minimumFractionDigits: 2,

        maximumFractionDigits: 2

    }).format(value);

}

// =========================================
// REUSABLE API REQUEST
// =========================================

async function requestApi(
    endpoint,
    options = {}
) {

    const response = await fetch(endpoint, {

        credentials: 'same-origin',

        cache: 'no-store',

        signal: AbortSignal.timeout(30000),

        ...options

    });

    const result = await response.json();

    if (!response.ok || !result.success) {

        const error = new Error(

            result.message ||
            'Unable to complete the request.'

        );

        error.status = response.status;

        throw error;

    }

    return result;

}

// =========================================
// DISPLAY AUTHENTICATED USER
// =========================================



function renderUser(user) {

    window.syncWorkspaceNavigation?.(user);

    const settings = roleSettings[user.role];
    if (!settings) {

        throw new Error(
            'Invalid account role.'
        );

    }

    const firstName = user.full_name

        .trim()

        .split(/\s+/)[0];

    const initials = user.full_name

        .trim()

        .split(/\s+/)

        .slice(0, 2)

        .map(name => name[0].toUpperCase())

        .join('');

    setText(

        'welcome-title',

        `Welcome back, ${firstName}.`

    );

    setText(

        'welcome-description',

        settings.description

    );

    setText(

        'workspace-label',

        settings.heading

    );

    setText(

        'role-heading',

        settings.heading

    );

    setText(

        'orders-navigation',

        settings.orders

    );

    setText(

        'orders-heading',

        settings.tableTitle

    );

    setText(

        'sidebar-name',

        user.full_name

    );

    setText(

        'sidebar-role',

        user.role

    );

    setText(

        'user-avatar',

        initials

    );

    document.title =
        `${user.role.toUpperCase()} Dashboard | LaundryShopFlow`;

}

// =========================================
// DISPLAY ORDER SUMMARY CARDS
// =========================================

function renderSummary(summary) {

    setText(

        'total-orders',

        summary.total_orders

    );

    setText(

        'in-progress',

        summary.in_progress

    );

    setText(

        'ready-orders',

        summary.ready

    );

    setText(

        'claimed-orders',

        summary.claimed

    );

}

// =========================================
// SAFE TABLE CELL
// =========================================

function createCell(value) {

    const cell =
        document.createElement('td');

    cell.textContent =
        value ?? '—';

    return cell;

}

// =========================================
// RECENT LAUNDRY ORDERS
// =========================================

function renderOrders(orders) {

    tableBody.replaceChildren();

    setText(

        'record-count',

        `${orders.length} record${
            orders.length === 1 ? '' : 's'
        }`

    );

    if (orders.length === 0) {

        const row =
            document.createElement('tr');

        const cell = createCell(

            'No laundry orders found.'

        );

        cell.colSpan = 6;

        cell.className = 'empty-cell';

        row.append(cell);

        tableBody.append(row);

        return;

    }

    for (const order of orders) {

        const row =
            document.createElement('tr');

        row.append(

            createCell(
                order.claim_number
            ),

            createCell(
                order.customer_name
            ),

            createCell(
                order.service_name
            ),

            createCell(

                `${Number(
                    order.weight
                ).toFixed(2)} kg`

            )

        );

        const statusCell =
            document.createElement('td');

        const statusBadge =
            document.createElement('span');

        const status =
            validStatuses.has(order.status)

                ? order.status

                : 'unknown';

        statusBadge.className =
            `order-status status-${status}`;

        statusBadge.textContent = status;

        statusCell.append(statusBadge);

        row.append(

            statusCell,

            createCell(
                formatDate(order.created_at)
            )

        );

        tableBody.append(row);

    }

}

// =========================================
// DAILY SALES CHART
// =========================================

function renderSalesChart(dailySales) {

    const chart =
        document.querySelector('#sales-chart');

    chart.replaceChildren();

    if (dailySales.length === 0) {

        const empty =
            document.createElement('p');

        empty.textContent =
            'No sales records available.';

        chart.append(empty);

        return;

    }

    const maximum = Math.max(

        1,

        ...dailySales.map(
            day => Number(day.revenue)
        )

    );

    for (const day of dailySales) {

        const row =
            document.createElement('div');

        row.className = 'sales-row';

        const label =
            document.createElement('span');

        label.textContent =
            new Intl.DateTimeFormat('en-PH', {

                month: 'short',

                day: 'numeric',

                timeZone: 'Asia/Manila'

            }).format(

                new Date(
                    `${day.date}T00:00:00+08:00`
                )

            );

        const bar =
            document.createElement('progress');

        bar.max = maximum;

        bar.value = Number(day.revenue);

        bar.setAttribute(

            'aria-label',

            `${label.textContent}: ${
                formatCurrency(day.revenue)
            }`

        );

        const amount =
            document.createElement('strong');

        amount.className =
            'sales-amount';

        amount.textContent =
            formatCurrency(day.revenue);

        row.append(

            label,

            bar,

            amount

        );

        chart.append(row);

    }

}

// =========================================
// ORDER DISTRIBUTION DONUT CHART
// =========================================

function renderDistribution(summary) {

    const segments =
        document.querySelector(
            '#donut-segments'
        );

    const legend =
        document.querySelector(
            '#distribution-legend'
        );

    segments.replaceChildren();

    legend.replaceChildren();

    const total = Number(
        summary.total_orders
    );

    const circumference =
        2 * Math.PI * 45;

    let offset = 0;

    const categories = [

        {

            label: 'In Progress',

            count: Number(
                summary.in_progress
            ),

            color: '#405532',

            css: 'legend-progress'

        },

        {

            label: 'Ready',

            count: Number(
                summary.ready
            ),

            color: '#91a77c',

            css: 'legend-ready'

        },

        {

            label: 'Claimed',

            count: Number(
                summary.claimed
            ),

            color: '#c8d5b2',

            css: 'legend-claimed'

        }

    ];

    setText(

        'donut-total',

        total

    );

    document.querySelector('#order-donut')

        .setAttribute(

            'aria-label',

            `Order distribution: ${total} total orders`

        );

    for (const category of categories) {

        const percentage = total > 0

            ? category.count / total

            : 0;

        const length =
            circumference * percentage;

        if (category.count > 0) {

            const circle =
                document.createElementNS(

                    'http://www.w3.org/2000/svg',

                    'circle'

                );

            circle.setAttribute(
                'cx',
                '60'
            );

            circle.setAttribute(
                'cy',
                '60'
            );

            circle.setAttribute(
                'r',
                '45'
            );

            circle.setAttribute(
                'fill',
                'none'
            );

            circle.setAttribute(
                'stroke',
                category.color
            );

            circle.setAttribute(
                'stroke-width',
                '17'
            );

            circle.setAttribute(

                'stroke-dasharray',

                `${length} ${
                    circumference - length
                }`

            );

            circle.setAttribute(

                'stroke-dashoffset',

                String(-offset)

            );

            circle.setAttribute(

                'transform',

                'rotate(-90 60 60)'

            );

            segments.append(circle);

            offset += length;

        }

        const row =
            document.createElement('div');

        row.className = 'legend-row';

        const dot =
            document.createElement('span');

        dot.className =
            `legend-dot ${category.css}`;

        const label =
            document.createElement('span');

        label.textContent =
            category.label;

        const count =
            document.createElement('strong');

        count.textContent =
            `${category.count} (${
                Math.round(percentage * 100)
            }%)`;

        row.append(

            dot,

            label,

            count

        );

        legend.append(row);

    }

}

// =========================================
// MOST POPULAR LAUNDRY SERVICES
// =========================================

function renderPopularServices(services) {

    const container =
        document.querySelector(
            '#popular-services'
        );

    container.replaceChildren();

    if (!Array.isArray(services)) {

        throw new Error(
            'Popular services data is missing.'
        );

    }

    if (services.length === 0) {

        const empty =
            document.createElement('p');

        empty.textContent =
            'No service records available.';

        container.append(empty);

        return;

    }

    const maximum = Math.max(

        1,

        ...services.map(

            service =>
                Number(service.order_count)

        )

    );

    for (const service of services) {

        const row =
            document.createElement('div');

        row.className =
            'popular-service-row';

        const label =
            document.createElement('div');

        label.className =
            'popular-service-label';

        const name =
            document.createElement('span');

        name.textContent =
            service.name;

        const count =
            document.createElement('strong');

        const orderCount =
            Number(service.order_count);

        count.textContent =
            `${orderCount} ${
                orderCount === 1
                    ? 'order'
                    : 'orders'
            }`;

        label.append(

            name,

            count

        );

        const bar =
            document.createElement('progress');

        bar.max = maximum;

        bar.value = orderCount;

        bar.setAttribute(

            'aria-label',

            `${service.name}: ${orderCount} orders`

        );

        row.append(

            label,

            bar

        );

        container.append(row);

    }

}

// =========================================
// ADDITIONAL OWNER ANALYTICS
// =========================================

function renderAdditionalAnalytics(analytics) {

    setText(

        'monthly-revenue',

        formatCurrency(
            analytics.currentMonthRevenue
        )

    );

    setText(

        'previous-month-revenue',

        `Previous month: ${
            formatCurrency(
                analytics.previousMonthRevenue
            )
        }`

    );

    setText(

        'outstanding-balance',

        formatCurrency(
            analytics.outstandingBalance
        )

    );

    setText(

        'unpaid-orders',

        `Orders with remaining balance: ${
            analytics.unpaidOrders
        }`

    );

    setText(

        'overdue-pickup',

        analytics.overduePickup

    );

    setText(

        'awaiting-pickup',

        analytics.awaitingPickup

    );

    setText(

        'pickup-overdue-count',

        analytics.overduePickup

    );

    // Display actual popular service records

    renderPopularServices(

        analytics.popularServices

    );

}

// =========================================
// LOAD OWNER-ONLY BUSINESS ANALYTICS
// =========================================

async function loadOwnerAnalytics(
    role,
    summary
) {

    const section =
        document.querySelector(
            '#owner-analytics'
        );

    const dataPanel =
        document.querySelector(
            '#analytics-data'
        );

    const analyticsMessage =
        document.querySelector(
            '#analytics-message'
        );

    // Hide analytics from non-owner accounts

    section.hidden =
        role !== 'owner';

    dataPanel.hidden = true;

    if (role !== 'owner') return;

    analyticsMessage.textContent =
        'Loading business analytics...';

    analyticsMessage.className =
        'message loading';

    try {

        const result = await requestApi(

            '/api/dashboard/analytics'

        );

        const analytics = result.analytics;

        // Validate the expected analytics response

        const requiredFields = [

            'todayRevenue',

            'todayTransactions',

            'weeklyRevenue',

            'dailySales',

            'currentMonthRevenue',

            'previousMonthRevenue',

            'outstandingBalance',

            'unpaidOrders',

            'popularServices',

            'awaitingPickup',

            'overduePickup'

        ];

        for (const field of requiredFields) {

            if (

                !analytics ||

                analytics[field] === undefined ||

                analytics[field] === null

            ) {

                throw new Error(
                    `Missing analytics field: ${field}`
                );

            }

        }

        // Financial summary

        setText(

            'today-revenue',

            formatCurrency(
                analytics.todayRevenue
            )

        );

        setText(

            'weekly-revenue',

            formatCurrency(
                analytics.weeklyRevenue
            )

        );

        setText(

            'today-transactions',

            analytics.todayTransactions

        );

        // Existing charts

        renderSalesChart(

            analytics.dailySales

        );

        renderDistribution(summary);

        // Monthly collections, balances,
        // popular services and pickup monitoring

        renderAdditionalAnalytics(

            analytics

        );

        // Show analytics only after rendering

        dataPanel.hidden = false;

        analyticsMessage.textContent = '';

        analyticsMessage.className =
            'message';

    } catch (error) {

        dataPanel.hidden = true;

        console.error(

            'Owner analytics error:',

            error.message

        );

        if (

            error.status === 401 ||

            error.status === 403

        ) {

            throw error;

        }

        analyticsMessage.textContent =
            'Unable to load analytics. Please refresh and try again.';

        analyticsMessage.className =
            'message error';

    }

}

// =========================================
// LOAD COMPLETE DASHBOARD
// =========================================

async function loadDashboard() {

    if (loading) return;

    loading = true;

    refreshButton.disabled = true;

    logoutButton.disabled = true;

    showMessage(

        'Loading dashboard data...',

        'loading'

    );

    try {

        const result = await requestApi(

            '/api/dashboard/overview'

        );

        // Display authenticated account

        renderUser(

            result.user

        );

        // Display laundry statistics

        renderSummary(

            result.summary

        );

        // Display recent orders

        renderOrders(

            result.recentOrders

        );

        dashboardData.hidden = false;

        showMessage();

        // Load owner-specific business analytics

        await loadOwnerAnalytics(

            result.user.role,

            result.summary

        );

    } catch (error) {

        dashboardData.hidden = true;

        console.error(

            'Dashboard error:',

            error.message

        );

        if (

            error.status === 401 ||

            error.status === 403

        ) {

            window.location.replace('/');

            return;

        }

        showMessage(

            error.status

                ? error.message

                : 'Unable to connect. Please refresh and try again.',

            'error'

        );

    } finally {

        loading = false;

        refreshButton.disabled = false;

        logoutButton.disabled = false;

    }

}

// =========================================
// REFRESH DASHBOARD
// =========================================

refreshButton.addEventListener(

    'click',

    loadDashboard

);

// =========================================
// MOBILE SIDEBAR NAVIGATION
// =========================================

menuToggle.addEventListener('click', () => {

    const opened =
        sidebar.classList.toggle(
            'is-open'
        );

    menuToggle.setAttribute(

        'aria-expanded',

        String(opened)

    );

});

// =========================================
// SIDEBAR LINK EVENTS
// =========================================

document.querySelectorAll(

    '.sidebar-link'

).forEach(link => {

    link.addEventListener('click', () => {

        sidebar.classList.remove(

            'is-open'

        );

        menuToggle.setAttribute(

            'aria-expanded',

            'false'

        );

    });

});

// =========================================
// KEYBOARD ACCESSIBILITY
// =========================================

document.addEventListener(

    'keydown',

    event => {

        if (

            event.key === 'Escape' &&

            sidebar.classList.contains(
                'is-open'
            )

        ) {

            sidebar.classList.remove(

                'is-open'

            );

            menuToggle.setAttribute(

                'aria-expanded',

                'false'

            );

            menuToggle.focus();

        }

    }

);

// =========================================
// SECURE ACCOUNT LOGOUT
// =========================================

logoutButton.addEventListener(

    'click',

    async () => {

        logoutButton.disabled = true;

        refreshButton.disabled = true;

        showMessage(

            'Signing out...',

            'loading'

        );

        try {

            await requestApi(

                '/api/auth/logout',

                {

                    method: 'POST',

                    headers: {

                        'Content-Type':
                            'application/json'

                    },

                    body: JSON.stringify({})

                }

            );

            window.location.replace('/');

        } catch (error) {

            if (error.status === 401) {

                window.location.replace('/');

                return;

            }

            showMessage(

                'Unable to sign out. Please try again.',

                'error'

            );

        } finally {

            logoutButton.disabled = false;

            refreshButton.disabled = false;

        }

    }

);

// =========================================
// DISPLAY PHILIPPINE DATE
// =========================================

setText(

    'current-date',

    formatDate(new Date())

);

// =========================================
// INITIALIZE COMPLETE DASHBOARD
// =========================================

loadDashboard();

