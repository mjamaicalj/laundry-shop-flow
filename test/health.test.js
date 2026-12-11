import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import app from '../src/app.js';

test('Health API returns a successful response', async () => {
    const server = app.listen(0, '127.0.0.1');

    try {
        await once(server, 'listening');

        const port = server.address().port;

        const response = await fetch(
            `http://127.0.0.1:${port}/api/health`
        );

        const data = await response.json();

        assert.equal(response.status, 200);
        assert.equal(data.success, true);
        assert.equal(data.system, 'LaundryShopFlow');

    } finally {
        await new Promise((resolve, reject) => {
            server.close(error => {
                if (error) reject(error);
                else resolve();
            });
        });
    }
});