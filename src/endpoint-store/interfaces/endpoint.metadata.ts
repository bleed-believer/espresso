import type { EndpointMethod } from './endpoint.method.js';

export interface EndpointMetadata {
    method: EndpointMethod;
    path?: string;
    key: string | symbol;
}