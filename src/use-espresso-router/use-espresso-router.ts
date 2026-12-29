import type { UseEspressoRouterOptions, UseEspressoRouterInject } from './interfaces/index.js';
import type { ExpressMiddleware } from '../middleware/index.js';

import express from 'express';

import { InvalidRouterError } from './errors/index.js';
import { isOptionalPath } from './is-optional-path.js';
import { routerStore } from '../decorators.js';

/**
 * Creates an Express middleware with all the endpoints of a router. The errors of the
 * endpoints, rejected promises included, go to the error handlers of the application.
 * The endpoints also receive the parameters of the path where the middleware is mounted.
 * @param constructor The class decorated with `@Router()`.
 * @param options How the paths are matched, and whether the endpoints are printed.
 */
export function useEspressoRouter(constructor: new() => object, options?: UseEspressoRouterOptions): ExpressMiddleware;

/**
 * @internal
 */
export function useEspressoRouter(constructor: new() => object, options: UseEspressoRouterOptions | undefined, inject: UseEspressoRouterInject): ExpressMiddleware;

/**
 * @internal
 */
export function useEspressoRouter(constructor: new() => object, options?: UseEspressoRouterOptions, inject?: UseEspressoRouterInject): ExpressMiddleware {
    const injected: Required<UseEspressoRouterInject> = {
        routerStore:    inject?.routerStore ?? routerStore,
        log:            inject?.log?.bind(inject) ?? console.log
    };

    const endpoints = injected.routerStore.get(constructor);
    if (!endpoints) {
        throw new InvalidRouterError(constructor.name);
    }

    const router = express.Router({
        caseSensitive: options?.caseSensitive,
        mergeParams: true,
        strict: options?.strict
    });

    for (const { method, path = '/', middlewares = [], callback } of endpoints) {
        // With "strict", Express doesn't match "/" with a path like "{/:id}"
        const matched = options?.strict && isOptionalPath(path) ? ['/', path] : path;
        // Express declares "query" as optional, because older versions of Node.js don't parse it
        router[method]!(matched, ...middlewares, callback);
        if (options?.verbose) {
            // Fits the longest method, so the paths of all the routers are aligned
            injected.log(`${method.toUpperCase().padEnd(8)}${path}`);
        }
    }

    return router;
}
