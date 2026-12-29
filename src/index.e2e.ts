import type { Request, Response, NextFunction } from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { ExpressMiddleware } from './index.js';

import { describe, it, beforeEach, afterEach } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { once } from 'node:events';
import express from 'express';

import { Endpoint, Router, useEspressoRouter } from './index.js';

/*
 * A warehouse with boxes, which can be stored in pallets:
 *
 *  GET     /api/boxes
 *  POST    /api/boxes
 *  QUERY   /api/boxes
 *  GET     /api/boxes/heaviest
 *  GET     /api/boxes/:id
 *  PATCH   /api/boxes/:id
 *  DELETE  /api/boxes/:id
 *  GET     /api/pallets/:palletId/boxes
 *  PUT     /api/pallets/:palletId/boxes/:boxId
 *  GET     /warehouses/:warehouseId/docks/:dockId
 *  GET     /labels/:lang?/:id
 *  GET     /trucks/:id?
 *  GET     /safe/keys/master
 *  GET     /safe/keys/:keyId
 *  DELETE  /safe/keys/:keyId
 *  GET     /pages/*path?
 */

interface Box {
    id: number;
    weight: number;
    palletId: number | null;
}

class HttpError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

// Each request creates its own controller, so the data lives outside of them
let boxes: Box[] = [];

async function findBox(id: unknown): Promise<Box> {
    await setTimeout(5);
    const box = boxes.find(x => x.id === Number(id));
    if (!box) {
        throw new HttpError(404, `Box ${id} not found`);
    }

    return box;
}

class BoxController {
    @Endpoint('get')
    list(_: Request, res: Response): void {
        res.json(boxes);
    }

    @Endpoint('post')
    create(req: Request, res: Response): void {
        if (typeof req.body.weight !== 'number') {
            throw new HttpError(400, 'The weight must be a number');
        }

        const box: Box = { id: boxes.length + 1, weight: req.body.weight, palletId: null };
        boxes.push(box);
        res.status(201).json(box);
    }

    @Endpoint('query')
    search(req: Request, res: Response): void {
        res.json(boxes.filter(x => x.weight >= req.body.minWeight));
    }

    // Declared before ":id", which would also match this path
    @Endpoint('get', 'heaviest')
    heaviest(_: Request, res: Response): void {
        res.json(boxes.toSorted((a, b) => b.weight - a.weight)[0]);
    }

    @Endpoint('get', ':id')
    async get(req: Request, res: Response): Promise<void> {
        res.json(await findBox(req.params.id));
    }

    @Endpoint('patch', ':id')
    async update(req: Request, res: Response): Promise<void> {
        const box = await findBox(req.params.id);
        box.weight = req.body.weight;
        res.json(box);
    }

    @Endpoint('delete', ':id')
    async remove(req: Request, res: Response): Promise<void> {
        const box = await findBox(req.params.id);
        boxes = boxes.filter(x => x !== box);
        res.status(204).end();
    }
}

class PalletController {
    @Endpoint('get', ':palletId/boxes')
    listBoxes(req: Request, res: Response): void {
        res.json(boxes.filter(x => x.palletId === Number(req.params.palletId)));
    }

    @Endpoint('put', ':palletId/boxes/:boxId')
    async storeBox(req: Request, res: Response): Promise<void> {
        const box = await findBox(req.params.boxId);
        box.palletId = Number(req.params.palletId);
        res.json(box);
    }
}

class DockController {
    @Endpoint('get', ':dockId')
    get(req: Request, res: Response): void {
        res.json(req.params);
    }
}

@Router({
    path: 'boxes',
    children: [
        BoxController
    ]
})
class BoxRouter { }

@Router({
    path: 'pallets',
    children: [
        PalletController
    ]
})
class PalletRouter { }

@Router({
    path: 'api',
    children: [
        BoxRouter,
        PalletRouter
    ]
})
class ApiRouter { }

class LabelController {
    @Endpoint('get', ':id')
    get(req: Request, res: Response): void {
        res.json(req.params);
    }
}

@Router({
    path: 'labels{/:lang/}',
    children: [
        LabelController
    ]
})
class LabelRouter { }

class TruckController {
    @Endpoint('get', '{:id}')
    get(req: Request, res: Response): void {
        res.json(req.params);
    }
}

@Router({
    path: 'trucks',
    children: [
        TruckController
    ]
})
class TruckRouter { }

// Mounted in "/pages" with "strict", so its own path is completely optional
class PageController {
    @Endpoint('get', '{*path}')
    get(req: Request, res: Response): void {
        res.json(req.params);
    }
}

@Router({
    children: [
        PageController
    ]
})
class PageRouter { }

// The middlewares that ran in the last request, and the controllers that it created
let trace: string[] = [];

const authenticate: ExpressMiddleware = async (req, res, next) => {
    await setTimeout(5);
    trace.push(`authenticate ${req.method} ${req.params.keyId}`);
    if (!req.headers.authorization) {
        throw new HttpError(401, 'Unauthorized');
    }

    res.locals.user = req.headers.authorization;
    next();
};

const isAdmin: ExpressMiddleware = (_, res, next) => {
    trace.push('isAdmin');
    if (res.locals.user !== 'admin') {
        res.status(403).json({ error: 'Forbidden' });
        return;
    }

    next();
};

const skipGuests: ExpressMiddleware = (_, res, next) => {
    trace.push('skipGuests');
    next(res.locals.user === 'guest' ? 'route' : undefined);
};

class KeyController {
    constructor() {
        trace.push('controller');
    }

    @Endpoint('get', { path: 'master', middlewares: [skipGuests] })
    master(_: Request, res: Response): void {
        res.json({ master: true });
    }

    @Endpoint('get', ':keyId')
    get(req: Request, res: Response): void {
        res.json({ keyId: req.params.keyId, user: res.locals.user });
    }

    @Endpoint('delete', { path: ':keyId', middlewares: [isAdmin] })
    remove(_: Request, res: Response): void {
        res.status(204).end();
    }
}

@Router({
    path: 'keys',
    children: [
        KeyController
    ]
})
class KeyRouter { }

@Router({
    path: 'safe',
    middlewares: [
        authenticate
    ],
    children: [
        KeyRouter
    ]
})
class SafeRouter { }

// Mounted in a path with parameters
@Router({
    path: 'docks',
    children: [
        DockController
    ]
})
class WarehouseEspressoRouter { }

describe('Warehouse API', () => {
    let server: Server;

    /** Sends a request to the server. Resolves with the status and the parsed body. */
    async function send(method: string, path: string, body?: object, user?: string) {
        const { port } = server.address() as AddressInfo;
        const response = await fetch(`http://127.0.0.1:${port}${path}`, {
            headers: { 'Content-Type': 'application/json', ...user && { Authorization: user } },
            body: body && JSON.stringify(body),
            method
        });

        const text = await response.text();
        return { status: response.status, body: text ? JSON.parse(text) : null };
    }

    beforeEach(async () => {
        boxes = [
            { id: 1, weight: 6.66, palletId: null },
            { id: 2, weight: 9.99, palletId: 10 },
            { id: 3, weight: 1.12, palletId: 10 }
        ];

        trace = [];

        const app = express();
        app.use(express.json());
        app.use(useEspressoRouter(ApiRouter));
        app.use(useEspressoRouter(LabelRouter));
        app.use(useEspressoRouter(TruckRouter));
        app.use(useEspressoRouter(SafeRouter));
        app.use('/pages', useEspressoRouter(PageRouter, { strict: true }));
        app.use('/warehouses/:warehouseId', useEspressoRouter(WarehouseEspressoRouter));
        app.use((_: Request, res: Response) => {
            res
                .status(404)
                .json({ error: 'Unknown route' });
        });

        app.use((error: HttpError, _: Request, res: Response, _next: NextFunction) => {
            res
                .status(error.status ?? 500)
                .json({ error: error.message });
        });

        server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
    });

    afterEach(async () => {
        const closed = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closed;
    });

    it('Reads the boxes', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/api/boxes'), { status: 200, body: boxes });
        t.assert.deepStrictEqual(await send('GET', '/api/boxes/1'), {
            status: 200,
            body: { id: 1, weight: 6.66, palletId: null }
        });
    });

    it('Prefers a fixed path declared before one with parameters', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/api/boxes/heaviest'), {
            status: 200,
            body: { id: 2, weight: 9.99, palletId: 10 }
        });
    });

    it('Creates, updates and deletes a box', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('POST', '/api/boxes', { weight: 5 }), {
            status: 201,
            body: { id: 4, weight: 5, palletId: null }
        });

        t.assert.deepStrictEqual(await send('PATCH', '/api/boxes/4', { weight: 7.5 }), {
            status: 200,
            body: { id: 4, weight: 7.5, palletId: null }
        });

        t.assert.deepStrictEqual(await send('DELETE', '/api/boxes/4'), {
            status: 204,
            body: null
        });

        t.assert.strictEqual((await send('GET', '/api/boxes/4')).status, 404);
    });

    it('Searches the boxes with the body of a QUERY request', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('QUERY', '/api/boxes', { minWeight: 5 }), {
            status: 200,
            body: [
                { id: 1, weight: 6.66, palletId: null },
                { id: 2, weight: 9.99, palletId: 10 }
            ]
        });
    });

    it('Stores a box in a pallet', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('PUT', '/api/pallets/20/boxes/1'), {
            status: 200,
            body: { id: 1, weight: 6.66, palletId: 20 }
        });

        t.assert.deepStrictEqual(await send('GET', '/api/pallets/20/boxes'), {
            status: 200,
            body: [{ id: 1, weight: 6.66, palletId: 20 }]
        });
    });

    it('Receives the parameters of the path where the router is mounted', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/warehouses/7/docks/2'), {
            status: 200,
            body: { warehouseId: '7', dockId: '2' }
        });
    });

    it('Supports an optional group in the path of a router', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/labels/1'), {
            status: 200,
            body: { id: '1' }
        });

        t.assert.deepStrictEqual(await send('GET', '/labels/es/1'), {
            status: 200,
            body: { lang: 'es', id: '1' }
        });
    });

    it('Supports an optional group in the path of an endpoint', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/trucks'), { status: 200, body: {} });
        t.assert.deepStrictEqual(await send('GET', '/trucks/3'), { status: 200, body: { id: '3' } });
    });

    it('Supports a completely optional path with "strict"', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/pages'), { status: 200, body: {} });
        t.assert.deepStrictEqual(await send('GET', '/pages/'), { status: 200, body: {} });
        t.assert.deepStrictEqual(await send('GET', '/pages/a/b'), { status: 200, body: { path: ['a', 'b'] } });
    });

    it('Sends the errors to the error handler', async (t: it.TestContext) => {
        // Thrown by a sync endpoint
        t.assert.deepStrictEqual(await send('POST', '/api/boxes', { weight: 'heavy' }), {
            status: 400,
            body: { error: 'The weight must be a number' }
        });

        // Rejected by an async endpoint
        t.assert.deepStrictEqual(await send('GET', '/api/boxes/99'), {
            status: 404,
            body: { error: 'Box 99 not found' }
        });
    });

    it('Runs the middlewares of the routers before the ones of the endpoint', async (t: it.TestContext) => {
        t.assert.strictEqual((await send('DELETE', '/safe/keys/7', undefined, 'admin')).status, 204);
        t.assert.deepStrictEqual(trace, ['authenticate DELETE 7', 'isAdmin', 'controller']);
    });

    it('Only reaches the endpoint when all the middlewares continue', async (t: it.TestContext) => {
        // Rejected by an async middleware
        t.assert.deepStrictEqual(await send('DELETE', '/safe/keys/7'), {
            status: 401,
            body: { error: 'Unauthorized' }
        });

        // Answered by a middleware
        t.assert.deepStrictEqual(await send('DELETE', '/safe/keys/7', undefined, 'guest'), {
            status: 403,
            body: { error: 'Forbidden' }
        });

        t.assert.ok(!trace.includes('controller'));
    });

    it('Protects the endpoints whatever the case or the slash at the end', async (t: it.TestContext) => {
        t.assert.strictEqual((await send('GET', '/SAFE/Keys/7')).status, 401);
        t.assert.strictEqual((await send('GET', '/safe/keys/7/')).status, 401);
    });

    it('Runs the middlewares in the HEAD requests, but not in the automatic OPTIONS', async (t: it.TestContext) => {
        t.assert.strictEqual((await send('HEAD', '/safe/keys/7')).status, 401);
        t.assert.deepStrictEqual(trace, ['authenticate HEAD 7']);

        trace = [];
        const { port } = server.address() as AddressInfo;
        const response = await fetch(`http://127.0.0.1:${port}/safe/keys/7`, { method: 'OPTIONS' });
        t.assert.strictEqual(response.status, 200);
        t.assert.deepStrictEqual(trace, []);
    });

    it('Does not run the middlewares when no endpoint matches', async (t: it.TestContext) => {
        t.assert.strictEqual((await send('GET', '/safe/unknown')).status, 404);
        t.assert.strictEqual((await send('POST', '/safe/keys/7')).status, 404);
        t.assert.deepStrictEqual(trace, []);
    });

    it('Continues with the next endpoint after "next(\'route\')"', async (t: it.TestContext) => {
        t.assert.deepStrictEqual(await send('GET', '/safe/keys/master', undefined, 'admin'), {
            status: 200,
            body: { master: true }
        });

        trace = [];
        t.assert.deepStrictEqual(await send('GET', '/safe/keys/master', undefined, 'guest'), {
            status: 200,
            body: { keyId: 'master', user: 'guest' }
        });

        t.assert.deepStrictEqual(trace, [
            'authenticate GET undefined',
            'skipGuests',
            'authenticate GET master',
            'controller'
        ]);
    });

    it('Protects the same paths as an application with stricter routing', async (t: it.TestContext) => {
        const app = express();
        app.enable('case sensitive routing');
        app.enable('strict routing');
        app.all('/api/boxes', (_: Request, res: Response) => {
            res.status(401).json({ error: 'Unauthorized' });
        });

        app.use(useEspressoRouter(ApiRouter, { caseSensitive: true, strict: true }));
        app.use((_: Request, res: Response) => {
            res.status(404).json({ error: 'Unknown route' });
        });

        // Replaces the listener, so "send" and "afterEach" work with this application
        server.removeAllListeners('request');
        server.on('request', app);

        t.assert.strictEqual((await send('GET', '/api/boxes')).status, 401);
        t.assert.strictEqual((await send('GET', '/API/boxes')).status, 404);
        t.assert.strictEqual((await send('GET', '/api/boxes/')).status, 404);
        t.assert.strictEqual((await send('GET', '/api/boxes/1')).status, 200);
    });

    it('Leaves the unknown routes to the application', async (t: it.TestContext) => {
        const unknown = { status: 404, body: { error: 'Unknown route' } };

        t.assert.deepStrictEqual(await send('GET', '/boxes'), unknown);
        t.assert.deepStrictEqual(await send('GET', '/api/trucks'), unknown);
        t.assert.deepStrictEqual(await send('DELETE', '/api/boxes'), unknown);
    });
});
