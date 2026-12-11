import test from 'node:test';

import assert from 'node:assert/strict';

import {
    createQrService
} from '../src/services/qr.service.js';

// Small PNG fixture used for mock testing.

const sampleImage = Buffer.from(

    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRfcAAAAASUVORK5CYII=',

    'base64'

);

// =========================================
// SUCCESSFUL QR GENERATION
// =========================================

test('Generates claim QR using the external API', async t => {

    const mockFetch = t.mock.fn(async url => {

        assert.equal(

            url.hostname,

            'api.qrserver.com'

        );

        assert.equal(

            url.searchParams.get('data'),

            'DEMO-LSF-017'

        );

        return new Response(sampleImage, {

            status: 200,

            headers: {

                'Content-Type': 'image/png'

            }

        });

    });

    const generateQr = createQrService({

        fetchImpl: mockFetch

    });

    const image = await generateQr(
        'DEMO-LSF-017'
    );

    assert.deepEqual(image, sampleImage);

    assert.equal(mockFetch.mock.callCount(), 1);

});

// =========================================
// INVALID CLAIM NUMBER
// =========================================

test('Rejects invalid claim number', async t => {

    const mockFetch = t.mock.fn();

    const generateQr = createQrService({

        fetchImpl: mockFetch

    });

    await assert.rejects(

        generateQr('invalid claim!'),

        { status: 400 }

    );

    assert.equal(mockFetch.mock.callCount(), 0);

});

// =========================================
// QR CACHE
// =========================================

test('Reuses cached QR image', async t => {

    const mockFetch = t.mock.fn(async () => {

        return new Response(sampleImage, {

            status: 200,

            headers: {

                'Content-Type': 'image/png'

            }

        });

    });

    const generateQr = createQrService({

        fetchImpl: mockFetch

    });

    await generateQr('DEMO-LSF-017');

    await generateQr('DEMO-LSF-017');

    assert.equal(mockFetch.mock.callCount(), 1);

});

// =========================================
// EXTERNAL API FAILURE
// =========================================

test('Handles unsuccessful QR API response', async () => {

    const generateQr = createQrService({

        fetchImpl: async () => {

            return new Response(null, {

                status: 500

            });

        }

    });

    await assert.rejects(

        generateQr('DEMO-LSF-017'),

        { status: 502 }

    );

});

// =========================================
// RATE LIMIT HANDLING
// =========================================

test('Handles external API rate limit', async () => {

    const generateQr = createQrService({

        fetchImpl: async () => {

            return new Response(null, {

                status: 429

            });

        }

    });

    await assert.rejects(

        generateQr('DEMO-LSF-017'),

        { status: 503 }

    );

});

// =========================================
// NETWORK ERROR HANDLING
// =========================================

test('Handles unavailable external API', async () => {

    const generateQr = createQrService({

        fetchImpl: async () => {

            throw new Error('Network unavailable');

        }

    });

    await assert.rejects(

        generateQr('DEMO-LSF-017'),

        { status: 503 }

    );

});

// =========================================
// INVALID IMAGE RESPONSE
// =========================================

test('Rejects non-image response', async () => {

    const generateQr = createQrService({

        fetchImpl: async () => {

            return new Response('Invalid response', {

                status: 200,

                headers: {

                    'Content-Type': 'text/plain'

                }

            });

        }

    });

    await assert.rejects(

        generateQr('DEMO-LSF-017'),

        { status: 502 }

    );

});

test('Rejects invalid PNG data', async () => {

    const generateQr = createQrService({

        fetchImpl: async () => {

            return new Response('Not a PNG image', {

                status: 200,

                headers: {

                    'Content-Type': 'image/png'

                }

            });

        }

    });

    await assert.rejects(

        generateQr('DEMO-LSF-017'),

        { status: 502 }

    );

});