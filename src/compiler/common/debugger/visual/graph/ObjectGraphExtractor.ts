import { captionOfObject, captionOfValue, DataExtractor } from "../DataExtractor";
import { FetchRequest, FetchResult, shorten, VObject, VValue } from "../DataFetcher";
import type { ObjectGraphWithPointersConfiguration } from "../VisualDebuggerConfiguration";
import { VDM } from "../VisualDebuggerMessages";
import { CONTAINER_DIRECTION, EdgeDirection, EdgeDirections, POINTER_DIRECTION } from "./EdgeDirections";

export type GraphNodeData = {
    /** objects: "o:" + identity, pointer nodes: "ptr:" + index of the datasource */
    id: string;
    caption: string;
    color: string;
    className: string;
    /** comes from a stored reference (the expression couldn't be evaluated) */
    stale: boolean;
    isPointer: boolean;
    /** the traversal stopped at this node (maxDepth): it references objects which aren't shown */
    hasMore: boolean;
    /** field values (or elements) for the tooltip */
    details: { name: string, value: string }[];
};

export type GraphEdgeData = {
    id: string;
    from: string;
    to: string;
    /** field identifier, index or key; "" for pointers */
    caption: string;
    isPointerEdge: boolean;
    /** side of the source node where the arrow leaves it: the same for all fields with the same identifier */
    direction: EdgeDirection;
};

export type ObjectGraphData = {
    nodes: GraphNodeData[];
    edges: GraphEdgeData[];
    /** class colors in use */
    legend: { className: string, color: string }[];
    /** datasource key -> error message */
    errors: Record<string, string>;
};

/** automatic colors per class */
export const CLASS_PALETTE = ["#8ecae6", "#90be6d", "#f4a3a8", "#cdb4db", "#f6bd60", "#84a59d", "#a2d2ff", "#e5989b",
    "#b5e48c", "#ffc8dd", "#c9ada7", "#99d98c"];
export const POINTER_COLOR = "#fff176";

const MAX_DETAILS = 20;

/**
 * Data extractor of the visualizer "Object graph with pointers": traverses the object graph starting at each start
 * object and each pointer. Containers (arrays, lists, sets, maps) are nodes of their own, other library objects are
 * leaves. Each arrow gets the side of its source where it leaves it (EdgeDirections): the same for all fields with
 * the same identifier, the bottom for elements of containers and for pointers.
 */
export class ObjectGraphExtractor implements DataExtractor<ObjectGraphWithPointersConfiguration, ObjectGraphData> {

    /** colors stay the same while the visual debugger exists */
    private classColors: Map<string, string> = new Map();
    /** directions of arrows of fields stay the same while the visual debugger exists, too */
    private directions: EdgeDirections = new EdgeDirections();

    request(configuration: ObjectGraphWithPointersConfiguration): FetchRequest {
        let roots = configuration.startObjects.map((s, i) => ({ key: "start" + i, expression: s.expression }));
        configuration.pointers.forEach((p, i) => roots.push({ key: "pointer" + i, expression: p.expression }));
        return { roots: roots, maxDepth: configuration.maxDepth, maxObjects: 500 };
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
        let data: ObjectGraphData = { nodes: [], edges: [], legend: [], errors: {} };

        // per object: color and caption field given by its datasource
        let specificColor: Map<string, string> = new Map();
        let specificCaption: Map<string, string> = new Map();
        let staleObjects: Set<string> = new Set();
        let rootObjects: VObject[] = [];

        let addRoot = (key: string, expression: string): VObject | undefined => {
            let root = fetched.roots[key];
            if (!root) return undefined;
            if (root.error && !root.stale) {
                data.errors[key] = root.error;
                return undefined;
            }
            if (root.error) data.errors[key] = root.error;
            let value = root.value;
            if (!value || value.kind == "null") return undefined;
            if (value.kind != "ref" || !fetched.objects[value.id]) {
                data.errors[key] = VDM.noObject(expression);
                return undefined;
            }
            let object = fetched.objects[value.id];
            if (root.stale) staleObjects.add(object.id);
            rootObjects.push(object);
            return object;
        };

        configuration.startObjects.forEach((startObject, i) => {
            let object = addRoot("start" + i, startObject.expression);
            if (!object) return;
            if (startObject.color) specificColor.set(object.id, startObject.color);
            if (startObject.caption) specificCaption.set(object.id, startObject.caption);
        });

        let pointerTargets: { index: number, target?: VObject }[] = [];
        configuration.pointers.forEach((pointer, i) => {
            let object = addRoot("pointer" + i, pointer.expression);
            if (object && pointer.caption) specificCaption.set(object.id, pointer.caption);
            pointerTargets.push({ index: i, target: object });
        });

        // breadth-first traversal of the objects the fetcher expanded
        let nodes: Map<string, GraphNodeData> = new Map();
        let queue: VObject[] = [];
        let visit = (object: VObject) => {
            if (nodes.has(object.id)) return;
            let caption = captionOfObject(object, specificCaption.get(object.id) ?? configuration.captionFieldIdentifier, fetched);
            // no caption field, no toString: the class name tells more than "---"
            if (caption == "---" && object.className) caption = object.className;
            let node: GraphNodeData = {
                id: "o:" + object.id,
                caption: shorten(caption),
                color: specificColor.get(object.id) ?? configuration.defaultColor ?? this.colorOfClass(object.className),
                className: object.className,
                stale: staleObjects.has(object.id),
                isPointer: false,
                hasMore: !object.expanded,
                details: []
            };
            nodes.set(object.id, node);
            queue.push(object);
        };
        rootObjects.forEach(visit);

        let edgeIds: Set<string> = new Set();
        let addEdge = (from: VObject, value: VValue, caption: string, direction: EdgeDirection, node: GraphNodeData) => {
            if (value.kind != "ref") return;
            let target = fetched.objects[value.id];
            if (!target) return;
            if (!target.expanded && !nodes.has(target.id)) {
                // beyond maxDepth: not shown
                node.hasMore = true;
                return;
            }
            visit(target);
            let id = `o:${from.id}->o:${target.id}:${caption}`;
            if (edgeIds.has(id)) return;
            edgeIds.add(id);
            data.edges.push({ id: id, from: "o:" + from.id, to: "o:" + target.id, caption: caption, isPointerEdge: false, direction: direction });
        };

        while (queue.length > 0) {
            let object = queue.shift()!;
            let node = nodes.get(object.id)!;
            if (!object.expanded) continue;
            switch (object.kind) {
                case "object":
                    this.directions.assign((object.fields ?? []).filter(field => field.value.kind == "ref").map(field => field.name));
                    for (let field of object.fields ?? []) {
                        if (node.details.length < MAX_DETAILS) node.details.push({ name: field.name, value: shorten(captionOfValue(field.value, undefined, fetched), 40) });
                        addEdge(object, field.value, field.name, this.directions.get(field.name), node);
                    }
                    break;
                case "array":
                case "list":
                case "set":
                    (object.elements ?? []).forEach((element, i) => {
                        let caption = object.kind == "set" ? "" : "" + i;
                        if (node.details.length < MAX_DETAILS) node.details.push({ name: object.kind == "set" ? "•" : `[${i}]`, value: shorten(captionOfValue(element, undefined, fetched), 40) });
                        addEdge(object, element, caption, CONTAINER_DIRECTION, node);
                    });
                    break;
                case "map":
                    for (let entry of object.entries ?? []) {
                        if (node.details.length < MAX_DETAILS) node.details.push({ name: entry.keyText, value: shorten(captionOfValue(entry.value, undefined, fetched), 40) });
                        addEdge(object, entry.value, entry.keyText, CONTAINER_DIRECTION, node);
                    }
                    break;
            }
        }

        data.nodes = Array.from(nodes.values());

        // pointer nodes and their edges
        for (let pointerTarget of pointerTargets) {
            let pointer = configuration.pointers[pointerTarget.index];
            let key = "pointer" + pointerTarget.index;
            let id = "ptr:" + pointerTarget.index;
            let root = fetched.roots[key];
            data.nodes.push({
                id: id, caption: pointer.expression, color: pointer.color ?? POINTER_COLOR, className: "",
                stale: root?.stale ?? false, isPointer: true, hasMore: false,
                details: root?.value?.kind == "null" ? [{ name: pointer.expression, value: "null" }] : []
            });
            if (pointerTarget.target) {
                data.edges.push({ id: `${id}->o:${pointerTarget.target.id}`, from: id, to: "o:" + pointerTarget.target.id, caption: "", isPointerEdge: true, direction: POINTER_DIRECTION });
            }
        }

        // legend: classes colored by the palette
        let legend: Map<string, string> = new Map();
        for (let node of data.nodes) {
            if (node.isPointer || !node.className) continue;
            if (node.color == this.classColors.get(node.className) && !configuration.defaultColor) {
                legend.set(node.className, node.color);
            }
        }
        data.legend = Array.from(legend.entries()).map(([className, color]) => ({ className: className, color: color }));
        return data;
    }

}
