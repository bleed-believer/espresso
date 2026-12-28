import type { Request, Response } from 'express';
import type { EndpointMethod } from './interfaces/index.js';

import { describe, it } from 'node:test';

import { EndpointStore } from './endpoint-store.js';

describe('EndpointStore', { concurrency: 1 }, () => {
    const store = new EndpointStore();

    it('Create endpoints', (t: it.TestContext) => {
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
    });

    it('Read all endpoints', (t: it.TestContext) => {
        const [
            pendejoFoo,
            pendejoBar,
            joderFoo,
            joderBar,
        ] = store.build();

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
        const methods: EndpointMethod[] = ['get', 'put', 'post', 'patch', 'delete', 'options'];

        class Target {
            foo(req: Request, res: Response): void { }
        }

        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'foo')!;
        for (const method of methods) {
            store.set(method, `/${method}/:id`)(Target.prototype, 'foo', descriptor);
        }

        t.assert.deepStrictEqual(
            store.build().map(({ method, path }) => ({ method, path })),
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

        t.assert.deepStrictEqual(store.build().map(x => x.path), [undefined, '']);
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
        const endpoints = store.build();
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
        store.build()[0].callback(req, res);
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

        create('first');
        create('second');

        const { req, res, out } = fakeHttp();
        store.build().forEach(x => x.callback(req, res));
        t.assert.deepStrictEqual(out, ['first', 'second']);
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

        t.assert.deepStrictEqual(storeA.build().map(x => x.path), ['/a']);
        t.assert.deepStrictEqual(storeB.build().map(x => x.path), ['/b']);
    });

    it('Rejects static methods without registering them', (t: it.TestContext) => {
        const store = new EndpointStore();
        t.assert.throws(() => {
            class Target {
                @store.set('get')
                static foo(req: Request, res: Response): void { }
            }
        }, {
            name: 'TypeError',
            message:
                'Cannot decorate the static method "Target.foo" as an endpoint: ' +
                'only instance methods are supported.'
        });

        t.assert.deepStrictEqual(store.build(), []);
    });

    it('Describes symbols in the error', (t: it.TestContext) => {
        const store = new EndpointStore();
        const key = Symbol('foo');
        t.assert.throws(() => {
            class Target {
                @store.set('get')
                static [key](req: Request, res: Response): void { }
            }
        }, {
            name: 'TypeError',
            message: /"Target\.Symbol\(foo\)"/
        });
    });

    it('Keeps working after rejecting a method', (t: it.TestContext) => {
        const store = new EndpointStore();
        t.assert.throws(() => {
            class Wrong {
                @store.set('get', '/wrong')
                static foo(req: Request, res: Response): void { }
            }
        }, TypeError);

        class Right {
            @store.set('get', '/right')
            foo(req: Request, res: Response): void { }
        }

        t.assert.deepStrictEqual(store.build().map(x => x.path), ['/right']);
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
        const error = {
            name: 'TypeError',
            message:
                'Cannot decorate "foo" as an endpoint: ' +
                'the target must be the prototype of a class.'
        };

        t.assert.throws(() => store.set('get')(target, 'foo', descriptor), error);
        t.assert.throws(() => store.set('get')(new Target(), 'foo', descriptor), error);
        t.assert.deepStrictEqual(store.build(), []);
    });
});

describe('EndpointStore.build()', () => {
    it('Returns an empty array when the store is empty', (t: it.TestContext) => {
        t.assert.deepStrictEqual(new EndpointStore().build(), []);
    });

    it('Returns a snapshot that cannot alter the store', (t: it.TestContext) => {
        const store = new EndpointStore();
        class First {
            @store.set('get', '/first')
            foo(req: Request, res: Response): void { }
        }

        const before = store.build();
        class Second {
            @store.set('get', '/second')
            foo(req: Request, res: Response): void { }
        }

        t.assert.strictEqual(before.length, 1);
        before[0].path = '/hacked';
        before.length = 0;

        t.assert.deepStrictEqual(store.build().map(x => x.path), ['/first', '/second']);
    });

    it('Keeps the order with a lot of controllers', (t: it.TestContext) => {
        const store = new EndpointStore();
        const expected: string[] = [];
        for (let i = 0; i < 1000; i++) {
            expected.push(`/${i}/foo`, `/${i}/bar`);
            class Target {
                @store.set('get', `/${i}/foo`)
                foo(req: Request, res: Response): void { }

                @store.set('get', `/${i}/bar`)
                bar(req: Request, res: Response): void { }
            }
        }

        t.assert.deepStrictEqual(store.build().map(x => x.path), expected);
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
        const [ endpoint ] = store.build();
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
        const { callback } = store.build()[0];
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
        const [ endpoint ] = store.build();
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
        store.build()[0].callback(req, res);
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
        const [ sync, async, broken ] = store.build();
        t.assert.throws(() => sync.callback(req, res), { message: 'sync' });
        await t.assert.rejects(async () => async.callback(req, res), { message: 'async' });
        t.assert.throws(() => broken.callback(req, res), { message: 'constructor' });
    });
});

// Decorating only affects the method of the class where the decorator is written.
// An override is a new method, so it must be decorated again to become an endpoint.
describe('EndpointStore with inheritance', () => {
    it('Does not register an override that is not decorated', (t: it.TestContext) => {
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
        const endpoints = store.build();
        endpoints.forEach(x => x.callback(req, res));

        t.assert.deepStrictEqual(endpoints.map(x => x.method), ['get', 'post']);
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
        const [ base, child, ...others ] = store.build();
        t.assert.deepStrictEqual(others, []);
        t.assert.strictEqual(base.path, '/base');
        t.assert.strictEqual(child.path, '/child');

        base.callback(req, res);
        t.assert.deepStrictEqual(out, ['Base.foo() on Base']);

        out.length = 0;
        child.callback(req, res);
        t.assert.deepStrictEqual(out, ['Child.foo()', 'Base.foo() on Child']);
    });

    it('Instantiates abstract classes', (t: it.TestContext) => {
        const store = new EndpointStore();
        abstract class Base {
            abstract value(): string;

            @store.set('get')
            foo(req: Request, res: Response): void {
                res.end(this.value());
            }
        }

        class Child extends Base {
            value(): string {
                return 'Child';
            }
        }

        const { req, res } = fakeHttp();
        const endpoints = store.build();
        t.assert.strictEqual(endpoints.length, 1);
        t.assert.throws(() => endpoints[0].callback(req, res), TypeError);
    });
});
