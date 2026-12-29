import { describe, it } from 'node:test';

import { isEndpointMethod } from './is-endpoint-method.js';

describe('isEndpointMethod()', () => {
    it('Accepts the supported HTTP methods', (t: it.TestContext) => {
        for (const method of ['get', 'put', 'post', 'patch', 'query', 'delete', 'options']) {
            t.assert.strictEqual(isEndpointMethod(method), true, method);
        }
    });

    it('Rejects anything else', (t: it.TestContext) => {
        // "use" and "param" exist in the router of Express, and "toString" in any object
        for (const method of ['GET', 'use', 'param', 'toString', '']) {
            t.assert.strictEqual(isEndpointMethod(method), false, method);
        }
    });
});
