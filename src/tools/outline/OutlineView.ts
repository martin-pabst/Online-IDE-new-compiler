import { Treeview } from "../components/treeview/Treeview";
import type { TreeviewNode } from "../components/treeview/TreeviewNode";
import { OutlineMessages } from "./OutlineMessages";
import { outlineIconClasses, type OutlineNode } from "./OutlineNode";

/**
 * Tree view of an outline (see OutlineNode): one row per declaration with icon, name and detail; nodes with children
 * can be expanded and collapsed. Built on the Treeview component (with keyboard navigation). Knows nothing about
 * languages or editors: the caller builds the OutlineNodes (buildJavaOutline, buildPythonOutline) and reacts to
 * onSelect.
 */
export class OutlineView {

    /** div with the treeview; give it a size, the treeview scrolls inside of it */
    readonly element: HTMLDivElement;
    readonly treeview: Treeview<OutlineNode, OutlineNode>;
    /** called if the user selects a node (click or keys) or select() is called with invokeCallback */
    onSelect?: (node: OutlineNode) => void;

    #order: Map<OutlineNode, number> = new Map();

    /**
     * @param caption text of the treeview's caption line, which has buttons to filter the nodes and to collapse all of them
     */
    constructor(parent?: HTMLElement, caption: string = OutlineMessages.caption()) {
        this.element = document.createElement("div");
        this.element.classList.add("jo_outline");
        parent?.append(this.element);

        this.treeview = new Treeview<OutlineNode, OutlineNode>(this.element, {
            captionLine: { enabled: true, text: caption },
            withSelection: true,
            selectMultiple: false,
            withFolders: true,
            isDragAndDropSource: false,
            buttonAddElements: false,
            buttonAddFolders: false,
            buttonCollapseAll: true,
            buttonFilter: true,
            withDeleteButtons: false,
            keyboardNavigation: true,
            minHeight: 0,
            readOnlyExtractor: () => true,
            orderBy: "comparator",
            comparator: (a, b) => (this.#order.get(a) ?? 0) - (this.#order.get(b) ?? 0)
        });
        this.treeview.nodeClickedCallback = (node) => {
            if (node) this.onSelect?.(node);
        };
    }

    /**
     * @param expandDepth nodes with a depth smaller than this are expanded (1: top level nodes are shown, their
     * children are hidden behind them; 2: also the children of the top level nodes...)
     */
    setNodes(nodes: OutlineNode[], expandDepth: number = 1) {
        this.treeview.clear();
        this.#order.clear();

        let counter = 0;
        let depths = new Map<OutlineNode, number>();
        let add = (node: OutlineNode, parent: OutlineNode | undefined, depth: number) => {
            this.#order.set(node, counter++);
            depths.set(node, depth);
            let treeviewNode = this.treeview.addNode(node.children.length > 0, "", outlineIconClasses[node.kind], node, parent);
            treeviewNode.renderCaptionAsHtml = true;
            treeviewNode.caption = OutlineView.#captionHtml(node);
            for (let child of node.children) add(child, node, depth + 1);
        };
        for (let node of nodes) add(node, undefined, 0);

        this.treeview.sort();
        for (let treeviewNode of this.treeview.nodes) {
            let node = treeviewNode.externalObject;
            if (node && treeviewNode.isFolder && depths.get(node)! >= expandDepth) treeviewNode.collapse();
        }
    }

    getSelected(): OutlineNode | undefined {
        return this.treeview.getCurrentlySelectedNodes()[0]?.externalObject ?? undefined;
    }

    select(node: OutlineNode | undefined, invokeCallback: boolean = true) {
        if (!node) {
            this.treeview.unselectAllNodes(true);
            return;
        }
        let treeviewNode = this.treeview.findNodeByElement(node);
        if (!treeviewNode) return;
        this.treeview.selectNodeAndSetFocus(treeviewNode, false);
        if (invokeCallback) this.onSelect?.(node);
    }

    /** first node (in the order of the source code) for which test is true */
    find(test: (node: OutlineNode) => boolean): OutlineNode | undefined {
        return this.treeview.nodes.map(n => n.externalObject).filter(n => n != null).find(test) ?? undefined;
    }

    /** the treeview node of an outline node */
    getTreeviewNode(node: OutlineNode): TreeviewNode<OutlineNode, OutlineNode> | undefined {
        return this.treeview.findNodeByElement(node);
    }

    static #captionHtml(node: OutlineNode): string {
        let escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        return escape(node.name) + (node.detail ? ` <span class="jo_outline_detail">${escape(node.detail)}</span>` : "");
    }
}
