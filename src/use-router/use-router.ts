import type { ExpressMiddleware, UseRouterInject } from './interfaces/index.js';

import express from 'express';

import { InvalidRouterError } from './errors/index.js';
import { routerStore } from '../decorators.js';

/**
 * Creates an Express middleware with all the endpoints of a router. The errors of the
 * endpoints, rejected promises included, go to the error handlers of the application.
 * @param constructor The class decorated with `@Router()`.
 */
export function useRouter(constructor: new() => object): ExpressMiddleware;

/**
 * @internal
 */
export function useRouter(constructor: new() => object, inject: UseRouterInject): ExpressMiddleware;

/**
 * @internal
 */
export function useRouter(constructor: new() => object, inject?: UseRouterInject): ExpressMiddleware {
    const injected: Required<UseRouterInject> = {
        routerStore:    inject?.routerStore ?? routerStore
    };

    const endpoints = injected.routerStore.get(constructor);
    if (!endpoints) {
        throw new InvalidRouterError(constructor.name);
    }

    const router = express.Router();
    for (const { method, path, callback } of endpoints) {
        router[method](path ?? '/', callback);
    }

    return router;
}
