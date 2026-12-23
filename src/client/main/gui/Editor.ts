import jQuery from 'jquery';
import { SchedulerState } from "../../../compiler/common/interpreter/SchedulerState.ts";
import { JavaAddEditorShortcuts } from '../../../compiler/java/monacoproviders/JavaAddEditorShortcuts.ts';
import { GUIFile } from '../../workspace/File.js';
import { Workspace } from "../../workspace/Workspace.ts";
import { Main } from "../Main.ts";
import { MainBase } from "../MainBase.ts";
import { FileTypeManager } from "../../../compiler/common/module/FileTypeManager.ts";
import * as monaco from 'monaco-editor'
import { JavaCompiledModule, JavaMethodCallPosition } from '../../../compiler/java/module/JavaCompiledModule.ts';
import { JavaMethod } from '../../../compiler/java/types/JavaMethod.ts';

export type HistoryEntry = {
    file_id: number,
    workspace_id: number,
    position: monaco.Position;
}

export class Editor {

    editor: monaco.editor.IStandaloneCodeEditor;

    highlightCurrentMethod: boolean = true;

    cw: monaco.editor.IContentWidget = null;

    lastPosition: HistoryEntry;
    dontPushNextCursorMove: number = 0;
    debounceTimer: any = null;

    constructor(public main: MainBase, private showMinimap: boolean, private isEmbedded: boolean) {
        if (!isEmbedded) {

            const resizeObserver = new ResizeObserver(() => {

                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => {
                    (<HTMLElement>this.editor?.getDomNode()).parentElement.style.width = '100%';
                    this.editor?.layout();
                }, 200);


            });
            resizeObserver.observe(document.body);
        }
    }


    #inactiveFileZoneId: string | undefined;

    /**
     * Shows an info bar above the first line if the edited file belongs to another programming language
     * than the workspace (such files are neither compiled nor executed, see FileTypeManager.isInactiveFile).
     */
    updateInactiveFileNotice() {
        if (!this.editor) return;

        let file = <GUIFile | undefined>this.main.getCurrentWorkspace()?.getCurrentlyEditedFile();
        let language = this.main.getCurrentProgrammingLanguage();
        let message = file && !file.isFolder && FileTypeManager.isInactiveFile(file.name, language)
            ? FileTypeManager.inactiveFileMessage(file.name, language) : undefined;

        this.editor.changeViewZones(accessor => {
            if (this.#inactiveFileZoneId !== undefined) {
                accessor.removeZone(this.#inactiveFileZoneId);
                this.#inactiveFileZoneId = undefined;
            }
            if (!message) return;

            let div = document.createElement("div");
            div.classList.add("jo_inactiveFileNotice");
            div.textContent = "\u24D8 " + message;
            this.#inactiveFileZoneId = accessor.addZone({
                afterLineNumber: 0,
                heightInPx: 24,
                domNode: div,
                suppressMouseDown: true
            });
        });
    }

    #lastLine: number = -1;
    initGUI($element: JQuery<HTMLElement>) {

        this.manageKeyboardEvents($element);

        let settings = this.main.getSettings();

        // With fixedOverflowWidgets Monaco renders the editor's context menu into a shadow root
        // that is appended to this container element, i.e. outside of .monaco-editor. Monaco
        // defines the theme colors (--vscode-menu-background, ...) only on .monaco-editor and
        // .monaco-component, so without this class the context menu is fully transparent.
        $element[0].classList.add("monaco-component");

        this.editor = monaco.editor.create($element[0], {
            // value: [
            //     'function x() {',
            //     '\tconsole.log("Hello world!");',
            //     '}'
            // ].join('\n'),
            // language: 'myJava',
            language: 'myJava',
            "semanticHighlighting.enabled": true,
            lightbulb: {
                enabled: monaco.editor.ShowLightbulbIconMode.On
            },
            // gotoLocation: {
            //     multipleReferences: "gotoAndPeek"
            // },
            stickyScroll: {
                enabled: settings.getValue("editor.stickyScroll") !== "off"
            },
            guides: {
                bracketPairs: settings.getValue("editor.bracketPairLines") !== 'off',
                highlightActiveBracketPair: settings.getValue("editor.bracketPairLines") !== 'off',
                bracketPairsHorizontal: settings.getValue("editor.bracketPairLines") === 'verticalAndUnderlined'
            },
            lineDecorationsWidth: 0,
            peekWidgetDefaultFocus: "tree",
            fixedOverflowWidgets: true,
            quickSuggestions: true,
            quickSuggestionsDelay: 10,
            // TODO: https://stackoverflow.com/questions/68263285/how-to-trigger-inline-suggestion-in-vscode
            // inlineSuggest: {
            //     enabled: true
            // },
            fontSize: 14,
            inlayHints: {
                enabled: "on"
            },
            //@ts-ignore
            fontFamily: window.javaOnlineFont == null ? "Consolas, Roboto Mono" : window.javaOnlineFont,
            fontWeight: "500",
            roundedSelection: true,
            selectOnLineNumbers: false,
            // selectionHighlight: false,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            occurrencesHighlight: "off",
            autoIndent: "advanced",
            // renderWhitespace: "boundary",
            dragAndDrop: true,
            formatOnType: true,
            formatOnPaste: true,
            suggestFontSize: 16,
            suggestLineHeight: 22,
            suggest: {
                localityBonus: true,
                insertMode: "replace",
                // snippetsPreventQuickSuggestions: false
            },
            bracketPairColorization: {
                enabled: true,
                independentColorPoolPerBracketType: false
            },
            autoClosingBrackets: settings.getValue("editor.autoClosingBrackets") as monaco.editor.EditorAutoClosingStrategy,
            autoClosingQuotes: settings.getValue("editor.autoClosingQuotes") as monaco.editor.EditorAutoClosingStrategy,
            autoClosingDelete: "auto",
            autoClosingOvertype: "auto",
            parameterHints: { enabled: settings.getValue("editor.contextSensitiveHelp.ParameterHints") == "true", cycle: true },
            // //@ts-ignore
            // contribInfo: {
            //     suggestSelection: 'recentlyUsedByPrefix',
            // },

            mouseWheelZoom: true, // this.isEmbedded,
            tabSize: 3,
            insertSpaces: true,
            detectIndentation: false,
            minimap: {
                enabled: this.showMinimap
            },
            scrollbar: {
                vertical: 'auto',
                horizontal: 'auto'
            },
            // no theme option here: it would set the page-global Monaco theme, which is managed by ThemeManager
            wrappingIndent: "same",
            // automaticLayout: true

        }
        );

        // un-bind F12:
        // https://github.com/microsoft/monaco-editor/issues/287

        // not included in type definitions:
        // this.editor._standaloneKeybindingService?.addDynamicKeybinding("-editor.action.revealDefinition", 0, () => {});

        // better alternative (see https://github.com/microsoft/monaco-editor/issues/102), 
        // but: we WANT F12 to reveal definition...
        // monaco.editor.addKeybindingRule({
        //     command: "-editor.action.revealDefinition",
        //     keybinding: monaco.KeyCode.F12
        // })

        this.createContextKeys();

        this.editor.onDidChangeModelContent((e: monaco.editor.IModelContentChangedEvent) => {
            const state = this.main.getInterpreter().state;
            if (![SchedulerState.stopped, SchedulerState.error, SchedulerState.not_initialized].includes(state)) {
                if (this.main.getSettings().getValue("editor.stopRunningProgramOnWhenEditingSourcecode") == "yes") {
                    this.main.getActionManager().trigger("interpreter.stop");
                }
            }
            this.main.getCompiler().triggerCompile()
        })

        let that: Editor = this;

        this.editor.onDidChangeConfiguration((e) => {
            if (e.hasChanged(monaco.editor.EditorOption.fontSize)) {
                let newFontSize = this.editor.getOption(monaco.editor.EditorOption.fontSize);
                this.setFontSize(newFontSize)
            }
        });

        if (!this.isEmbedded) {

            let _main: Main = <Main><any>this.main;

            _main.windowStateManager.registerBackButtonListener((event: PopStateEvent) => {
                let historyEntry: HistoryEntry = <HistoryEntry>event.state;
                if (event.state == null) return;
                let workspace: Workspace = _main.workspaceList.find((ws) => ws.id == historyEntry.workspace_id);
                if (workspace == null) return;
                let file: GUIFile = workspace.findFileById(historyEntry.file_id);
                if (file == null) return;

                // console.log("Processing pop state event, returning to module " + historyEntry.module_id);

                if (workspace != _main.getCurrentWorkspace()) {
                    that.dontPushNextCursorMove++;
                    _main.projectExplorer.setWorkspaceActive(workspace);
                    that.dontPushNextCursorMove--;
                }
                if (file != _main.getCurrentWorkspace()?.getCurrentlyEditedFile()) {
                    that.dontPushNextCursorMove++;
                    _main.projectExplorer.setFileActive(file);
                    that.dontPushNextCursorMove--;
                }
                that.dontPushNextCursorMove++;
                that.editor.setPosition(historyEntry.position);
                that.editor.revealPosition(historyEntry.position);
                that.dontPushNextCursorMove--;
                that.pushHistoryState(true, historyEntry);
            });
        }

        this.editor.onDidChangeCursorPosition((event) => {

            let currentModelId = (<GUIFile | undefined>this.main.getCurrentWorkspace()?.getCurrentlyEditedFile())?.id;
            if (currentModelId != null) {
                let pushNeeded = this.lastPosition == null
                    || event.source == "api"
                    || currentModelId != this.lastPosition.file_id
                    || Math.abs(this.lastPosition.position.lineNumber - event.position.lineNumber) > 20;

                if (pushNeeded && this.dontPushNextCursorMove == 0) {
                    this.pushHistoryState(false, this.getPositionForHistory());
                } else if (currentModelId == history.state?.module_id) {

                    this.pushHistoryState(true, this.getPositionForHistory());
                }
            }

            that.onEvaluateSelectedText(event);

            if (event.position.lineNumber == this.#lastLine) {
                that.onShowSignatureHelp(event);
            }
            this.#lastLine = event.position.lineNumber;
        });


        // We need this to set our model after user uses Strg+click on identifier
        this.editor.onDidChangeModel((event) => {

            this.updateInactiveFileNotice();

            if (this.main.getCurrentWorkspace() == null) return;

            let currentlyEditedFile = <GUIFile | undefined>this.main.getCurrentWorkspace().getCurrentlyEditedFile();
            if (this.main instanceof Main && currentlyEditedFile != null) {

                this.main.projectExplorer.setActiveAfterExternalModelSet(currentlyEditedFile);

                let pushNeeded = this.lastPosition == null
                    || currentlyEditedFile.id != this.lastPosition.file_id;

                if (pushNeeded && this.dontPushNextCursorMove == 0) {
                    this.pushHistoryState(false, this.getPositionForHistory());
                }

            }

        });

        // If editor is instantiated before fonts are loaded then indentation-lines
        // are misplaced, see https://github.com/Microsoft/monaco-editor/issues/392
        // so:
        setTimeout(() => {
            monaco.editor.remeasureFonts();
        }, 2000);

        JavaAddEditorShortcuts.addActions(this.editor, this.main);

        // Ctrl + E: open the outline and jump into its filter input (navigate from symbol to symbol by keyboard)
        this.editor.addAction({
            id: 'Focus outline filter',
            label: 'Gliederung durchsuchen',
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyE],
            run: () => {
                this.main.getRightDiv()?.outlineTab?.openFilter(true);
                return undefined;
            }
        });


        // console.log(this.editor.getSupportedActions().map(a => a.id));

        return this.editor;
    }

    manageKeyboardEvents(element: JQuery<HTMLElement>) {

        if (!this.main.isEmbedded()) {


            let f = (event: JQuery.KeyDownEvent | JQuery.KeyUpEvent | JQuery.KeyPressEvent) => {
                if (this.main.getInterpreter()?.state == SchedulerState.running && this.main.getSettings().getValue("editor.stopRunningProgramOnWhenEditingSourcecode") == "no") {
                    event.stopPropagation();
                }
            }

            element.on('keydown', f)
                .on('keyup', f)
                .on('keypress', f);

        }

    }


    lastMethodCallPosition: JavaMethodCallPosition | undefined;
    async onShowSignatureHelp(event: monaco.editor.ICursorPositionChangedEvent) {

        let model = this.editor.getModel();
        let module: JavaCompiledModule;


        let onlineIDEConsole = this.main.getBottomDiv()?.console;
        if (onlineIDEConsole?.editor?.getModel() != model) {
            module = <JavaCompiledModule>this.main.getCurrentWorkspace()?.getModuleForMonacoModel(model);
        }

        if (!module || !module.methodCallPositions) return;

        let mcps = module.methodCallPositions[event.position.lineNumber];
        if (!mcps) return;

        let methodCallPositions = mcps.filter(mcp => {
            return mcp.identifierRange.endColumn < event.position.column && mcp.rightBracketPosition.column >= event.position.column;
        });

        if (methodCallPositions.length > 0) {
            let firstMethodCallPosition = methodCallPositions[0];
            if (firstMethodCallPosition) {
                if (firstMethodCallPosition != this.lastMethodCallPosition) {
                    let maxParameterCount: number = 0;
                    if (Array.isArray(firstMethodCallPosition.possibleMethods)) {
                        for (let m of firstMethodCallPosition.possibleMethods) {
                            if (m instanceof JavaMethod) {
                                if (m.parameters.length > maxParameterCount) {
                                    maxParameterCount = m.parameters.length;
                                }
                            }
                        }
                    } else {
                        if (typeof firstMethodCallPosition.possibleMethods == 'string') {
                            if (firstMethodCallPosition.possibleMethods.indexOf("print") >= 0) maxParameterCount = firstMethodCallPosition.commaPositions.length + 1;
                            if (firstMethodCallPosition.possibleMethods.indexOf("for") >= 0) maxParameterCount = 2;
                        }
                    }

                    if (maxParameterCount > 1 && this.main.getSettings().getValue("editor.contextSensitiveHelp.ParameterHints") == "true") {
                        this.lastMethodCallPosition = firstMethodCallPosition;
                        setTimeout(() => {
                            this.editor.trigger("xy", "editor.action.triggerParameterHints", {});
                        }, 10)
                        return;
                    }
                }
            } else {
                this.lastMethodCallPosition = undefined;
            }
        }

        return;

    }


    createContextKeys() {
        Object.values(SchedulerState).filter(v => typeof v == 'string').forEach(key =>
            this.main.getActionManager().registerEditorContextKey("Scheduler_" + key, this.editor.createContextKey("Scheduler_" + key, false))
        );
    }

    getPositionForHistory(): HistoryEntry {
        let file = <GUIFile | undefined>this.main.getCurrentWorkspace()?.getCurrentlyEditedFile();
        if (file == null) return;

        return {
            position: this.editor.getPosition(),
            workspace_id: (<Workspace>this.main.getCurrentWorkspace()).id,
            file_id: file.id
        }
    }

    lastPushTime: number = 0;
    pushHistoryState(replace: boolean, historyEntry: HistoryEntry) {

        if (this.main.isEmbedded() || historyEntry == null) return;

        if (replace) {
            history.replaceState(historyEntry, ""); //`Java-Online, ${module.file.name} (Zeile ${this.lastPosition.position.lineNumber}, Spalte ${this.lastPosition.position.column})`);
            // console.log("Replace History state with workspace-id: " + historyEntry.workspace_id + ", module-id: " + historyEntry.module_id);
        } else {
            let time = new Date().getTime();
            if (time - this.lastPushTime > 200) {
                history.pushState(historyEntry, ""); //`Java-Online, ${module.file.name} (Zeile ${historyEntry.position.lineNumber}, Spalte ${historyEntry.position.column})`);
            } else {
                history.replaceState(historyEntry, "");
            }
            this.lastPushTime = time;
            // console.log("Pushed History state with workspace-id: " + historyEntry.workspace_id + ", module-id: " + historyEntry.module_id);
        }

        this.lastPosition = historyEntry;
    }

    /**
     * We need to track zoom level, see
     * https://github.com/microsoft/monaco-editor/issues/196
     */
    zoom: number = 1;
    setFontSize(fontSizePx: number) {

        let editorfs = this.editor.getOptions().get(monaco.editor.EditorOption.fontSize);

        let oldFontSize = fontSizePx;
        if (this.main instanceof Main) {
            oldFontSize = this.main.viewModeController.getChosenViewMode().fontSize;
            this.main.viewModeController.saveFontSize(fontSizePx);
        }

        if (fontSizePx != editorfs) {
            // this.editor.updateOptions({ fontSize: fontSizePx }); calls setFontSize again via onDidChangeConfiguration, so we need to check if the font size really changed to avoid infinite loop
            this.editor.updateOptions({
                fontSize: fontSizePx / this.zoom
            });
        } else {
            if (this.main instanceof Main) {
                this.zoom *= fontSizePx / oldFontSize;
            }
        }

        let bottomDiv = this.main.getBottomDiv();
        if (bottomDiv != null && bottomDiv.console != null) {
            bottomDiv.console.editor.updateOptions({
                fontSize: fontSizePx
            });
            let $commandLine = bottomDiv.$bottomDiv.find('.jo_commandline');
            $commandLine.css({
                height: (fontSizePx * 1.1 + 4) + "px",
                "line-height": (fontSizePx * 1.1 + 4) + "px"
            })
            bottomDiv.console.centerEditorVertically();
        }

        jQuery('.jo_editorFontSize').css('font-size', fontSizePx + "px");
        jQuery('.jo_editorFontSize').css('line-height', (fontSizePx + 2) + "px");

        document.documentElement.style.setProperty('--breakpoint-size', fontSizePx + 'px');
        document.documentElement.style.setProperty('--breakpoint-radius', fontSizePx / 2 + 'px');

    }



    async onEvaluateSelectedText(event: monaco.editor.ICursorPositionChangedEvent) {

        let that = this;

        if (that.cw != null) {
            that.editor.removeContentWidget(that.cw);
            that.cw = null;
        }

        if (that.main.getInterpreter()?.state == SchedulerState.paused) {

            let model = that.editor.getModel();
            let text = model.getValueInRange(that.editor.getSelection());
            let repl = this.main.getRepl();
            if (text != null && text.length > 0 && repl) {
                let result = await repl.executeAsync(text, true);
                if (typeof result != "undefined") {

                    monaco.editor.colorize(text + ": " + result.text, repl.monacoLanguageId, { tabSize: 3 }).then((text) => {
                        if (text.endsWith("<br/>")) text = text.substr(0, text.length - 5);
                        that.cw = {
                            getId: function () {
                                return 'my.content.widget';
                            },
                            getDomNode: function () {
                                let dn = jQuery('<div class="jo_editorTooltip jo_codeFont">' + text + '</div>');
                                return dn[0];
                            },
                            getPosition: function () {
                                return {
                                    position: event.position,
                                    preference: [monaco.editor.ContentWidgetPositionPreference.ABOVE, monaco.editor.ContentWidgetPositionPreference.BELOW]
                                };
                            }
                        };
                        that.editor.addContentWidget(that.cw);

                    });


                }
            }

        }


    }

    dontDetectLastChange() {
        // this.dontDetectLastChanging = true;
    }

}