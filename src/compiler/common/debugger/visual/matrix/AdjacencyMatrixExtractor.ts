import { captionOfValue, DataExtractor } from "../DataExtractor";
import type { FetchedRoot, FetchRequest, FetchResult, FetchRoot, VObject, VValue } from "../DataFetcher";
import { ARRAY_KEY, NODE_NAMES_KEY, PROGRAM_VALUE_EXPRESSION } from "../VisualDebuggerApi";
import { AdjacencyMatrixConfiguration, isLocked } from "../VisualDebuggerConfiguration";
import { ArrayMarks, cellKeyOf, colorAt } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";

/** larger matrices: only the first MAX_NODES rows and columns are shown */
export const MAX_NODES = 100;

export type MatrixNode = {
    index: number;
    /** element of the node names datasource; undefined: there is none, the index is shown */
    name?: string;
    /** marks of the program (setArrayElementsBorder, fillArrayElements: element i is node i) */
    border?: number;
    fill?: number;
};

/** an edge: an entry of the matrix which is an edge weight */
export type MatrixEntry = {
    from: number;
    to: number;
    /** true: 1 */
    weight: number;
    /** the weight as the language writes it */
    text: string;
    /** marks of the program (setArrayElementsBorder2D, fillArrayElements2D: cell (i, j) is edge i -> j) */
    border?: number;
    fill?: number;
};

export type AdjacencyMatrixData = {
    expression: string;
    /** the matrix expression couldn't be evaluated or its value is no matrix */
    error?: string;
    /** hint that doesn't prevent the rendering (matrix not square, too many nodes, no nodes) */
    warning?: string;
    stale: boolean;
    /** identity of the matrix */
    matrixId?: string;
    nodes: MatrixNode[];
    entries: MatrixEntry[];
    /** an edge has a weight other than 1 */
    weighted: boolean;
    /** there are i, j with matrix[i][j] != matrix[j][i] (entries which are no edge count as 0) */
    directed: boolean;
    /** datasource key -> error message */
    errors: Record<string, string>;
};

const ARRAY_KINDS = ["array", "list"];

/**
 * "Infinite" integers: Integer.MAX_VALUE, Long.MAX_VALUE (java's longs are javascript numbers: Long.MAX_VALUE is
 * Number.MAX_SAFE_INTEGER), 2^63 - 1 (as javascript number; java programmers write it in python, too). sys.maxsize is
 * 2^31 - 1 in pyodide
 */
const MAX_VALUES = [2147483647, Number.MAX_SAFE_INTEGER, 2 ** 63];

/** number of a primitive value: python sends values which javascript can't represent exactly as text ("inf", big ints) */
function numberOf(value: string | number | boolean): number {
    if (typeof value == "number") return value;
    if (typeof value == "boolean") return value ? 1 : 0;
    switch (value.trim().toLowerCase()) {
        case "inf": case "+inf": case "infinity": case "+infinity": return Infinity;
        case "-inf": case "-infinity": return -Infinity;
        case "nan": return NaN;
    }
    return Number(value);
}

/**
 * Values of entries that mean "no edge": 0, infinity, NaN, Integer.MAX_VALUE (= sys.maxsize in pyodide) and Long.MAX_VALUE.
 * Distance matrices (Dijkstra, Floyd-Warshall) often mark missing edges with infinity or MAX_VALUE.
 */
export function isNoEdge(weight: number): boolean {
    return weight == 0 || !Number.isFinite(weight) || MAX_VALUES.includes(weight);
}

/**
 * Weight of an entry of the matrix
 * @returns undefined: no edge (also null, false); "invalid": the value is neither a number nor a boolean value
 */
export function weightOf(value: VValue | undefined): { weight: number, text: string } | undefined | "invalid" {
    if (!value || value.kind == "null") return undefined;
    if (value.kind != "primitive") return "invalid";
    switch (value.type) {
        case "boolean": return value.value === true ? { weight: 1, text: value.text } : undefined;
        case "int": case "float": {
            let weight = numberOf(value.value);
            return isNoEdge(weight) ? undefined : { weight: weight, text: value.text };
        }
        default: return "invalid";
    }
}

/**
 * Data extractor of the visualizer "Adjacency matrix" (see adjacency_matrix_visualizer.md): node i -> node j iff
 * matrix[i][j] is an edge weight (see weightOf).
 */
export class AdjacencyMatrixExtractor implements DataExtractor<AdjacencyMatrixConfiguration, AdjacencyMatrixData> {

    request(configuration: AdjacencyMatrixConfiguration): FetchRequest {
        let roots: FetchRoot[] = [{ key: ARRAY_KEY, expression: configuration.expression, lock: isLocked(configuration) }];
        if (configuration.expression == PROGRAM_VALUE_EXPRESSION) roots[0].programValue = true;
        let names = configuration.nodeNames;
        // an empty line for the node names (just added in the GUI) isn't an error
        if (names && names.expression.trim() != "") {
            let root: FetchRoot = { key: NODE_NAMES_KEY, expression: names.expression, lock: isLocked(names) };
            if (names.expression == PROGRAM_VALUE_EXPRESSION) root.programValue = true;
            roots.push(root);
        }
        // matrix resp. names (0) -> rows resp. names which are objects (1): their toString gives the names
        return { roots: roots, maxDepth: 1, maxObjects: 2000 };
    }

    extract(configuration: AdjacencyMatrixConfiguration, fetched: FetchResult): AdjacencyMatrixData {
        let expression = configuration.expression;
        let data: AdjacencyMatrixData = {
            expression: expression, stale: false, nodes: [], entries: [], weighted: false, directed: false, errors: {}
        };

        let root = fetched.roots[ARRAY_KEY];
        data.stale = root?.stale ?? false;
        let matrix = this.objectOf(root, fetched);
        if (!root?.value) {
            data.error = root?.error ?? VDM.notEvaluated();
        } else if (!matrix || !ARRAY_KINDS.includes(matrix.kind)) {
            data.error = root.value.kind == "null" ? VDM.isNull(expression) : VDM.noMatrix(expression);
        } else {
            this.extractMatrix(matrix, expression, fetched, data);
        }
        let matrixError = data.error ?? root?.error;
        if (matrixError) data.errors[ARRAY_KEY] = matrixError;

        if (data.nodes.length > 0) this.extractNames(configuration, fetched, data);
        return data;
    }

    private objectOf(root: FetchedRoot | undefined, fetched: FetchResult): VObject | undefined {
        return root?.value?.kind == "ref" ? fetched.objects[root.value.id] : undefined;
    }

    private extractMatrix(matrix: VObject, expression: string, fetched: FetchResult, data: AdjacencyMatrixData) {
        data.matrixId = matrix.id;
        let rows = matrix.elements ?? [];
        let n = Math.min(rows.length, MAX_NODES);
        let warnings: string[] = [];
        if (rows.length == 0) warnings.push(VDM.noNodes(expression));
        if (rows.length > MAX_NODES) warnings.push(VDM.tooManyNodes(expression, rows.length, MAX_NODES));

        // weights[i][j]: undefined = no edge
        let weights: ({ weight: number, text: string } | undefined)[][] = [];
        let square = true;
        for (let i = 0; i < n; i++) {
            let row = rows[i];
            let values: VValue[] = [];
            if (row.kind == "ref" && ARRAY_KINDS.includes(fetched.objects[row.id]?.kind)) {
                values = fetched.objects[row.id].elements ?? [];
                if (values.length != rows.length) square = false;
            } else if (row.kind != "null") {
                // e.g. a one-dimensional array
                data.error = VDM.noMatrix(expression);
                return;
            }
            // a row which is null: no edges
            weights.push([]);
            for (let j = 0; j < n; j++) {
                let weight = weightOf(values[j]);
                if (weight == "invalid") {
                    data.error = VDM.noWeight(expression, i, j, captionOfValue(values[j], undefined, fetched));
                    return;
                }
                weights[i].push(weight);
            }
        }
        if (!square) warnings.push(VDM.notSquare(expression, rows.length));
        if (warnings.length > 0) data.warning = warnings.join(" ");

        let marks: ArrayMarks | undefined = fetched.arrayMarks;
        for (let i = 0; i < n; i++) {
            data.nodes.push({ index: i, border: colorAt(marks?.borders.ranges, i), fill: colorAt(marks?.fills.ranges, i) });
            for (let j = 0; j < n; j++) {
                let w = weights[i][j];
                if (!w) continue;
                let key = cellKeyOf(i, j);
                data.entries.push({
                    from: i, to: j, weight: w.weight, text: w.text,
                    border: marks?.cellMarks?.borders[key], fill: marks?.cellMarks?.fills[key]
                });
                if (w.weight != 1) data.weighted = true;
                if (weights[j][i]?.weight !== w.weight) data.directed = true;
            }
        }
    }

    private extractNames(configuration: AdjacencyMatrixConfiguration, fetched: FetchResult, data: AdjacencyMatrixData) {
        let names = configuration.nodeNames;
        if (!names || names.expression.trim() == "") return;
        let root = fetched.roots[NODE_NAMES_KEY];
        let list = this.objectOf(root, fetched);
        let error = root?.error;
        if (!root?.value) {
            error ??= VDM.notEvaluated();
        } else if (!list || !ARRAY_KINDS.includes(list.kind)) {
            error = root.value.kind == "null" ? VDM.isNull(names.expression) : VDM.noArray(names.expression);
        } else {
            let elements = list.elements ?? [];
            data.nodes.forEach(node => {
                if (node.index < elements.length) node.name = captionOfValue(elements[node.index], undefined, fetched);
            });
        }
        if (error) data.errors[NODE_NAMES_KEY] = error;
    }

}
