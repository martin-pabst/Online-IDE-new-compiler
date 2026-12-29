import type { ReplValueChild, ReplValuePresenter } from "../../common/repl/ReplValuePresenter";
import { EosObject } from "../runtime/EosObject";
import { realToString } from "../runtime/EosMath";

/**
 * Shows values of EOS programs in the console.
 */
export class EosReplValuePresenter implements ReplValuePresenter {

    render(value: any, text?: string): string {
        if (text !== undefined) return text;
        switch (typeof value) {
            case "string": return `"${value}"`;
            case "number": return realToString(value);
            case "boolean": return value ? "wahr" : "falsch";
            default: return String(value);
        }
    }

    hasChildren(value: any): boolean {
        return value instanceof EosObject;
    }

    /** Attributes of an object */
    getChildren(value: any): ReplValueChild[] {
        if (!(value instanceof EosObject)) return [];
        return value.getType().getAllAttributes().map(a => ({ identifier: a.identifier, value: (<any>value)[a.propertyName] }));
    }
}
