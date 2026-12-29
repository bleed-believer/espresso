/** Thrown when the code was compiled without the experimental decorators of TypeScript. */
export class ExperimentalDecoratorsError extends TypeError {
    /** The name of the member that was decorated. */
    readonly key: string | symbol;

    /** @param key The name of the member that was decorated. */
    constructor(key: string | symbol) {
        super(
            `Cannot decorate "${String(key)}" as an endpoint: the standard decorators ` +
            `aren't supported. Enable "experimentalDecorators" in your tsconfig.json.`
        );

        this.name = 'ExperimentalDecoratorsError';
        this.key = key;
    }
}
