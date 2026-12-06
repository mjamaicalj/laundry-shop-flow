import { randomUUID } from 'node:crypto';

import {
    createReadyEmail
} from '../utils/email-template.js';

const EMAIL_API_URL = 'https://api.resend.com/emails';

// =========================================
// HELPER FUNCTIONS
// =========================================

function isValidEmail(value) {
    return typeof value === 'string' &&
        value.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function emailError(message, status = 502) {
    const error = new Error(message);
    error.status = status;
    return error;
}

// =========================================
// EMAIL SERVICE
// =========================================

export function createEmailService({
    fetchImpl = globalThis.fetch,
    env = process.env
} = {}) {

    return async function sendReadyNotification(
        order,
        customerEmail,
        options = {}
    ) {

        const mode = env.EMAIL_MODE || 'disabled';

        if (mode === 'disabled') {
            return {
                status: 'skipped',
                reason: 'Email notifications are disabled.'
            };
        }

        if (!['test', 'live'].includes(mode)) {
            throw emailError(
                'Invalid email mode configuration.',
                500
            );
        }

        if (!order || order.status !== 'ready') {
            throw emailError(
                'Only ready laundry orders can trigger notifications.',
                400
            );
        }

        const apiKey = env.RESEND_API_KEY;
        const sender = env.EMAIL_FROM;
        const testMode = mode === 'test';

        const recipient = testMode
            ? env.EMAIL_TEST_RECIPIENT
            : customerEmail;

        if (!apiKey || !sender) {
            throw emailError(
                'Email API configuration is incomplete.',
                500
            );
        }

        if (!isValidEmail(recipient)) {

            if (!testMode) {
                return {
                    status: 'skipped',
                    reason: 'No valid customer email address.'
                };
            }

            throw emailError(
                'Invalid test recipient email address.',
                500
            );
        }

        if (
            !testMode &&
            /\.example$/i.test(recipient)
        ) {
            return {
                status: 'skipped',
                reason: 'Fictional customer email address.'
            };
        }

        const email = createReadyEmail(
            order,
            testMode
        );

        const idempotencyKey =
            options.idempotencyKey ||
            `laundry-ready/${order.id}/${randomUUID()}`;

        // =================================
        // SEND EMAIL THROUGH RESEND API
        // =================================

        try {

            const response = await fetchImpl(
                EMAIL_API_URL,
                {
                    method: 'POST',

                    headers: {
                        Authorization: `Bearer ${apiKey}`,

                        'Content-Type': 'application/json',

                        'Idempotency-Key': idempotencyKey
                    },

                    body: JSON.stringify({
                        from: sender,
                        to: [recipient],
                        subject: email.subject,
                        html: email.html,
                        text: email.text
                    }),

                    signal: AbortSignal.timeout(30000),

                    redirect: 'error'
                }
            );

            if (response.status === 429) {
                throw emailError(
                    'Email API rate limit reached.',
                    503
                );
            }

            if (!response.ok) {
                throw emailError(
                    `Email provider rejected the request (HTTP ${response.status}).`
                );
            }

            const result = await response.json();

            if (
                typeof result.id !== 'string' ||
                !result.id
            ) {
                throw emailError(
                    'Invalid response from email provider.'
                );
            }

            return {
                status: 'accepted',
                provider: 'Resend',
                providerId: result.id,
                mode
            };

        } catch (error) {

            // Display safe diagnostic information.

            console.error('Email diagnostic:', {
                name: error.name,

                code:
                    error.cause?.code ||
                    error.code ||
                    'UNKNOWN',

                status: error.status || null
            });

            if (error.status) {
                throw error;
            }

            if (
                error.name === 'TimeoutError' ||
                error.name === 'AbortError'
            ) {
                throw emailError(
                    'Email API request timed out.',
                    503
                );
            }

            throw emailError(
                'Email service is temporarily unavailable.',
                503
            );

        }

    };

}

// =========================================
// PRODUCTION SERVICE INSTANCE
// =========================================

export const sendReadyNotification =
    createEmailService();