// =========================================
// LAUNDRYSHOPFLOW — GOQR API INTEGRATION
// =========================================

const QR_API_URL =
    'https://api.qrserver.com/v1/create-qr-code/';

const CACHE_DURATION = 60 * 60 * 1000;

const MAX_CACHE_ITEMS = 100;

const MAX_IMAGE_BYTES = 1024 * 1024;

const PNG_SIGNATURE = Buffer.from([
    137, 80, 78, 71, 13, 10, 26, 10
]);

function qrError(message, status = 502) {

    const error = new Error(message);

    error.status = status;

    return error;

}

// =========================================
// CREATE QR SERVICE
// =========================================

export function createQrService({
    fetchImpl = globalThis.fetch
} = {}) {

    const cache = new Map();

    return async function generateClaimQr(claimNumber) {

        // Validate the claim number.

        if (
            typeof claimNumber !== 'string' ||
            !/^[A-Z0-9-]{3,64}$/.test(claimNumber)
        ) {

            throw qrError(
                'Invalid claim number.',
                400
            );

        }

        // Check whether a QR image is already cached.

        const cached = cache.get(claimNumber);

        if (
            cached &&
            cached.expiresAt > Date.now()
        ) {

            return cached.image;

        }

        if (cached) {

            cache.delete(claimNumber);

        }

        // Construct the external API request.

        const url = new URL(QR_API_URL);

        url.searchParams.set('size', '250x250');

        url.searchParams.set('data', claimNumber);

        url.searchParams.set('format', 'png');

        url.searchParams.set('ecc', 'M');

        url.searchParams.set('qzone', '4');

        let response;
        let image;

        try {

            response = await fetchImpl(url, {

                method: 'GET',

                headers: {
                    Accept: 'image/png'
                },

                signal: AbortSignal.timeout(10000),

                redirect: 'error'

            });

            // Handle API rate limits.

            if (response.status === 429) {

                throw qrError(
                    'QR service is busy. Please try again.',
                    503
                );

            }

            // Handle unsuccessful API responses.

            if (!response.ok) {

                throw qrError(
                    'Unable to generate the QR code.'
                );

            }

            const contentType =
                response.headers.get('content-type') || '';

            if (!contentType.startsWith('image/png')) {

                throw qrError(
                    'The QR provider returned an invalid image.'
                );

            }

            const contentLength = Number(
                response.headers.get('content-length')
            );

            if (contentLength > MAX_IMAGE_BYTES) {

                throw qrError(
                    'The QR image exceeds the allowed size.'
                );

            }

            image = Buffer.from(
                await response.arrayBuffer()
            );

            if (
                image.length <= PNG_SIGNATURE.length ||
                image.length > MAX_IMAGE_BYTES ||
                !image.subarray(0, 8).equals(PNG_SIGNATURE)
            ) {

                throw qrError(
                    'Invalid QR image received.'
                );

            }

        } catch (error) {

            if (error.status) {

                throw error;

            }

            throw qrError(
                'QR service is temporarily unavailable. Please try again.',
                503
            );

        }

        // Limit the cache size.

        if (cache.size >= MAX_CACHE_ITEMS) {

            const oldestKey =
                cache.keys().next().value;

            cache.delete(oldestKey);

        }

        // Store the successfully generated image.

        cache.set(claimNumber, {

            image,

            expiresAt: Date.now() + CACHE_DURATION

        });

        return image;

    };

}

// Create the reusable production QR service.

export const generateClaimQr = createQrService();