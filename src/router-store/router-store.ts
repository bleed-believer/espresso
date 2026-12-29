import type { EndpointStoreObject, RouterOptions, RouterDecorator } from './interfaces/index.js';
import type { EndpointResult } from '../endpoint-store/index.js';

import { RouterWithEndpointsError, InvalidRouterChildError, CircularRouterError } from './errors/index.js';
import { joinPath } from './join-path.js';

export class RouterStore {
    #endpointStore: EndpointStoreObject;
    #store = new Map<new() => object, RouterOptions>();

    constructor(endpointStore: EndpointStoreObject) {
        this.#endpointStore = endpointStore;
    }

    /** @param parents The routers that contain this one, from the outermost to the closest. */
    #read(
        constructor: new() => object,
        parents: (new() => object)[]
    ): EndpointResult[] | null {
        const options = this.#store.get(constructor);
        if (!options) {
            return null;
        }

        const routers = [...parents, constructor];
        const index = parents.indexOf(constructor);
        if (index >= 0) {
            throw new CircularRouterError(routers.slice(index).map(x => x.name));
        }

        return options.children.flatMap(child => {
            const endpoints = this.#endpointStore.get(child) ?? this.#read(child, routers);
            if (!endpoints) {
                // A circular import can leave an undefined child
                throw new InvalidRouterChildError(constructor.name, child?.name ?? String(child));
            }

            return endpoints.map(endpoint => ({
                ...endpoint,
                path: joinPath(options.path, endpoint.path)
            }));
        });
    }

    get(constructor: new() => object): EndpointResult[] | null {
        return this.#read(constructor, []);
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
