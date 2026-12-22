import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ThrowableClass } from "./ThrowableClass.ts";
import { ErrorClass } from "./ErrorClass.ts";

/**
 * Thrown when too many method calls are nested inside each other (see Thread.pushProgram).
 *
 * In java, the base class is VirtualMachineError (which extends Error); the library has no VirtualMachineError. As in
 * java, a catch block for Exception doesn't catch a StackOverflowError.
 */
export class StackOverflowErrorClass extends ErrorClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class StackOverflowError extends Error" },
        { type: "method", signature: "public StackOverflowError()", native: ThrowableClass.prototype._constructor },
        { type: "method", signature: "public StackOverflowError(String message)", native: ThrowableClass.prototype._constructor_m },
    ]

    static type: NonPrimitiveType;

}
