import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * Thrown when too many method calls are nested inside each other (see Thread.pushProgram).
 *
 * In java, the base class is VirtualMachineError, which extends Error. The library doesn't have these classes: programs
 * can't declare classes with names of library classes, and "Error" is a name students may use. As in java, a catch
 * block for Exception doesn't catch a StackOverflowError.
 */
export class StackOverflowErrorClass extends ThrowableClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class StackOverflowError extends Throwable" },
        { type: "method", signature: "public StackOverflowError()", native: ThrowableClass.prototype._constructor },
        { type: "method", signature: "public StackOverflowError(String message)", native: ThrowableClass.prototype._constructor_m },
    ]

    static type: NonPrimitiveType;

}
