import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    hashPassword,
    verifyPassword
} from '../src/utils/password.js';

test('Password is hashed instead of stored as plain text', async () => {
    const password = 'LaundryDemo123';
    const hashed = await hashPassword(password);

    assert.notEqual(hashed, password);
    assert.equal(await verifyPassword(password, hashed), true);
});

test('Incorrect password is rejected', async () => {
    const hashed = await hashPassword('LaundryDemo123');

    assert.equal(
        await verifyPassword('WrongPassword123', hashed),
        false
    );
});

test('Short password is rejected', async () => {
    await assert.rejects(
        hashPassword('1234567'),
        /at least 8 characters/
    );
});

test('Minimum password length is accepted', async () => {
    const hashed = await hashPassword('12345678');

    assert.equal(
        await verifyPassword('12345678', hashed),
        true
    );
});

test('Password exceeding 72 bytes is rejected', async () => {
    await assert.rejects(
        hashPassword('a'.repeat(73)),
        /72 bytes/
    );
});

test('Maximum password byte length is accepted', async () => {
    const password = 'a'.repeat(72);
    const hashed = await hashPassword(password);

    assert.equal(await verifyPassword(password, hashed), true);
});

test('Invalid password input is rejected during verification', async () => {
    assert.equal(await verifyPassword(null, 'sample-hash'), false);
});