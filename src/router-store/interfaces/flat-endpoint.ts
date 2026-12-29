import type { EndpointResult } from '../../endpoint-store/index.js';

/** An endpoint with the paths that lead to it, from the outermost router to its own. */
export interface FlatEndpoint {
    endpoint: EndpointResult;
    paths: (string | undefined)[];
}
