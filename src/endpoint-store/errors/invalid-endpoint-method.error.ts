/** Thrown when an endpoint is declared with an HTTP method that isn't supported. */
export class InvalidEndpointMethodError extends TypeError {
    /** The unsupported HTTP method. */
    readonly method: string;
    /** The name of the member that was decorated. */
    readonly key: string | symbol;

    /**
     * @param method The unsupported HTTP method.
     * @param key The name of the member that was decorated.
     */
    constructor(method: string, key: string | symbol) {
        super(
            `Cannot decorate "${String(key)}" as an endpoint: ` +
            `"${String(method)}" isn't a supported HTTP method. Is it in lowercase?`
        );

        this.name = 'InvalidEndpointMethodError';
        this.method = method;
        this.key = key;
    }
}
