import jQuery from 'jquery';
import { BreakpointManager } from '../../compiler/common/BreakpointManager.js';
import { Compiler } from '../../compiler/common/Compiler.js';
// evaluated early (as before the debugger views were created by DebuggerFactory): the java types have an import cycle
import '../../compiler/java/debugger/JavaDebugger.js';
import { Executable } from '../../compiler/common/Executable.js';
import { ActionManager } from '../../compiler/common/interpreter/ActionManager.js';
import { GraphicsManager } from '../../compiler/common/interpreter/GraphicsManager.js';
import { Interpreter } from '../../compiler/common/interpreter/Interpreter.js';
import { KeyboardManager } from '../../compiler/common/interpreter/KeyboardManager.js';
import { ProgrammingLanguage } from '../../compiler/common/programminglanguage/ProgrammingLanguage.js';
import { EditorOpenerProvider } from '../../compiler/common/monacoproviders/EditorOpenerProvider.js';
import { ErrorMarker } from '../../compiler/common/monacoproviders/ErrorMarker.js';
import { ProgramPointerManager } from '../../compiler/common/monacoproviders/ProgramPointerManager.js';
import { IRange, Range } from '../../compiler/common/range/Range.js';
import { checkIfMousePresent, findGetParameter } from "../../tools/HtmlTools.js";
import { ClassData, UserData, WorkspaceData, Workspaces, type GuiState } from "../communication/Data.js";
import { NetworkManager } from "../communication/NetworkManager.js";
import { PushClientManager } from '../communication/pushclient/PushClientManager.js';
import { SynchronizationManager } from "../repository/synchronize/RepositorySynchronizationManager.js";
import { RepositoryCheckoutManager } from "../repository/update/RepositoryCheckoutManager.js";
import { RepositoryCreateManager } from "../repository/update/RepositoryCreateManager.js";
import { RepositorySettingsManager } from "../repository/update/RepositorySettingsManager.js";
import { RepositoryManager } from "../repository/RepositoryManager.js";
import { SpriteManager } from "../spritemanager/gui/SpriteManager.js";
import { GUIFile } from '../workspace/File.js';
import { InconsistencyFixer } from "../workspace/InconsistencyFixer.js";
import { Workspace } from "../workspace/Workspace.js";
import { BottomDiv } from "./gui/BottomDiv.js";
import { Editor } from "./gui/Editor.js";
import { FileManager } from './gui/FileManager.js';
import { Helper } from "./gui/Helper.js";
import { InputManager } from './gui/InputManager.js';
import { MainMenu } from "./gui/MainMenu.js";
import { PrintManager } from './gui/PrintManager.js';
import { ProgramControlButtons } from './gui/ProgramControlButtons.js';
import { ProjectExplorer } from "./gui/ProjectExplorer.js";
import { RightDiv } from "./gui/RightDiv.js";
import { Sliders } from "./gui/Sliders.js";
import { TeacherExplorer } from "./gui/TeacherExplorer.js";
import { ThemeManager } from "./gui/ThemeManager.js";
import { ViewModeController } from "./gui/ViewModeController.js";
import { WindowStateManager } from "./gui/WindowStateManager.js";
import { Login } from "./Login.js";
import { MainBase } from "./MainBase.js";
import { PruefungManagerForStudents } from './pruefung/PruefungManagerForStudents.js';
import { CompilerFile } from '../../compiler/common/module/CompilerFile.js';
import { Disassembler } from '../../compiler/common/disassembler/Disassembler.js';
import { TestRunner } from '../../compiler/common/testrunner/TestRunner.js';
import { ExceptionMarker } from '../../compiler/common/interpreter/ExceptionMarker.js';
import { IPosition } from '../../compiler/common/range/Position.js';
import * as monaco from 'monaco-editor'
import { LanguageManager } from '../../tools/language/LanguageManager.js';
import { Settings } from '../settings/Settings.js';
import { TabletConsoleLog } from '../../tools/TabletConsoleLog.js';
import { ProgrammingLanguageManager } from '../../compiler/common/programminglanguage/ProgrammingLanguageManager.js';
import { Repl } from '../../compiler/common/repl/Repl.js';
import { Debugger } from '../../compiler/common/debugger/Debugger.js';
import { createDebugger } from './gui/DebuggerFactory.js';
import type { DebuggerTabs } from '../../compiler/common/debugger/visual/DebuggerTabs.js';
import { ClientUserLibraryManager } from "../userlibraries/ClientUserLibraryManager.js";
import { WorkspaceExporter } from "../workspace/WorkspaceImporterExporter.js";


export class Main implements MainBase {

    repositoryOn: boolean = true;
    workspaceList: Workspace[] = [];
    workspacesOwnerId: number;

    // monaco_editor: monaco.editor.IStandaloneCodeEditor;
    editor: Editor;
    currentWorkspace: Workspace;
    projectExplorer: ProjectExplorer;
    userLibraryManager: ClientUserLibraryManager;
    teacherExplorer: TeacherExplorer;
    networkManager: NetworkManager;
    actionManager: ActionManager;
    mainMenu: MainMenu;

    synchronizationManager: SynchronizationManager;
    repositoryCreateManager: RepositoryCreateManager;
    repositoryUpdateManager: RepositorySettingsManager;
    repositoryCheckoutManager: RepositoryCheckoutManager;
    repositoryManager: RepositoryManager;

    pruefungManagerForStudents: PruefungManagerForStudents;

    spriteManager: SpriteManager;

    windowStateManager: WindowStateManager = new WindowStateManager(this);

    login: Login;

    debugger: Debugger;
    /** tabs "Symbolic" and "Visualized" around the debugger view (java and python) */
    debuggerTabs?: DebuggerTabs;

    disassembler: Disassembler;
    testRunner: TestRunner;

    bottomDiv: BottomDiv;

    user: UserData;
    gui_state_dirty: boolean = false;

    themeManager: ThemeManager;

    rightDiv: RightDiv;
    programControlButtons: ProgramControlButtons;

    debounceDiagramDrawing: any;

    viewModeController: ViewModeController;

    languagemanager: LanguageManager;

    language: ProgrammingLanguage;
    interpreter: Interpreter;

    settings: Settings;
    debuggerDiv: HTMLDivElement;

    guiState: GuiState;

    isProduction: boolean = false;

    /** neither teacher nor admin nor school admin: protected files are protected from this user */
    isStudent(): boolean {
        return !(this.user?.is_teacher || this.user?.is_admin || this.user?.is_schooladmin);
    }

    showFile(file?: CompilerFile): void {
        if (!file || !(file instanceof GUIFile)) return;
        this.projectExplorer.setFileActive(<GUIFile>file);
    }

    getDisassembler(): Disassembler | undefined {
        return this.disassembler;
    }

    getTestRunner(): TestRunner | undefined {
        return this.testRunner;
    }

    addWorkspace(ws: Workspace): void {
        this.workspaceList.push(ws);
    }

    getInterpreter(): Interpreter {
        return this.interpreter;
    }

    getCurrentProgrammingLanguage(): ProgrammingLanguage {
        return this.language;
    }

    getCompiler(): Compiler {
        return this.language.getCompiler(this);
    }

    getRepl(): Repl {
        return this.language?.getRepl(this);
    }

    getMainEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.editor.editor;
    }

    getReplEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.bottomDiv.console.editor;
    }

    isEmbedded(): boolean { return false; }

    getDebugger(): Debugger {
        return this.debugger;
    }

    getRightDiv(): RightDiv {
        return this.rightDiv;
    }

    getBottomDiv(): BottomDiv {
        return this.bottomDiv;
    }

    getThemeManager(): ThemeManager {
        return this.themeManager;
    }

    getActionManager(): ActionManager {
        return this.actionManager;
    }

    setFileActive(file: GUIFile) {
        this.projectExplorer.setFileActive(file);
    }

    getSettings(): Settings {
        return this.settings;
    }

    startupBeforeLogin() {

        checkIfMousePresent();

        this.languagemanager = new LanguageManager(this, document.body);

        this.login = new Login(this);

        // let singleUseToken: string | undefined = getCookieValue("singleUseToken");
        let singleUseToken: string | undefined = findGetParameter("singleUseToken");
        let loggedInWithVidis: boolean = findGetParameter("vidis") == "true";

        if (singleUseToken) {
            this.login.initGUI();
            this.login.loginWithVidisOrAutoLogin(singleUseToken, loggedInWithVidis);
        } else {
            this.login.initGUI();
        }

    }

    startupAfterLogin() {

        this.actionManager = new ActionManager(null);
        this.actionManager.init();

        this.mainMenu = new MainMenu(this);
        this.userLibraryManager = new ClientUserLibraryManager(this);
        WorkspaceExporter.userLibraryManager = this.userLibraryManager;
        this.projectExplorer = new ProjectExplorer(this, jQuery('#leftpanel>.jo_projectexplorer'));
        this.projectExplorer.initGUI();

        this.bottomDiv = new BottomDiv(this, jQuery('#bottomdiv-outer>.jo_bottomdiv-inner'), true, true, true, false);

        this.networkManager = new NetworkManager(this, this.bottomDiv.$updateTimer);

        this.rightDiv = new RightDiv(this, document.body, true, true);
        this.rightDiv.initGUI();

        //@ts-ignore
        window.UZIP = null; // needed by UPNG

        this.viewModeController = new ViewModeController(jQuery("#view-mode"), this);

        this.editor = new Editor(this, true, false);
        this.editor.initGUI(jQuery('#editor'));

        let that = this;
        jQuery(window).on('resize', (event) => {
            jQuery('#bottomdiv-outer').css('height', '150px');
            jQuery('#editor').css('height', (window.innerHeight - 150 - 30 - 2) + "px");
            that.editor.editor.layout();
            jQuery('#editor').css('height', "");

        });

        jQuery(window).trigger('resize');

        this.themeManager = new ThemeManager(jQuery('.joeCssFence')[0]);
        this.themeManager.switchTheme("dark");

        let breakpointManager = new BreakpointManager(this);
        this.debuggerDiv = <HTMLDivElement>jQuery('#leftpanel>.jo_debugger')[0];
        let inputManager = new InputManager(jQuery('#rightdiv-inner .jo_run'), this);
        let printManager = new PrintManager(jQuery('#rightdiv-inner .jo_run'), this);
        let fileManager = new FileManager(this);
        let graphicsManager = new GraphicsManager(jQuery('#rightdiv-inner .jo_graphics')[0], <HTMLDivElement>jQuery('#rightdiv-inner .jo_coordinates')[0]);
        let keyboardManager = new KeyboardManager(jQuery(window), this);
        let programPointerManager = new ProgramPointerManager(this);
        let exceptionMarker = new ExceptionMarker(this);

        this.interpreter = new Interpreter({
            printManager, graphicsManager, keyboardManager, breakpointManager, programPointerManager, inputManager,
            fileManager, exceptionMarker, actionManager: this.actionManager, main: this
        });

        let errorMarker = new ErrorMarker();

        /**
         * Compiler and Repl are fields of language!
        */
        ProgrammingLanguageManager.getInstance().registerMain(this, errorMarker);

        this.testRunner = new TestRunner(this, this.bottomDiv.jUnitTab.bodyDiv);

        this.disassembler = new Disassembler(this.bottomDiv.disassemblerTab.bodyDiv, this);

        this.programControlButtons = new ProgramControlButtons(jQuery('#controls'), this.interpreter, this.actionManager);

        new EditorOpenerProvider(this);

        this.getMainEditor().updateOptions({ readOnly: true });

        this.bottomDiv.initGUI();

        if (this.repositoryOn) {
            this.synchronizationManager = new SynchronizationManager(this);
            // this.synchronizationManager.initGUI();
            this.repositoryCreateManager = new RepositoryCreateManager(this);
            this.repositoryCreateManager.initGUI();
            this.repositoryUpdateManager = new RepositorySettingsManager(this);
            this.repositoryUpdateManager.initGUI();
            this.repositoryCheckoutManager = new RepositoryCheckoutManager(this);
            this.repositoryCheckoutManager.initGUI();
            this.repositoryManager = new RepositoryManager(this, this.repositoryUpdateManager, this.repositoryCheckoutManager);
            this.repositoryManager.initGUI();

        }

        this.spriteManager = new SpriteManager(this);

        setTimeout(() => {
            this.getMainEditor().layout();

            let sliders = new Sliders(this);
            sliders.initSliders();
            this.viewModeController.registerSliders(sliders);

            //            this.viewModeController = new ViewModeController(jQuery("#view-mode"), sliders, this);

        }, 200);

        // pagehide is more reliable than unload (mobile, bfcache); unload stays as fallback. Both are guarded to run only once.
        let leavingPageHandled = false;
        let handleLeavingPage = () => {
            if (leavingPageHandled) return;

            if (navigator.sendBeacon && that.user != null) {
                leavingPageHandled = true;
                // Not awaited on purpose: the beacon is queued synchronously, anything after an await might not run anymore.
                that.networkManager.sendUpdatesAsync(false, true);
                that.interpreter.eventManager.fire("resetRuntime");

                PushClientManager.getInstance().close();
            }
        };

        window.addEventListener('pagehide', handleLeavingPage);
        jQuery(window).on('unload', handleLeavingPage);

        // The session has been ended by the beacon, so a page restored from the bfcache needs a fresh login.
        window.addEventListener('pageshow', (event) => {
            if (event.persisted) location.reload();
        });


        TabletConsoleLog.registerProvider((message) => { printManager.print(message, false, 0x5050ff) });

        this.switchProgrammingLanguage(this.getCurrentWorkspace()?.settings.language || "Java");


    }

    initTeacherExplorer(classdata: ClassData[]) {
        if (this.teacherExplorer != null) {
            this.teacherExplorer.removePanels();
        }
        this.teacherExplorer = new TeacherExplorer(this, classdata);
        this.teacherExplorer.initGUI();
    }

    onCompilationFinishedWithNewExecutable(executable: Executable | undefined): void {

        if(this.settings.getValue("editor.stopRunningProgramOnWhenEditingSourcecode") == "yes" ||
            this.interpreter.isRunningOrPaused() == false){
            // this is the only time-critical task:
            this.interpreter.setExecutable(executable);
        }

        // this can wait => give the main thread time to do its chores:
        setTimeout(() => {
            this.refreshErrorDisplay();
            this.drawClassDiagrams(!this.rightDiv.isClassDiagramActive());
        this.rightDiv?.outlineTab?.scheduleUpdate();
        }, 20);

    }

    refreshErrorDisplay(): void {
        if (!this.currentWorkspace) return;
        let errors = this.bottomDiv?.errorManager?.showErrors(this.currentWorkspace);
        this.projectExplorer.renderErrorCount(this.currentWorkspace, errors);
    }


    drawClassDiagrams(onlyUpdateIdentifiers: boolean) {
        clearTimeout(this.debounceDiagramDrawing);
        this.debounceDiagramDrawing = setTimeout(() => {
            this.rightDiv?.classDiagram?.drawDiagram(this.currentWorkspace, onlyUpdateIdentifiers);
        }, 500);
    }

    removeWorkspace(w: Workspace) {
        this.workspaceList.splice(this.workspaceList.indexOf(w), 1);
    }

    restoreWorkspaces(workspaces: Workspaces, fixInconsistencies: boolean) {

        this.workspaceList = [];
        this.currentWorkspace = null;
        // this.monaco.setModel(monaco.editor.createModel("Keine Datei vorhanden." , "text"));
        this.getMainEditor().updateOptions({ readOnly: true });

        for (let ws of workspaces.workspaces) {

            let workspace: Workspace = Workspace.restoreFromData(ws, this);
            this.workspaceList.push(workspace);
            if (ws.id == this.user.currentWorkspace_id) {
                this.currentWorkspace = workspace;
            }
        }

        /**
         * Find inconsistencies and fix them
         */
        if (fixInconsistencies) {
            new InconsistencyFixer().start(this.workspaceList, this.networkManager, this);
        }

        this.projectExplorer.renderWorkspaces(this.workspaceList);

        if (this.currentWorkspace == null && this.workspaceList.length > 0) {
            this.currentWorkspace = this.workspaceList[0];
        }

        if (this.currentWorkspace != null) {
            this.projectExplorer.setWorkspaceActive(this.currentWorkspace, true);
        } else {
            this.projectExplorer.setFileActive(null);
        }

        if (this.workspaceList.length == 0) {

            Helper.showHelper("newWorkspaceHelper", this, jQuery(this.projectExplorer.workspaceTreeview.addFolderButton.parent));

        }

        if (!this.guiState.helperHistory?.folderButtonDone && this.projectExplorer.workspaceTreeview.size(true) > 5) {

            Helper.showHelper("folderButton", this, jQuery(this.projectExplorer.workspaceTreeview.addFolderButton.parent));

        } else
            if (Math.random() < 0.9) {
                Helper.showHelper("spritesheetHelper", this);
            }



    }

    restoreWorkspaceFromData(workspaceData: WorkspaceData): Workspace {
        return Workspace.restoreFromData(workspaceData, this);
    }

    getCurrentWorkspace(): Workspace {
        return this.currentWorkspace;
    }

    adjustWidthToWorld(): void {
        this.rightDiv.adjustWidthToWorld();
    }

    showJUnitDiv() {
        this.bottomDiv.showJunitTab();
    }

    showProgramPosition(file?: CompilerFile, positionOrRange?: IPosition | IRange, setCursor: boolean = true) {
        if (file?.isHiddenFromUser()) return;
        this.showFile(file);
        if (!positionOrRange) return;
        if (positionOrRange["startLineNumber"]) positionOrRange = Range.getStartPosition(<IRange>positionOrRange);
        if (setCursor) this.getMainEditor().setPosition(<IPosition>positionOrRange)
        this.getMainEditor().revealPositionInCenterIfOutsideViewport(<IPosition>positionOrRange);
        // only if the user wants to go to this position (link clicked). The program pointer is shown many times
        // per second at low speed and must not take the keyboard focus away from the output area.
        if (setCursor) this.getMainEditor().focus();
    }

    markFilesAsStartable(files: GUIFile[], active: boolean) {
        this.projectExplorer.markFilesAsStartable(files, active);
    }

    onStartFileClicked(file: GUIFile) {
        this.interpreter.startWhenCompiled(file);
    }

    hideDebugger(): void {
        this.debugger.hide();
        this.debuggerTabs?.hide();
        // the debugger view lies inside the tabs, so it doesn't hide this div (it covers the project explorer)
        this.debuggerDiv.style.display = "none";
        this.projectExplorer.show();
    }

    showDebugger(): void {
        this.debuggerDiv.style.display = "";
        this.debuggerTabs?.show();
        this.debugger.show();
        this.projectExplorer.hide();
    }

    switchProgrammingLanguage(languageName: string) {
        let language = ProgrammingLanguageManager.getInstance().getLanguageByName(languageName);
        if (language == this.language) return;
        this.language?.getCompiler(this)?.eventManager.off(this.onCompilationFinishedWithNewExecutable);
        this.language?.getCompiler(this)?.eventManager.off(this.onCompilationFinished);
        this.language?.disable(this);
        this.language = language;
        this.language.enable(this);
        this.bottomDiv?.console?.adaptToRepl(this.getRepl());
        this.rightDiv?.adaptClassDiagramToLanguage(this.language);

        this.getCompiler()?.eventManager?.on('compilationFinishedWithNewExecutable', this.onCompilationFinishedWithNewExecutable, this);
        this.getCompiler()?.eventManager?.on('compilationFinished', this.onCompilationFinished, this);

        
        this.debugger?.remove();
        this.debuggerTabs?.remove();
        this.debuggerDiv.innerHTML = "";
        // java and python: tabs "Symbolic" and "Visualized" (visual debugger)
        let created = createDebugger(this, this.debuggerDiv, !this.isEmbedded(), this.language);
        this.debugger = created.debugger;
        this.debuggerTabs = created.tabs;

        this.debugger.hide();
        this.debuggerDiv.style.display = "none";

    }

    onCompilationFinished() {
        this.getInterpreter()?.onFileSelected();
    }

    async setHorizontalSliderPosition(fraction: number): Promise<void> {
        let sliders = await this.viewModeController.getSliders();
        sliders.setSliderRightPosition(fraction);
    }
}

