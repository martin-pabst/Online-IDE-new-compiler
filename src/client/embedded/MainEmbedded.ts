import jQuery from "jquery";
import * as monaco from 'monaco-editor';
import * as PIXI from 'pixi.js';
import { AssemblyLanguageDebugger } from "../../compiler/assembly/debugger/AssemblyLanguageDebugger.js";
import { PythonDebugger } from "../../compiler/python/debugger/PythonDebugger.js";
import { BreakpointManager } from "../../compiler/common/BreakpointManager.js";
import { Compiler } from "../../compiler/common/Compiler.js";
import { Debugger } from "../../compiler/common/debugger/Debugger.js";
import { Disassembler } from "../../compiler/common/disassembler/Disassembler.js";
import { TestRunner } from "../../compiler/common/testrunner/TestRunner.js";
import { Executable } from "../../compiler/common/Executable.js";
import { ActionManager } from "../../compiler/common/interpreter/ActionManager.js";
import { ExceptionMarker } from "../../compiler/common/interpreter/ExceptionMarker.js";
import { GraphicsManager } from "../../compiler/common/interpreter/GraphicsManager.js";
import { Interpreter } from "../../compiler/common/interpreter/Interpreter.js";
import { KeyboardManager } from "../../compiler/common/interpreter/KeyboardManager.js";
import { CompilerFile } from "../../compiler/common/module/CompilerFile.js";
import { CompilerWorkspace } from "../../compiler/common/module/CompilerWorkspace.js";
import { EditorOpenerProvider } from "../../compiler/common/monacoproviders/EditorOpenerProvider.js";
import { ErrorMarker } from "../../compiler/common/monacoproviders/ErrorMarker.js";
import { ProgramPointerManager } from "../../compiler/common/monacoproviders/ProgramPointerManager.js";
import { ProgrammingLanguage } from "../../compiler/common/programminglanguage/ProgrammingLanguage.js";
import { ProgrammingLanguageManager } from "../../compiler/common/programminglanguage/ProgrammingLanguageManager.js";
import { IPosition } from "../../compiler/common/range/Position.js";
import { IRange, Range } from "../../compiler/common/range/Range.js";
import { Repl } from "../../compiler/common/repl/Repl.js";
import { JavaDebugger } from "../../compiler/java/debugger/JavaDebugger.js";
import { base64ToBytes } from "../../tools/Base64.js";
import { Slider } from "../../tools/components/Slider.js";
import { downloadFile, findGetParameter, makeTabs, openContextMenu } from "../../tools/HtmlTools.js";
import { Tab } from "../../tools/TabManager.js";
import { BottomDiv } from "../main/gui/BottomDiv.js";
import { Editor } from "../main/gui/Editor.js";
import { FileManager } from "../main/gui/FileManager.js";
import { InputManager } from "../main/gui/InputManager.js";
import { PrintManager } from "../main/gui/PrintManager.js";
import { ProgramControlButtons } from "../main/gui/ProgramControlButtons.js";
import { RightDiv } from "../main/gui/RightDiv.js";
import { ThemeManager, type ThemeName } from "../main/gui/ThemeManager.js";
import { LoginMessages } from "../main/language/MainLanguage.js";
import { MainBase } from "../main/MainBase.js";
import { Settings } from "../settings/Settings.js";
import { SettingValues } from "../settings/SettingsMetadata.js";
import { SpritesheetData } from "../spritemanager/SpritesheetData.js";
import { GUIFile } from "../workspace/File.js";
import { Workspace } from "../workspace/Workspace.js";
import { ExportedWorkspace, WorkspaceExporter } from "../workspace/WorkspaceImporterExporter.js";
import { exportProjectZip, fetchProjectAssets, importProjectZip, isProjectZipName, isScratchProject, projectPath, projectZipBaseName, referencedAssetPaths, STUDIO_EXTENSION, workspacePaths } from '../workspace/PortableProject';
import { requestedAssetPaths, resolveAssetUrl, setAssetBase } from '../../compiler/java/runtime/graphics/scratch/ScratchAssetUrls';
import { configFromURLParameters, sharedWorkspaceIdFromURL } from "./EmbeddedURLConfig.js";
import { showURLParametersPanel } from "./EmbeddedURLParametersPanel.js";
import { showExportDialog } from "./EmbeddedExportDialog.js";
import { showLibrariesDialog } from "./EmbeddedLibrariesDialog.js";
import { EmbeddedMessages } from "./EmbeddedMessages.js";
import { EmbeddedFileExplorer } from "./EmbeddedFileExplorer.js";
import { followPageTheme, PageTheme, pageTheme } from "./PageTheme.js";
import { EmbeddedFullpageController } from "./EmbeddedFullpageController.js";
import { EmbeddedIndexedDB } from "./EmbeddedIndexedDB.js";
import { OnlineIDEAccessImpl, type OnRunExitListener } from "./EmbeddedInterface.js";
import { JOScript } from "./EmbeddedStarter.js";
import { SecureJSON } from "../../tools/SecureJSON.js";
import { isAssetFile } from "../workspace/AssetFile.js";
import type { IThrowable } from "../../compiler/common/interpreter/ThrowableType.js";

/**
 * Configuration options for the Java Online IDE in embedded mode.
 * https://learnj.de/doku.php?id=onlineide:integration:start#bedeutung_der_konfigurationsparameter
 */
export type JavaOnlineConfig = {
    withFileList?: boolean,
    withPCode?: boolean,
    withConsole?: boolean,
    withErrorList?: boolean,
    withBottomPanel?: boolean,
    withClassDiagram?: boolean,
    speed?: number | "max",
    id?: string,
    hideStartPanel?: boolean,
    hideEditor?: boolean,
    libraries?: string[],
    jsonFilename?: string,
    spritesheetURL?: string,
    enableFileAccess?: boolean,
    enableRunExitStatusAccess?: boolean,
    settings?: SettingValues,
    workspaceURLParameterName?: string,
    cacheUserEdits?: boolean,

    /**
     * Take the configuration from the page's URL as well (see EmbeddedURLConfig).
     * A parameter in the URL wins over the same option in this attribute, which is
     * what makes a playground link able to say which libraries it wants.
     *
     * Off unless asked for: a page that hosts several IDEs of its own configures
     * each of them itself and should not have them all change under a stray
     * query parameter.
     */
    urlConfig?: boolean,

    /**
     * Base URL of a json store (https://json.openpatch.org) to share workspaces
     * through. Given one, the IDE grows a share button that uploads the workspace
     * and hands back a link, and it opens `#json=<id>` links on startup.
     */
    jsonStore?: string,

    programmingLanguage?: string,

    /**
     * Width of the output panel next to the editor, as CSS ("50%", "520px").
     * Left out it is 300px, which shrinks a large Scratch stage (say 768x432)
     * to a size where pixel art and text are hard to make out. The reader can
     * still drag the slider; in the narrow layout the panel sits below the
     * editor and this does not apply.
     */
    outputWidth?: string,

    /**
     * Where a program's relative paths start, e.g. `addCostume("held",
     * "assets/held.png")`: a URL standing in for the project folder, so the same
     * program runs with an `assets` folder next to it on the desktop and here.
     * Left out, relative paths start from the page.
     */
    assetBaseUrl?: string,

    /**
     * Files next to the page a program may load, as paths from `assetBaseUrl`
     * ("assets/actor/held.png"). The file list shows them in their folders,
     * read-only, and the project export takes all of them along, not just the
     * ones the program names. Nothing is downloaded until it is opened or
     * exported, so a folder of a thousand pictures costs the page nothing.
     */
    assetFiles?: string[],

    /**
     * The id of an element on the page whose text is a JSON array of such
     * paths. A page with many IDEs sharing one folder (Hyperbook) writes the
     * list once instead of into every IDE's configuration.
     */
    assetFilesFrom?: string,

    /**
     * "dark", "light" or "auto" — the same two themes the full IDE offers under
     * Einstellungen, or whichever of them the operating system/browser prefers
     * when the IDE starts.
     *
     * Left out, the IDE takes the theme from the page: a hyperbook has a
     * `<dark-mode-toggle>` its reader can flip, and the IDE follows it, live
     * (see PageTheme.ts). A page without such a toggle says nothing about its
     * colours, and the IDE stays dark, as embedded IDEs have always been.
     *
     * Everything but the editor is themed through CSS custom properties set on
     * this IDE's own div, so two embedded IDEs on one page can differ. Monaco's
     * own theme is global to the page, though, so the first embedded IDE on the
     * page determines the theme of all code editors (see ThemeManager).
     */
    theme?: ThemeName | "auto",

}

export class MainEmbedded implements MainBase {

    config: JavaOnlineConfig;

    /** Set when the files came out of a `#json=` link rather than out of the page. */
    loadedSharedWorkspace: boolean = false;

    /** Owns this IDE's colours; see the `theme` config option. */
    themeManager: ThemeManager;
    /** True while no theme was configured, so the page's toggle decides. */
    private themeFollowsPage: boolean = false;

    editor: Editor;

    currentWorkspace: Workspace;
    actionManager: ActionManager;

    language: ProgrammingLanguage;

    interpreter: Interpreter;
    $runDiv: JQuery<HTMLElement>;

    debugger: Debugger;
    $debuggerDiv: JQuery<HTMLElement>;
    $alternativeDebuggerDiv: JQuery<HTMLElement>;

    bottomDiv: BottomDiv;
    $filesDiv: JQuery<HTMLDivElement>
    ListDiv: JQuery<HTMLElement>;
    disassembler?: Disassembler;
    testRunner?: TestRunner;

    $hintDiv: JQuery<HTMLElement>;
    $monacoDiv: JQuery<HTMLElement>;
    $resetButton: JQuery<HTMLElement>;

    rightDiv: RightDiv;
    $rightDivInner: JQuery<HTMLElement>;

    fileExplorer: EmbeddedFileExplorer;

    debounceDiagramDrawing: any;

    indexedDB: EmbeddedIndexedDB;

    programControlButtons: ProgramControlButtons;

    breakpointManager: BreakpointManager;

    compileRunsAfterCodeReset: number = 0;

    settings: Settings;

    lastActiveFile?: GUIFile;

    horizontalSlider: Slider;
    verticalSlider: Slider;

    /**
     * Below this width (of the IDE, not of the window: it may sit in a narrow
     * column of a page on a big screen) there's no room for editor and output
     * side by side, so the output goes below the editor.
     */
    static readonly narrowLayoutMaxWidth = 640;
    isNarrowLayout: boolean = false;
    narrowLayoutSlider: Slider;
    private centerDiv: HTMLElement;
    private rightDivElement: HTMLElement;

    embeddedFullpageController: EmbeddedFullpageController;

    runExitListeners: OnRunExitListener[] = [];

    scriptListFromHtml: JOScript[] = [];
    private savedWorkspaceSnapshot = '';
    private workspaceSavePending = false;
    private loadedSpritesheetBase64?: string;


    constructor(private $outerDiv: JQuery<HTMLElement>) {

    }

    async init(scriptList: JOScript[]) {
        this.readConfig(this.$outerDiv);

        // after readConfig, because which theme this is comes out of the config;
        // before initGUI, so the elements it builds are never painted in the
        // wrong colours first
        this.themeManager = new ThemeManager(this.$outerDiv[0]);
        this.themeManager.switchTheme(this.getThemeNameFromConfig());
        if (this.themeFollowsPage) followPageTheme(theme => this.applyTheme(theme));

        this.initGUI(this.$outerDiv);

        this.scriptListFromHtml = await this.tryLoadingWorkspaceFromURL() || scriptList;

        await this.processScriptsComingFromHtml();

        this.currentWorkspace.setLibraries(this.getCompiler());

        await this.loadUserSpritesheet();
        if (!this.config.hideStartPanel) {
            this.indexedDB = new EmbeddedIndexedDB();
            await this.indexedDB.open();

            if (this.config.id != null) {
                await this.readScriptsFromIndexedDB();
                if (this.fileExplorer) {
                    this.getCompiler().setFiles(this.fileExplorer.getFiles());
                    this.fileExplorer.selectFirstFileIfPresent();
                }
                if (this.fileExplorer == null) {
                    let files = this.currentWorkspace.getFiles();
                    this.getCompiler().setFiles(files);
                    if (files.length > 0) {
                        this.setFileActive(files[0]);
                    }
                }

                this.readClassDiagram();

                this.getCompiler().triggerCompile();

            }

            if (this.config.enableFileAccess || this.config.enableRunExitStatusAccess) {
                //@ts-ignore
                window.online_ide_access = new OnlineIDEAccessImpl();
                OnlineIDEAccessImpl.registerIDE(this);
            }
        }

    }

    getThemeNameFromConfig(): ThemeName {
        let theme = this.config.theme;
        if (theme == null) return "dark";

        if (theme == "auto") {
            return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
        }

        if (ThemeManager.isThemeName(theme)) return theme;

        console.warn(`Online-IDE: Invalid value '${theme}' for configuration parameter theme. Valid values are 'dark', 'light' and 'auto'. Using theme 'dark'.`);
        return "dark";
    }

    isReadOnlyScript(identifier: string): boolean {
        return this.scriptListFromHtml.some(script => script.title === identifier && script.readOnly);
    }

    isHiddenScript(identifier: string): boolean {
        return this.scriptListFromHtml.some(script => script.title === identifier && script.hidden);
    }

    readClassDiagram() {
        if (!this.config.withClassDiagram) return;

        /*
         * In MainEmbedded.initGUI the classDiagram-Object is instantiated asynchronously to wait for
         * DOM-Construction first:
         * setTimeout(() => {
         *       this.classDiagram = new ClassDiagram(jQuery(this.classDiagramTab.bodyDiv), this.main);
         *   }, 100);
         * Therefore it can't be guaranteed that this object exists yet. The dirty solution is to wait for
         * it (see below).
         * 
         * TODO: Find a better way to create the classDiagram-object!
         */

        let f = () => {
            if (this.rightDiv?.classDiagram) {
                this.indexedDB.getScript(this.config.id + "-classDiagram", (serializedClassDiagram) => {
                    if (serializedClassDiagram != null) {
                        this.rightDiv.classDiagram.clear();
                        this.rightDiv.classDiagram.deserialize(JSON.parse(serializedClassDiagram));
                        this.drawClassDiagrams(false);
                    }
                })
            } else {
                setTimeout(() => {
                    f();
                }, 300);
            }
        }

        f();
    }

    async tryLoadingWorkspaceFromURL(): Promise<JOScript[] | undefined> {
        if (!this.config.workspaceURLParameterName) return;
        let url = findGetParameter(this.config.workspaceURLParameterName);
        if (!url) return;

        try {
            let response = await fetch(url);
            let workspaces = await response.json();
            if (!Array.isArray(workspaces)) workspaces = [workspaces];
            let exportedWorkspace: ExportedWorkspace = workspaces[0];
            let scriptList: JOScript[] = exportedWorkspace.modules.map(mo => ({
                title: mo.name,
                text: mo.text
            })
            );
            return scriptList;
        } catch (error) {
            console.log("Error retrieving or converting data from URL " + url + " to json.")
            console.error(error);
            return undefined;
        }
    }

    async processScriptsComingFromHtml() {

        this.fileExplorer?.removeAllFiles();

        await this.tryLoadingSharedWorkspace();

        this.initWorkspace(this.scriptListFromHtml);

        if (this.config.withFileList) {
            for (let file of this.currentWorkspace.getFiles()) {
                if (!file.hidden) this.fileExplorer.addFile(file);
            }
            this.fileExplorer.selectFirstFileIfPresent();
        } else {
            this.setFileActive(this.currentWorkspace.getFirstFile());
        }

        this.getCompiler().triggerCompile();

    }


    readConfig($div: JQuery<HTMLElement>) {
        let configJson: string | object = $div.data("java-online");
        if (configJson != null && typeof configJson == "string") {
            this.config = JSON.parse(configJson.split("'").join('"'));
        } else {
            this.config = configJson && typeof configJson === 'object' && !Array.isArray(configJson)
                ? { ...configJson } as JavaOnlineConfig : {};
        }

        // The URL is layered over the div's configuration, not under it: the div
        // states what the page wants by default, the link states what this reader
        // asked for. Only the options the URL actually names are touched.
        if (this.config.urlConfig) {
            Object.assign(this.config, configFromURLParameters());
        }

        if (typeof this.config.cacheUserEdits !== "boolean") {
            this.config.cacheUserEdits = true;
        }

        if (this.config.hideEditor == null) this.config.hideEditor = false;
        if (this.config.hideStartPanel == null) this.config.hideStartPanel = false;

        if (this.config.withBottomPanel == null) {
            this.config.withBottomPanel = this.config.withConsole || this.config.withPCode || this.config.withFileList || this.config.withErrorList;
        }

        if (this.config.hideEditor) {
            this.config.withBottomPanel = false;
            this.config.withClassDiagram = false;
            this.config.withFileList = false;
            this.config.withConsole = false;
            this.config.withPCode = false;
            this.config.withErrorList = false;
        }

        if (this.config.withBottomPanel) {
            if (this.config.withFileList == null) this.config.withFileList = true;
            if (this.config.withPCode == null) this.config.withPCode = true;
            if (this.config.withConsole == null) this.config.withConsole = true;
            if (this.config.withErrorList == null) this.config.withErrorList = true;
        }

        if (this.config.speed == null || (typeof this.config.speed === 'number' && this.config.speed < 0)) this.config.speed = "max";
        if (this.config.libraries == null) this.config.libraries = [];
        if (this.config.jsonFilename == null) this.config.jsonFilename = "workspace.json";

        // A theme named in the config wins; otherwise the page says which one it
        // is in and the IDE follows. A misspelt name counts as "not named" — that
        // leaves the IDE readable rather than half-styled.
        // "auto" asks the operating system/browser instead, once, at start-up.
        this.themeFollowsPage = this.config.theme != "light" && this.config.theme != "dark" && this.config.theme != "auto";
        if (this.themeFollowsPage) this.config.theme = pageTheme() ?? "dark";

    }

    /** Re-theme on the fly when the reader flips the page's dark-mode toggle. */
    private applyTheme(theme: PageTheme) {
        if (theme == this.config.theme) return;
        this.config.theme = theme;
        this.themeManager.switchTheme(theme);
    }

    setFileActive(file: GUIFile) {

        if (!file) return;

        if (this.lastActiveFile) {
            this.lastActiveFile.saveViewState(this.getMainEditor());
        }

        if (this.config.withFileList) {
            this.fileExplorer.markAsSelectedButDontInvokeCallback(file);
        }

        this.lastActiveFile = file;

        /**
         * WICHTIG: Die Reihenfolge der beiden Operationen ist extrem wichtig.
         * Falls das Model im readonly-Zustand gesetzt wird, funktioniert <Strg + .>
         * nicht und die Lightbulbs werden nicht angezeigt, selbst dann, wenn
         * später readonly = false gesetzt wird.
         */
        this.getMainEditor().updateOptions({
            readOnly: file.readOnly || false,
            lineNumbersMinChars: 4
        });

        try {
            this.editor.editor.setModel(file.getMonacoModel());
        } catch (e) {
            console.log("Caught!");
        }

        file.restoreViewState(this.getMainEditor());

        this.disassembler?.disassemble();

    }

    eraseDokuwikiSearchMarkup(text: string): string {
        return text.replace(/<span class="search\whit">(.*?)<\/span>/g, "$1");
    }

    async readScriptsFromIndexedDB(): Promise<void> {

        if (this.config.cacheUserEdits && !this.loadedSharedWorkspace) {
            const cached = await new Promise<string>(resolve => this.indexedDB.getScript(this.config.id + '-workspace', resolve));
            if (cached && await this.loadWorkspaceFromFile(new globalThis.File([cached], 'workspace.json'))) {
                this.savedWorkspaceSnapshot = cached;
                setInterval(() => this.saveScripts(), 1000);
                return;
            }
        }

        return new Promise<void>((resolve, reject) => {
            let files = this.currentWorkspace.getFiles();
            files.forEach(f => {
                if (!isAssetFile(f)) f.getMonacoModel();
                f.setSaved(true);
            })

            if (!this.config.cacheUserEdits) {
                resolve();
                return;
            }


            let that = this;

            this.indexedDB.getScript(this.config.id, (scriptListJSon) => {
                // A link that carries a workspace shows that workspace, not what this
                // browser last edited under the same id - from here on the edits are
                // cached again, so a reload keeps what the reader makes of it.
                if (scriptListJSon == null || that.loadedSharedWorkspace) {
                    setTimeout(() => {
                        setInterval(() => {
                            that.saveScripts();
                        }, 1000);
                    }, 2000);
                    resolve();
                } else {

                    let scriptList: string[] = JSON.parse(scriptListJSon);
                    let countDown = scriptList.length;
                    if (!countDown) { setInterval(() => that.saveScripts(), 1000); resolve(); return; }

                    for (let file of files.slice()) {
                        that.fileExplorer?.removeFile(file, false);  // calls MainEmbedded.removeFile subsequently
                    }
                    that.currentWorkspace.removeAllFiles();

                    for (let name of scriptList) {

                        let scriptId = this.config.id + name;
                        this.indexedDB.getScript(scriptId, (script) => {
                            if (script != null) {

                                script = this.eraseDokuwikiSearchMarkup(script);

                                let file = new GUIFile(this, name, script);
                                file.id = that.currentWorkspace.getFiles().length + 1;
                                if (!isAssetFile(file)) file.getMonacoModel();
                                file.setSaved(true);
                                file.readOnly = that.isReadOnlyScript(name);
                                file.hidden = that.isHiddenScript(name);

                                that.currentWorkspace.addFile(file);
                                if (!file.hidden) that.fileExplorer?.addFile(file);
                                that.showResetButton();

                                // console.log("Retrieving script " + scriptId);
                            }
                            countDown--;
                            if (countDown == 0) {
                                setInterval(() => {
                                    that.saveScripts();
                                }, 1000);
                                resolve();
                            }
                        })

                    }

                }


            });
        });

    }

    saveScripts() {
        if (!this.indexedDB || this.config.id == null || !this.config.cacheUserEdits) return;
        const files = this.currentWorkspace.getFiles();
        const snapshot = JSON.stringify({ name: this.currentWorkspace.name, settings: this.currentWorkspace.settings,
            spritesheetBase64: this.loadedSpritesheetBase64,
            modules: files.map(file => ({ name: file.name, text: file.getText(), id: file.id,
                isFolder: file.isFolder, parent_folder_id: file.parent_folder_id })) });
        if (snapshot !== this.savedWorkspaceSnapshot && !this.workspaceSavePending) {
            this.workspaceSavePending = true;
            this.indexedDB.writeWorkspace(this.config.id + '-workspace', snapshot).then(() => {
                this.savedWorkspaceSnapshot = snapshot;
                const saved = JSON.parse(snapshot).modules;
                files.forEach((file, index) => { if (file.getText() === saved[index].text) file.setSaved(true); });
            }).catch(error => console.error('Workspace cache failed; download a project copy.', error))
                .finally(() => { this.workspaceSavePending = false; });
        }

        let classDiagram = this.rightDiv?.classDiagram;
        if (classDiagram && classDiagram.dirty) {
            this.indexedDB.writeScript(this.config.id + "-classDiagram", JSON.stringify(classDiagram.serialize()));
            classDiagram.dirty = false;
        }

    }

    deleteScriptsInDB() {
        this.indexedDB.removeScript(this.config.id + '-workspace');
        this.savedWorkspaceSnapshot = '';
        this.indexedDB.getScript(this.config.id, (scriptListJSon) => {
            if (scriptListJSon == null) {
                return;
            } else {

                let scriptList: string[] = JSON.parse(scriptListJSon);

                for (let name of scriptList) {

                    let scriptId = this.config.id + name;
                    this.indexedDB.removeScript(scriptId);
                }

                this.indexedDB.removeScript(this.config.id);

            }


        });

        this.indexedDB.removeScript(this.config.id + "-classDiagram");

    }

    initWorkspace(scriptList: JOScript[]) {

        this.currentWorkspace = new Workspace("Embedded-Workspace", this, 0);
        this.currentWorkspace.settings.libraries = this.config.libraries;
        this.currentWorkspace.id = 0; // class diagram needs this
        this.currentWorkspace.settings.language = this.getCurrentProgrammingLanguage().name;

        let i = 0;
        for (let script of scriptList) {
            this.addFile(script);
        }

        this.switchProgrammingLanguage(this.currentWorkspace.settings.language);

    }

    addFile(script: JOScript): GUIFile {

        let file = new GUIFile(this, script.title, script.text);
        file.readOnly = script.readOnly || false;
        file.hidden = script.hidden || false;
        file.id = this.currentWorkspace.getFiles().length;

        this.currentWorkspace.addFile(file);

        let that = this;

        if (!isAssetFile(file)) {
            file.getMonacoModel().onDidChangeContent(() => {
                that.considerShowingCodeResetButton();
            });
        }

        return file;
    }

    removeFile(file: GUIFile) {
        this.currentWorkspace.removeFile(file);
        this.getCompiler()?.triggerCompile();
    }


    initGUI($div: JQuery<HTMLElement>) {

        // let $leftDiv = jQuery('<div class="joe_leftDiv"></div>');

        $div.css({
            "background-image": "none",
            "background-size": "100%"
        })

        let $centerDiv = jQuery('<div class="joe_centerDiv"></div>');
        let $resetModalWindow = this.makeCodeResetModalWindow($div);

        let $rightDiv = this.makeRightDiv();

        let $editorDiv = jQuery('<div class="joe_editorDiv"></div>');
        this.$monacoDiv = jQuery('<div class="joe_monacoDiv"></div>');
        this.$hintDiv = jQuery('<div class="joe_hintDiv jo_scrollable"></div>');
        this.$resetButton = jQuery('<div class="joe_resetButton jo_button jo_active" title="Code auf Ausgangszustand zurücksetzen">Code Reset</div>');

        $editorDiv.append(this.$monacoDiv, this.$hintDiv, this.$resetButton);

        // let $bracketErrorDiv = this.makeBracketErrorDiv();
        // $editorDiv.append($bracketErrorDiv);

        this.$resetButton.hide();

        this.$resetButton.on("click", () => { $resetModalWindow.show(); })

        this.$hintDiv.hide();

        let $controlsDiv = jQuery('<div class="joe_controlsDiv"></div>');
        let $bottomDivInner = jQuery('<div class="joe_bottomDivInner"></div>');

        let $buttonOpen = jQuery('<label type="file" class="img_open-file jo_button jo_active"' +
            'style="margin-right: 8px;" title="Workspace aus Datei laden"><input type="file" style="display:none"></label>');

        let that = this;

        $buttonOpen.find('input').on('change', (event) => {
            //@ts-ignore
            var files: FileList = event.originalEvent.target.files;
            that.loadWorkspaceFromFile(files[0]);
        })
        $buttonOpen.attr('title', EmbeddedMessages.ImportProject());
        $buttonOpen.find('input').attr('accept', '.json,.zip,' + STUDIO_EXTENSION);

        // one button for every way the project leaves the page: ZIP for a local IDE, workspace JSON, link
        let $buttonExport = jQuery('<div class="img_export jo_button jo_active" style="margin-right: 8px;"></div>')
            .attr('title', EmbeddedMessages.Export());
        $buttonExport.on('click', () => {
            showExportDialog(that.$outerDiv, {
                defaultZipName: that.currentWorkspace.name + '.zip',
                defaultStudioName: isScratchProject(that.currentWorkspace) ? that.currentWorkspace.name + STUDIO_EXTENSION : undefined,
                saveZip: name => that.saveProjectZip(name),
                defaultJsonName: that.config.jsonFilename ?? "workspace.json",
                saveJson: name => that.saveWorkspaceToFile(name),
                createLink: that.config.jsonStore ? () => that.createShareLink() : undefined,
            });
        });

        $controlsDiv.append($buttonOpen, $buttonExport);

        // Only where the link is actually read, like the "?" panel: a page that
        // embeds the IDE for a lesson decides on its libraries itself.
        // The language is only set later on, so its libraries are looked up on click.
        if (this.config.urlConfig) {
            let $buttonLibraries = jQuery('<div class="img_library jo_button jo_active" style="margin-right: 8px;"></div>')
                .attr('title', EmbeddedMessages.LibrariesTooltip());
            $buttonLibraries.on('click', () => {
                let libraries = that.getCurrentProgrammingLanguage()?.getLibraryManager()?.getLibrariesData() ?? [];
                showLibrariesDialog(that.$outerDiv, libraries, that.currentWorkspace.settings.libraries ?? [],
                    selected => that.setLibraries(selected));
            });
            $controlsDiv.append($buttonLibraries);
        }

        // Only where the link is actually read: elsewhere the panel would list
        // parameters that do nothing.
        if (this.config.urlConfig) {
            let $buttonURLHelp = jQuery('<div class="joe_urlHelpButton jo_button jo_active"' +
                'style="margin-right: 8px;" title="' + EmbeddedMessages.URLParametersTooltip() + '">?</div>');
            $buttonURLHelp.on('click', () => { showURLParametersPanel(that.$outerDiv) });
            $controlsDiv.append($buttonURLHelp);
        }



        if (this.config.withBottomPanel) {
            let $bottomDiv = jQuery('<div class="joe_bottomDiv"></div>');
            $bottomDivInner.append($controlsDiv);

            $bottomDiv.append($bottomDivInner);
            if (this.config.withFileList) {
                this.$filesDiv = this.makeFilesDiv();
                $bottomDiv.prepend(this.$filesDiv);
                new Slider(this.$filesDiv[0], false, false, () => { });
                this.fileExplorer = new EmbeddedFileExplorer(this.$filesDiv, this);
            }
            makeTabs($bottomDivInner);


            $centerDiv.append($editorDiv, $bottomDiv);
            this.verticalSlider = new Slider($bottomDiv[0], true, true, () => { this.editor.editor.layout(); });
        } else {
            $centerDiv.prepend($editorDiv);
        }

        if (!this.config.withBottomPanel) {
            if (this.config.hideEditor) {
                $rightDiv.prepend($controlsDiv);
            } else {
                $centerDiv.prepend($controlsDiv);
                $controlsDiv.addClass('joe_controlPanel_top');
                $editorDiv.css({
                    'position': 'relative',
                    'height': '1px'
                });
            }
        }

        $div.addClass('joe_javaOnlineDiv');
        $div.append($centerDiv, $rightDiv);

        if (this.config.outputWidth) {
            // The panel keeps the width asked for, and the editor takes what is left.
            // Without min-width the editor would not shrink below its content and
            // push the panel out of the IDE.
            $rightDiv.css({ "width": this.config.outputWidth, "flex-shrink": "0" });
            $centerDiv.css("min-width", "0");
        }

        if (!this.config.hideEditor) {
            this.horizontalSlider = new Slider($rightDiv[0], true, false, () => {
                this.editor.editor.layout();
            });
            this.initNarrowLayout($centerDiv[0], $rightDiv[0]);
        }

        this.actionManager = new ActionManager($div);
        this.actionManager.init();

        this.editor = new Editor(this, false, true);
        this.editor.initGUI(this.$monacoDiv);
        this.$monacoDiv.find('.monaco-editor').css('z-index', '10');

        if ($div.attr('tabindex') == null) $div.attr('tabindex', "0");

        if (this.config.withBottomPanel) {
            this.bottomDiv = new BottomDiv(this, $bottomDivInner, this.config.withConsole, this.config.withPCode, this.config.withErrorList, true);
            this.bottomDiv.initGUI();
        }

        let graphicsDiv = this.$rightDivInner.find('.jo_graphics')[0];
        let coordinatesDiv = <HTMLDivElement>this.$rightDivInner.find('.jo_coordinates')[0];

        let breakpointManager = new BreakpointManager(this);
        let inputManager = new InputManager(this.$runDiv, this);
        let printManager = new PrintManager(this.$runDiv, this);
        let fileManager = new FileManager(this);

        let keyboardManager = new KeyboardManager(jQuery('html'), this);
        let programPointerManager = new ProgramPointerManager(this);

        this.interpreter = new Interpreter(
            printManager, this.actionManager,
            new GraphicsManager(graphicsDiv, coordinatesDiv), keyboardManager,
            breakpointManager,
            programPointerManager, inputManager,
            fileManager, new ExceptionMarker(this), this);

        this.interpreter.eventManager.on("done", () => {
            this.runExitListeners.forEach((listener) => {
                listener({
                    exitCode: this.interpreter.exitStatus,
                    output: this.interpreter.printManager?.getLog() || "",
                    exception: this.interpreter.exception,
                    testProgress: this.getTestRunner()?.getProgress()
                });
            });
        })

        this.interpreter.eventManager.on("start", () => {
            if (this.runExitListeners.length > 0) {
                this.interpreter.printManager?.startLogging();
            } else {
                this.interpreter.printManager?.stopLogging();
            }
        });

        /**
         * Compiler and Repl are fields of language!
        */
        let errorMarker = new ErrorMarker();
        ProgrammingLanguageManager.getInstance().registerMain(this, errorMarker);

        if (this.bottomDiv?.jUnitTab?.bodyDiv) {
            this.testRunner = new TestRunner(this, this.bottomDiv.jUnitTab.bodyDiv);
        }

        this.switchProgrammingLanguage(this.config.programmingLanguage || "Java");

        // this.getCompiler().triggerCompile();

        if (this.config.withBottomPanel && this.config.withPCode) {
            this.disassembler = new Disassembler(this.bottomDiv.disassemblerTab.bodyDiv, this);
        }

        this.programControlButtons = new ProgramControlButtons($controlsDiv, this.interpreter, this.actionManager);

        new EditorOpenerProvider(this);

        let $infoButton = jQuery('<div class="jo_button jo_active img_ellipsis" style="margin-left: 8px"></div>');
        $infoButton[0].title = 'Über die Online-IDE...';
        $controlsDiv.append($infoButton);

        $infoButton.on('pointerdown', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openContextMenu([{
                caption: "Über die Online-IDE ...",
                link: "https://www.online-ide.de",
                callback: () => {
                    // nothing to do.
                }
            }], ev.pageX + 2, ev.pageY + 2);
        });

        this.embeddedFullpageController = new EmbeddedFullpageController(this, this.$outerDiv[0], $controlsDiv[0]);

        setTimeout(() => {
            this.editor.editor.layout();
            this.programControlButtons.speedControl.setSpeedInStepsPerSecond(this.config.speed);
        }, 200);

        if (this.config.hideEditor) {
            $centerDiv.hide();
            $rightDiv.css("flex", "1");
            if (!this.config.hideStartPanel) {
                $div.find(".joe_rightDivInner").css('height', 'calc(100% - 24px)');
                $div.find(".joe_controlsDiv").css('padding', '2px');
                $div.find(".jo_speedcontrol-outer").css('z-index', '10');
            } else {
                $div.find(".joe_controlsDiv").hide();
            }
        }

        if (!PIXI.isWebGLSupported()) {
            printManager?.print(LoginMessages.webGLNotSupported(), true, 0xff2020);
        }


        // this.interpreter.eventManager.on("stateChanged", (oldState: SchedulerState, newState: SchedulerState) => {
        //     if (newState == SchedulerState.paused) {
        //         this.$debuggerDiv.show();
        //         this.$alternativeDebuggerDiv.hide();
        //         return;
        //     } else if (!(oldState == SchedulerState.paused && newState == SchedulerState.running)) {
        //         this.$debuggerDiv.hide();
        //         this.$alternativeDebuggerDiv.show();
        //     }
        // })

    }

    hideDebugger() {
        this.$debuggerDiv.hide();
        this.$alternativeDebuggerDiv.show();
    }

    showDebugger() {
        this.$debuggerDiv.show();
        this.$alternativeDebuggerDiv.hide();
        this.debugger?.show();
    }

    // makeBracketErrorDiv(): JQuery<HTMLElement> {
    //     return jQuery(`
    //     <div class="jo_parenthesis_warning" title="Klammerwarnung!" style="bottom: 55px">
    //     <div class="jo_warning_light"></div>
    //     <div class="jo_pw_heading">{ }</div>
    //     <div title="Letzten Schritt rückgängig"
    //         class="jo_pw_undo img_undo jo_button jo_active"></div>
    //     </div>
    //     `);
    // }

    makeCodeResetModalWindow($parent: JQuery<HTMLElement>): JQuery<HTMLElement> {
        let $window = jQuery(
            `
            <div class="joe_codeResetModal">
            <div style="flex: 1"></div>
            <div style="display: flex">
                <div style="flex: 1"></div>
                <div style="padding-left: 30px;">
                <div style="color: red; margin-bottom: 10px; font-weight: bold">Warnung:</div>
                <div>Soll der Code wirklich auf den Ausgangszustand zurückgesetzt werden?</div>
                <div>Alle von Dir gemachten Änderungen werden damit verworfen.</div>
                </div>
                <div style="flex: 1"></div>
            </div>
            <div class="joe_codeResetModalButtons">
            <div class="joe_codeResetModalCancel jo_button jo_active">Abbrechen</div>
            <div class="joe_codeResetModalOK jo_button jo_active">OK</div>
            </div>
            <div style="flex: 2"></div>
            </div>
        `
        );

        $window.hide();

        $parent.append($window);

        this.$outerDiv.find(".joe_codeResetModalCancel").on("click", () => {
            $window.hide();
        });

        this.$outerDiv.find(".joe_codeResetModalOK").on("click", async () => {

            await this.processScriptsComingFromHtml();
            this.currentWorkspace.getFiles().forEach(f => f.setSaved(true));
            this.deleteScriptsInDB();

            $window.hide();
            this.$resetButton.hide();
            this.compileRunsAfterCodeReset = 1;

        });

        return $window;
    }

    makeFilesDiv(): JQuery<HTMLDivElement> {


        let $filesDiv: JQuery<HTMLDivElement> = jQuery('<div class="joe_bottomDivFiles"></div>');

        return $filesDiv;
    }

    considerShowingCodeResetButton() {
        this.compileRunsAfterCodeReset++;
        if (this.compileRunsAfterCodeReset == 3) {
            this.$resetButton.fadeIn(1000);
        }
    }

    drawClassDiagrams(onlyUpdateIdentifiers: boolean) {
        clearTimeout(this.debounceDiagramDrawing);
        this.debounceDiagramDrawing = setTimeout(() => {
            this.rightDiv?.classDiagram?.drawDiagram(this.currentWorkspace, onlyUpdateIdentifiers);
        }, 500);
    }

    /**
     * Switches the workspace to the given libraries and compiles anew. Where the
     * link carries the configuration it is rewritten too, so that reloading the
     * page and a shared link keep the choice.
     */
    setLibraries(libraries: string[]) {
        this.currentWorkspace.settings.libraries = libraries;
        this.config.libraries = libraries;
        let compiler = this.getCompiler();
        this.currentWorkspace.getFiles().forEach(file => compiler.setFileDirty(file));
        this.currentWorkspace.setLibraries(compiler);
        compiler.triggerCompile();
        this.saveScripts();

        if (this.config.urlConfig) {
            let url = new URL(location.href);
            url.searchParams.set("libraries", libraries.join(","));
            // keep the commas readable: ?libraries=scratch,nrw rather than scratch%2Cnrw
            history.replaceState(history.state, "", url.toString().replace(/(libraries=[^&#]*)/, match => decodeURIComponent(match)));
        }
    }

    async saveWorkspaceToFile(filename: string) {
        let exportedWorkspace = await WorkspaceExporter.exportWorkspace(this.currentWorkspace);
        downloadFile(exportedWorkspace, filename);
    }

    /**
     * Saves the project as a ZIP a local IDE can open, together with the files
     * the program loads from next to this page rather than from the workspace.
     * Resolves to the paths the program names but that could not be fetched.
     */
    async saveProjectZip(name: string): Promise<string[]> {
        const workspace = await WorkspaceExporter.exportWorkspace(this.currentWorkspace);
        setAssetBase(this.getAssetBaseUrl());
        const literals = referencedAssetPaths(workspace);
        const referenced = await fetchProjectAssets(referencedAssetPaths(workspace, requestedAssetPaths()), resolveAssetUrl);
        // every file the page offers goes along, whether the program names it
        // yet or not; a file of the workspace by the same path wins
        const own = new Set([...workspacePaths(workspace).values()].map(path => path.toLowerCase()));
        const offered = this.getAssetFiles().filter(path => !own.has(path.toLowerCase()) && !referenced.files.has(path));
        const linked = await fetchProjectAssets(offered, path => this.assetFileUrl(path));
        const files = new Map([...referenced.files, ...linked.files]);
        const bytes = await exportProjectZip(workspace, files);
        downloadFile(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), name, true);
        // a path a run merely tried (a built-in costume name, say) is no loss
        return [...referenced.missing.filter(path => literals.includes(path)), ...linked.missing].sort();
    }

    /**
     * Uploads the workspace and hands back a link to it.
     *
     * The link keeps the page's own query parameters, so it reproduces the whole
     * playground - libraries, theme, which panels are shown - and not just the
     * files: the query says what the IDE is, the fragment says what is in it.
     */
    async createShareLink(): Promise<string> {
        let jsonStore = this.config.jsonStore;
        if (!jsonStore) throw new Error("no json store configured");

        let exportedWorkspace = await WorkspaceExporter.exportWorkspace(this.currentWorkspace);

        let response = await fetch(`${jsonStore.replace(/\/$/, "")}/api/v2/post`, {
            method: "POST",
            mode: "cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(exportedWorkspace)
        });
        if (!response.ok) throw new Error("json store answered " + response.status);

        let id = (await response.json()).id;
        return location.origin + location.pathname + location.search + "#json=" + encodeURIComponent(id);
    }

    /**
     * Opens the workspace a `#json=<id>` link points at, by turning it into the
     * script list the page would otherwise have supplied - so everything that
     * follows sets the IDE up in the one way it knows.
     */
    async tryLoadingSharedWorkspace() {
        let jsonStore = this.config.jsonStore;
        let id = sharedWorkspaceIdFromURL();
        if (!jsonStore || !id) return;

        try {
            let response = await fetch(`${jsonStore.replace(/\/$/, "")}/api/v2/${encodeURIComponent(id)}`, {
                method: "GET",
                mode: "cors"
            });
            if (!response.ok) throw new Error("json store answered " + response.status);

            let exportedWorkspace: ExportedWorkspace = await response.json();
            if (Array.isArray(exportedWorkspace)) exportedWorkspace = exportedWorkspace[0];
            if (!exportedWorkspace?.modules) throw new Error("no workspace in the shared document");

            this.scriptListFromHtml = exportedWorkspace.modules.map(module => ({
                title: module.name,
                text: module.text
            }));
            this.loadedSharedWorkspace = true;
        } catch (error) {
            console.error(error);
            alert(EmbeddedMessages.LoadSharedWorkspaceFailed());
        }
    }

    async loadWorkspaceFromFile(file: globalThis.File) {
        if (!file) return false;
        try {
            let ew: ExportedWorkspace;
            let warnings: string[] = [];
            if (isProjectZipName(file.name)) {
                const result = await importProjectZip(await file.arrayBuffer(), projectZipBaseName(file.name));
                ew = result.workspace;
                warnings = result.warnings;
            } else {
                const parsed = JSON.parse(await file.text());
                if (Array.isArray(parsed) && parsed.length !== 1) throw new Error('Choose a file containing one workspace.');
                ew = Array.isArray(parsed) ? parsed[0] : parsed;
                if (!ew || typeof ew.name !== 'string' || !Array.isArray(ew.modules) || !ew.settings) {
                    throw new Error('Invalid workspace JSON');
                }
                for (const module of ew.modules) {
                    if (typeof module.name !== 'string' || typeof module.text !== 'string') throw new Error('Invalid workspace file');
                }
                workspacePaths(ew);
            }
            const ws = new Workspace(ew.name, this, 0);
            ws.settings = ew.settings;
            ws.id = 0;
            const ids = new Map<number, number>();
            const files = ew.modules.map((module, index) => {
                const result = new GUIFile(this, module.name, module.text);
                result.id = index + 1;
                result.isFolder = !!module.isFolder;
                if (module.id != null) ids.set(module.id, result.id);
                ws.addFile(result);
                return result;
            });
            files.forEach((result, index) => result.parent_folder_id = ids.get(ew.modules[index].parent_folder_id) ?? null);
            if (ew.spritesheetBase64) {
                await new SpritesheetData().initializeSpritesheetForWorkspace(ws, this, base64ToBytes(ew.spritesheetBase64));
            }
            if (this.getInterpreter().isRunningOrPaused()) this.getInterpreter().stop(false);
            this.getMainEditor().setModel(null);
            this.currentWorkspace.getFiles().forEach(file => file.disposeMonacoModel());
            this.lastActiveFile = undefined;
            this.loadedSpritesheetBase64 = ew.spritesheetBase64;
            this.currentWorkspace = ws;
            ws.setLibraries(this.getCompiler());
            if (this.fileExplorer) {
                this.fileExplorer.removeAllFiles();
                ws.getFiles().forEach(file => this.fileExplorer.addFile(file));
                this.fileExplorer.selectFirstFileIfPresent();
            } else this.setFileActive(ws.getFirstFile());
            const entry = ws.settings.scratchProject?.startFile;
            const startFile = ws.getFiles().find(file => [...ws.getPath(file), file.name].join('/') === entry);
            if (startFile) this.setFileActive(startFile);
            this.getCompiler().triggerCompile();
            this.saveScripts();
            this.showResetButton();
            if (warnings.length) alert(warnings.join('\n\n'));
            return true;
        } catch (error) { alert(`${EmbeddedMessages.ProjectFailed()}\n${error.message}`); return false; }
    }

    showResetButton() {
        this.$resetButton.fadeIn(1000);
    }

    makeRightDiv(): JQuery<HTMLElement> {

        let $rightDiv = jQuery('<div class="joe_rightDiv"></div>');
        this.$rightDivInner = jQuery('<div class="joe_rightDivInner"></div>');
        $rightDiv.append(this.$rightDivInner);
        this.$outerDiv.append($rightDiv);

        this.rightDiv = new RightDiv(this, this.$outerDiv[0], this.config.withClassDiagram);
        this.rightDiv.initGUI();

        this.$debuggerDiv = jQuery(`<div class="joe_debuggerDiv"></div>`);
        this.$alternativeDebuggerDiv = jQuery(`
        <div class="jo_alternativeText jo_scrollable">
        <div style="font-weight: bold">Tipp:</div>
        Die Variablen sind nur dann sichtbar, wenn das Programm
        <ul>
        <li>im Einzelschrittmodus ausgeführt wird(Klick auf <span class="img_step-over jo_inline-image"></span>),</li>
        <li>an einem Breakpoint hält (Setzen eines Breakpoints mit Mausklick links neben den Zeilennummern und anschließendes Starten des Programms mit
            <span class="img_start jo_inline-image"></span>) oder </li>
            <li>in sehr niedriger Geschwindigkeit ausgeführt wird (weniger als 10 Schritte/s).
            </ul>
            </div>
            `);

        if (!this.config.hideEditor) {
            let debuggerTab = new Tab('Debugger', 'Debugger', ['jo_scrollable', 'jo_editorFontSize', 'jo_variablesTab']);
            this.rightDiv.tabManager.addTab(debuggerTab);

            let $vd = jQuery(debuggerTab.bodyDiv);


            this.$debuggerDiv.hide();
            $vd.append(this.$debuggerDiv, this.$alternativeDebuggerDiv);
        }

        this.$runDiv = jQuery(this.rightDiv.outputTab.bodyDiv);

        return $rightDiv;
    }

    async loadUserSpritesheet() {
        if (this.config.spritesheetURL != null) {

            let spritesheet = new SpritesheetData();

            await spritesheet.initializeSpritesheetForWorkspace(this.currentWorkspace, this, this.config.spritesheetURL);

        }
    }

    showFile(file?: CompilerFile): void {
        if (!file) return;
        this.fileExplorer?.selectFile(<GUIFile>file, false);
    }

    getDisassembler(): Disassembler | undefined {
        return this.disassembler;
    }

    getTestRunner(): TestRunner | undefined {
        return this.testRunner;
    }

    showJUnitDiv(): void {
        this.bottomDiv?.showJunitTab();
    }

    showProgramPosition(file?: CompilerFile, positionOrRange?: IPosition | IRange, setCursor: boolean = true) {
        this.showFile(file);
        if (!positionOrRange) return;
        if (positionOrRange["startLineNumber"]) positionOrRange = Range.getStartPosition(<IRange>positionOrRange);
        if (setCursor) this.getMainEditor().setPosition(<IPosition>positionOrRange);
        this.getMainEditor().revealPositionInCenterIfOutsideViewport(<IPosition>positionOrRange);
        // only if the user wants to go to this position (link clicked). The program pointer is shown many times
        // per second at low speed and must not take the keyboard focus away from the output area.
        if (setCursor) this.getMainEditor().focus();
    }


    markFilesAsStartable(files: GUIFile[], active: boolean) {
        this.fileExplorer?.markFilesAsStartable(files, active);
    }

    onStartFileClicked(file: GUIFile) {
        this.interpreter.startWhenCompiled(file);
    }

    switchProgrammingLanguage(languageName: string) {
        let language = ProgrammingLanguageManager.getInstance().getLanguageByName(languageName);
        if (language == this.language) return;
        this.language?.disable(this);
        this.language = language;
        this.language.enable(this);
        this.bottomDiv?.console?.adaptToRepl(this.getRepl());
        this.rightDiv?.adaptClassDiagramToLanguage(this.language);

        this.getCompiler().eventManager.on("compilationFinishedWithNewExecutable", this.onCompilationFinished, this);

        if (this.$debuggerDiv) {
            let dd = <HTMLDivElement>this.$debuggerDiv[0];

            this.debugger?.remove();
            dd.innerHTML = "";
            switch (this.language.getDebuggerType()) {
                case "java":
                    this.debugger = new JavaDebugger(dd, !this.isEmbedded(), this);
                    break;
                case "assembly":
                    this.debugger = new AssemblyLanguageDebugger(dd, !this.isEmbedded(), this);
                    break;
                case "python":
                    this.debugger = new PythonDebugger(dd, !this.isEmbedded(), this);
                    break;
            }

            this.debugger.hide();
        }

    }

    private initNarrowLayout(centerDiv: HTMLElement, rightDiv: HTMLElement) {
        this.centerDiv = centerDiv;
        this.rightDivElement = rightDiv;

        this.narrowLayoutSlider = new Slider(rightDiv, true, true, () => { }, centerDiv);
        this.narrowLayoutSlider.toggleVisibility(false);

        let update = () => this.updateNarrowLayout();
        new ResizeObserver(update).observe(this.$outerDiv[0]);
        // in fullscreen mode the panels live in an element that fills the window
        window.addEventListener('resize', update);
        update();
    }

    /**
     * Called whenever the size of the IDE may have changed; switches between
     * editor and output side by side and output below editor.
     */
    updateNarrowLayout() {
        // outerDiv or - in fullscreen mode - the element that fills the window
        let host = this.centerDiv?.parentElement;
        if (!host) return;

        let width = host.getBoundingClientRect().width;
        if (width == 0) return;     // not visible, e.g. in a collapsed section of the page
        let narrow = width <= MainEmbedded.narrowLayoutMaxWidth;

        if (host != this.$outerDiv[0]) this.$outerDiv[0].classList.remove('joe_narrow');
        host.classList.toggle('joe_narrow', narrow);

        if (narrow == this.isNarrowLayout) return;
        this.isNarrowLayout = narrow;

        this.horizontalSlider?.toggleVisibility(!narrow);
        this.narrowLayoutSlider.toggleVisibility(narrow);

        if (!narrow) {
            // heights set by dragging narrowLayoutSlider don't fit side-by-side layout
            this.centerDiv.style.height = "";
            this.rightDivElement.style.height = "";
        }
    }

    setHorizontalSliderPosition(fraction: number): void {
        this.horizontalSlider?.setPosition(fraction);
    }

    registerOnRunExitListener(listener: OnRunExitListener) {
        this.runExitListeners.push(listener);
    }

    isEmbedded(): boolean { return true; }

    getAssetBaseUrl(): string | undefined {
        return this.config.assetBaseUrl;
    }

    private assetFiles?: string[];

    /** The files next to the page the configuration names, see `assetFiles`. */
    getAssetFiles(): string[] {
        if (this.assetFiles) return this.assetFiles;
        const paths = [...(this.config.assetFiles ?? [])];
        if (this.config.assetFilesFrom) {
            try {
                const listed = JSON.parse(document.getElementById(this.config.assetFilesFrom)?.textContent || "[]");
                if (Array.isArray(listed)) paths.push(...listed);
            } catch (e) {
                console.warn(`Online-IDE: the file list ${this.config.assetFilesFrom} is not a JSON array`, e);
            }
        }
        const clean = paths.filter(path => typeof path === "string")
            .map(path => path.replace(/^\.\//, "").replace(/^\/+/, ""))
            // what a ZIP cannot hold would break the export, and has no place in the tree
            .filter(path => { try { return !!projectPath(path); } catch { return false; } });
        return this.assetFiles = [...new Set(clean)].sort();
    }

    /** Where a path of `getAssetFiles()` is downloaded from. */
    assetFileUrl(path: string): string {
        try {
            // as ScratchAssetUrls reads it: the base names a folder
            const assetBase = this.config.assetBaseUrl;
            if (!assetBase) return new URL(path, document.baseURI).href;
            const folder = assetBase.endsWith("/") ? assetBase : assetBase + "/";
            return new URL(path, new URL(folder, document.baseURI)).href;
        } catch (e) {
            return path;
        }
    }

    getCompiler(): Compiler {
        return this.language.getCompiler(this);
    }
    getInterpreter(): Interpreter {
        return this.interpreter;
    }
    getCurrentWorkspace(): Workspace {
        return this.currentWorkspace;
    }
    getDebugger(): Debugger {
        return this.debugger;
    }
    getMonacoEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.editor.editor;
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

    addWorkspace(ws: CompilerWorkspace): void {
        // not used
    }

    getCurrentProgrammingLanguage(): ProgrammingLanguage {
        return this.language;
    }

    getRepl(): Repl {
        return this.language?.getRepl(this);
    }

    getMainEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.editor.editor;
    }

    getReplEditor(): monaco.editor.IStandaloneCodeEditor {
        return this.bottomDiv?.console.editor;
    }

    getSettings(): Settings {
        let userSettings = this.config.settings || {};

        if (!this.settings) {
            this.settings = new Settings(undefined, SecureJSON.stringify(userSettings), undefined, undefined);
        }
        return this.settings;
    }

    onCompilationFinished(executable: Executable | undefined): void {
        this.interpreter.setExecutable(executable);

        this.refreshErrorDisplay();

        this.drawClassDiagrams(!this.rightDiv.isClassDiagramActive());

    }

    refreshErrorDisplay(): void {
        if (this.bottomDiv && this.fileExplorer) {
            let errors = this.bottomDiv?.errorManager?.showErrors(this.currentWorkspace);
            this.fileExplorer.renderErrorCount(this.currentWorkspace, errors);
        }
    }

    adjustWidthToWorld(): void {
        this.rightDiv.adjustWidthToWorld();
    }

}
