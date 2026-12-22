import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * java.lang.Error: serious problems a program shouldn't try to catch. As in java, a catch block for Exception doesn't
 * catch it. (Classes of the workspace named Error shadow it.)
 */
export class ErrorClass extends ThrowableClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Error extends Throwable" },
        { type: "method", signature: "public Error()", native: ThrowableClass.prototype._constructor },
        { type: "method", signature: "public Error(String message)", native: ThrowableClass.prototype._constructor_m },
        { type: "method", signature: "public Error(Throwable cause)", native: ThrowableClass.prototype._constructor_c },
        { type: "method", signature: "public Error(String message, Throwable cause)", native: ThrowableClass.prototype._constructor_m_c },
    ]

    static type: NonPrimitiveType;

}
