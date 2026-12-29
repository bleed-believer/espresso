import { describe, it } from 'node:test';

import { RepeatedParameterError } from './repeated-parameter.error.js';

describe('RepeatedParameterError', () => {
    it('Describes the parameter and the path', (t: it.TestContext) => {
        const error = new RepeatedParameterError('id', '/tenants/:id/boxes/:id');
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'RepeatedParameterError');
        t.assert.strictEqual(error.parameter, 'id');
        t.assert.strictEqual(error.path, '/tenants/:id/boxes/:id');
        t.assert.strictEqual(
            error.message,
            'Cannot use the path "/tenants/:id/boxes/:id": the parameter "id" is repeated, ' +
            'so the endpoint would only receive one of its values. Rename one of them.'
        );
    });
});
