import { describe, it } from 'node:test';

import { CircularRouterError } from './circular-router.error.js';

describe('CircularRouterError', () => {
    it('Describes the cycle', (t: it.TestContext) => {
        const error = new CircularRouterError(['Api', 'Users', 'Api']);
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'CircularRouterError');
        t.assert.deepStrictEqual(error.routerNames, ['Api', 'Users', 'Api']);
        t.assert.strictEqual(
            error.message,
            'A router cannot contain itself: Api -> Users -> Api.'
        );
    });
});
