import type { EndpointResult } from '../../endpoint-store/index.js';
import type { ExpressMiddleware } from '../../middleware/index.js';

/** An endpoint with what its routers add to it, from the outermost router to its own. */
export interface FlatEndpoint {
    middlewares: ExpressMiddleware[];
    endpoint: EndpointResult;
    paths: (string | undefined)[];
}
