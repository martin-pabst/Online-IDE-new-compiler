import type { Direction } from "./GraphGeometry";

/**
 * Meaning of a structural edge: two edges with opposite meanings between the same objects (next/prev, parent/child,
 * ...) are drawn as one line without arrow heads.
 */
export type EdgeMeaning = "forward" | "backward" | "down" | "up" | "left" | "right";

/** names: identifiers which have to match as a whole (as keywords they would match too much, e.g. "top" in "stop") */
type KeywordGroup = { keywords: string[], names?: string[], directions: Direction[], meaning: EdgeMeaning };

/**
 * Preferred directions of edges by the identifier of their field (see optimize_visual_debugger.md, A4): an identifier
 * matches a keyword if it contains it (case-insensitive). Besides the keywords of the specification there are some
 * common german spellings (nachfolger, naechster, vorgaenger, linker, rechter, ...) and "content".
 */
const KEYWORD_GROUPS: KeywordGroup[] = [
    { keywords: ["right", "rechts", "rechter", "rechtes"], directions: ["SE", "SSE"], meaning: "right" },
    { keywords: ["left", "links", "linker", "linkes"], directions: ["SW", "SSW"], meaning: "left" },
    {
        keywords: ["next", "nächster", "naechster", "nachfolgender", "folgender", "nachfolger"],
        directions: ["E", "SE", "NE", "ESE", "ENE"], meaning: "forward"
    },
    {
        keywords: ["last", "letzter", "prev", "previous", "vorgänger", "vorgaenger", "vorheriger"],
        directions: ["W", "SW", "NW", "WSW", "WNW"], meaning: "backward"
    },
    { keywords: ["child"], directions: ["S", "SW", "SE"], meaning: "down" },
    { keywords: ["parent"], directions: ["N", "NW", "NE"], meaning: "up" },
    {
        keywords: ["root", "wurzel", "anfang", "first", "head", "kopf"], names: ["top", "node", "knoten"],
        directions: ["S", "SSW", "SSE"], meaning: "down"
    },
    { keywords: ["daten", "data", "inhalt", "content"], directions: ["S", "SSW", "SSE"], meaning: "down" },
];

export type PropertyDirections = { directions: Direction[], meaning: EdgeMeaning };

/**
 * Preferred directions of an edge of the field with this identifier; undefined: no keyword matches, the edge is not
 * structural. If the identifier contains several keywords, the one that appears first wins (leftChild -> left).
 */
export function directionsOfProperty(identifier: string): PropertyDirections | undefined {
    let name = identifier.toLowerCase();
    let best: { index: number, length: number, group: KeywordGroup } | undefined;
    for (let group of KEYWORD_GROUPS) {
        if (group.names?.includes(name)) return { directions: group.directions, meaning: group.meaning };
        for (let keyword of group.keywords) {
            let index = name.indexOf(keyword);
            if (index < 0) continue;
            if (!best || index < best.index || (index == best.index && keyword.length > best.length)) {
                best = { index: index, length: keyword.length, group: group };
            }
        }
    }
    return best ? { directions: best.group.directions, meaning: best.group.meaning } : undefined;
}

const OPPOSITE_MEANINGS: [EdgeMeaning, EdgeMeaning][] = [
    ["forward", "backward"], ["down", "up"], ["left", "up"], ["right", "up"], ["left", "right"]
];

export function areOppositeMeanings(a: EdgeMeaning | undefined, b: EdgeMeaning | undefined): boolean {
    if (!a || !b) return false;
    return OPPOSITE_MEANINGS.some(([x, y]) => (a == x && b == y) || (a == y && b == x));
}
