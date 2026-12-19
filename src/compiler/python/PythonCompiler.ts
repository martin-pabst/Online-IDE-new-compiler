import { GUIFile } from "../../client/workspace/File";
import { BaseType } from "../common/BaseType";
import { Compiler, CompilerEvents } from "../common/Compiler";
import { Error, ErrorLevel } from "../common/Error";
import { IMain } from "../common/IMain";
import { EventManager } from "../common/interpreter/EventManager";
import { Thread } from "../common/interpreter/Thread";
import { CompilerFile } from "../common/module/CompilerFile";
import { ErrorMarker } from "../common/monacoproviders/ErrorMarker";
import { FileTypeManager } from "../common/module/FileTypeManager";
import { ProgrammingLanguageData } from "../common/programminglanguage/ProgrammingLanguageData";
import { IRange } from "../common/range/Range";
import { PythonLibraryManager } from "./libraries/PythonLibraryManager";
import type { LspDiagnostic, LspRange } from "./languageserver/LspTypes";
import { PythonDocuments } from "./languageserver/PythonDocuments";
import { PythonExecutable } from "./PythonExecutable";
import { PythonModule } from "./PythonModule";
import { PythonModuleManager } from "./PythonModuleManager";
import { PythonHosts } from "./runtime/PythonHosts";
import { ConsoleStatement, PythonRuntime, PythonTestRun, RunFile } from "./runtime/PythonRuntime";
import type { CompilerUserLibrary } from "../common/module/CompilerUserLibrary";
import type { UserLibraryFiles } from "./runtime/PythonProtocol";

const compileTimeout = 300;

/**
 * Python code isn't compiled by the IDE: it is executed by pyodide (see PythonRuntime). The "compiler" keeps
 * one PythonModule per python file, hands the files to the language server (basedpyright), which reports
 * errors and warnings asynchronously, and creates executables.
 */
export class PythonCompiler implements Compiler {

    eventManager: EventManager<CompilerEvents> = new EventManager<CompilerEvents>();

    #files: CompilerFile[] = [];
    #moduleManager: PythonModuleManager = new PythonModuleManager();

    #documents?: PythonDocuments;
    #errorDisplayTimer?: any;

    #compileTimer?: any;
    lastTimeCompilationStarted: number = 0;

    constructor(public main?: IMain, private errorMarker?: ErrorMarker) {
    }

    /**
     * Starts the language server (if not yet done) and opens this IDE's python files in it.
     */
    enableLanguageServer() {
        if (this.#documents || !this.main) return;
        this.#documents = new PythonDocuments((file, diagnostics) => this.#onDiagnostics(file, diagnostics));
        this.#documents.setFiles(this.#collectPythonFiles());
    }

    /**
     * Closes this IDE's files in the language server (e.g. when switching to a workspace of another language)
     */
    disableLanguageServer() {
        this.#documents?.closeAll();
        this.#documents = undefined;
    }

    getDocuments(): PythonDocuments | undefined {
        return this.#documents;
    }

    setFiles(files: CompilerFile[]): void {
        this.#files = files;

        for (const file of files) {
            if (!this.#moduleManager.getModule(file)) {
                this.#moduleManager.addModule(new PythonModule(file, this));
            }
        }

        for (const module of this.#moduleManager.getModules().slice()) {
            if (!files.includes(module.file)) {
                this.#moduleManager.removeModule(module);
            }
        }
    }

    /**
     * Python libraries aren't activated per workspace: the engine loads the libraries a program imports
     * (see ide_imports.py). Libraries stored in older workspace settings are ignored.
     */
    setLibraries(libraryIds: string[]): void {
    }

    #userLibraries: CompilerUserLibrary[] = [];

    /**
     * User libraries: their files are written into the package folders of the engine (see PythonEngine) and opened
     * in the language server below the IDE's folder (<package>/<path>), so that imports of them resolve
     */
    setUserLibraries(libraries: CompilerUserLibrary[]): void {
        this.#userLibraries = libraries.filter(l => l.pythonPackage);
        this.#documents?.setFiles(this.#collectPythonFiles());
    }

    #userLibraryFiles(): UserLibraryFiles[] {
        return this.#userLibraries.map(l => ({
            pythonPackage: l.pythonPackage!,
            versionId: l.versionId,
            files: l.files.map(f => ({ path: f.name, text: f.getText() }))
        }));
    }

    findModuleByFile(file: CompilerFile): PythonModule | undefined {
        return this.#moduleManager.getModule(file);
    }

    getAllModules(): PythonModule[] {
        return this.#moduleManager.getModules();
    }

    setFileDirty(file: CompilerFile): void {
        this.findModuleByFile(file)?.setDirty(true);
    }

    getSortedAndFilteredErrors(file: CompilerFile): Error[] {
        const module = this.findModuleByFile(file);
        return module ? module.getSortedAndFilteredErrors() : [];
    }

    getType(identifier: string): BaseType | undefined {
        return undefined;
    }

    compileIfDirty(): PythonExecutable | undefined {

        // if we're not in test mode
        if (this.main) {
            const currentWorkspace = this.main.getCurrentWorkspace();
            if (!currentWorkspace) return;
            this.setFiles(currentWorkspace.getFiles().filter(file => !file.isFolder && this.#isPythonFile(file)));
            this.#documents?.setFiles(this.#collectPythonFiles());
            // a running program isn't replaced (but the language server gets the changed code)
            if (this.main.getInterpreter().isRunningOrPaused()) return;
        }

        // even without files a (empty) executable is created: it replaces the executable of the previous
        // workspace in the interpreter and lets the error list be updated
        for (const module of this.#moduleManager.getModules()) {
            module.setDirty(false);
        }

        this.eventManager.fire("compilationFinished");

        const executable = new PythonExecutable(this.#moduleManager);
        this.eventManager.fire("compilationFinishedWithNewExecutable", executable);

        return executable;
    }

    /**
     * files without known suffix belong to the workspace's language
     */
    #isPythonFile(file: CompilerFile): boolean {
        return FileTypeManager.filenameToFileType(file.name, this.main?.getCurrentProgrammingLanguage()).language
            == ProgrammingLanguageData.Python.monacoLanguageSelector;
    }

    forceRecompilation(): void {
        this.#moduleManager.getModules().forEach(m => m.setDirty(true));
        this.compileIfDirty();
    }

    waitTillCompilationFinished(): Promise<void> {
        return Promise.resolve();
    }

    /**
     * Compiles at once if a compilation is scheduled (see triggerCompile) or a file has changed.
     */
    async finishPendingCompilation(): Promise<void> {
        const scheduled = this.#compileTimer !== undefined;
        if (scheduled) {
            clearTimeout(this.#compileTimer);
            this.#compileTimer = undefined;
        }
        if (!scheduled && !this.getAllModules().some(m => m.isDirty())) return;

        try {
            this.lastTimeCompilationStarted = performance.now();
            this.compileIfDirty();
        } catch (exception) {
            console.log(exception);
        }
    }

    /**
     * Schedules a compilation in the near future and returns.
     * Cancels a previously scheduled compilation.
     */
    triggerCompile() {
        if (this.#compileTimer) {
            clearTimeout(this.#compileTimer)
        }

        let timeout: number = compileTimeout - (performance.now() - this.lastTimeCompilationStarted);
        if (timeout < 0) timeout = 0;

        this.#compileTimer = setTimeout(() => {
            this.#compileTimer = undefined;
            try {
                this.lastTimeCompilationStarted = performance.now();
                this.compileIfDirty();
            } catch (exception) {
                console.log(exception);
            }
        }, timeout)
    }

    // ----------------- files -------------------------------------------------------------

    /**
     * All files of the program (python files and other files, e.g. data files read by the program) with their
     * paths relative to the project folder.
     *
     * Python files whose name has no suffix (in a python workspace every file without known suffix is a python
     * file, see #isPythonFile) get the suffix ".py" in the project folder and in the language server, otherwise
     * other files couldn't import them. Names containing a dot are kept: "werte.dat" may be a data file, and
     * "import werte.dat" would mean module dat of package werte anyway. A name is also kept if its ".py" variant
     * is taken by another file or folder.
     */
    #collectRunFiles(): RunFile[] {
        const workspace = this.main?.getCurrentWorkspace();
        let files: { file: CompilerFile, path: string }[];
        let takenPaths: Set<string>;
        if (workspace) {
            const all = workspace.getFiles().map(f => ({ file: f, path: workspace.getPath(f).concat([f.name]).join("/") }));
            takenPaths = new Set(all.map(f => f.path));
            files = all.filter(f => !f.file.isFolder);
        } else {
            files = this.#files.map((f, index) => ({ file: f, path: f.name || (index == 0 ? "main.py" : `file${index}.py`) }));
            takenPaths = new Set(files.map(f => f.path));
        }
        return files.map(f => {
            const module = this.#moduleManager.getModule(f.file);
            const name = f.path.substring(f.path.lastIndexOf("/") + 1);
            const pyPath = f.path + ".py";
            const path = module && !name.includes(".") && !takenPaths.has(pyPath) ? pyPath : f.path;
            return { file: f.file, path: path, displayPath: f.path, module: module };
        });
    }

    #collectPythonFiles(): { file: CompilerFile, path: string }[] {
        let files = this.#collectRunFiles().filter(f => f.module).map(f => ({ file: f.file, path: f.path }));
        // files of user libraries: their diagnostics are ignored (they have no module, see #onDiagnostics)
        for (let library of this.#userLibraries) {
            for (let file of library.files) files.push({ file, path: library.pythonPackage + "/" + file.name });
        }
        return files;
    }

    /**
     * The python files of the program with their paths in the project folder (pytest's node ids of tests start with
     * them, see PytestTestFramework)
     */
    getPythonRunFiles(): RunFile[] {
        return this.#collectRunFiles().filter(f => f.module);
    }

    // ----------------- running -------------------------------------------------------------

    createRuntime(module: PythonModule, thread: Thread): PythonRuntime | undefined {
        const host = PythonHosts.getHost();
        if (!host) {
            console.error("No python host available.");
            return undefined;
        }
        const files = this.#collectRunFiles();
        const entry = files.findIndex(f => f.file == module.file);
        if (entry < 0) return undefined;

        const runtime = new PythonRuntime(host, thread.scheduler.interpreter, files, entry,
            PythonLibraryManager.getLibraryModules(), this.main);
        runtime.userLibraries = this.#userLibraryFiles();
        runtime.attach(thread);
        return runtime;
    }

    /**
     * Runtime for a console statement (see PythonRepl): the statement can use all files of the workspace.
     */
    createConsoleRuntime(thread: Thread, consoleStatement: ConsoleStatement): PythonRuntime | undefined {
        const host = PythonHosts.getHost();
        if (!host) {
            console.error("No python host available.");
            return undefined;
        }
        const runtime = new PythonRuntime(host, thread.scheduler.interpreter, this.#collectRunFiles(), -1,
            PythonLibraryManager.getLibraryModules(), this.main, consoleStatement);
        runtime.userLibraries = this.#userLibraryFiles();
        runtime.attach(thread);
        return runtime;
    }

    /**
     * Runtime which runs tests with pytest instead of a program (see PytestTestFramework)
     */
    createTestRuntime(thread: Thread, testRun: PythonTestRun): PythonRuntime | undefined {
        const host = PythonHosts.getHost();
        if (!host) {
            console.error("No python host available.");
            return undefined;
        }
        const runtime = new PythonRuntime(host, thread.scheduler.interpreter, this.#collectRunFiles(), -1,
            PythonLibraryManager.getLibraryModules(), this.main, undefined, testRun);
        runtime.userLibraries = this.#userLibraryFiles();
        runtime.attach(thread);
        return runtime;
    }

    // ----------------- diagnostics of the language server ---------------------------------

    #onDiagnostics(file: CompilerFile, diagnostics: LspDiagnostic[]) {
        const module = this.#moduleManager.getModule(file);
        if (!module) return;

        const text = file.getText();
        module.errors = diagnostics
            .filter(d => (d.severity ?? 1) <= 3)
            .filter(d => !(d.code == "reportUnusedExpression" && PythonCompiler.#isLastStatement(text, d.range)))
            .map(d => ({
                id: d.code !== undefined ? String(d.code) : "python",
                level: PythonCompiler.#toErrorLevel(d.severity),
                message: d.message,
                range: PythonCompiler.lspRangeToRange(d.range)
            }));

        if (file instanceof GUIFile && file.hasMonacoModel()) {
            this.errorMarker?.markErrorsOfModule(module);
        }

        // error list and error counts: only once for a bunch of diagnostics
        clearTimeout(this.#errorDisplayTimer);
        this.#errorDisplayTimer = setTimeout(() => this.main?.refreshErrorDisplay(), 100);
    }

    /**
     * The value of an expression at the end of a program is printed (see _compile in ide_runner.py), so it isn't
     * unused.
     * @returns true if range is a top level statement followed only by blank lines and comments
     */
    static #isLastStatement(text: string, range: LspRange): boolean {
        if (range.start.character != 0) return false;
        const lines = text.split(/\r\n|\r|\n/);
        const rest = [(lines[range.end.line] ?? "").substring(range.end.character), ...lines.slice(range.end.line + 1)];
        return rest.every(line => /^\s*(#.*)?$/.test(line));
    }

    static #toErrorLevel(severity: number | undefined): ErrorLevel {
        switch (severity) {
            case 2: return "warning";
            case 3:
            case 4: return "info";
            default: return "error";
        }
    }

    static lspRangeToRange(range: LspRange): IRange {
        const result = {
            startLineNumber: range.start.line + 1,
            startColumn: range.start.character + 1,
            endLineNumber: range.end.line + 1,
            endColumn: range.end.character + 1
        };
        if (result.startLineNumber == result.endLineNumber && result.endColumn <= result.startColumn) {
            result.endColumn = result.startColumn + 1;
        }
        return result;
    }

}
