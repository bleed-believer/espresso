/** Tells whether everything in a path of Express is inside of optional groups: "{/:lang}{/:id}". */
export function isOptionalPath(path: string): boolean {
    let depth = 0;

    // An escaped character, a quoted name of a parameter, or any other character
    for (const [ token ] of path.matchAll(/\\.|[:*]"(?:\\.|[^"\\])*"|./gs)) {
        if (token === '{') {
            depth++;
        } else if (token === '}') {
            depth--;
        } else if (depth === 0) {
            return false;
        }
    }

    return path !== '';
}
