import { describe, it } from 'node:test';

import { InvalidEndpointTargetError } from './invalid-endpoint-target.error.js';

describe('InvalidEndpointTargetError', () => {
    it('Describes the decorated member', (t: it.TestContext) => {
        const error = new InvalidEndpointTargetError('foo');
        t.assert.ok(error instanceof TypeError);
        t.assert.strictEqual(error.name, 'InvalidEndpointTargetError');
        t.assert.strictEqual(error.key, 'foo');
        t.assert.strictEqual(
            error.message,
            'Cannot decorate "foo" as an endpoint: ' +
            'the target must be the prototype of a class.'
        );
    });

    it('Supports symbols', (t: it.TestContext) => {
        const key = Symbol('foo');
        const error = new InvalidEndpointTargetError(key);
        t.assert.strictEqual(error.key, key);
        t.assert.match(error.message, /"Symbol\(foo\)"/);
    });
});
