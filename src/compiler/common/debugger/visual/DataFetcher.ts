/**
 * Fetching data for the visual debugger: a language-agnostic snapshot of the values of the datasource expressions
 * and the objects reachable from them.
 *
 * A DataFetcher evaluates the expressions in the frame selected in the call stack of the "Symbolic" tab and
 * interprets their values
 * - as primitive value (VPrimitive: int, float, boolean, char, string; strings and boxed primitive values are values,
 *   not objects),
 * - as array (VObject of kind "array"/"list"/"set", elements accessible by index; two-dimensional arrays are arrays
 *   of arrays),
 * - as map (kind "map") or
 * - as object (kind "object", with the fields the user declared).
 * Objects and arrays have a stable identity (VObject.id), a class name, a flag whether their class is declared by the
 * user and their caption (VObject.str, see "Caption rule" in visual_debugger.md).
 *
 * The interface is asynchronous and fetches everything in one go: the python implementation asks the paused program
 * in the web worker (one request per extraction), the java implementation resolves immediately.
 *
 * Stale references: the fetcher keeps the values of the datasource expressions of the last fetch. If an expression
 * can't be evaluated (e.g. a local variable out of scope after returning from its method), it uses the stored value
 * instead and marks the root as stale. releaseReferences() forgets them (configuration changed, program ended).
 */

export type VPrimitiveType = "int" | "float" | "boolean" | "char" | "string" | "other";

export type VPrimitive = { kind: "primitive", type: VPrimitiveType, value: string | number | boolean, text: string };
export type VNull = { kind: "null" };
export type VRef = { kind: "ref", id: string };
export type VValue = VPrimitive | VNull | VRef;

export type VObjectKind = "array" | "list" | "set" | "map" | "object";

export interface VObject {
    id: string;
    kind: VObjectKind;
    className: string;
    /** class declared in the user's program (not a library class) */
    isUserClass: boolean;
    /**
     * false: the object lies beyond the depth limit (or the object limit): only id, kind and class name are known
     */
    expanded: boolean;
    /** kind "array", "list", "set" */
    elements?: VValue[];
    /** kind "map" */
    entries?: { key: VValue, keyText: string, value: VValue }[];
    /** kind "object": fields declared by the user (also inherited from user classes) */
    fields?: { name: string, value: VValue }[];
    /**
     * java: toString() if the object's class (or a user superclass) overrides it, for library objects their
     * toString(); python: __str__/__repr__ if a user class defines it, for library objects their repr.
     * undefined: not overridden
     */
    str?: string;
}

export interface FetchRoot {
    /** identifies the datasource (for stale references) */
    key: string;
    expression: string;
}

export interface FetchRequest {
    roots: FetchRoot[];
    /**
     * Objects with a greater depth than maxDepth are not expanded (the values of the roots have depth 0, the objects
     * they reference depth 1, ...); undefined: unlimited
     */
    maxDepth?: number;
    /** at most this many objects are expanded */
    maxObjects: number;
}

export interface FetchedRoot {
    value?: VValue;
    /** the expression couldn't be evaluated (if stale: the value is the stored value) */
    error?: string;
    stale: boolean;
}

export interface FetchResult {
    roots: Record<string, FetchedRoot>;
    objects: Record<string, VObject>;
}

export interface DataFetcher {
    /**
     * undefined: there's no context to evaluate the expressions in (e.g. the program runs at full speed), the
     * visual debugger keeps the current rendering
     */
    fetch(request: FetchRequest): Promise<FetchResult | undefined>;
    releaseReferences(): void;
}

/** maximum length of captions (toString, repr, values) */
export const MAX_CAPTION_LENGTH = 60;

export function shorten(text: string, maxLength: number = MAX_CAPTION_LENGTH): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 1) + "…";
}
