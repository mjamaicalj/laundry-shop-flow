// =========================================
// SHARED SIDEBAR NAVIGATION
// =========================================

(() => {

    const storageKey = 'lsf_workspace_role';

    function updateNavigation(role) {

        const servicesNavigation =
            document.getElementById(
                'services-navigation'
            );

        if (servicesNavigation) {

            servicesNavigation.hidden =
                role !== 'owner';

        }

    }

    // Restore the previous workspace appearance.

    const savedRole =
        sessionStorage.getItem(storageKey);

    updateNavigation(savedRole);

    // Update after successful authentication.

    window.syncWorkspaceNavigation = function (user) {

        const role = user?.role;

        if (['owner', 'staff', 'customer'].includes(role)) {

            sessionStorage.setItem(storageKey, role);

        } else {

            sessionStorage.removeItem(storageKey);

        }

        updateNavigation(role);

    };

    // Clear the cached workspace on logout.

    document.getElementById('logout-button')
        ?.addEventListener('click', () => {

            sessionStorage.removeItem(storageKey);

        });

})();