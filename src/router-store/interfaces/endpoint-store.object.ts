import type { EndpointResult } from '../../endpoint-store/index.js';

export interface EndpointStoreObject {
    get(constructor: new() => object): EndpointResult[] | null;
}