
(() => {
    const storageKey = 'lsf_workspace_role';

    const navigationRules = {
        'services-navigation': ['owner'],
        'claim-lookup-navigation': ['owner', 'staff'],
        'unclaimed-navigation': ['owner', 'staff'],
        'notifications-navigation': ['owner'],
        'staff-navigation': ['owner']
    };

    const dashboardRoutes = {
        owner: '/dashboard.html',
        staff: '/staff-dashboard.html',
        customer: '/customer-dashboard.html'
    };

    // =========================================
    // ROLE-BASED NAVIGATION
    // =========================================

    function updateNavigation(role) {

        const pagePermissions = {
            '/services.html': ['owner'],
            '/staff.html': ['owner'],
            '/notifications.html': ['owner'],
            '/claim-lookup.html': ['owner', 'staff'],
            '/unclaimed.html': ['owner', 'staff']
        };

        document.querySelectorAll('.sidebar-navigation a[href]')
            .forEach(link => {

                const path = new URL(link.href).pathname;
                const roles = pagePermissions[path];

                if (roles) {
                    link.hidden = !roles.includes(role);
                }

            });

        Object.entries(navigationRules)
            .forEach(([id, roles]) => {

                const element = document.getElementById(id);

                if (element) {
                    element.hidden = !roles.includes(role);
                }

            });
    }

    updateNavigation(sessionStorage.getItem(storageKey));

    // =========================================
    // SYNCHRONIZE AUTHENTICATED USER NAVIGATION
    // =========================================

    window.syncWorkspaceNavigation = function (user) {

        const role = user?.role;

        if (role) {
            sessionStorage.setItem(storageKey, role);
        } else {
            sessionStorage.removeItem(storageKey);
        }

        updateNavigation(role);

        // =====================================
        // AUTOMATIC DASHBOARD ROUTING
        // =====================================

        const destination = dashboardRoutes[role];

        const overviewLink = document.querySelector(
            '.sidebar-navigation a[href="/dashboard.html"], ' +
            '.sidebar-navigation a[href="/staff-dashboard.html"], ' +
            '.sidebar-navigation a[href="/customer-dashboard.html"]'
        );

        if (overviewLink && destination) {
            overviewLink.href = destination;
        }

        // Redirect to the appropriate dashboard
        // based on the authenticated user's role.

        if (
            destination &&
            window.location.pathname === '/dashboard.html' &&
            window.location.pathname !== destination
        ) {
            window.location.replace(destination);
        }

    };

    // =========================================
    // CLEAR ROLE ON LOGOUT
    // =========================================

    document.getElementById('logout-button')
        ?.addEventListener('click', () => {

            sessionStorage.removeItem(storageKey);

        });

    // =========================================
    // RESPONSIVE MOBILE SIDEBAR
    // =========================================

    function initializeMobileSidebar() {

        const sidebar = document.querySelector(
            '#sidebar, aside.sidebar'
        );

        const toggle = document.getElementById(
            'menu-toggle'
        );

        const main = document.querySelector(
            '#dashboard-main, main'
        );

        const root = document.documentElement;

        if (!sidebar || !toggle) return;

        sidebar.id = 'sidebar';

        const mobile = window.matchMedia(
            '(max-width: 800px)'
        );

        let opened = false;

        let savedScroll = 0;

        root.classList.add('lsf-mobile-nav');

        toggle.innerHTML = `
            <svg viewBox="0 0 24 24"
                width="22" height="22"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                aria-hidden="true">

                <path d="M4 6h16M4 12h16M4 18h16"/>

            </svg>
        `;

        toggle.setAttribute(
            'aria-controls',
            'sidebar'
        );

        toggle.setAttribute(
            'aria-label',
            'Open navigation'
        );

        // =====================================
        // MOBILE SIDEBAR BACKDROP
        // =====================================

        const backdrop = document.createElement('div');

        backdrop.className = 'mobile-sidebar-backdrop';

        backdrop.hidden = true;

        backdrop.setAttribute(
            'aria-hidden',
            'true'
        );

        document.body.appendChild(backdrop);

        // =====================================
        // MOBILE SIDEBAR CLOSE BUTTON
        // =====================================

        const closeButton = document.createElement('button');

        closeButton.type = 'button';

        closeButton.className = 'mobile-sidebar-close';

        closeButton.setAttribute(
            'aria-label',
            'Close navigation'
        );

        closeButton.innerHTML = `
            <svg viewBox="0 0 24 24"
                width="22" height="22"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                aria-hidden="true">

                <path d="M6 6l12 12M18 6L6 18"/>

            </svg>
        `;

        sidebar.prepend(closeButton);

        // =====================================
        // OPEN MOBILE SIDEBAR
        // =====================================

        function openSidebar() {

            if (opened || !mobile.matches) return;

            savedScroll = window.scrollY;

            opened = true;

            root.style.setProperty(
                '--lsf-scroll-position',
                `-${savedScroll}px`
            );

            root.classList.add('lsf-drawer-open');

            sidebar.classList.add('lsf-drawer-visible');

            sidebar.inert = false;

            sidebar.removeAttribute('aria-hidden');

            backdrop.hidden = false;

            toggle.setAttribute(
                'aria-expanded',
                'true'
            );

            closeButton.focus({
                preventScroll: true
            });

            if (main && !main.contains(sidebar)) {
                main.inert = true;
            }

        }

        // =====================================
        // CLOSE MOBILE SIDEBAR
        // =====================================

        function closeSidebar() {

            const wasOpen = opened;

            opened = false;

            if (main) {
                main.inert = false;
            }

            if (wasOpen && mobile.matches) {

                toggle.focus({
                    preventScroll: true
                });

            }

            sidebar.classList.remove(
                'lsf-drawer-visible',
                'is-open',
                'notifications-open'
            );

            backdrop.hidden = true;

            root.classList.remove('lsf-drawer-open');

            root.style.removeProperty(
                '--lsf-scroll-position'
            );

            toggle.setAttribute(
                'aria-expanded',
                'false'
            );

            sidebar.inert = mobile.matches;

            if (mobile.matches) {

                sidebar.setAttribute(
                    'aria-hidden',
                    'true'
                );

            } else {

                sidebar.removeAttribute(
                    'aria-hidden'
                );

            }

            if (wasOpen) {

                window.scrollTo(
                    0,
                    savedScroll
                );

            }

        }

        // =====================================
        // MOBILE MENU TOGGLE
        // =====================================

        document.addEventListener('click', event => {

            if (
                mobile.matches &&
                event.target instanceof Element &&
                event.target.closest('#menu-toggle')
            ) {

                event.preventDefault();

                event.stopImmediatePropagation();

                opened
                    ? closeSidebar()
                    : openSidebar();

            }

        }, true);

        closeButton.addEventListener(
            'click',
            closeSidebar
        );

        backdrop.addEventListener(
            'click',
            closeSidebar
        );

        // =====================================
        // CLOSE WHEN NAVIGATION LINK IS CLICKED
        // =====================================

        sidebar.addEventListener('click', event => {

            if (
                opened &&
                event.target instanceof Element &&
                event.target.closest('a[href]')
            ) {

                closeSidebar();

            }

        });

        // =====================================
        // KEYBOARD ACCESSIBILITY
        // =====================================

        document.addEventListener('keydown', event => {

            if (!opened) return;

            if (event.key === 'Escape') {

                event.preventDefault();

                event.stopImmediatePropagation();

                closeSidebar();

            }

            if (event.key === 'Tab') {

                const elements = Array.from(
                    sidebar.querySelectorAll(
                        'a[href], button:not([disabled])'
                    )
                ).filter(element =>
                    element.getClientRects().length > 0
                );

                const first = elements[0];

                const last = elements[elements.length - 1];

                if (
                    event.shiftKey &&
                    document.activeElement === first
                ) {

                    event.preventDefault();

                    last?.focus();

                } else if (
                    !event.shiftKey &&
                    document.activeElement === last
                ) {

                    event.preventDefault();

                    first?.focus();

                }

            }

        }, true);

        // =====================================
        // RESPONSIVE SCREEN CHANGES
        // =====================================

        mobile.addEventListener(
            'change',
            closeSidebar
        );

        window.addEventListener('pageshow', event => {

            if (event.persisted) {
                closeSidebar();
            }

        });

        closeSidebar();

    }

    // =========================================
    // INITIALIZE SIDEBAR
    // =========================================

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            initializeMobileSidebar,
            { once: true }
        );

    } else {

        initializeMobileSidebar();

    }

})();
