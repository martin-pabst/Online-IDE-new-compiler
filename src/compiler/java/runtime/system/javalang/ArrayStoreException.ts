import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ExceptionClass } from "./ExceptionClass.ts";
import { RuntimeExceptionClass } from "./RuntimeException.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * Thrown when an object of a wrong type is stored into a String array seen as array of a supertype
 * (Object[] objects = new String[2]; objects[0] = 1;), see JavaThread.StringArrayView
 */
export class ArrayStoreExceptionClass extends RuntimeExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class ArrayStoreException extends RuntimeException"},
        {type: "method", signature: "public ArrayStoreException()", native: ExceptionClass.prototype._constructor},
        {type: "method", signature: "public ArrayStoreException(String message)", native: ThrowableClass.prototype._constructor_m},
    ]

    static type: NonPrimitiveType;

    constructor(public message?: string, public cause?: ThrowableClass){
        super();
    }

}
