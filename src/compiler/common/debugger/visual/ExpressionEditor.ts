import * as monaco from 'monaco-editor';
import { DOM } from "../../../../tools/DOM";
import type { Error } from "../../Error";
import { ErrorMarker } from "../../monacoproviders/ErrorMarker";
import { ExpressionEditorContext, ExpressionEditorRegistry } from "./ExpressionEditorRegistry";
import { PROGRAM_VALUE_EXPRESSION } from "./VisualDebuggerApi";
import { VDM } from "./VisualDebuggerMessages";

export type ExpressionEditorOptions = {
    monacoLanguageId: string;
    /** code completion and signature help (java) */
    codeAssistance?: () => ExpressionEditorContext | undefined;
    /** error markers while typing; undefined: no check possible */
    check?: (text: string) => Error[] | undefined;
    onCommit: (text: string) => void;
};

/**
 * Datasource expression of the visual debugger. It's shown with syntax highlighting; a click inserts a one-line monaco
 * editor which gets the keyboard focus (with code completion and error markers based on the selected stack frame, if
 * the language supports it). Enter or losing the focus commits the expression, Escape cancels.
 */
export class ExpressionEditor {

    element: HTMLDivElement;
    #display: HTMLDivElement;
    #text: string;
    #editor?: monaco.editor.IStandaloneCodeEditor;
    #errorMarker: ErrorMarker = new ErrorMarker();
    #checkTimer?: any;
    #error?: string;

    constructor(parent: HTMLElement, text: string, private options: ExpressionEditorOptions) {
        this.#text = text;
        this.element = DOM.makeDiv(parent, "jo_vd_expression");
        this.#display = DOM.makeDiv(this.element, "jo_vd_expressionDisplay");
        this.element.addEventListener("mousedown", (event) => {
            if (this.#editor) return;
            event.preventDefault();
            this.startEditing();
        });
        this.#renderDisplay();
    }

    getText(): string {
        return this.#text;
    }

    setText(text: string) {
        this.#text = text;
        if (!this.#editor) this.#renderDisplay();
    }

    /** red border and the message as tooltip; undefined: no error */
    setError(message: string | undefined) {
        this.#error = message;
        this.element.classList.toggle("jo_vd_expressionError", message !== undefined);
        this.element.title = message ?? VDM.clickToEdit();
    }

    isEditing(): boolean {
        return this.#editor !== undefined;
    }

    #renderDisplay() {
        let text = this.#text;
        if (text == PROGRAM_VALUE_EXPRESSION) {
            this.#display.innerHTML = "";
            DOM.makeSpan(this.#display, "jo_vd_programValue").textContent = VDM.programValue();
            if (!this.#error) this.element.title = VDM.programValueTooltip();
            return;
        }
        if (text.trim() == "") {
            this.#display.innerHTML = "";
            let placeholder = DOM.makeSpan(this.#display, "jo_vd_placeholder");
            placeholder.textContent = VDM.expressionPlaceholder();
            return;
        }
        this.#display.textContent = text;
        monaco.editor.colorize(text, this.options.monacoLanguageId, { tabSize: 3 }).then(html => {
            if (this.#text == text && !this.#editor) this.#display.innerHTML = html;
        }, () => { });
        if (!this.#error) this.element.title = VDM.clickToEdit();
    }

    startEditing() {
        if (this.#editor) return;
        this.#display.style.display = "none";
        let editorDiv = DOM.makeDiv(this.element, "jo_vd_expressionEditor", "monaco-component");

        // value passed by the program: the user enters an expression instead (leaving it empty keeps the value)
        let isProgramValue = this.#text == PROGRAM_VALUE_EXPRESSION;
        let model = monaco.editor.createModel(isProgramValue ? "" : this.#text, this.options.monacoLanguageId);
        let context = this.options.codeAssistance?.();
        if (context) ExpressionEditorRegistry.register(model, context);

        let editor = monaco.editor.create(editorDiv, {
            model: model,
            automaticLayout: true,
            renderLineHighlight: "none",
            guides: { bracketPairs: false, highlightActiveIndentation: false, indentation: false },
            overviewRulerLanes: 0,
            lineNumbers: "off",
            glyphMargin: false,
            folding: false,
            lineDecorationsWidth: 0,
            lineNumbersMinChars: 0,
            fixedOverflowWidgets: true,
            fontSize: 13,
            //@ts-ignore
            fontFamily: window.javaOnlineFont == null ? "Consolas, Roboto Mono" : window.javaOnlineFont,
            minimap: { enabled: false },
            scrollbar: { vertical: "hidden", horizontal: "hidden", alwaysConsumeMouseWheel: false },
            scrollBeyondLastLine: false,
            wordWrap: "off",
            contextmenu: false,
            occurrencesHighlight: "off",
            padding: { top: 2, bottom: 2 },
            // "smart": Enter doesn't accept a suggestion that is already typed completely (context key
            // suggestionMakesTextEdit), so the commit action below gets it
            acceptSuggestionOnEnter: "smart",
            suggest: { snippetsPreventQuickSuggestions: false }
        });
        this.#editor = editor;

        // The mouse wheel zoom of the main editor is global in monaco and scales the font of all editors:
        // compensate it so that this editor keeps its fixed font size.
        let compensateZoom = () => {
            let multiplier = 1 + monaco.editor.EditorZoom.getZoomLevel() * 0.1;
            editor.updateOptions({ fontSize: 13 / multiplier });
        };
        compensateZoom();
        let zoomListener = monaco.editor.EditorZoom.onDidChangeZoomLevel(compensateZoom);

        let finished = false;
        let keyActions: monaco.IDisposable[] = [zoomListener];
        let finish = (commit: boolean) => {
            if (finished) return;
            finished = true;
            let text = model.getValue().replace(/[\r\n]+/g, " ");
            clearTimeout(this.#checkTimer);
            keyActions.forEach(action => action.dispose());
            ExpressionEditorRegistry.unregister(model);
            this.#editor = undefined;
            editor.dispose();
            model.dispose();
            editorDiv.remove();
            this.#display.style.display = "";
            if (commit && text != this.#text && !(isProgramValue && text.trim() == "")) {
                this.#text = text;
                this.#renderDisplay();
                this.options.onCommit(text);
            } else {
                this.#renderDisplay();
            }
        };

        // not editor.addCommand: its keybindings apply to all monaco editors of the page (e.g. Enter in the program
        // editor would end up here) and stay registered after dispose. addAction's keybindings only apply to this
        // editor.
        keyActions.push(editor.addAction({
            id: "jo_vd_commitExpression", label: "commit", keybindings: [monaco.KeyCode.Enter],
            keybindingContext: "!suggestWidgetVisible || !suggestionMakesTextEdit", run: () => finish(true)
        }));
        keyActions.push(editor.addAction({
            id: "jo_vd_cancelExpression", label: "cancel", keybindings: [monaco.KeyCode.Escape],
            keybindingContext: "!suggestWidgetVisible && !parameterHintsVisible", run: () => finish(false)
        }));
        editor.onDidBlurEditorWidget(() => {
            // e.g. a click into the suggest widget: focus comes back
            setTimeout(() => {
                if (!editor.hasWidgetFocus()) finish(true);
            }, 150);
        });
        editor.onDidChangeModelContent(() => {
            // one line only (e.g. pasted text)
            let value = model.getValue();
            if (/[\r\n]/.test(value)) {
                model.setValue(value.replace(/[\r\n]+/g, " "));
                return;
            }
            this.#scheduleCheck(model);
        });

        editor.focus();
        let lastLine = model.getLineCount();
        editor.setPosition({ lineNumber: lastLine, column: model.getLineMaxColumn(lastLine) });
        this.#scheduleCheck(model);
    }

    #scheduleCheck(model: monaco.editor.ITextModel) {
        if (!this.options.check) return;
        clearTimeout(this.#checkTimer);
        this.#checkTimer = setTimeout(() => {
            if (model.isDisposed()) return;
            let errors = this.options.check?.(model.getValue());
            if (errors) this.#errorMarker.markErrors(errors, model);
        }, 300);
    }

}
