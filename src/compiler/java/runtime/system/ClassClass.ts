import { JRC } from "../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../types/NonPrimitiveType.ts";
import { ObjectClass } from "./javalang/ObjectClassStringClass.ts";

export class ClassClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Class<T>", comment: JRC.classClassComment },

        // from IterableInterface
        { type: "method", signature: "string getName()", native: ClassClass.prototype._getName, comment: JRC.classGetNameComment },
        { type: "method", signature: "string getSimpleName()", native: ClassClass.prototype._getSimpleName, comment: JRC.classGetSimpleNameComment },
    ];

    static type: NonPrimitiveType;


    constructor(public type: NonPrimitiveType){
        super();
    }

    /**
     * Qualified name as in Java, e.g. java.util.ArrayList; nested classes: p.Outer$Inner
     */
    _getName(): string {
        return this.type.getBinaryName();
    }

    _getSimpleName(): string {
        return this.type.identifier;
    }


}