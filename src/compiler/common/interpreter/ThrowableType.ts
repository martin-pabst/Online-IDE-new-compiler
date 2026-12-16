import { CompilerFile } from "../module/CompilerFile.ts";
import { IRange } from "../range/Range.ts";
import type { Step } from "./Step.ts";
import { Thread } from "./Thread.ts";

export type StacktraceElement = {
    range: IRange | undefined,
    methodIdentifierWithClass: string,
    file: CompilerFile,
    /** Long stack traces are shortened: number of calls which are missing between the previous element and this one */
    omittedCallsBefore?: number
}

export type Stacktrace = StacktraceElement[];

/**
 * Positions are set when the exception is thrown for the first time (see Thread)
 */
export interface IThrowable {
    message?: string;
    cause?: IThrowable;
    file?: CompilerFile;
    range?: IRange;
    /** step which has thrown the exception */
    step?: Step;
    /** innermost method first */
    stacktrace: Stacktrace;
    thread: Thread;
}

export interface Exception {
    getIdentifier(): string;
    /** Would "catch(type e)" catch this exception? (type: identifier with path, e.g. "Outer.MyException") */
    isInstanceOf(type: string): boolean;
    getMessage(): string;
    getThread(): Thread | undefined;
    getFile(): CompilerFile | undefined;
}

/**
 * Everything a program can throw
 */
export type Throwable = Exception & IThrowable;
