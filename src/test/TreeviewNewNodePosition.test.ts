import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest'

import { Treeview } from '../tools/components/treeview/Treeview';
import { TreeviewNode } from '../tools/components/treeview/TreeviewNode';

/**
 * Tests where Treeview.addNewNode places new nodes (e.g. "new workspace" in the workspace treeview).
 */

type Item = {
    id: number,
    name: string,
    isFolder: boolean,
    parentId: number | null,
    order: number,
    readonly?: boolean
}

type Node = TreeviewNode<Item, number>;

let container: HTMLDivElement;
let nextId: number;
let orderChangedCalls: Item[][];

beforeEach(() => {
    // not implemented by jsdom
    Element.prototype.scrollIntoView = () => { };
    container = document.createElement('div');
    document.body.appendChild(container);
    nextId = 1000;
    orderChangedCalls = [];
});

afterEach(() => {
    container.remove();
});

// makeEditable (inplace editor of new nodes) dispatches an event 300 ms after opening the editor. Wait for it,
// otherwise it may fire after jsdom has been torn down ("KeyboardEvent is not defined").
afterAll(async () => {
    await new Promise(resolve => setTimeout(resolve, 350));
});

function makeTreeview(orderBy: "user-defined" | "comparator"): Treeview<Item, number> {
    let tv = new Treeview<Item, number>(container, {
        captionLine: { enabled: true, text: "Test" },
        withSelection: true,
        selectMultiple: true,
        withFolders: true,
        buttonAddElements: true,
        buttonAddFolders: true,
        comparator: (a, b) => a.name > b.name ? 1 : a.name < b.name ? -1 : 0,
        keyExtractor: item => item.id,
        parentKeyExtractor: item => item.parentId,
        readOnlyExtractor: item => item.readonly ?? false,
        orderBy: orderBy,
        orderExtractor: item => item.order,
        orderSetter: (item, order) => item.order = order
    });

    tv.newNodeCallback = async (name, node) => {
        return {
            id: nextId++, name: name, isFolder: node.isFolder,
            parentId: node.getParent().externalObject?.id ?? null, order: -1
        };
    }

    tv.orderChangedCallback = async (nodes) => {
        orderChangedCalls.push(nodes.map(n => n.externalObject));
        return true;
    }

    return tv;
}

function addItem(tv: Treeview<Item, number>, id: number, name: string, isFolder: boolean, parentId: number | null, order: number, readonly: boolean = false): Node {
    return tv.addNode(isFolder, name, undefined, { id, name, isFolder, parentId, order, readonly });
}

/**
 * Folder F (A, B), folder R (read-only, contains X), workspace C
 */
function makeStandardTree(orderBy: "user-defined" | "comparator") {
    let tv = makeTreeview(orderBy);
    let F = addItem(tv, 1, "F", true, null, 0);
    let A = addItem(tv, 2, "A", false, 1, 0);
    let B = addItem(tv, 3, "B", false, 1, 1);
    let R = addItem(tv, 4, "R", true, null, 1, true);
    let X = addItem(tv, 5, "X", false, 4, 0, true);
    let C = addItem(tv, 6, "C", false, null, 2);
    tv.sort();
    return { tv, F, A, B, R, X, C };
}

/**
 * Calls addNewNode and enters the caption into the inplace editor.
 */
async function addNewNode(tv: Treeview<Item, number>, isFolder: boolean, caption: string, referenceNode?: Node): Promise<Node> {
    tv.addNewNode(isFolder, referenceNode);
    let input = <HTMLInputElement>container.querySelector('input.jo_inplaceeditor');
    expect(input, "Inplace editor for the new node expected").not.toBeNull();
    input.value = caption;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 0));
    let node = tv.nodes.find(n => n.caption == caption);
    expect(node, "New node " + caption + " expected").toBeDefined();
    return node;
}

/**
 * Simulates a click on the node. jsdom doesn't dispatch events to onpointerup properties, so the handler is called directly.
 */
function click(node: Node, ctrlKey: boolean = false) {
    let nodeLineDiv: HTMLElement = (<any>node).nodeLineDiv;
    let event = new MouseEvent('pointerup', { bubbles: true, button: 0, ctrlKey: ctrlKey });
    nodeLineDiv.onpointerup.call(nodeLineDiv, event);
}

/**
 * Returns captions of children; checks that order of DOM elements matches order of child nodes.
 */
function childCaptions(folder: Node): string[] {
    let children = folder.getChildren();
    for (let i = 0; i < children.length - 1; i++) {
        expect(children[i].getMainDiv().nextElementSibling, "DOM order must match order of child nodes in " + folder.caption)
            .toBe(children[i + 1].getMainDiv());
    }
    return children.map(c => c.caption);
}

describe('Position of new nodes in user-defined order', () => {

    test('Workspace selected: new node directly below it', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(A);
        let N = await addNewNode(tv, false, "N");
        expect(childCaptions(F)).toEqual(["A", "N", "B"]);
        expect(N.externalObject.parentId).toBe(1);
        expect(F.getChildren().map(c => c.externalObject.order)).toEqual([0, 1, 2]);
        expect(orderChangedCalls.at(-1).map(item => item.name)).toEqual(["A", "N", "B"]);
        expect(tv.getCurrentlySelectedNodes()).toEqual([N]);
    });

    test('Consecutive new nodes are placed one below the other', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(A);
        await addNewNode(tv, false, "N1");
        await addNewNode(tv, false, "N2");
        expect(childCaptions(F)).toEqual(["A", "N1", "N2", "B"]);
    });

    test('Folder selected: new node and new folder become first child', async () => {
        let { tv, F } = makeStandardTree("user-defined");
        click(F);
        await addNewNode(tv, false, "N");
        expect(childCaptions(F)).toEqual(["N", "A", "B"]);

        click(F);
        let G = await addNewNode(tv, true, "G");
        expect(G.isFolder).toBe(true);
        expect(childCaptions(F)).toEqual(["G", "N", "A", "B"]);
    });

    test('Collapsed folder selected: folder gets expanded', async () => {
        let { tv, F } = makeStandardTree("user-defined");
        click(F); // toggles F -> collapsed
        expect(F.expandCollapseComponent.state).toBe("collapsed");
        await addNewNode(tv, false, "N");
        expect(F.expandCollapseComponent.state).toBe("expanded");
        expect(childCaptions(F)).toEqual(["N", "A", "B"]);
    });

    test('Workspace on top level selected', async () => {
        let { tv, C } = makeStandardTree("user-defined");
        click(C);
        let N = await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["F", "R", "C", "N"]);
        expect(N.externalObject.parentId).toBeNull();
    });

    test('Nothing selected: new node at top of root', async () => {
        let { tv } = makeStandardTree("user-defined");
        await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["N", "F", "R", "C"]);
    });

    test('Explicit reference node (context menu) wins over selection', async () => {
        let { tv, F, A, C } = makeStandardTree("user-defined");
        click(C);
        await addNewNode(tv, false, "N1", A);
        expect(childCaptions(F)).toEqual(["A", "N1", "B"]);
        await addNewNode(tv, false, "N2", F);
        expect(childCaptions(F)).toEqual(["N2", "A", "N1", "B"]);
    });

    test('Ctrl-click: node clicked last is the reference', async () => {
        let { tv, F, A, C } = makeStandardTree("user-defined");
        click(C);
        click(A, true);
        await addNewNode(tv, false, "N");
        expect(childCaptions(F)).toEqual(["A", "N", "B"]);
    });

    test('Node clicked last was deselected (ctrl-click): first selected node is the reference', async () => {
        let { tv, F, A, C } = makeStandardTree("user-defined");
        click(C);
        click(A, true);
        click(A, true); // A has no focus -> gets deselected
        expect(tv.getCurrentlySelectedNodes()).toEqual([C]);
        await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["F", "R", "C", "N"]);
        expect(childCaptions(F)).toEqual(["A", "B"]);
    });

    test('Programmatic selection is the reference', async () => {
        let { tv, F, B } = makeStandardTree("user-defined");
        tv.selectElement(B.externalObject, false);
        await addNewNode(tv, false, "N");
        expect(childCaptions(F)).toEqual(["A", "B", "N"]);
    });

    test('Deleted reference node is ignored', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(A);
        tv.removeNodeAndItsFolderContents(A);
        await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["N", "F", "R", "C"]);
        expect(childCaptions(F)).toEqual(["B"]);
    });

    test('No new nodes inside read-only folders', async () => {
        let { tv, R, X } = makeStandardTree("user-defined");
        click(X);
        await addNewNode(tv, false, "N1");
        expect(childCaptions(tv.rootNode)).toEqual(["F", "R", "N1", "C"]);

        click(R);
        await addNewNode(tv, false, "N2");
        expect(childCaptions(tv.rootNode)).toEqual(["F", "R", "N2", "N1", "C"]);
        expect(childCaptions(R)).toEqual(["X"]);
    });

    test('Empty caption: new node is removed', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(A);
        tv.addNewNode(false);
        let input = <HTMLInputElement>container.querySelector('input.jo_inplaceeditor');
        input.value = "";
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(childCaptions(F)).toEqual(["A", "B"]);
        expect(tv.nodes.length).toBe(7);
        expect(orderChangedCalls.length).toBe(0);
    });

    test('Position is kept after re-rendering the tree from the stored order', async () => {
        let { tv, A } = makeStandardTree("user-defined");
        click(A);
        await addNewNode(tv, false, "N");
        let items = tv.getAllExternalObjects();

        container.innerHTML = "";
        let tv2 = makeTreeview("user-defined");
        for (let item of items) tv2.addNode(item.isFolder, item.name, undefined, item);
        tv2.sort();
        let F2 = tv2.nodes.find(n => n.caption == "F");
        expect(childCaptions(F2)).toEqual(["A", "N", "B"]);
    });

    test('moveNodeBelow (duplicate workspace)', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        let copy = addItem(tv, 7, "A - copy", false, 1, 0);
        await tv.moveNodeBelow(copy, A);
        expect(childCaptions(F)).toEqual(["A", "A - copy", "B"]);
        expect(F.getChildren().map(c => c.externalObject.order)).toEqual([0, 1, 2]);

        let B = F.getChildren()[2];
        await tv.moveNodeBelow(A, B);
        expect(childCaptions(F)).toEqual(["A - copy", "B", "A"]);
    });

});

describe('Position of new nodes in comparator order', () => {

    test('New node is placed in the folder of the selected node and sorted by name', async () => {
        let { tv, F, B } = makeStandardTree("comparator");
        click(B);
        await addNewNode(tv, false, "AA");
        expect(childCaptions(F)).toEqual(["A", "AA", "B"]);
        expect(orderChangedCalls.length).toBe(0);
    });

    test('New node on top level gets sorted, too', async () => {
        let { tv } = makeStandardTree("comparator");
        await addNewNode(tv, false, "D");
        expect(childCaptions(tv.rootNode)).toEqual(["C", "D", "F", "R"]);
    });

});

describe('DOM order of nodes added by addNode', () => {

    test('Nodes added into a sorted folder appear at their sorted position', () => {
        let tv = makeTreeview("comparator");
        let F = addItem(tv, 1, "F", true, null, 0);
        addItem(tv, 2, "B", false, 1, 0);
        addItem(tv, 3, "D", false, 1, 0);
        // sort() moves the folder's childrenLineDiv in front of the children's divs:
        tv.sort();
        addItem(tv, 4, "C", false, 1, 0);
        addItem(tv, 5, "A", false, 1, 0);
        addItem(tv, 6, "E", false, 1, 0);
        expect(childCaptions(F)).toEqual(["A", "B", "C", "D", "E"]);
    });

});

/**
 * Simulates a click on the caption line ("header") of the treeview.
 */
function clickCaptionLine(tv: Treeview<Item, number>) {
    let captionTextDiv: HTMLElement = (<any>tv).captionLineTextDiv;
    captionTextDiv.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
}

describe('Click on caption line', () => {

    let selectionHidden = (tv: Treeview<Item, number>) => tv.getOuterDiv().classList.contains('jo_treeview_selection_hidden');

    test('Hides the selection (but keeps it), next new node is created at the top of the root folder', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(F);
        clickCaptionLine(tv);
        expect(tv.getCurrentlySelectedNodes()).toEqual([F]);
        expect(F.hasFocus).toBe(true);
        expect(selectionHidden(tv)).toBe(true);
        let N = await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["N", "F", "R", "C"]);
        expect(childCaptions(F)).toEqual(["A", "B"]);
        // the new node is selected and the selection is visible again
        expect(tv.getCurrentlySelectedNodes()).toEqual([N]);
        expect(selectionHidden(tv)).toBe(false);
    });

    test('New folders can be created one after another in the root folder', async () => {
        let { tv } = makeStandardTree("user-defined");
        let G1 = await addNewNode(tv, true, "G1");
        // the new folder is selected, so without clicking the caption line G2 would become its child
        expect(tv.getCurrentlySelectedNodes()).toEqual([G1]);
        clickCaptionLine(tv);
        await addNewNode(tv, true, "G2");
        expect(childCaptions(tv.rootNode)).toEqual(["G2", "G1", "F", "R", "C"]);
    });

    test('Clicking a node afterwards shows the selection again, new nodes go next to it', async () => {
        let { tv, F, A } = makeStandardTree("user-defined");
        click(F);
        clickCaptionLine(tv);
        click(A);
        expect(selectionHidden(tv)).toBe(false);
        await addNewNode(tv, false, "N");
        expect(childCaptions(F)).toEqual(["A", "N", "B"]);
    });

    test('Programmatic selection shows the selection again', async () => {
        let { tv, F, C } = makeStandardTree("user-defined");
        click(F);
        clickCaptionLine(tv);
        tv.selectNodeAndSetFocus(C, false);
        expect(selectionHidden(tv)).toBe(false);
        await addNewNode(tv, false, "N");
        expect(childCaptions(tv.rootNode)).toEqual(["F", "R", "C", "N"]);
    });

});

describe('Drag and drop: insert position', () => {

    /**
     * Folder F with children A, B, C, D
     */
    function makeFolderTree() {
        let tv = makeTreeview("user-defined");
        let F = addItem(tv, 1, "F", true, null, 0);
        let nodes = ["A", "B", "C", "D"].map((name, i) => addItem(tv, 2 + i, name, false, 1, i));
        let G = addItem(tv, 10, "G", true, null, 1);
        let X = addItem(tv, 11, "X", false, null, 2);
        tv.sort();
        let [A, B, C, D] = nodes;
        return { tv, F, A, B, C, D, G, X };
    }

    // The drop index refers to the children before the dragged nodes are removed from their old position.
    test('Move node downwards inside its folder', () => {
        let { F, A } = makeFolderTree();
        F.insertNodes(3, [A]);     // between C and D
        expect(childCaptions(F)).toEqual(["B", "C", "A", "D"]);
    });

    test('Move node to the end of its folder', () => {
        let { F, A } = makeFolderTree();
        F.insertNodes(4, [A]);
        expect(childCaptions(F)).toEqual(["B", "C", "D", "A"]);
    });

    test('Move node upwards inside its folder', () => {
        let { F, D } = makeFolderTree();
        F.insertNodes(1, [D]);     // between A and B
        expect(childCaptions(F)).toEqual(["A", "D", "B", "C"]);
    });

    test('Move several nodes downwards inside their folder', () => {
        let { F, A, C } = makeFolderTree();
        F.insertNodes(4, [A, C]);
        expect(childCaptions(F)).toEqual(["B", "D", "A", "C"]);
    });

    test('Move node from another folder', () => {
        let { tv, F, X } = makeFolderTree();
        F.insertNodes(2, [X]);     // between B and C
        expect(childCaptions(F)).toEqual(["A", "B", "X", "C", "D"]);
        expect(childCaptions(tv.rootNode)).toEqual(["F", "G"]);
    });

    /**
     * jsdom does no layout, so the bounding rects are mocked: every node line is 20px high.
     */
    function mockRect(element: HTMLElement, top: number, height: number) {
        element.getBoundingClientRect = () => <DOMRect>{ top: top, bottom: top + height, height: height, left: 0, right: 200, width: 200, x: 0, y: top, toJSON: () => { } };
    }

    function mockLayout(tv: Treeview<Item, number>) {
        let y = 0;
        let layout = (node: Node) => {
            let nodeTop = y;
            if (!node.isRootNode()) {
                mockRect((<any>node).nodeLineDiv, y, 20);
                y += 20;
            }
            if (node.isRootNode() || node.expandCollapseComponent.state == "expanded") {
                node.getChildren().forEach(child => layout(child));
            }
            mockRect(node.getMainDiv(), nodeTop, y - nodeTop);
        };
        layout(tv.rootNode);
    }

    test('Folder caption line: upper quarter above the folder, rest into the folder', () => {
        let { tv, F } = makeFolderTree();
        mockLayout(tv);                     // F: 0..20, A..D: 20..100, G: 100..120, X: 120..140
        let index = (folder: Node, y: number) => folder.getDragAndDropIndexForInsertKindAsElement(0, y).index;

        expect(index(F, 2)).toBe(-1);       // upper quarter: above F (asks parent)
        expect(index(tv.rootNode, 2)).toBe(0);
        expect(index(F, 10)).toBe(0);       // middle: into F, at the top
        expect(index(F, 18)).toBe(0);       // lower quarter, F is expanded: into F, at the top
        expect(index(F, 55)).toBe(2);       // between B and C

        let G = tv.nodes.find(n => n.caption == "G");
        expect(index(G, 102)).toBe(-1);     // upper quarter of G: between F and G
        expect(index(tv.rootNode, 102)).toBe(1);
        expect(index(G, 110)).toBe(0);      // into G
        expect(index(G, 118)).toBe(-1);     // lower quarter of empty folder G: below G
        expect(index(tv.rootNode, 118)).toBe(2);
    });

    test('Lower quarter of a collapsed folder is below the folder', () => {
        let { tv, F } = makeFolderTree();
        F.collapse();
        mockLayout(tv);                     // F: 0..20, G: 20..40, X: 40..60
        expect(F.getDragAndDropIndexForInsertKindAsElement(0, 18).index).toBe(-1);
        expect(tv.rootNode.getDragAndDropIndexForInsertKindAsElement(0, 18).index).toBe(1);
        // middle: into F; its children are hidden (no layout), so the node is appended
        expect(F.getDragAndDropIndexForInsertKindAsElement(0, 10).index).toBe(4);
    });

});

test("the icon of a new node depends on the chosen option while its caption is entered", () => {
    let tv = makeTreeview("comparator");
    tv.config.defaultIconClass = (option?: string) => "img_" + (option ?? "default");
    tv.addNewNode(false, undefined, "eos");
    expect(tv.nodes.at(-1)!.iconClass).toBe("img_eos");
    tv.addNewNode(false);
    expect(tv.nodes.at(-1)!.iconClass).toBe("img_default");
});
