(() => {

    'use strict';

    // =====================================
    // GET CUSTOMER TRACKING ELEMENTS
    // =====================================

    const byId = id =>
        document.getElementById(id);

    const stages = byId('tracking-stages');

    const status = byId('tracking-status');

    if (
        !stages ||
        !status ||
        byId('matcha-progress')
    ) {
        return;
    }

    // =====================================
    // CREATE NEW PROGRESS CONTAINER
    // =====================================

    const root = document.createElement('div');

    root.id = 'matcha-progress';

    root.hidden = true;

    stages.after(root);

    // =====================================
    // CLEAN SVG LINE ICONS
    // =====================================

    const paths = {

        // Laundry basket
        basket:
            'M2 10h20l-3 10H5z ' +
            'M6 10l4-7 ' +
            'M18 10l-4-7 ' +
            'M9 14v2 ' +
            'M15 14v2',

        // Washing machine
        wash:
            'M6 2h12q2 0 2 2v16q0 2-2 2H6' +
            'q-2 0-2-2V4q0-2 2-2Z ' +
            'M4 7h16 ' +
            'M7 4.5h1 ' +
            'M12 10a4.5 4.5 0 1 0 .01 0 ' +
            'M8 15q2-2 4 0t4 0',

        // Drying sun
        sun:
            'M12 7a5 5 0 1 0 .01 0 ' +
            'M12 2v2 ' +
            'M12 20v2 ' +
            'M2 12h2 ' +
            'M20 12h2 ' +
            'M5 5l1.5 1.5 ' +
            'M17.5 17.5L19 19 ' +
            'M19 5l-1.5 1.5 ' +
            'M6.5 17.5L5 19',

        // Folded clothes
        fold:
            'M6 4h12a2.7 2.7 0 0 1 0 5.4H6' +
            'a2.7 2.7 0 0 1 0-5.4 ' +
            'M6 9.4a2.7 2.7 0 0 0 0 5.4h12' +
            'a2.7 2.7 0 0 0 0-5.4 ' +
            'M6 14.8a2.7 2.7 0 0 0 0 5.4h12' +
            'a2.7 2.7 0 0 0 0-5.4 ' +
            'M15 7h3 ' +
            'M6 12h3',

        // Ready package
        box:
            'M12 2l9 5v10l-9 5-9-5V7z ' +
            'M3 7l9 5 9-5 ' +
            'M12 12v10 ' +
            'M7.5 4.5l9 5',

        // Pending delivery
        clock:
            'M12 2a10 10 0 1 0 .01 0 ' +
            'M12 6v6l4 2',

        // Delivery truck
        truck:
            'M2 5h12v12H9 ' +
            'M14 9h5l3 4v4h-2 ' +
            'M14 17h2 ' +
            'M5 17H3 ' +
            'M1 9h7 ' +
            'M2 13h4 ' +
            'M7 15a2 2 0 1 0 .01 0 ' +
            'M18 15a2 2 0 1 0 .01 0',

        // Delivered home
        home:
            'M2 11l10-9 10 9 ' +
            'M5 9v12h5v-7h4v7h5V9',

        // Claimed
        check:
            'M12 2a10 10 0 1 0 .01 0 ' +
            'M7 12l3 3 7-7'
    };

    // =====================================
    // CREATE HTML ELEMENT
    // =====================================

    function createElement(tag, text) {

        const element = document.createElement(tag);

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    // =====================================
    // CREATE SVG ICON
    // =====================================

    function createIcon(iconName) {

        const namespace =
            'http://www.w3.org/2000/svg';

        const svg = document.createElementNS(
            namespace,
            'svg'
        );

        const path = document.createElementNS(
            namespace,
            'path'
        );

        svg.setAttribute(
            'viewBox',
            '0 0 24 24'
        );

        svg.setAttribute(
            'aria-hidden',
            'true'
        );

        path.setAttribute(
            'd',
            paths[iconName] || paths.check
        );

        svg.append(path);

        return svg;
    }

    // =====================================
    // NORMALIZE STATUS
    // =====================================

    function clean(value) {

        return String(value ?? '')
            .toLowerCase()
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    // =====================================
    // CREATE TRACKING PROGRESS ROW
    // =====================================

    function createProgressRow(
        title,
        labels,
        icons,
        currentIndex,
        completed
    ) {

        const section = createElement('section');

        const header = createElement('div');

        const heading = createElement(
            'strong',
            title
        );

        const counter = createElement(
            'span',
            `${currentIndex + 1} of ${labels.length}`
        );

        header.append(
            heading,
            counter
        );

        const list = createElement('ol');

        list.setAttribute(
            'aria-label',
            title
        );

        list.style.setProperty(
            '--count',
            labels.length
        );

        labels.forEach((label, index) => {

            const item = createElement('li');

            // Completed step

            if (index < currentIndex || completed) {

                item.className = 'mt-done';

                item.setAttribute(
                    'aria-label',
                    `${label}, completed`
                );

            }

            // Current active step

            else if (index === currentIndex) {

                item.className = 'mt-current';

                item.setAttribute(
                    'aria-current',
                    'step'
                );

                item.setAttribute(
                    'aria-label',
                    `${label}, current`
                );

            }

            // Upcoming step

            else {

                item.className = 'mt-next';

                item.setAttribute(
                    'aria-label',
                    `${label}, upcoming`
                );
            }

            const icon = createIcon(
                icons[index]
            );

            const text = createElement(
                'span',
                label
            );

            item.append(
                icon,
                text
            );

            list.append(item);
        });

        section.append(
            header,
            list
        );

        return section;
    }

    // =====================================
    // RENDER LAUNDRY AND DELIVERY TRACKER
    // =====================================

    function render() {

        const deliveryElement =
            byId('customer-delivery-progress');

        const methodElement =
            byId('customer-delivery-method');

        const method = clean(
            methodElement?.textContent
        );

        const currentStatus = clean(
            status.textContent
        );

        const deliveryStatus =
            deliveryElement &&
            !deliveryElement.hidden

                ? clean(deliveryElement.textContent)

                : '';

        // =================================
        // DETERMINE RECEIVING METHOD
        // =================================

        const isDelivery =

            /ready for delivery|out for delivery|pending delivery|delivered/
                .test(currentStatus) ||

            /ready for delivery/i
                .test(stages.textContent) ||

            (
                !/pick ?up/.test(method) &&
                /^(receiving method: )?(home )?delivery\b/
                    .test(method)
            );

        // =================================
        // LAUNDRY PROGRESS STAGES
        // =================================

        const laundryLabels = [

            'Received',

            'Washing',

            'Drying',

            'Folding',

            isDelivery
                ? 'Ready for Delivery'
                : 'Ready for Pickup'
        ];

        const laundryIcons = [

            'basket',

            'wash',

            'sun',

            'fold',

            'box'
        ];

        // Pickup orders include Claimed.

        if (!isDelivery) {

            laundryLabels.push(
                'Claimed'
            );

            laundryIcons.push(
                'check'
            );
        }

        // =================================
        // FIND CURRENT LAUNDRY STAGE
        // =================================

        let laundryIndex =
            laundryLabels.findIndex(
                label =>
                    clean(label) === currentStatus
            );

        if (
            [
                'ready',
                'ready for pick up'
            ].includes(currentStatus)
        ) {

            laundryIndex = 4;
        }

        if (
            isDelivery &&
            [
                'out for delivery',
                'delivered',
                'claimed'
            ].includes(currentStatus)
        ) {

            laundryIndex = 4;
        }

        // Preserve original tracker for
        // unsupported or unknown statuses.

        if (laundryIndex < 0) {

            root.hidden = true;

            stages.classList.remove(
                'mt-replaced'
            );

            return;
        }

        // =================================
        // BUILD LAUNDRY PROGRESS
        // =================================

        const laundryCompleted =
            laundryIndex === laundryLabels.length - 1;

        const laundryRow = createProgressRow(

            'Laundry Progress',

            laundryLabels,

            laundryIcons,

            laundryIndex,

            laundryCompleted
        );

        const rows = [laundryRow];

        // =================================
        // BUILD DELIVERY PROGRESS
        // =================================

        if (isDelivery) {

            const deliveryLabels = [

                'Pending Delivery',

                'Out for Delivery',

                'Delivered'
            ];

            const deliveryIcons = [

                'clock',

                'truck',

                'home'
            ];

            let deliveryIndex = -1;

            // Delivered

            if (
                currentStatus === 'delivered' ||

                /^(delivery (status|progress): )?delivered$/
                    .test(deliveryStatus)
            ) {

                deliveryIndex = 2;
            }

            // Out for delivery

            else if (
                currentStatus === 'out for delivery' ||

                /out for delivery/
                    .test(deliveryStatus)
            ) {

                deliveryIndex = 1;
            }

            // Pending delivery

            else if (
                /pending delivery/
                    .test(deliveryStatus) ||

                laundryIndex === 4
            ) {

                deliveryIndex = 0;
            }

            const deliveryRow = createProgressRow(

                'Delivery Progress',

                deliveryLabels,

                deliveryIcons,

                deliveryIndex,

                deliveryIndex === 2
            );

            rows.push(deliveryRow);
        }

        // =================================
        // DISPLAY NEW TRACKER
        // =================================

        root.replaceChildren(...rows);

        root.hidden = false;

        stages.classList.add(
            'mt-replaced'
        );
    }

    // =====================================
    // AUTOMATIC STATUS REFRESH
    // =====================================

    const observer = new MutationObserver(() => {

        render();
    });

    const observedElements = [

        status,

        stages,

        byId('customer-delivery-method'),

        byId('customer-delivery-progress')
    ];

    for (const element of observedElements) {

        if (!element) continue;

        observer.observe(element, {

            childList: true,

            subtree: true,

            characterData: true,

            attributes: true,

            attributeFilter: [
                'hidden'
            ]
        });
    }

    // =====================================
    // INITIAL RENDER
    // =====================================

    render();

})();