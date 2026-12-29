import type { Request, Response } from 'express';
import type { ExpressMiddleware } from '../middleware/index.js';
import type { EndpointMethod } from './interfaces/index.js';

import { describe, it } from 'node:test';

import { ExperimentalDecoratorsError, InvalidEndpointMethodError, InvalidEndpointTargetError, StaticEndpointError } from './errors/index.js';
import { InvalidMiddlewareError } from '../middleware/index.js';
import { EndpointStore } from './endpoint-store.js';

describe('EndpointStore', () => {
    it('Registers endpoints and reads them by class', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Pendejo {
            @store.set('get')
            foo(req: Request, res: Response): void {
                res.end('Pendejo.foo()');
            }
            
            @store.set('post')
            bar(req: Request, res: Response): void {
                res.end('Pendejo.bar()');
            }
        }

        class Joder {
            @store.set('get')
            foo(req: Request, res: Response): void {
                res.end('Joder.foo()');
            }
            
            @store.set('post')
            bar(req: Request, res: Response): void {
                res.end('Joder.bar()');
            }
        }

        const [ pendejoFoo, pendejoBar ] = store.get(Pendejo)!;
        const [ joderFoo, joderBar ] = store.get(Joder)!;

        t.assert.strictEqual(pendejoFoo.method, 'get');
        t.assert.strictEqual(pendejoBar.method, 'post');
        t.assert.strictEqual(joderFoo.method, 'get');
        t.assert.strictEqual(joderBar.method, 'post');

        const out: string[] = [];
        const req = { } as Request;
        const res = {
            end(v: string) {
                out.push(v);
            }
        } as Response;

        pendejoFoo.callback(req, res);
        pendejoBar.callback(req, res);
        joderFoo.callback(req, res);
        joderBar.callback(req, res);

        t.assert.deepStrictEqual(out, [
            'Pendejo.foo()',
            'Pendejo.bar()',
            'Joder.foo()',
            'Joder.bar()'
        ]);
    });
});

const fakeHttp = () => {
    const out: string[] = [];
    const req = { } as Request;
    const res = {
        end(v: string) {
            out.push(v);
        }
    } as Response;

    return { req, res, out };
};

describe('EndpointStore.set()', () => {
    it('Keeps every HTTP method and path as given', (t: it.TestContext) => {
        const store = new EndpointStore();
        const methods: EndpointMethod[] = ['get', 'put', 'post', 'patch', 'query', 'delete', 'options'];

        class Target {
            foo(req: Request, res: Response): void { }
        }

        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'foo')!;
        for (const method of methods) {
            store.set(method, `/${method}/:id`)(Target.prototype, 'foo', descriptor);
        }

        t.assert.deepStrictEqual(
            store.get(Target)?.map(({ method, path }) => ({ method, path })),
            methods.map(method => ({ method, path: `/${method}/:id` }))
        );
    });

    it('Tells apart a missing path from an empty one', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('get')
            foo(req: Request, res: Response): void { }

            @store.set('get', '')
            bar(req: Request, res: Response): void { }
        }

        t.assert.deepStrictEqual(store.get(Target)?.map(x => x.path), [undefined, '']);
    });

    it('Registers all the decorators of a same method, bottom to top', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('post', '/top')
            @store.set('get', '/bottom')
            foo(req: Request, res: Response): void {
                res.end('foo');
            }
        }

        const { req, res, out } = fakeHttp();
        const endpoints = store.get(Target)!;
        endpoints.forEach(x => x.callback(req, res));

        t.assert.deepStrictEqual(endpoints.map(x => x.path), ['/bottom', '/top']);
        t.assert.deepStrictEqual(out, ['foo', 'foo']);
    });

    it('Supports symbols as method names', (t: it.TestContext) => {
        const store = new EndpointStore();
        const key = Symbol('foo');
        class Target {
            @store.set('get')
            [key](req: Request, res: Response): void {
                res.end('symbol');
            }
        }

        const { req, res, out } = fakeHttp();
        store.get(Target)![0].callback(req, res);
        t.assert.deepStrictEqual(out, ['symbol']);
    });

    it('Does not mix classes with the same name', (t: it.TestContext) => {
        const store = new EndpointStore();
        const create = (value: string) => {
            class Target {
                @store.set('get')
                foo(req: Request, res: Response): void {
                    res.end(value);
                }
            }

            return Target;
        };

        const first = create('first');
        const second = create('second');

        const { req, res, out } = fakeHttp();
        store.get(second)?.forEach(x => x.callback(req, res));
        store.get(first)?.forEach(x => x.callback(req, res));
        t.assert.deepStrictEqual(out, ['second', 'first']);
    });

    it('Does not share endpoints between stores', (t: it.TestContext) => {
        const storeA = new EndpointStore();
        const storeB = new EndpointStore();
        class Target {
            @storeA.set('get', '/a')
            foo(req: Request, res: Response): void { }

            @storeB.set('get', '/b')
            bar(req: Request, res: Response): void { }
        }

        t.assert.deepStrictEqual(storeA.get(Target)?.map(x => x.path), ['/a']);
        t.assert.deepStrictEqual(storeB.get(Target)?.map(x => x.path), ['/b']);
    });

    it('Rejects static methods without registering them', (t: it.TestContext) => {
        const store = new EndpointStore();
        const rejected: (new() => object)[] = [];
        t.assert.throws(() => {
            class Target {
                static {
                    rejected.push(this);
                }

                @store.set('get')
                static foo(req: Request, res: Response): void { }
            }
        }, new StaticEndpointError('Target', 'foo'));

        t.assert.strictEqual(rejected.length, 1);
        t.assert.strictEqual(store.get(rejected[0]), null);
    });

    it('Keeps working after rejecting a method', (t: it.TestContext) => {
        const store = new EndpointStore();
        t.assert.throws(() => {
            class Wrong {
                @store.set('get', '/wrong')
                static foo(req: Request, res: Response): void { }
            }
        }, StaticEndpointError);

        class Right {
            @store.set('get', '/right')
            foo(req: Request, res: Response): void { }
        }

        t.assert.deepStrictEqual(store.get(Right)?.map(x => x.path), ['/right']);
    });

    it('Rejects targets that are not a class prototype', (t: it.TestContext) => {
        const store = new EndpointStore();
        const target = {
            foo(req: Request, res: Response): void { }
        };

        class Target {
            foo(req: Request, res: Response): void { }
        }

        const descriptor = Object.getOwnPropertyDescriptor(target, 'foo')!;
        const error = new InvalidEndpointTargetError('foo');

        t.assert.throws(() => store.set('get')(target, 'foo', descriptor), error);
        t.assert.throws(() => store.set('get')(new Target(), 'foo', descriptor), error);
        t.assert.strictEqual(store.get(Target), null);
        t.assert.strictEqual(store.get(Object), null);
    });

    it('Rejects the HTTP methods that are not supported', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            foo(req: Request, res: Response): void { }
        }

        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'foo')!;
        for (const method of ['GET', 'use']) {
            t.assert.throws(
                () => store.set(method as EndpointMethod)(Target.prototype, 'foo', descriptor),
                new InvalidEndpointMethodError(method, 'foo')
            );
        }

        t.assert.strictEqual(store.get(Target), null);
    });

    it('Rejects the invalid middlewares without registering the method', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            foo(req: Request, res: Response): void { }
        }

        const missing = undefined as unknown as ExpressMiddleware;
        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'foo')!;
        t.assert.throws(
            () => store.set('get', { middlewares: [missing] })(Target.prototype, 'foo', descriptor),
            new InvalidMiddlewareError('Target.foo', 0, undefined)
        );

        t.assert.strictEqual(store.get(Target), null);
    });

    it('Rejects the standard decorators', (t: it.TestContext) => {
        // They're called with the method itself and a context object
        const store = new EndpointStore();
        const decorate = store.set('get') as unknown as (value: Function, context: object) => void;

        t.assert.throws(
            () => decorate(function foo() { }, { kind: 'method', name: 'foo', static: false }),
            new ExperimentalDecoratorsError('foo')
        );
    });

    it('Accepts methods with fewer parameters', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('get')
            none(): void { }

            @store.set('put')
            one(req: Request): void { }

            @store.set('post')
            async asyncNone(): Promise<void> { }

            @store.set('patch')
            async asyncOne(req: Request): Promise<void> { }
        }

        t.assert.deepStrictEqual(
            store.get(Target)?.map(x => x.method),
            ['get', 'put', 'post', 'patch']
        );
    });

    it('Only accepts methods with the signature of an endpoint', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            // The type check is what fails if the compiler starts to accept them
            // @ts-expect-error
            @store.set('get')
            extraParameter(req: Request, res: Response, extra: number): void { }

            // @ts-expect-error
            @store.set('put')
            wrongParameter(req: number): void { }

            // @ts-expect-error
            @store.set('post')
            wrongResult(): string { return ''; }
        }

        // Only the types reject them
        t.assert.strictEqual(store.get(Target)?.length, 3);
    });
});

describe('EndpointStore.get()', () => {
    it('Returns null when the class has no endpoints', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Decorated {
            @store.set('get')
            foo(req: Request, res: Response): void { }
        }

        class Plain {
            foo(req: Request, res: Response): void { }
        }

        t.assert.strictEqual(new EndpointStore().get(Decorated), null);
        t.assert.strictEqual(store.get(Plain), null);
        t.assert.strictEqual(store.get(Decorated)?.length, 1);
    });

    it('Returns a snapshot that cannot alter the store', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('get', '/foo')
            foo(req: Request, res: Response): void { }

            bar(req: Request, res: Response): void { }
        }

        const before = store.get(Target)!;
        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'bar')!;
        store.set('get', '/bar')(Target.prototype, 'bar', descriptor);

        t.assert.strictEqual(before.length, 1);
        before[0].path = '/hacked';
        before.length = 0;

        t.assert.deepStrictEqual(store.get(Target)?.map(x => x.path), ['/foo', '/bar']);
    });

    it('Returns the middlewares in a new array', (t: it.TestContext) => {
        const store = new EndpointStore();
        const auth: ExpressMiddleware = (_req, _res, next) => next();
        class Target {
            @store.set('get', { path: '/foo', middlewares: [auth] })
            foo(req: Request, res: Response): void { }

            @store.set('get', '/bar')
            bar(req: Request, res: Response): void { }
        }

        store.get(Target)![0].middlewares!.length = 0;
        t.assert.deepStrictEqual(store.get(Target)?.map(x => x.middlewares), [[auth], []]);
    });

    it('Keeps the order in which the methods are declared', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('get', '/users/me')
            zeta(req: Request, res: Response): void { }

            @store.set('get', '/users/:id')
            alpha(req: Request, res: Response): void { }

            @store.set('post', '/users')
            media(req: Request, res: Response): void { }
        }

        t.assert.deepStrictEqual(
            store.get(Target)?.map(x => x.path),
            ['/users/me', '/users/:id', '/users']
        );
    });

    it('Only accepts classes that can be created without arguments', (t: it.TestContext) => {
        const store = new EndpointStore();
        abstract class Abstract { }
        class WithArguments {
            constructor(value: string) { }
        }

        // The type check is what fails if the compiler starts to accept them
        // @ts-expect-error
        t.assert.strictEqual(store.get(Abstract), null);
        // @ts-expect-error
        t.assert.strictEqual(store.get(WithArguments), null);
    });
});

describe('EndpointResult.callback()', () => {
    it('Creates one instance per call, and none before', (t: it.TestContext) => {
        const store = new EndpointStore();
        const instances: Target[] = [];
        class Target {
            constructor() {
                instances.push(this);
            }

            @store.set('get')
            foo(req: Request, res: Response): void { }
        }

        const { req, res } = fakeHttp();
        const [ endpoint ] = store.get(Target)!;
        t.assert.strictEqual(instances.length, 0);

        endpoint.callback(req, res);
        endpoint.callback(req, res);
        t.assert.strictEqual(instances.length, 2);
        t.assert.notStrictEqual(instances[0], instances[1]);
    });

    it('Keeps "this" and private members, even when detached', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            #count = 0;

            #next(): string {
                return `${++this.#count}`;
            }

            @store.set('get')
            foo(req: Request, res: Response): void {
                res.end(this.#next());
            }
        }

        const { req, res, out } = fakeHttp();
        const { callback } = store.get(Target)![0];
        callback(req, res);
        callback(req, res);
        t.assert.deepStrictEqual(out, ['1', '1']);
    });

    it('Isolates the state of concurrent calls', async (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            #id = '';

            @store.set('get')
            async foo(req: Request, res: Response): Promise<void> {
                this.#id = req.url;
                await Promise.resolve();
                res.end(this.#id);
            }
        }

        const { res, out } = fakeHttp();
        const [ endpoint ] = store.get(Target)!;
        await Promise.all(['/a', '/b', '/c'].map(url =>
            endpoint.callback({ url } as Request, res)
        ));

        t.assert.deepStrictEqual(out, ['/a', '/b', '/c']);
    });

    it('Forwards the very same "req" and "res"', (t: it.TestContext) => {
        const store = new EndpointStore();
        const args: unknown[] = [];
        class Target {
            @store.set('get')
            foo(...received: [req: Request, res: Response]): void {
                args.push(...received);
            }
        }

        const { req, res } = fakeHttp();
        store.get(Target)![0].callback(req, res);
        t.assert.strictEqual(args.length, 2);
        t.assert.strictEqual(args[0], req);
        t.assert.strictEqual(args[1], res);
    });

    it('Propagates sync errors, rejections and constructor errors', async (t: it.TestContext) => {
        const store = new EndpointStore();
        class Target {
            @store.set('get')
            sync(req: Request, res: Response): void {
                throw new Error('sync');
            }

            @store.set('get')
            async async(req: Request, res: Response): Promise<void> {
                throw new Error('async');
            }
        }

        class Broken {
            constructor() {
                throw new Error('constructor');
            }

            @store.set('get')
            foo(req: Request, res: Response): void { }
        }

        const { req, res } = fakeHttp();
        const [ sync, async ] = store.get(Target)!;
        const [ broken ] = store.get(Broken)!;
        t.assert.throws(() => sync.callback(req, res), { message: 'sync' });
        await t.assert.rejects(async () => async.callback(req, res), { message: 'async' });
        t.assert.throws(() => broken.callback(req, res), { message: 'constructor' });
    });
});

// Decorating only affects the method of the class where the decorator is written.
// An override is a new method, so it must be decorated again to become an endpoint.
describe('EndpointStore with inheritance', () => {
    it('Returns only the endpoints decorated in the class itself', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Base {
            @store.set('get')
            foo(req: Request, res: Response): void {
                res.end(`Base.foo() on ${this.constructor.name}`);
            }
        }

        class Child extends Base {
            override foo(req: Request, res: Response): void {
                res.end('Child.foo()');
            }

            @store.set('post')
            bar(req: Request, res: Response): void {
                super.foo(req, res);
            }
        }

        const { req, res, out } = fakeHttp();
        const base = store.get(Base)!;
        const child = store.get(Child)!;
        t.assert.deepStrictEqual(base.map(x => x.method), ['get']);
        t.assert.deepStrictEqual(child.map(x => x.method), ['post']);

        base[0].callback(req, res);
        child[0].callback(req, res);
        t.assert.deepStrictEqual(out, ['Base.foo() on Base', 'Base.foo() on Child']);
    });

    it('Registers a decorated override as a new endpoint', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Base {
            @store.set('get', '/base')
            foo(req: Request, res: Response): void {
                res.end(`Base.foo() on ${this.constructor.name}`);
            }
        }

        class Child extends Base {
            @store.set('get', '/child')
            override foo(req: Request, res: Response): void {
                res.end('Child.foo()');
                super.foo(req, res);
            }
        }

        const { req, res, out } = fakeHttp();
        const base = store.get(Base)!;
        const child = store.get(Child)!;
        t.assert.deepStrictEqual(base.map(x => x.path), ['/base']);
        t.assert.deepStrictEqual(child.map(x => x.path), ['/child']);

        base[0].callback(req, res);
        t.assert.deepStrictEqual(out, ['Base.foo() on Base']);

        out.length = 0;
        child[0].callback(req, res);
        t.assert.deepStrictEqual(out, ['Child.foo()', 'Base.foo() on Child']);
    });

    it('Returns null when only the base class is decorated', (t: it.TestContext) => {
        const store = new EndpointStore();
        class Base {
            @store.set('get')
            foo(req: Request, res: Response): void { }
        }

        class Child extends Base {
            override foo(req: Request, res: Response): void { }
        }

        t.assert.strictEqual(store.get(Base)?.length, 1);
        t.assert.strictEqual(store.get(Child), null);
    });
});
