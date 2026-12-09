import { EmptyRange } from "../../../../common/range/Range";
import { JCM } from "../../../language/JavaCompilerMessages";
import { JavaBaseModule } from "../../../module/JavaBaseModule";
import { JavaType } from "../../../types/JavaType";
import { TypeFactory } from "../../../types/generics/TypeFactory";

export class NullType extends JavaType {

    readonly kind = "null";

    constructor(module: JavaBaseModule){
        super("null", EmptyRange.instance, module);
        TypeFactory.nullType ??= this;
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