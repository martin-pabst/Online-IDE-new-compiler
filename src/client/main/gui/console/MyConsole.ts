import { Error } from "../../../../compiler/common/Error.js";
import { ErrorMarker } from "../../../../compiler/common/monacoproviders/ErrorMarker.js";
import type { Repl } from "../../../../compiler/common/repl/Repl.js";
import { ReplReturnValue } from "../../../../compiler/common/repl/ReplReturnValue.js";
import { ProgrammingLanguageData } from "../../../../compiler/common/programminglanguage/ProgrammingLanguageData.js";
import { DOM } from "../../../../tools/DOM.js";
import { copyTextToClipboard } from "../../../../tools/HtmlTools.js";
import { Tab, TabManager } from "../../../../tools/TabManager.js";
import { MainBase } from "../../MainBase.js";
import { Helper } from "../Helper.js";
import { ConsoleEntry } from "./ConsoleEntry.js";
import * as monaco from 'monaco-editor'
import jQuery from 'jquery';
import { ConsoleMessages } from "../language/GUILanguage.js";
import { GUIButton } from "../../../../tools/components/GUIButton.js";

export class MyConsole {

    editor: monaco.editor.IStandaloneCodeEditor;
    history: string[] = [];
    historyPos: number = 0;

    statements: string[] = [];

    timerHandle: any;

    consoleEntries: ConsoleEntry[] = [];

    tab: Tab;

    clearButton?: GUIButton;

    errorMarker: ErrorMarker = new ErrorMarker();

    lastStatement: string = "";

    lastCompileTime: number = 0;

    consoleTop: HTMLDivElement;
    consoleCommandline: HTMLDivElement;

    /**
     * language of the editor's model, given by the repl of the current programming language
     */
    monacoLanguageId: string = ProgrammingLanguageData.Java.monacoLanguageSelector;


    constructor(private main: MainBase, private tabManager: TabManager | null) {
        if (tabManager == null) return; // Console is only used to highlight exceptions

        this.tab = new Tab('Console',ConsoleMessages.console(), ["jo_editorFontSize", "jo_consoleTab"]);
        tabManager.addTab(this.tab);

        // <div class="jo_editorFontSize jo_consoleTab">
        //     <div class="jo_console-inner">
        //         <div class="jo_scrollable jo_console-top"></div>
        //         <div class="jo_commandline"></div>
        //     </div>
        // </div>
        let consoleInner = DOM.makeDiv(this.tab.bodyDiv, "jo_console-inner");
        this.consoleTop = DOM.makeDiv(consoleInner, "jo_scrollable", "jo_console-top");
        this.consoleCommandline = DOM.makeDiv(consoleInner, "jo_commandline");

    }

    initConsoleClearButton() {

        let that = this;

        let $consoleTab = jQuery(this.tab.bodyDiv);

        //         <div class="img_clear jo_button jo_active jo_console-clear" alt=""
        //     style="display: none; margin-right: 8px;" title="Console leeren"></div>
        // <div class="img_copy jo_button jo_active jo_console-copy" alt=""
        //     style="display: none; margin-right: 8px;"
        //     title="Anweisungen aus der Console in die Zwischenablage kopieren"></div>

        // shown only while the console tab is the active tab (see initGUI)
        this.clearButton = GUIButton.iconButton("img_clear", ConsoleMessages.emptyConsole(),
            jQuery(this.tabManager.tabheadingRightDiv), () => this.clear());
        this.clearButton.show(this.tab.isActive());

        let $consoleCopy = jQuery(`<div class="img_copy jo_button jo_active jo_console-copy" alt=""
             style="display: none; margin-right: 8px;"
             title="${ConsoleMessages.copyToClipboard()}"></div>`);
        this.tabManager.insertIntoRightDiv($consoleCopy[0]);

        $consoleTab.on('myshow', () => {
            $consoleCopy.show();
            that.editor.layout();
        });

        $consoleTab.on('myhide', () => {
            $consoleCopy.hide();
        });

        $consoleCopy.on('mousedown', (e) => {
            e.stopPropagation();
            that.copyToClipboard();
        });

    }

    initGUI() {

        if (this.tabManager == null) return;

        this.initConsoleClearButton();

        this.tab.onShow = () => {
            this.clearButton?.show(true);
            this.centerEditorVertically();
        }
        this.tab.onHide = () => {
            this.clearButton?.show(false);
        }

        // provides the theme colors to the context menu, see comment in Editor.initGUI
        this.consoleCommandline.classList.add("monaco-component");

        this.editor = monaco.editor.create(this.consoleCommandline, {
            value: [
                ''
            ].join('\n'),
            automaticLayout: false,
            renderLineHighlight: "none",
            guides: {
                bracketPairs: false,
                highlightActiveIndentation: false,
                indentation: false
            },
            overviewRulerLanes: 0,
            lineNumbers: 'off',
            glyphMargin: false,
            folding: false,
            // Undocumented see https://github.com/Microsoft/vscode/issues/30795#issuecomment-410998882
            lineDecorationsWidth: 0,
            lineNumbersMinChars: 0,
            fixedOverflowWidgets: true,
            language: this.monacoLanguageId,

            fontSize: 14,
            //@ts-ignore
            fontFamily: window.javaOnlineFont == null ? "Consolas, Roboto Mono" : window.javaOnlineFont,
            fontWeight: "500",
            roundedSelection: true,
            occurrencesHighlight: "multiFile",
            suggest: {
                localityBonus: true,
                snippetsPreventQuickSuggestions: false
            },
            minimap: {
                enabled: false
            },
            padding: {
                top: 3.5,
                bottom: 3.5
            },
            scrollbar: {
                vertical: 'hidden',
                horizontal: 'hidden'
            },
            // no theme option here: it would set the page-global Monaco theme, which is managed by ThemeManager

            acceptSuggestionOnEnter: "on"

        }
        );

        this.centerEditorVertically();

        let that = this;


        this.editor.addAction({
            id: "action_enter",
            label: "Enter key",
            keybindings: [monaco.KeyCode.Enter],
            precondition: '!suggestWidgetVisible',
            run: () => {
                let statement = this.editor.getModel()?.getValue();
                if (!statement) return;

                setTimeout(async () => {
                    let command = that.editor.getModel().getValue(monaco.editor.EndOfLinePreference.LF, false);

                    if (!command || command == "") return;

                    let repl = that.main.getRepl();
                    if (!repl) return;

                    that.history.push(command);
                    that.statements.push(command);
                    that.historyPos = 0;

                    // the statement may take a while (e.g. it pauses at a breakpoint in a method it calls), meanwhile
                    // the user can type the next one. Its errors are shown in the console entry.
                    this.editor.getModel()?.setValue('');
                    this.showCompilationErrors([]);

                    let returnValue = await repl.executeAsync(command!, false);

                    if (typeof returnValue !== "undefined") {
                        if (typeof returnValue.value == "undefined" && returnValue.errors?.length > 0 && returnValue.errors?.find(error => error.level == "error")) {
                            that.writeConsoleError(repl, command, returnValue.errors?.find(error => error.level == "error"));
                        } else {
                            that.writeConsoleEntry(repl, command, returnValue);
                        }
                    } else if (this.editor.getModel()?.getValue() == '') {
                        // not executed: the user may correct it
                        this.editor.getModel()?.setValue(command);
                    }
                    setTimeout(() => {
                        this.editor.focus();
                    }, 100);
                }, 10);

            }
        });

        this.editor.addAction({
            id: "action_arrow_up",
            label: "ArrowUp",
            keybindings: [monaco.KeyCode.UpArrow],
            precondition: '!suggestWidgetVisible && !parameterHintsVisible',
            run: () => {
                let nextHistoryPos = that.history.length - (that.historyPos + 1);
                if (nextHistoryPos >= 0) {
                    that.historyPos++;
                    let text = that.history[nextHistoryPos];
                    that.editor.setValue(text);
                    that.editor.setPosition({
                        lineNumber: 1,
                        column: text.length + 1
                    })
                    this.compileAndShowErrors();
                }
            }
        });

        this.editor.addAction({
            id: "action_arrow_down",
            label: "ArrowDown",
            keybindings: [monaco.KeyCode.DownArrow],
            precondition: '!suggestWidgetVisible && !parameterHintsVisible',
            run: () => {
                let nextHistoryPos = that.history.length - (that.historyPos - 1);
                if (nextHistoryPos <= that.history.length - 1) {
                    that.historyPos--;
                    let text = that.history[nextHistoryPos];
                    that.editor.setValue(text);
                    that.editor.setPosition({
                        lineNumber: 1,
                        column: text.length + 1
                    })
                } else {
                    that.editor.setValue("");
                    that.historyPos = 0;
                }
                this.compileAndShowErrors();
            }
        });



        this.editor.onDidChangeModelContent((e) => {
            let statement = this.editor.getModel()?.getValue();
            if (!statement) return;
            if (statement != this.lastStatement) {
                this.lastStatement = statement;

                this.compileAndShowErrors();
            }
        })


        jQuery(this.tab.headingDiv).on("mousedown", () => {
            Helper.showHelper("consoleHelper", this.main);

            setTimeout(() => {
                that.editor.focus();
            }, 500);
        });

    }

    centerEditorVertically() {
        this.editor.layout();
        let lineHeight = this.editor.getOptions().get(monaco.editor.EditorOption.lineHeight);
        let padding = Math.max(0, (this.consoleCommandline.clientHeight - lineHeight) / 2);
        this.editor.updateOptions({ padding: { top: padding, bottom: padding } });
        this.editor.layout();
    }

    /**
     * Called when the programming language changes: the console is only shown for languages with a repl,
     * its editor uses the repl's language.
     */
    adaptToRepl(repl: Repl | undefined) {
        this.tab?.setVisible(repl != null);
        if (!repl) return;

        this.monacoLanguageId = repl.monacoLanguageId;
        let model = this.editor?.getModel();
        if (model && model.getLanguageId() != repl.monacoLanguageId) {
            monaco.editor.setModelLanguage(model, repl.monacoLanguageId);
        }
    }

    compileAndShowErrors() {
        setTimeout(async () => {
            if (performance.now() - this.lastCompileTime > 390) {
                this.lastCompileTime = performance.now();
                let repl = this.main.getRepl();
                let model = this.editor.getModel();
                if (!repl || !model) return;
                let command = model.getValue(monaco.editor.EndOfLinePreference.LF, false);
                let errors = await repl.checkStatement(command);
                // the check may be asynchronous: don't show errors of an outdated statement
                if (errors && model.getValue(monaco.editor.EndOfLinePreference.LF, false) == command) {
                    this.showCompilationErrors(errors);
                }
            }
        }, 400);
    }

    showCompilationErrors(errors?: Error[]) {
        if (!errors) return;
        let monacoModel = this.main.getReplEditor()?.getModel();
        if (!monacoModel) return;

        this.errorMarker.markErrors(errors, monacoModel);

    }

    showTab() {
        this.tab.show();
    }


    writeConsoleError(repl: Repl, command: string | JQuery<HTMLElement>, error: Error) {

        if (this.tabManager == null) {
            return;
        }

        let consoleTop = jQuery(this.consoleTop);

        let commandEntry = new ConsoleEntry(repl, true, command, null, null, null, null, false);
        this.consoleEntries.push(commandEntry);
        consoleTop.append(commandEntry.$consoleEntry);


        let resultEntry = new ConsoleEntry(repl, false, null, undefined, error.message, ConsoleMessages.error() + ":", null, true, "#ff0000");
        this.consoleEntries.push(resultEntry);
        consoleTop.append(resultEntry.$consoleEntry);


        setTimeout(() => {
            consoleTop[0].scrollTop = consoleTop[0].scrollHeight;
            // resultEntry.$consoleEntry[0].scrollIntoView({ behavior: 'smooth', block: 'end' });
        }, 30);

    }

    writeConsoleEntry(repl: Repl, command: string | JQuery<HTMLElement>, value: ReplReturnValue, color: string = null) {

        if (this.tabManager == null) {
            return;
        }
        let consoleTop = jQuery(this.consoleTop);

        let commandEntry = new ConsoleEntry(repl, true, command, null, null, null, null, value == null, color);
        this.consoleEntries.push(commandEntry);
        consoleTop.append(commandEntry.$consoleEntry);

        let replReturnOutputAsString = repl.returnValueToConsoleText(value);
        if (replReturnOutputAsString) {
            let resultEntry = new ConsoleEntry(repl, false, null, value.value, replReturnOutputAsString, null, null, true, color);
            this.consoleEntries.push(resultEntry);
            consoleTop.append(resultEntry.$consoleEntry);
        }


        setTimeout(() => {
            consoleTop[0].scrollTop = consoleTop[0].scrollHeight;
            // resultEntry.$consoleEntry[0].scrollIntoView({ behavior: 'smooth', block: 'end' });
        }, 30);

    }

    clear() {
        let consoleTop = jQuery(this.consoleTop);
        consoleTop.children().remove(); // empty();
        this.consoleEntries = [];
        this.statements = [];
    }

    detachValues() {
        for (let ce of this.consoleEntries) {
            ce.detachValue();
        }
    }


    clearExceptions() {
        if (this.tabManager == null) {
            return;
        }
        let $consoleTop = jQuery(this.consoleTop);
        $consoleTop.find('.jo_exception').parents('.jo_consoleEntry').remove();
    }

    copyToClipboard() {
        copyTextToClipboard(this.statements.join("\n"));
    }

}