/** Thrown when a router contains itself, directly or through its children. */
export class CircularRouterError extends Error {
    /** The names of the routers in the cycle. The first one is repeated at the end. */
    readonly routerNames: string[];

    /** @param routerNames The names of the routers in the cycle, with the first one repeated. */
    constructor(routerNames: string[]) {
        super(`A router cannot contain itself: ${routerNames.join(' -> ')}.`);

        this.name = 'CircularRouterError';
        this.routerNames = routerNames;
    }
}
