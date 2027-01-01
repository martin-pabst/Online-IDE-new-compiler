import { Tab } from "../../../tools/TabManager.js";
import { OutlineView } from "../../../tools/outline/OutlineView.js";
import type { OutlineNode } from "../../../tools/outline/OutlineNode.js";
import { buildJavaOutline } from "../../../tools/outline/JavaOutlineBuilder.js";
import { buildPythonOutline } from "../../../tools/outline/PythonOutlineBuilder.js";
import { buildEosOutline } from "../../../tools/outline/EosOutlineBuilder.js";
import type { CompilerFile } from "../../../compiler/common/module/CompilerFile.js";
import type { IMain } from "../../../compiler/common/IMain.js";
import { OutlineMessages } from "../../../tools/outline/OutlineMessages.js";

import '/assets/css/outline-tab.css';

/**
 * Right panel tab with the outline (classes, enums, interfaces, methods, ...) of all files of the current workspace.
 * Selecting a node opens its file and puts the cursor at the start of the declaration.
 */
export class OutlineTab extends Tab {

    #view: OutlineView;
    #fileOfNode: Map<OutlineNode, CompilerFile> = new Map();
    #cameFromEditor: boolean = false;
    #debounce: ReturnType<typeof setTimeout> | undefined;

    constructor(private main: IMain) {
        super('Outline', OutlineMessages.caption(), ['jo_outlinetab']);
        // the tab heading already says "Gliederung"; the caption line stays for its filter and collapse buttons
        this.#view = new OutlineView(this.bodyDiv, "");
        this.#view.onSelect = (node) => {
            let file = this.#fileOfNode.get(node);
            if (!file) return;
            let r = node.range;
            this.main.showProgramPosition(file, { lineNumber: r.startLineNumber, column: r.startColumn }, true);
        };
        this.onShow = () => this.update();
        // came from the editor via Ctrl + E: Escape gives the keyboard focus back to it
        this.#view.treeview.onFilterEscape = () => {
            if (!this.#cameFromEditor) return;
            this.#cameFromEditor = false;
            this.main.getMainEditor()?.focus();
        };
    }

    /** shows the tab (if necessary) and puts the keyboard focus into the filter input of the outline */
    openFilter(cameFromEditor: boolean = false) {
        this.#cameFromEditor = cameFromEditor;
        if (!this.isActive()) this.show();
        this.#view.treeview.openFilter();
    }

    /** rebuilds the outline soon (only if the tab is visible) */
    scheduleUpdate() {
        if (!this.isActive()) return;
        clearTimeout(this.#debounce);
        this.#debounce = setTimeout(() => this.update(), 500);
    }

    update() {
        let workspace = this.main.getCurrentWorkspace();
        let languageName = this.main.getCurrentProgrammingLanguage()?.name;
        let nodes: OutlineNode[] = [];
        this.#fileOfNode.clear();
        for (let file of workspace?.getFiles() ?? []) {
            if (file.isHiddenFromUser()) continue;
            let text = file.getText();
            let fileNodes: OutlineNode[] = [];
            try {
                fileNodes = languageName == "Python" ? buildPythonOutline(text)
                    : languageName == "Java" ? buildJavaOutline(text)
                    : languageName == "EOS" ? buildEosOutline(text) : [];
            } catch (e) {
                fileNodes = [];
            }
            let register = (n: OutlineNode) => { this.#fileOfNode.set(n, file); n.children.forEach(register); };
            fileNodes.forEach(register);
            nodes.push(...fileNodes);
        }
        this.#view.setNodes(nodes, 1);
    }
}
