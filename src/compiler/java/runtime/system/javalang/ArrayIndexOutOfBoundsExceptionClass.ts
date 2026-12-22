import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ExceptionClass } from "./ExceptionClass.ts";
import { IndexOutOfBoundsExceptionClass } from "./IndexOutOfBoundsExceptionClass.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * Thrown when an array is accessed with an index outside of its bounds
 */
export class ArrayIndexOutOfBoundsExceptionClass extends IndexOutOfBoundsExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class ArrayIndexOutOfBoundsException extends IndexOutOfBoundsException" },
        { type: "method", signature: "public ArrayIndexOutOfBoundsException()", native: ExceptionClass.prototype._constructor },
        { type: "method", signature: "public ArrayIndexOutOfBoundsException(String message)", native: ThrowableClass.prototype._constructor_m },
    ]

    static type: NonPrimitiveType;

    constructor(public message?: string, public cause?: ThrowableClass) {
        super();
    }

}
