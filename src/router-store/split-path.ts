/** Gives a segment its slash, inside of the optional group when it covers the whole segment. */
function addSlash(segment: string, isGroup: boolean): string {
    // The slash at the end of a group belongs to the next segment: "{:lang/}"
    const text = segment.replace(/(?<!\\)\/+(?=\}+$)/, '');
    if (/^\{+\//.test(text)) {
        return text;
    }

    return isGroup ? `{/${text.slice(1)}` : `/${text}`;
}

/**
 * Splits a path of Express by its slashes, except the ones inside an optional group. Each
 * segment starts with its own slash, so they only have to be concatenated to get a path:
 * "users/{:id}" returns "/users" and "{/:id}".
 */
export function splitPath(path: string): string[] {
    const segments: string[] = [];
    let isGroup = false;
    let segment = '';
    let depth = 0;

    // An escaped character, a quoted name of a parameter, or any other character
    for (const [ token ] of path.matchAll(/\\.|[:*]"(?:\\.|[^"\\])*"|./gs)) {
        if (token === '/' && depth === 0) {
            if (segment) {
                segments.push(addSlash(segment, isGroup));
            }

            segment = '';
            continue;
        }

        // It's a group while everything is inside of the braces opened at the start
        if (segment === '') {
            isGroup = token === '{';
        } else if (depth === 0) {
            isGroup = false;
        }

        if (token === '{') {
            depth++;
        } else if (token === '}') {
            depth--;
        }

        segment += token;
    }

    if (segment) {
        segments.push(addSlash(segment, isGroup));
    }

    return segments;
}
