import { CodeFragment } from "../common/disassembler/CodeFragment";
import { Program } from "../common/interpreter/Program";
import { Step } from "../common/interpreter/Step";
import { Thread } from "../common/interpreter/Thread";
import { CompilerFile } from "../common/module/CompilerFile";
import { Module } from "../common/module/Module";
import type { PythonCompiler } from "./PythonCompiler";
import type { PythonRuntime } from "./runtime/PythonRuntime";
import { scanPythonClasses, type PyClassModule } from "./classdiagram/PythonClassScanner";
import { scanPythonSource, type ScannedModule } from "./testrunner/PythonTestScanner";

/**
 * The only step of a python program. It doesn't contain generated code: each time the interpreter executes it,
 * it lets the program's PythonRuntime drive the python engine (see PythonRuntime.executeStep).
 *
 * Breakpoints aren't set by exchanging the step's run function (as in Java), but are stored in the
 * PythonModule which hands them over to the engine.
 */
export class PythonStep extends Step {

    constructor(module: PythonModule) {
        super(0, module);
        this.run = (thread: Thread) => {
            const runtime = thread.externalRuntime as PythonRuntime | undefined;
            if (!runtime) return 0;
            return runtime.executeStep(thread);
        }
    }

    setBreakpoint(lineNumber: number, clearBreakpointAfterReached: boolean = false) {
        (<PythonModule>this.module).setBreakpoint(lineNumber, clearBreakpointAfterReached);
    }

    clearBreakpoint(lineNumber: number) {
        (<PythonModule>this.module).clearBreakpoint(lineNumber);
    }

    carriesFakeLineNumbers(): boolean {
        return true;
    }

    compileToJavascriptFunction() {
        // nothing to compile
    }
}

/**
 * One python file. The python code itself isn't compiled to javascript, it's executed by pyodide.
 */
export class PythonModule extends Module {

    readonly step: PythonStep;

    /** line number -> one-time breakpoint? */
    readonly breakpoints: Map<number, boolean> = new Map();

    readonly breakpointListeners: Set<() => void> = new Set();

    /** result of the last test scan and the text it belongs to (see getTestScan) */
    #testScan?: { text: string, result: ScannedModule };

    /** result of the last class scan and the text it belongs to (see getClassScan) */
    #classScan?: { text: string, result: PyClassModule };

    constructor(file: CompilerFile, private compiler: PythonCompiler) {
        super(file, false);
        this.step = new PythonStep(this);
    }

    /**
     * Functions and classes of the file for the test runner (see PythonTestFinder), scanned anew only if the text
     * has changed
     */
    getTestScan(): ScannedModule {
        const text = this.file.getText();
        if (this.#testScan?.text !== text) {
            this.#testScan = { text: text, result: scanPythonSource(text) };
        }
        return this.#testScan.result;
    }

    /**
     * Classes of the file for the class diagram (see PythonClassDiagramProvider), scanned anew only if the text has
     * changed
     */
    getClassScan(): PyClassModule {
        const text = this.file.getText();
        if (this.#classScan?.text !== text) {
            this.#classScan = { text: text, result: scanPythonClasses(text) };
        }
        return this.#classScan.result;
    }

    hasMainProgram(): boolean {
        return true;
    }

    /**
     * Python programs are started even if the language server reports errors: errors which prevent
     * execution (e.g. syntax errors) are reported by python itself.
     */
    isStartable(): boolean {
        return !this.isDirty();
    }

    startMainProgram(thread: Thread, setOneTimeBreakpointAtFirstVisibleLine: boolean): boolean {
        const program = new Program(this, undefined, "Main.main");
        // there's no generated code to compile:
        this.programsToCompileToFunctions.length = 0;
        program.addStep(this.step);

        const runtime = this.compiler.createRuntime(this, thread);
        if (!runtime) return false;
        if (setOneTimeBreakpointAtFirstVisibleLine) runtime.pauseAtFirstStatement();

        thread.pushProgram(program);
        return true;
    }

    isReplModule(): boolean {
        return false;
    }

    getCodeFragments(): CodeFragment[] {
        return [];
    }

    findStep(lineNumber: number): Step | undefined {
        return this.step;
    }

    setBreakpoint(lineNumber: number, once: boolean) {
        this.breakpoints.set(lineNumber, once);
        this.#notifyBreakpointListeners();
    }

    clearBreakpoint(lineNumber: number) {
        if (this.breakpoints.delete(lineNumber)) this.#notifyBreakpointListeners();
    }

    clearAllBreakpoints(): void {
        if (this.breakpoints.size == 0) return;
        this.breakpoints.clear();
        this.#notifyBreakpointListeners();
    }

    #notifyBreakpointListeners() {
        for (const listener of Array.from(this.breakpointListeners)) listener();
    }
}
