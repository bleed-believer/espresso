import type { ExpressMiddleware } from '../../middleware/index.js';

export interface RouterOptions {
    path?: string;
    children: (new() => object)[];

    /**
     * They run in order before the endpoints of the router, the ones of its nested routers
     * included. They don't run when the request doesn't match any endpoint.
     */
    middlewares?: ExpressMiddleware[];
}
