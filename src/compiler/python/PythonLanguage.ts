import * as monaco from 'monaco-editor';
import type { Dialog } from "../../client/main/gui/Dialog";
import type { Workspace } from "../../client/workspace/Workspace";
import { DOM } from "../../tools/DOM";
import { DebuggerType } from "../common/debugger/Debugger";
import { IMain } from "../common/IMain";
import { ErrorMarker } from "../common/monacoproviders/ErrorMarker";
import { LibraryManager } from "../common/programminglanguage/LibraryManager";
import { ProgrammingLanguage } from "../common/programminglanguage/ProgrammingLanguage";
import { ProgrammingLanguageData } from "../common/programminglanguage/ProgrammingLanguageData";
import { PythonMessages } from "./language/PythonMessages";
import { PythonLibraryManager } from "./libraries/PythonLibraryManager";
import { PythonCompletionItemProvider } from "./monacoproviders/PythonCompletionItemProvider";
import { PythonHoverProvider, PythonSignatureHelpProvider } from "./monacoproviders/PythonHoverAndSignatureProviders";
import { PythonDefinitionProvider, PythonDocumentHighlightProvider, PythonReferenceProvider, PythonRenameProvider } from "./monacoproviders/PythonNavigationProviders";
import { PythonClassDiagramProvider } from "./classdiagram/PythonClassDiagramProvider";
import { PythonCompiler } from "./PythonCompiler";
import { PythonRepl } from "./repl/PythonRepl";
import { PythonHosts } from "./runtime/PythonHosts";
import { PythonWorkerHost } from "./runtime/PythonWorkerHost";
import { PytestTestFramework } from "./testrunner/PytestTestFramework";

/**
 * Python: programs are executed by pyodide in a web worker (see PythonRuntime), editor support comes from the
 * language server basedpyright (see PythonLanguageServer). Both are loaded only when a python workspace is
 * opened.
 */
export class PythonLanguage extends ProgrammingLanguage {

    private static instance: PythonLanguage;

    private libraryManager: PythonLibraryManager = new PythonLibraryManager();

    private constructor() {
        super(ProgrammingLanguageData.Python.name, ProgrammingLanguageData.Python.fileEndingWithOutDot, ProgrammingLanguageData.Python.monacoLanguageSelector);
        PythonHosts.setFactory(() => new PythonWorkerHost());
        this.registerProviders();
    }

    static getInstance(): PythonLanguage {
        if (!PythonLanguage.instance) {
            PythonLanguage.instance = new PythonLanguage();
        }
        return PythonLanguage.instance;
    }

    public registerMain(main: IMain, errorMarker: ErrorMarker) {
        const compiler = new PythonCompiler(main, errorMarker);
        this.registerCompiler(main, compiler);
        this.registerRepl(main, new PythonRepl(main, compiler));
        this.registerTestFramework(main, new PytestTestFramework(main, compiler));
        this.registerClassDiagramProvider(main, new PythonClassDiagramProvider(compiler));
        this.registerSettings(main, main.getSettings());
    }

    private registerProviders() {
        const selector = this.monacoLanguageSelector;
        monaco.languages.registerCompletionItemProvider(selector, new PythonCompletionItemProvider(this));
        monaco.languages.registerHoverProvider(selector, new PythonHoverProvider(this));
        monaco.languages.registerSignatureHelpProvider(selector, new PythonSignatureHelpProvider(this));
        monaco.languages.registerDefinitionProvider(selector, new PythonDefinitionProvider(this));
        monaco.languages.registerReferenceProvider(selector, new PythonReferenceProvider(this));
        monaco.languages.registerDocumentHighlightProvider(selector, new PythonDocumentHighlightProvider(this));
        monaco.languages.registerRenameProvider(selector, new PythonRenameProvider(this));
    }

    public enable(main: IMain) {
        const bottomDiv = main.getBottomDiv();
        if (bottomDiv) {
            // tests: see PytestTestFramework
            bottomDiv.jUnitTab?.setVisible(true);
            bottomDiv.disassemblerTab?.setVisible(false);
        }

        const rightDiv = main.getRightDiv();
        if (rightDiv) {
            rightDiv.memoryTab?.setVisible(false);
        }

        main.getInterpreter().showTriangleAtProgramPointer = true;

        setTimeout(() => {
            main.getActionManager().setVisible("interpreter.stepOver", true);
            main.getActionManager().setVisible("interpreter.stepInto", true);
            main.getActionManager().setVisible("interpreter.stepOut", true);
            main.getActionManager().setVisible("interpreter.restart", true);
            main.getActionManager().setVisible("interpreter.startTests", true);
        }, 800);

        (<PythonCompiler>this.getCompiler(main)).enableLanguageServer();

        // load pyodide in the background so that the first program starts quickly (only once per page: all IDE
        // instances share the engine)
        setTimeout(() => {
            if (main.getCurrentProgrammingLanguage() == this) {
                PythonHosts.getHost()?.ensureReady().catch(() => { });
            }
        }, 1500);
    }

    public disable(main: IMain) {
        (<PythonCompiler>this.getCompiler(main)).disableLanguageServer();
    }

    public beforeWorkspaceChange(main: IMain) {
    }

    getLibraryManager(): LibraryManager {
        return this.libraryManager;
    }

    public getDebuggerType(): DebuggerType {
        return "python";
    }

    /**
     * Libraries needn't be activated (the engine loads the libraries a program imports), so the dialog only lists
     * them.
     */
    public setupWorkspaceSettings(dialog: Dialog, main: IMain, languageSpecificDiv: HTMLDivElement, workspace: Workspace) {
        DOM.makeDiv(languageSpecificDiv, "dialog-subheading", "languagesettings").textContent = PythonMessages.librariesHeading();
        const names = this.libraryManager.getLibrariesData().map(library => library.identifier).join(", ");
        DOM.makeDiv(languageSpecificDiv).textContent = PythonMessages.librariesAreLoadedAutomatically(names);
    }

    public retrieveWorkspaceSettings(main: IMain, languageSpecificDiv: HTMLDivElement, workspace: Workspace): boolean {
        return false;
    }

}
