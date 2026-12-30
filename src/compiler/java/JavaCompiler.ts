import { FileTypeManager } from "../common/module/FileTypeManager.ts";
import { BaseType } from "../common/BaseType.ts";
import { Compiler, CompilerEvents } from "../common/Compiler.ts";
import { Error, ErrorLevel } from "../common/Error.ts";
import { Executable } from "../common/Executable.ts";
import { IMain } from "../common/IMain.ts";
import { EventManager } from "../common/interpreter/EventManager.ts";
import { KlassObjectRegistry } from "../common/interpreter/StepFunction.ts";
import { CompilerFile } from "../common/module/CompilerFile";
import { Module } from "../common/module/Module.ts";
import { ErrorMarker } from "../common/monacoproviders/ErrorMarker.ts";
import { Range } from "../common/range/Range.ts";
import { TypeResolver } from "./TypeResolver/TypeResolver";
import { CodeGenerator } from "./codegenerator/CodeGenerator";
import { resetRegisterCounter } from "./codegenerator/Expr.ts";
import { TypeFactory } from "./types/generics/TypeFactory.ts";
import { Lexer } from "./lexer/Lexer";
import { JavaCompiledModule } from "./module/JavaCompiledModule.ts";
import { JavaModuleManager } from "./module/JavaModuleManager";
import { JavaLibraryModuleManager } from "./module/libraries/JavaLibraryModuleManager";
import { Parser } from "./parser/Parser";
import { CompilingProgressManager, CompilingProgressManagerException } from "./CompilingProgressManager.ts";
import { JavaLibraryModule } from "./module/libraries/JavaLibraryModule.ts";
import { GenerateGetterAndSetterQuickfixHelper } from "./monacoproviders/quickfix/GenerateGetterAndSetterQuickfix.ts";
import { SemicolonInserter } from "./monacoproviders/quickfix/SemicolonInserter.ts";
import { JavaLibraryManager } from "./runtime/JavaLibraryManager.ts";
import { SoundClass } from "./runtime/system/additional/SoundClass.ts";
import { JavaClass } from "./types/JavaClass.ts";
import { JavaExecutable } from "./JavaExecutable.ts";
import type { CompilerUserLibrary } from "../common/module/CompilerUserLibrary";



const compileTimeout = 800

/**
 * The JavaCompiler takes a bundle of files and tries to compile them into
 * a runnable java program.
 *
 * If it is invoked with files it already knows it may reuse code from
 * a former compilation run.
 */
export class JavaCompiler implements Compiler {

    moduleManager: JavaModuleManager;
    libraryModuleManager: JavaLibraryModuleManager;

    #errors: Error[] = [];

    #lastCompiledExecutable?: JavaExecutable;

    #files: CompilerFile[] = [];

    #userLibraries: CompilerUserLibrary[] = [];
    #userLibraryFiles: CompilerFile[] = [];
    #userLibrariesKey: string = "";

    #ownSounds: string[] = [];

    eventManager: EventManager<CompilerEvents> = new EventManager();

    #progressManager = new CompilingProgressManager();

    #compileTimer: number | undefined;
    lastTimeCompilationStarted: number = 0;

    /** the compilation run in progress (see triggerCompile) */
    #currentRun: Promise<void> | undefined;
    #compilationRequestedDuringRun: boolean = false;

    constructor(public main?: IMain, private errorMarker?: ErrorMarker) {
        this.libraryModuleManager = new JavaLibraryModuleManager();
        this.moduleManager = new JavaModuleManager();
        this.moduleManager.typeNameResolver.setLibraryModuleManager(this.libraryModuleManager);
    }

    setAdditionalModules(...modules: JavaLibraryModule[]) {
        this.libraryModuleManager = new JavaLibraryModuleManager(...modules);
        this.moduleManager.typeNameResolver.setLibraryModuleManager(this.libraryModuleManager);
        this.#addOwnSounds();   // the library's types are new
    }

    /**
     * Own sounds of the workspace: they get constants in class Sound. The files have to be compiled again afterwards.
     */
    setOwnSounds(names: string[]) {
        this.#ownSounds = names;
        this.#addOwnSounds();
    }

    #addOwnSounds() {
        const soundClass = this.getType("Sound");
        if (soundClass instanceof JavaClass) SoundClass.setOwnSounds(soundClass, this.#ownSounds);
    }

    getType(identifier: string): BaseType | undefined {
        return this.libraryModuleManager.typestore.getType(identifier);
    }

    setFiles(files: CompilerFile[]) {
        this.#files = files;
        this.moduleManager.setupModulesBeforeCompiliation([...this.#files, ...this.#userLibraryFiles]);
    }

    /**
     * Files of these user library versions are compiled as hidden modules together with the workspace's files (see
     * TypeNameResolver). Changing the set of libraries recompiles everything.
     */
    setUserLibraries(libraries: CompilerUserLibrary[]) {
        let key = libraries.map(l => l.versionId).sort((a, b) => a - b).join(",");
        if (key == this.#userLibrariesKey) return;
        this.#userLibrariesKey = key;
        this.#userLibraries = libraries.slice();
        this.#userLibraryFiles = this.moduleManager.setUserLibraries(libraries);
        this.moduleManager.getModules().forEach(m => m.setDirty(true));
    }

    getUserLibraries(): CompilerUserLibrary[] {
        return this.#userLibraries;
    }

    async compileIfDirty(onlyForCodeCompletion: boolean = false): Promise<Executable | undefined> {
        // if we're not in test mode:
        if (this.main) {
            if (this.main.getInterpreter().isRunningOrPaused() && 
            this.main.getSettings().getValue("editor.stopRunningProgramOnWhenEditingSourcecode") != "no"){
                return;
            } 
            
            const currentWorkspace = this.main?.getCurrentWorkspace();
            if (!currentWorkspace) return;
            this.moduleManager.workspace = currentWorkspace;
            this.#files = currentWorkspace.getFiles()
                .filter(file => FileTypeManager.filenameToFileType(file.name, this.main.getCurrentProgrammingLanguage()).language == 'myJava'
                    && !file.isFolder);
        }

        this.moduleManager.setupModulesBeforeCompiliation([...this.#files, ...this.#userLibraryFiles]);

        // we call moduleManager.getNewOrDirtyModules before iterativelySetDirtyFlags
        // to check if ANY file has changed/is new since last compilation run:
        let newOrDirtyModules = this.moduleManager.getNewOrDirtyModules();

        /**
         * if no module has changed, return as fast as possible
        */
        if (newOrDirtyModules.length == 0) return this.#lastCompiledExecutable;

        // now we extend set of dirty modules to
        //  - modules which had errors in last compilation run
        //  - modules that are (indirectly) dependent on other dirty modules
        this.moduleManager.iterativelySetDirtyFlags();


        newOrDirtyModules = this.moduleManager.getNewOrDirtyModules();

        this.#progressManager.setNewOrDirtyModules(newOrDirtyModules.map(m => m.file.name).join(", "));  // only for console.log later

        if (newOrDirtyModules.length == 0) return this.#lastCompiledExecutable;

        this.#errors = [];

        this.moduleManager.emptyTypeStore();

        TypeFactory.clearCaches();

        resetRegisterCounter();

        const cleanModules = this.moduleManager.getUnChangedModules();
        cleanModules.forEach(cm => cm.registerTypesAtTypestore(this.moduleManager.typestore))

        // The user may edit files while the compiler yields to the event loop (see CompilingProgressManager),
        // so only the version of a file which the compiler has read counts as compiled.
        const compiledVersions = new Map<JavaCompiledModule, number>();

        for (const module of newOrDirtyModules) {

            module.resetBeforeCompilation();

            compiledVersions.set(module, module.file.getLocalVersion());
            const lexerOutput = new Lexer().lex(module.file.getText());
            module.storeLexerOutput(lexerOutput);
            await this.#progressManager.interruptIfNeeded();

            const parser = new Parser(module);
            parser.parse();
            await this.#progressManager.interruptIfNeeded();
        }

        const typeResolver = new TypeResolver(this.moduleManager, this.libraryModuleManager);

        // resolve returns false if cyclic references are found. In this case we don't continue compiling.
        if (typeResolver.resolve()) {

            // this.moduleManager.typestore.initFastExtendsImplementsLookup();


            for (const module of newOrDirtyModules) {
                const codegenerator = new CodeGenerator(module, this.libraryModuleManager.typestore,
                    this.moduleManager.typestore, this.#progressManager, this.main?.getSettings());
                await codegenerator.start();
                await this.#progressManager.interruptIfNeeded();
            }

            if (onlyForCodeCompletion) return;

            for (const module of newOrDirtyModules) {
                module.setCompiledVersion(compiledVersions.get(module)!);
            }

        }

        // Compile the steps of new programs to javascript functions one module at a time and yield in between.
        // Otherwise Interpreter.setExecutable would do it for all modules at once. Programs of unchanged
        // modules keep their functions.
        for (const module of this.moduleManager.getModules()) {
            this.moduleManager.compileModuleToJavascript(module);
            await this.#progressManager.interruptIfNeeded();
        }

        const klassObjectRegistry: KlassObjectRegistry = {};

        this.libraryModuleManager.typestore.populateClassObjectRegistry(klassObjectRegistry);

        this.moduleManager.typestore.populateClassObjectRegistry(klassObjectRegistry);

        this.moduleManager.setDependsOnModuleWithErrorsFlag();

        const executable = new JavaExecutable(
            klassObjectRegistry,
            this.moduleManager,
            this.libraryModuleManager,
            this.#errors
        );

        this.#lastCompiledExecutable = executable;

        this.eventManager.fire("compilationFinishedWithNewExecutable", this.#lastCompiledExecutable);

        this.main?.getDisassembler()?.disassemble();

        setTimeout(() => {
            // this doesn't hurry, so give browser's main thread time to do its chores            
            for (const module of this.#lastCompiledExecutable.getModuleManager().getModules()) {
                this.errorMarker?.markErrorsOfModule(module);
                if (module.userLibrary) continue;
                if (this.main?.getSettings().getValue("editor.quickFix.getterAndSetter") == "offer") {
                    GenerateGetterAndSetterQuickfixHelper.start(module);
                }
                SemicolonInserter.start(module, this.main);
            }
        }, 10);

        return executable;
    }

    // /**
    //  * If user presses . or <ctrl> + <space> then we assume that only
    //  * currently edited file is dirty, therefore it suffices to compile only this module.
    //  */
    // async updateSingleModuleForCodeCompletion(module: JavaCompiledModule): Promise<"success" | "completeCompilingNecessary"> {
    //     if (!module) return "completeCompilingNecessary";

    //     if (!module.isDirty()) return "success";

    //     const moduleManagerCopy = this.moduleManager.copy(module);

    //     module.compiledSymbolsUsageTracker.clear();
    //     module.systemSymbolsUsageTracker.clear();

    //     module.resetBeforeCompilation();

    //     const lexerOutput = new Lexer().lex(module.file.getText());
    //     module.storeLexerOutput(lexerOutput);

    //     const parser = new Parser(module);
    //     parser.parse();

    //     const typeResolver = new TypeResolver(moduleManagerCopy, this.libraryModuleManager);

    //     // resolve returns false if cyclic references are found. In this case we don't continue compiling.
    //     if (!typeResolver.resolve()) {
    //         return "completeCompilingNecessary";
    //     }

    //     // this.moduleManager.typestore.initFastExtendsImplementsLookup();

    //     const exceptionTree = new ExceptionTree(this.libraryModuleManager.typestore, this.moduleManager.typestore);

    //     const codegenerator = new CodeGenerator(module, this.libraryModuleManager.typestore,
    //         this.moduleManager.typestore, exceptionTree, this.#progressManager, this.main?.getSettings());
    //     await codegenerator.start();

    //     /**
    //      * The compilation run we did is not sufficient to produce an up-to-date executable,
    //      * so we mark module as dirty to force new compilation
    //      */
    //     module.setDirty(true);

    //     return "success";
    // }

    /**
     * Schedules a compilation in the near future and returns.
     * Cancels a previously scheduled compilation.
     */
    triggerCompile() {
        if (this.#currentRun) {
            // Never start a second run while one is in progress (it yields to the event loop now and then): both
            // would work on the same modules and typestores. The current run triggers the next one when it's done.
            this.#compilationRequestedDuringRun = true;
            return;
        }

        this.#clearCompileTimer();

        // ensure that there's at least compileTimeout ms between two compilation runs
        let timeout: number = compileTimeout - (performance.now() - this.lastTimeCompilationStarted);
        if (timeout < 0) timeout = 0;

        this.#compileTimer = window.setTimeout(() => {
            this.#compileTimer = undefined;
            this.#startCompilationRun();
        }, timeout)
    }

    /**
     * Compiles all edits now and resolves as soon as they are compiled: waits for a compilation run in progress and
     * starts a run scheduled by triggerCompile at once instead of after the usual delay. The start button uses
     * this, as the edited module isn't startable until it's compiled.
     */
    async finishPendingCompilation(): Promise<void> {
        // a few rounds at most: edits made meanwhile (the user may go on typing) need another run
        for (let round = 0; round < 3; round++) {
            while (this.#currentRun) await this.#currentRun;
            this.#clearCompileTimer();
            // does nothing if there are no edits
            await this.#startCompilationRun();
            if (this.#compileTimer === undefined) return;
        }
    }

    #startCompilationRun(): Promise<void> {
        this.#compilationRequestedDuringRun = false;

        const run = (async () => {
            try {
                this.lastTimeCompilationStarted = performance.now();
                this.#progressManager.initBeforeCompiling();
                await this.compileIfDirty();
                this.#progressManager.afterCompiling();
                this.eventManager.fire("compilationFinished");
            } catch (exception) {
                console.log(exception);
                this.#progressManager.afterCompiling(exception.toString());
            }

            this.#currentRun = undefined;
            if (this.#compilationRequestedDuringRun) {
                this.#compilationRequestedDuringRun = false;
                this.triggerCompile();
            }
        })();

        // compileIfDirty is awaited above, so the code above which resets #currentRun runs after this assignment
        this.#currentRun = run;
        return run;
    }

    #clearCompileTimer() {
        if (this.#compileTimer !== undefined) {
            clearTimeout(this.#compileTimer);
            this.#compileTimer = undefined;
        }
    }

    findModuleByFile(file: CompilerFile): Module | undefined {
        return this.moduleManager.findModuleByFile(file);
    }

    getAllModules(): Module[] {
        return this.moduleManager.getModules();
    }

    forceRecompilation(): void {
        this.moduleManager.getModules().forEach(m => m.setDirty(true));
        this.triggerCompile();
    }

    setFileDirty(file: CompilerFile): void {
        const module = this.findModuleByFile(file);
        module?.setDirty(true);
    }

    getSortedAndFilteredErrors(file: CompilerFile): Error[] {
        const module = this.findModuleByFile(file);
        if (!module) return [];

        return module.getSortedAndFilteredErrors();
    }
    
    // async interruptAndStartOverAgain(onlyForCodeCompletion: boolean): Promise<void> {
    //     if (this.#progressManager.isInsideCompilationRun) {
    //         this.#progressManager.interruptCompilerIfRunning(false);
    //     }
    //     this.#progressManager.initBeforeCompiling();
    //     try {
    //         await this.compileIfDirty(onlyForCodeCompletion);
    //     } catch (ex) {

    //     }
    //     this.#progressManager.afterCompiling();

    // }

    async waitTillCompilationFinished(): Promise<void> {
        return new Promise((resolve) => {
            this.eventManager.on("compilationFinished", resolve);
        })
    }

    #librariesKey?: string;

    setLibraries(libraryIds: string[]): void {
        // building the library types takes a while, so don't do it again for the same libraries
        let key = (libraryIds ?? []).slice().sort().join(",");
        if (key === this.#librariesKey) return;
        this.#librariesKey = key;
        this.moduleManager.getModules().forEach(m => m.setDirty(true));

        let libManager = new JavaLibraryManager();
        libManager.addLibraries(...libraryIds);
        libManager.addLibrariesToCompiler(this);
    }

}