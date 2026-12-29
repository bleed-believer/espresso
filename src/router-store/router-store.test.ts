import type { EndpointStoreObject, RouterOptions } from './interfaces/index.js';
import type { ExpressMiddleware } from '../middleware/index.js';
import type { EndpointResult } from '../endpoint-store/index.js';

import { describe, it } from 'node:test';

import { RouterWithEndpointsError, InvalidRouterChildError, RepeatedParameterError, CircularRouterError } from './errors/index.js';
import { InvalidMiddlewareError } from '../middleware/index.js';
import { RouterStore } from './router-store.js';

class Users { }
class Posts { }

const endpoint = (path?: string): EndpointResult => ({
    callback() { },
    method: 'get',
    path
});

const fakeEndpointStore = (
    ...entries: [new() => object, EndpointResult[]][]
): EndpointStoreObject => {
    const endpoints = new Map(entries);
    return { get: x => endpoints.get(x) ?? null };
};

describe('RouterStore.set()', () => {
    it('Rejects a class that already has endpoints', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint('/users')]]));

        t.assert.throws(
            () => store.set({ children: [] })(Users),
            new RouterWithEndpointsError('Users')
        );

        t.assert.strictEqual(store.get(Users), null);
    });
});

describe('RouterStore with middlewares', () => {
    const createMiddleware = (): ExpressMiddleware => (_req, _res, next) => next();

    it('Puts the ones of the outermost router first', (t: it.TestContext) => {
        const [ api, users, own ] = [createMiddleware(), createMiddleware(), createMiddleware()];
        const original: EndpointResult = { ...endpoint('/:id'), middlewares: [own] };
        const store = new RouterStore(fakeEndpointStore(
            [Users, [original, endpoint()]],
            [Posts, [endpoint('/posts')]]
        ));

        @store.set({ path: '/users', middlewares: [users], children: [Users] })
        class UsersRouter { }

        @store.set({ path: '/api', middlewares: [api], children: [UsersRouter, Posts] })
        class Api { }

        // Compared by reference, because all of them have the same code
        const result = store.get(Api)!.map(x => x.middlewares!);
        const expected = [[api, users, own], [api, users], [api]];
        t.assert.deepStrictEqual(result.map(x => x.length), [3, 2, 1]);
        t.assert.ok(result.every((x, i) => x.every((y, j) => y === expected[i][j])));

        // The nested router doesn't keep the ones of its parent
        t.assert.strictEqual(store.get(UsersRouter)?.[0].middlewares?.length, 2);
        t.assert.strictEqual(original.middlewares?.length, 1);
    });

    it('Rejects the invalid ones without registering the router', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore());
        const missing = undefined as unknown as ExpressMiddleware;

        t.assert.throws(
            () => store.set({ middlewares: [createMiddleware(), missing], children: [] })(Users),
            new InvalidMiddlewareError('Users', 1, undefined)
        );

        t.assert.strictEqual(store.get(Users), null);
    });
});

describe('RouterStore.get()', () => {
    it('Returns null when the class is not a router', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint('/users')]]));

        t.assert.strictEqual(store.get(Users), null);
    });

    it('Returns an empty array when the router has no children', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore());

        @store.set({ path: '/api', children: [] })
        class Api { }

        t.assert.deepStrictEqual(store.get(Api), []);
    });

    it('Adds its path to the endpoints, in the order of the children', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore(
            [Users, [endpoint('/users/me'), endpoint('/users/:id')]],
            [Posts, [endpoint('posts'), endpoint()]]
        ));

        @store.set({ path: '/api', children: [Posts, Users] })
        class Api { }

        t.assert.deepStrictEqual(
            store.get(Api)?.map(x => x.path),
            ['/api/posts', '/api', '/api/users/me', '/api/users/:id']
        );
    });

    it('Keeps the paths of the endpoints when it has no path', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore(
            [Users, [endpoint('/users'), endpoint()]]
        ));

        @store.set({ children: [Users] })
        class Api { }

        t.assert.deepStrictEqual(store.get(Api)?.map(x => x.path), ['/users', undefined]);
    });

    it('Accumulates the paths of the nested routers', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore(
            [Users, [endpoint('/:id')]],
            [Posts, [endpoint('/posts')]]
        ));

        @store.set({ path: '/users', children: [Users] })
        class UsersRouter { }

        @store.set({ children: [UsersRouter] })
        class V1 { }

        @store.set({ path: '/api', children: [V1, Posts] })
        class Api { }

        t.assert.deepStrictEqual(store.get(Api)?.map(x => x.path), ['/api/users/:id', '/api/posts']);
        t.assert.deepStrictEqual(store.get(UsersRouter)?.map(x => x.path), ['/users/:id']);
    });

    it('Joins the optional groups of the nested routers', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint(), endpoint('{:id}')]]));

        @store.set({ path: 'users', children: [Users] })
        class UsersRouter { }

        // The slashes on both sides of the group aren't repeated
        @store.set({ path: '{/:lang/}', children: [UsersRouter] })
        class Lang { }

        @store.set({ path: 'api', children: [Lang] })
        class Api { }

        t.assert.deepStrictEqual(
            store.get(Api)?.map(x => x.path),
            ['/api{/:lang}/users', '/api{/:lang}/users{/:id}']
        );
    });

    it('Tells apart the root path from no path at all', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint(), endpoint('/')]]));

        @store.set({ children: [Users] })
        class V1 { }

        @store.set({ children: [V1] })
        class Api { }

        t.assert.deepStrictEqual(store.get(Api)?.map(x => x.path), [undefined, '/']);
    });

    it('Supports the same child in several routers', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint('/users')]]));

        @store.set({ path: '/v1', children: [Users] })
        class V1 { }

        @store.set({ path: '/v2', children: [Users] })
        class V2 { }

        @store.set({ children: [V1, V2] })
        class Api { }

        t.assert.deepStrictEqual(store.get(Api)?.map(x => x.path), ['/v1/users', '/v2/users']);
    });

    it('Keeps the method and the callback without altering the original', (t: it.TestContext) => {
        const original: EndpointResult = { ...endpoint('/users'), method: 'post' };
        const store = new RouterStore(fakeEndpointStore([Users, [original]]));

        @store.set({ path: '/api', children: [Users] })
        class Api { }

        const [ result ] = store.get(Api)!;
        t.assert.strictEqual(result.method, 'post');
        t.assert.strictEqual(result.callback, original.callback);
        t.assert.strictEqual(original.path, '/users');
    });

    it('Rejects a child without endpoints that is not a router', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore([Users, [endpoint('/users')]]));

        @store.set({ path: '/v1', children: [Users, Posts] })
        class V1 { }

        @store.set({ path: '/api', children: [V1] })
        class Api { }

        t.assert.throws(() => store.get(Api), new InvalidRouterChildError('V1', 'Posts'));
    });

    it('Rejects a child that is not defined', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore());
        const missing = undefined as unknown as new() => object;

        @store.set({ children: [missing] })
        class Api { }

        t.assert.throws(() => store.get(Api), new InvalidRouterChildError('Api', 'undefined'));
    });

    it('Rejects a router that contains itself', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore());
        const options: RouterOptions = { children: [] };

        @store.set(options)
        class V1 { }

        @store.set({ children: [V1] })
        class V2 { }

        @store.set({ children: [V2] })
        class Api { }

        options.children.push(V1);
        t.assert.throws(() => store.get(V1), new CircularRouterError(['V1', 'V1']));

        // "Api" only leads to the cycle, so it isn't part of it
        options.children = [V2];
        t.assert.throws(() => store.get(Api), new CircularRouterError(['V2', 'V1', 'V2']));
    });

    it('Rejects a parameter repeated in the path of an endpoint', (t: it.TestContext) => {
        const store = new RouterStore(fakeEndpointStore(
            [Users, [endpoint(':id')]],
            [Posts, [endpoint(':postId')]]
        ));

        @store.set({ path: 'users', children: [Users] })
        class UsersRouter { }

        @store.set({ path: 'posts', children: [Posts] })
        class PostsRouter { }

        @store.set({ path: 'tenants/:id', children: [PostsRouter, UsersRouter] })
        class Tenants { }

        t.assert.throws(
            () => store.get(Tenants),
            new RepeatedParameterError('id', '/tenants/:id/users/:id')
        );

        // The routers are valid on their own
        t.assert.strictEqual(store.get(UsersRouter)?.[0].path, '/users/:id');
        t.assert.strictEqual(store.get(PostsRouter)?.[0].path, '/posts/:postId');
    });

    it('Does not share routers between stores', (t: it.TestContext) => {
        const storeA = new RouterStore(fakeEndpointStore());
        const storeB = new RouterStore(fakeEndpointStore());

        @storeA.set({ children: [] })
        class Api { }

        t.assert.deepStrictEqual(storeA.get(Api), []);
        t.assert.strictEqual(storeB.get(Api), null);
    });
});
