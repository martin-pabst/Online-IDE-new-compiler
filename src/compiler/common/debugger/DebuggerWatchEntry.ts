import type { ReplReturnValue } from "../repl/ReplReturnValue";

export class DebuggerWatchEntry {
    /** value at the last update, undefined if the term couldn't be evaluated */
    value?: ReplReturnValue;

    constructor(public term: string){

    }
}