import type { EndpointMetadata, EndpointResult, Controller, EndpointMethod, EndpointDecorator } from './interfaces/index.js';
import type { Request, Response } from 'express';

import { InvalidEndpointTargetError, StaticEndpointError } from './errors/index.js';

export class EndpointStore {
    #store = new Map<new() => object, EndpointMetadata[]>();

    #isInstanceTarget(
        target: { constructor: Function }
    ): target is { constructor: new() => object } {
        return target.constructor.prototype === target;
    }

    set(method: EndpointMethod, path?: string): EndpointDecorator {
        return (target, key) => {
            if (!this.#isInstanceTarget(target)) {
                throw typeof target === 'function'
                    ?   new StaticEndpointError(target.name, key)
                    :   new InvalidEndpointTargetError(key);
            }

            const endpoints = this.#store.get(target.constructor) ?? [];
            endpoints.push({ method, path, key });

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

        return metadata.map(({ method, path, key }) => ({
            callback(req: Request, res: Response) {
                const controller = new constructor() as Controller;
                return controller[key](req, res);
            },
            method,
            path
        }));
    }
}