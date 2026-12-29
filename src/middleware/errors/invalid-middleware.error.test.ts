import { describe, it } from 'node:test';

import { InvalidMiddlewareError } from './invalid-middleware.error.js';

describe('InvalidMiddlewareError', () => {
    it('Describes a value that is not a function', (t: it.TestContext) => {
        const error = new InvalidMiddlewareError('Users.list', 1, undefined);
        t.assert.ok(error instanceof TypeError);
        t.assert.strictEqual(error.name, 'InvalidMiddlewareError');
        t.assert.strictEqual(error.ownerName, 'Users.list');
        t.assert.strictEqual(error.index, 1);
        t.assert.strictEqual(
            error.message,
            'Cannot use the middleware at the index 1 of "Users.list": ' +
            'it isn\'t a function. Is there a circular import?'
        );
    });

    it('Describes an error handler', (t: it.TestContext) => {
        const handler = (_error: unknown, _req: unknown, _res: unknown, _next: unknown) => { };
        const error = new InvalidMiddlewareError('Api', 0, handler);
        t.assert.strictEqual(
            error.message,
            'Cannot use the middleware at the index 0 of "Api": ' +
            'it declares more than 3 parameters, so Express would skip it. ' +
            'Add the error handlers to the application.'
        );
    });
});
