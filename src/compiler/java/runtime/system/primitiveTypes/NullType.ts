import { EmptyRange } from "../../../../common/range/Range";
import { JCM } from "../../../language/JavaCompilerMessages";
import { JavaBaseModule } from "../../../module/JavaBaseModule";
import { JavaType } from "../../../types/JavaType";

export class NullType extends JavaType {

    readonly kind = "null";

    constructor(module: JavaBaseModule){
        super("null", EmptyRange.instance, module);
    }

    getCompletionItemDetail(): string {
        return JCM.nullType();
    }


    isUsableAsIndex(): boolean {
        return false;
    }

    getDefaultValue() {
        return 0;
    }

    toString(): string {
        return "null";
    }

    getDeclaration(): string {
        return "null";
    }


}