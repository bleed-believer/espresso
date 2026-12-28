/** Thrown when a class that has endpoints is decorated as a router. */
export class RouterWithEndpointsError extends Error {
    /** The name of the class. */
    readonly className: string;

    /** @param className The name of the class. */
    constructor(className: string) {
        super(
            `Cannot use "${className}" as a router, because it already has endpoints: ` +
            `a class can be a controller or a router, but not both.`
        );

        this.name = 'RouterWithEndpointsError';
        this.className = className;
    }
}
