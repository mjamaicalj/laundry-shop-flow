
async function checkHitPay() {

    console.log('====================================');
    console.log(' LaundryShopFlow - HitPay API Test');
    console.log('====================================');

    try {

        const mode = process.env.HITPAY_MODE;
        const apiKey = process.env.HITPAY_API_KEY;
        const salt = process.env.HITPAY_SALT;
        const baseUrl = process.env.HITPAY_BASE_URL;

        if (
            mode !== 'sandbox' ||
            baseUrl !== 'https://api.sandbox.hit-pay.com'
        ) {
            throw new Error('Only sandbox mode is allowed.');
        }

        if (!apiKey || !salt) {
            throw new Error('HitPay credentials are missing.');
        }

        console.log('Mode: SANDBOX');
        console.log('API Key: CONFIGURED');
        console.log('Webhook Salt: CONFIGURED');
        console.log('Real Money: DISABLED');

        const response = await fetch(
            `${baseUrl}/v1/payment-requests?per_page=1`,
            {
                method: 'GET',

                headers: {
                    'X-BUSINESS-API-KEY': apiKey,
                    'X-Requested-With': 'XMLHttpRequest',
                    Accept: 'application/json'
                },

                signal: AbortSignal.timeout(15000),
                redirect: 'error'
            }
        );

        console.log('HTTP Status:', response.status);

        if (!response.ok) {
            throw new Error(
                `HitPay API returned HTTP ${response.status}`
            );
        }

        console.log('Connection: SUCCESS');
        console.log('HitPay Sandbox API is working.');

    } catch (error) {

        console.error('Connection: FAILED');
        console.error('Reason:', error.message);

        process.exitCode = 1;
    }
}

checkHitPay();
