
import {
    createHmac,
    timingSafeEqual
} from 'node:crypto';

// =========================================
// HITPAY WEBHOOK SIGNATURE VERIFICATION
// =========================================

export function verifyHitPaySignature(
    rawBody,
    signature,
    salt
) {

    if (
        !Buffer.isBuffer(rawBody) ||
        typeof signature !== 'string' ||
        !/^[a-fA-F0-9]{64}$/.test(signature) ||
        typeof salt !== 'string' ||
        !salt
    ) {
        return false;
    }

    const expected = createHmac('sha256', salt)
        .update(rawBody)
        .digest();

    const received = Buffer.from(signature, 'hex');

    return timingSafeEqual(expected, received);
}
