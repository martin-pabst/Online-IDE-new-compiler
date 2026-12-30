import type { IJavaClass, ParameterizedClassType } from "../types/JavaClass.ts";
import type { JavaEnum } from "../types/JavaEnum.ts";
import type { JavaType } from "../types/JavaType.ts";

/**
 * Simplified case label for the checks of exhaustiveness and dominance (JLS §14.11.1, §14.11.1.1). The code generator
 * builds it while compiling the pattern (PatternCodeGenerator.compilePatternTest), since it knows the type of each
 * position (selector type, substituted component types):
 * - any: pattern which matches every value of the type at its position (unconditional type pattern, var); nested in
 *   a record pattern it also matches null
 * - type: type pattern which isn't unconditional
 * - record: record pattern; coversType: its record is the type at its position (erasure), so it matches every value
 *   of this type except null if all its components do
 * - enum: case label with an enum constant (only at the top level: Java 21 has no constant patterns)
 */
export type PatternSummary =
    | { kind: "any" }
    | { kind: "type", type: JavaType }
    | { kind: "record", record: IJavaClass, coversType: boolean, components: PatternSummary[] }
    | { kind: "enum", enumType: JavaEnum, ordinal: number };

/** Box for Box<String> */
function declarationOf(record: IJavaClass): IJavaClass {
    return record.kind == "parameterizedClass" ? (<ParameterizedClassType>record).genericDeclaration : record;
}

/**
 * Does the pattern match every value of the type at its position, except values which are a remainder (JLS
 * §14.11.1.1: null at the top level, null components where a nested record pattern stands)?
 */
function isTotal(p: PatternSummary): boolean {
    switch (p.kind) {
        case "any": return true;
        case "record": return p.coversType && p.components.every(isTotal);
        default: return false;
    }
}

/**
 * Does every value of selectorType except null match at least one of the labels? Labels with a guard don't count
 * (unless the guard is the constant true), case null and default aren't passed.
 *
 * Without sealed types this is simple: a record splits into exactly one part (its components), so record patterns
 * cover a record type only if one of them covers every component; only enums split into several parts (their
 * constants). The interface is that of javac's pattern matrix algorithm, which sealed types would need
 * (documentation/claude-tasks/records.md, section 16.6): kind "type" labels are kept for it.
 *
 * @returns for enum selectors the constants without label (missingEnumConstants)
 */
export function checkExhaustiveness(labels: PatternSummary[], selectorType: JavaType): { exhaustive: boolean, missingEnumConstants?: string[] } {
    if (labels.some(isTotal)) return { exhaustive: true };

    if (selectorType.kind == "enum") {
        let enumType = <JavaEnum>selectorType;
        let covered = new Set(labels.filter(l => l.kind == "enum").map(l => (<{ ordinal: number }>l).ordinal));
        let missing = enumType.fields.filter(f => f.enumOrdinal !== undefined && !f.isHiddenAlias && !covered.has(f.enumOrdinal)).map(f => f.identifier);
        return { exhaustive: missing.length == 0, missingEnumConstants: missing };
    }

    return { exhaustive: false };
}

/**
 * Does the earlier unguarded label p dominate the later label q (JLS §14.11.1), so that q is never reached?
 * - a type pattern dominates a type pattern of a subtype and a record pattern of a record which is a subtype,
 * - a record pattern dominates a record pattern of the same record if each component dominates q's component,
 * - a record pattern never dominates a type pattern.
 * @param isSubtype for type patterns: is the type of the first argument a subtype of the type of the second one?
 */
export function dominates(p: PatternSummary, q: PatternSummary, isSubtype: (a: JavaType, b: JavaType) => boolean): boolean {
    switch (p.kind) {
        case "any":
            return q.kind != "enum";
        case "type":
            if (q.kind == "type") return isSubtype(q.type, p.type);
            if (q.kind == "record") return isSubtype(q.record, p.type);
            return false;
        case "record":
            return q.kind == "record" && declarationOf(q.record) === declarationOf(p.record) && p.components.length == q.components.length
                && p.components.every((c, i) => dominates(c, q.components[i], isSubtype));
        default:
            return false;
    }
}
