import { DOM } from "../../../tools/DOM";
import { Treeview } from "../../../tools/components/treeview/Treeview";
import { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode";
import { Debugger } from "../../common/debugger/Debugger";
import { DebM } from "../../common/debugger/DebuggerMessages";
import { IMain } from "../../common/IMain";
import { PythonMessages } from "../language/PythonMessages";
// only a type import: PythonRepl imports Program, which would change the order in which the modules are evaluated
// (import cycle of the java types)
import type { PythonRepl } from "../repl/PythonRepl";
import type { DebugVariable, PauseSnapshot, StackEntry } from "../runtime/PythonProtocol";
import { PythonRuntime } from "../runtime/PythonRuntime";
import type { VisualizableValue } from "../../common/debugger/visual/VisualizableValue";
import type { DebugInfoSource } from "./DebugInfoSource";
import '/assets/css/debugger.css';

/**
 * Entry of the variables or watch treeview. path identifies a value across pauses (e.g. "v:2:f/numbers/[0]"),
 * so expanded nodes stay expanded after a single step and changed values are highlighted.
 */
type ValueEntry = {
    path: string,
    /** only for the root entries of the watch treeview */
    expression?: string,
    /** context menu: how the visual debugger can show the value (undefined: it can't) */
    visualizable?: VisualizableValue
};

function visualizableOf(value: DebugVariable): VisualizableValue | undefined {
    return value.expression && value.visualizers ? { expression: value.expression, visualizers: value.visualizers } : undefined;
}

type ValueNode = TreeviewNode<ValueEntry, ValueEntry>;

type FrameEntry = { index: number };

const CALLSTACK_POSITION_KEY = "callstackEntry";

/** the console's namespace takes the place of the stack frames (see #showConsoleNamespace) */
const CONSOLE_SNAPSHOT: PauseSnapshot = { file: -1, line: 0, stack: [{ function: "<console>", file: -1, line: 0 }] };

/** keeps quotes (StringTools.escapeHtml removes them, but they belong to python's repr of strings) */
function escapeHtml(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Debugger view of python programs, shown while a program runs. When it's paused, the view shows
 * - variables of the selected stack frame (in functions also the global variables), values of lists, dicts,
 *   sets and objects can be expanded. Values of variables, list elements, dict entries and attributes can be
 *   changed (if they are shown completely),
 * - watch expressions, evaluated in the selected stack frame,
 * - files of the workspace (only in the online IDE: the embedded IDE shows its own file list),
 * - the call stack: clicking an entry selects its frame.
 *
 * The data come from the paused program (PythonRuntime.requestDebugInfo, answered by ide_inspect.py). After
 * console statements executed while no program runs, the view shows the variables of the console's namespace
 * (PythonRepl.requestDebugInfo).
 */
export class PythonDebugger extends Debugger {

    #variablesTreeview: Treeview<ValueEntry, ValueEntry>;
    #watchTreeview: Treeview<ValueEntry, ValueEntry>;
    #callstackTreeview: Treeview<FrameEntry, FrameEntry>;

    /** paused program (undefined while the console's namespace is shown) */
    #runtime?: PythonRuntime;
    /** answers the view's requests: the paused program or the console (PythonRepl) */
    #source?: DebugInfoSource;
    #snapshot?: PauseSnapshot;
    /** PythonRuntime.getValuesVersion when the values of the current pause were requested */
    #valuesVersion: number = 0;
    /** namespace of the console shown last (PythonRepl.getSession) */
    #consoleSession?: number;
    /** selected stack frame (index into snapshot.stack, 0: innermost) */
    #frame: number = 0;
    /** incremented with each update: answers belonging to older updates are ignored */
    #generation: number = 0;

    /** values shown at the previous pause (path -> value) to highlight changed values */
    #previousValues: Map<string, string> = new Map();
    #currentValues: Map<string, string> = new Map();
    /** paths of expanded nodes */
    #expandedPaths: Set<string> = new Set();

    constructor(debuggerDiv: HTMLDivElement, withFileTreeview: boolean, main: IMain) {
        super(debuggerDiv, main);

        this.#variablesTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: { enabled: true, text: DebM.variables() },
            flexWeight: "3",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            buttonAddElements: false,
            withSelection: false,
            minHeight: 150,
            orderBy: "comparator"
        });

        this.#watchTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: { enabled: true, text: DebM.watch() },
            flexWeight: "1",
            withDeleteButtons: true,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            withSelection: false,
            minHeight: 50,
            orderBy: "comparator"
        });
        this.#initWatches();
        for (const treeview of [this.#variablesTreeview, this.#watchTreeview]) {
            treeview.contextMenuProvider = (entry) => this.visualizeMenuItems(entry?.visualizable);
        }

        if (withFileTreeview) {
            this.initFileTreeview();
        }

        this.#callstackTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: { enabled: true, text: DebM.callStack() },
            flexWeight: "1",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            buttonAddElements: false,
            withSelection: true,
            minHeight: 50,
            orderBy: "comparator"
        });

        setTimeout(() => {
            this.treeviewAccordion.onResize(true);
        }, 100);
    }

    /**
     * Called by the interpreter when the program has been paused, and by the console after statements.
     */
    public updateView(): void {
        const runtime = this.main.getInterpreter()?.scheduler?.getCurrentThread()?.externalRuntime;
        const snapshot = runtime instanceof PythonRuntime ? runtime.getPauseSnapshot() : undefined;
        if (runtime instanceof PythonRuntime && snapshot && snapshot.stack.length > 0) {
            this.#showPause(runtime, snapshot);
            return;
        }
        // the view is only shown for python, so the repl is a PythonRepl
        const repl = <PythonRepl | undefined>this.main.getRepl();
        if (repl?.state == "standalone" && typeof repl.getSession == "function") this.#showConsoleNamespace(repl);
    }

    /**
     * Stack frame selected in the call stack (index into the pause's stack, 0: innermost). Console statements are
     * executed there.
     */
    public getSelectedFrame(): number {
        return this.#frame;
    }

    #showPause(runtime: PythonRuntime, snapshot: PauseSnapshot) {
        if (runtime == this.#runtime && snapshot == this.#snapshot) {
            // the interpreter may report the same pause twice, but a console statement may have changed values
            if (runtime.getValuesVersion() == this.#valuesVersion) return;
            this.#valuesVersion = runtime.getValuesVersion();
            this.#previousValues = new Map(this.#currentValues);
            this.#refresh();
            return;
        }

        if (runtime != this.#runtime) this.#currentValues = new Map();
        this.#runtime = runtime;
        this.#source = runtime;
        this.#snapshot = snapshot;
        this.#valuesVersion = runtime.getValuesVersion();
        this.#consoleSession = undefined;
        this.#previousValues = this.#currentValues;
        this.#currentValues = new Map();
        this.#frame = 0;
        this.#hideCallstackPosition();

        this.#showCallstack();
        this.#refresh();
    }

    /**
     * Variables of the console's namespace after console statements (there's no call stack). Values changed by the
     * last statement are highlighted.
     */
    #showConsoleNamespace(repl: PythonRepl) {
        if (repl.getSession() != this.#consoleSession) this.#currentValues = new Map();
        this.#consoleSession = repl.getSession();
        this.#runtime = undefined;
        this.#source = repl;
        this.#snapshot = CONSOLE_SNAPSHOT;
        this.#previousValues = this.#currentValues;
        this.#currentValues = new Map();
        this.#frame = 0;
        this.#hideCallstackPosition();
        this.#callstackTreeview.clear();
        this.#refresh();
    }

    /**
     * Called when a program starts: values of the previous run are outdated.
     */
    public show() {
        super.show();
        this.#clear();
    }

    public hide() {
        super.hide();
        this.#hideCallstackPosition();
    }

    #clear() {
        this.#generation++;
        this.#rememberExpandedNodes(this.#variablesTreeview);
        this.#rememberExpandedNodes(this.#watchTreeview);
        this.#runtime = undefined;
        this.#source = undefined;
        this.#snapshot = undefined;
        this.#frame = 0;
        this.#variablesTreeview.clear();
        this.#callstackTreeview.clear();
        for (const node of this.#watchTreeview.nodes.slice()) {
            if (node.externalObject?.expression !== undefined) this.#evaluateWatch(node);
        }
        this.#hideCallstackPosition();
    }

    /**
     * Shows variables and watch expressions of the selected stack frame.
     */
    #refresh() {
        this.#generation++;
        this.#rememberExpandedNodes(this.#variablesTreeview);
        this.#rememberExpandedNodes(this.#watchTreeview);
        this.#showVariables();
        for (const node of this.#watchTreeview.nodes.slice()) {
            if (node.externalObject?.expression !== undefined) this.#evaluateWatch(node);
        }
    }

    #frameKey(): string {
        const stack = this.#snapshot!.stack;
        // counted from the outermost frame: stays the same while the program is inside the same function call
        return `${stack.length - this.#frame}:${stack[this.#frame].function}`;
    }

    // ----------------- variables ------------------------------------------------------

    async #showVariables() {
        const generation = this.#generation;
        const frameKey = this.#frameKey();
        const stackEntry = this.#snapshot!.stack[this.#frame];
        if (this.#isHidden(stackEntry)) {
            this.#variablesTreeview.clear();
            return;
        }
        const response = await this.#source!.requestDebugInfo({ kind: "frame", frame: this.#frame });
        if (generation != this.#generation) return;

        const treeview = this.#variablesTreeview;
        treeview.clear();
        if (!response) return;
        if (response.error) {
            this.#addNode(treeview, false, `<span class="jo_debugger_error">${escapeHtml(response.error)}</span>`, { path: "" }, undefined);
            return;
        }

        this.#addValues(treeview, response.variables ?? [], undefined, `v:${frameKey}`, "jo_debugger_localVariableIdentifier");

        if (response.globals) {
            const entry: ValueEntry = { path: `g:${stackEntry.file}` };
            const node = this.#addNode(treeview, true, `<span class="jo_debugger_fieldIdentifier">${escapeHtml(PythonMessages.globalVariables())}</span>`, entry, undefined);
            this.#addValues(treeview, response.globals, entry, entry.path, "jo_debugger_fieldIdentifier");
            node.expandCollapseComponent.setState(this.#expandedPaths.has(entry.path) ? "expanded" : "collapsed");
        }
    }

    #addNode(treeview: Treeview<ValueEntry, ValueEntry>, isFolder: boolean, captionHtml: string,
        entry: ValueEntry, parent: ValueEntry | undefined): ValueNode {
        return new TreeviewNode(treeview, isFolder, captionHtml, undefined, entry, parent, true);
    }

    /**
     * Adds nodes for the given values below parent (undefined: on top level).
     */
    #addValues(treeview: Treeview<ValueEntry, ValueEntry>, values: DebugVariable[], parent: ValueEntry | undefined,
        parentPath: string, identifierClass?: string) {
        values.forEach((value, index) => {
            const path = `${parentPath}/${value.name || index}`;
            const entry: ValueEntry = { path: path, visualizable: visualizableOf(value) };
            const node = this.#addNode(treeview, value.ref > 0, this.#caption(value, path, identifierClass), entry, parent);
            if (value.type) node.setTooltip(value.type);
            if (value.ref > 0) this.#makeExpandable(node, entry, value.ref);
            if (value.edit) this.#makeEditable(node, value.edit);
        });
    }

    /**
     * Children of a value are requested when the node is expanded for the first time (or right away if it was
     * expanded at the previous pause).
     */
    #makeExpandable(node: ValueNode, entry: ValueEntry, ref: number) {
        const generation = this.#generation;
        const source = this.#source;
        let loaded = false;
        node.removeAllExpandListeners();
        node.addExpandListener(async () => {
            if (loaded || generation != this.#generation) return;
            loaded = true;
            const response = await source?.requestDebugInfo({ kind: "children", ref: ref });
            if (generation != this.#generation || !response?.variables) return;
            this.#addValues(node.treeview, response.variables, entry, entry.path);
        });
        node.expandCollapseComponent.setState(this.#expandedPaths.has(entry.path) ? "expanded" : "collapsed");
    }

    /**
     * name = value, value highlighted if it changed since the previous pause
     * @param identifierClass css class of the name; undefined: chosen by name (index/key or attribute)
     */
    #caption(value: DebugVariable, path: string, identifierClass?: string): string {
        if (value.more) {
            return `<span class="jo_debugger_value">${value.more} ${escapeHtml(DebM.more())}</span>`;
        }
        const previous = this.#previousValues.get(path);
        this.#currentValues.set(path, value.value);
        const valueClass = "jo_debugger_value" + (previous !== undefined && previous != value.value ? " jo_debugger_pulse" : "");
        // jo_valueSpan: the text the user edits (see #makeEditable)
        const valueHtml = `<span class="${valueClass}"><span class="jo_valueSpan">${escapeHtml(value.value)}</span></span>`;
        if (!value.name) return valueHtml;

        if (!identifierClass) {
            // [0], dict keys ('a', 1, ...) or attributes
            identifierClass = /^[\[\d'"(\-{]/.test(value.name) ? "jo_debugger_index" : "jo_debugger_fieldIdentifier";
        }
        return `<span class="${identifierClass}">${escapeHtml(value.name)}</span> = ${valueHtml}`;
    }

    // ----------------- changing values ------------------------------------------------

    /**
     * Makes the value of node editable as in the java debugger view (DebuggerSymbolEntry.setCaption): a click on
     * the node starts editing, Enter or leaving the value ends it, Escape cancels it. The text is a python
     * expression, evaluated in the selected stack frame; its value replaces the value shown.
     * @param edit place of the value (see ide_inspect.py), valid only during the current generation
     */
    #makeEditable(node: ValueNode, edit: number) {
        const valueSpan = node.captionDiv.querySelector<HTMLSpanElement>(".jo_valueSpan");
        if (!valueSpan) return;
        valueSpan.classList.add("jo_valueSpanEditable");
        const generation = this.#generation;
        const shownText = valueSpan.textContent ?? "";
        let editing = false;
        let requestPending = false;
        let errorSpan: HTMLSpanElement | undefined;

        const setValue = async (text: string) => {
            requestPending = true;
            const response = await this.#source?.requestDebugInfo({ kind: "set", edit: edit, expression: text, frame: this.#frame });
            requestPending = false;
            if (generation != this.#generation) return;
            if (response && !response.error) {
                // other values may have changed as well (the list containing the value, variables referencing the
                // same object, watch expressions): show all values again, changed ones are highlighted
                this.#previousValues = new Map(this.#currentValues);
                this.#refresh();
                return;
            }
            valueSpan.textContent = shownText;
            if (response?.error) {
                errorSpan = DOM.makeSpan(node.captionDiv, "jo_debugger_error");
                errorSpan.textContent = " " + response.error;
            }
        };

        const endEditing = (commit: boolean) => {
            if (!editing) return;
            editing = false;
            valueSpan.contentEditable = "false";
            valueSpan.blur();
            // contenteditable turns spaces at the end and consecutive spaces into non-breaking spaces (matched by \s)
            const text = (valueSpan.textContent ?? "").replace(/\s/g, " ");
            // edit is only valid during the generation the node belongs to
            if (!commit || text == shownText || generation != this.#generation) {
                valueSpan.textContent = shownText;
                return;
            }
            setValue(text);
        };

        node.onClickHandler = () => {
            if (editing || requestPending || generation != this.#generation) return;
            editing = true;
            errorSpan?.remove();
            errorSpan = undefined;
            valueSpan.contentEditable = "true";
            valueSpan.focus();
            // select the whole value, so that typing replaces it
            setTimeout(() => {
                const selection = window.getSelection();
                if (!selection || document.activeElement != valueSpan) return;
                const range = document.createRange();
                range.selectNodeContents(valueSpan);
                selection.removeAllRanges();
                selection.addRange(range);
            }, 1);
        };

        valueSpan.addEventListener("blur", () => endEditing(true));
        valueSpan.addEventListener("keydown", (event) => {
            if (event.key == "Enter" || event.key == "Escape") {
                event.preventDefault();
                endEditing(event.key == "Enter");
            }
        });
    }

    #rememberExpandedNodes(treeview: Treeview<ValueEntry, ValueEntry>) {
        for (const node of treeview.nodes) {
            const path = node.externalObject?.path;
            if (!path || !node.isFolder) continue;
            if (node.expandCollapseComponent.state == "expanded") {
                this.#expandedPaths.add(path);
            } else {
                this.#expandedPaths.delete(path);
            }
        }
    }

    // ----------------- watch expressions ------------------------------------------------

    #initWatches() {
        this.#watchTreeview.newNodeCallback = async (expression: string, node: ValueNode) => {
            const entry: ValueEntry = { path: `w:${expression}`, expression: expression };
            // children of the node need it (the treeview sets it only after this callback)
            node.externalObject = entry;
            node.renderCaptionAsHtml = true;
            this.#evaluateWatch(node);
            return entry;
        };

        // only watch expressions can be deleted, not their children
        this.#watchTreeview.deleteCallback = async (entry: ValueEntry | null) => entry?.expression !== undefined;
    }

    async #evaluateWatch(node: ValueNode) {
        const entry = node.externalObject!;
        const expression = entry.expression!;
        for (const child of node.getChildren().slice()) this.#watchTreeview.removeNodeAndItsFolderContents(child);
        node.removeAllExpandListeners();

        const generation = this.#generation;
        const response = this.#snapshot && this.#source
            ? await this.#source.requestDebugInfo({ kind: "evaluate", expression: expression, frame: this.#frame })
            : undefined;
        if (generation != this.#generation) return;

        const expressionHtml = `<span class="jo_debugger_localVariableIdentifier">${escapeHtml(expression)}</span>`;
        const value = response?.variables?.[0];
        entry.visualizable = value ? visualizableOf(value) : undefined;
        if (!value) {
            const text = response?.error ? `<span class="jo_debugger_error">${escapeHtml(response.error)}</span>` : "---";
            node.caption = `${expressionHtml} = ${text}`;
            node.isFolder = false;
            return;
        }
        node.caption = this.#caption(value, entry.path, "jo_debugger_localVariableIdentifier");
        node.isFolder = value.ref > 0;
        if (value.ref > 0) this.#makeExpandable(node, entry, value.ref);
    }

    // ----------------- call stack ------------------------------------------------------

    #showCallstack() {
        const stack = this.#snapshot!.stack;
        this.#callstackTreeview.clear();
        stack.forEach((stackEntry, index) => {
            const node = this.#callstackTreeview.addNode(false, this.#frameCaption(stackEntry), undefined, { index: index }, undefined);
            node.onClickHandler = () => this.#selectFrame(index);
            if (index == this.#frame) node.setSelected(true);
        });
    }

    /** frame of a file which the user mustn't see: neither line nor variables are shown */
    #isHidden(stackEntry: StackEntry): boolean {
        return !!this.#runtime?.getRunFile(stackEntry.file)?.file.isHiddenFromUser();
    }

    #frameCaption(stackEntry: StackEntry): string {
        const stack = this.#snapshot!.stack;
        const name = stackEntry.function == "<module>" ? DebM.mainProgram() : stackEntry.function;
        if (this.#isHidden(stackEntry)) return `${name} (${this.#runtime?.getRunFile(stackEntry.file)?.displayPath})`;
        // the outermost frame is the start file: frames of other files show their file name
        if (stackEntry.file == stack[stack.length - 1].file) return `${name}:${stackEntry.line}`;
        const path = this.#runtime?.getRunFile(stackEntry.file)?.displayPath ?? "?";
        return `${name} (${path}:${stackEntry.line})`;
    }

    #selectFrame(index: number) {
        if (index == this.#frame || !this.#runtime?.getPauseSnapshot()) return;
        this.#frame = index;
        this.#showCallstackPosition();
        this.#refresh();
        this.notifyFrameSelected();
    }

    /**
     * Marks the line of the selected stack frame in the editor (the innermost frame's line has the program pointer)
     */
    #showCallstackPosition() {
        const programPointerManager = this.main.getInterpreter()?.programPointerManager;
        const stackEntry = this.#snapshot?.stack[this.#frame];
        const runFile = stackEntry ? this.#runtime?.getRunFile(stackEntry.file) : undefined;
        if (!programPointerManager || !runFile || this.#frame == 0) {
            this.#hideCallstackPosition();
            return;
        }
        programPointerManager.show({
            programOrmoduleOrFile: runFile.file,
            range: { startLineNumber: stackEntry.line, startColumn: 1, endLineNumber: stackEntry.line, endColumn: 1 }
        }, {
            key: CALLSTACK_POSITION_KEY,
            isWholeLine: true,
            className: "jo_revealCallstackEntry",
            minimapColor: "#3067ce",
            rulerColor: "#3067ce",
            beforeContentClassName: "jo_revealCallstackEntryBefore"
        });
    }

    #hideCallstackPosition() {
        this.main?.getInterpreter()?.programPointerManager?.hide(CALLSTACK_POSITION_KEY);
    }

}
