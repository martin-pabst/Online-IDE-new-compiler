import { DOM } from "../../../../tools/DOM";
import type { GraphicSystem, GraphicsManager } from "../../../common/interpreter/GraphicsManager";
import type { Interpreter } from "../../../common/interpreter/Interpreter";
import type { KeyDownListener, KeyUpListener } from "../../../common/interpreter/KeyboardManager";
import { toPygameKey } from "./PygameKeys";
import { PygameInput } from "./PygameEventQueue";

/**
 * The display of a pygame program (main thread side, see PygameEngineSupport for the engine side).
 *
 * It's shown in the graphics area of the IDE, at the same place as the World of java programs, and is scaled to
 * fit it. Frames come as ImageBitmaps from the python engine; keyboard input (KeyboardManager) and mouse input
 * (canvas) go back to the engine as PygameInput events.
 *
 * Created by PythonRuntime when the program opens the display. Input ends when the program stops; the last frame
 * stays visible until the next program starts (resetRuntime), like the World of java programs.
 *
 * For graphics2d it also sets the mouse cursor, locks the pointer, polls gamepads and pastes text (Ctrl+V).
 */
export class PygameScreen implements GraphicSystem {

    #graphicsManager: GraphicsManager;
    #outerDiv: HTMLDivElement;
    #canvas: HTMLCanvasElement;
    #renderer?: ImageBitmapRenderingContext | null;
    #resizeObserver: ResizeObserver;

    #width: number = 0;
    #height: number = 0;
    #inputActive: boolean = false;

    #cursor: string = "";
    #mouseVisible: boolean = true;
    #pointerLockWanted: boolean = false;
    #gamepadState: Map<number, { buttons: boolean[], axes: number[] }> = new Map();
    #gamepadFrame?: number;
    #gamepadConnectedListener = () => this.#pollGamepads();

    #keyDownListener: KeyDownListener;
    #keyUpListener: KeyUpListener;
    #mouseListeners: [string, (event: any) => void][] = [];
    #blurListener = () => this.sendEvents([[PygameInput.FocusLost, 0, 0, 0, 0]]);
    #stopListener = () => this.#stopInput();
    #resetListener = () => this.#destroy();

    constructor(private interpreter: Interpreter, width: number, height: number,
        private sendEvents: (events: number[][]) => void) {
        this.#graphicsManager = interpreter.graphicsManager!;
        this.#graphicsManager.registerGraphicSystem(this);

        const graphicsDiv = this.#graphicsManager.graphicsDiv!;
        this.#outerDiv = DOM.makeDiv(graphicsDiv, "jo_pygameScreen");
        this.#outerDiv.style.overflow = "hidden";
        this.#canvas = <HTMLCanvasElement>DOM.makeElement(this.#outerDiv, "canvas");
        this.#canvas.style.display = "block";

        this.#resizeObserver = new ResizeObserver(() => this.#fitIntoGraphicsArea());
        this.#resizeObserver.observe(graphicsDiv.parentElement!.parentElement!);

        this.setSize(width, height);
        this.#startInput();

        interpreter.eventManager.on("stop", this.#stopListener);
        interpreter.eventManager.on("resetRuntime", this.#resetListener);
    }

    getIdentifier(): string {
        return "pygame";
    }

    /**
     * pygame.display.set_mode: the canvas is black until the first frame arrives
     */
    setSize(width: number, height: number) {
        if (width == this.#width && height == this.#height) return;
        this.#width = width;
        this.#height = height;
        this.#canvas.width = width;
        this.#canvas.height = height;
        this.#outerDiv.style.backgroundColor = "black";
        this.#fitIntoGraphicsArea();
    }

    showFrame(bitmap: ImageBitmap) {
        this.setSize(bitmap.width, bitmap.height);
        if (this.#renderer === undefined) this.#renderer = this.#canvas.getContext("bitmaprenderer");
        if (this.#renderer) {
            this.#renderer.transferFromImageBitmap(bitmap);
        } else {
            bitmap.close();
        }
    }

    setMouseVisible(visible: boolean) {
        this.#mouseVisible = visible;
        this.#applyCursor();
    }

    /**
     * graphics2d: css cursor over the display
     */
    setCursor(cursor: string) {
        this.#cursor = cursor == "default" ? "" : cursor;
        this.#applyCursor();
    }

    #applyCursor() {
        this.#canvas.style.cursor = this.#mouseVisible ? this.#cursor : "none";
    }

    /**
     * graphics2d (World.lock_pointer): the browser only locks the pointer after a user gesture, so it's requested
     * again with the next click into the display.
     */
    setPointerLock(locked: boolean) {
        this.#pointerLockWanted = locked;
        if (locked) {
            this.#requestPointerLock();
        } else if (document.pointerLockElement === this.#canvas) {
            document.exitPointerLock();
        }
    }

    #requestPointerLock() {
        if (!this.#inputActive || document.pointerLockElement === this.#canvas) return;
        try {
            const result: any = this.#canvas.requestPointerLock();
            result?.catch?.(() => { /* needs a user gesture: requested again with the next click */ });
        } catch (e) {
            // see above
        }
    }

    // ------------------------------- gamepads, clipboard -----------------------------------------------------

    /**
     * The python engine has no access to gamepads (web worker): their state is sent as input events.
     */
    #pollGamepads() {
        if (this.#gamepadFrame !== undefined || !this.#inputActive) return;
        const poll = () => {
            this.#gamepadFrame = undefined;
            if (!this.#inputActive) return;
            const events: number[][] = [];
            const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
            const seen = new Set<number>();
            for (const pad of pads) {
                if (!pad || !pad.connected) continue;
                seen.add(pad.index);
                let state = this.#gamepadState.get(pad.index);
                if (!state) {
                    state = { buttons: [], axes: [] };
                    this.#gamepadState.set(pad.index, state);
                    events.push([PygameInput.GamepadConnected, pad.index, 1, 0, 0]);
                }
                const s = state;
                pad.buttons.forEach((button, i) => {
                    if (s.buttons[i] !== button.pressed) {
                        s.buttons[i] = button.pressed;
                        events.push([PygameInput.GamepadButton, pad.index, i, button.pressed ? 1 : 0, 0]);
                    }
                });
                pad.axes.forEach((value, i) => {
                    const v = Math.round(value * 1000000);
                    if (s.axes[i] !== v) {
                        s.axes[i] = v;
                        events.push([PygameInput.GamepadAxis, pad.index, i, v, 0]);
                    }
                });
            }
            for (const index of Array.from(this.#gamepadState.keys())) {
                if (!seen.has(index)) {
                    this.#gamepadState.delete(index);
                    events.push([PygameInput.GamepadConnected, index, 0, 0, 0]);
                }
            }
            if (events.length > 0) this.sendEvents(events);
            if (this.#gamepadState.size > 0) this.#gamepadFrame = requestAnimationFrame(poll);
        };
        this.#gamepadFrame = requestAnimationFrame(poll);
    }

    /**
     * Ctrl+V: graphics2d's text fields get the clipboard's text (the engine can't read it)
     */
    #paste() {
        navigator.clipboard?.readText?.().then(text => {
            if (!this.#inputActive || !text) return;
            const events: number[][] = Array.from(text.slice(0, 10000)).map(c => [PygameInput.Paste, c.codePointAt(0)!, 0, 0, 0]);
            events.push([PygameInput.Paste, 0, 0, 0, 0]);
            this.sendEvents(events);
        }).catch(() => { /* no permission */ });
    }

    /**
     * Scales the canvas to fit into the graphics area, keeping its aspect ratio (see WorldClass.changeResolution)
     */
    #fitIntoGraphicsArea() {
        if (this.#width == 0 || this.#height == 0) return;
        const graphicsDiv = this.#graphicsManager.graphicsDiv!;
        // the canvas mustn't let the graphics area grow while it's measured
        this.#canvas.style.width = "10px";
        this.#canvas.style.height = "10px";

        let rect = graphicsDiv.parentElement!.parentElement!.getBoundingClientRect();
        if (rect.width == 0 || rect.height == 0) rect = graphicsDiv.parentElement!.getBoundingClientRect();

        let width: number, height: number;
        if (this.#width / this.#height > rect.width / rect.height) {
            width = rect.width;
            height = rect.width / this.#width * this.#height;
        } else {
            height = rect.height;
            width = rect.height / this.#height * this.#width;
        }
        this.#canvas.style.width = Math.min(width, rect.width) + "px";
        this.#canvas.style.height = Math.min(height, rect.height) + "px";

        this.#graphicsManager.resizeGraphicsDivHeight();
    }

    // ------------------------------- input -------------------------------------------------------------------

    #startInput() {
        this.#inputActive = true;
        const keyboardManager = this.interpreter.keyboardManager;
        this.#keyDownListener = (key, isShift, isCtrl, isAlt, event) => {
            if (!event) return;
            const pygameKey = toPygameKey(event);
            this.sendEvents([[PygameInput.KeyDown, pygameKey.keycode, pygameKey.scancode, pygameKey.unicode, event.repeat ? 1 : 0]]);
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key?.toLowerCase() == "v" && !event.repeat) this.#paste();
        };
        this.#keyUpListener = (key, event) => {
            if (!event) return;
            const pygameKey = toPygameKey(event);
            this.sendEvents([[PygameInput.KeyUp, pygameKey.keycode, pygameKey.scancode, 0, 0]]);
        };
        // removed by the interpreter when the program stops (KeyboardManager.unsubscribeAllListeners)
        keyboardManager?.addKeyDownListener(this.#keyDownListener);
        keyboardManager?.addKeyUpListener(this.#keyUpListener);
        window.addEventListener("blur", this.#blurListener);

        const canvas = this.#canvas;
        const mouse = (kind: number, event: MouseEvent, c: number = 0, d: number = 0) => {
            const position = this.#toDisplayCoordinates(event);
            this.sendEvents([[kind, position.x, position.y, c, d]]);
            this.#showCoordinates(kind == PygameInput.MouseLeave ? undefined : position);
        };
        this.#addMouseListener("pointerdown", (event: PointerEvent) => {
            if (this.#pointerLockWanted) this.#requestPointerLock();
            // moves outside the canvas and releasing the button there are reported as well
            canvas.setPointerCapture(event.pointerId);
            mouse(PygameInput.MouseDown, event, PygameScreen.#toPygameButton(event.button));
        });
        this.#addMouseListener("pointerup", (event: PointerEvent) => mouse(PygameInput.MouseUp, event, PygameScreen.#toPygameButton(event.button)));
        this.#addMouseListener("pointermove", (event: PointerEvent) => {
            if (document.pointerLockElement === canvas) {
                this.sendEvents([[PygameInput.MouseMoveRelative, Math.round(event.movementX), Math.round(event.movementY), 0, 0]]);
            } else {
                mouse(PygameInput.MouseMove, event);
            }
        });
        this.#addMouseListener("pointerenter", (event: PointerEvent) => mouse(PygameInput.MouseEnter, event));
        this.#addMouseListener("pointerleave", (event: PointerEvent) => mouse(PygameInput.MouseLeave, event));
        this.#addMouseListener("wheel", (event: WheelEvent) => {
            // the output area mustn't scroll while the program uses the wheel
            event.preventDefault();
            mouse(PygameInput.MouseWheel, event, -Math.sign(event.deltaX), -Math.sign(event.deltaY));
        });
        this.#addMouseListener("contextmenu", (event: MouseEvent) => event.preventDefault());

        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (coordinatesDiv) coordinatesDiv.style.display = "block";

        window.addEventListener("gamepadconnected", this.#gamepadConnectedListener);
        if (navigator.getGamepads && Array.from(navigator.getGamepads()).some(pad => pad?.connected)) this.#pollGamepads();
    }

    #addMouseListener(type: string, listener: (event: any) => void) {
        this.#canvas.addEventListener(type, listener, type == "wheel" ? { passive: false } : undefined);
        this.#mouseListeners.push([type, listener]);
    }

    /**
     * pygame's buttons: 1 left, 2 middle, 3 right, 6 and 7 side buttons (4 and 5 are the mouse wheel)
     */
    static #toPygameButton(button: number): number {
        return [1, 2, 3, 6, 7][button] ?? 1;
    }

    #toDisplayCoordinates(event: MouseEvent): { x: number, y: number } {
        const rect = this.#canvas.getBoundingClientRect();
        if (rect.width == 0 || rect.height == 0) return { x: 0, y: 0 };
        const clamp = (value: number, max: number) => Math.max(0, Math.min(max - 1, Math.floor(value)));
        return {
            x: clamp((event.clientX - rect.left) / rect.width * this.#width, this.#width),
            y: clamp((event.clientY - rect.top) / rect.height * this.#height, this.#height)
        };
    }

    #showCoordinates(position: { x: number, y: number } | undefined) {
        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (coordinatesDiv) coordinatesDiv.textContent = position ? `(${position.x}/${position.y})` : "";
    }

    #stopInput() {
        if (!this.#inputActive) return;
        this.#inputActive = false;
        const keyboardManager = this.interpreter.keyboardManager;
        keyboardManager?.removeKeyDownListener(this.#keyDownListener);
        keyboardManager?.removeKeyUpListener(this.#keyUpListener);
        window.removeEventListener("blur", this.#blurListener);
        for (const [type, listener] of this.#mouseListeners) this.#canvas.removeEventListener(type, listener);
        this.#mouseListeners = [];
        this.#canvas.style.cursor = "";
        this.#cursor = "";
        this.#mouseVisible = true;
        this.#pointerLockWanted = false;
        if (document.pointerLockElement === this.#canvas) document.exitPointerLock();
        window.removeEventListener("gamepadconnected", this.#gamepadConnectedListener);
        if (this.#gamepadFrame !== undefined) cancelAnimationFrame(this.#gamepadFrame);
        this.#gamepadFrame = undefined;
        this.#gamepadState.clear();
        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (coordinatesDiv) coordinatesDiv.style.display = "none";
        this.interpreter.eventManager.off(this.#stopListener);
    }

    #destroy() {
        this.#stopInput();
        this.interpreter.eventManager.off(this.#resetListener);
        this.#resizeObserver.disconnect();
        this.#outerDiv.remove();
    }
}
