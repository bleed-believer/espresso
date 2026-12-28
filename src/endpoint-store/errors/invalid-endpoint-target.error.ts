/** Thrown when the decorator is applied to an object that isn't the prototype of a class. */
export class InvalidEndpointTargetError extends TypeError {
    /** The name of the member that was decorated. */
    readonly key: string | symbol;

    /** @param key The name of the member that was decorated. */
    constructor(key: string | symbol) {
        super(
            `Cannot decorate "${String(key)}" as an endpoint: ` +
            `the target must be the prototype of a class.`
        );

        this.name = 'InvalidEndpointTargetError';
        this.key = key;
    }
}
