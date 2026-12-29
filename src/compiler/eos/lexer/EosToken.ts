import type { IRange } from "../../common/range/Range";

export type EosTokenType =
    | "identifier" | "integer" | "real" | "string" | "eof"
    // keywords
    | "wiederhole" | "*wiederhole" | "immer" | "mal" | "solange" | "*solange" | "tue" | "bis"
    | "wenn" | "*wenn" | "dann" | "sonst" | "für" | "*für" | "methode" | "ende" | "var" | "return"
    | "nicht" | "und" | "oder" | "wahr" | "falsch"
    // operators
    | ":=" | ":" | ";" | "," | "." | "(" | ")" | "+" | "-" | "*" | "/" | "=" | "<>" | "<" | ">" | "<=" | ">=";

/** Keywords in the spelling of the class EosTokenType. (Names of types aren't keywords.) */
export const eosKeywords: EosTokenType[] = [
    "wiederhole", "immer", "mal", "solange", "tue", "bis", "wenn", "dann", "sonst", "für", "methode", "ende", "var", "return",
    "nicht", "und", "oder", "wahr", "falsch"
];

/** They end a block. A star directly in front of the word belongs to it. */
export const eosStarKeywords: EosTokenType[] = ["*wiederhole", "*solange", "*wenn", "*für"];

export type EosToken = {
    type: EosTokenType,
    /** as in the source; string: without quotes; eof: "" */
    text: string,
    range: IRange,
    /** number constants */
    value?: number,
    /** first token of its line? */
    isFirstOfLine: boolean
};
