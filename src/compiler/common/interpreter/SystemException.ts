import { CompilerFile } from "../module/CompilerFile";
import { IRange } from "../range/Range";
import type { Step } from "./Step";
import { Thread } from "./Thread";
import { Exception, IThrowable, Stacktrace } from "./ThrowableType";

/**
 * Wraps a javascript error, i.e. an error in the IDE and not in the program
 */
export class SystemException implements Exception, IThrowable {

    cause?: IThrowable | undefined;
    stacktrace: Stacktrace = [];
    file?: CompilerFile;
    range?: IRange;
    step?: Step;
    thread!: Thread;


    constructor(public identifier: string, public message: string){

    }

    getIdentifier(): string {
        return this.identifier;
    }
    isInstanceOf(type: string): boolean {
        return false; // You can't catch this one...
    }
    getMessage(): string {
        return this.message;
    }
    getFile(): CompilerFile | undefined {
        return this.file;
    }
    getThread(): Thread | undefined {
        return this.thread;
    }
}
