import '/assets/css/imagesprites.css';
import '/assets/css/spriteLibrary.css';
import { extractLanguageFromGetRequest } from '../communication/AjaxHelper.js';
import { SpriteLibrary } from '../../compiler/java/runtime/graphics/SpriteLibrary.js';
import { copyTextToClipboard } from '../../tools/HtmlTools.js';
import { clear, h } from '../spritemanager/gui/Dom.js';
import { HelpMessages as M } from './HelpMessages.js';

type SpriteLibrarySource = {
    filename: string;
    name: string;
    index?: number;
    scale?: number;
    indexName?: string;
    tilesX?: number;
    tilesY?: number;
    skipAtEnd?: number;
};

type SpriteInfo = {
    library: string;
    index: number;
    indexName?: string;
};

type LibraryInfo = {
    name: string;
    sprites: SpriteInfo[];
};

const DEFAULT_LIBRARY = "Plattforms";
const TILE_SIZE_KEY = "jo_spritelibrary_tileSize";

export class SpriteLibraryPage {
    #root: HTMLDivElement;
    #libraryList: HTMLDivElement;
    #main: HTMLDivElement;
    #details: HTMLElement;
    #libraries: LibraryInfo[] = this.#readLibraries();
    #currentLibrary: LibraryInfo;
    #selectedSprite?: SpriteInfo;
    #tileSize = 104;

    constructor(root: HTMLDivElement) {
        this.#root = root;
        let storedTileSize = Number.parseInt(localStorage.getItem(TILE_SIZE_KEY) ?? "");
        if (!Number.isNaN(storedTileSize)) {
            this.#tileSize = Math.max(72, Math.min(184, storedTileSize));
        }
    }

    start() {
        extractLanguageFromGetRequest();
        this.#currentLibrary = this.#libraries.find(library => library.name == DEFAULT_LIBRARY) ?? this.#libraries[0];
        this.#buildPage();
        this.#render();
    }

    #readLibraries(): LibraryInfo[] {
        let libraries = new Map<string, LibraryInfo>();

        for (let source of <SpriteLibrarySource[]>SpriteLibrary) {
            let library = libraries.get(source.name);
            if (library == null) {
                library = { name: source.name, sprites: [] };
                libraries.set(source.name, library);
            }

            let tilesX = source.tilesX ?? 1;
            let tilesY = source.tilesY ?? 1;
            let firstIndex = source.index ?? 0;
            let count = tilesX * tilesY - (source.skipAtEnd ?? 0);
            for (let offset = 0; offset < count; offset++) {
                library.sprites.push({
                    library: source.name,
                    index: firstIndex + offset,
                    indexName: source.indexName
                });
            }
        }

        for (let library of libraries.values()) {
            library.sprites.sort((a, b) => a.index - b.index);
        }
        return Array.from(libraries.values());
    }

    #buildPage() {
        this.#root.classList.add("jo_sl");
        this.#libraryList = h("div", {
            class: "jo_sl_libraryList jo_sl_scrollable",
            role: "listbox",
            "aria-label": M.spriteLibraryLibraries()
        });
        this.#main = h("div", { class: "jo_sl_main" });
        this.#details = h("aside", { class: "jo_sl_details jo_sl_scrollable" });

        let uploadNotice = h("div", { class: "jo_sl_uploadNotice" },
            h("div", { class: "jo_sl_uploadIcon", text: "i", "aria-hidden": "true" }),
            h("div", null,
                h("div", { class: "jo_sl_uploadTitle", text: M.spriteLibraryOwnSpritesTitle() }),
                h("div", { class: "jo_sl_uploadHint", text: M.spriteLibraryOwnSpritesHint() })
            )
        );

        let header = h("header", { class: "jo_sl_header" },
            h("div", { class: "jo_sl_titleBlock" },
                h("h1", { class: "jo_sl_title", text: M.spriteLibraryHeading() }),
                h("div", { class: "jo_sl_subtitle", text: M.spriteLibrarySubtitle() })
            ),
            uploadNotice
        );

        let sidebar = h("aside", { class: "jo_sl_sidebar" },
            h("div", { class: "jo_sl_sectionTitle", text: M.spriteLibraryLibraries() }),
            this.#libraryList
        );

        let body = h("div", { class: "jo_sl_body" },
            sidebar,
            h("main", { class: "jo_sl_mainOuter" }, this.#main),
            this.#details
        );

        this.#root.append(header, body);
    }

    #render() {
        this.#renderSidebar();
        this.#renderMain();
        this.#renderDetails();
        requestAnimationFrame(() => {
            this.#fitAllPreviews();
            this.#libraryList.querySelector<HTMLElement>(".jo_sl_selected")?.scrollIntoView({ block: "center" });
        });
    }

    #renderSidebar() {
        clear(this.#libraryList);

        for (let library of this.#libraries) {
            let selected = library == this.#currentLibrary;
            let thumbnail = this.#preview(library.sprites[0], "jo_sl_libraryThumb");
            let item = h("button", {
                class: "jo_sl_libraryItem" + (selected ? " jo_sl_selected" : ""),
                role: "option",
                "aria-selected": String(selected),
                title: `${library.name}: ${M.spriteLibrarySpriteCount(library.sprites.length)}`
            },
                thumbnail,
                h("div", { class: "jo_sl_libraryInfo" },
                    h("div", { class: "jo_sl_libraryHeading" },
                        h("span", { class: "jo_sl_libraryName", text: library.name }),
                        h("span", { class: "jo_sl_badge", text: String(library.sprites.length) })
                    ),
                    h("div", { class: "jo_sl_libraryDescription", text: M.spriteLibraryDescriptionFor(library.name) })
                )
            );
            item.addEventListener("click", () => this.#selectLibrary(library, item));
            this.#libraryList.append(item);
        }
    }

    #selectLibrary(library: LibraryInfo, item: HTMLButtonElement) {
        this.#currentLibrary = library;
        this.#selectedSprite = undefined;
        this.#libraryList.querySelectorAll<HTMLButtonElement>(".jo_sl_libraryItem").forEach(candidate => {
            let selected = candidate == item;
            candidate.classList.toggle("jo_sl_selected", selected);
            candidate.setAttribute("aria-selected", String(selected));
        });
        this.#renderMain();
        this.#renderDetails();
        requestAnimationFrame(() => this.#fitAllPreviews());
    }

    #renderMain() {
        clear(this.#main);

        let zoom = h("input", {
            type: "range",
            class: "jo_sl_zoom",
            min: "72",
            max: "184",
            step: "8",
            value: String(this.#tileSize),
            title: M.spriteLibraryTileSize(),
            "aria-label": M.spriteLibraryTileSize()
        });
        zoom.addEventListener("input", () => {
            this.#tileSize = Number.parseInt(zoom.value);
            localStorage.setItem(TILE_SIZE_KEY, String(this.#tileSize));
            this.#main.style.setProperty("--jo-sl-tile", `${this.#tileSize}px`);
            this.#fitAllPreviews();
        });

        let toolbar = h("div", { class: "jo_sl_toolbar" },
            h("div", { class: "jo_sl_currentLibrary" },
                h("h2", { class: "jo_sl_currentTitle", text: this.#currentLibrary.name }),
                h("span", { class: "jo_sl_currentCount", text: M.spriteLibrarySpriteCount(this.#currentLibrary.sprites.length) }),
                h("p", { class: "jo_sl_currentDescription", text: M.spriteLibraryDescriptionFor(this.#currentLibrary.name) })
            ),
            h("label", { class: "jo_sl_zoomLabel" },
                h("span", { class: "jo_sl_zoomSmall", text: "▫" }),
                zoom,
                h("span", { class: "jo_sl_zoomLarge", text: "▢" })
            )
        );

        let grid = h("div", {
            class: "jo_sl_grid",
            role: "listbox",
            "aria-label": this.#currentLibrary.name
        });
        for (let sprite of this.#currentLibrary.sprites) {
            let selected = this.#selectedSprite == sprite;
            let tile = h("button", {
                class: "jo_sl_tile" + (selected ? " jo_sl_selected" : ""),
                role: "option",
                "aria-selected": String(selected),
                title: `${this.#currentLibrary.name} #${sprite.index}`
            },
                h("div", { class: "jo_sl_tilePreview" }, this.#spriteElement(sprite)),
                h("div", { class: "jo_sl_tileFooter" },
                    h("span", { class: "jo_sl_tileIndex", text: `#${sprite.index}` }),
                    h("span", { class: "jo_sl_tileSize" })
                )
            );
            tile.dataset.index = String(sprite.index);
            tile.addEventListener("click", () => this.#selectSprite(sprite, tile));
            grid.append(tile);
        }

        this.#main.style.setProperty("--jo-sl-tile", `${this.#tileSize}px`);
        this.#main.append(toolbar, h("div", { class: "jo_sl_gridScroller jo_sl_scrollable" }, grid));
    }

    #selectSprite(sprite: SpriteInfo, tile: HTMLButtonElement) {
        this.#selectedSprite = sprite;
        this.#main.querySelectorAll<HTMLElement>(".jo_sl_tile").forEach(candidate => {
            let selected = candidate == tile;
            candidate.classList.toggle("jo_sl_selected", selected);
            candidate.setAttribute("aria-selected", String(selected));
        });
        this.#renderDetails();
        requestAnimationFrame(() => this.#fitAllPreviews());
        if (window.matchMedia("(max-width: 560px)").matches) {
            this.#details.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }

    #renderDetails() {
        clear(this.#details);

        if (this.#selectedSprite == null) {
            this.#details.append(
                h("div", { class: "jo_sl_sectionTitle", text: M.spriteLibraryLibraryDetails() }),
                h("div", { class: "jo_sl_detailEmptyIcon", text: "◇" }),
                h("h3", { class: "jo_sl_detailTitle", text: M.spriteLibrarySelectTitle() }),
                h("p", { class: "jo_sl_detailDescription", text: M.spriteLibrarySelectHint() }),
                h("div", { class: "jo_sl_librarySummary" },
                    h("span", { class: "jo_sl_summaryName", text: this.#currentLibrary.name }),
                    h("span", { class: "jo_sl_badge", text: String(this.#currentLibrary.sprites.length) })
                ),
                h("p", { class: "jo_sl_detailDescription", text: M.spriteLibraryDescriptionFor(this.#currentLibrary.name) })
            );
            return;
        }

        let sprite = this.#selectedSprite;
        this.#details.append(
            h("div", { class: "jo_sl_sectionTitle", text: M.spriteLibraryDetails() }),
            h("div", { class: "jo_sl_detailPreview" }, this.#spriteElement(sprite)),
            h("div", { class: "jo_sl_detailGrid" },
                h("span", { class: "jo_sl_detailLabel", text: M.spriteLibraryLibraryDetails() }),
                h("span", { class: "jo_sl_strong", text: sprite.library }),
                h("span", { class: "jo_sl_detailLabel", text: M.spriteLibraryIndex() }),
                h("span", { text: String(sprite.index) }),
                h("span", { class: "jo_sl_detailLabel", text: M.spriteLibrarySize() }),
                h("span", { class: "jo_sl_detailDimensions", text: "…" })
            ),
            this.#codeBox(M.spriteLibraryJava(), this.#javaExample(sprite)),
            this.#codeBox(M.spriteLibraryPython(), this.#pythonExample(sprite))
        );
    }

    #codeBox(language: string, code: string): HTMLElement {
        let copyButton = h("button", { class: "jo_sl_copyButton", text: M.spriteLibraryCopy() });
        copyButton.addEventListener("click", () => {
            copyTextToClipboard(code);
            copyButton.textContent = M.spriteLibraryCopied();
            window.setTimeout(() => copyButton.textContent = M.spriteLibraryCopy(), 1400);
        });
        return h("section", { class: "jo_sl_codeBox" },
            h("div", { class: "jo_sl_codeHeading" },
                h("span", { class: "jo_sl_detailLabel", text: language }),
                copyButton
            ),
            h("pre", { class: "jo_sl_code", text: code })
        );
    }

    #javaExample(sprite: SpriteInfo): string {
        return `Sprite sprite = new Sprite(100, 150, SpriteLibrary.${sprite.library}, ${sprite.index});`;
    }

    #pythonExample(sprite: SpriteInfo): string {
        return `from graphics2d import Sprite, SpriteLibrary\n\nsprite = Sprite(100, 150, SpriteLibrary.${sprite.library}, ${sprite.index})`;
    }

    #preview(sprite: SpriteInfo, cssClass: string): HTMLDivElement {
        return h("div", { class: `${cssClass} jo_sl_checker` }, this.#spriteElement(sprite));
    }

    #spriteElement(sprite: SpriteInfo): HTMLDivElement {
        return h("div", {
            class: `jo_sl_sprite ${sprite.library}_${sprite.index}`,
            "data-sprite-image": ""
        });
    }

    #fitAllPreviews() {
        this.#root.querySelectorAll<HTMLElement>("[data-sprite-image]").forEach(sprite => {
            let container = sprite.parentElement;
            if (container == null) return;
            let width = sprite.offsetWidth;
            let height = sprite.offsetHeight;
            if (width == 0 || height == 0) return;

            let padding = container.classList.contains("jo_sl_detailPreview") ? 18 : 12;
            let availableWidth = Math.max(1, container.clientWidth - padding);
            let availableHeight = Math.max(1, container.clientHeight - padding);
            let maxScale = container.classList.contains("jo_sl_detailPreview") ? 3 : 2;
            let scale = Math.min(maxScale, availableWidth / width, availableHeight / height);
            sprite.style.transform = `translate(-50%, -50%) scale(${scale})`;

            let tile = container.closest<HTMLElement>(".jo_sl_tile");
            let sizeText = tile?.querySelector<HTMLElement>(".jo_sl_tileSize");
            if (sizeText != null) {
                sizeText.textContent = `${width}×${height}`;
                tile.title = `${this.#currentLibrary.name} #${tile.dataset.index} · ${width} × ${height} px`;
            }

            let detailPreview = container.classList.contains("jo_sl_detailPreview");
            if (detailPreview) {
                let dimensions = this.#details.querySelector<HTMLElement>(".jo_sl_detailDimensions");
                if (dimensions != null) dimensions.textContent = `${width} × ${height} px`;
            }
        });
    }
}

let root = document.getElementById("sprite-library-page");
if (root instanceof HTMLDivElement) {
    new SpriteLibraryPage(root).start();
}
