/**
 * EOS isn't case-sensitive. Names of the user (variables, methods) are compared in lower case.
 */
export function nameKey(name: string): string {
    return name.toLowerCase();
}

const UMLAUTS: Record<string, string> = { "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue" };

export function replaceUmlauts(name: string): string {
    return name.replace(/[äöüßÄÖÜ]/g, c => UMLAUTS[c]);
}

/**
 * Names of the library (classes, attributes, constants, ...) and keywords may also be written without umlauts:
 * hellgrün = hellgruen, größe = groesse
 */
export function libraryKey(name: string): string {
    return replaceUmlauts(name).toLowerCase();
}

/** Number of characters which have to be inserted, deleted or replaced to turn a into b (swapping neighbors counts 1) */
function editDistance(a: string, b: string): number {
    const d: number[][] = [];
    for (let i = 0; i <= a.length; i++) {
        d.push([i]);
        for (let j = 1; j <= b.length; j++) {
            if (i == 0) {
                d[0].push(j);
                continue;
            }
            d[i].push(Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)));
            if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    }
    return d[a.length][b.length];
}

/**
 * Name which the user probably meant
 */
export function findSimilarName(name: string, candidates: string[]): string | undefined {
    const key = libraryKey(name);
    const maximum = key.length <= 3 ? 1 : key.length <= 7 ? 2 : 3;
    let best: string | undefined;
    let bestDistance = maximum + 1;
    for (const candidate of candidates) {
        const distance = editDistance(key, libraryKey(candidate));
        if (distance < bestDistance && distance < candidate.length) {
            best = candidate;
            bestDistance = distance;
        }
    }
    return best;
}
