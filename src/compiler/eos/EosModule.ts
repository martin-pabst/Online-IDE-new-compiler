import type { BaseSymbol } from "../common/BaseSymbolTable";
import type { CodeFragment } from "../common/disassembler/CodeFragment";
import type { Program } from "../common/interpreter/Program";
import type { Thread } from "../common/interpreter/Thread";
import { CompilerFile } from "../common/module/CompilerFile";
import { Module } from "../common/module/Module";
import type { UsagePosition } from "../common/UsagePosition";
import type { IRange } from "../common/range/Range";
import type { EosMethod, EosSymbolTable } from "./checker/EosSymbols";
import type { ASTProgram } from "./parser/EosAST";
import { EosRuntime } from "./runtime/EosRuntime";
import type { EosClassType, EosLibraryMethod, EosType } from "./types/EosTypes";

/**
 * A file is a program of its own: EOS has no way to use methods of other files.
 */
export class EosModule extends Module {

    program?: ASTProgram;
    commentRanges: IRange[] = [];

    /** variables and methods of the program */
    globals?: EosSymbolTable;
    methodTables: Map<EosMethod, EosSymbolTable> = new Map();

    /** index: EosMethod.index */
    methodPrograms: Program[] = [];
    mainProgram?: Program;

    /** The program has a variable of class Fenster. Otherwise all figures are shown automatically. */
    declaresWindow: boolean = false;

    // ----------------- for code completion and signature help ----------------------------

    /** statements für ... *für, inner ones after outer ones */
    withBlocks: { range: IRange, type: EosClassType }[] = [];
    /** object.member; range: member (if it's missing: the dot) */
    memberAccesses: { range: IRange, objectType: EosType }[] = [];
    calls: { range: IRange, argumentsRange: IRange, commaRanges: IRange[], target?: EosMethod | EosLibraryMethod }[] = [];

    constructor(file: CompilerFile, private isConsole: boolean = false) {
        super(file, false);
    }

    /** Before the file is compiled again */
    reset() {
        this.errors = [];
        this.program = undefined;
        this.globals = undefined;
        this.methodTables = new Map();
        this.methodPrograms = [];
        this.mainProgram = undefined;
        this.declaresWindow = false;
        this.withBlocks = [];
        this.memberAccesses = [];
        this.calls = [];
        this.programsToCompileToFunctions = [];
        this.compiledSymbolsUsageTracker.clear();
        this.systemSymbolsUsageTracker.clear();
    }

    registerUsage(symbol: BaseSymbol, range: IRange) {
        const tracker = symbol.module.isLibraryModule ? this.systemSymbolsUsageTracker : this.compiledSymbolsUsageTracker;
        tracker.registerUsagePosition(symbol, this.file, range);
    }

    getUsagePositionsForSymbol(symbol: BaseSymbol): UsagePosition[] {
        return this.compiledSymbolsUsageTracker.getUsagePositionsForSymbol(symbol)
            ?? this.systemSymbolsUsageTracker.getUsagePositionsForSymbol(symbol) ?? [];
    }

    hasMainProgram(): boolean {
        return !!this.program && this.program.statements.length > 0;
    }

    startMainProgram(thread: Thread, setOneTimeBreakpointAtFirstVisibleLine: boolean): boolean {
        if (!this.mainProgram) return false;
        thread.s.push(EosRuntime.of(thread.scheduler.interpreter).createProgramObject(this));
        thread.pushProgram(this.mainProgram);

        if (setOneTimeBreakpointAtFirstVisibleLine) {
            const step = this.mainProgram.stepsSingle.find(step => step.range.startLineNumber! >= 0);
            step?.setBreakpoint(step.range.startLineNumber!, true);
        }
        return true;
    }

    isReplModule(): boolean {
        return this.isConsole;
    }

    getCodeFragments(): CodeFragment[] {
        return [];
    }

    clearAllBreakpoints(): void {
        for (const program of this.programsToCompileToFunctions) {
            for (const step of program.stepsSingle) step.clearBreakpoint(step.range?.startLineNumber!);
        }
    }
}
