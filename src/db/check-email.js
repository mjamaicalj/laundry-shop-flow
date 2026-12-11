import {
    sendReadyNotification
} from '../services/email.service.js';

// =========================================
// MANUAL EMAIL API CONNECTION TEST
// =========================================

// Fictional laundry order for safe testing.

const sampleOrder = {

    id: 17,

    claim_number: 'DEMO-LSF-017',

    customer_name: 'Julia Torres',

    service_name: 'White Clothes Wash',

    weight: '5.50',

    total_price: '435.00',

    status: 'ready',

    expected_pickup_at: null

};

async function testEmail() {

    try {

        if (process.env.EMAIL_MODE !== 'test') {

            throw new Error(
                'Set EMAIL_MODE=test before running this script.'
            );

        }

        console.log(
            'Testing LaundryShopFlow Email API...'
        );

        const result = await sendReadyNotification(

            sampleOrder,

            null

        );

        if (result.status !== 'accepted') {

            throw new Error(
                result.reason ||
                'Email request was not accepted.'
            );

        }

        console.log('');

        console.log(
            'Email request accepted successfully!'
        );

        console.log(
            'Provider:',
            result.provider
        );

        console.log(
            'Email ID:',
            result.providerId
        );

        console.log(
            'Mode:',
            result.mode
        );

        console.log('');

        console.log(
            'Check your configured test email inbox.'
        );

    } catch (error) {

        console.error(
            'Email test failed:',
            error.message
        );

        process.exitCode = 1;

    }

}

testEmail();