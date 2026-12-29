/** Thrown by `useEspressoRouter` when the class isn't decorated as a router. */
export class InvalidRouterError extends Error {
    /** The name of the class. */
    readonly className: string;

    /** @param className The name of the class. */
    constructor(className: string) {
        super(
            `Cannot use "${className}" as a router: ` +
            `the class must be decorated with "@Router()".`
        );

        this.name = 'InvalidRouterError';
        this.className = className;
    }
}
