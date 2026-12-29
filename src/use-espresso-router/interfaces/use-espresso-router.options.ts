export interface UseEspressoRouterOptions {
    /**
     * Tells apart `/Users` from `/users`. It isn't inherited from the application, so enable it
     * when the application uses `case sensitive routing`. By default is `false`.
     */
    caseSensitive?: boolean;

    /**
     * Tells apart `/users/` from `/users`. It isn't inherited from the application, so enable it
     * when the application uses `strict routing`. By default is `false`.
     */
    strict?: boolean;

    /**
     * Prints the endpoints of the router in the console, each one with its HTTP method. The paths
     * don't include the one where the middleware is mounted. By default is `false`.
     */
    verbose?: boolean;
}
