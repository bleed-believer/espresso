import type { EndpointMethod } from './interfaces/index.js';

// A record, so the compiler requires every method of the type
const methods: Record<EndpointMethod, true> = {
    get: true,
    put: true,
    post: true,
    patch: true,
    query: true,
    delete: true,
    options: true
};

/** Checks at runtime what the types can't guarantee in JavaScript or after a cast. */
export function isEndpointMethod(method: string): method is EndpointMethod {
    return Object.hasOwn(methods, method);
}
