(() => {
    'use strict';

    const root = document.documentElement;
    const viewport = window.visualViewport;

    let locked = false;
    let savedX = 0;
    let savedY = 0;

    function updateViewport() {
        if (!locked) return;

        const height = viewport?.height || window.innerHeight;
        const top = viewport?.offsetTop || 0;

        root.style.setProperty(
            '--lsf-modal-height',
            `${height}px`
        );

        root.style.setProperty(
            '--lsf-modal-center',
            `${top + height / 2}px`
        );
    }

    function lockPage() {
        if (locked) return;

        savedX = window.scrollX;
        savedY = window.scrollY;

        locked = true;

        root.style.setProperty(
            '--lsf-modal-scroll',
            `-${savedY}px`
        );

        root.classList.add('lsf-modal-locked');

        updateViewport();
    }

    function unlockPage() {
        if (!locked) return;

        locked = false;

        root.classList.remove('lsf-modal-locked');

        root.style.removeProperty('--lsf-modal-scroll');
        root.style.removeProperty('--lsf-modal-height');
        root.style.removeProperty('--lsf-modal-center');

        window.scrollTo(savedX, savedY);
    }

    function synchronize() {
        if (document.querySelector('dialog[open]')) {
            lockPage();
            updateViewport();
        } else {
            unlockPage();
        }
    }

    function markLayout(dialog, element) {
        let parent = element?.parentElement;

        while (parent && parent !== dialog) {
            parent.classList.add('lsf-modal-layout');
            parent = parent.parentElement;
        }
    }

    function prepareDialog(dialog) {
        if (dialog.dataset.modalPrepared) return;

        dialog.dataset.modalPrepared = 'true';

        // Preserve the original login design.
        if (dialog.id === 'account') return;

        const header = dialog.querySelector(
            '.modal-heading, ' +
            '.delete-header, ' +
            '.notification-dialog-header'
        );

        const footer = dialog.querySelector(
            '.modal-actions, ' +
            '.delete-actions, ' +
            '.notification-dialog-footer'
        );

        if (!header) return;

        dialog.classList.add('lsf-managed');

        header.classList.add('lsf-modal-header');

        markLayout(dialog, header);

        if (footer) {
            footer.classList.add('lsf-modal-footer');
            markLayout(dialog, footer);

            // Preserve the original form and its submit buttons.
            const parent = footer.parentElement;

            const content = Array.from(parent.children)
                .filter(element =>
                    element !== footer &&
                    element !== header &&
                    !element.contains(header)
                );

            if (content.length) {
                const scrollArea =
                    document.createElement('div');

                scrollArea.className = 'lsf-modal-scroll';

                parent.insertBefore(
                    scrollArea,
                    content[0]
                );

                content.forEach(element => {
                    scrollArea.appendChild(element);
                });
            }
        } else {
            const body = dialog.querySelector(
                '.notification-dialog-body'
            );

            if (body) {
                body.classList.add('lsf-modal-scroll');
                markLayout(dialog, body);
            } else {
                const parent = header.parentElement;

                const content = Array.from(parent.children)
                    .filter(element => element !== header);

                if (content.length) {
                    const scrollArea =
                        document.createElement('div');

                    scrollArea.className = 'lsf-modal-scroll';

                    parent.insertBefore(
                        scrollArea,
                        content[0]
                    );

                    content.forEach(element => {
                        scrollArea.appendChild(element);
                    });
                }
            }
        }
    }

    function initialize() {
        document.querySelectorAll('dialog')
            .forEach(prepareDialog);

        const observer = new MutationObserver(records => {
            records.forEach(record => {
                if (record.type === 'childList') {
                    record.addedNodes.forEach(node => {
                        if (!(node instanceof Element)) return;

                        if (node.matches('dialog')) {
                            prepareDialog(node);
                        }

                        node.querySelectorAll('dialog')
                            .forEach(prepareDialog);
                    });
                }
            });

            synchronize();
        });

        observer.observe(document.body, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['open']
        });

        window.addEventListener(
            'resize',
            updateViewport
        );

        viewport?.addEventListener(
            'resize',
            updateViewport
        );

        viewport?.addEventListener(
            'scroll',
            updateViewport
        );

        window.addEventListener(
            'pageshow',
            synchronize
        );

        synchronize();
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
})();