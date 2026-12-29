import type { ExpressMiddleware } from './interfaces/index.js';

import { InvalidMiddlewareError } from './errors/index.js';

/**
 * Checks at runtime what the types can't guarantee in JavaScript, after a cast, or with a
 * circular import. Express silently skips the functions with more than 3 parameters.
 * @param ownerName Who declares the middlewares, for the message of the error.
 */
export function checkMiddlewares(ownerName: string, middlewares: ExpressMiddleware[]): void {
    for (const [ index, middleware ] of middlewares.entries()) {
        if (typeof middleware !== 'function' || middleware.length > 3) {
            throw new InvalidMiddlewareError(ownerName, index, middleware);
        }
    }
}
