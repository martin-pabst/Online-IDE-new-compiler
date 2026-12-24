import { captionOfObject, DataExtractor } from "../DataExtractor";
import { FetchRequest, FetchResult, FetchRoot, shorten, VObject, VPrimitive } from "../DataFetcher";
import { PROGRAM_VALUE_EXPRESSION, START_KEY } from "../VisualDebuggerApi";
import { isLocked, ObjectGraphWithPointersConfiguration } from "../VisualDebuggerConfiguration";
import type { ObjectMarks } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";
import type { LayoutEdge, LayoutGraph, LayoutReference } from "./GraphLayout";
import { directionsOfProperty } from "./PropertyDirections";

export type GraphObjectData = {
    /** identity of the object (see DataFetcher) */
    id: string;
    /** name shown in the rectangle: value of the caption field, toString()/__str__/__repr__, else the class name */
    caption: string;
    /** value of the object's only field of primitive type (or string), shown below the name */
    value?: string;
    className: string;
    color: string;
    /** up to 3 lines: class name, value of the primitive field, toString() */
    tooltip: string[];
    /** comes from a stored reference (the start object's expression couldn't be evaluated) */
    stale: boolean;
    /** the traversal stopped at this object (maxDepth): it references objects which aren't shown */
    hasMore: boolean;
    /** border and ribbons set by the program */
    marks?: ObjectMarks;
};

export type ObjectGraphData = {
    /** objects, edges and references for the layout (GraphLayout) */
    graph: LayoutGraph;
    objects: Map<string, GraphObjectData>;
    /** class colors in use */
    legend: { className: string, color: string }[];
    /** datasource key -> error message */
    errors: Record<string, string>;
    /** id of the object whose method runs in the selected frame (this/self); it may not be part of the graph */
    thisId?: string;
};

/** automatic colors per class */
export const CLASS_PALETTE = ["#8ecae6", "#90be6d", "#f4a3a8", "#cdb4db", "#f6bd60", "#84a59d", "#a2d2ff", "#e5989b",
    "#b5e48c", "#ffc8dd", "#c9ada7", "#99d98c"];

export { START_KEY };
export function referenceKey(index: number): string {
    return "pointer" + index;
}

/** key of the root that evaluates the object whose method runs in the selected frame (java: this, python: self) */
export const THIS_KEY = "this";

/**
 * Id of the object whose method runs in the selected frame; undefined if there is none (static method, function,
 * main program: the expression can't be evaluated) or its value is no object
 */
function thisIdOf(fetched: FetchResult): string | undefined {
    let root = fetched.roots[THIS_KEY];
    return root?.value?.kind == "ref" && !root.stale ? root.value.id : undefined;
}

/**
 * Data extractor of the visualizer "Object graph" (see optimize_visual_debugger.md): traverses the object graph
 * starting at the start object, then at the objects the references point to. Every field that references an object
 * gives an edge with the field identifier as property name (and its preferred directions, see PropertyDirections);
 * arrays, lists and sets have an edge to each element that is an object (placed in a row below them), maps are leaves
 * (their entries are not shown).
 *
 * The start object may come from a stored value (the expression couldn't be evaluated, it's drawn dimmed); references
 * whose expression can't be evaluated or whose value is null are not shown.
 */
export class ObjectGraphExtractor implements DataExtractor<ObjectGraphWithPointersConfiguration, ObjectGraphData> {

    /** colors stay the same while the visual debugger exists */
    private classColors: Map<string, string> = new Map();

    /**
     * @param thisExpression java: "this", python: "self": evaluated (only its identity) so that the renderer can mark
     * the object whose method runs in the selected frame; undefined: not evaluated
     */
    constructor(private thisExpression?: string) {
    }

    request(configuration: ObjectGraphWithPointersConfiguration): FetchRequest {
        let roots: FetchRoot[] = [{ key: START_KEY, expression: configuration.startObject.expression, lock: isLocked(configuration.startObject) }];
        if (configuration.startObject.expression == PROGRAM_VALUE_EXPRESSION) roots[0].programValue = true;
        configuration.pointers.forEach((p, i) => roots.push({ key: referenceKey(i), expression: p.expression, lock: false }));
        if (this.thisExpression) roots.push({ key: THIS_KEY, expression: this.thisExpression, identityOnly: true });
        return { roots: roots, maxDepth: configuration.maxDepth, maxObjects: 500, showStructure: true };
    }

    private colorOfClass(className: string): string {
        let color = this.classColors.get(className);
        if (!color) {
            color = CLASS_PALETTE[this.classColors.size % CLASS_PALETTE.length];
            this.classColors.set(className, color);
        }
        return color;
    }

    extract(configuration: ObjectGraphWithPointersConfiguration, fetched: FetchResult): ObjectGraphData {
        let errors: Record<string, string> = {};
        let edges: LayoutEdge[] = [];
        let references: LayoutReference[] = [];
        let objects: Map<string, GraphObjectData> = new Map();
        let start: VObject | undefined;
        let startIsStale = false;

        let objectOf = (key: string, expression: string, allowStale: boolean): VObject | undefined => {
            let root = fetched.roots[key];
            if (!root) return undefined;
            if (root.error) errors[key] = root.error;
            if (root.error && !(root.stale && allowStale)) return undefined;
            let value = root.value;
            if (!value || value.kind == "null") return undefined;
            let object = value.kind == "ref" ? fetched.objects[value.id] : undefined;
            if (!object) {
                errors[key] = VDM.noObject(expression);
                return undefined;
            }
            return object;
        };

        if (configuration.startObject.expression.trim() != "") {
            start = objectOf(START_KEY, configuration.startObject.expression, true);
            startIsStale = fetched.roots[START_KEY]?.stale ?? false;
        }
        let roots: VObject[] = start ? [start] : [];
        configuration.pointers.forEach((pointer, i) => {
            if (pointer.expression.trim() == "") return;
            let object = objectOf(referenceKey(i), pointer.expression, false);
            if (!object) return;
            roots.push(object);
            references.push({ key: referenceKey(i), label: pointer.expression, target: object.id });
        });

        // breadth-first traversal of the objects the fetcher expanded
        let queue: VObject[] = [];
        let visit = (object: VObject, stale: boolean) => {
            if (objects.has(object.id)) return;
            objects.set(object.id, this.objectData(object, configuration, fetched, stale));
            queue.push(object);
        };
        if (start) visit(start, startIsStale);
        roots.forEach(root => visit(root, false));

        let addEdge = (from: VObject, to: VObject | undefined, edge: Omit<LayoutEdge, "from" | "to">) => {
            if (!to) return;
            if (!to.expanded && !objects.has(to.id)) {
                // beyond maxDepth: not shown
                objects.get(from.id)!.hasMore = true;
                return;
            }
            visit(to, false);
            edges.push({ ...edge, from: from.id, to: to.id });
        };

        while (queue.length > 0) {
            let object = queue.shift()!;
            if (!object.expanded) continue;
            switch (object.kind) {
                case "object":
                    for (let field of object.fields ?? []) {
                        if (field.value.kind != "ref") continue;
                        let directions = directionsOfProperty(field.name);
                        addEdge(object, fetched.objects[field.value.id], {
                            id: `${object.id}->${field.value.id}:${field.name}`, property: field.name,
                            preferred: directions?.directions ?? [], meaning: directions?.meaning
                        });
                    }
                    break;
                case "array":
                case "list":
                case "set":
                    (object.elements ?? []).forEach((element, i) => {
                        if (element.kind != "ref") return;
                        addEdge(object, fetched.objects[element.id], {
                            id: `${object.id}->${element.id}:[${i}]`, property: object.kind == "set" ? "" : "" + i,
                            preferred: ["S"], meaning: "down", element: true
                        });
                    });
                    break;
                case "map":
                    // maps are one rectangle, their entries are not shown
                    break;
            }
        }

        let legend: Map<string, string> = new Map();
        for (let object of objects.values()) legend.set(object.className, object.color);

        return {
            graph: {
                objects: Array.from(objects.keys()).map(id => ({ id: id })), edges: edges, start: start?.id,
                references: references
            },
            objects: objects,
            legend: Array.from(legend.entries()).map(([className, color]) => ({ className: className, color: color })),
            errors: errors,
            thisId: thisIdOf(fetched)
        };
    }

    private objectData(object: VObject, configuration: ObjectGraphWithPointersConfiguration, fetched: FetchResult, stale: boolean): GraphObjectData {
        let caption = captionOfObject(object, configuration.captionFieldIdentifier, fetched);
        // no caption field, no toString: the class name
        if (caption == "---" && object.className) caption = object.className;

        let primitiveFields = (object.fields ?? []).filter(field => field.value.kind == "primitive");
        let valueField = primitiveFields.length == 1 ? primitiveFields[0] : undefined;
        let valueText = valueField ? shorten((<VPrimitive>valueField.value).text) : undefined;

        let tooltip = [object.className + (stale ? " " + VDM.stale() : "")];
        if (valueField) tooltip.push(`${valueField.name} = ${valueText}`);
        if (object.str !== undefined && object.str != object.className) tooltip.push(object.str);

        return {
            id: object.id,
            caption: caption,
            value: valueText !== undefined && valueText != caption ? valueText : undefined,
            className: object.className,
            color: this.colorOfClass(object.className),
            tooltip: tooltip,
            stale: stale,
            hasMore: !object.expanded,
            marks: object.marks
        };
    }

}
