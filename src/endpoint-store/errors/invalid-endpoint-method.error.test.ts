import { describe, it } from 'node:test';

import { InvalidEndpointMethodError } from './invalid-endpoint-method.error.js';

describe('InvalidEndpointMethodError', () => {
    it('Describes the method and the decorated member', (t: it.TestContext) => {
        const error = new InvalidEndpointMethodError('GET', 'foo');
        t.assert.ok(error instanceof TypeError);
        t.assert.strictEqual(error.name, 'InvalidEndpointMethodError');
        t.assert.strictEqual(error.method, 'GET');
        t.assert.strictEqual(error.key, 'foo');
        t.assert.strictEqual(
            error.message,
            'Cannot decorate "foo" as an endpoint: ' +
            '"GET" isn\'t a supported HTTP method. Is it in lowercase?'
        );
    });

    it('Supports symbols', (t: it.TestContext) => {
        const key = Symbol('foo');
        const error = new InvalidEndpointMethodError('use', key);
        t.assert.strictEqual(error.key, key);
        t.assert.match(error.message, /"Symbol\(foo\)"/);
    });
});
