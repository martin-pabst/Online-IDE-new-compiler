import type { ReplValueChild, ReplValuePresenter } from "../../common/repl/ReplValuePresenter";
import type { DebugInfoSource } from "../debugger/DebugInfoSource";
import type { DebugVariable } from "../runtime/PythonProtocol";

/**
 * Value of a console entry. The value itself lives in the python engine: its description (short repr, type) is
 * known, its children (elements, attributes) are requested from source when the user expands the entry.
 */
export class PythonConsoleValue {

    /**
     * @param isValid false as soon as variable.ref doesn't belong to the value any more (the paused program has
     * continued, the console's namespace has been replaced, ...)
     */
    constructor(readonly variable: DebugVariable, readonly source: DebugInfoSource, readonly isValid: () => boolean) {
    }

}

/**
 * Shows the values of python console statements (see PythonRepl): as python's repr, lists, dicts, sets, tuples
 * and objects of the program's classes can be expanded (as in the debugger view, see ide_inspect.py).
 */
export class PythonReplValuePresenter implements ReplValuePresenter {

    render(value: any, text?: string): string {
        if (text) return text;
        if (value instanceof PythonConsoleValue) return value.variable.value;
        return String(value);
    }

    hasChildren(value: any): boolean {
        return value instanceof PythonConsoleValue && value.variable.ref > 0 && value.isValid();
    }

    async getChildren(value: any): Promise<ReplValueChild[]> {
        if (!(value instanceof PythonConsoleValue) || !value.isValid()) return [];
        const response = await value.source.requestDebugInfo({ kind: "children", ref: value.variable.ref });
        if (!value.isValid()) return [];
        return (response?.variables ?? []).map(child => child.more
            ? { identifier: "", value: undefined, more: child.more }
            : { identifier: child.name, value: new PythonConsoleValue(child, value.source, value.isValid) });
    }

}
