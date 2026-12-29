import { describe, it } from 'node:test';

import { InvalidRouterError } from './invalid-router.error.js';

describe('InvalidRouterError', () => {
    it('Describes the class', (t: it.TestContext) => {
        const error = new InvalidRouterError('Api');
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'InvalidRouterError');
        t.assert.strictEqual(error.className, 'Api');
        t.assert.strictEqual(
            error.message,
            'Cannot use "Api" as a router: the class must be decorated with "@Router()".'
        );
    });
});
