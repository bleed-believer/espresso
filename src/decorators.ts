import type { EndpointDecorator, EndpointOptions, EndpointMethod } from './endpoint-store/index.js';
import type { RouterDecorator, RouterOptions } from './router-store/index.js';

import { EndpointStore } from './endpoint-store/index.js';
import { RouterStore } from './router-store/index.js';

export const endpointStore: EndpointStore = new EndpointStore();

/**
 * Declares a method of a controller as an endpoint.
 * @param method The HTTP method, in lowercase.
 * @param path An Express path. Without it, the endpoint uses the path of its router.
 */
export function Endpoint(method: EndpointMethod, path?: string): EndpointDecorator;

/**
 * Declares a method of a controller as an endpoint.
 * @param method The HTTP method, in lowercase.
 * @param options The path of the endpoint and its middlewares.
 */
export function Endpoint(method: EndpointMethod, options?: EndpointOptions): EndpointDecorator;

export function Endpoint(method: EndpointMethod, pathOrOptions?: string | EndpointOptions): EndpointDecorator {
    return endpointStore.set(method, pathOrOptions);
}

export const routerStore: RouterStore = new RouterStore(endpointStore);
export function Router(options: RouterOptions): RouterDecorator {
    return routerStore.set(options);
}