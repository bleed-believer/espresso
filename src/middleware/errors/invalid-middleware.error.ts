/** Thrown when a middleware isn't a function, or when it's an error handler. */
export class InvalidMiddlewareError extends TypeError {
    /** The name of the router, or the ones of the controller and its method. */
    readonly ownerName: string;
    /** The position of the middleware in its array. */
    readonly index: number;

    /**
     * @param ownerName The name of the router, or the ones of the controller and its method.
     * @param index The position of the middleware in its array.
     * @param middleware The invalid value.
     */
    constructor(ownerName: string, index: number, middleware: unknown) {
        super(
            `Cannot use the middleware at the index ${index} of "${ownerName}": ` + (
                typeof middleware === 'function'
                    ?   `it declares more than 3 parameters, so Express would skip it. ` +
                        `Add the error handlers to the application.`
                    :   `it isn't a function. Is there a circular import?`
            )
        );

        this.name = 'InvalidMiddlewareError';
        this.ownerName = ownerName;
        this.index = index;
    }
}
