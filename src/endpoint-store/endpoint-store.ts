import type { Request, Response } from 'express';
import type { EndpointMetadata, EndpointResult, Controller, EndpointMethod, EndpointDecorator } from './interfaces/index.js';

export class EndpointStore {
    #store = new Map<new() => object, EndpointMetadata[]>();

    #isInstanceTarget(
        target: { constructor: Function }
    ): target is { constructor: new() => object } {
        return target.constructor.prototype === target;
    }

    build(): EndpointResult[] {
        return Array
            .from(this.#store.entries())
            .map(([ constructor, metadata ]) => metadata
                .map(({ method, path, key }) => ({
                    callback(req: Request, res: Response) {
                        const controller = new constructor() as Controller;
                        return controller[key](req, res);
                    },
                    method,
                    path
                }))
            )
            .flat();
    }

    set(method: EndpointMethod, path?: string): EndpointDecorator {
        return (target, key) => {
            if (!this.#isInstanceTarget(target)) {
                throw new TypeError(typeof target === 'function'
                    ?   `Cannot decorate the static method "${target.name}.${String(key)}" ` +
                        `as an endpoint: only instance methods are supported.`
                    :   `Cannot decorate "${String(key)}" as an endpoint: ` +
                        `the target must be the prototype of a class.`
                );
            }

            const endpoints = this.#store.get(target.constructor) ?? [];
            endpoints.push({ method, path, key });

            if (!this.#store.get(target.constructor)) {
                this.#store.set(target.constructor, endpoints);
            }
        };
    }
}