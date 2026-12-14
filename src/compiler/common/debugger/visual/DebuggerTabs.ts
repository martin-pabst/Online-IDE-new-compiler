import { DOM } from "../../../../tools/DOM";
import { Tab, TabManager } from "../../../../tools/TabManager";
import type { IMain } from "../../IMain";
import type { Debugger } from "../Debugger";
import { VisualDebugger, VisualDebuggerLanguageSupport } from "./VisualDebugger";
import { VDM } from "./VisualDebuggerMessages";

/**
 * Debugger view of java and python: tab "Symbolic" holds the debugger view (variables, watch expressions, call stack,
 * ...), tab "Visualized" the visual debugger. Assembly keeps its view without tabs.
 */
export class DebuggerTabs {

    container: HTMLDivElement;
    tabManager: TabManager;
    symbolicTab: Tab;
    visualTab: Tab;
    /** the symbolic debugger view renders into this div */
    symbolicDiv: HTMLDivElement;
    visualDebugger?: VisualDebugger;

    #visible: boolean = false;
    #resizeObserver?: ResizeObserver;

    constructor(parent: HTMLElement) {
        this.container = DOM.makeDiv(parent, "jo_debuggerTabs");
        this.tabManager = new TabManager(this.container);

        this.symbolicTab = new Tab("symbolic", VDM.symbolic(), ["jo_debuggerTabBody"]);
        this.visualTab = new Tab("visualized", VDM.visualized(), ["jo_debuggerTabBody", "jo_visualDebuggerTab"]);
        this.tabManager.addTab(this.symbolicTab);
        this.tabManager.addTab(this.visualTab);

        this.symbolicDiv = DOM.makeDiv(this.symbolicTab.bodyDiv, "jo_symbolicDebugger");
        this.tabManager.setActive(this.symbolicTab);

        let helpIcon = DOM.makeDiv(undefined, "img_help", "jo_button", "jo_active");
        helpIcon.style.cursor = "pointer";
        helpIcon.title = VDM.help();
        helpIcon.onclick = () => {
            window.open("https://www.learnj.de/doku.php?id=api:ide_manual:start#visueller_debugger_0136_min", "_blank");
        };
        this.tabManager.insertIntoRightDiv(helpIcon);

        this.visualTab.onShow =() => this.visualDebugger?.onTabShown();
        this.container.style.display = "none";
    }

    /**
     * Creates the visual debugger after the symbolic debugger view (the language support may need it)
     */
    createVisualDebugger(main: IMain, debugger_: Debugger, support: VisualDebuggerLanguageSupport, language: string) {
        // the whole debugger view may be hidden as well (e.g. in a tab of the embedded IDE's right panel): nothing is
        // rendered then (the object graph can't be fitted into a view without size), it updates when it gets a size
        let hasSize = () => this.visualTab.bodyDiv.clientWidth > 0 && this.visualTab.bodyDiv.clientHeight > 0;
        this.visualDebugger = new VisualDebugger(main, this.visualTab.bodyDiv, support, language,
            () => this.#visible && this.visualTab.isActive() && hasSize(),
            () => this.visualTab.show());
        debugger_.visualDebugger = this.visualDebugger;
        debugger_.addFrameSelectionListener(() => this.visualDebugger?.scheduleUpdate());
        if (typeof ResizeObserver != "undefined") {
            this.#resizeObserver = new ResizeObserver(() => {
                if (hasSize()) this.visualDebugger?.onTabShown();
            });
            this.#resizeObserver.observe(this.visualTab.bodyDiv);
        }
    }

    /**
     * A program starts (the debugger view replaces the project explorer)
     */
    show() {
        this.#visible = true;
        this.container.style.display = "";
        this.visualDebugger?.onProgramStart();
    }

    /**
     * The program has ended
     */
    hide() {
        this.#visible = false;
        this.container.style.display = "none";
        this.visualDebugger?.onProgramEnd();
    }

    remove() {
        this.#resizeObserver?.disconnect();
        this.visualDebugger?.destroy();
        this.container.remove();
    }
}
