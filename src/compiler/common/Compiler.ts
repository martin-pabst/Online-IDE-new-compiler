import { JavaLibraryModule } from "../java/module/libraries/JavaLibraryModule";
import { BaseType } from "./BaseType";
import { Error } from "./Error";
import { EventManager } from "./interpreter/EventManager";
import { CompilerFile } from "./module/CompilerFile";
import { Module } from "./module/Module";
import type { CompilerUserLibrary } from "./module/CompilerUserLibrary";

export type CompilerEvents = "typesReadyForCodeCompletion" | "compilationFinishedWithNewExecutable" | "compilationFinished";

export interface Compiler {
    setFiles(files: CompilerFile[]): void;

    setLibraries(libraryIds: string[]): void;

    /**
     * User libraries the workspace uses (only languages which support them)
     */
    setUserLibraries?(libraries: CompilerUserLibrary[]): void;

    // updateSingleModuleForCodeCompletion(module: Module): Promise<"success" | "completeCompilingNecessary">;
    findModuleByFile(file: CompilerFile): Module | undefined;
    getAllModules(): Module[];
    setFileDirty(file: CompilerFile): void;
    getSortedAndFilteredErrors(file: CompilerFile): Error[];
    getType(identifier: string): BaseType | undefined;
    triggerCompile(): void;
    forceRecompilation(): void;
    // interruptAndStartOverAgain(onlyForCodeCompletion: boolean): Promise<void>;

    waitTillCompilationFinished(): Promise<void>;

    /**
     * Compiles all edits now (a compilation scheduled by triggerCompile starts at once instead of after the
     * usual delay) and resolves as soon as they are compiled. The interpreter calls this before it starts a program.
     */
    finishPendingCompilation(): Promise<void>;

    eventManager: EventManager<CompilerEvents>;

}