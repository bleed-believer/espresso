import type { EndpointMetadata, EndpointResult, Controller, EndpointMethod, EndpointOptions, EndpointDecorator } from './interfaces/index.js';
import type { Request, Response } from 'express';

import { ExperimentalDecoratorsError, InvalidEndpointMethodError, InvalidEndpointTargetError, StaticEndpointError } from './errors/index.js';
import { checkMiddlewares } from '../middleware/index.js';
import { isEndpointMethod } from './is-endpoint-method.js';

export class EndpointStore {
    #store = new Map<new() => object, EndpointMetadata[]>();

    #isInstanceTarget(
        target: { constructor: Function }
    ): target is { constructor: new() => object } {
        return target.constructor.prototype === target;
    }

    set(method: EndpointMethod, pathOrOptions?: string | EndpointOptions): EndpointDecorator {
        const { path, middlewares = [] } = typeof pathOrOptions === 'string'
            ?   { path: pathOrOptions }
            :   pathOrOptions ?? {};

        return (target, key) => {
            // The standard decorators send a context object instead of the name of the member
            const context: unknown = key;
            if (typeof context === 'object') {
                const { name } = context as { name: string | symbol };
                throw new ExperimentalDecoratorsError(name);
            }

            if (!this.#isInstanceTarget(target)) {
                throw typeof target === 'function'
                    ?   new StaticEndpointError(target.name, key)
                    :   new InvalidEndpointTargetError(key);
            }

            if (!isEndpointMethod(method)) {
                throw new InvalidEndpointMethodError(method, key);
            }

            checkMiddlewares(`${target.constructor.name}.${String(key)}`, middlewares);

            const endpoints = this.#store.get(target.constructor) ?? [];
            endpoints.push({ method, path, middlewares, key });

            if (!this.#store.get(target.constructor)) {
                this.#store.set(target.constructor, endpoints);
            }
        };
    }

    get(constructor: new() => object): EndpointResult[] | null {
        const metadata = this.#store.get(constructor);
        if (!metadata) {
            return null;
        }

        return metadata.map(({ method, path, middlewares = [], key }) => ({
            callback(req: Request, res: Response) {
                const controller = new constructor() as Controller;
                return controller[key](req, res);
            },
            middlewares: [...middlewares],
            method,
            path
        }));
    }
}