import type { ExpressMiddleware, UseEspressoRouterInject } from './interfaces/index.js';

import express from 'express';

import { InvalidRouterError } from './errors/index.js';
import { routerStore } from '../decorators.js';

/**
 * Creates an Express middleware with all the endpoints of a router. The errors of the
 * endpoints, rejected promises included, go to the error handlers of the application.
 * The endpoints also receive the parameters of the path where the middleware is mounted.
 * @param constructor The class decorated with `@Router()`.
 */
export function useEspressoRouter(constructor: new() => object): ExpressMiddleware;

/**
 * @internal
 */
export function useEspressoRouter(constructor: new() => object, inject: UseEspressoRouterInject): ExpressMiddleware;

/**
 * @internal
 */
export function useEspressoRouter(constructor: new() => object, inject?: UseEspressoRouterInject): ExpressMiddleware {
    const injected: Required<UseEspressoRouterInject> = {
        routerStore:    inject?.routerStore ?? routerStore
    };

    const endpoints = injected.routerStore.get(constructor);
    if (!endpoints) {
        throw new InvalidRouterError(constructor.name);
    }

    const router = express.Router({ mergeParams: true });
    for (const { method, path, callback } of endpoints) {
        router[method](path ?? '/', callback);
    }

    return router;
}
