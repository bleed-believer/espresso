import type { ExpressMiddleware } from '../../middleware/index.js';

export interface EndpointOptions {
    /** An Express path. Without it, the endpoint uses the path of its router. */
    path?: string;

    /** They run in order before the endpoint, and after the ones of its routers. */
    middlewares?: ExpressMiddleware[];
}
