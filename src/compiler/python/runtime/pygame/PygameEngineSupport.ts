import type { PyodideAPI } from "pyodide";
import { ColorHelper } from "../../../java/lexer/ColorHelper";
import type { EngineResources } from "../PythonEngine";
import { BlockingMode, CTL_FRAME_PENDING, FromEngine, UserSpritesheet } from "../PythonProtocol";
import { GlPresenter } from "./GlPresenter";
import { PygameEventQueue } from "./PygameEventQueue";

/** without acknowledgement of shown frames (modes "jspi" and "basic"): at most ~60 frames per second */
const MIN_FRAME_INTERVAL_MS = 15;

/** folder in pyodide's file system for the IDE's spritesheet (see spritelibrary.py) */
const SPRITES_FOLDER = "/home/pyodide/.ide/sprites";
/** folder in pyodide's file system for the fonts of graphics2d (see graphics/_text.py) */
const FONTS_FOLDER = "/home/pyodide/.ide/fonts";

/**
 * pygame support of the python engine (see PythonEngine; main thread side: PygameScreen).
 *
 * pygame draws into its display surface; ide_pygame.py sends this surface at each pygame.display.flip()/update()
 * to presentRaw/present (javascript module ide_pygame_ctl), which turn it into an ImageBitmap and post it to the
 * main thread. Input events come back through a ring buffer in shared memory (mode "sab") or as messages.
 *
 * It also provides the spritesheets for spritelibrary.py: the IDE's spritesheet (read when a program needs it for
 * the first time) and the one of the workspace (sent with the run request when it has changed), and fonts, colors,
 * cursor, pointer lock, clipboard and downloads for graphics2d (python package in ../graphics).
 */
export class PygameEngineSupport {

    #runId: number = -1;
    #queue?: PygameEventQueue;
    #receivedEvents: number[] = [];

    #canShowFrames: boolean = typeof OffscreenCanvas !== "undefined";
    // undefined: not tried yet (or released after the last run, see endRun), null: WebGL 2 isn't available in this worker
    #glPresenter?: GlPresenter | null;
    #canvas2d?: OffscreenCanvas;
    #context2d?: OffscreenCanvasRenderingContext2D | null;
    #lastFrameTime: number = 0;

    #systemSpritesheetRead: boolean = false;
    #fontFiles: Map<string, string | undefined> = new Map();
    #userSpritesheet: UserSpritesheet | null = null;
    #userSpritesheetVersion: number = 0;

    constructor(private pyodide: PyodideAPI, private mode: BlockingMode,
        private post: (message: FromEngine, transfer?: Transferable[]) => void,
        private ctl?: Int32Array, eventBuffer?: SharedArrayBuffer, private resources?: EngineResources) {
        if (eventBuffer) this.#queue = new PygameEventQueue(new Int32Array(eventBuffer));
        PygameEngineSupport.#installSdlEnvironment(pyodide);
        pyodide.registerJsModule("ide_pygame_ctl", this.#moduleFunctions());
    }

    /**
     * pygame contains SDL, compiled for web pages. A web worker isn't one: without screen, document and a canvas
     * the first call of pygame.init(), pygame.key.key_code(), ... is a fatal error which kills pyodide. So they
     * are provided as soon as the engine is created (whether a program will use pygame or not). In tests (jsdom)
     * screen and document exist already.
     */
    static #installSdlEnvironment(pyodide: PyodideAPI) {
        const g = globalThis as any;
        const noop = () => { };
        // desktop size (pygame.display.Info(), set_mode((0, 0)))
        g.screen ??= { width: 1920, height: 1080, availWidth: 1920, availHeight: 1080, colorDepth: 24, pixelDepth: 24 };
        // SDL registers event listeners at the document, sets its title (pygame.display.set_caption), asks for
        // visibility, fullscreen and pointer lock
        const element = () => ({
            style: {}, addEventListener: noop, removeEventListener: noop, appendChild: noop, removeChild: noop,
            setAttribute: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
        });
        g.document ??= {
            title: "", hidden: false, visibilityState: "visible", body: element(), documentElement: element(),
            styleSheets: [], pointerLockElement: null, fullscreenElement: null, fullscreenEnabled: false,
            addEventListener: noop, removeEventListener: noop, createElement: element, getElementById: () => null,
            querySelector: () => null, hasFocus: () => true, exitPointerLock: noop
        };
        // SDL creates the window's framebuffer on this canvas. It stays invisible: ide_pygame.py sends the
        // display surface itself.
        pyodide.canvas.setCanvas2D(PygameEngineSupport.#createSdlCanvas());
    }

    static #createSdlCanvas(): any {
        const noop = () => { };
        let canvas: any;
        if (typeof OffscreenCanvas !== "undefined") {
            canvas = new OffscreenCanvas(1, 1);
        } else {
            // tests (node): SDL only needs createImageData and putImageData
            const context = {
                createImageData: (width: number, height: number) => ({ width: width, height: height, data: new Uint8ClampedArray(width * height * 4) }),
                putImageData: noop, drawImage: noop, fillRect: noop, clearRect: noop
            };
            canvas = { width: 1, height: 1, getContext: () => context, addEventListener: noop, removeEventListener: noop };
        }
        // SDL treats the canvas as DOM element
        canvas.id = "canvas";
        canvas.style = {};
        canvas.getBoundingClientRect = () => ({ left: 0, top: 0, x: 0, y: 0, width: canvas.width, height: canvas.height });
        return canvas;
    }

    #moduleFunctions() {
        return {
            readyForFrame: () => this.#readyForFrame(),
            rawFrames: () => this.#rawFrames(),
            presentRaw: (width: number, height: number, pitch: number, r: number, g: number, b: number, a: number, pixels: any) =>
                this.#presentRaw(width, height, pitch, [r, g, b, a], pixels),
            present: (width: number, height: number, rgba: any) => this.#present(width, height, rgba),
            displayOpened: (width: number, height: number) => {
                this.post({ type: "pygameDisplay", runId: this.#runId, width: width, height: height });
            },
            setMouseVisible: (visible: boolean) => {
                this.post({ type: "pygameMouseVisible", runId: this.#runId, visible: visible });
            },
            takeEvents: () => this.#takeEvents(),
            systemSpritesheet: () => this.#systemSpritesheet(),
            // python gets undefined as None (null would be pyodide.ffi.jsnull)
            userSpritesheet: () => {
                const sheet = this.#userSpritesheet;
                return sheet ? [this.#userSpritesheetVersion, sheet.width, sheet.height, sheet.pixels, sheet.frames] : undefined;
            },
            // graphics2d:
            canShowFrames: () => this.#canShowFrames,
            namedColors: () => JSON.stringify(ColorHelper.predefinedColors),
            font: (name: string) => this.#font(name),
            setCursor: (cursor: string) => {
                this.post({ type: "pygameCursor", runId: this.#runId, cursor: cursor });
            },
            setPointerLock: (locked: boolean) => {
                this.post({ type: "pygamePointerLock", runId: this.#runId, locked: locked });
            },
            copyToClipboard: (text: string) => {
                this.post({ type: "clipboard", runId: this.#runId, text: text });
            },
            download: (filename: string, data: any) => {
                const bytes: Uint8Array = data.toJs();
                data.destroy();
                this.post({ type: "download", runId: this.#runId, filename: filename, data: bytes }, [bytes.buffer]);
            }
        };
    }

    /**
     * @param userSpritesheet undefined: unchanged
     */
    startRun(runId: number, userSpritesheet: UserSpritesheet | null | undefined) {
        this.#runId = runId;
        this.#receivedEvents = [];
        this.#lastFrameTime = 0;
        if (userSpritesheet !== undefined) {
            this.#userSpritesheet = userSpritesheet;
            this.#userSpritesheetVersion++;
        }
    }

    /**
     * After each run: releases the canvas that turned the frames into ImageBitmaps (WebGL context: ~45 MB of
     * graphics memory, which would otherwise stay allocated as long as the engine lives, one per IDE instance on a
     * page with several embedded IDEs). The main thread keeps showing the last frame (its ImageBitmap doesn't depend
     * on the context). The next run's first frame creates a new one.
     */
    endRun() {
        if (this.#glPresenter) {
            this.#glPresenter.release();
            this.#glPresenter = undefined;
        }
        if (this.#canvas2d) {
            // frees its memory right away
            this.#canvas2d.width = 0;
            this.#canvas2d.height = 0;
            this.#canvas2d = undefined;
            this.#context2d = undefined;
        }
    }

    /**
     * Writes the IDE's spritesheet into pyodide's file system (only once).
     * @returns the folder containing system.png and system.json, undefined if the engine doesn't know the spritesheet
     */
    #systemSpritesheet(): string | undefined {
        const resources = this.resources;
        if (!resources?.systemSpritesheet) return undefined;
        if (!this.#systemSpritesheetRead) {
            const FS = this.pyodide.FS;
            FS.mkdirTree(SPRITES_FOLDER);
            FS.writeFile(`${SPRITES_FOLDER}/system.json`, resources.readBinary(resources.systemSpritesheet.json));
            FS.writeFile(`${SPRITES_FOLDER}/system.png`, resources.readBinary(resources.systemSpritesheet.png));
            this.#systemSpritesheetRead = true;
        }
        return SPRITES_FOLDER;
    }

    /**
     * Writes a font file of graphics2d into pyodide's file system (only once).
     * @returns its path, undefined if the engine doesn't know the font
     */
    #font(name: string): string | undefined {
        if (this.#fontFiles.has(name)) return this.#fontFiles.get(name);
        let path: string | undefined = undefined;
        const url = this.resources?.fonts?.[name];
        if (url) {
            try {
                const FS = this.pyodide.FS;
                FS.mkdirTree(FONTS_FOLDER);
                path = `${FONTS_FOLDER}/${name}.ttf`;
                FS.writeFile(path, this.resources!.readBinary(url));
            } catch (e) {
                console.error(`Font ${name}: ${e}`);
                path = undefined;
            }
        }
        this.#fontFiles.set(name, path);
        return path;
    }

    /**
     * modes "jspi" and "basic": input events sent as message
     */
    receiveEvents(runId: number, events: number[]) {
        if (runId == this.#runId) this.#receivedEvents.push(...events);
    }

    #takeEvents(): number[] {
        if (this.#queue) return this.#queue.drain();
        const events = this.#receivedEvents;
        this.#receivedEvents = [];
        return events;
    }

    /**
     * false: skip this frame, the main thread still shows the previous one (or nothing can be shown, e.g. in tests)
     */
    #readyForFrame(): boolean {
        if (!this.#canShowFrames) return false;
        if (this.mode == "sab" && this.ctl) return Atomics.load(this.ctl, CTL_FRAME_PENDING) == 0;
        // messages from the main thread reach the engine only while python waits, so there's no acknowledgement
        return performance.now() - this.#lastFrameTime >= MIN_FRAME_INTERVAL_MS;
    }

    /**
     * true: ide_pygame.py sends the raw pixels of the display surface (presentRaw), otherwise RGBA bytes (present)
     */
    #rawFrames(): boolean {
        if (this.#glPresenter === undefined) this.#glPresenter = GlPresenter.create();
        return this.#glPresenter !== null;
    }

    #presentRaw(width: number, height: number, pitch: number, order: [number, number, number, number], pixels: any) {
        const buffer = pixels.getBuffer("u8");
        let bitmap: ImageBitmap;
        try {
            bitmap = this.#glPresenter!.draw(width, height, pitch, order, buffer.data);
        } finally {
            buffer.release();
        }
        this.#sendFrame(bitmap);
    }

    #present(width: number, height: number, rgba: any) {
        if (!this.#canvas2d) {
            this.#canvas2d = new OffscreenCanvas(width, height);
            this.#context2d = this.#canvas2d.getContext("2d");
        }
        if (!this.#context2d) return;
        if (this.#canvas2d.width != width || this.#canvas2d.height != height) {
            this.#canvas2d.width = width;
            this.#canvas2d.height = height;
        }
        const buffer = rgba.getBuffer("u8");
        try {
            const data: Uint8Array = buffer.data;
            const pixels = new Uint8ClampedArray(data.buffer, data.byteOffset, width * height * 4);
            this.#context2d.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
        } finally {
            buffer.release();
        }
        this.#sendFrame(this.#canvas2d.transferToImageBitmap());
    }

    #sendFrame(bitmap: ImageBitmap) {
        if (this.mode == "sab" && this.ctl) Atomics.store(this.ctl, CTL_FRAME_PENDING, 1);
        this.#lastFrameTime = performance.now();
        this.post({ type: "pygameFrame", runId: this.#runId, bitmap: bitmap }, [bitmap]);
    }
}
