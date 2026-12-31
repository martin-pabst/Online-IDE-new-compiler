import { TreeviewAccordion } from './TreeviewAccordion.ts';
import '/assets/css/treeview.css';
import '/assets/css/icons.css';
import { ExpandCollapseState } from '../ExpandCollapseComponent.ts';
import { IconButtonComponent } from '../IconButtonComponent.ts';
import { TreeviewNode, TreeviewNodeOnClickHandler } from './TreeviewNode.ts';
import { ContextMenuItem, makeEditable, openContextMenu } from '../../HtmlTools.ts';
import { TreeviewMessages } from './TreeviewMessages.ts';
import { enableDragDropTouch } from "@dragdroptouch/drag-drop-touch";
import { AccordionElement } from './AccordionElement.ts';

export type TreeviewConfig<E, K> = {
    keyExtractor?: (object: E) => K,
    parentKeyExtractor?: (object: E) => K | undefined,
    readOnlyExtractor?: (object: E) => boolean,

    orderExtractor?: (object: E) => number,
    orderSetter?: (object: E, order: number) => void,
    comparator?: (externalElement1: E, externalElement2: E) => number,

    orderBy: "comparator" | "user-defined",

    captionLine: {
        enabled: boolean,
        text?: string,
        element?: HTMLElement
    },
    contextMenu?: {
        messageNewNode?: string,
        messageNewFolder?: (parentFolder: string) => string,
        messageRename?: string
    },
    flexWeight?: string,
    withFolders?: boolean,

    withDeleteButtons?: boolean,
    confirmDelete?: boolean,

    isDragAndDropSource?: boolean,
    minHeight?: number,
    buttonAddFolders?: boolean,

    buttonCollapseAll?: boolean,

    /**
     * Filter button in the caption line (right of the collapse-all button): replaces the caption
     * by an input whose text filters the nodes, see Treeview.openFilter. Default: false
     */
    buttonFilter?: boolean,

    /**
     * true: the filter input is always shown in the caption line (which has to be enabled), the filter is active
     * while the input isn't empty. Clicking a node keeps the filter, typing and arrow up/down select nodes,
     * Enter and Escape clear the filter. See also Treeview.filterChangedCallback. Default: false
     */
    filterAlwaysVisible?: boolean,

    buttonAddElements?: boolean,
    buttonAddElementsCaption?: string,
    addElementsOptions?: () => { object: any, caption: string, iconClass?: string }[],

    /**
     * Icon of a new node while the user enters its caption. Function: called with the option of addElementsOptions
     * which the user has chosen (undefined: none)
     */
    defaultIconClass?: string | ((optionObject?: any) => string),

    initialExpandCollapseState?: ExpandCollapseState,
    withSelection: boolean,
    selectMultiple?: boolean,
    selectWholeFolders?: boolean,
    scrollToSelectedElement?: boolean,

    /**
     * true: the node area can get the keyboard focus and is navigated with the keys arrow up/down (previous/next
     * visible node, selecting it as if clicked), arrow right (expand folder, or select its first child), Enter (expand folder), arrow left
     * (collapse folder, or select the parent), Home and End. Default: false
     */
    keyboardNavigation?: boolean
}


export type TreeviewContextMenuItem<E, K> = {
    caption: string;
    color?: string;
    callback: (element: E, node: TreeviewNode<E, K>) => void;
    subMenu?: TreeviewContextMenuItem<E, K>[]
}


export type DragKind = "copy" | "move";
export type DropInsertKind = "asElement" | "intoElement";

export type DragAndDropSource = { treeview: Treeview<any, any>, dropInsertKind: DropInsertKind, defaultDragKind: DragKind, dragKindWithCtrl?: DragKind, dragKindWithShift?: DragKind };

// Callback functions return true if changes shall be executed on treeview, false if action should get canceled
export type TreeviewRenameCallback<E, K> = (element: E, newName: string, node: TreeviewNode<E, K>) =>
    Promise<{ correctedName: string, success: boolean }>;
export type TreeviewDeleteCallback<E, K> = (element: E | null, node: TreeviewNode<E, K>) => Promise<boolean>;
export type TreeviewNewNodeCallback<E, K> = (name: string, node: TreeviewNode<E, K>, optionObject?: any) => Promise<E | null>;
export type TreeviewFilterMatchCallback<E, K> = (filterText: string, element: E, node: TreeviewNode<E, K>) => boolean;
export type TreeviewContextMenuProvider<E, K> = (element: E, node: TreeviewNode<E, K>) => TreeviewContextMenuItem<E, K>[];
export type DropEventCallback<E, K> = (sourceTreeview: Treeview<any, any>, destinationNode: TreeviewNode<E, K>, destinationChildIndex: number, dragKind: DragKind) => void;
export type OrderChangedCallback<E, K> = (nodesWithNewOrder: TreeviewNode<E, K>[]) => Promise<boolean>;

export class Treeview<E, K> extends AccordionElement {

    public static currentDragSource: Treeview<any, any> | null = null;

    public contextMenuTimer: any;
    public contextMenu: JQuery<HTMLElement>;

    public nodes: TreeviewNode<E, K>[] = [];

    public rootNode: TreeviewNode<E, K>;

    private currentSelection: TreeviewNode<E, K>[] = [];

    private lastSelectedElement?: TreeviewNode<E, K>;

    /**
     * Node the user clicked last (with or without shift/ctrl) or that got selected programmatically.
     * addNewNode inserts new nodes relative to this node, see getReferenceNodeForNewNodes.
     */
    private lastClickedNode?: TreeviewNode<E, K>;

    /**
     * True after the user clicked the caption line: addNewNode then creates new nodes at the top of the root folder.
     * Selection and focus are kept (e.g. the focused node of the file treeview is the file shown in the editor),
     * but not shown, so that the user doesn't expect new nodes next to the selected node.
     * See setNewNodesIntoRootFolder.
     */
    private newNodesIntoRootFolder: boolean = false;

    private dragDropDestinations: Treeview<any, any>[] = [];
    private dragDropSources: DragAndDropSource[] = [];

    // caption buttons
    public addElementsButton?: IconButtonComponent;
    public addFolderButton?: IconButtonComponent;
    /** called after the user closed the filter with Escape in the filter input */
    onFilterEscape?: () => void;
    /**
     * Optional: a node matches the filter if its caption contains the filter text or if this callback returns
     * true. It's called for every node each time the filter is applied.
     */
    filterMatchCallback?: TreeviewFilterMatchCallback<E, K>;
    /**
     * Only with config.filterAlwaysVisible: called after the user changed or cleared the filter text or moved
     * with arrow up/down, after the node selected by this has been reported to nodeClickedCallback.
     */
    filterChangedCallback?: (filterText: string) => void;
    private filterButton?: IconButtonComponent;
    private filterCancelButton?: IconButtonComponent;
    private filterInput?: HTMLInputElement;

    // filter state, see openFilter
    private filterActive: boolean = false;
    private filterText: string = "";
    /**
     * Node selected if the user presses Enter in the filter input: the first matching non-folder node after
     * each change of the filter text, moved with arrow up/down (see moveFilterMarker).
     */
    private filterMarkedNode?: TreeviewNode<E, K>;
    // nodes hidden by the filter (applyFilter)
    private filterHiddenNodes: Set<TreeviewNode<E, K>> = new Set();
    private filterUpdateScheduled: boolean = false;
    /**
     * Expand state of each folder before the filter changed it: applyFilter expands ancestors of
     * matching nodes and gives all other folders this state back, closeFilter restores it.
     */
    private expandStatesBeforeFilter: Map<TreeviewNode<E, K>, ExpandCollapseState> = new Map();


    config: TreeviewConfig<E, K>;

    //callbacks

    private _dropEventCallback?: DropEventCallback<E, K>;
    public get dropEventCallback(): DropEventCallback<E, K> {
        return this._dropEventCallback;
    }
    public set dropEventCallback(value: DropEventCallback<E, K>) {
        this._dropEventCallback = value;
    }

    private _renameCallback?: TreeviewRenameCallback<E, K> | undefined;
    public get renameCallback(): TreeviewRenameCallback<E, K> | undefined {
        return this._renameCallback;
    }
    public set renameCallback(value: TreeviewRenameCallback<E, K> | undefined) {
        this._renameCallback = value;
    }

    private _newNodeCallback?: TreeviewNewNodeCallback<E, K> | undefined;
    public get newNodeCallback(): TreeviewNewNodeCallback<E, K> | undefined {
        return this._newNodeCallback;
    }
    public set newNodeCallback(value: TreeviewNewNodeCallback<E, K> | undefined) {
        this._newNodeCallback = value;
    }

    private _deleteCallback?: TreeviewDeleteCallback<E, K> | undefined;
    public get deleteCallback(): TreeviewDeleteCallback<E, K> | undefined {
        return this._deleteCallback;
    }
    public set deleteCallback(value: TreeviewDeleteCallback<E, K> | undefined) {
        this._deleteCallback = value;
    }

    private _contextMenuProvider?: TreeviewContextMenuProvider<E, K> | undefined;
    public get contextMenuProvider(): TreeviewContextMenuProvider<E, K> | undefined {
        return this._contextMenuProvider;
    }
    public set contextMenuProvider(value: TreeviewContextMenuProvider<E, K> | undefined) {
        this._contextMenuProvider = value;
    }

    private _nodeClickedCallback?: TreeviewNodeOnClickHandler<E>;
    set nodeClickedCallback(och: TreeviewNodeOnClickHandler<E>) {
        this._nodeClickedCallback = och;
    }
    get nodeClickedCallback(): TreeviewNodeOnClickHandler<E> | undefined {
        return this._nodeClickedCallback;
    }

    private _orderChangedCallback?: OrderChangedCallback<E, K>;
    public get orderChangedCallback(): OrderChangedCallback<E, K> {
        return this._orderChangedCallback;
    }
    public set orderChangedCallback(value: OrderChangedCallback<E, K>) {
        this._orderChangedCallback = value;
    }


    #collapseAllRequested: boolean = false;

    constructor(parent: HTMLDivElement | TreeviewAccordion, config?: TreeviewConfig<E, K>) {

        super(parent, config);

        // The polyfill determines its drop root only once, here in the constructor: it walks up
        // from the given element to the first node with elementFromPoint (the document). If the
        // treeview is created before its parent element is attached to the document (e.g. in
        // ImportWorkspaceGUI), it ends at a detached div, and every touch drag (iPad!) fails with
        // "elementFromPoint is not a function". So we hand it a drop root that looks up the
        // element's root node lazily.
        let parentElement = this.parentElement;
        let dropRoot = {
            elementFromPoint: (x: number, y: number) => {
                let root = <Document | ShadowRoot>parentElement.getRootNode();
                return (root.elementFromPoint ? root : document).elementFromPoint(x, y);
            }
        };

        // see https://github.com/drag-drop-touch-js/dragdroptouch
        enableDragDropTouch(this.parentElement, dropRoot, {
            forceListen: false,
            dragThresholdPixels: 15,
            isPressHoldMode: true
        });

        let standardConfig: TreeviewConfig<E, K> = {
            keyExtractor: (externalObject: E) => <K><any>externalObject,
            parentKeyExtractor: undefined,

            orderBy: "comparator",

            captionLine: {
                enabled: true,
                text: TreeviewMessages.caption()
            },
            withFolders: true,

            withDeleteButtons: true,
            confirmDelete: false,

            isDragAndDropSource: true,

            contextMenu: {
                messageNewNode: TreeviewMessages.newElement(),
                messageNewFolder: (parentFolder: string) => (
                    TreeviewMessages.newFolder(parentFolder)
                ),
                messageRename: TreeviewMessages.rename()

            },
            minHeight: 150,
            initialExpandCollapseState: "expanded",
            buttonAddFolders: true,
            buttonCollapseAll: true,
            buttonFilter: false,
            buttonAddElements: true,
            buttonAddElementsCaption: TreeviewMessages.addElements(),
            withSelection: true,
            selectMultiple: true,
            selectWholeFolders: false
        }

        this._lastExpandedHeight = config?.minHeight ?? 100;
        this.#collapseAllRequested = config?.buttonCollapseAll === true;

        if (config) {
            if (config.contextMenu) {
                config.contextMenu = Object.assign(standardConfig.contextMenu, config.contextMenu);
            }
            this.config = Object.assign(standardConfig, config);
        } else {
            this.config = standardConfig;
        }

        this.rootNode = new TreeviewNode<E, K>(this, true, 'Root', undefined, undefined, null, null, true);

        this.buildCaption();

        if (this.config.filterAlwaysVisible) this.keepFocusInFilterInput();

        if (this.config.keyboardNavigation) {
            this._innerDiv.tabIndex = 0;
            this._innerDiv.classList.add("jo_treeview_keyboard");
            this._innerDiv.addEventListener("keydown", (ev) => this.onKeyDown(ev));
        }
    }

    /**
     * Nodes the user sees (not hidden by the filter, all ancestors expanded) in the order they are shown.
     */
    getVisibleNodes(): TreeviewNode<E, K>[] {
        let list: TreeviewNode<E, K>[] = [];
        let collect = (folder: TreeviewNode<E, K>) => {
            for (let child of folder.getChildren()) {
                if (this.filterHiddenNodes.has(child)) continue;
                list.push(child);
                if (child.isFolder && child.expandCollapseComponent.state == "expanded") collect(child);
            }
        }
        collect(this.rootNode);
        return list;
    }

    /**
     * Keyboard navigation, see TreeviewConfig.keyboardNavigation
     */
    private onKeyDown(ev: KeyboardEvent) {
        if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey) return;
        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "Enter"].includes(ev.key)) return;

        let visible = this.getVisibleNodes();
        if (visible.length == 0) return;
        ev.preventDefault();
        ev.stopPropagation();

        let current = this.currentSelection.find(n => visible.includes(n));
        let index = current ? visible.indexOf(current) : -1;
        let target: TreeviewNode<E, K> | undefined;

        switch (ev.key) {
            case "ArrowDown":
                target = visible[Math.min(visible.length - 1, index + 1)];
                break;
            case "ArrowUp":
                target = visible[Math.max(0, index - 1)];
                break;
            case "Home":
                target = visible[0];
                break;
            case "End":
                target = visible[visible.length - 1];
                break;
            case "Enter":
                if (current?.isFolder && current.getChildren().length > 0 && current.expandCollapseComponent.state != "expanded") current.expand();
                break;
            case "ArrowRight":
                if (!current) {
                    target = visible[0];
                } else if (current.isFolder && current.getChildren().length > 0) {
                    if (current.expandCollapseComponent.state != "expanded") {
                        current.expand();
                    } else {
                        target = current.getChildren().find(c => visible.includes(c));
                    }
                }
                break;
            case "ArrowLeft":
                if (!current) {
                    target = visible[0];
                } else if (current.isFolder && current.expandCollapseComponent.state == "expanded" && current.getChildren().length > 0) {
                    current.collapse();
                } else {
                    let parent = current.getParent();
                    if (parent && !parent.isRootNode()) target = parent;
                }
                break;
        }

        if (target && target != current) this.selectNodeByKeyboard(target);
    }

    /**
     * Selects the node as if the user had clicked it, but doesn't toggle it, and scrolls its line into view.
     */
    private selectNodeByKeyboard(node: TreeviewNode<E, K>) {
        this.closeFilterAndReveal(node);
        node.select(true);
        node.setFocus(true);
        this.lastSelectedElement = node;
        this.lastClickedNode = node;
        this.setNewNodesIntoRootFolder(false);
        node.scrollNodeLineIntoView();
    }

    configureCaptionAsDropDestination() {
        this.captionLineDiv.ondragover = (event) => {
            let dragSourceTreeview = this.getCurrentDragAndDropSource();
            if (!dragSourceTreeview) return;
            if (dragSourceTreeview.dropInsertKind == "intoElement") return;

            if (event.dataTransfer) {
                if (dragSourceTreeview) {
                    let dragKind: DragKind = dragSourceTreeview.defaultDragKind;
                    if (event.shiftKey && dragSourceTreeview.dragKindWithShift) dragKind = dragSourceTreeview.dragKindWithShift;
                    if (event.ctrlKey && dragSourceTreeview.dragKindWithCtrl) dragKind = dragSourceTreeview.dragKindWithCtrl;
                    event.dataTransfer.dropEffect = dragKind;
                } else {
                    return;
                }
            }

            this.captionLineDiv.classList.toggle('jo_treeviewNode_highlightDragDropDestination', true);
            this.innerDiv.classList.toggle('jo_treeviewNode_highlightDragDropDestination', true);
            event.stopPropagation();
            event.preventDefault();
        }

        this.captionLineDiv.ondragleave = (event) => {
            this.captionLineDiv.classList.toggle('jo_treeviewNode_highlightDragDropDestination', false);
            this.innerDiv.classList.toggle('jo_treeviewNode_highlightDragDropDestination', false);
        }

        this.captionLineDiv.ondrop = (event) => {
            this.captionLineDiv.ondragleave(event);
            event.preventDefault();
            event.stopPropagation();

            let dragSourceTreeview = this.getCurrentDragAndDropSource();
            if (!dragSourceTreeview) return;

            let dragKind: DragKind = dragSourceTreeview.defaultDragKind;
            if (event.shiftKey && dragSourceTreeview.dragKindWithShift) dragKind = dragSourceTreeview.dragKindWithShift;
            if (event.ctrlKey && dragSourceTreeview.dragKindWithCtrl) dragKind = dragSourceTreeview.dragKindWithCtrl;

            if (dragSourceTreeview.dropInsertKind == "intoElement") return;

            this.notifyDropEvent(dragSourceTreeview.treeview, this.rootNode, 0, dragKind);
        }
    }

    public addDragDropSource(source: DragAndDropSource) {
        this.dragDropSources.push(source);
        source.treeview.dragDropDestinations.push(this);
        if (this.dragDropSources.length == 1) {
            this.configureCaptionAsDropDestination();
        }
    }

    getNodeDiv(): HTMLDivElement {
        return this._innerDiv;
    }

    buildCaption() {

        if (this.config.buttonAddFolders) {
            this.addFolderButton = this.captionLineAddIconButton("img_add-folder", "right", () => {
                this.addNewNode(true);
            }, TreeviewMessages.addFolder());
        }

        if (this.config.buttonAddElements) {
            this.addElementsButton =
                this.captionLineAddIconButton("img_add", "right", () => {
                    let buttonBottomRight = this.addElementsButton.getBottomRight();
                    this.buttonAddElementsClicked(buttonBottomRight.right, buttonBottomRight.bottom);
                }, this.config.buttonAddElementsCaption);
        }

        // The default of buttonCollapseAll is true, but the button is only shown by default together with the
        // add-folder button; treeviews without folder button have to ask for it explicitly.
        if (this.config.buttonCollapseAll && (this.config.buttonAddFolders || this.#collapseAllRequested)) {
            this.captionLineAddIconButton("img_collapse-all", "left", () => {
                this.collapseAllButRootnode();
            }, TreeviewMessages.collapseAll())
        }

        if (this.config.buttonFilter || this.config.filterAlwaysVisible) {
            this.buildFilterGUI();
        }

        // Clicking the caption line hides the selection, and the next new node is created at the top of the
        // root folder (see setNewNodesIntoRootFolder). Otherwise there would be no way to create new nodes
        // in the root folder if it only contains folders.
        // Listens to pointerup because the caption's buttons and its expand/collapse component stop
        // propagation of pointerup (but not of click).
        if (this.config.withSelection && this.config.withFolders && (this.config.buttonAddElements || this.config.buttonAddFolders)) {
            this.captionLineDiv.addEventListener("pointerup", (ev) => {
                if (ev.button == 2) return;
                this.setNewNodesIntoRootFolder(true);
            });
        }

    }

    /**
     * Filter button (right of the collapse-all button) and cancel button (shown instead of the filter
     * button while the filter is open), filter input (shown instead of the caption text while the filter is open).
     * With config.filterAlwaysVisible the caption line only consists of the input and a button which clears it.
     */
    private buildFilterGUI() {
        let permanent = this.config.filterAlwaysVisible;
        let input = document.createElement("input");

        if (permanent) {
            this.filterCancelButton = new IconButtonComponent(this.captionLineButtonsRightDiv, "img_filter-cancel",
                (ev: PointerEvent) => {
                    this.clearFilter();
                    if (ev.pointerType == "mouse") input.focus();
                }, TreeviewMessages.clearFilter(), false, "append");
        } else {
            this.filterButton = new IconButtonComponent(this.captionLineButtonsLeftDiv, "img_filter",
                () => this.openFilter(), TreeviewMessages.filter(), false, "append");

            this.filterCancelButton = new IconButtonComponent(this.captionLineButtonsLeftDiv, "img_filter-cancel",
                () => this.closeFilter(true), TreeviewMessages.cancelFilter(), false, "append");
        }
        this.filterCancelButton.divElement.style.display = "none";

        this.filterInput = input;
        input.type = "text";
        input.spellcheck = false;
        input.classList.add("jo_treeview_filter_input");
        input.placeholder = permanent ? TreeviewMessages.quickFilterPlaceholder() : TreeviewMessages.filterPlaceholder();
        this.captionLineTextDiv.after(input);

        if (permanent) {
            this.captionLineDiv.classList.add("jo_treeview_caption_permanent_filter");
            this.captionLineExpandCollapseDiv.style.display = "none";
            this.captionLineTextDiv.style.display = "none";
        } else {
            input.style.display = "none";
        }

        input.addEventListener("input", () => {
            if (permanent) {
                this.onPermanentFilterInput();
            } else {
                this.filterText = input.value;
                this.applyFilter(true);
            }
        });

        input.addEventListener("keydown", (ev) => {
            switch (ev.key) {
                case "Escape":
                    if (permanent && input.value == "") break;
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (permanent) {
                        this.clearFilter();
                    } else {
                        this.closeFilter(true);
                        this.onFilterEscape?.();
                    }
                    break;
                case "Enter":
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (permanent) {
                        this.acceptFilterMarkedNode();
                    } else {
                        this.selectFilterMarkedNode();
                    }
                    break;
                case "ArrowDown":
                case "ArrowUp":
                    ev.preventDefault();
                    ev.stopPropagation();
                    this.moveFilterMarker(ev.key == "ArrowDown" ? 1 : -1);
                    break;
            }
        });

        // the caption line's pointerup handler would hide the selection (setNewNodesIntoRootFolder)
        input.addEventListener("pointerup", (ev) => ev.stopPropagation());
        input.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    }

    /**
     * config.filterAlwaysVisible: a mouse click on a node shall not take the keyboard focus from the filter input,
     * so that arrow up/down, Enter and Escape keep working. (On touch devices the focus moves, which closes the
     * on-screen keyboard.)
     */
    private keepFocusInFilterInput() {
        let pointerType: string;
        this._innerDiv.addEventListener("pointerdown", (ev) => pointerType = ev.pointerType, true);
        this._innerDiv.addEventListener("mousedown", (ev) => {
            if (pointerType != "mouse" || document.activeElement != this.filterInput) return;
            if ((<HTMLElement>ev.target).closest(".jo_treeviewNode")) ev.preventDefault();
        });
    }

    private onPermanentFilterInput() {
        if (this.filterInput.value == "") {
            this.clearFilter();
            return;
        }

        if (!this.filterActive) {
            this.filterActive = true;
            this.expandStatesBeforeFilter.clear();
            this.filterCancelButton.divElement.style.display = "";
        }

        this.filterText = this.filterInput.value;
        this.applyFilter(true);
        this.filterChangedCallback?.(this.filterText);
    }

    /**
     * config.filterAlwaysVisible: empties the filter input and shows all nodes again. The selected node stays
     * selected and visible.
     */
    clearFilter() {
        if (!this.filterInput) return;
        this.filterInput.value = "";
        if (!this.filterActive) return;

        this.closeFilter(true);

        let selectedNode = this.currentSelection[0];
        if (selectedNode) {
            selectedNode.getParent()?.expand();
            selectedNode.scrollNodeLineIntoView();
        }

        this.filterChangedCallback?.("");
    }

    /** Enter with config.filterAlwaysVisible: the marked node stays selected, the filter gets cleared */
    private acceptFilterMarkedNode() {
        let node = this.filterMarkedNode;
        if (node && !this.isSelected(node)) this.selectNodeByKeyboard(node);
        this.clearFilter();
    }

    /** text of the active filter, "" if the filter isn't active */
    getFilterText(): string {
        return this.filterActive ? this.filterText : "";
    }

    isFilterActive(): boolean {
        return this.filterActive;
    }

    /**
     * Shows the filter input instead of the caption text and the cancel button instead of the filter button.
     * While the filter text is not empty, only nodes whose caption contains it (case insensitive) and their
     * ancestors are shown, see applyFilter.
     * With config.filterAlwaysVisible it only focuses the filter input.
     */
    openFilter() {
        if (!this.filterInput) return;

        if (this.config.filterAlwaysVisible) {
            this.filterInput.focus();
            return;
        }

        if (!this.filterActive) {
            this.filterActive = true;
            this.filterText = "";
            this.filterInput.value = "";
            this.expandStatesBeforeFilter.clear();

            if (this.isCollapsed()) this.captionLineExpandCollapseComponent.setState("expanded");

            this.captionLineTextDiv.style.display = "none";
            this.filterInput.style.display = "";
            this.filterButton.divElement.style.display = "none";
            this.filterCancelButton.divElement.style.display = "";

            this.applyFilter(false);
        }

        this.filterInput.focus();
    }

    /**
     * Shows all nodes again, the caption text instead of the filter input and the filter button instead
     * of the cancel button.
     * @param restoreExpandStates true: every folder gets back the expand state it had before the filter
     * changed it.
     */
    closeFilter(restoreExpandStates: boolean) {
        if (!this.filterActive) return;
        this.filterActive = false;
        this.filterText = "";

        for (let node of this.nodes) {
            if (node.isRootNode()) continue;
            node.setFilteredOut(false);
            node.highlightFilterText(undefined);
            node.setFilterMarked(false);
        }
        this.filterMarkedNode = undefined;
        this.filterHiddenNodes.clear();

        if (restoreExpandStates) {
            this.restoreExpandStatesBeforeFilter(new Set());
        }
        this.expandStatesBeforeFilter.clear();

        if (this.filterInput) {
            this.filterInput.value = "";
            this.filterCancelButton.divElement.style.display = "none";
            if (!this.config.filterAlwaysVisible) {
                this.filterInput.style.display = "none";
                this.captionLineTextDiv.style.display = "";
                this.filterButton.divElement.style.display = "";
            }
        }
    }

    /**
     * Applies the filter again after the treeview's contents changed (nodes added, removed, renamed, sorted).
     * Coalesces all changes of the current task into one update.
     */
    scheduleFilterUpdate() {
        if (!this.filterActive || this.filterUpdateScheduled) return;
        this.filterUpdateScheduled = true;
        queueMicrotask(() => {
            this.filterUpdateScheduled = false;
            this.applyFilter(false);
        });
    }

    /**
     * Shows nodes whose caption contains the filter text (case insensitive) or for which filterMatchCallback
     * returns true, and their ancestors, hides all other nodes, highlights the filter text in the captions, expands the ancestors of matching nodes and
     * marks the first matching non-folder node (selected on Enter, see selectFilterMarkedNode).
     * An empty filter text shows all nodes.
     * @param filterTextChanged true: the marker moves to the first matching non-folder node, which is scrolled
     * into view. false (contents changed): the marker stays where it is as long as its node is visible.
     * With config.filterAlwaysVisible the marked node also gets selected, see selectMatchingNode.
     */
    private applyFilter(filterTextChanged: boolean) {
        if (!this.filterActive) return;

        let lowerCaseFilterText = this.filterText.toLocaleLowerCase();
        let orderedNodes = this.rootNode.getOrderedNodeListRecursively();

        // forget nodes which have been removed (e.g. all nodes of the file treeview after a workspace switch)
        let nodesInTree = new Set(orderedNodes);
        for (let node of [...this.expandStatesBeforeFilter.keys()]) {
            if (!nodesInTree.has(node)) this.expandStatesBeforeFilter.delete(node);
        }

        for (let node of orderedNodes) {
            if (node.isFolder && !this.expandStatesBeforeFilter.has(node)) {
                this.expandStatesBeforeFilter.set(node, node.expandCollapseComponent.state);
            }
        }

        let matchingNodes: Set<TreeviewNode<E, K>> = new Set();
        let ancestorsOfMatchingNodes: Set<TreeviewNode<E, K>> = new Set();

        if (lowerCaseFilterText.length > 0) {
            for (let node of orderedNodes) {
                let captionMatches = node.getCaptionTextForFilter().toLocaleLowerCase().indexOf(lowerCaseFilterText) >= 0;
                let callbackMatches = this.filterMatchCallback?.(this.filterText, node.externalObject, node);
                if (!captionMatches && !callbackMatches) continue;
                matchingNodes.add(node);
                for (let p = node.getParent(); p && !p.isRootNode() && !ancestorsOfMatchingNodes.has(p); p = p.getParent()) {
                    ancestorsOfMatchingNodes.add(p);
                }
            }
        }

        this.filterHiddenNodes.clear();
        for (let node of orderedNodes) {
            let visible = lowerCaseFilterText.length == 0 || matchingNodes.has(node) || ancestorsOfMatchingNodes.has(node);
            node.setFilteredOut(!visible);
            if (!visible) this.filterHiddenNodes.add(node);
            node.highlightFilterText(matchingNodes.has(node) ? lowerCaseFilterText : undefined);
        }

        this.restoreExpandStatesBeforeFilter(ancestorsOfMatchingNodes);
        for (let ancestor of ancestorsOfMatchingNodes) {
            if (ancestor.expandCollapseComponent.state != "expanded") {
                ancestor.expandCollapseComponent.setState("expanded");
            }
        }

        if (this.config.filterAlwaysVisible) {
            if (filterTextChanged) {
                this.selectMatchingNode(orderedNodes.filter(node => matchingNodes.has(node)));
            } else if (!this.getVisibleNodes().includes(this.filterMarkedNode)) {
                this.setFilterMarker(undefined, false);
            }
        } else if (filterTextChanged || !this.getVisibleNodes().includes(this.filterMarkedNode)) {
            this.setFilterMarker(orderedNodes.find(node => !node.isFolder && matchingNodes.has(node)), filterTextChanged);
        }
    }

    /**
     * config.filterAlwaysVisible: the selected node stays selected if it matches the filter, otherwise the first
     * matching node (folders included) gets selected.
     */
    private selectMatchingNode(matchingNodes: TreeviewNode<E, K>[]) {
        let selectedNode = this.currentSelection[0];
        let node = matchingNodes.includes(selectedNode) ? selectedNode : matchingNodes[0];
        this.setFilterMarker(node, true);
        if (node && node != selectedNode) this.selectNodeByKeyboard(node);
    }

    private setFilterMarker(node: TreeviewNode<E, K> | undefined, scrollIntoView: boolean) {
        if (this.filterMarkedNode && this.filterMarkedNode != node) this.filterMarkedNode.setFilterMarked(false);
        this.filterMarkedNode = node;
        if (node) {
            node.setFilterMarked(true);
            if (scrollIntoView) node.scrollNodeLineIntoView();
        }
    }

    /**
     * Arrow down (direction 1) / arrow up (direction -1) in the filter input: moves the marker to the next/previous
     * visible node (folders included), wrapping around at the end/start.
     * With config.filterAlwaysVisible the node also gets selected, and the arrows work without filter text, too.
     */
    private moveFilterMarker(direction: 1 | -1) {
        let permanent = this.config.filterAlwaysVisible;
        if (!this.filterActive && !permanent) return;
        let visibleNodes = this.getVisibleNodes();
        if (visibleNodes.length == 0) return;

        let currentNode = this.filterMarkedNode ?? (permanent ? this.currentSelection[0] : undefined);
        let index = visibleNodes.indexOf(currentNode);
        if (index < 0) {
            index = direction == 1 ? 0 : visibleNodes.length - 1;
        } else {
            index = (index + direction + visibleNodes.length) % visibleNodes.length;
        }
        if (permanent) {
            this.selectNodeByKeyboard(visibleNodes[index]);
            this.filterChangedCallback?.(this.getFilterText());
        } else {
            this.setFilterMarker(visibleNodes[index], true);
        }
    }

    /**
     * Gives every folder except the given ones the expand state it had before the filter changed it.
     */
    private restoreExpandStatesBeforeFilter(except: Set<TreeviewNode<E, K>>) {
        for (let [node, state] of this.expandStatesBeforeFilter) {
            if (except.has(node) || this.nodes.indexOf(node) < 0) continue;
            if (node.expandCollapseComponent.state != state) {
                node.expandCollapseComponent.setState(state);
            }
        }
    }

    /**
     * Enter in the filter input: closes the filter, collapses all folders except the marked node (if it is a
     * folder) and its ancestors, which get expanded, and selects the marked node as if the user had clicked it.
     * Does nothing if no node is marked.
     */
    private selectFilterMarkedNode() {
        let node = this.filterMarkedNode;
        if (!node || this.nodes.indexOf(node) < 0) return;
        this.closeFilterAndReveal(node);
        this.selectNodeAndSetFocus(node, true);
    }

    /**
     * Closes the filter (if it is open) such that node stays visible: all folders except node and its
     * ancestors get collapsed. Called if the user selects a node while the filter is open (click or Enter).
     * With config.filterAlwaysVisible the filter stays, only the marker moves to the node.
     */
    closeFilterAndReveal(node: TreeviewNode<E, K>) {
        if (!this.filterActive) return;
        if (this.config.filterAlwaysVisible) {
            this.setFilterMarker(node, false);
            return;
        }
        this.closeFilter(false);
        this.collapseAllFoldersExceptAncestorsOf(node);
        if (this.scrollToSelectedElementEnabled()) node.scrollIntoView("nearest");
    }

    /**
     * Collapses all folders except node (if it is a folder) and its ancestors, which get expanded.
     */
    private collapseAllFoldersExceptAncestorsOf(node: TreeviewNode<E, K>) {
        let ancestors: Set<TreeviewNode<E, K>> = new Set();
        for (let p: TreeviewNode<E, K> | undefined = node; p && !p.isRootNode(); p = p.getParent()) {
            ancestors.add(p);
        }
        for (let n of this.nodes) {
            if (!n.isFolder || n.isRootNode()) continue;
            if (ancestors.has(n)) {
                if (n.expandCollapseComponent.state != "expanded") n.expandCollapseComponent.setState("expanded");
            } else {
                n.collapse();
            }
        }
    }

    buttonAddElementsClicked(x: number, y: number) {
        let menuItems: ContextMenuItem[] = [];
        let optionObjectd: any = null;

        if (this.config.addElementsOptions && this.config.addElementsOptions().length > 1) {
            for (let option of this.config.addElementsOptions()) {
                menuItems.push({
                    caption: option.caption,
                    iconClass: option.iconClass,
                    callback: () => {
                        optionObjectd = option.object;
                        this.addNewNode(false, undefined, option.object);
                    }
                });
            }

            openContextMenu(menuItems, x, y);

        } else {
            this.addNewNode(false);
        }

    }

    /**
     * Inserts a new node and lets the user enter its caption. The new node is placed
     *  - as first child of referenceNode if referenceNode is a folder,
     *  - directly below referenceNode (inside the same folder) if referenceNode is no folder,
     *  - at the top of the root folder if there is no referenceNode.
     * Without referenceNode argument getReferenceNodeForNewNodes() is used, i.e. the node the user selected last.
     * New nodes are never placed inside read-only folders: they are placed directly below the
     * outermost read-only folder instead.
     *
     * After newNodeCallback has created the external object, its position is stored (user-defined order)
     * or the folder gets sorted (comparator order), see fixOrderAfterInsertingNode.
     */
    addNewNode(isFolder: boolean, referenceNode?: TreeviewNode<E, K>, optionObject?: any) {

        if (!referenceNode) referenceNode = this.getReferenceNodeForNewNodes();

        let parentFolder: TreeviewNode<E, K> = this.rootNode;
        let index: number = 0;

        if (referenceNode && !referenceNode.isRootNode()) {
            if (referenceNode.isFolder) {
                parentFolder = referenceNode;
            } else {
                parentFolder = referenceNode.getParent() ?? this.rootNode;
                index = parentFolder.getChildren().indexOf(referenceNode) + 1;
            }
        }

        while (!parentFolder.isRootNode() && parentFolder.readOnly) {
            let readOnlyFolder = parentFolder;
            parentFolder = readOnlyFolder.getParent() ?? this.rootNode;
            index = parentFolder.getChildren().indexOf(readOnlyFolder) + 1;
        }

        if (this.filterActive) {
            // The new node shall be visible: close the filter, only the new node's ancestors stay open.
            this.closeFilter(false);
            this.collapseAllFoldersExceptAncestorsOf(parentFolder);
        }

        if (!parentFolder.isRootNode()) {
            parentFolder.expand();
        }

        let defaultIconClass = this.config.defaultIconClass;
        if (typeof defaultIconClass == "function") defaultIconClass = defaultIconClass(optionObject);
        let node = this.addNode(isFolder, "", isFolder ? undefined : defaultIconClass, null,
            parentFolder.isRootNode() ? undefined : parentFolder.ownKey);
        parentFolder.insertChildAt(node, index);
        if (this.scrollToSelectedElementEnabled()) node.scrollIntoView("nearest");

        makeEditable(node.captionDiv, node.captionDiv, async (newContentHtmlEscaped: string, newContent: string) => {

            if(newContent == ''){
                node.destroy(true);
                return;
            }
            node.renderCaptionAsHtml = false;
            node.caption = newContent;
            if (this.newNodeCallback) {
                let externalObject = await this.newNodeCallback(newContent, node, optionObject);
                if (externalObject == null) {
                    // cancel!
                    this.removeNodeAndItsFolderContents(node);
                } else {
                    node.externalObject = externalObject;
                    this.selectNodeAndSetFocus(node, false);
                    await this.fixOrderAfterInsertingNode(node);
                    if (this.scrollToSelectedElementEnabled()) node.scrollIntoView();
                }
            }
        })

    }

    /**
     * Node relative to which addNewNode inserts new nodes: the node clicked last if it is still selected,
     * otherwise the first selected node. Nodes that have been removed from this treeview are ignored.
     * Returns undefined if there is no such node or if the user clicked the caption line
     * (see setNewNodesIntoRootFolder).
     */
    getReferenceNodeForNewNodes(): TreeviewNode<E, K> | undefined {
        if (this.newNodesIntoRootFolder) return undefined;

        let isInTreeview = (node: TreeviewNode<E, K> | undefined) =>
            node != null && !node.isRootNode() && this.nodes.indexOf(node) >= 0;

        if (isInTreeview(this.lastClickedNode) && this.isSelected(this.lastClickedNode)) {
            return this.lastClickedNode;
        }

        return this.currentSelection.find(isInTreeview);
    }

    setLastClickedNode(node: TreeviewNode<E, K>) {
        this.lastClickedNode = node;
        this.setNewNodesIntoRootFolder(false);
    }

    /**
     * true: the selection is kept but not shown (css class jo_treeview_selection_hidden), and new nodes are created
     * at the top of the root folder. Set when the user clicks the caption line; reset as soon as the user clicks
     * or drags a node or a node gets selected programmatically (e.g. a new node after it has been created).
     */
    setNewNodesIntoRootFolder(value: boolean) {
        this.newNodesIntoRootFolder = value;
        this._outerDiv.classList.toggle('jo_treeview_selection_hidden', value);
    }

    isSelectionHidden(): boolean {
        return this.newNodesIntoRootFolder;
    }

    /**
     * Moves node directly below referenceNode (into the folder of referenceNode) and then stores the new order
     * (user-defined order) or sorts the folder (comparator order).
     */
    async moveNodeBelow(node: TreeviewNode<E, K>, referenceNode: TreeviewNode<E, K>) {
        let parentFolder = referenceNode.getParent();
        if (!parentFolder || node == referenceNode) return;
        node.getParent()?.remove(node);
        parentFolder.insertChildAt(node, parentFolder.getChildren().indexOf(referenceNode) + 1);
        await this.fixOrderAfterInsertingNode(node);
    }

    /**
     * Called after node was inserted at a position chosen by the treeview (not by the comparator):
     *  - user-defined order: the order of all siblings is set according to their current position
     *    (orderSetter) and reported to orderChangedCallback, so that the position is kept after reloading.
     *  - comparator order: the siblings are sorted.
     */
    private async fixOrderAfterInsertingNode(node: TreeviewNode<E, K>) {
        let parentFolder = node.getParent();
        if (!parentFolder) return;
        if (this.config.orderBy == "user-defined" && this.config.orderSetter && this.config.orderExtractor) {
            await parentFolder.reorder();
        } else {
            parentFolder.sort();
        }
    }

    private scrollToSelectedElementEnabled(): boolean {
        return typeof this.config.scrollToSelectedElement === "undefined" || this.config.scrollToSelectedElement;
    }

    /**
     * Convenience method to create new nodes.
     * This method allows adding child nodes before their parent-nodes and
     * places them inside the correct parent-node when it is added later
     * @returns 
     */
    addNode(isFolder: boolean, caption: string, iconClass: string | undefined,
        externalElement: E, parentKey?: K): TreeviewNode<E, K> {

        let node = new TreeviewNode(this, isFolder, caption, iconClass,
            externalElement, parentKey);

        this.adjustFoldersByExternalObjectRelations();

        return node;
    }

    addNodeInternal(node: TreeviewNode<E, K>) {
        if (this.nodes.indexOf(node) < 0) this.nodes.push(node);
    }


    // public initialRenderAll() {
    //     let renderedExternalReferences: Map<any, boolean> = new Map();

    //     // the following algorithm ensures that parents are rendered before their children:
    //     let elementsToRender = this.nodes.slice();
    //     let done: boolean = false;

    //     while (!done) {

    //         done = true;

    //         for (let i = 0; i < elementsToRender.length; i++) {
    //             let e = elementsToRender[i];
    //             if (e.parentExternalReference == null || renderedExternalReferences.get(e.parentExternalReference) != null) {
    //                 e.render();
    //                 e.findAndCorrectParent();
    //                 renderedExternalReferences.set(e.externalReference, true);
    //                 elementsToRender.splice(i, 1);
    //                 i--;
    //                 done = false;
    //             }
    //         }
    //     }

    //     this.nodes.forEach(node => node.adjustLeftMarginToDepth());

    //     if (this.config.comparator) {
    //         this.rootNode.sort(this.config.comparator);
    //     }

    // }

    findParent(node: TreeviewNode<E, K>): TreeviewNode<E, K> | undefined {
        let parent = node.parentKey == null ? this.rootNode : <TreeviewNode<E, K> | undefined>this.nodes.find(e => e.ownKey == node.parentKey);

        // Don't accept cycles in parent-child-graph:
        if (parent == node) parent = null;
        if (parent != null) {
            if (parent.isRootNode()) return parent;
            let p: TreeviewNode<E, K> | undefined = parent;
            do {
                p = p.getParent();
            } while (p != null && p != parent && p != node && !p.isRootNode());

            if (p != null && !p.isRootNode()) {
                parent = undefined;     // cyclic reference found!
            }
        }

        return parent == null ? this.rootNode : parent;
    }


    unfocusAllNodes() {
        this.nodes.forEach(el => el.setFocus(false));
    }

    selectElement(element: E, invokeCallback: boolean, scrollIntoView: boolean = true) {
        if (!element) {
            this.unselectAllNodes(true);
            return;
        }
        let node = this.findNodeByElement(element);
        this.selectNodeAndSetFocus(node, invokeCallback, scrollIntoView);
    }

    selectNodeAndSetFocus(node: TreeviewNode<E, K>, invokeCallback: boolean, scrollIntoView: boolean = true) {
        if (!node) return;
        node.select(invokeCallback);
        node.setFocus(true);
        this.lastSelectedElement = node;
        this.lastClickedNode = node;
        this.setNewNodesIntoRootFolder(false);
        node.expand();
        if (this.scrollToSelectedElementEnabled() && scrollIntoView) {
            node.scrollIntoView();
        }
    }

    unselectAllNodes(withUnfocus: boolean) {
        this.nodes.forEach(el => {
            el.setSelected(false);
        });
        this.currentSelection = [];
    }

    addToSelection(node: TreeviewNode<E, K>) {
        if (this.currentSelection.indexOf(node) < 0) this.currentSelection.push(node);
        node.setSelected(true)
    }

    removeFromSelection(node: TreeviewNode<E, K>) {
        let index = this.currentSelection.indexOf(node);
        if (index >= 0) {
            this.currentSelection.splice(index, 1);
            node.setSelected(false)
        }
    }

    setLastSelectedElement(el: TreeviewNode<E, K>) {
        this.lastSelectedElement = el;
    }

    getOrderedNodeListRecursively(): TreeviewNode<E, K>[] {
        return this.rootNode.getOrderedNodeListRecursively();
    }

    expandSelectionTo(selectedElement: TreeviewNode<E, K>) {
        if (this.lastSelectedElement) {
            let list = this.rootNode.getOrderedNodeListRecursively();
            let index1 = list.indexOf(this.lastSelectedElement);
            let index2 = list.indexOf(selectedElement);
            if (index1 >= 0 && index2 >= 0) {
                if (index2 < index1) {
                    let z = index1;
                    index1 = index2;
                    index2 = z;
                }
                this.unselectAllNodes(false);
                for (let i = index1; i <= index2; i++) {
                    list[i].setSelected(true);
                    this.currentSelection.push(list[i]);
                }
            }
        }
    }

    removeNodeAndItsFolderContents(node: TreeviewNode<E, K>) {

        if (node.isFolder) {
            for (let childNode of node.getChildren()) {
                this.removeNodeAndItsFolderContents(childNode);
            }
        }

        let index = this.nodes.indexOf(node);
        if (index >= 0) this.nodes.splice(index, 1);
        node.destroy(false);
    }

    removeElementAndItsFolderContents(element: E) {
        try {
            let node = this.findNodeByElement(element);
            if (node) this.removeNodeAndItsFolderContents(node);
        } catch(e) {
            console.error(e);
        }
    }

    findNodeByElement(element: E) {
        return this.nodes.find(node => node.externalObject == element);
    }

    setIconClassForElement(element: E, iconClass: string) {
        let node = this.findNodeByElement(element);
        if (node) node.iconClass = iconClass;
    }

    getCurrentlySelectedNodes(): TreeviewNode<E, K>[] {
        return this.currentSelection;
    }

    getOrderedListOfCurrentlySelectedNodes(): TreeviewNode<E, K>[] {
        let list: TreeviewNode<E, K>[] = [];
        for (let node of this.getOrderedNodeListRecursively()) {
            if (this.currentSelection.indexOf(node) >= 0) {
                list.push(node);
            }
        }
        return list;
    }

    startStopDragDrop(start: boolean) {
        this._outerDiv.classList.toggle("jo_dragdrop", start);
        for (let dd of this.dragDropDestinations) {
            dd._outerDiv.classList.toggle("jo_dragdrop", start);
        }
        if (!start) {
            // ESC or a drop outside a destination ends the drag without dragleave
            this.clearDragDropHighlights();
        }
    }

    /**
     * Removes drop highlights and insert lines of all treeviews taking part in the current drag. Called at the start
     * of every dragover, so that only the current destination is highlighted.
     */
    clearDragDropHighlights() {
        let involved = new Set<Treeview<any, any>>([this, ...this.dragDropDestinations, ...this.dragDropSources.map(src => src.treeview)]);
        for (let tv of involved) {
            tv.nodes.forEach(node => node.stopDragAndDrop());
        }
    }

    getDragGhost(): HTMLElement {
        let element = document.createElement("div");
        element.classList.add('jo_treeview_drag_ghost');
        element.style.top = "-10000px";
        if (this.currentSelection.length == 1) {
            element.textContent = this.currentSelection[0].caption;
        } else {
            element.textContent = this.currentSelection.length + " " + TreeviewMessages.elementsFolders();
        }
        document.body.appendChild(element);
        return element;
    }

    removeDragGhost() {
        let ghosts = document.getElementsByClassName('jo_treeview_drag_ghost');
        for (let index = 0; index < ghosts.length; index++) {
            let ghost = ghosts.item(index);
            ghost?.remove();
        }
    }

    isSelected(node: TreeviewNode<E, K>) {
        return this.currentSelection.indexOf(node) >= 0;
    }

    clear() {
        this.nodes = [this.rootNode];
        this.rootNode.removeChildren();
        this.filterMarkedNode = undefined;
        this.scheduleFilterUpdate();
    }

    detachAllNodes() {
        for (let node of this.nodes.slice()) {
            if (node !== this.rootNode) node.detach();
        }
    }

    public sort() {
        this.rootNode?.sort();
    }

    public adjustFoldersByExternalObjectRelations() {
        let nodesWithIncorrectParentFolder = this.nodes.filter(node =>
            !node.isRootNode() && node.parentKey != null && node.getParent() == this.rootNode);
        if (nodesWithIncorrectParentFolder.length == 0) return;

        let ownKeyToNodeMap: Map<K, TreeviewNode<E, K>> = new Map();

        // register all correctly placed folders
        for (let node of this.rootNode.getOrderedNodeListRecursively()) {
            if (node.isFolder && nodesWithIncorrectParentFolder.indexOf(node) < 0) {
                ownKeyToNodeMap.set(node.ownKey, node);
            }
        }

        let orderedObjects: TreeviewNode<E, K>[] = [];

        let oldSize: number = -1;
        while (orderedObjects.length > oldSize) {
            oldSize = orderedObjects.length;
            for (let node of nodesWithIncorrectParentFolder.slice()) {
                if (ownKeyToNodeMap.get(node.parentKey) != null) {
                    orderedObjects.push(node);
                    if (node.isFolder) ownKeyToNodeMap.set(node.ownKey, node);
                    nodesWithIncorrectParentFolder.splice(nodesWithIncorrectParentFolder.indexOf(node), 1);
                }
            }
        }

        for (let node of orderedObjects) {
            node.findAndCorrectParent();
        }

        this.adjustAllLeftMarginsToDepth();
    }

    adjustAllLeftMarginsToDepth() {
        for (let node of this.nodes) {
            node.adjustLeftMarginToDepth();
        }
    }

    setVisible(isVisible: boolean) {
        this._outerDiv.style.display = isVisible ? "" : "none";
    }

    size(withFolders: boolean): number {
        if (withFolders) return this.nodes.length;
        return this.nodes.filter(n => !n.isFolder).length;
    }

    notifyDropEvent(sourceTreeview: Treeview<any, any>, destinationNode: TreeviewNode<E, K>, destinationChildIndex: number, dragKind: DragKind) {
        if (this.dropEventCallback) {
            this.dropEventCallback(sourceTreeview, destinationNode, destinationChildIndex, dragKind);
        }
    }

    getCurrentDragAndDropSource() {
        return this.dragDropSources.find(src => src.treeview == Treeview.currentDragSource);
    }

    hasDragAndDropSources() {
        return this.dragDropSources.length > 0;
    }

    collapseAllButRootnode() {
        for (let node of this.nodes.filter(node => !node.isRootNode())) {
            node.expandCollapseComponent.setState("collapsed");
        }
    }

    getAllExternalObjects(): E[] {
        return this.nodes.filter(node => !node.isRootNode() && node.externalObject).map(node => node.externalObject);
    }

    reduceNodesToMove(nodes: TreeviewNode<E, K>[]): TreeviewNode<E, K>[] {
        let reducedNodes = nodes.slice();
        for (let node of nodes) {
            if (node.isFolder) {
                reducedNodes = reducedNodes.filter(n => n.getParent() != node);
            }
        }
        return reducedNodes;
    }



}