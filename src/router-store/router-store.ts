import type { EndpointStoreObject, FlatEndpoint, RouterOptions, RouterDecorator } from './interfaces/index.js';
import type { EndpointResult } from '../endpoint-store/index.js';

import { RouterWithEndpointsError, InvalidRouterChildError, RepeatedParameterError, CircularRouterError } from './errors/index.js';
import { findRepeatedParameter } from './find-repeated-parameter.js';
import { checkMiddlewares } from '../middleware/index.js';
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
    ): FlatEndpoint[] | null {
        const options = this.#store.get(constructor);
        if (!options) {
            return null;
        }

        const routers = [ ...parents, constructor ];
        const index = parents.indexOf(constructor);
        if (index >= 0) {
            throw new CircularRouterError(routers.slice(index).map(x => x.name));
        }

        return options.children.flatMap(child => {
            const endpoints =
                this.#endpointStore.get(child)?.map(x => ({
                    middlewares: x.middlewares ?? [],
                    endpoint: x,
                    paths: [x.path]
                })) ??
                this.#read(child, routers);

            if (!endpoints) {
                // A circular import can leave an undefined child
                throw new InvalidRouterChildError(constructor.name, child?.name ?? String(child));
            }

            return endpoints.map(({ middlewares, endpoint, paths }) => ({
                middlewares: [ ...options.middlewares ?? [], ...middlewares ],
                paths: [ options.path, ...paths ],
                endpoint
            }));
        });
    }

    get(constructor: new() => object): EndpointResult[] | null {
        const endpoints = this.#read(constructor, []);
        return endpoints && endpoints.map(({ middlewares, endpoint, paths }) => {
            const path = joinPath(paths.filter(x => typeof x === 'string'));
            const parameter = findRepeatedParameter(path ?? '');
            if (path !== undefined && parameter !== null) {
                throw new RepeatedParameterError(parameter, path);
            }

            return { ...endpoint, middlewares, path };
        });
    }

    set(options: RouterOptions): RouterDecorator {
        return (constructor) => {
            // The decorators of the methods run before the one of the class
            if (this.#endpointStore.get(constructor)) {
                throw new RouterWithEndpointsError(constructor.name);
            }

            checkMiddlewares(constructor.name, options.middlewares ?? []);
            this.#store.set(constructor, options);
        };
    }
}
