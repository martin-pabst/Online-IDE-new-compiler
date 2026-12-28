import { ArraySectionDebuggerEntry, DebuggerSymbolEntry } from "../../../common/debugger/DebuggerSymbolEntry";
import type { DebuggerWatchEntry } from "../../../common/debugger/DebuggerWatchEntry";
import { MAX_NODES } from "../../../common/debugger/visual/matrix/AdjacencyMatrixExtractor";
import type { VisualizableValue } from "../../../common/debugger/visual/VisualizableValue";
import type { VisualizerType } from "../../../common/debugger/visual/VisualDebuggerConfiguration";
import type { IMain } from "../../../common/IMain";
import { EnumClass } from "../../runtime/system/javalang/EnumClass";
import { StringClass } from "../../runtime/system/javalang/ObjectClassStringClass";
import { JavaArrayType } from "../../types/JavaArrayType";
import { isListObject } from "./JavaDataFetcher";
import type { JavaEvaluationContext, JavaExpressionEvaluator } from "./JavaExpressionEvaluator";
import { JavaSynchronousRunner } from "./JavaSynchronousRunner";

/** element types of matrices whose entries can be edge weights (see weightOf in AdjacencyMatrixExtractor) */
const WEIGHT_TYPES = ["byte", "short", "int", "long", "float", "double", "boolean",
    "Byte", "Short", "Integer", "Long", "Float", "Double", "Boolean"];

/** elements of arrays and lists, undefined for other values */
function elementsOf(value: any): any[] | undefined {
    if (Array.isArray(value)) return value;
    return isListObject(value) ? value.getElements() : undefined;
}

function isPrimitiveValue(value: any): boolean {
    return typeof value != "object" || value instanceof StringClass || value instanceof EnumClass
        || !!value.constructor?.isPrimitiveTypeWrapper;
}

function isWeight(value: any): boolean {
    if (value !== null && typeof value == "object" && value.constructor?.isPrimitiveTypeWrapper) value = value.value;
    return ["number", "bigint", "boolean"].includes(typeof value);
}

/** rows are arrays or lists (or null) with numbers or boolean values (or null), at least one entry isn't null */
function hasWeights(rows: any[]): boolean {
    let found = false;
    for (let row of rows.slice(0, MAX_NODES)) {
        if (row === null || row === undefined) continue;
        let entries = elementsOf(row);
        if (!entries) return false;
        for (let entry of entries.slice(0, MAX_NODES)) {
            if (entry === null || entry === undefined) continue;
            if (!isWeight(entry)) return false;
            found = true;
        }
    }
    return found;
}

/** number of dimensions of an array whose static type isn't known (e.g. variable of type T) */
function dimensionOf(array: any[]): number {
    let element = array.find(e => e !== null && e !== undefined);
    return Array.isArray(element) ? 1 + dimensionOf(element) : 1;
}

/**
 * Visualizers which can show a value of a java program
 * @param type static type of the value
 */
export function visualizersOf(value: any, type?: object): VisualizerType[] {
    if (value === null || value === undefined || isPrimitiveValue(value)) return [];

    if (Array.isArray(value)) {
        let dimension = type instanceof JavaArrayType ? type.dimension : dimensionOf(value);
        if (dimension > 2) return [];
        // the static type also tells the element type of matrices without entries
        let isMatrix = type instanceof JavaArrayType && dimension == 2
            ? WEIGHT_TYPES.includes(type.elementType.identifier) : hasWeights(value);
        return isMatrix ? ["array", "adjacencyMatrix"] : ["array"];
    }

    let elements = elementsOf(value);
    if (!elements) return ["objects"];
    return hasWeights(elements) ? ["array", "adjacencyMatrix", "objects"] : ["array", "objects"];
}

/**
 * Finds out how the visual debugger can show the values of the java debugger view (context menu of variables and watch
 * expressions). The expression of a variable is built from the root of the tree to the clicked node. A node may offer
 * several expressions (e.g. with a cast, if the static type of its parent doesn't have the field): the first one which
 * evaluates to exactly the object the node shows is used.
 */
export class JavaVisualizableValues {

    constructor(private main: IMain, private evaluator: JavaExpressionEvaluator, private getContext: () => JavaEvaluationContext | undefined) {
    }

    /**
     * undefined: there's no visualizer for the value or no expression which leads to it (e.g. elements of a set), or
     * expressions can't be evaluated now (the program is running)
     */
    ofVariable(entry: DebuggerSymbolEntry): VisualizableValue | undefined {
        // most entries: no need to evaluate anything
        if (entry instanceof ArraySectionDebuggerEntry || visualizersOf(entry.value).length == 0) return undefined;
        let context = this.getContext();
        if (!context) return undefined;
        let found = this.#find(entry, context, new JavaSynchronousRunner(this.main.getInterpreter().scheduler));
        if (!found) return undefined;
        let visualizers = visualizersOf(entry.value, found.type);
        return visualizers.length > 0 ? { expression: found.expression, visualizers: visualizers } : undefined;
    }

    #find(entry: DebuggerSymbolEntry, context: JavaEvaluationContext, runner: JavaSynchronousRunner): { expression: string, type?: object } | undefined {
        let parent = entry.parent ? this.#find(entry.parent, context, runner) : undefined;
        if (entry.parent && !parent) return undefined;
        // [100 ... 199]: only groups the elements of its parent
        if (entry instanceof ArraySectionDebuggerEntry) return parent;
        for (let expression of entry.getExpressions(parent?.expression ?? "")) {
            let result = this.evaluator.evaluate(expression, context, runner);
            if (result.ok && result.value === entry.value) return { expression: expression, type: result.type };
        }
        return undefined;
    }

    /**
     * The value is the one of the last update: evaluating the expression again might have side effects
     */
    ofWatchExpression(entry: DebuggerWatchEntry): VisualizableValue | undefined {
        let visualizers = visualizersOf(entry.value?.value, entry.value?.type);
        return visualizers.length > 0 ? { expression: entry.term, visualizers: visualizers } : undefined;
    }
}
