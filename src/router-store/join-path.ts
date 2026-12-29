import { splitPath } from './split-path.js';

/**
 * Joins the paths of the routers and the endpoint, from the outermost to the innermost, with a
 * single slash between them. Returns `undefined` when there are no paths.
 */
export function joinPath(paths: string[]): string | undefined {
    if (paths.length === 0) {
        return undefined;
    }

    return paths.flatMap(splitPath).join('') || '/';
}
