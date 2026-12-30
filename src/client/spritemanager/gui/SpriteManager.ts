import { Main } from '../../main/Main.js';
import { Workspace } from '../../workspace/Workspace.js';
import { copyTextToClipboard, downloadFile, openContextMenu, ContextMenuItem } from '../../../tools/HtmlTools.js';
import { EditableSpritesheet } from '../EditableSpritesheet.js';
import { SpritesheetData } from '../SpritesheetData.js';
import { h, clear } from './Dom.js';
import { choose, promptText } from './SpriteManagerDialogs.js';
import { SpriteManagerMessages as M } from './SpriteManagerMessages.js';
import { SpriteEntry, SpriteManagerModel, NewSprite, ModelProblem } from './SpriteManagerModel.js';
import { SpriteImportDialog, describeIndices } from './SpriteImportDialog.js';
import { drawFitted, encodePng, imageFilesOf, loadImageFiles, makeThumbnail } from './SpriteImages.js';
import { uploadSpritesheet } from './SpritesheetUploader.js';

const MAX_SPRITESHEET_SIZE = 8 * 1024 * 1024;
const MAX_GAP_PLACEHOLDERS = 64;
const TILE_SIZE_KEY = "jo_spritemanager_tileSize";
const SPRITE_DRAG_TYPE = "application/x-jo-sprite-ids";

/**
 * Sprite manager: full window view to manage the sprites of the current workspace (or repository).
 *
 * Sprites are grouped in sprite libraries (SpriteLibrary.<name> in programs); inside a library each sprite has a
 * unique index. Layout:
 *  - header: title, undo/redo, zip import/export, close/save
 *  - left: list of libraries (drop target for sprites to move them to another library)
 *  - center: sprites of the selected library as tiles, ordered by index (drop target for image files;
 *    drag a tile onto another one to swap their indices, onto an empty place to give it this index)
 *  - right: details of the selected sprite(s) and code to use them
 *  - bottom: status (number of sprites, size of the spritesheet file, problems)
 *
 * All changes go to SpriteManagerModel (with undo/redo); nothing is sent to the server before "save".
 */
export class SpriteManager {

    #guiReady: boolean = false;

    #model: SpriteManagerModel = new SpriteManagerModel();
    #workspace: Workspace;
    #readonly: boolean = false;

    #currentLibrary: string | undefined;
    #selection: Set<number> = new Set();
    #anchorId: number | undefined;
    #draggedIds: number[] | null = null;
    #tileSize: number = 96;

    #root: HTMLDivElement;
    #title: HTMLDivElement;
    #undoButton: HTMLButtonElement;
    #redoButton: HTMLButtonElement;
    #importZipButton: HTMLButtonElement;
    #exportZipButton: HTMLButtonElement;
    #closeButton: HTMLButtonElement;
    #saveButton: HTMLButtonElement;
    #readonlyBanner: HTMLDivElement;
    #libraryList: HTMLDivElement;
    #newLibraryButton: HTMLButtonElement;
    #main: HTMLDivElement;
    #details: HTMLDivElement;
    #statusCount: HTMLSpanElement;
    #statusSize: HTMLSpanElement;
    #statusSizeBar: HTMLDivElement;
    #statusProblems: HTMLSpanElement;
    #statusDirty: HTMLSpanElement;
    #toast: HTMLDivElement;
    #dropOverlay: HTMLDivElement;
    #busyOverlay: HTMLDivElement;
    #imageInput: HTMLInputElement;
    #zipInput: HTMLInputElement;

    #toastTimer: any;
    #sizeTimer: any;
    #sizeRequest: number = 0;
    #dragEnterCount: number = 0;

    constructor(public main: Main) {
        this.#model.onChange(() => this.#render());
        let storedTileSize = Number.parseInt(localStorage.getItem(TILE_SIZE_KEY) ?? "");
        if (!Number.isNaN(storedTileSize)) this.#tileSize = Math.max(48, Math.min(256, storedTileSize));
    }

    // ================================================================ show / hide

    async show() {
        let workspace = this.main.getCurrentWorkspace();
        if (workspace == null) {
            alert(M.noWorkspaceSelected());
            return;
        }

        if (!this.#guiReady) this.#initGUI();

        this.#workspace = workspace;
        this.#readonly = workspace.repository_id != null && !workspace.has_write_permission_to_repository;
        this.#root.classList.toggle("jo_spm_readonly", this.#readonly);
        this.#readonlyBanner.style.display = this.#readonly ? "" : "none";
        this.#title.textContent = workspace.repository_id == null ? M.headingWorkspace(workspace.name) : M.headingRepository(workspace.name);

        this.#currentLibrary = undefined;
        this.#selection.clear();
        this.#model.load([]);

        this.#root.style.visibility = "visible";
        document.getElementById("main")?.style.setProperty("visibility", "hidden");
        this.main.windowStateManager.registerOneTimeBackButtonListener(() => this.#hide());

        this.#setBusy(M.loading());
        try {
            let spritesheetData = new SpritesheetData();
            await spritesheetData.loadOfWorkspace(workspace, false);
            let editable = new EditableSpritesheet(spritesheetData);
            this.#model.load(editable.spriteDataList);
        } catch (e) {
            this.#setBusy(null);
            await choose(this.#root, M.loadErrorTitle(), M.loadError(), [{ caption: M.close(), value: true, kind: "primary" }], true);
            this.#exit();
            return;
        }
        this.#setBusy(null);

        this.#currentLibrary = this.#model.getLibraries()[0];
        this.#render();
        this.#root.focus();
    }

    #hide() {
        this.#root.style.visibility = "hidden";
        document.getElementById("main")?.style.setProperty("visibility", "visible");
        this.#root.querySelectorAll(".jo_spm_backdrop").forEach(e => e.remove());
        this.#hideToast();
    }

    /**
     * Leaves via browser history, as show() registered a back button listener which hides the sprite manager.
     */
    #exit() {
        window.history.back();
    }

    async #close() {
        if (this.#model.isDirty() && !this.#readonly) {
            let discard = await choose(this.#root, M.discardTitle(), M.discardQuestion(), [
                { caption: M.continueEditing(), value: false },
                { caption: M.discardChanges(), value: true, kind: "danger" }
            ], false);
            if (!discard) return;
        }
        this.#exit();
    }

    // ================================================================ GUI construction

    #initGUI() {
        this.#guiReady = true;
        this.#root = <HTMLDivElement>document.getElementById("spritemanager-div");
        this.#root.classList.add("jo_spm");
        this.#root.tabIndex = -1;

        this.#imageInput = h("input", { type: "file", multiple: true, accept: "image/png,image/*", style: { display: "none" } });
        this.#imageInput.addEventListener("change", () => {
            let files = Array.from(this.#imageInput.files ?? []);
            this.#imageInput.value = "";
            if (files.length > 0) this.#importImages(files);
        });
        this.#zipInput = h("input", { type: "file", accept: ".zip,application/zip", style: { display: "none" } });
        this.#zipInput.addEventListener("change", () => {
            let file = this.#zipInput.files?.[0];
            this.#zipInput.value = "";
            if (file) this.#importZip(file);
        });

        // header
        this.#title = h("div", { class: "jo_spm_title" });
        let header = h("div", { class: "jo_spm_header" },
            h("div", { class: "jo_spm_titleBlock" },
                this.#title,
                h("div", { class: "jo_spm_subtitle", text: M.subtitle() })
            ),
            h("div", { class: "jo_spm_headerButtons" },
                this.#undoButton = this.#iconButton("↶", M.undo(), () => this.#undo(), "jo_spm_writeonly"),
                this.#redoButton = this.#iconButton("↷", M.redo(), () => this.#redo(), "jo_spm_writeonly"),
                h("span", { class: "jo_spm_separator jo_spm_writeonly" }),
                this.#importZipButton = h("button", { class: "jo_spm_button jo_spm_button_default jo_spm_writeonly", text: M.importZip(), title: M.importZipTitle(), onclick: () => this.#zipInput.click() }),
                this.#exportZipButton = h("button", { class: "jo_spm_button jo_spm_button_default", text: M.exportZip(), title: M.exportZipTitle(), onclick: () => this.#exportZip() }),
                h("span", { class: "jo_spm_separator" }),
                this.#closeButton = h("button", { class: "jo_spm_button jo_spm_button_default", text: M.close(), onclick: () => this.#close() }),
                this.#saveButton = h("button", { class: "jo_spm_button jo_spm_button_primary jo_spm_writeonly", text: M.save(), title: M.saveTitle(), onclick: () => this.#save() })
            )
        );

        this.#readonlyBanner = h("div", { class: "jo_spm_banner", text: M.readonlyBanner() });

        // sidebar
        this.#libraryList = h("div", { class: "jo_spm_libraryList jo_scrollable", role: "listbox", "aria-label": M.libraries() });
        this.#newLibraryButton = h("button", { class: "jo_spm_button jo_spm_button_default jo_spm_newLibraryButton jo_spm_writeonly", text: "+ " + M.newLibrary(), onclick: () => this.#newLibrary() });
        let sidebar = h("div", { class: "jo_spm_sidebar" },
            h("div", { class: "jo_spm_sectionTitle", text: M.libraries() }),
            this.#libraryList,
            this.#newLibraryButton
        );

        // main area
        this.#main = h("div", { class: "jo_spm_main" });
        this.#dropOverlay = h("div", { class: "jo_spm_dropOverlay" });

        // details
        this.#details = h("div", { class: "jo_spm_details jo_scrollable" });

        // status bar
        this.#statusSizeBar = h("div", { class: "jo_spm_meterFill" });
        let statusbar = h("div", { class: "jo_spm_statusbar" },
            this.#statusCount = h("span", { class: "jo_spm_statusItem" }),
            h("span", { class: "jo_spm_statusItem jo_spm_statusSize" },
                this.#statusSize = h("span"),
                h("div", { class: "jo_spm_meter" }, this.#statusSizeBar)
            ),
            this.#statusProblems = h("span", { class: "jo_spm_statusItem jo_spm_statusProblems" }),
            h("span", { class: "jo_spm_spacer" }),
            this.#statusDirty = h("span", { class: "jo_spm_statusItem jo_spm_statusDirty" })
        );

        this.#toast = h("div", { class: "jo_spm_toast", role: "status" });
        this.#busyOverlay = h("div", { class: "jo_spm_busy" });

        this.#root.append(
            header,
            this.#readonlyBanner,
            h("div", { class: "jo_spm_body" }, sidebar, h("div", { class: "jo_spm_mainOuter" }, this.#main, this.#dropOverlay), this.#details),
            statusbar,
            this.#toast,
            this.#busyOverlay,
            this.#imageInput,
            this.#zipInput
        );

        this.#root.addEventListener("keydown", (ev) => this.#onKeyDown(ev));
        this.#root.addEventListener("paste", (ev) => this.#onPaste(ev));
        this.#initFileDrop();
    }

    #iconButton(symbol: string, title: string, onClick: () => void, cssClass: string = ""): HTMLButtonElement {
        return h("button", { class: "jo_spm_iconButton " + cssClass, text: symbol, title: title, "aria-label": title, onclick: onClick });
    }

    #initFileDrop() {
        let isFileDrag = (ev: DragEvent) => !this.#draggedIds && Array.from(ev.dataTransfer?.types ?? []).indexOf("Files") >= 0;

        this.#root.addEventListener("dragenter", (ev) => {
            if (!isFileDrag(ev) || this.#readonly || this.#isDialogOpen()) return;
            ev.preventDefault();
            this.#dragEnterCount++;
            this.#dropOverlay.textContent = this.#currentLibrary ? M.dropFilesInto(this.#currentLibrary) : M.dropFilesNew();
            this.#root.classList.add("jo_spm_fileDrag");
        });
        this.#root.addEventListener("dragover", (ev) => {
            if (!isFileDrag(ev) || this.#readonly || this.#isDialogOpen()) return;
            ev.preventDefault();
            ev.dataTransfer.dropEffect = "copy";
        });
        this.#root.addEventListener("dragleave", (ev) => {
            if (!isFileDrag(ev)) return;
            if (--this.#dragEnterCount <= 0) this.#endFileDrag();
        });
        this.#root.addEventListener("drop", (ev) => {
            if (!isFileDrag(ev)) return;
            ev.preventDefault();
            this.#endFileDrag();
            if (this.#readonly || this.#isDialogOpen()) return;
            let files = Array.from(ev.dataTransfer.files ?? []);
            let zip = files.find(f => f.name.toLowerCase().endsWith(".zip"));
            if (zip && files.length == 1) {
                this.#importZip(zip);
                return;
            }
            let images = imageFilesOf(ev.dataTransfer);
            if (images.length == 0) {
                this.#showToast(M.noImagesDropped());
                return;
            }
            this.#importImages(images);
        });
    }

    #endFileDrag() {
        this.#dragEnterCount = 0;
        this.#root.classList.remove("jo_spm_fileDrag");
    }

    #isDialogOpen(): boolean {
        return this.#root.querySelector(".jo_spm_backdrop") != null;
    }

    // ================================================================ rendering

    #render() {
        if (!this.#guiReady) return;

        let libraries = this.#model.getLibraries();
        if (this.#currentLibrary == null || libraries.indexOf(this.#currentLibrary) < 0) {
            this.#currentLibrary = libraries[0];
        }

        // selection may only contain sprites of the current library
        let currentIds = new Set(this.#currentSprites().map(s => s.id));
        for (let id of Array.from(this.#selection)) {
            if (!currentIds.has(id)) this.#selection.delete(id);
        }

        let problems = this.#model.getProblems();

        this.#renderHeader(problems);
        this.#renderSidebar(problems);
        this.#renderMain(problems);
        this.#renderDetails();
        this.#renderStatus(problems);
        this.#scheduleSizeComputation();
    }

    #currentSprites(): SpriteEntry[] {
        return this.#currentLibrary == null ? [] : this.#model.getSprites(this.#currentLibrary);
    }

    #renderHeader(problems: ModelProblem[]) {
        let undoLabel = this.#model.undoLabel();
        let redoLabel = this.#model.redoLabel();
        this.#undoButton.disabled = !undoLabel;
        this.#redoButton.disabled = !redoLabel;
        this.#undoButton.title = M.undo() + (undoLabel ? ": " + undoLabel : "") + " (" + M.ctrl() + "+Z)";
        this.#redoButton.title = M.redo() + (redoLabel ? ": " + redoLabel : "") + " (" + M.ctrl() + "+Y)";

        let dirty = this.#model.isDirty();
        this.#saveButton.disabled = !dirty || problems.length > 0;
        this.#saveButton.title = problems.length > 0 ? M.saveBlockedByProblems() : M.saveTitle();
        this.#closeButton.textContent = dirty && !this.#readonly ? M.cancel() : M.close();
        this.#exportZipButton.disabled = this.#model.getAllSprites().length == 0;
    }

    #renderSidebar(problems: ModelProblem[]) {
        clear(this.#libraryList);
        let problemLibraries = new Set(problems.map(p => p.library));

        for (let library of this.#model.getLibraries()) {
            let sprites = this.#model.getSprites(library);
            let selected = library == this.#currentLibrary;

            let thumb = h("div", { class: "jo_spm_libraryThumb jo_spm_checker" });
            if (sprites.length > 0) thumb.append(makeThumbnail(sprites[0], 28, 28, 4));

            let item = h("div", {
                class: "jo_spm_libraryItem" + (selected ? " jo_spm_selected" : "") + (problemLibraries.has(library) ? " jo_spm_problem" : ""),
                role: "option", "aria-selected": String(selected), tabindex: "0",
                title: problemLibraries.has(library) ? problems.filter(p => p.library == library).map(p => p.message).join("\n") : library
            },
                thumb,
                h("span", { class: "jo_spm_libraryName", text: library }),
                problemLibraries.has(library) ? h("span", { class: "jo_spm_problemMarker", text: "!" }) : null,
                h("span", { class: "jo_spm_badge", text: sprites.length == 0 ? M.empty() : String(sprites.length) })
            );

            item.addEventListener("click", () => this.#selectLibrary(library));
            item.addEventListener("keydown", (ev) => {
                if (ev.key == "Enter" || ev.key == " ") { ev.preventDefault(); this.#selectLibrary(library); }
            });
            if (!this.#readonly) {
                item.addEventListener("dblclick", () => this.#renameLibrary(library));
                item.addEventListener("contextmenu", (ev) => {
                    ev.preventDefault();
                    this.#selectLibrary(library);
                    this.#openLibraryMenu(library, ev.pageX, ev.pageY);
                });

                // drop target for sprites (move to this library)
                item.addEventListener("dragover", (ev) => {
                    if (!this.#draggedIds || library == this.#currentLibrary) return;
                    ev.preventDefault();
                    ev.dataTransfer.dropEffect = "move";
                    item.classList.add("jo_spm_dropTarget");
                });
                item.addEventListener("dragleave", () => item.classList.remove("jo_spm_dropTarget"));
                item.addEventListener("drop", (ev) => {
                    item.classList.remove("jo_spm_dropTarget");
                    if (!this.#draggedIds || library == this.#currentLibrary) return;
                    ev.preventDefault();
                    let ids = this.#draggedIds;
                    this.#draggedIds = null;
                    this.#moveSprites(ids, library);
                });
            }

            this.#libraryList.append(item);
        }

        if (this.#model.getLibraries().length == 0) {
            this.#libraryList.append(h("div", { class: "jo_spm_muted jo_spm_sidebarEmpty", text: M.noLibrariesYet() }));
        }
    }

    #renderMain(problems: ModelProblem[]) {
        clear(this.#main);

        if (this.#currentLibrary == null) {
            this.#main.append(this.#emptyState());
            return;
        }

        let library = this.#currentLibrary;
        let sprites = this.#currentSprites();

        // toolbar
        let range = sprites.length == 0 ? "" : " · " + M.indexRange(sprites[0].index, sprites[sprites.length - 1].index);
        let zoom = h("input", { type: "range", class: "jo_spm_zoom", min: "48", max: "256", step: "8", title: M.tileSize(), "aria-label": M.tileSize() });
        zoom.value = String(this.#tileSize);
        zoom.addEventListener("input", () => {
            this.#tileSize = Number.parseInt(zoom.value);
            localStorage.setItem(TILE_SIZE_KEY, String(this.#tileSize));
            this.#renderGrid(grid, sprites, problems);
        });

        let toolbar = h("div", { class: "jo_spm_toolbar" },
            h("div", { class: "jo_spm_libraryHeading" },
                h("span", { class: "jo_spm_libraryTitle", text: library }),
                this.#readonly ? null : this.#iconButton("✎", M.renameLibrary(), () => this.#renameLibrary(library), "jo_spm_smallIcon"),
                h("span", { class: "jo_spm_muted", text: M.spritesCount(sprites.length) + range })
            ),
            h("span", { class: "jo_spm_spacer" }),
            this.#readonly ? null : h("button", { class: "jo_spm_button jo_spm_button_primary", text: "+ " + M.addImages(), title: M.addImagesTitle(), onclick: () => this.#imageInput.click() }),
            this.#readonly ? null : h("button", {
                class: "jo_spm_button jo_spm_button_default", text: M.renumber(), title: M.renumberTitle(),
                disabled: sprites.every((s, i) => s.index == i), onclick: () => this.#renumber(library)
            }),
            this.#readonly ? null : h("button", { class: "jo_spm_button jo_spm_button_danger", text: M.deleteLibrary(), onclick: () => this.#deleteLibrary(library) }),
            h("label", { class: "jo_spm_zoomLabel", title: M.tileSize() }, h("span", { class: "jo_spm_muted", text: "▫" }), zoom, h("span", { class: "jo_spm_muted", text: "▢" }))
        );

        let grid = h("div", { class: "jo_spm_grid", role: "listbox", "aria-multiselectable": "true", "aria-label": library });
        let scroller = h("div", { class: "jo_spm_gridScroller jo_scrollable" }, grid);
        scroller.addEventListener("click", (ev) => {
            if (ev.target == scroller || ev.target == grid) {
                this.#selection.clear();
                this.#updateSelection();
            }
        });

        this.#main.append(toolbar, scroller);
        this.#renderGrid(grid, sprites, problems);
    }

    #emptyState(): HTMLElement {
        if (this.#readonly) {
            return h("div", { class: "jo_spm_emptyState" }, h("div", { class: "jo_spm_emptyTitle", text: M.noSpritesReadonly() }));
        }
        return h("div", { class: "jo_spm_emptyState" },
            h("div", { class: "jo_spm_emptyTitle", text: M.emptyTitle() }),
            h("p", { text: M.emptyExplanation() }),
            h("pre", { class: "jo_spm_code", text: this.#codeExample("MeineSprites", 0) }),
            h("div", { class: "jo_spm_dropZone" },
                h("div", { text: M.dropHint() }),
                h("button", { class: "jo_spm_button jo_spm_button_primary", text: M.chooseImages(), onclick: () => this.#imageInput.click() })
            ),
            h("p", { class: "jo_spm_muted", text: M.emptyZipHint() })
        );
    }

    #renderGrid(grid: HTMLDivElement, sprites: SpriteEntry[], problems: ModelProblem[]) {
        clear(grid);
        grid.style.setProperty("--jo-spm-tile", this.#tileSize + "px");

        let problemIds = new Set<number>();
        problems.forEach(p => p.spriteIds.forEach(id => problemIds.add(id)));

        // placeholders for unused indices (only a few, otherwise the grid would get confusing)
        let gaps = 0;
        let expected = 0;
        for (let s of sprites) {
            if (s.index > expected) gaps += s.index - expected;
            expected = Math.max(expected, s.index + 1);
        }
        let showGaps = !this.#readonly && gaps > 0 && gaps <= MAX_GAP_PLACEHOLDERS;

        expected = 0;
        for (let s of sprites) {
            if (showGaps) {
                for (let i = expected; i < s.index; i++) grid.append(this.#gapTile(i));
            }
            expected = Math.max(expected, s.index + 1);
            grid.append(this.#spriteTile(s, problemIds.has(s.id)));
        }

        if (!this.#readonly) {
            let addTile = h("button", { class: "jo_spm_tile jo_spm_addTile", title: M.addImagesTitle(), onclick: () => this.#imageInput.click() },
                h("span", { class: "jo_spm_addTilePlus", text: "+" }),
                h("span", { text: sprites.length == 0 ? M.dropHintShort() : M.addImages() })
            );
            grid.append(addTile);
        }
    }

    #spriteTile(sprite: SpriteEntry, hasProblem: boolean): HTMLDivElement {
        let size = this.#tileSize;
        let canvas = document.createElement("canvas");
        drawFitted(canvas, sprite, size - 8, size - 8, 8);

        let tile = h("div", {
            class: "jo_spm_tile" + (this.#selection.has(sprite.id) ? " jo_spm_selected" : "") + (hasProblem ? " jo_spm_problem" : ""),
            role: "option", tabindex: "-1", "aria-selected": String(this.#selection.has(sprite.id)),
            title: `${M.index()} ${sprite.index} · ${sprite.width} × ${sprite.height} px` + (sprite.filename ? " · " + sprite.filename : ""),
            draggable: !this.#readonly
        },
            h("div", { class: "jo_spm_tileImage jo_spm_checker" }, canvas),
            h("div", { class: "jo_spm_tileFooter" },
                h("span", { class: "jo_spm_tileIndex", text: "#" + sprite.index }),
                h("span", { class: "jo_spm_tileSize", text: `${sprite.width}×${sprite.height}` })
            )
        );
        tile.dataset.id = String(sprite.id);

        tile.addEventListener("click", (ev) => this.#onTileClick(sprite, ev));
        tile.addEventListener("contextmenu", (ev) => {
            ev.preventDefault();
            if (!this.#selection.has(sprite.id)) {
                this.#selection.clear();
                this.#selection.add(sprite.id);
                this.#anchorId = sprite.id;
                this.#updateSelection();
            }
            this.#openSpriteMenu(ev.pageX, ev.pageY);
        });

        if (!this.#readonly) {
            tile.addEventListener("dragstart", (ev) => {
                if (!this.#selection.has(sprite.id)) {
                    this.#selection.clear();
                    this.#selection.add(sprite.id);
                    this.#anchorId = sprite.id;
                    this.#updateSelection();
                }
                this.#draggedIds = this.#currentSprites().filter(s => this.#selection.has(s.id)).map(s => s.id);
                ev.dataTransfer.setData(SPRITE_DRAG_TYPE, JSON.stringify(this.#draggedIds));
                ev.dataTransfer.effectAllowed = "move";
                this.#root.classList.add("jo_spm_spriteDrag");
            });
            tile.addEventListener("dragend", () => {
                this.#draggedIds = null;
                this.#root.classList.remove("jo_spm_spriteDrag");
                this.#root.querySelectorAll(".jo_spm_dropTarget").forEach(e => e.classList.remove("jo_spm_dropTarget"));
            });
            // dropping a single sprite onto another one swaps their indices
            tile.addEventListener("dragover", (ev) => {
                if (!this.#draggedIds || this.#draggedIds.length != 1 || this.#draggedIds[0] == sprite.id) return;
                ev.preventDefault();
                ev.dataTransfer.dropEffect = "move";
                tile.classList.add("jo_spm_dropTarget");
            });
            tile.addEventListener("dragleave", () => tile.classList.remove("jo_spm_dropTarget"));
            tile.addEventListener("drop", (ev) => {
                tile.classList.remove("jo_spm_dropTarget");
                if (!this.#draggedIds || this.#draggedIds.length != 1 || this.#draggedIds[0] == sprite.id) return;
                ev.preventDefault();
                let id = this.#draggedIds[0];
                this.#draggedIds = null;
                this.#setIndex(id, sprite.index);
            });
        }
        return tile;
    }

    #gapTile(index: number): HTMLDivElement {
        let tile = h("div", { class: "jo_spm_tile jo_spm_gapTile", title: M.unusedIndex(index) },
            h("div", { class: "jo_spm_tileImage" }, h("span", { class: "jo_spm_muted", text: M.free() })),
            h("div", { class: "jo_spm_tileFooter" }, h("span", { class: "jo_spm_tileIndex", text: "#" + index }))
        );
        tile.addEventListener("dragover", (ev) => {
            if (!this.#draggedIds || this.#draggedIds.length != 1) return;
            ev.preventDefault();
            ev.dataTransfer.dropEffect = "move";
            tile.classList.add("jo_spm_dropTarget");
        });
        tile.addEventListener("dragleave", () => tile.classList.remove("jo_spm_dropTarget"));
        tile.addEventListener("drop", (ev) => {
            tile.classList.remove("jo_spm_dropTarget");
            if (!this.#draggedIds || this.#draggedIds.length != 1) return;
            ev.preventDefault();
            let id = this.#draggedIds[0];
            this.#draggedIds = null;
            this.#setIndex(id, index);
        });
        return tile;
    }

    #onTileClick(sprite: SpriteEntry, ev: MouseEvent) {
        if (ev.shiftKey && this.#anchorId != null) {
            let sprites = this.#currentSprites();
            let a = sprites.findIndex(s => s.id == this.#anchorId);
            let b = sprites.findIndex(s => s.id == sprite.id);
            if (a >= 0 && b >= 0) {
                if (!(ev.ctrlKey || ev.metaKey)) this.#selection.clear();
                for (let i = Math.min(a, b); i <= Math.max(a, b); i++) this.#selection.add(sprites[i].id);
            }
        } else if (ev.ctrlKey || ev.metaKey) {
            if (this.#selection.has(sprite.id)) this.#selection.delete(sprite.id);
            else this.#selection.add(sprite.id);
            this.#anchorId = sprite.id;
        } else {
            this.#selection.clear();
            this.#selection.add(sprite.id);
            this.#anchorId = sprite.id;
        }
        this.#updateSelection();
    }

    /**
     * Selection changed: only update tile classes and details instead of rendering everything.
     */
    #updateSelection() {
        this.#main.querySelectorAll<HTMLElement>(".jo_spm_tile[data-id]").forEach(tile => {
            let selected = this.#selection.has(Number.parseInt(tile.dataset.id));
            tile.classList.toggle("jo_spm_selected", selected);
            tile.setAttribute("aria-selected", String(selected));
        });
        this.#renderDetails();
    }

    #renderDetails() {
        clear(this.#details);
        let selected = this.#currentSprites().filter(s => this.#selection.has(s.id));

        if (selected.length == 1) {
            this.#renderSingleDetails(selected[0]);
        } else if (selected.length > 1) {
            this.#renderMultiDetails(selected);
        } else if (this.#currentLibrary != null) {
            this.#renderLibraryDetails(this.#currentLibrary);
        } else {
            this.#details.append(
                h("div", { class: "jo_spm_sectionTitle", text: M.help() }),
                h("p", { class: "jo_spm_muted", text: M.helpLibraries() })
            );
        }
    }

    #renderSingleDetails(sprite: SpriteEntry) {
        let canvas = document.createElement("canvas");
        drawFitted(canvas, sprite, 232, 232, 8);

        let indexInput = h("input", { type: "number", class: "jo_spm_input jo_spm_numberInput", min: "0", step: "1", disabled: this.#readonly });
        indexInput.value = String(sprite.index);
        let applyIndex = () => {
            let n = Number.parseInt(indexInput.value);
            if (Number.isNaN(n) || n < 0) { indexInput.value = String(sprite.index); return; }
            this.#setIndex(sprite.id, n);
        };
        indexInput.addEventListener("change", applyIndex);
        indexInput.addEventListener("keydown", (ev) => {
            if (ev.key == "Enter") { ev.preventDefault(); applyIndex(); }
            ev.stopPropagation();
        });

        let code = this.#codeExample(sprite.library, sprite.index);

        this.#details.append(
            h("div", { class: "jo_spm_sectionTitle", text: M.spriteDetails() }),
            h("div", { class: "jo_spm_detailPreview jo_spm_checker" }, canvas),
            h("div", { class: "jo_spm_detailGrid" },
                h("span", { class: "jo_spm_muted", text: M.library() }), h("span", { class: "jo_spm_strong", text: sprite.library }),
                h("span", { class: "jo_spm_muted", text: M.index() }), indexInput,
                h("span", { class: "jo_spm_muted", text: M.size() }), h("span", { text: `${sprite.width} × ${sprite.height} px` }),
                sprite.filename ? h("span", { class: "jo_spm_muted", text: M.source() }) : null,
                sprite.filename ? h("span", { class: "jo_spm_ellipsis", text: sprite.filename, title: sprite.filename }) : null
            ),
            this.#readonly ? null : h("div", { class: "jo_spm_hint", text: M.indexHint() }),
            this.#moveControl([sprite.id]),
            this.#codeBox(code),
            h("div", { class: "jo_spm_detailButtons" },
                h("button", { class: "jo_spm_button jo_spm_button_default", text: M.downloadPng(), onclick: () => this.#downloadPng(sprite) }),
                this.#readonly ? null : h("button", { class: "jo_spm_button jo_spm_button_danger", text: M.delete(), onclick: () => this.#deleteSprites([sprite.id]) })
            )
        );
    }

    #renderMultiDetails(sprites: SpriteEntry[]) {
        let strip = h("div", { class: "jo_spm_thumbStrip" });
        for (let s of sprites.slice(0, 30)) {
            strip.append(h("div", { class: "jo_spm_checker jo_spm_stripThumb", title: "#" + s.index }, makeThumbnail(s, 40, 40, 4)));
        }
        if (sprites.length > 30) strip.append(h("span", { class: "jo_spm_muted", text: "+" + (sprites.length - 30) }));

        this.#details.append(
            h("div", { class: "jo_spm_sectionTitle", text: M.spritesSelected(sprites.length) }),
            strip,
            h("div", { class: "jo_spm_muted", text: M.indices() + ": " + describeIndices(sprites.map(s => s.index)) }),
            this.#moveControl(sprites.map(s => s.id)),
            this.#readonly ? null : h("div", { class: "jo_spm_detailButtons" },
                h("button", { class: "jo_spm_button jo_spm_button_danger", text: M.deleteSelected(sprites.length), onclick: () => this.#deleteSprites(sprites.map(s => s.id)) })
            ),
            this.#readonly ? null : h("div", { class: "jo_spm_hint", text: M.multiSelectHint() })
        );
    }

    #renderLibraryDetails(library: string) {
        let sprites = this.#model.getSprites(library);
        this.#details.append(
            h("div", { class: "jo_spm_sectionTitle", text: M.libraryDetails() }),
            h("div", { class: "jo_spm_detailGrid" },
                h("span", { class: "jo_spm_muted", text: M.name() }), h("span", { class: "jo_spm_strong", text: library }),
                h("span", { class: "jo_spm_muted", text: M.sprites() }), h("span", { text: String(sprites.length) })
            ),
            sprites.length == 0 ? h("div", { class: "jo_spm_hint", text: M.emptyLibraryHint() }) : null,
            this.#codeBox(this.#codeExample(library, sprites[0]?.index ?? 0)),
            h("div", { class: "jo_spm_hint", text: this.#readonly ? M.selectHintReadonly() : M.selectHint() })
        );
    }

    /**
     * Select + button to move sprites to another library.
     */
    #moveControl(ids: number[]): HTMLElement | null {
        if (this.#readonly) return null;
        let others = this.#model.getLibraries().filter(l => l != this.#currentLibrary);
        let select = h("select", { class: "jo_spm_input" });
        select.append(h("option", { value: "", text: M.chooseLibrary(), disabled: true, selected: true }));
        others.forEach(l => select.append(h("option", { value: l, text: l })));
        select.append(h("option", { value: "\u0000new", text: M.newLibraryOption() }));
        select.addEventListener("change", async () => {
            let target = select.value;
            if (target == "\u0000new") {
                target = await this.#askNewLibraryName();
                if (target == null) { select.value = ""; return; }
            }
            this.#moveSprites(ids, target);
        });
        return h("label", { class: "jo_spm_fieldLabel" }, M.moveTo(), select);
    }

    #codeBox(code: string): HTMLElement {
        return h("div", { class: "jo_spm_codeBox" },
            h("div", { class: "jo_spm_codeHeading" },
                h("span", { class: "jo_spm_muted", text: M.usageInProgram() }),
                h("button", {
                    class: "jo_spm_linkButton", text: M.copy(), onclick: () => {
                        copyTextToClipboard(code);
                        this.#showToast(M.copied());
                    }
                })
            ),
            h("pre", { class: "jo_spm_code", text: code })
        );
    }

    #codeExample(library: string, index: number): string {
        if (this.#workspace?.settings?.language == "Python") {
            return `import spritelibrary\nfrom spritelibrary import SpriteLibrary\n\nimage = spritelibrary.load(SpriteLibrary.${library}, ${index})`;
        }
        return `Sprite s = new Sprite(100, 100, SpriteLibrary.${library}, ${index});`;
    }

    #renderStatus(problems: ModelProblem[]) {
        let all = this.#model.getAllSprites();
        let libraryCount = this.#model.getLibraries().length;
        this.#statusCount.textContent = M.statusCount(all.length, libraryCount);

        clear(this.#statusProblems);
        if (problems.length > 0) {
            let first = problems[0];
            this.#statusProblems.append(
                h("button", {
                    class: "jo_spm_linkButton jo_spm_problemLink",
                    text: "⚠ " + first.message + (problems.length > 1 ? " " + M.moreProblems(problems.length - 1) : ""),
                    title: problems.map(p => p.message).join("\n"),
                    onclick: () => {
                        this.#currentLibrary = first.library;
                        this.#selection = new Set(first.spriteIds);
                        this.#render();
                    }
                })
            );
        }

        let dirty = this.#model.isDirty() && !this.#readonly;
        this.#statusDirty.textContent = dirty ? M.unsavedChanges() : "";
    }

    #scheduleSizeComputation() {
        clearTimeout(this.#sizeTimer);
        let request = ++this.#sizeRequest;
        if (this.#model.getAllSprites().length == 0) {
            this.#showSize(0);
            return;
        }
        this.#statusSize.textContent = M.sizeComputing();
        this.#sizeTimer = setTimeout(async () => {
            try {
                let zip = await this.#generateZip("spritesheet");
                if (request == this.#sizeRequest) this.#showSize(zip.length);
            } catch (e) {
                if (request == this.#sizeRequest) this.#statusSize.textContent = "";
            }
        }, 600);
    }

    #showSize(bytes: number) {
        let kb = bytes / 1024;
        let text = kb < 1024 ? (Math.round(kb * 10) / 10) + " kB" : (Math.round(kb / 1024 * 100) / 100) + " MB";
        this.#statusSize.textContent = M.statusSize(text);
        let fraction = Math.min(1, bytes / MAX_SPRITESHEET_SIZE);
        this.#statusSizeBar.style.width = (fraction * 100) + "%";
        this.#statusSizeBar.parentElement.classList.toggle("jo_spm_meterWarning", fraction > 0.8);
        this.#statusSizeBar.parentElement.classList.toggle("jo_spm_meterError", fraction >= 1);
        this.#statusSize.parentElement.title = bytes > MAX_SPRITESHEET_SIZE ? M.sizeTooLarge() : M.sizeTitle();
    }

    // ================================================================ toast, busy

    #showToast(text: string, action?: { caption: string, callback: () => void }) {
        clearTimeout(this.#toastTimer);
        clear(this.#toast);
        this.#toast.append(h("span", { text: text }));
        if (action) {
            this.#toast.append(h("button", {
                class: "jo_spm_linkButton", text: action.caption,
                onclick: () => { this.#hideToast(); action.callback(); }
            }));
        }
        this.#toast.classList.add("jo_spm_visible");
        this.#toastTimer = setTimeout(() => this.#hideToast(), action ? 6000 : 3000);
    }

    #hideToast() {
        clearTimeout(this.#toastTimer);
        this.#toast?.classList.remove("jo_spm_visible");
    }

    #setBusy(text: string | null) {
        this.#busyOverlay.textContent = text ?? "";
        this.#busyOverlay.classList.toggle("jo_spm_visible", text != null);
    }

    // ================================================================ actions

    #undo() {
        let label = this.#model.undo();
        if (label) this.#showToast(M.undone(label));
    }

    #redo() {
        let label = this.#model.redo();
        if (label) this.#showToast(M.redone(label));
    }

    #toastWithUndo(text: string) {
        this.#showToast(text, { caption: M.undo(), callback: () => this.#undo() });
    }

    #selectLibrary(library: string) {
        if (library == this.#currentLibrary) return;
        this.#currentLibrary = library;
        this.#selection.clear();
        this.#anchorId = undefined;
        this.#render();
    }

    async #askNewLibraryName(): Promise<string | null> {
        return promptText(this.#root, M.newLibrary(), M.libraryName(), "", M.create(),
            (name) => this.#model.checkNewLibraryName(name), M.libraryNameHint());
    }

    async #newLibrary() {
        let name = await this.#askNewLibraryName();
        if (name == null) return;
        this.#currentLibrary = name;
        this.#selection.clear();
        this.#model.addLibrary(name);
        this.#root.focus();
    }

    async #renameLibrary(library: string) {
        let name = await promptText(this.#root, M.renameLibrary(), M.libraryName(), library, M.rename(),
            (n) => this.#model.checkNewLibraryName(n, library), M.renameHint());
        this.#root.focus();
        if (name == null || name == library) return;
        if (this.#currentLibrary == library) this.#currentLibrary = name;
        this.#model.renameLibrary(library, name);
        this.#toastWithUndo(M.libraryRenamed(library, name));
    }

    #deleteLibrary(library: string) {
        let count = this.#model.getSprites(library).length;
        this.#model.deleteLibrary(library);
        this.#toastWithUndo(M.libraryDeleted(library, count));
    }

    #renumber(library: string) {
        this.#model.renumber(library);
        this.#toastWithUndo(M.renumbered(library));
    }

    #deleteSprites(ids: number[]) {
        if (ids.length == 0 || this.#readonly) return;
        this.#model.deleteSprites(ids);
        this.#toastWithUndo(M.spritesDeleted(ids.length));
        this.#root.focus();
    }

    #moveSprites(ids: number[], target: string) {
        if (ids.length == 0) return;
        this.#model.moveSprites(ids, target);
        this.#toastWithUndo(M.spritesMoved(ids.length, target));
        this.#root.focus();
    }

    #setIndex(id: number, index: number) {
        let sprite = this.#model.getSprite(id);
        if (!sprite || sprite.index == index) return;
        let oldIndex = sprite.index;
        let other = this.#model.setIndex(id, index);
        this.#selection = new Set([id]);
        this.#anchorId = id;
        this.#render();
        if (other) this.#toastWithUndo(M.indicesSwapped(oldIndex, index));
    }

    #openLibraryMenu(library: string, x: number, y: number) {
        let items: ContextMenuItem[] = [
            { caption: M.addImages(), callback: () => this.#imageInput.click() },
            { caption: M.renameLibrary(), callback: () => this.#renameLibrary(library) },
            { caption: M.renumber(), callback: () => this.#renumber(library) },
            { caption: M.deleteLibrary(), color: "#ff6060", callback: () => this.#deleteLibrary(library) }
        ];
        openContextMenu(items, x, y);
    }

    #openSpriteMenu(x: number, y: number) {
        let selected = this.#currentSprites().filter(s => this.#selection.has(s.id));
        if (selected.length == 0) return;
        let items: ContextMenuItem[] = [];
        if (selected.length == 1) {
            let s = selected[0];
            items.push({ caption: M.copyCode(), callback: () => { copyTextToClipboard(this.#codeExample(s.library, s.index)); this.#showToast(M.copied()); } });
            items.push({ caption: M.downloadPng(), callback: () => this.#downloadPng(s) });
        }
        if (!this.#readonly) {
            let others = this.#model.getLibraries().filter(l => l != this.#currentLibrary);
            let ids = selected.map(s => s.id);
            let subMenu: ContextMenuItem[] = others.map(l => ({ caption: l, callback: () => this.#moveSprites(ids, l) }));
            subMenu.push({
                caption: M.newLibraryOption(), callback: async () => {
                    let name = await this.#askNewLibraryName();
                    if (name != null) this.#moveSprites(ids, name);
                }
            });
            items.push({ caption: M.moveTo(), callback: () => { }, subMenu: subMenu });
            items.push({ caption: selected.length == 1 ? M.delete() : M.deleteSelected(selected.length), color: "#ff6060", callback: () => this.#deleteSprites(ids) });
        }
        openContextMenu(items, x, y);
    }

    #downloadPng(sprite: SpriteEntry) {
        let png = encodePng(sprite.image, sprite.width, sprite.height);
        downloadFile(new Blob([<BlobPart>png], { type: "image/png" }), `${sprite.library}_${sprite.index}.png`, true);
    }

    // ---------------------------------------------------------------- import / export

    async #importImages(files: File[]) {
        if (this.#readonly) return;
        this.#setBusy(M.loadingImages());
        let { images, failed } = await loadImageFiles(files);
        this.#setBusy(null);

        if (images.length == 0) {
            await choose(this.#root, M.importErrorTitle(), M.noImagesLoaded(failed.join(", ")), [{ caption: M.close(), value: true, kind: "primary" }], true);
            return;
        }
        images.sort((a, b) => (a.filename ?? "").localeCompare(b.filename ?? "", undefined, { numeric: true }));

        let dialog = new SpriteImportDialog(this.#root, this.#model, images, this.#currentLibrary, failed);
        let result = await dialog.show();
        this.#root.focus();
        if (!result) return;

        this.#currentLibrary = result.library;
        let ids = this.#model.addSprites(result.sprites, true);
        this.#selection = new Set(ids);
        this.#render();
        this.#scrollToSelection();
        this.#toastWithUndo(M.spritesAdded(ids.length, result.library));
    }

    #scrollToSelection() {
        let tile = this.#main.querySelector(".jo_spm_tile.jo_spm_selected");
        tile?.scrollIntoView({ block: "nearest" });
    }

    async #importZip(file: File) {
        if (this.#readonly) return;
        if (!file.name.toLowerCase().endsWith(".zip")) {
            this.#showToast(M.pleaseSelectZip());
            return;
        }

        let newSprites: NewSprite[];
        try {
            this.#setBusy(M.loadingZip());
            let spritesheetData = new SpritesheetData();
            await spritesheetData.unpackZip(file);
            let editable = new EditableSpritesheet(spritesheetData);
            newSprites = editable.spriteDataList.map(sd => ({
                library: sd.series, index: sd.index, width: sd.width, height: sd.height, image: sd.image, filename: file.name
            }));
        } catch (e) {
            this.#setBusy(null);
            await choose(this.#root, M.importErrorTitle(), M.zipNotReadable(file.name), [{ caption: M.close(), value: true, kind: "primary" }], true);
            return;
        }
        this.#setBusy(null);

        if (newSprites.length == 0) {
            this.#showToast(M.zipEmpty());
            return;
        }

        let mode: "replace" | "merge" | "cancel" = "replace";
        if (this.#model.getAllSprites().length > 0) {
            mode = await choose<"replace" | "merge" | "cancel">(this.#root, M.importZipTitle(), M.zipImportQuestion(file.name, newSprites.length), [
                { caption: M.cancel(), value: "cancel" },
                { caption: M.zipReplace(), value: "replace", kind: "danger" },
                { caption: M.zipMerge(), value: "merge", kind: "primary" }
            ], "cancel");
        }
        if (mode == "cancel") return;

        if (mode == "replace") {
            this.#model.replaceAll(newSprites, M.undoImportZip(file.name));
        } else {
            this.#model.addSprites(newSprites, true, M.undoImportZip(file.name));
        }
        this.#currentLibrary = newSprites[0].library;
        this.#selection.clear();
        this.#render();
        this.#toastWithUndo(M.zipImported(newSprites.length));
        this.#root.focus();
    }

    async #generateZip(filename: string): Promise<Uint8Array> {
        let editable = new EditableSpritesheet(null);
        editable.spriteDataList = this.#model.toSpriteDataList();
        await editable.generateAndZipSpritesheet(filename);
        return editable.spritesheet.zipFile;
    }

    async #exportZip() {
        if (this.#model.getAllSprites().length == 0) return;
        let filename = (this.#workspace?.name ?? "").replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
        filename = "spritesheet" + (filename.length > 0 ? "_" + filename : "");
        this.#setBusy(M.exporting());
        try {
            let zip = await this.#generateZip(filename);
            downloadFile(new Blob([<BlobPart>zip]), filename + ".zip", true);
        } finally {
            this.#setBusy(null);
        }
    }

    // ---------------------------------------------------------------- save

    async #save() {
        if (this.#readonly) return;
        let problems = this.#model.getProblems();
        if (problems.length > 0) {
            this.#showToast(M.saveBlockedByProblems());
            return;
        }
        if (!this.#model.isDirty()) {
            this.#exit();
            return;
        }

        let workspace = this.#workspace;
        let deleteSpritesheet = this.#model.getAllSprites().length == 0;

        this.#setBusy(M.saving());
        try {
            let zip: Uint8Array = new Uint8Array(0);
            if (!deleteSpritesheet) zip = await this.#generateZip("spritesheet");

            let spritesheet = await uploadSpritesheet(zip, workspace.id, deleteSpritesheet);
            workspace.spritesheetId = deleteSpritesheet ? null : spritesheet.id;
            workspace.spritesheetHash = deleteSpritesheet ? undefined : spritesheet.hash;
            this.#model.markSaved();
        } catch (message) {
            this.#setBusy(null);
            await choose(this.#root, M.saveErrorTitle(), M.saveError(String(message ?? "")), [{ caption: M.close(), value: true, kind: "primary" }], true);
            return;
        }
        this.#setBusy(null);

        new SpritesheetData().initializeSpritesheetForWorkspace(workspace, this.main, null).then(() => {
            for (let file of workspace.getFiles()) {
                this.main.getCompiler().setFileDirty(file);
            }
            this.main.getCompiler().triggerCompile();
        });

        this.#exit();
    }

    // ---------------------------------------------------------------- keyboard, clipboard

    #onKeyDown(ev: KeyboardEvent) {
        let target = <HTMLElement>ev.target;
        if (target.closest("input, select, textarea") || this.#isDialogOpen()) return;

        let ctrl = ev.ctrlKey || ev.metaKey;
        let key = ev.key.toLowerCase();

        if (ctrl && key == "s") {
            ev.preventDefault();
            this.#save();
            return;
        }
        if (ev.key == "Escape") {
            ev.preventDefault();
            if (this.#selection.size > 0) {
                this.#selection.clear();
                this.#updateSelection();
            } else {
                this.#close();
            }
            return;
        }

        if (this.#readonly) return;

        if (ctrl && key == "z" && !ev.shiftKey) {
            ev.preventDefault();
            this.#undo();
        } else if (ctrl && (key == "y" || (key == "z" && ev.shiftKey))) {
            ev.preventDefault();
            this.#redo();
        } else if (ctrl && key == "a") {
            ev.preventDefault();
            this.#selection = new Set(this.#currentSprites().map(s => s.id));
            this.#updateSelection();
        } else if (ev.key == "Delete" || ev.key == "Backspace") {
            let ids = this.#currentSprites().filter(s => this.#selection.has(s.id)).map(s => s.id);
            if (ids.length > 0) {
                ev.preventDefault();
                this.#deleteSprites(ids);
            }
        } else if (ev.key == "ArrowLeft" || ev.key == "ArrowRight") {
            let sprites = this.#currentSprites();
            if (sprites.length == 0) return;
            ev.preventDefault();
            let current = sprites.findIndex(s => s.id == this.#anchorId);
            let next = current < 0 ? 0 : Math.max(0, Math.min(sprites.length - 1, current + (ev.key == "ArrowLeft" ? -1 : 1)));
            this.#selection = new Set([sprites[next].id]);
            this.#anchorId = sprites[next].id;
            this.#updateSelection();
            this.#scrollToSelection();
        }
    }

    #onPaste(ev: ClipboardEvent) {
        if (this.#readonly || this.#isDialogOpen()) return;
        if ((<HTMLElement>ev.target).closest?.("input, textarea")) return;
        let files = imageFilesOf(ev.clipboardData);
        if (files.length == 0) return;
        ev.preventDefault();
        this.#importImages(files.map((f, i) => f.name ? f : new File([f], `clipboard_${i}.png`, { type: f.type })));
    }

}
