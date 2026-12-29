import { describe, it } from 'node:test';

import { ExperimentalDecoratorsError } from './experimental-decorators.error.js';

describe('ExperimentalDecoratorsError', () => {
    it('Describes the decorated member', (t: it.TestContext) => {
        const error = new ExperimentalDecoratorsError('foo');
        t.assert.ok(error instanceof TypeError);
        t.assert.strictEqual(error.name, 'ExperimentalDecoratorsError');
        t.assert.strictEqual(error.key, 'foo');
        t.assert.strictEqual(
            error.message,
            'Cannot decorate "foo" as an endpoint: the standard decorators ' +
            'aren\'t supported. Enable "experimentalDecorators" in your tsconfig.json.'
        );
    });

    it('Supports symbols', (t: it.TestContext) => {
        const key = Symbol('foo');
        const error = new ExperimentalDecoratorsError(key);
        t.assert.strictEqual(error.key, key);
        t.assert.match(error.message, /"Symbol\(foo\)"/);
    });
});
