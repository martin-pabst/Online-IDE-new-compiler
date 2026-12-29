import type { BaseType } from "../common/BaseType";
import type { Compiler, CompilerEvents } from "../common/Compiler";
import type { Error } from "../common/Error";
import type { IMain } from "../common/IMain";
import { EventManager } from "../common/interpreter/EventManager";
import type { Program } from "../common/interpreter/Program";
import { CompilerFile } from "../common/module/CompilerFile";
import { FileTypeManager } from "../common/module/FileTypeManager";
import type { ErrorMarker } from "../common/monacoproviders/ErrorMarker";
import { ProgrammingLanguageData } from "../common/programminglanguage/ProgrammingLanguageData";
import { DEFAULT_CHECKER_OPTIONS, EosChecker, type EosCheckerOptions } from "./checker/EosChecker";
import type { EosSymbolTable } from "./checker/EosSymbols";
import { EosCodeGenerator } from "./codegenerator/EosCodeGenerator";
import { EosExecutable, EosModuleManager } from "./EosExecutable";
import { EosModule } from "./EosModule";
import { EosLexer } from "./lexer/EosLexer";
import { EosParser } from "./parser/EosParser";
import { setMeasureType } from "./types/EosTypes";

const COMPILE_DELAY_MS = 800;

/**
 * Compiles the EOS files of a workspace. They are small, so it does this in one go.
 */
export class EosCompiler implements Compiler {

    eventManager: EventManager<CompilerEvents> = new EventManager<CompilerEvents>();

    #files: CompilerFile[] = [];
    #moduleManager: EosModuleManager = new EosModuleManager();

    #compileTimer?: ReturnType<typeof setTimeout>;
    #timeOfLastCompilation: number = 0;
    /** The modules have been compiled with these options. */
    #lastOptions?: EosCheckerOptions;

    /**
     * @param main undefined: test
     */
    constructor(public main?: IMain, private errorMarker?: ErrorMarker) {
    }

    /**
     * Options according to the settings. While a program is running they are those it has been compiled with, so that
     * statements of the console fit to it.
     */
    get options(): EosCheckerOptions {
        if (!this.main) return DEFAULT_CHECKER_OPTIONS;
        if (this.#lastOptions && this.main.getInterpreter().isRunningOrPaused()) return this.#lastOptions;
        const settings = this.main.getSettings();
        return {
            attributeAssignmentAllowed: settings.getValue("programmingLanguages.EOS.attributeAssignment") != "forbid",
            measureType: settings.getValue("programmingLanguages.EOS.attributeType") == "Integer" ? "Integer" : "Real"
        };
    }

    #optionsHaveChanged(): boolean {
        return JSON.stringify(this.#lastOptions) != JSON.stringify(this.options);
    }

    /** To be called before the class table is shown to the user of this IDE instance */
    prepareClassTable() {
        setMeasureType(this.options.measureType);
    }

    setFiles(files: CompilerFile[]): void {
        this.#files = files;
        for (const file of files) {
            if (!this.#moduleManager.getModule(file)) this.#moduleManager.addModule(new EosModule(file));
        }
        for (const module of this.#moduleManager.getModules()) {
            if (!files.includes(module.file)) this.#moduleManager.removeModule(module);
        }
    }

    setLibraries(): void {
    }

    findModuleByFile(file: CompilerFile): EosModule | undefined {
        return this.#moduleManager.getModule(file);
    }

    getAllModules(): EosModule[] {
        return this.#moduleManager.getModules();
    }

    setFileDirty(file: CompilerFile): void {
        this.findModuleByFile(file)?.setDirty(true);
    }

    getSortedAndFilteredErrors(file: CompilerFile): Error[] {
        return this.findModuleByFile(file)?.getSortedAndFilteredErrors() ?? [];
    }

    getType(): BaseType | undefined {
        return undefined;
    }

    /**
     * Compiles one file, whether it has changed or not.
     */
    static compileModule(module: EosModule, options: EosCheckerOptions) {
        module.reset();
        const version = module.file.getLocalVersion();
        EosCompiler.#check(module, options);
        if (!module.hasErrors()) EosCodeGenerator.compileProgram(module);
        module.setCompiledVersion(version);
    }

    static #check(module: EosModule, options: EosCheckerOptions) {
        const { tokens, errors: lexerErrors, commentRanges } = EosLexer.tokenize(module.file.getText());
        const { program, errors: parserErrors } = EosParser.parse(tokens);
        module.commentRanges = commentRanges;
        module.program = program;
        module.errors = [...lexerErrors, ...parserErrors];
        module.globals = EosChecker.checkProgram(program, module, options);
    }

    /**
     * Checks a text without compiling it, e.g. because the user has just typed something and wants help.
     */
    static analyze(text: string, options: EosCheckerOptions = DEFAULT_CHECKER_OPTIONS): EosModule {
        const module = new EosModule(new CompilerFile());
        module.file.setText(text);
        EosCompiler.#check(module, options);
        return module;
    }

    /**
     * Compiles a statement of the console.
     * @param globals variables and methods of the program
     * @param scope innermost symbol table which is visible; it gets the variables which the statement declares
     * @param isPaused the statement will be executed at the current position of a paused program (and can't declare variables)
     */
    static compileConsoleStatement(statement: string, options: EosCheckerOptions, globals: EosSymbolTable, scope: EosSymbolTable, isPaused: boolean)
        : { module: EosModule, program: Program | undefined } {
        const module = new EosModule(new CompilerFile(), true);
        module.file.setText(statement);
        const { tokens, errors: lexerErrors } = EosLexer.tokenize(statement);
        const { program: syntaxTree, errors: parserErrors } = EosParser.parse(tokens, true);
        module.program = syntaxTree;
        module.errors = [...lexerErrors, ...parserErrors];
        EosChecker.checkConsoleStatement(syntaxTree, module, options, globals, scope, !isPaused);
        module.setDirty(false);
        if (module.hasErrors()) return { module, program: undefined };

        const { program, type } = EosCodeGenerator.compileConsoleStatement(module, scope, isPaused);
        module.returnType = type;
        return { module, program };
    }

    compileIfDirty(): EosExecutable | undefined {
        if (this.main) {
            if (this.main.getInterpreter().isRunningOrPaused()) return;
            const workspace = this.main.getCurrentWorkspace();
            if (!workspace) return;
            this.setFiles(workspace.getFiles().filter(file => !file.isFolder
                && FileTypeManager.filenameToFileType(file.name, this.main!.getCurrentProgrammingLanguage()).language == ProgrammingLanguageData.EOS.monacoLanguageSelector));
        }

        const optionsHaveChanged = this.#optionsHaveChanged();
        const options = this.#lastOptions = this.options;

        if (this.#files.length === 0) {
            // the class diagram is shown in empty workspaces, too
            if (optionsHaveChanged) this.eventManager.fire("compilationFinished");
            return;
        }

        const dirtyModules = this.getAllModules().filter(module => optionsHaveChanged || module.isDirty());
        for (const module of dirtyModules) {
            EosCompiler.compileModule(module, options);
            this.#moduleManager.compileModuleToJavascript(module);
        }

        this.eventManager.fire("compilationFinished");
        if (dirtyModules.length == 0) return;

        const executable = new EosExecutable(this.#moduleManager, options.measureType);
        this.eventManager.fire("compilationFinishedWithNewExecutable", executable);

        // this doesn't hurry, so give browser's main thread time to do its chores
        if (this.errorMarker) setTimeout(() => this.getAllModules().forEach(module => this.errorMarker!.markErrorsOfModule(module)), 10);

        return executable;
    }

    forceRecompilation(): void {
        this.getAllModules().forEach(m => m.setDirty(true));
        this.compileIfDirty();
    }

    async waitTillCompilationFinished(): Promise<void> {
    }

    #compileNow() {
        this.#timeOfLastCompilation = performance.now();
        try {
            this.compileIfDirty();
        } catch (exception) {
            console.log(exception);
        }
    }

    /**
     * Compiles at once if a compilation is scheduled (see triggerCompile) or a file has changed (or the settings, while a
     * program was running).
     */
    async finishPendingCompilation(): Promise<void> {
        const isScheduled = this.#compileTimer !== undefined;
        clearTimeout(this.#compileTimer);
        this.#compileTimer = undefined;
        if (isScheduled || this.getAllModules().some(m => m.isDirty()) || this.#optionsHaveChanged()) this.#compileNow();
    }

    /**
     * Schedules a compilation in the near future and returns.
     * Cancels a previously scheduled compilation.
     */
    triggerCompile() {
        clearTimeout(this.#compileTimer);
        // ensure that there's at least COMPILE_DELAY_MS ms between two compilation runs
        const delay = Math.max(0, COMPILE_DELAY_MS - (performance.now() - this.#timeOfLastCompilation));
        this.#compileTimer = setTimeout(() => {
            this.#compileTimer = undefined;
            this.#compileNow();
        }, delay);
    }
}
