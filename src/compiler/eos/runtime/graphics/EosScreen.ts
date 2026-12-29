import { DOM } from "../../../../tools/DOM";
import type { GraphicSystem, GraphicsManager } from "../../../common/interpreter/GraphicsManager";
import type { Interpreter } from "../../../common/interpreter/Interpreter";
import type { EosScene } from "../EosScene";
import { EosCanvasPainter } from "./EosCanvasPainter";
import '/assets/css/eos.css';

/**
 * The drawing window in the graphics area of the IDE. It redraws the scene at most once per frame of the browser. The last
 * picture stays visible after the end of the program, until EosRuntime destroys the screen.
 */
export class EosScreen implements GraphicSystem {

    #graphicsManager: GraphicsManager;
    #outerDiv: HTMLDivElement;
    #titleDiv: HTMLDivElement;
    #canvas: HTMLCanvasElement;
    #painter: EosCanvasPainter;
    #resizeObserver: ResizeObserver;

    /** size of the window in units (when it was fitted into the graphics area) */
    #width: number = 0;
    #height: number = 0;

    #frame?: number;

    constructor(interpreter: Interpreter, private scene: EosScene) {
        this.#graphicsManager = interpreter.graphicsManager!;
        this.#graphicsManager.registerGraphicSystem(this);

        const graphicsDiv = this.#graphicsManager.graphicsDiv!;
        this.#outerDiv = DOM.makeDiv(<HTMLDivElement>graphicsDiv, "jo_eosScreen");
        this.#titleDiv = DOM.makeDiv(this.#outerDiv, "jo_eosScreen_title");
        this.#canvas = <HTMLCanvasElement>DOM.makeElement(this.#outerDiv, "canvas");
        this.#painter = new EosCanvasPainter(this.#canvas);

        this.#canvas.addEventListener("pointermove", event => this.#showCoordinates(event));
        this.#canvas.addEventListener("pointerleave", () => this.#showCoordinates(undefined));
        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (coordinatesDiv) coordinatesDiv.style.display = "block";

        this.#resizeObserver = new ResizeObserver(() => {
            this.#fitIntoGraphicsArea();
            this.requestFrame();
        });
        this.#resizeObserver.observe(graphicsDiv.parentElement!.parentElement!);
    }

    getIdentifier(): string {
        return "EOS";
    }

    /** Something visible has changed. */
    requestFrame() {
        this.#frame ??= requestAnimationFrame(() => {
            this.#frame = undefined;
            this.#render();
        });
    }

    #render() {
        const window = this.scene.window;
        if (!window) return;
        const titleHasChanged = this.#titleDiv.textContent != window.name;
        if (titleHasChanged) this.#titleDiv.textContent = window.name;
        if (titleHasChanged || window.breite != this.#width || window.hoehe != this.#height) this.#fitIntoGraphicsArea();
        this.#painter.paint(window);
    }

    /**
     * Makes the canvas as large as possible (see PygameScreen); its resolution is that of the display.
     */
    #fitIntoGraphicsArea() {
        const window = this.scene.window;
        if (!window) return;
        this.#width = window.breite;
        this.#height = window.hoehe;

        const graphicsDiv = this.#graphicsManager.graphicsDiv!;
        // the canvas mustn't let the graphics area grow while it's measured
        this.#canvas.style.width = "10px";
        this.#canvas.style.height = "10px";

        let area = graphicsDiv.parentElement!.parentElement!.getBoundingClientRect();
        if (area.width == 0 || area.height == 0) area = graphicsDiv.parentElement!.getBoundingClientRect();
        const titleHeight = this.#titleDiv.getBoundingClientRect().height;

        const scale = Math.max(0, Math.min(area.width / this.#width, (area.height - titleHeight) / this.#height));
        const width = this.#width * scale;
        const height = this.#height * scale;
        this.#canvas.style.width = width + "px";
        this.#canvas.style.height = height + "px";
        this.#canvas.width = Math.max(1, Math.round(width * devicePixelRatio));
        this.#canvas.height = Math.max(1, Math.round(height * devicePixelRatio));

        this.#titleDiv.style.width = width + "px";
        graphicsDiv.style.height = height + titleHeight + "px";
    }

    #showCoordinates(event: MouseEvent | undefined) {
        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (!coordinatesDiv) return;
        const rect = this.#canvas.getBoundingClientRect();
        if (!event || rect.width == 0) {
            coordinatesDiv.textContent = "";
            return;
        }
        const x = Math.round((event.clientX - rect.left) / rect.width * this.#width - this.#width / 2);
        const y = Math.round(this.#height / 2 - (event.clientY - rect.top) / rect.height * this.#height);
        coordinatesDiv.textContent = `(${x}/${y})`;
    }

    destroy() {
        if (this.#frame !== undefined) cancelAnimationFrame(this.#frame);
        this.#resizeObserver.disconnect();
        this.#outerDiv.remove();
        const coordinatesDiv = this.#graphicsManager.coordinatesDiv;
        if (coordinatesDiv) coordinatesDiv.style.display = "none";
    }
}
