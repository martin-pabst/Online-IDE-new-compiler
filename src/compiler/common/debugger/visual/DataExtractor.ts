import type { FetchRequest, FetchResult, VObject, VValue } from "./DataFetcher";
import type { VisualDebuggerConfiguration } from "./VisualDebuggerConfiguration";

/**
 * A DataExtractor turns the datasources of a configuration into the data structure its DataVisualizer renders:
 * - request() tells which expressions the DataFetcher has to evaluate (and how deep),
 * - extract() builds the data from the fetched values. It gives every item a unique id which stays the same as long
 *   as the item is the same (objects: their identity, pointer nodes: their datasource, array cells: array identity
 *   + indices), so that the visualizer can keep items in place or animate them.
 */
export interface DataExtractor<C extends VisualDebuggerConfiguration, D> {
    request(configuration: C): FetchRequest;
    extract(configuration: C, fetched: FetchResult): D;
}

/** text of the caption field's value */
function fieldValueText(value: VValue, fetched: FetchResult): string {
    switch (value.kind) {
        case "null": return "null";
        case "primitive": return value.text;
        case "ref": {
            let object = fetched.objects[value.id];
            return object?.str ?? "---";
        }
    }
}

/**
 * Caption rule (see visual_debugger.md):
 * 1. value of the caption field, if a caption field identifier applies and the object has this field,
 * 2. overridden toString()/__str__/__repr__ (library objects: their toString/repr),
 * 3. "---"
 */
export function captionOfObject(object: VObject | undefined, captionField: string | undefined, fetched: FetchResult): string {
    if (!object) return "---";
    if (captionField) {
        let field = object.fields?.find(f => f.name == captionField);
        if (field) return fieldValueText(field.value, fetched);
    }
    return object.str ?? "---";
}

/** caption of any value (primitive values: their text) */
export function captionOfValue(value: VValue | undefined, captionField: string | undefined, fetched: FetchResult): string {
    if (!value) return "";
    switch (value.kind) {
        case "null": return "null";
        case "primitive": return value.text;
        case "ref": return captionOfObject(fetched.objects[value.id], captionField, fetched);
    }
}

/**
 * Identity of a value: objects are compared by identity, primitive values by value (used to detect copies)
 */
export function identityOfValue(value: VValue | undefined): string {
    if (!value) return "undefined";
    switch (value.kind) {
        case "null": return "null";
        case "primitive": return `p:${value.type == "int" || value.type == "float" ? "number" : value.type}:${value.text}`;
        case "ref": return `o:${value.id}`;
    }
}
