import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ExceptionClass } from "./ExceptionClass.ts";
import { IndexOutOfBoundsExceptionClass } from "./IndexOutOfBoundsExceptionClass.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

export class StringIndexOutOfBoundsExceptionClass extends IndexOutOfBoundsExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class StringIndexOutOfBoundsException extends IndexOutOfBoundsException"},
        {type: "method", signature: "public StringIndexOutOfBoundsException()", native: ExceptionClass.prototype._constructor},
        {type: "method", signature: "public StringIndexOutOfBoundsException(String message)", native: ThrowableClass.prototype._constructor_m},
    ]

    static type: NonPrimitiveType;

    constructor(public message?: string, public cause?: ThrowableClass){
        super();
    }

}
