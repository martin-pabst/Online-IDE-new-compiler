import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ExceptionClass } from "./ExceptionClass.ts";
import { RuntimeExceptionClass } from "./RuntimeException.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * Thrown when an array with negative size is created
 */
export class NegativeArraySizeExceptionClass extends RuntimeExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class NegativeArraySizeException extends RuntimeException" },
        { type: "method", signature: "public NegativeArraySizeException()", native: ExceptionClass.prototype._constructor },
        { type: "method", signature: "public NegativeArraySizeException(String message)", native: ThrowableClass.prototype._constructor_m },
    ]

    static type: NonPrimitiveType;

    constructor(public message?: string, public cause?: ThrowableClass) {
        super();
    }

}
