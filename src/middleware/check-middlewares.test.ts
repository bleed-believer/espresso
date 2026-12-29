import type { ExpressMiddleware } from './interfaces/index.js';

import { describe, it } from 'node:test';

import { InvalidMiddlewareError } from './errors/index.js';
import { checkMiddlewares } from './check-middlewares.js';

const valid: ExpressMiddleware = (_req, _res, next) => next();

describe('checkMiddlewares()', () => {
    it('Accepts functions with up to 3 parameters', (t: it.TestContext) => {
        t.assert.doesNotThrow(() => checkMiddlewares('Api', []));
        t.assert.doesNotThrow(() => checkMiddlewares('Api', [valid, () => { }, (..._args) => { }]));
    });

    it('Rejects anything that is not a function', (t: it.TestContext) => {
        for (const value of [undefined, null, 'auth', {}, [valid]]) {
            t.assert.throws(
                () => checkMiddlewares('Api', [valid, value as unknown as ExpressMiddleware]),
                new InvalidMiddlewareError('Api', 1, value)
            );
        }
    });

    it('Rejects the error handlers', (t: it.TestContext) => {
        const handler = (_error: unknown, _req: unknown, _res: unknown, _next: unknown) => { };
        t.assert.throws(
            // The type check is what fails if the compiler starts to accept them
            // @ts-expect-error
            () => checkMiddlewares('Api', [handler]),
            new InvalidMiddlewareError('Api', 0, handler)
        );
    });
});
