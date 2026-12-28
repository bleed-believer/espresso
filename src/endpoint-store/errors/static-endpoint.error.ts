/** Thrown when a static method is decorated as an endpoint. */
export class StaticEndpointError extends TypeError {
    /** The name of the class that has the static method. */
    readonly className: string;
    /** The name of the static method. */
    readonly key: string | symbol;

    /**
     * @param className The name of the class that has the static method.
     * @param key The name of the static method.
     */
    constructor(className: string, key: string | symbol) {
        super(
            `Cannot decorate the static method "${className}.${String(key)}" ` +
            `as an endpoint: only instance methods are supported.`
        );

        this.name = 'StaticEndpointError';
        this.className = className;
        this.key = key;
    }
}
