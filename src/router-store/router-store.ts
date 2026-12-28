import type { EndpointStoreObject, RouterOptions, RouterDecorator } from './interfaces/index.js';
import type { EndpointResult } from '../endpoint-store/index.js';

import { RouterWithEndpointsError, InvalidRouterChildError } from './errors/index.js';
import { joinPath } from './join-path.js';

export class RouterStore {
    #endpointStore: EndpointStoreObject;
    #store = new Map<new() => object, RouterOptions>();

    constructor(endpointStore: EndpointStoreObject) {
        this.#endpointStore = endpointStore;
    }

    get(constructor: new() => object): EndpointResult[] | null {
        const options = this.#store.get(constructor);
        if (!options) {
            return null;
        }

        return options.children.flatMap(child => {
            const endpoints = this.#endpointStore.get(child) ?? this.get(child);
            if (!endpoints) {
                throw new InvalidRouterChildError(constructor.name, child.name);
            }

            return endpoints.map(endpoint => ({
                ...endpoint,
                path: joinPath(options.path, endpoint.path)
            }));
        });
    }

    set(options: RouterOptions): RouterDecorator {
        return (constructor) => {
            // The decorators of the methods run before the one of the class
            if (this.#endpointStore.get(constructor)) {
                throw new RouterWithEndpointsError(constructor.name);
            }

            this.#store.set(constructor, options);
        };
    }
}
