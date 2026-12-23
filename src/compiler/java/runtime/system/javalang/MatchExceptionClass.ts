import { Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { RuntimeExceptionClass } from "./RuntimeException.ts";
import { ThrowableClass } from "./ThrowableClass.ts";

/**
 * Thrown by a switch which is exhaustive without default label if no label matches (JLS §14.11.3, §15.28.2), e.g.
 * case Line(Point(var x1, var y1), var b) for new Line(null, p).
 */
export class MatchExceptionClass extends RuntimeExceptionClass {

    stacktrace: Stacktrace = [];

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class MatchException extends RuntimeException", comment: JRC.matchExceptionClassComment },
        { type: "method", signature: "public MatchException(String message, Throwable cause)", native: ThrowableClass.prototype._constructor_m_c },
        { type: "method", signature: "public String toString()", native: ThrowableClass.prototype._toString }
    ]

    static type: NonPrimitiveType;

    constructor(public message?: string, public cause?: ThrowableClass) {
        super();
    }

}
