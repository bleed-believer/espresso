import type { EndpointDecorator, EndpointMethod } from './endpoint-store/index.js';
import type { RouterDecorator, RouterOptions } from './router-store/index.js';

import { EndpointStore } from './endpoint-store/index.js';
import { RouterStore } from './router-store/index.js';

export const endpointStore: EndpointStore = new EndpointStore();
export function Endpoint(method: EndpointMethod, path?: string): EndpointDecorator {
    return endpointStore.set(method, path);
}

export const routerStore: RouterStore = new RouterStore(endpointStore);
export function Router(options: RouterOptions): RouterDecorator {
    return routerStore.set(options);
}