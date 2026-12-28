/** Thrown when a child of a router is neither a controller with endpoints nor a router. */
export class InvalidRouterChildError extends Error {
    /** The name of the router class. */
    readonly routerName: string;
    /** The name of the invalid child class. */
    readonly childName: string;

    /**
     * @param routerName The name of the router class.
     * @param childName The name of the invalid child class.
     */
    constructor(routerName: string, childName: string) {
        super(
            `Cannot use "${childName}" as a child of the router "${routerName}": ` +
            `it has no endpoints and it isn't a router. Is a decorator missing?`
        );

        this.name = 'InvalidRouterChildError';
        this.routerName = routerName;
        this.childName = childName;
    }
}
