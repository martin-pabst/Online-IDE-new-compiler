import type { DataFetcher, FetchedRoot, FetchRequest, FetchResult, VObject, VValue } from "../../../common/debugger/visual/DataFetcher";
import { shorten } from "../../../common/debugger/visual/DataFetcher";
import { VisualDebuggerMarkMethod, VisualDebuggerMarks } from "../../../common/debugger/visual/VisualDebuggerMarks";
import { VDM } from "../../../common/debugger/visual/VisualDebuggerMessages";
import type { IMain } from "../../../common/IMain";
import type { KlassObjectRegistry } from "../../../common/interpreter/StepFunction";
import { HashMapClass } from "../../runtime/system/collections/HashMapClass";
import { RecordClass } from "../../runtime/system/javalang/RecordClass";
import { HashSetClass } from "../../runtime/system/collections/HashSetClass";
import { EnumClass } from "../../runtime/system/javalang/EnumClass";
import { StringClass } from "../../runtime/system/javalang/ObjectClassStringClass";
import { doubleToString, floatToString } from "../../runtime/system/primitiveTypes/JavaNumberToString";
import type { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { JavaEvaluationContext, JavaExpressionEvaluator } from "./JavaExpressionEvaluator";
import { JavaSynchronousRunner } from "./JavaSynchronousRunner";

/**
 * Library objects are leaves of the object graph, unless their class implements this method: it gives the fields the
 * object graph shows (e.g. the nodes of a list; see FetchRequest.showStructure).
 * type: java type of the value (arrays: their caption), caption: the value is the caption of the object.
 */
export interface VisualDebuggerStructure {
    _visualDebuggerFields(): { name: string, value: any, type?: string, caption?: boolean }[];
    /** true: the object is marked (e.g. nrw.Vertex.setMark), it gets a highlighted border */
    _visualDebuggerMarked?(): boolean;
}

/** border of marked library objects, unless the program has set one (VisualDebugger.setObjectBorder) */
export const MARKED_BORDER_COLOR = 0xff3030;

/** lists, but also queues, stacks, ...: library objects whose elements are shown by the array visualizer */
export function isListObject(value: any): boolean {
    return typeof value?.getElements == "function" && !(value instanceof HashMapClass) && !(value instanceof HashSetClass);
}

type QueueEntry = { raw: any, id: string, depth: number, typeHint?: string };

const WRAPPER_TYPES: Record<string, "int" | "float" | "char" | "boolean"> = {
    "Integer": "int", "Long": "int", "Short": "int", "Byte": "int",
    "Double": "float", "Float": "float", "Character": "char", "Boolean": "boolean"
};

/** splits "HashMap<String, List<Integer>>" into ["String", "List<Integer>"] */
function typeArguments(typeHint: string | undefined): string[] {
    if (!typeHint) return [];
    let start = typeHint.indexOf("<");
    let end = typeHint.lastIndexOf(">");
    if (start < 0 || end < start) return [];
    let inner = typeHint.substring(start + 1, end);
    let result: string[] = [];
    let depth = 0;
    let current = "";
    for (let c of inner) {
        if (c == "<") depth++;
        if (c == ">") depth--;
        if (c == "," && depth == 0) {
            result.push(current.trim());
            current = "";
        } else {
            current += c;
        }
    }
    if (current.trim() != "") result.push(current.trim());
    return result;
}

function elementTypeOfArray(typeHint: string | undefined): string | undefined {
    if (!typeHint?.endsWith("[]")) return undefined;
    return typeHint.substring(0, typeHint.length - 2);
}

/**
 * DataFetcher for java programs (see DataFetcher.ts): the values are the javascript objects of the running program,
 * so they are read directly. Expressions and toString() methods are executed synchronously
 * (JavaExpressionEvaluator, JavaSynchronousRunner).
 */
export class JavaDataFetcher implements DataFetcher {

    #evaluator: JavaExpressionEvaluator;
    /** identity of objects and arrays */
    #ids: WeakMap<object, string> = new WeakMap();
    #nextId: number = 1;
    /** values of the datasource expressions of the last fetch (stale references, locked roots) */
    #stored: Map<string, { raw: any, typeHint?: string, expression: string }> = new Map();
    /** values passed by the program (VisualDebugger.setArray, setStartObject), see FetchRoot.programValue */
    #programValues: Map<string, any> = new Map();
    /** borders, fill colors and ribbons set by the program */
    #marks: VisualDebuggerMarks = new VisualDebuggerMarks();

    constructor(private main: IMain, private getContext: () => JavaEvaluationContext | undefined) {
        this.#evaluator = new JavaExpressionEvaluator(main);
    }

    getEvaluator(): JavaExpressionEvaluator {
        return this.#evaluator;
    }

    releaseReferences(keep?: string[]): void {
        for (let key of Array.from(this.#stored.keys())) {
            if (!keep?.includes(key)) this.#stored.delete(key);
        }
        if (!keep) this.#programValues.clear();
    }

    setProgramValues(values: Record<string, any>): void {
        for (let key of Object.keys(values)) this.#programValues.set(key, values[key]);
    }

    mark(method: VisualDebuggerMarkMethod, args: any[], object?: any): void {
        this.#marks.apply(method, args, object);
    }

    clearMarks(): void {
        this.#marks.clear();
    }

    #idOf(object: object): string {
        let id = this.#ids.get(object);
        if (!id) {
            id = "j" + (this.#nextId++);
            this.#ids.set(object, id);
        }
        return id;
    }

    async fetch(request: FetchRequest): Promise<FetchResult | undefined> {
        let context = this.getContext();
        if (!context) return undefined;

        let scheduler = this.main.getInterpreter().scheduler;
        let runner = new JavaSynchronousRunner(scheduler);
        let classes: KlassObjectRegistry = context.kind == "frame" ? context.thread.classes : context.repl.standaloneThread.classes;

        let result: FetchResult = { roots: {}, objects: {}, arrayMarks: this.#marks.ofArray() };
        let queue: QueueEntry[] = [];
        let queued: Set<string> = new Set();

        /** @param describe false: the object isn't queued for its description (identity roots) */
        let toValue = (raw: any, typeHint: string | undefined, depth: number, describe: boolean = true): VValue => {
            if (raw === null || raw === undefined) return { kind: "null" };
            switch (typeof raw) {
                case "number": {
                    let isFloat = typeHint == "double" || typeHint == "float" || typeHint == "Double" || typeHint == "Float" || !Number.isInteger(raw);
                    if (isFloat) {
                        let text = typeHint == "float" || typeHint == "Float" ? floatToString(raw) : doubleToString(raw);
                        return { kind: "primitive", type: "float", value: raw, text: text };
                    }
                    return { kind: "primitive", type: "int", value: raw, text: "" + raw };
                }
                case "bigint":
                    return { kind: "primitive", type: "int", value: Number(raw), text: "" + raw };
                case "boolean":
                    return { kind: "primitive", type: "boolean", value: raw, text: "" + raw };
                case "string":
                    if (typeHint == "char" || typeHint == "Character") return { kind: "primitive", type: "char", value: raw, text: raw };
                    return { kind: "primitive", type: "string", value: raw, text: raw == "" ? '""' : raw };
                case "object":
                    break;
                default:
                    return { kind: "primitive", type: "other", value: String(raw), text: String(raw) };
            }

            if (raw instanceof StringClass) return toValue(raw.value, "String", depth, describe);
            if (raw instanceof EnumClass) return { kind: "primitive", type: "other", value: raw.name, text: raw.name };
            if (raw.constructor?.isPrimitiveTypeWrapper && raw.value !== undefined) {
                let wrapperType = raw.getType?.()?.identifier;
                return toValue(raw.value, WRAPPER_TYPES[wrapperType] == "float" ? "double" : WRAPPER_TYPES[wrapperType] ?? typeHint, depth, describe);
            }

            let id = this.#idOf(raw);
            if (describe && !queued.has(id)) {
                queued.add(id);
                queue.push({ raw: raw, id: id, depth: depth, typeHint: typeHint });
            }
            return { kind: "ref", id: id };
        };

        let toStringOf = (raw: any): string | undefined => {
            if (typeof raw?._mj$toString$String$ != "function") return undefined;
            let r = runner.callMethod((t, callback) => raw._mj$toString$String$(t, callback), classes);
            if (!r.completed) return "⚠ " + r.error;
            let value = r.value;
            if (value instanceof StringClass) value = value.value;
            return value == null ? "null" : shorten("" + value);
        };

        let textOf = (value: VValue): string => {
            if (value.kind == "null") return "null";
            if (value.kind == "primitive") return value.text;
            let object = result.objects[value.id];
            return object?.str ?? object?.className ?? "?";
        };

        /** captions of library objects with fields (VisualDebuggerStructure) */
        let captions: { object: VObject, value: VValue }[] = [];

        // roots
        for (let root of request.roots) {
            let fetched: FetchedRoot;
            if (root.identityOnly) {
                let evaluation = this.#evaluator.evaluate(root.expression, context, runner);
                if (evaluation.ok === false) {
                    result.roots[root.key] = { error: evaluation.error, stale: false };
                } else if ((<NonPrimitiveType>evaluation.type).isMainClass) {
                    // "this" in the main program: users don't know the object of the main class
                    result.roots[root.key] = { stale: false };
                } else {
                    result.roots[root.key] = { value: toValue(evaluation.value, evaluation.type.toString(), 0, false), stale: false };
                }
                continue;
            }
            if (root.programValue) {
                // the static type of the value is lost (parameter type Object), the runtime value tells enough
                result.roots[root.key] = this.#programValues.has(root.key)
                    ? { value: toValue(this.#programValues.get(root.key), undefined, 0), stale: false }
                    : { error: VDM.programValueMissing(), stale: false };
                continue;
            }
            let stored = this.#stored.get(root.key);
            if (stored && stored.expression != root.expression) {
                // the user edited the expression
                this.#stored.delete(root.key);
                stored = undefined;
            }
            if (root.lock && stored && stored.raw !== null && stored.raw !== undefined) {
                result.roots[root.key] = { value: toValue(stored.raw, stored.typeHint, 0), stale: false };
                continue;
            }
            let evaluation = this.#evaluator.evaluate(root.expression, context, runner);
            if (evaluation.ok === true) {
                let typeHint = evaluation.type.toString();
                this.#stored.set(root.key, { raw: evaluation.value, typeHint: typeHint, expression: root.expression });
                fetched = { value: toValue(evaluation.value, typeHint, 0), stale: false };
            } else {
                fetched = stored
                    ? { value: toValue(stored.raw, stored.typeHint, 0), error: evaluation.error, stale: true }
                    : { error: evaluation.error, stale: false };
            }
            result.roots[root.key] = fetched;
        }

        // breadth-first traversal: objects get the smallest depth at which they are reachable
        let expandedCount = 0;
        while (queue.length > 0) {
            let entry = queue.shift()!;
            let raw = entry.raw;
            let expanded = (request.maxDepth === undefined || entry.depth <= request.maxDepth) && expandedCount < request.maxObjects;
            if (expanded) expandedCount++;
            let object: VObject = { id: entry.id, kind: "object", className: "", isUserClass: false, expanded: expanded };
            let marks = this.#marks.ofObject(raw);
            if (marks) object.marks = marks;
            if (request.showStructure && (<Partial<VisualDebuggerStructure>>raw)._visualDebuggerMarked?.()) {
                object.marks = { ...marks, border: marks?.border ?? MARKED_BORDER_COLOR };
            }
            result.objects[entry.id] = object;
            let childDepth = entry.depth + 1;

            if (Array.isArray(raw)) {
                object.kind = "array";
                let elementType = elementTypeOfArray(entry.typeHint);
                object.className = entry.typeHint ?? "[]";
                if (expanded) {
                    object.elements = raw.map(element => toValue(element, elementType, childDepth));
                }
                continue;
            }

            let type = typeof raw.getType == "function" ? raw.getType() : undefined;
            object.className = type?.identifier ?? raw.constructor?.name ?? "?";
            let typeArgs = typeArguments(entry.typeHint);
            let structure = request.showStructure ? (<Partial<VisualDebuggerStructure>>raw)._visualDebuggerFields?.() : undefined;

            if (raw instanceof HashMapClass) {
                object.kind = "map";
                if (expanded) {
                    object.entries = Array.from(raw.map.values()).map(entry => ({
                        key: toValue(entry.k, typeArgs[0], childDepth), keyText: "", value: toValue(entry.v, typeArgs[1], childDepth)
                    }));
                    object.str = toStringOf(raw);
                }
            } else if (raw instanceof HashSetClass) {
                object.kind = "set";
                if (expanded) {
                    object.elements = Array.from(raw.map.values()).map(element => toValue(element, typeArgs[0], childDepth));
                    object.str = toStringOf(raw);
                }
            } else if (!structure && isListObject(raw)) {
                object.kind = "list";
                if (expanded) {
                    object.elements = (raw.getElements() as any[]).map(element => toValue(element, typeArgs[0], childDepth));
                    object.str = toStringOf(raw);
                }
            } else {
                object.kind = "object";
                object.isUserClass = type ? !type.isLibraryType : false;
                if (expanded) {
                    if (structure) {
                        object.fields = structure.map(f => {
                            let value = toValue(f.value, f.type, childDepth);
                            if (f.caption && !object.isUserClass) captions.push({ object: object, value: value });
                            return { name: f.name, value: value };
                        });
                    }
                    if (object.isUserClass) {
                        let fields = (type.getOwnAndInheritedFields?.() ?? []).filter((f: any) =>
                            !f.isStatic() && !f.hiddenWhenDebugging && !f.classEnum?.isLibraryType);
                        object.fields = (object.fields ?? []).concat(fields.map((f: any) => ({
                            name: f.identifier,
                            value: toValue(raw[f.getFieldIndentifier()], f.type?.toString(), childDepth)
                        })));
                        // stubs of methods declared by the user have the property isEmpty (see installJavaStubs), its value
                        // may be undefined
                        let toString = raw._mj$toString$String$;
                        // records: their toString (Point[x=1, y=2]) is as helpful as a user-defined one
                        if (typeof toString == "function" && "isEmpty" in toString || raw instanceof RecordClass) object.str = toStringOf(raw);
                    } else if (!structure) {
                        object.str = toStringOf(raw);
                    }
                }
            }
        }

        // before the arrays, whose captions consist of the captions of their elements
        for (let { object, value } of captions) object.str = shorten(textOf(value));

        // arrays: caption from their elements (java's toString() of arrays isn't helpful)
        for (let object of Object.values(result.objects)) {
            if (object.kind == "array" && object.expanded && object.elements) {
                object.str = shorten("[" + object.elements.map(textOf).join(", ") + "]");
            }
            if (object.kind == "map" && object.entries) {
                object.entries.forEach(entry => entry.keyText = shorten(textOf(entry.key), 30));
            }
        }

        return result;
    }

}
