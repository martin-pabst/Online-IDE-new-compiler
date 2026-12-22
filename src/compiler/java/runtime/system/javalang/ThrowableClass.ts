import type { Step } from "../../../../common/interpreter/Step.ts";
import { Exception, IThrowable, Stacktrace } from "../../../../common/interpreter/ThrowableType.ts";
import { IRange } from "../../../../common/range/Range.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass, StringClass } from "./ObjectClassStringClass.ts";
import { JRC } from "../../../language/JavaRuntimeLibraryComments.ts";

export class ThrowableClass extends ObjectClass implements IThrowable, Exception {

    stacktrace: Stacktrace = [];
    range?: IRange;
    file?: any;
    step?: Step;
    thread: any;


    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Throwable extends Object" },
        { type: "method", signature: "public Throwable()", native: ThrowableClass.prototype._constructor },
        { type: "method", signature: "public Throwable(String message)", native: ThrowableClass.prototype._constructor_m },
        { type: "method", signature: "public Throwable(Throwable cause)", native: ThrowableClass.prototype._constructor_c },
        { type: "method", signature: "public Throwable(String message, Throwable cause)", native: ThrowableClass.prototype._constructor_m_c },
        { type: "method", signature: "public String toString()", native: ThrowableClass.prototype._toString },
        { type: "method", signature: "public String getMessage()", native: ThrowableClass.prototype._getMessage },
        { type: "method", signature: "public String getLocalizedMessage()", native: ThrowableClass.prototype._getMessage },
        { type: "method", signature: "public Throwable getCause()", native: ThrowableClass.prototype._getCause, comment: JRC.throwableGetCauseComment },
        { type: "method", signature: "public Throwable initCause(Throwable cause)", native: ThrowableClass.prototype._initCause, comment: JRC.throwableInitCauseComment },
    ]


    static type: NonPrimitiveType;

    /**
     * @param message undefined or null if the exception has no message (getMessage() returns null then, as in java)
     */
    constructor(public message?: string, public cause?: ThrowableClass) {
        super();
    }

    getThread() {
        return this.thread;
    }
    getFile() {
        return this.file;
    }

    getIdentifier(): string {
        return this.getClassName();
    }
    isInstanceOf(type: string): boolean {
        return this.getType().fastExtendsImplements(type);
    }

    /** message for the IDE's output (never null) */
    getMessage(): string {
        return this.message ?? "";
    }

    _constructor_m(message: StringClass): ThrowableClass {
        this.message = message?.value;
        return this;
    }

    /** as in java, the message is cause.toString() */
    _constructor_c(cause: ThrowableClass): ThrowableClass {
        this.cause = cause;
        if (cause != null) this.message = cause._toString().value;
        return this;
    }

    _constructor_m_c(message: StringClass, cause: ThrowableClass): ThrowableClass {
        this.message = message?.value;
        this.cause = cause;
        return this;
    }


    /**
     * As in Java: the class name if there is no message (null), otherwise class name + ": " + message
     */
    _toString() {
        return new StringClass(this.message != null ? this.getClassName() + ": " + this.message : this.getClassName());
    }

    _getCause(): ThrowableClass | null {
        return this.cause ?? null;
    }

    _initCause(cause: ThrowableClass): ThrowableClass {
        this.cause = cause;
        return this;
    }

    _getMessage(): StringClass | null {
        return this.message != null ? new StringClass(this.message) : null;
    }



}