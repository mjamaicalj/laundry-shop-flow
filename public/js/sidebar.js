(() => {

    const storageKey = 'lsf_workspace_role';

    const navigationRules = {

        'services-navigation': [
            'owner'
        ],

        'claim-lookup-navigation': [
            'owner',
            'staff'
        ],

        'unclaimed-navigation': [
            'owner',
            'staff'
        ]

    };

    function updateNavigation(role) {

        for (const [id, roles] of
            Object.entries(navigationRules)) {

            const element =
                document.getElementById(id);

            if (element) {

                element.hidden =
                    !roles.includes(role);

            }

        }

    }

    const savedRole =
        sessionStorage.getItem(storageKey);

    updateNavigation(savedRole);

    window.syncWorkspaceNavigation = function(user) {

        const role = user?.role;

        if (['owner', 'staff', 'customer'].includes(role)) {

            sessionStorage.setItem(
                storageKey,
                role
            );

        } else {

            sessionStorage.removeItem(storageKey);

        }

        updateNavigation(role);

    };

    document.getElementById('logout-button')
        ?.addEventListener('click', () => {

            sessionStorage.removeItem(storageKey);

        });

})();