import { captionOfValue, DataExtractor, identityOfValue } from "../DataExtractor";
import type { FetchRequest, FetchResult, FetchRoot, VObject, VValue } from "../DataFetcher";
import { ARRAY_KEY, PROGRAM_VALUE_EXPRESSION } from "../VisualDebuggerApi";
import { ArrayWithIndicesConfiguration, isLocked } from "../VisualDebuggerConfiguration";
import { ArrayMarks, colorAt, colorOfCell } from "../VisualDebuggerMarks";
import { VDM } from "../VisualDebuggerMessages";

/** colors (0xrrggbb) with which the program has marked an element */
export type ElementMarks = { border?: number, fill?: number };

export type ArrayCell = {
    /** array identity + position */
    id: string;
    caption: string;
    /** primitive value or object identity (see identityOfValue), used to detect copies for animations */
    identity: string;
    marks?: ElementMarks;
};

export type ArrayRow = {
    id: string;
    cells: ArrayCell[];
    /** the row is null (two-dimensional java arrays) */
    isNull: boolean;
    /** two-dimensional arrays: marks of the row (cells without a mark of their own have them, too) */
    marks?: ElementMarks;
};

export type ArrayIndexData = {
    key: string;
    expression: string;
    /** 1: index of a one-dimensional array or first index (row), 2: second index (column) */
    dimension: 1 | 2;
    /** int value, undefined if the value is no int (or the expression couldn't be evaluated) */
    value?: number;
    /** shown if value is undefined, e.g. "null" */
    valueText: string;
    error?: string;
    stale: boolean;
};

export type TemporaryValueData = {
    key: string;
    expression: string;
    cell?: ArrayCell;
    error?: string;
    stale: boolean;
};

export type ArrayVisualizationData = {
    expression: string;
    /** the array expression couldn't be evaluated or its value is no array */
    error?: string;
    stale: boolean;
    arrayId?: string;
    dimensions: 1 | 2;
    rows: ArrayRow[];
    /** number of columns (length of the longest row) */
    columnCount: number;
    indices: ArrayIndexData[];
    temporaryValues: TemporaryValueData[];
    /** datasource key -> error message */
    errors: Record<string, string>;
};

const ARRAY_KINDS = ["array", "list"];

function elementMarks(border: number | undefined, fill: number | undefined): ElementMarks | undefined {
    return border === undefined && fill === undefined ? undefined : { border: border, fill: fill };
}

/**
 * Data extractor of the visualizer "Array with indices"
 */
export class ArrayExtractor implements DataExtractor<ArrayWithIndicesConfiguration, ArrayVisualizationData> {

    request(configuration: ArrayWithIndicesConfiguration): FetchRequest {
        let roots: FetchRoot[] = [{ key: ARRAY_KEY, expression: configuration.expression, lock: isLocked(configuration) }];
        if (configuration.expression == PROGRAM_VALUE_EXPRESSION) roots[0].programValue = true;
        configuration.indices.forEach((index, i) => roots.push({ key: "index" + i, expression: index.expression }));
        configuration.temporaryValues.forEach((tv, i) => roots.push({ key: "temp" + i, expression: tv.expression }));        // array (0) -> rows (1) -> elements of rows that are objects (2): their fields give the captions
        return { roots: roots, maxDepth: 2, maxObjects: 2000 };
    }

    extract(configuration: ArrayWithIndicesConfiguration, fetched: FetchResult): ArrayVisualizationData {
        let data: ArrayVisualizationData = {
            expression: configuration.expression, stale: false, dimensions: 1, rows: [], columnCount: 0,
            indices: [], temporaryValues: [], errors: {}
        };

        let arrayRoot = fetched.roots["array"];
        let array: VObject | undefined;
        if (arrayRoot?.value?.kind == "ref") {
            array = fetched.objects[arrayRoot.value.id];
        }
        data.stale = arrayRoot?.stale ?? false;

        if (!arrayRoot?.value) {
            data.error = arrayRoot?.error ?? VDM.notEvaluated();
        } else if (!array || ARRAY_KINDS.indexOf(array.kind) < 0) {
            data.error = arrayRoot.value.kind == "null" ? VDM.isNull(configuration.expression) : VDM.noArray(configuration.expression);
        } else {
            this.extractArray(array, configuration, fetched, data);
        }

        configuration.indices.forEach((index, i) => {
            let root = fetched.roots["index" + i];
            let indexData: ArrayIndexData = {
                key: "index" + i, expression: index.expression, dimension: index.dimension == 2 ? 2 : 1,
                valueText: "", stale: root?.stale ?? false, error: root?.error
            };
            let value = root?.value;
            if (value?.kind == "primitive" && value.type == "int" && typeof value.value == "number") {
                indexData.value = value.value;
                indexData.valueText = value.text;
            } else if (value) {
                indexData.valueText = captionOfValue(value, undefined, fetched);
                if (!indexData.error) indexData.error = VDM.noInt(index.expression);
            } else {
                indexData.valueText = "?";
            }
            data.indices.push(indexData);
        });

        configuration.temporaryValues.forEach((tv, i) => {
            let root = fetched.roots["temp" + i];
            let tvData: TemporaryValueData = { key: "temp" + i, expression: tv.expression, stale: root?.stale ?? false, error: root?.error };
            if (root?.value) {
                tvData.cell = {
                    id: "temp" + i,
                    caption: captionOfValue(root.value, tv.caption, fetched),
                    identity: identityOfValue(root.value)
                };
            }
            data.temporaryValues.push(tvData);
        });

        let arrayError = data.error ?? arrayRoot?.error;
        if (arrayError) data.errors["array"] = arrayError;
        data.indices.forEach(index => { if (index.error) data.errors[index.key] = index.error; });
        data.temporaryValues.forEach(tv => { if (tv.error) data.errors[tv.key] = tv.error; });
        return data;
    }

    private extractArray(array: VObject, configuration: ArrayWithIndicesConfiguration, fetched: FetchResult, data: ArrayVisualizationData) {
        data.arrayId = array.id;
        let elements = array.elements ?? [];

        // two-dimensional: all elements that are not null are arrays/lists (and there's at least one)
        let isRow = (value: VValue) => value.kind == "ref" && ARRAY_KINDS.indexOf(fetched.objects[value.id]?.kind) >= 0;
        let twoDimensional = elements.some(isRow) && elements.every(e => e.kind == "null" || isRow(e));

        let marks = fetched.arrayMarks;
        // element of a one-dimensional array or row
        let marksOfElement = (index: number) => elementMarks(colorAt(marks?.borders.ranges, index), colorAt(marks?.fills.ranges, index));
        let marksOfCell = (r: number, c: number) => elementMarks(colorOfCell(marks?.borders, r, c), colorOfCell(marks?.fills, r, c));
        let cell = (value: VValue, id: string, marks: ElementMarks | undefined): ArrayCell => ({
            id: id,
            caption: captionOfValue(value, configuration.caption, fetched),
            identity: identityOfValue(value),
            marks: marks
        });

        if (twoDimensional) {
            data.dimensions = 2;
            elements.forEach((element, r) => {
                let rowId = `${array.id}[${r}]`;
                let rowMarks = marksOfElement(r);
                if (element.kind != "ref") {
                    data.rows.push({ id: rowId, cells: [], isNull: true, marks: rowMarks });
                    return;
                }
                let rowObject = fetched.objects[element.id];
                let cells = (rowObject?.elements ?? []).map((value, c) => cell(value, `${array.id}[${r}][${c}]`, marksOfCell(r, c)));
                data.rows.push({ id: rowId, cells: cells, isNull: false, marks: rowMarks });
                data.columnCount = Math.max(data.columnCount, cells.length);
            });
        } else {
            data.dimensions = 1;
            let cells = elements.map((value, c) => cell(value, `${array.id}[${c}]`, marksOfElement(c)));
            data.rows.push({ id: array.id, cells: cells, isNull: false });
            data.columnCount = cells.length;
        }
    }

}
