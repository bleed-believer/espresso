import type { Request, Response } from 'express';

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
