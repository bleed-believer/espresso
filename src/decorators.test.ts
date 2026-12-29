import type { Request, Response } from 'express';
import type { ExpressMiddleware } from './middleware/index.js';

import { describe, it } from 'node:test';

import { endpointStore, routerStore, Endpoint, Router } from './decorators.js';

describe('Endpoint()', () => {
    it('Registers the method in the shared store', (t: it.TestContext) => {
        class Users {
            @Endpoint('get', '/users')
            list(_req: Request, _res: Response): void { }

            @Endpoint('post')
            create(_req: Request, _res: Response): void { }
        }

        const endpoints = endpointStore.get(Users);
        t.assert.deepStrictEqual(
            endpoints?.map(({ method, path }) => ({ method, path })),
            [{ method: 'get', path: '/users' }, { method: 'post', path: undefined }]
        );
    });
});

describe('Endpoint() with options', () => {
    it('Registers the path and the middlewares', (t: it.TestContext) => {
        const auth: ExpressMiddleware = (_req, _res, next) => next();
        class Users {
            @Endpoint('get', { path: '/users', middlewares: [auth] })
            list(_req: Request, _res: Response): void { }

            @Endpoint('post', { middlewares: [auth] })
            create(_req: Request, _res: Response): void { }

            @Endpoint('put', {})
            replace(_req: Request, _res: Response): void { }
        }

        t.assert.deepStrictEqual(
            endpointStore.get(Users)?.map(({ method, path, middlewares }) => ({ method, path, middlewares })),
            [
                { method: 'get', path: '/users', middlewares: [auth] },
                { method: 'post', path: undefined, middlewares: [auth] },
                { method: 'put', path: undefined, middlewares: [] }
            ]
        );
    });

    it('Only accepts the middlewares inside of the options', (t: it.TestContext) => {
        const auth: ExpressMiddleware = (_req, _res, next) => next();

        // The type check is what fails if the compiler starts to accept it
        // @ts-expect-error
        t.assert.strictEqual(typeof Endpoint('get', [auth]), 'function');
    });
});

describe('Router()', () => {
    it('Registers the class in the shared store', (t: it.TestContext) => {
        @Router({ path: '/api', children: [] })
        class Api { }

        t.assert.deepStrictEqual(routerStore.get(Api), []);
    });

    it('Finds the endpoints declared with "@Endpoint()"', (t: it.TestContext) => {
        class Users {
            @Endpoint('get', '/users')
            list(_req: Request, _res: Response): void { }
        }

        @Router({ path: '/api', children: [Users] })
        class Api { }

        const endpoints = routerStore.get(Api);
        t.assert.deepStrictEqual(
            endpoints?.map(({ method, path }) => ({ method, path })),
            [{ method: 'get', path: '/api/users' }]
        );
    });
});
