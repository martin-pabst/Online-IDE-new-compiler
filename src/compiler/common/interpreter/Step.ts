import { Module } from "../module/Module";
import { IRange, EmptyRange } from "../range/Range";
import type { Program } from "./Program";
import type { StepPart } from "./StepCode";
import { StepFunction, Klass, StepParams } from "./StepFunction";
import { Thread } from "./Thread";




export class Step {
    // compiled function returns new programposition
    run?: StepFunction;

    #originalRun?: StepFunction; // if breakpoint present then this points to run function

    range!: { startLineNumber?: number; startColumn?: number; endLineNumber?: number; endColumn?: number; };
    codeAsString: string = "";

    /**
     * Innermost try block, catch block, synchronized block, ... around this step (undefined: none). Control can't go from
     * one block directly to another one: a try statement or a synchronized block has to be entered or left in between.
     */
    enclosingBlock?: object;

    innerClass?: Klass; // if inner class is instantiated in this step
    lambdaObject?: any;

    /** The code in the form the StepFuser needs; undefined: the step can't be fused with others. */
    parts?: StepPart[];

    /** javascript variables which parts use */
    registers: string[] = [];

    /**
     * The last thing the step does is calling a java method or something else which may change the current frame or stop
     * the thread. Other steps never do this.
     */
    endsWithCall: boolean = false;

    /**
     * @param program undefined if it needn't know about breakpoints in its steps
     */
    constructor(public index: number, public module: Module, readonly program?: Program) {
        this.range = { startLineNumber: undefined, startColumn: undefined, endLineNumber: undefined, endColumn: undefined };
    }

    carriesFakeLineNumbers(): boolean {
        return false; // AssemblySteps carry fake line numbers;
    }

    getValidRangeOrUndefined(): IRange | undefined {
        const r = this.range;
        if (!r) return undefined;
        if (typeof r.startLineNumber != "undefined" && r.startLineNumber >= 0) {
            return <any>r;
        }
        return undefined;
    }

    setBreakpoint(lineNumber: number, clearBreakpointAfterReached: boolean = false) {
        const breakpointRunFunction = (thread: Thread, stack: any[], stackBase: number): number => {
            if (thread.haltAtNextBreakpoint && !thread.ignoresBreakpoints) {
                thread.haltAtBreakpoint();
                if (clearBreakpointAfterReached) {
                    this.clearBreakpoint(lineNumber);
                } else {
                    thread.haltAtNextBreakpoint = false;    // the next time this step is executed
                }
                return this.index;
            } else {
                thread.haltAtNextBreakpoint = true;
                return this.#originalRun!(thread, stack, stackBase);
            }
        };

        if (this.#originalRun) return; // breakpoint already set
        this.#originalRun = this.run;
        this.run = breakpointRunFunction;
        this.program?.onBreakpointSet();
    }

    /**
     * @param lineNumber only needed by subclasses
     */
    clearBreakpoint(lineNumber: number) {
        if (this.#originalRun) {
            this.run = this.#originalRun;
            this.#originalRun = undefined;
            this.program?.onBreakpointCleared();
        }
    }

    isEmpty(): boolean {
        return this.codeAsString.trim() == "";
    }

    setRangeStartIfUndefined(range?: IRange) {
        if (!this.range?.startLineNumber && range && range != EmptyRange.instance) {
            this.range = {
                startLineNumber: range.startLineNumber,
                startColumn: range.startColumn,
                endLineNumber: range.endLineNumber,
                endColumn: range.endColumn
            }
            // this.range.startLineNumber = range.startLineNumber;
            // this.range.startColumn = range.startColumn;
        }
    }

    adaptRangeEnd(range?: IRange) {
        if (range && range != EmptyRange.instance) {
            if (!this.range.endLineNumber) {
                this.range.endLineNumber = range.endLineNumber;
                this.range.endColumn = range.endColumn;
            } else if (this.range.endLineNumber < range.endLineNumber) {
                this.range.endLineNumber = range.endLineNumber;
                this.range.endColumn = range.endColumn;
            } else if (this.range.endLineNumber == range.endLineNumber && this.range.endColumn! < range.endColumn) {
                this.range.endColumn = range.endColumn;
            }
        }
    }

    compileToJavascriptFunction() {
        // console.log(this.codeAsString);
        // @ts-ignore
        this.run = new Function(StepParams.thread, StepParams.stack, StepParams.stackBase, this.codeAsString);
    }

    isBreakpoint(): boolean {
        return this.#originalRun ? true : false;
    }
}
