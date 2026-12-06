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
        ],

        'notifications-navigation': [
            'owner'
        ]

    };

    function updateNavigation(role) {

        Object.entries(navigationRules)
            .forEach(([id, roles]) => {

                const element =
                    document.getElementById(id);

                if (element) {

                    element.hidden =
                        !roles.includes(role);

                }
            });
    }

    const savedRole =
        sessionStorage.getItem(storageKey);

    updateNavigation(savedRole);

    window.syncWorkspaceNavigation = function (user) {

        const role = user?.role;

        if (role) {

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

            sessionStorage.removeItem(
                storageKey
            );
        });

})();