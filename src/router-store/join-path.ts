/**
 * Joins the path of a router with the path of one of its children, with a single slash
 * between them. Returns `undefined` when none of them has a path.
 */
export function joinPath(...paths: (string | undefined)[]): string | undefined {
    const defined = paths.filter(x => typeof x === 'string');
    if (defined.length === 0) {
        return undefined;
    }

    const joined = defined
        .map(x => x.replace(/^\/+|\/+$/g, ''))
        .filter(x => x.length > 0)
        // An optional group of Express already has its own slash: "/users" + "{/:id}"
        .map(x => x.startsWith('{/') ? x : `/${x}`)
        .join('');

    return joined || '/';
}
