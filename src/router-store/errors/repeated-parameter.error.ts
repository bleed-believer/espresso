/** Thrown when a parameter appears more than once in the path of an endpoint. */
export class RepeatedParameterError extends Error {
    /** The name of the repeated parameter. */
    readonly parameter: string;
    /** The full path of the endpoint, with the ones of its routers. */
    readonly path: string;

    /**
     * @param parameter The name of the repeated parameter.
     * @param path The full path of the endpoint, with the ones of its routers.
     */
    constructor(parameter: string, path: string) {
        super(
            `Cannot use the path "${path}": the parameter "${parameter}" is repeated, ` +
            `so the endpoint would only receive one of its values. Rename one of them.`
        );

        this.name = 'RepeatedParameterError';
        this.parameter = parameter;
        this.path = path;
    }
}
