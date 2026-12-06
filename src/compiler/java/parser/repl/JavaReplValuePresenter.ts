import { ValueTool } from "../../../common/debugger/ValueTool.ts";
import { ReplValueChild, ReplValuePresenter } from "../../../common/repl/ReplValuePresenter.ts";
import { NonPrimitiveType } from "../../types/NonPrimitiveType.ts";

/**
 * Shows values of the java runtime in the console.
 */
export class JavaReplValuePresenter implements ReplValuePresenter {

    render(value: any, text?: string): string {
        let v: string = text || ValueTool.renderValue(value, 30);

        if (value != null && typeof value == 'object' && !v.endsWith('-object')) {
            let type = <NonPrimitiveType>value.constructor.type;
            if (type && type.identifier.toLowerCase() != 'string') v = type.identifier + " " + v;
        }

        return v;
    }

    hasChildren(value: any): boolean {
        return ValueTool.hasChildren(value);
    }

    getChildren(value: any): ReplValueChild[] {
        return ValueTool.getChildren(value);
    }

}
