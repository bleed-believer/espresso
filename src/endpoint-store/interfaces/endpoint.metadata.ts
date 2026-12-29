import type { EndpointOptions } from './endpoint.options.js';
import type { EndpointMethod } from './endpoint.method.js';

export interface EndpointMetadata extends EndpointOptions {
    method: EndpointMethod;
    key: string | symbol;
}
