import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest'

import { Treeview } from '../tools/components/treeview/Treeview';
import { TreeviewNode } from '../tools/components/treeview/TreeviewNode';

/**
 * Tests of the treeview's filter (config option buttonFilter, Treeview.openFilter).
 */

type Item = { id: number, name: string, parentId: number | null };
type Node = TreeviewNode<Item, number>;

let container: HTMLDivElement;
let clickedItems: Item[];

beforeEach(() => {
    // not implemented by jsdom
    Element.prototype.scrollIntoView = () => { };
    container = document.createElement('div');
    document.body.appendChild(container);
    clickedItems = [];
});

afterEach(() => {
    container.remove();
});

// makeEditable (inplace editor of new nodes) dispatches an event 300 ms after opening the editor.
afterAll(async () => {
    await new Promise(resolve => setTimeout(resolve, 350));
});

function makeTreeview(buttonFilter: boolean = true): Treeview<Item, number> {
    let tv = new Treeview<Item, number>(container, {
        captionLine: { enabled: true, text: "Files" },
        withSelection: true,
        withFolders: true,
        buttonAddElements: true,
        buttonAddFolders: true,
        buttonFilter: buttonFilter,
        comparator: (a, b) => a.name > b.name ? 1 : a.name < b.name ? -1 : 0,
        keyExtractor: item => item.id,
        parentKeyExtractor: item => item.parentId,
        orderBy: "comparator"
    });
    tv.nodeClickedCallback = (item) => clickedItems.push(item);
    return tv;
}

function addItem(tv: Treeview<Item, number>, id: number, name: string, isFolder: boolean, parentId: number | null): Node {
    return tv.addNode(isFolder, name, undefined, { id, name, parentId });
}

/**
 * src (Main.java, util (Helper.java, mainHelper.java)), test (MainTest.java), readme.txt
 */
function makeStandardTree() {
    let tv = makeTreeview();
    let src = addItem(tv, 1, "src", true, null);
    let main = addItem(tv, 2, "Main.java", false, 1);
    let util = addItem(tv, 3, "util", true, 1);
    let helper = addItem(tv, 4, "Helper.java", false, 3);
    let mainHelper = addItem(tv, 5, "mainHelper.java", false, 3);
    let test = addItem(tv, 6, "test", true, null);
    let mainTest = addItem(tv, 7, "MainTest.java", false, 6);
    let readme = addItem(tv, 8, "readme.txt", false, null);
    tv.sort();
    return { tv, src, main, util, helper, mainHelper, test, mainTest, readme };
}

function iconButtons(tv: Treeview<Item, number>): HTMLElement[] {
    return Array.from(tv.outerDiv.querySelectorAll('.jo_treeview_caption .jo_iconButton'));
}

function buttonWithIcon(tv: Treeview<Item, number>, iconClass: string): HTMLElement {
    return iconButtons(tv).find(b => b.classList.contains(iconClass));
}

function pressButton(button: HTMLElement) {
    button.onpointerup.call(button, new MouseEvent('pointerup', { bubbles: true, button: 0 }));
}

function filterInput(tv: Treeview<Item, number>): HTMLInputElement {
    return tv.outerDiv.querySelector('input.jo_treeview_filter_input');
}

function typeFilter(tv: Treeview<Item, number>, text: string) {
    let input = filterInput(tv);
    input.value = text;
    input.dispatchEvent(new Event('input'));
}

function pressKey(tv: Treeview<Item, number>, key: string) {
    filterInput(tv).dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true }));
}

function isShown(node: Node): boolean {
    for (let n: Node | undefined = node; n && !n.isRootNode(); n = n.getParent()) {
        if (n.getMainDiv().classList.contains('jo_treeview_filtered_out')) return false;
    }
    return true;
}

function shownCaptions(tv: Treeview<Item, number>): string[] {
    return tv.getOrderedNodeListRecursively().filter(isShown).map(n => n.caption);
}

/**
 * Simulates a click on the node. jsdom doesn't dispatch events to onpointerup properties, so the handler is called directly.
 */
function click(node: Node, ctrlKey: boolean = false) {
    let nodeLineDiv: HTMLElement = (<any>node).nodeLineDiv;
    nodeLineDiv.onpointerup.call(nodeLineDiv, new MouseEvent('pointerup', { bubbles: true, button: 0, ctrlKey: ctrlKey }));
}

/**
 * Nodes marked as first match (selected on Enter)
 */
function markedNodes(tv: Treeview<Item, number>): Node[] {
    return tv.nodes.filter(n => !n.isRootNode() &&
        n.getMainDiv().querySelector(':scope > .jo_treeviewNode').classList.contains('jo_treeview_filter_marked'));
}

function isDisplayed(element: HTMLElement): boolean {
    return element.style.display != "none";
}

describe("Treeview filter", () => {

    test("no filter button without config option", () => {
        let tv = makeTreeview(false);
        expect(buttonWithIcon(tv, "img_filter")).toBeUndefined();
        expect(filterInput(tv)).toBeNull();
    });

    test("filter button is right of the collapse-all button", () => {
        let tv = makeTreeview();
        let leftButtons = Array.from(tv.outerDiv.querySelector('.jo_treeview_caption_buttons').children);
        let collapseAllIndex = leftButtons.findIndex(b => b.classList.contains("img_collapse-all"));
        let filterIndex = leftButtons.findIndex(b => b.classList.contains("img_filter"));
        expect(collapseAllIndex).toBeGreaterThanOrEqual(0);
        expect(filterIndex).toBe(collapseAllIndex + 1);
    });

    test("filter button opens filter input, cancel button closes it", () => {
        let { tv } = makeStandardTree();
        let captionText = <HTMLElement>tv.outerDiv.querySelector('.jo_treeview_caption_text');

        pressButton(buttonWithIcon(tv, "img_filter"));
        expect(tv.isFilterActive()).toBe(true);
        expect(isDisplayed(filterInput(tv))).toBe(true);
        expect(document.activeElement).toBe(filterInput(tv));
        expect(isDisplayed(captionText)).toBe(false);
        expect(isDisplayed(buttonWithIcon(tv, "img_filter"))).toBe(false);
        expect(isDisplayed(buttonWithIcon(tv, "img_filter-cancel"))).toBe(true);

        typeFilter(tv, "main");
        pressButton(buttonWithIcon(tv, "img_filter-cancel"));
        expect(tv.isFilterActive()).toBe(false);
        expect(isDisplayed(filterInput(tv))).toBe(false);
        expect(isDisplayed(captionText)).toBe(true);
        expect(isDisplayed(buttonWithIcon(tv, "img_filter"))).toBe(true);
        expect(isDisplayed(buttonWithIcon(tv, "img_filter-cancel"))).toBe(false);
        expect(shownCaptions(tv).length).toBe(8);
    });

    test("ESC closes the filter", () => {
        let { tv } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "xyz");
        expect(shownCaptions(tv)).toEqual([]);
        pressKey(tv, "Escape");
        expect(tv.isFilterActive()).toBe(false);
        expect(shownCaptions(tv).length).toBe(8);
    });

    test("empty filter text shows all nodes", () => {
        let { tv } = makeStandardTree();
        tv.openFilter();
        expect(shownCaptions(tv).length).toBe(8);
        typeFilter(tv, "main");
        typeFilter(tv, "");
        expect(shownCaptions(tv).length).toBe(8);
    });

    test("matching nodes are shown with their ancestors, case insensitive", () => {
        let { tv } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "MAIN");
        expect(shownCaptions(tv)).toEqual(["src", "Main.java", "util", "mainHelper.java", "test", "MainTest.java"]);
    });

    test("matching folder is shown without its non-matching contents", () => {
        let { tv } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "uti");
        expect(shownCaptions(tv)).toEqual(["src", "util"]);
    });

    test("matching text is highlighted", () => {
        let { tv, mainHelper, helper } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "HELPER");
        let spans = Array.from(mainHelper.captionDiv.querySelectorAll('.jo_treeview_filter_match')).map(s => s.textContent);
        expect(spans).toEqual(["Helper"]);
        expect(mainHelper.captionDiv.textContent).toBe("mainHelper.java");
        expect(helper.captionDiv.querySelectorAll('.jo_treeview_filter_match').length).toBe(1);

        tv.closeFilter(true);
        expect(mainHelper.captionDiv.querySelectorAll('.jo_treeview_filter_match').length).toBe(0);
        expect(mainHelper.captionDiv.textContent).toBe("mainHelper.java");
    });

    test("ancestors of matches are expanded, expand states are restored on cancel", () => {
        let { tv, src, util, test: testFolder } = makeStandardTree();
        util.collapse();
        testFolder.collapse();

        tv.openFilter();
        typeFilter(tv, "helper");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");

        // other filter text: util is no ancestor of a match any more and gets its old state
        typeFilter(tv, "maintest");
        expect(util.expandCollapseComponent.state).toBe("collapsed");
        expect(testFolder.expandCollapseComponent.state).toBe("expanded");

        pressKey(tv, "Escape");
        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("collapsed");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");
    });

    test("first matching non-folder node is marked", () => {
        let { tv, main, mainHelper } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "main");
        expect(markedNodes(tv)).toEqual([main]);

        typeFilter(tv, "mainh");
        expect(markedNodes(tv)).toEqual([mainHelper]);

        // folders are never the first match
        typeFilter(tv, "util");
        expect(markedNodes(tv)).toEqual([]);
    });

    test("Enter selects first match, closes filter and all folders but its ancestors", () => {
        let { tv, src, util, test: testFolder, mainHelper } = makeStandardTree();
        util.collapse();
        tv.openFilter();
        typeFilter(tv, "mainh");
        pressKey(tv, "Enter");

        expect(clickedItems).toEqual([mainHelper.externalObject]);
        expect(tv.getCurrentlySelectedNodes()).toEqual([mainHelper]);
        expect(tv.isFilterActive()).toBe(false);
        expect(isDisplayed(filterInput(tv))).toBe(false);
        expect(tv.getOrderedNodeListRecursively().every(isShown)).toBe(true);
        expect(markedNodes(tv)).toEqual([]);
        expect(mainHelper.captionDiv.querySelectorAll('.jo_treeview_filter_match').length).toBe(0);

        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");
    });

    test("arrow down/up cycle the marker through the visible nodes", () => {
        let { tv, src, main, util, mainHelper, test: testFolder, mainTest } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "main");
        // visible: src, Main.java, util, mainHelper.java, test, MainTest.java
        expect(markedNodes(tv)).toEqual([main]);

        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([util]);
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([mainHelper]);
        pressKey(tv, "ArrowDown");
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([mainTest]);
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([src]);       // wraps around
        pressKey(tv, "ArrowUp");
        expect(markedNodes(tv)).toEqual([mainTest]);  // wraps around
        pressKey(tv, "ArrowUp");
        expect(markedNodes(tv)).toEqual([testFolder]);

        // children of a folder the user collapsed are skipped
        util.collapse();
        pressKey(tv, "ArrowUp");
        expect(markedNodes(tv)).toEqual([util]);
        pressKey(tv, "ArrowUp");
        expect(markedNodes(tv)).toEqual([main]);

        // changing the filter text moves the marker to the first non-folder match again
        typeFilter(tv, "maint");
        expect(markedNodes(tv)).toEqual([mainTest]);
    });

    test("arrow keys without filter text cycle through all visible nodes", () => {
        // order: readme.txt, src (Main.java, util (Helper.java, mainHelper.java)), test (MainTest.java)
        let { tv, src, readme, mainTest } = makeStandardTree();
        tv.openFilter();
        expect(markedNodes(tv)).toEqual([]);
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([readme]);
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([src]);
        pressKey(tv, "ArrowUp");
        pressKey(tv, "ArrowUp");
        expect(markedNodes(tv)).toEqual([mainTest]);
    });

    test("marker stays on its node when contents change", async () => {
        let { tv, util } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "main");
        pressKey(tv, "ArrowDown");
        expect(markedNodes(tv)).toEqual([util]);
        addItem(tv, 20, "AMainFile.java", false, null);
        await Promise.resolve();
        expect(markedNodes(tv)).toEqual([util]);
    });

    test("Enter on a marked folder selects it, opens it and its ancestors, closes all others", () => {
        let { tv, src, util, test: testFolder, mainHelper } = makeStandardTree();
        util.collapse();
        tv.openFilter();
        typeFilter(tv, "mainh");
        pressKey(tv, "ArrowUp");   // mainHelper -> util
        pressKey(tv, "Enter");

        expect(clickedItems).toEqual([util.externalObject]);
        expect(tv.getCurrentlySelectedNodes()).toEqual([util]);
        expect(tv.isFilterActive()).toBe(false);
        expect(markedNodes(tv)).toEqual([]);
        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");
        expect(isShown(mainHelper)).toBe(true);
    });

    test("click on a node selects it, closes filter and all folders but its ancestors", () => {
        let { tv, src, util, test: testFolder, mainHelper } = makeStandardTree();
        util.collapse();
        tv.openFilter();
        typeFilter(tv, "main");
        click(mainHelper);

        expect(clickedItems).toEqual([mainHelper.externalObject]);
        expect(tv.getCurrentlySelectedNodes()).toEqual([mainHelper]);
        expect(tv.isFilterActive()).toBe(false);
        expect(isDisplayed(filterInput(tv))).toBe(false);
        expect(tv.getOrderedNodeListRecursively().every(isShown)).toBe(true);
        expect(markedNodes(tv)).toEqual([]);
        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");
    });

    test("click on a folder closes filter, folder stays expanded", () => {
        let { tv, src, util, test: testFolder } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "uti");
        click(util);

        expect(tv.isFilterActive()).toBe(false);
        expect(tv.getCurrentlySelectedNodes()).toEqual([util]);
        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");

        // without filter a click toggles the folder as before
        click(util);
        expect(util.expandCollapseComponent.state).toBe("collapsed");
    });

    test("ctrl-click while filtering keeps the filter", () => {
        let { tv, main, mainTest } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "main");
        click(main);
        tv.openFilter();
        typeFilter(tv, "main");
        click(mainTest, true);
        expect(tv.isFilterActive()).toBe(true);
        expect(tv.getCurrentlySelectedNodes()).toEqual([main, mainTest]);
    });

    test("Enter without non-folder match does nothing", () => {
        let { tv, test: testFolder } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "util");
        pressKey(tv, "Enter");
        expect(clickedItems).toEqual([]);
        expect(tv.isFilterActive()).toBe(true);
        expect(testFolder.expandCollapseComponent.state).toBe("expanded");
    });

    test("filter is applied again after changes", async () => {
        let { tv, readme } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "main");

        let added = addItem(tv, 9, "Other.java", false, 6);
        let addedMatching = addItem(tv, 10, "MainWindow.java", false, null);
        await Promise.resolve();
        expect(isShown(added)).toBe(false);
        expect(isShown(addedMatching)).toBe(true);

        readme.caption = "main.txt";
        await Promise.resolve();
        expect(isShown(readme)).toBe(true);
        expect(readme.captionDiv.querySelector('.jo_treeview_filter_match')?.textContent).toBe("main");

        // workspace switch: treeview is cleared and filled again
        tv.clear();
        let newMatch = addItem(tv, 11, "Mainframe.java", false, null);
        let newOther = addItem(tv, 12, "x.java", false, null);
        await Promise.resolve();
        expect(tv.isFilterActive()).toBe(true);
        expect(isShown(newMatch)).toBe(true);
        expect(isShown(newOther)).toBe(false);
    });

    test("new node closes filter, only its ancestors stay open", async () => {
        let { tv, src, util, test: testFolder, helper } = makeStandardTree();
        tv.openFilter();
        typeFilter(tv, "java");
        expect(testFolder.expandCollapseComponent.state).toBe("expanded");

        tv.addNewNode(false, helper);
        expect(tv.isFilterActive()).toBe(false);
        expect(isDisplayed(filterInput(tv))).toBe(false);
        expect(src.expandCollapseComponent.state).toBe("expanded");
        expect(util.expandCollapseComponent.state).toBe("expanded");
        expect(testFolder.expandCollapseComponent.state).toBe("collapsed");
        expect(container.querySelector('input.jo_inplaceeditor')).not.toBeNull();
        expect(tv.getOrderedNodeListRecursively().every(isShown)).toBe(true);
    });

});
