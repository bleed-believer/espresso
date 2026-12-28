import { describe, it } from 'node:test';

import { StaticEndpointError } from './static-endpoint.error.js';

describe('StaticEndpointError', () => {
    it('Describes the static method', (t: it.TestContext) => {
        const error = new StaticEndpointError('Target', 'foo');
        t.assert.ok(error instanceof TypeError);
        t.assert.strictEqual(error.name, 'StaticEndpointError');
        t.assert.strictEqual(error.className, 'Target');
        t.assert.strictEqual(error.key, 'foo');
        t.assert.strictEqual(
            error.message,
            'Cannot decorate the static method "Target.foo" as an endpoint: ' +
            'only instance methods are supported.'
        );
    });

    it('Supports symbols', (t: it.TestContext) => {
        const key = Symbol('foo');
        const error = new StaticEndpointError('Target', key);
        t.assert.strictEqual(error.key, key);
        t.assert.match(error.message, /"Target\.Symbol\(foo\)"/);
    });
});
