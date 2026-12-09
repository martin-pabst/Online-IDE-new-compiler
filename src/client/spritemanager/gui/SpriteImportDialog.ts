import { h, clear, intInput } from './Dom.js';
import { ModalDialog } from './SpriteManagerDialogs.js';
import { SpriteManagerMessages as M } from './SpriteManagerMessages.js';
import { NewSprite, SpriteManagerModel, libraryNameFromFilename } from './SpriteManagerModel.js';
import {
    RgbaImage, Rect, SplitSettings, SplitMode, computeCells, cutImage, defaultSplitSettings,
    drawFitted, isTransparent, makeThumbnail
} from './SpriteImages.js';

export type ImportResult = {
    library: string,
    sprites: NewSprite[]
}

type ImportItem = {
    image: RgbaImage,
    settings: SplitSettings,
    listEntry?: HTMLDivElement,
    countLabel?: HTMLSpanElement,
    cellCache?: { key: string, cells: CellInfo[] }
}

type CellInfo = { rect: Rect, empty: boolean };

const PREVIEW_WIDTH = 520;
const PREVIEW_HEIGHT = 400;

/**
 * Dialog to add image files as sprites: optionally cuts each image into a grid of sprites (live preview with the
 * resulting indices), lets the user choose the target library and the first index.
 */
export class SpriteImportDialog {

    #items: ImportItem[];
    #current: ImportItem;

    #library: string;
    #startIndex: number;
    #startIndexTouched: boolean = false;

    #dialog: ModalDialog;
    #okButton: HTMLButtonElement;

    #previewCanvas: HTMLCanvasElement;
    #overlayCanvas: HTMLCanvasElement;
    #previewInfo: HTMLDivElement;
    #settingsDiv: HTMLDivElement;
    #libraryInput: HTMLInputElement;
    #libraryError: HTMLDivElement;
    #startIndexInput: HTMLInputElement;
    #summary: HTMLDivElement;

    constructor(private parent: HTMLElement, private model: SpriteManagerModel, images: RgbaImage[],
        defaultLibrary: string | undefined, private failedFiles: string[]) {

        this.#items = images.map(img => ({ image: img, settings: defaultSplitSettings(img) }));
        this.#current = this.#items[0];
        this.#library = defaultLibrary ?? libraryNameFromFilename(images[0]?.filename ?? "Sprites");
        this.#startIndex = model.nextFreeIndex(this.#library);
    }

    show(): Promise<ImportResult | null> {
        return new Promise(resolve => {
            let dialog = this.#dialog = new ModalDialog(this.parent,
                this.#items.length == 1 ? M.importDialogTitleOne(this.#items[0].image.filename ?? "") : M.importDialogTitleMany(this.#items.length),
                "jo_spm_importDialog");

            let finish = (result: ImportResult | null) => { dialog.close(); resolve(result); };
            dialog.setOnClose(() => finish(null));

            this.#buildBody();

            dialog.addButton(M.cancel(), "default", () => finish(null));
            this.#okButton = dialog.addButton(M.add(), "primary", () => {
                if (this.#validate()) finish(this.#buildResult());
            });

            this.#selectItem(this.#current);
            this.#updateTarget();
            dialog.focus(this.#okButton);
        });
    }

    // ---------------------------------------------------------------- layout

    #buildBody() {
        let body = this.#dialog.body;
        body.classList.add("jo_spm_importBody");

        if (this.failedFiles.length > 0) {
            body.append(h("div", { class: "jo_spm_warning jo_spm_importFailed", text: M.filesNotLoaded(this.failedFiles.join(", ")) }));
        }

        let columns = h("div", { class: "jo_spm_importColumns" });
        body.append(columns);

        // file list (only with more than one file)
        if (this.#items.length > 1) {
            let list = h("div", { class: "jo_spm_importFileList jo_scrollable" });
            for (let item of this.#items) {
                item.countLabel = h("span", { class: "jo_spm_importFileCount" });
                item.listEntry = h("div", { class: "jo_spm_importFile", title: item.image.filename ?? "", onclick: () => this.#selectItem(item) },
                    h("div", { class: "jo_spm_checker jo_spm_importFileThumb" }, makeThumbnail(item.image, 40, 40, 4)),
                    h("div", { class: "jo_spm_importFileText" },
                        h("div", { class: "jo_spm_importFileName", text: item.image.filename ?? "" }),
                        h("div", { class: "jo_spm_muted" }, `${item.image.width} × ${item.image.height} px · `, item.countLabel)
                    )
                );
                list.append(item.listEntry);
            }
            columns.append(list);
        }

        // preview
        this.#previewCanvas = h("canvas", { class: "jo_spm_previewImage" });
        this.#overlayCanvas = h("canvas", { class: "jo_spm_previewOverlay" });
        this.#previewInfo = h("div", { class: "jo_spm_muted jo_spm_previewInfo" });
        columns.append(h("div", { class: "jo_spm_importPreview" },
            h("div", { class: "jo_spm_previewArea" },
                h("div", { class: "jo_spm_checker jo_spm_previewStack" }, this.#previewCanvas, this.#overlayCanvas)
            ),
            this.#previewInfo
        ));

        // settings
        this.#settingsDiv = h("div", { class: "jo_spm_importSplitSettings" });

        let datalist = h("datalist", { id: "jo_spm_libraryList" });
        this.model.getLibraries().forEach(l => datalist.append(h("option", { value: l })));

        this.#libraryInput = h("input", { type: "text", class: "jo_spm_input jo_spm_wideInput", spellcheck: false, autocomplete: "off" });
        this.#libraryInput.setAttribute("list", "jo_spm_libraryList");
        this.#libraryInput.value = this.#library;
        this.#libraryInput.addEventListener("input", () => {
            this.#library = this.#libraryInput.value.trim();
            if (!this.#startIndexTouched) {
                this.#startIndex = this.model.nextFreeIndex(this.#library);
                this.#startIndexInput.value = String(this.#startIndex);
            }
            this.#updateTarget();
        });
        this.#libraryError = h("div", { class: "jo_spm_fieldError" });

        this.#startIndexInput = intInput(this.#startIndex, 0, 1000000, (value) => {
            this.#startIndex = value;
            this.#startIndexTouched = true;
            this.#updateTarget();
        });

        this.#summary = h("div", { class: "jo_spm_importSummary" });

        columns.append(h("div", { class: "jo_spm_importSettings jo_scrollable" },
            h("div", { class: "jo_spm_sectionTitle", text: M.splitHeading() }),
            this.#settingsDiv,
            h("div", { class: "jo_spm_sectionTitle", text: M.targetHeading() }),
            h("label", { class: "jo_spm_fieldLabel" }, M.targetLibrary(), this.#libraryInput, datalist),
            this.#libraryError,
            h("label", { class: "jo_spm_fieldLabel jo_spm_fieldInline" }, M.firstIndex(), this.#startIndexInput),
            this.#summary
        ));
    }

    #selectItem(item: ImportItem) {
        this.#current = item;
        this.#items.forEach(i => i.listEntry?.classList.toggle("jo_spm_selected", i == item));
        this.#buildSplitSettings();
        this.#drawPreview();
    }

    #buildSplitSettings() {
        let s = this.#current.settings;
        let img = this.#current.image;
        clear(this.#settingsDiv);

        let modes: { mode: SplitMode, caption: string, title: string }[] = [
            { mode: "single", caption: M.modeSingle(), title: M.modeSingleTitle() },
            { mode: "count", caption: M.modeCount(), title: M.modeCountTitle() },
            { mode: "size", caption: M.modeSize(), title: M.modeSizeTitle() }
        ];

        let segmented = h("div", { class: "jo_spm_segmented", role: "radiogroup" });
        for (let m of modes) {
            segmented.append(h("button", {
                class: "jo_spm_segment" + (s.mode == m.mode ? " jo_spm_selected" : ""),
                text: m.caption, title: m.title, role: "radio", "aria-checked": String(s.mode == m.mode),
                onclick: () => { s.mode = m.mode; this.#buildSplitSettings(); this.#settingsChanged(); }
            }));
        }
        this.#settingsDiv.append(segmented);

        if (s.mode != "single") {
            let grid = h("div", { class: "jo_spm_fieldGrid" });
            let field = (caption: string, value: number, min: number, max: number, set: (v: number) => void) => {
                grid.append(h("label", { class: "jo_spm_fieldLabel" }, caption,
                    intInput(value, min, max, v => { set(v); this.#settingsChanged(); })));
            };

            if (s.mode == "count") {
                field(M.columns(), s.columns, 1, img.width, v => s.columns = v);
                field(M.rows(), s.rows, 1, img.height, v => s.rows = v);
            } else {
                field(M.tileWidth(), s.tileWidth, 1, img.width, v => s.tileWidth = v);
                field(M.tileHeight(), s.tileHeight, 1, img.height, v => s.tileHeight = v);
            }
            field(M.margin(), s.margin, 0, Math.floor(Math.min(img.width, img.height) / 2), v => s.margin = v);
            field(M.spacing(), s.spacing, 0, Math.max(img.width, img.height), v => s.spacing = v);
            this.#settingsDiv.append(grid);

            let checkbox = h("input", { type: "checkbox" });
            checkbox.checked = s.skipEmpty;
            checkbox.addEventListener("change", () => { s.skipEmpty = checkbox.checked; this.#settingsChanged(); });
            this.#settingsDiv.append(h("label", { class: "jo_spm_checkboxLabel" }, checkbox, M.skipEmpty()));
        }

        if (this.#items.length > 1) {
            this.#settingsDiv.append(h("button", {
                class: "jo_spm_button jo_spm_button_default jo_spm_smallButton", text: M.applyToAllFiles(),
                onclick: () => {
                    for (let item of this.#items) {
                        if (item != this.#current) item.settings = { ...s };
                    }
                    this.#settingsChanged();
                }
            }));
        }
    }

    #settingsChanged() {
        this.#drawPreview();
        this.#updateTarget();
    }

    // ---------------------------------------------------------------- computation

    #cellsOf(item: ImportItem): CellInfo[] {
        let key = JSON.stringify(item.settings);
        if (item.cellCache?.key == key) return item.cellCache.cells;
        let img = item.image;
        let cells = computeCells(img.width, img.height, item.settings).map(c => ({
            rect: c,
            empty: item.settings.mode != "single" && item.settings.skipEmpty && isTransparent(img, c)
        }));
        item.cellCache = { key: key, cells: cells };
        return cells;
    }

    #spriteCount(item: ImportItem): number {
        return this.#cellsOf(item).filter(c => !c.empty).length;
    }

    /**
     * Index of the first sprite of item.
     */
    #firstIndexOf(item: ImportItem): number {
        let index = this.#startIndex;
        for (let i of this.#items) {
            if (i == item) break;
            index += this.#spriteCount(i);
        }
        return index;
    }

    #buildResult(): ImportResult {
        let sprites: NewSprite[] = [];
        let index = this.#startIndex;
        for (let item of this.#items) {
            let cells = this.#cellsOf(item).filter(c => !c.empty);
            for (let cell of cells) {
                let single = item.settings.mode == "single";
                sprites.push({
                    library: this.#library,
                    index: index++,
                    width: cell.rect.w,
                    height: cell.rect.h,
                    image: single ? item.image.image : cutImage(item.image, cell.rect),
                    filename: item.image.filename
                });
            }
        }
        return { library: this.#library, sprites: sprites };
    }

    #validate(): boolean {
        let error = this.model.checkNewLibraryName(this.#library, this.#library);
        this.#libraryError.textContent = error ?? "";
        this.#libraryInput.classList.toggle("jo_spm_invalid", error != null);
        let total = this.#items.reduce((sum, i) => sum + this.#spriteCount(i), 0);
        let ok = error == null && total > 0;
        if (this.#okButton) this.#okButton.disabled = !ok;
        return ok;
    }

    #updateTarget() {
        let counts = this.#items.map(i => this.#spriteCount(i));
        this.#items.forEach((item, i) => {
            if (item.countLabel) item.countLabel.textContent = M.spritesCount(counts[i]);
        });
        let total = counts.reduce((a, b) => a + b, 0);
        this.#drawOverlay();

        let valid = this.#validate();
        clear(this.#summary);
        if (!valid) {
            if (total == 0) this.#summary.append(h("div", { class: "jo_spm_warning", text: M.noSprites() }));
            return;
        }

        let first = this.#startIndex;
        let last = first + total - 1;
        let isNew = !this.model.hasLibrary(this.#library);
        this.#summary.append(h("div", { text: M.importSummary(total, this.#library, first, last) }));
        if (isNew) this.#summary.append(h("div", { class: "jo_spm_muted", text: M.libraryWillBeCreated(this.#library) }));

        let replaced: number[] = [];
        for (let i = first; i <= last; i++) {
            if (this.model.findSprite(this.#library, i)) replaced.push(i);
        }
        if (replaced.length > 0) {
            this.#summary.append(h("div", { class: "jo_spm_warning", text: M.spritesWillBeReplaced(replaced.length, describeIndices(replaced)) }));
        }
    }

    // ---------------------------------------------------------------- preview

    #drawPreview() {
        let img = this.#current.image;
        drawFitted(this.#previewCanvas, img, PREVIEW_WIDTH, PREVIEW_HEIGHT, 8);
        this.#overlayCanvas.width = this.#previewCanvas.width;
        this.#overlayCanvas.height = this.#previewCanvas.height;
        this.#overlayCanvas.style.width = this.#previewCanvas.style.width;
        this.#overlayCanvas.style.height = this.#previewCanvas.style.height;

        let cells = this.#cellsOf(this.#current);
        let info = `${img.width} × ${img.height} px`;
        if (this.#current.settings.mode != "single" && cells.length > 0) {
            let empty = cells.filter(c => c.empty).length;
            info += " · " + M.gridInfo(cells.length, cells[0].rect.w, cells[0].rect.h, empty);
        } else if (cells.length == 0) {
            info += " · " + M.gridTooSmall();
        }
        this.#previewInfo.textContent = info;
        this.#drawOverlay();
    }

    #drawOverlay() {
        let canvas = this.#overlayCanvas;
        if (!canvas) return;
        let ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (this.#current.settings.mode == "single") return;

        let factor = canvas.width / Math.max(1, this.#current.image.width);
        let dpr = window.devicePixelRatio || 1;
        let cells = this.#cellsOf(this.#current);
        let index = this.#firstIndexOf(this.#current);

        // dim everything outside the cells (margins, spacing)
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let c of cells) {
            ctx.clearRect(c.rect.x * factor, c.rect.y * factor, c.rect.w * factor, c.rect.h * factor);
        }

        let fontSize = Math.round(10 * dpr);
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textBaseline = "top";
        ctx.lineWidth = Math.max(1, Math.round(dpr));

        for (let c of cells) {
            let x = c.rect.x * factor, y = c.rect.y * factor, w = c.rect.w * factor, hgt = c.rect.h * factor;
            if (c.empty) {
                ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
                ctx.fillRect(x, y, w, hgt);
                ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
                ctx.beginPath();
                ctx.moveTo(x, y); ctx.lineTo(x + w, y + hgt);
                ctx.moveTo(x + w, y); ctx.lineTo(x, y + hgt);
                ctx.stroke();
                continue;
            }
            ctx.strokeStyle = "rgba(0, 160, 255, 0.95)";
            ctx.strokeRect(x + 0.5, y + 0.5, w - 1, hgt - 1);

            if (w >= 18 * dpr && hgt >= 14 * dpr) {
                let text = String(index);
                let tw = ctx.measureText(text).width;
                ctx.fillStyle = "rgba(0, 110, 200, 0.85)";
                ctx.fillRect(x + 1, y + 1, tw + 4 * dpr, fontSize + 3 * dpr);
                ctx.fillStyle = "white";
                ctx.fillText(text, x + 1 + 2 * dpr, y + 1 + 2 * dpr);
            }
            index++;
        }
    }

}

/**
 * [1,2,3,7,9,10] -> "1–3, 7, 9–10"
 */
export function describeIndices(indices: number[]): string {
    let sorted = indices.slice().sort((a, b) => a - b);
    let parts: string[] = [];
    let i = 0;
    while (i < sorted.length) {
        let j = i;
        while (j + 1 < sorted.length && sorted[j + 1] == sorted[j] + 1) j++;
        parts.push(i == j ? String(sorted[i]) : sorted[i] + "–" + sorted[j]);
        i = j + 1;
    }
    if (parts.length > 6) return parts.slice(0, 6).join(", ") + ", …";
    return parts.join(", ");
}
