import { Treeview } from "../../../tools/components/treeview/Treeview.ts";
import { TreeviewAccordion } from "../../../tools/components/treeview/TreeviewAccordion.ts";
import { DebM } from "../../common/debugger/DebuggerMessages.ts";
import { BaseSymbolTable } from "../../common/BaseSymbolTable.ts";
import { IMain } from "../../common/IMain.ts";
import { Scheduler } from "../../common/interpreter/Scheduler.ts";
import { Thread } from "../../common/interpreter/Thread.ts";
import { ThreadState } from "../../common/interpreter/ThreadState.ts";
import type { Frame } from "../../common/interpreter/Frame.ts";
import { ProgramPointerPositionInfo } from "../../common/monacoproviders/ProgramPointerManager.ts";
import { DebuggerCallstackEntry } from "../../common/debugger/DebuggerCallstackEntry.ts";
import { DebuggerSymbolEntry } from "../../common/debugger/DebuggerSymbolEntry.ts";
import { DebuggerWatchEntry } from "../../common/debugger/DebuggerWatchEntry.ts";
import { DebuggerWatchSection } from "../../common/debugger/DebuggerWatchSection.ts";
import { SymbolTableSection } from "../../common/debugger/SymbolTableSection.ts";
import '/assets/css/debugger.css';
import { IPosition } from "../../common/range/Position.ts";
import { Range } from "../../common/range/Range.ts";
import { IRange } from "monaco-editor";
import type { InterpreterRepl } from "../../common/repl/InterpreterRepl.ts";
import { Debugger } from "../../common/debugger/Debugger.ts";
import type { JavaVisualizableValues } from "./visual/JavaVisualizableValues.ts";

/**
 * Debugger view of the languages whose programs consist of steps and whose values are javascript objects: Java, EOS
 */
export class JavaDebugger extends Debugger {

    private currentlyVisibleSymbolTableSections: SymbolTableSection[] = [];
    private showVariablesTreeview!: Treeview<DebuggerSymbolEntry, DebuggerSymbolEntry>;

    private callstackTreeview!: Treeview<DebuggerCallstackEntry, DebuggerCallstackEntry>;

    private threadsTreeview!: Treeview<Thread, Thread>;

    private watchTreeview!: Treeview<DebuggerWatchEntry, DebuggerWatchEntry>;

    private maxCallstackEntries: number = 15;

    private lastThread?: Thread;

    private watchSection: DebuggerWatchSection;

    /** frame selected in the call stack (the visual debugger evaluates its expressions there) */
    #selectedFrame?: { thread: Thread, frame: Frame };

    constructor(debuggerDiv: HTMLDivElement, withFileTreeview: boolean, 
        main: IMain) {
        super(debuggerDiv, main);

        this.initShowVariablesTreeview();
        this.initWatchTreeview();

        if (withFileTreeview) {
            this.initFileTreeview();
        }

        this.initCallstackTreeview();
        this.initThreadsTreeview();

        this.watchSection = new DebuggerWatchSection(this.watchTreeview, this);

        setTimeout(() => {
            this.treeviewAccordion.onResize(true);
        }, 100);

    }

    /**
     * Variables and watch expressions get a context menu to show them in the visual debugger
     */
    public enableVisualizeMenu(values: JavaVisualizableValues) {
        this.showVariablesTreeview.contextMenuProvider = (entry) => this.visualizeMenuItems(entry ? values.ofVariable(entry) : undefined);
        this.watchTreeview.contextMenuProvider = (entry) => this.visualizeMenuItems(entry ? values.ofWatchExpression(entry) : undefined);
    }

    private initWatchTreeview() {
        this.watchTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: {
                enabled: true,
                text: DebM.watch()
            },
            flexWeight: "1",
            withDeleteButtons: true,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            withSelection: false,
            minHeight: 50,
            orderBy: "comparator"
        });


    }

    private initThreadsTreeview() {
        this.threadsTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: {
                enabled: true,
                text: DebM.threads()
            },
            flexWeight: "1",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            buttonAddElements: false,
            withSelection: true,
            minHeight: 50,
            orderBy: "comparator",
            initialExpandCollapseState: "collapsed"
        });

    }

    private initCallstackTreeview() {
        this.callstackTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: {
                enabled: true,
                text: DebM.callStack()
            },
            flexWeight: "1",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            buttonAddElements: false,
            withSelection: true,
            minHeight: 50,
            orderBy: "comparator",
            initialExpandCollapseState: "collapsed"
        });

    }

    private initShowVariablesTreeview() {
        this.showVariablesTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: {
                enabled: true,
                text: DebM.variables()
            },
            flexWeight: "3",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            buttonAddElements: false,
            withSelection: false,
            minHeight: 200,
            orderBy: "comparator"
        });

    }

    private showThreads(scheduler: Scheduler) {
        let currentThread = scheduler.getCurrentThread();
        this.threadsTreeview.clear();

        let threadList = scheduler.getAllThreads();
        if (threadList.length == 0 && this.lastThread) {
            threadList = [this.lastThread];
        }

        for (let thread of threadList) {
            let caption = thread.name;
            let icon = "img_thread-" + ThreadState[thread.state];
            let node = this.threadsTreeview.addNode(false, caption,
                icon, thread, undefined)

            node.setTooltip(caption + "(" + ThreadState[thread.state] + ")");

            if (thread == currentThread) node.setSelected(true);
            node.onClickHandler = (t) => {
                if (!t) return;
                this.showCallstack(t);
                this.showVariablesOfFrame(t);
                let topCallstackEntry = this.callstackTreeview.nodes[0];
                if (topCallstackEntry) {
                    topCallstackEntry.select();
                }
                this.notifyFrameSelected();
            }
        }
    }

    public updateView() {
        let repl = <InterpreterRepl> this.main.getRepl();
        let currentThread = this.main.getInterpreter().scheduler.getCurrentThread();
        if (currentThread?.currentFrame && !currentThread.currentFrame.program.isReplProgram || repl.state != "standalone") {
            this.showThreadState(this.main.getInterpreter().scheduler.getCurrentThread());
            return;
        }

        // Show repl thread:
        let thread = repl.standaloneThread;
        this.showVariablesOfStandaloneRepl(thread, repl.standaloneSymbolTable);
        this.showCallstack(thread);
        this.showThreads(thread.scheduler);
        this.watchSection.update(thread.scheduler.interpreter);
    }

    private showThreadState(thread: Thread | undefined) {

        if (!thread) {
            if (this.lastThread) thread = this.lastThread;
        }

        this.lastThread = thread;

        if (!thread) return;

        this.showVariablesOfFrame(thread);
        this.showCallstack(thread);
        this.showThreads(thread.scheduler);
        this.watchSection.update(thread.scheduler.interpreter)
    }

    /**
     * Frame selected in the call stack (after each pause/step: the top frame)
     */
    public getSelectedFrame(): { thread: Thread, frame: Frame } | undefined {
        return this.#selectedFrame;
    }

    private showCallstack(thread: Thread) {
        this.callstackTreeview.clear();
        this.#selectedFrame = undefined;
        let frames = thread.frames;
        if (frames.length == 0) return;

        let count = Math.min(frames.length, this.maxCallstackEntries);
        for (let i = frames.length - 1; i >= frames.length - count; i--) {
            let frame = frames[i];
            let entry = new DebuggerCallstackEntry(frame);
            let node = this.callstackTreeview.addNode(false, entry.getCaption(), undefined,
                entry, undefined);
            node.onClickHandler = (entry) => {
                this.showVariablesOfFrame(thread, entry?.frame);
                this.showCallstackPositionInsideProgram(thread, entry);
                if (entry?.frame) {
                    this.#selectedFrame = { thread: thread, frame: entry.frame };
                    this.notifyFrameSelected();
                }
            }
            if (i == frames.length - 1) {
                node.setSelected(true);
                this.#selectedFrame = { thread: thread, frame: frame };
            }
        }

        if (count < frames.length) {
            //@ts-ignore
            this.callstackTreeview.addNode(false, `${frames.length - count} ${DebM.more()}`, undefined, "x", undefined, undefined, true);
        }
    }

    private showCallstackPositionInsideProgram(thread: Thread, entry?: DebuggerCallstackEntry) {
        if (entry?.program.isHiddenCode) thread.scheduler.interpreter.programPointerManager?.hide("callstackEntry");
        if (!entry?.range) return;
        if (entry.program.isReplProgram) {
            thread.scheduler.interpreter.programPointerManager?.hide("callstackEntry");
            return;
        }

        let position: ProgramPointerPositionInfo = {
            programOrmoduleOrFile: entry.program,
            range: entry.range
        }

        thread.scheduler.interpreter.programPointerManager?.show(position, {
            key: "callstackEntry",
            isWholeLine: true,
            className: "jo_revealCallstackEntry",
            minimapColor: "#3067ce",
            rulerColor: "#3067ce",
            beforeContentClassName: "jo_revealCallstackEntryBefore"
        })
    }

    private showVariablesOfStandaloneRepl(thread: Thread, symbolTable: BaseSymbolTable) {
        let symbolTableSection = this.currentlyVisibleSymbolTableSections.length == 1 ? this.currentlyVisibleSymbolTableSections[0] : undefined;
        if (symbolTableSection && symbolTableSection.symbolTable == symbolTable) {
            symbolTableSection.reReadSymbolTable();
        } else {
            symbolTableSection = new SymbolTableSection(this.showVariablesTreeview, symbolTable, this);
        }

        this.currentlyVisibleSymbolTableSections = [symbolTableSection];

        let position: IPosition;
        let range: IRange = { startLineNumber: 100, startColumn: 0, endLineNumber: 100, endColumn: 1e5 };
        if (range && range.startLineNumber >= 0) {
            position = Range.getStartPosition(range);
        }

        this.showVariablesTreeview.detachAllNodes();
        for (let sts of this.currentlyVisibleSymbolTableSections) {
            sts.attachNodesToTreeview();
            sts.renewValues(thread.s, 0, position);
        }

    }

    /** @param frame null: no variables, undefined: current frame */
    private showVariablesOfFrame(thread: Thread, frame: Frame | undefined | null = thread.currentFrame) {
        if (!frame) {
            this.showVariablesTreeview.clear();
            this.currentlyVisibleSymbolTableSections = [];
            return;
        }

        let callstackEntry = new DebuggerCallstackEntry(frame);

        if (!callstackEntry.symbolTable) {
            // variables of a file hidden from the user: don't keep showing those of another frame
            if (frame.program.isHiddenCode) this.showVariablesOfFrame(thread, null);
            return;
        }

        let symbolTablesToShow: BaseSymbolTable[] = [];
        let st1: BaseSymbolTable | undefined = callstackEntry.symbolTable;
        while (st1) {
            if (!st1.hiddenWhenDebugging) {
                symbolTablesToShow.unshift(st1);
            }
            st1 = st1.parent;
        }

        let remainingSymbolTableSections: SymbolTableSection[] = [];

        let firstNonFittingFound = false;
        for (let i = 0; i < this.currentlyVisibleSymbolTableSections.length; i++) {
            let sts = this.currentlyVisibleSymbolTableSections[i];
            if (i > symbolTablesToShow.length || sts.symbolTable != symbolTablesToShow[i] || firstNonFittingFound) {
                firstNonFittingFound = true;
            } else {
                remainingSymbolTableSections.push(sts);
            }
        }

        while (remainingSymbolTableSections.length < symbolTablesToShow.length) {
            let index = remainingSymbolTableSections.length;
            remainingSymbolTableSections.push(new SymbolTableSection(this.showVariablesTreeview, symbolTablesToShow[index], this));
        }

        this.currentlyVisibleSymbolTableSections = remainingSymbolTableSections;



        let position: IPosition = {
            lineNumber: Number.MAX_SAFE_INTEGER,
            column: 0
        }
        let range = callstackEntry.nextStep?.getValidRangeOrUndefined();
        if (range && range.startLineNumber >= 0) {
            position = Range.getStartPosition(range);
        }

        this.showVariablesTreeview.detachAllNodes();
        for (let sts of this.currentlyVisibleSymbolTableSections) {
            sts.attachNodesToTreeview();
            sts.renewValues(thread.s, frame.stackBase, position);
        }

    }




}