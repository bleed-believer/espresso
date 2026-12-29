import type { Request, Response } from 'express';
import type { EndpointMethod, EndpointResult } from '../endpoint-store/index.js';
import type { UseEspressoRouterOptions, UseEspressoRouterInject } from './interfaces/index.js';

import { describe, it } from 'node:test';

import { InvalidRouterError } from './errors/index.js';
import { useEspressoRouter } from './use-espresso-router.js';
import { Router } from '../decorators.js';

class Api { }

const fakeInject = (...endpoints: EndpointResult[]): UseEspressoRouterInject => ({
    routerStore: { get: x => x === Api ? endpoints : null }
});

/** Sends a request without a server. Resolves with what the endpoint or `next` received. */
const send = (inject: UseEspressoRouterInject, method: string, url: string, options?: UseEspressoRouterOptions) => {
    return new Promise<{ body?: string; next?: unknown[] }>(resolve => {
        const req = { method, url } as Request;
        const res = { end: (body: string) => resolve({ body }) } as Response;
        useEspressoRouter(Api, options, inject)(req, res, (...next: unknown[]) => resolve({ next }));
    });
};

describe('useEspressoRouter()', () => {
    it('Rejects a class that is not a router', (t: it.TestContext) => {
        class Other { }

        t.assert.throws(() => useEspressoRouter(Other, undefined, fakeInject()), new InvalidRouterError('Other'));
    });

    it('Uses the routers of the decorators by default', (t: it.TestContext) => {
        @Router({ path: '/api', children: [] })
        class Decorated { }

        t.assert.doesNotThrow(() => useEspressoRouter(Decorated));
        t.assert.throws(() => useEspressoRouter(Api), new InvalidRouterError('Api'));
    });

    it('Propagates the errors of the store', (t: it.TestContext) => {
        const error = new Error('failed');
        const inject: UseEspressoRouterInject = {
            routerStore: { get() { throw error; } }
        };

        t.assert.throws(() => useEspressoRouter(Api, undefined, inject), error);
    });

    it('Calls the endpoint of each HTTP method', async (t: it.TestContext) => {
        const methods: EndpointMethod[] = ['get', 'put', 'post', 'patch', 'query', 'delete', 'options'];
        const inject = fakeInject(...methods.map(method => ({
            callback: (_: Request, res: Response) => { res.end(method); },
            path: '/users',
            method
        })));

        for (const method of methods) {
            const result = await send(inject, method.toUpperCase(), '/users');
            t.assert.deepStrictEqual(result, { body: method });
        }
    });

    it('Fills the parameters of the path', async (t: it.TestContext) => {
        const inject = fakeInject({
            callback: (req, res) => { res.end(req.params.id); },
            path: '/users/:id',
            method: 'get'
        });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/users/5'), { body: '5' });
    });

    it('Keeps the parameters of the path where it is mounted', (t: it.TestContext) => {
        const received: object[] = [];
        const inject = fakeInject({
            callback: req => { received.push({ ...req.params }); },
            path: '/users/:id',
            method: 'get'
        });

        // Express fills "params" with the ones of the mount path before calling the middleware
        for (const params of [{ tenantId: '7' }, { tenantId: '7', id: '1' }]) {
            const req = { method: 'GET', url: '/users/5', params } as unknown as Request;
            useEspressoRouter(Api, undefined, inject)(req, {} as Response, () => { });
        }

        // With the same name, the parameter of the endpoint wins
        t.assert.deepStrictEqual(received, [
            { tenantId: '7', id: '5' },
            { tenantId: '7', id: '5' }
        ]);
    });

    it('Uses the root path when the endpoint has no path', async (t: it.TestContext) => {
        const inject = fakeInject({
            callback: (_, res) => { res.end('root'); },
            method: 'get'
        });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/'), { body: 'root' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/users'), { next: [undefined] });
    });

    it('Calls the first endpoint that matches', async (t: it.TestContext) => {
        const inject = fakeInject(
            { callback: (_, res) => { res.end('me'); }, path: '/users/me', method: 'get' },
            { callback: (_, res) => { res.end('id'); }, path: '/users/:id', method: 'get' }
        );

        t.assert.deepStrictEqual(await send(inject, 'GET', '/users/me'), { body: 'me' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/users/5'), { body: 'id' });
    });

    it('Leaves the unknown routes to the application', async (t: it.TestContext) => {
        const inject = fakeInject({ callback() { }, path: '/users', method: 'get' });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/posts'), { next: [undefined] });
        t.assert.deepStrictEqual(await send(inject, 'POST', '/users'), { next: [undefined] });
    });

    it('Sends the errors to the application', async (t: it.TestContext) => {
        const error = new Error('failed');
        const inject = fakeInject(
            { callback() { throw error; }, path: '/sync', method: 'get' },
            { async callback() { throw error; }, path: '/async', method: 'get' }
        );

        for (const url of ['/sync', '/async']) {
            const { next } = await send(inject, 'GET', url);
            t.assert.strictEqual(next?.length, 1);
            t.assert.strictEqual(next[0], error);
        }
    });

    it('Calls the middlewares in order before the endpoint', async (t: it.TestContext) => {
        const calls: string[] = [];
        const inject = fakeInject({
            middlewares: [
                (_req, _res, next) => { calls.push('first'); next(); },
                async (_req, _res, next) => { calls.push('second'); next(); }
            ],
            callback: (_, res) => { calls.push('endpoint'); res.end('users'); },
            path: '/users',
            method: 'get'
        });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/posts'), { next: [undefined] });
        t.assert.deepStrictEqual(calls, []);

        t.assert.deepStrictEqual(await send(inject, 'GET', '/users'), { body: 'users' });
        t.assert.deepStrictEqual(calls, ['first', 'second', 'endpoint']);
    });

    it('Ignores the case and the slash at the end by default', async (t: it.TestContext) => {
        const inject = fakeInject({
            callback: (_, res) => { res.end('users'); },
            path: '/users',
            method: 'get'
        });

        for (const url of ['/users', '/USERS', '/users/']) {
            t.assert.deepStrictEqual(await send(inject, 'GET', url), { body: 'users' }, url);
        }
    });

    it('Tells apart the case with "caseSensitive"', async (t: it.TestContext) => {
        const options: UseEspressoRouterOptions = { caseSensitive: true };
        const inject = fakeInject({
            callback: (_, res) => { res.end('users'); },
            path: '/users',
            method: 'get'
        });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/users', options), { body: 'users' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/users/', options), { body: 'users' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/USERS', options), { next: [undefined] });
    });

    it('Tells apart the slash at the end with "strict"', async (t: it.TestContext) => {
        const options: UseEspressoRouterOptions = { strict: true };
        const inject = fakeInject({
            callback: (_, res) => { res.end('users'); },
            path: '/users',
            method: 'get'
        });

        t.assert.deepStrictEqual(await send(inject, 'GET', '/users', options), { body: 'users' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/USERS', options), { body: 'users' });
        t.assert.deepStrictEqual(await send(inject, 'GET', '/users/', options), { next: [undefined] });
    });

    it('Matches the root when the whole path is optional', async (t: it.TestContext) => {
        const inject = (path: string) => fakeInject({
            callback: (req, res) => { res.end(JSON.stringify(req.params)); },
            method: 'get',
            path
        });

        for (const strict of [false, true]) {
            const wildcard = inject('{/*path}');
            t.assert.deepStrictEqual(await send(wildcard, 'GET', '/', { strict }), { body: '{}' });
            t.assert.deepStrictEqual(await send(wildcard, 'GET', '/a/b', { strict }), { body: '{"path":["a","b"]}' });

            // Each group still works without the ones before it
            const groups = inject('{/v:version}{/users}');
            for (const [ url, body ] of [['/', '{}'], ['/users', '{}'], ['/v1', '{"version":"1"}'], ['/v1/users', '{"version":"1"}']]) {
                t.assert.deepStrictEqual(await send(groups, 'GET', url, { strict }), { body }, url);
            }
        }

        // The slash at the end is still told apart
        t.assert.deepStrictEqual(await send(inject('{/:id}'), 'GET', '/5/', { strict: true }), { next: [undefined] });
    });

    it('Prints the endpoints only with "verbose"', (t: it.TestContext) => {
        const messages: string[] = [];
        const inject: UseEspressoRouterInject = {
            log: message => { messages.push(message); },
            ...fakeInject(
                { callback() { }, path: '/users', method: 'get' },
                { callback() { }, path: '/users/:id', method: 'delete' },
                { callback() { }, path: '/users', method: 'options' },
                { callback() { }, method: 'post' }
            )
        };

        useEspressoRouter(Api, undefined, inject);
        useEspressoRouter(Api, { verbose: false }, inject);
        t.assert.deepStrictEqual(messages, []);

        useEspressoRouter(Api, { verbose: true }, inject);
        t.assert.deepStrictEqual(messages, [
            'GET     /users',
            'DELETE  /users/:id',
            'OPTIONS /users',
            'POST    /'
        ]);
    });
});
