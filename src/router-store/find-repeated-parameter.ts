/**
 * Returns the name of the first parameter that appears more than once in a path of Express,
 * wildcards included, or `null` when all of them are different.
 */
export function findRepeatedParameter(path: string): string | null {
    // An escaped character, or a parameter with its name quoted or not. Same names as Express
    const tokens = path.matchAll(/\\.|[:*](?:"((?:\\.|[^"\\])*)"|([$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*))/gsu);
    const names = new Set<string>();

    for (const [ , quoted, plain ] of tokens) {
        const name = quoted?.replace(/\\(.)/gsu, '$1') ?? plain;
        if (name === undefined) {
            continue;
        }

        if (names.has(name)) {
            return name;
        }

        names.add(name);
    }

    return null;
}
