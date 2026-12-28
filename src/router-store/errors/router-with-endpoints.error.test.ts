import { describe, it } from 'node:test';

import { RouterWithEndpointsError } from './router-with-endpoints.error.js';

describe('RouterWithEndpointsError', () => {
    it('Describes the class', (t: it.TestContext) => {
        const error = new RouterWithEndpointsError('Users');
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'RouterWithEndpointsError');
        t.assert.strictEqual(error.className, 'Users');
        t.assert.strictEqual(
            error.message,
            'Cannot use "Users" as a router, because it already has endpoints: ' +
            'a class can be a controller or a router, but not both.'
        );
    });
});
