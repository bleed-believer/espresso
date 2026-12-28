import { describe, it } from 'node:test';

import { InvalidRouterChildError } from './invalid-router-child.error.js';

describe('InvalidRouterChildError', () => {
    it('Describes the router and its child', (t: it.TestContext) => {
        const error = new InvalidRouterChildError('Api', 'Users');
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'InvalidRouterChildError');
        t.assert.strictEqual(error.routerName, 'Api');
        t.assert.strictEqual(error.childName, 'Users');
        t.assert.strictEqual(
            error.message,
            'Cannot use "Users" as a child of the router "Api": ' +
            'it has no endpoints and it isn\'t a router. Is a decorator missing?'
        );
    });
});
