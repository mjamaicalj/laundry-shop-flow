// =========================================
// LAUNDRYSHOPFLOW — EMAIL TEMPLATE
// =========================================

function escapeHtml(value) {

    return String(value ?? '').replace(

        /[&<>"']/g,

        character => ({

            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'

        })[character]

    );

}

function currency(value) {

    return new Intl.NumberFormat('en-PH', {

        style: 'currency',
        currency: 'PHP'

    }).format(Number(value));

}

function formatDate(value) {

    if (!value) {

        return 'Not scheduled';

    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return 'Not scheduled';

    }

    return new Intl.DateTimeFormat('en-PH', {

        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Manila'

    }).format(date);

}

// =========================================
// READY FOR PICKUP EMAIL
// =========================================

export function createReadyEmail(order, testMode = false) {

    const customerName =
        order.customer_name || 'Valued Customer';

    const amount = currency(order.total_price);

    const weight =
        `${Number(order.weight).toFixed(2)} kg`;

    const pickup = formatDate(
        order.expected_pickup_at
    );

    const subject =

        `${testMode ? '[TEST] ' : ''}` +
        `Your Laundry is Ready! — ${order.claim_number}`;

    const details = [

        ['Claim Number', order.claim_number],

        ['Laundry Service', order.service_name],

        ['Weight', weight],

        ['Total Amount', amount],

        ['Expected Pickup', pickup],

        ['Status', 'Ready for Pickup']

    ];

    const rows = details.map(([label, value]) => `

        <tr>

            <td style="
                padding:12px 8px;
                color:#65735b;
                font-size:13px;
                border-bottom:1px solid #d3ddc8;
            ">

                ${escapeHtml(label)}

            </td>

            <td style="
                padding:12px 8px;
                color:#304329;
                font-size:13px;
                font-weight:bold;
                text-align:right;
                border-bottom:1px solid #d3ddc8;
            ">

                ${escapeHtml(value)}

            </td>

        </tr>

    `).join('');

    const html = `

        <!DOCTYPE html>

        <html lang="en">

        <head>

            <meta charset="UTF-8">

            <meta name="viewport"
                  content="width=device-width, initial-scale=1">

        </head>

        <body style="
            margin:0;
            padding:24px 12px;
            background:#e5ebdd;
            font-family:Arial,sans-serif;
            color:#304329;
        ">

            <table role="presentation"
                   width="100%"
                   cellspacing="0"
                   cellpadding="0"
                   style="max-width:560px;margin:auto;">

                <tr>

                    <td style="
                        background:#304329;
                        padding:30px 20px;
                        text-align:center;
                        border-radius:14px 14px 0 0;
                    ">

                        <h1 style="
                            margin:0;
                            font-size:26px;
                            color:#ffffff;
                        ">

                            LaundryShopFlow

                        </h1>

                        <p style="
                            margin:9px 0 0;
                            font-size:13px;
                            color:#d4e1c5;
                        ">

                            Your everyday fresh.

                        </p>

                    </td>

                </tr>

                <tr>

                    <td style="
                        padding:30px 24px;
                        background:#fffdf8;
                    ">

                        ${testMode ? `

                            <p style="
                                background:#f8eed7;
                                padding:10px;
                                font-size:12px;
                                text-align:center;
                                color:#85652d;
                            ">

                                TEST NOTIFICATION — Academic demonstration

                            </p>

                        ` : ''}

                        <p style="
                            color:#456a35;
                            font-size:12px;
                            font-weight:bold;
                            text-align:center;
                            letter-spacing:2px;
                        ">

                            READY FOR PICKUP

                        </p>

                        <h2 style="
                            font-size:25px;
                            text-align:center;
                            color:#304329;
                        ">

                            Your Laundry is Ready!

                        </h2>

                        <p style="font-size:15px;">

                            Hello,

                            <strong>
                                ${escapeHtml(customerName)}!
                            </strong>

                        </p>

                        <p style="
                            font-size:14px;
                            line-height:1.7;
                        ">

                            Good news! Your laundry has been
                            completed and is now ready for pickup.

                        </p>

                        <table role="presentation"
                               width="100%"
                               cellspacing="0"
                               cellpadding="0"
                               style="
                                   background:#edf2e5;
                                   border-radius:10px;
                                   padding:12px;
                                   margin:22px 0;
                               ">

                            ${rows}

                        </table>

                        <p style="
                            font-size:14px;
                            line-height:1.7;
                        ">

                            Please present your claim stub
                            when collecting your laundry.

                            Any outstanding payment must
                            be settled before release.

                        </p>

                        <p style="
                            font-weight:bold;
                            font-size:14px;
                            color:#405532;
                            text-align:center;
                            margin-top:25px;
                        ">

                            Thank you for choosing LaundryShopFlow!

                        </p>

                    </td>

                </tr>

                <tr>

                    <td style="
                        background:#dce6d2;
                        text-align:center;
                        padding:20px;
                        border-radius:0 0 14px 14px;
                        color:#65735b;
                        font-size:11px;
                        line-height:1.6;
                    ">

                        This is an automated notification.

                        <br>

                        LaundryShopFlow &middot;
                        Laundry Shop Order Tracking System

                    </td>

                </tr>

            </table>

        </body>

        </html>

    `;

    const text = [

        testMode ? 'TEST NOTIFICATION' : '',

        `Hello, ${customerName}!`,

        'Your laundry is ready for pickup.',

        ...details.map(
            ([label, value]) => `${label}: ${value}`
        ),

        'Please present your claim stub upon pickup.',

        'Any outstanding payment must be settled before release.',

        'Thank you for choosing LaundryShopFlow!'

    ].filter(Boolean).join('\n\n');

    return {

        subject,

        html,

        text

    };

}