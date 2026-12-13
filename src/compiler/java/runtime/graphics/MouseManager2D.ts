import { IWorld } from "./IWorld";
import * as PIXI from 'pixi.js';
import { MouseEventMethod, ShapeClass } from "./ShapeClass";
import { MouseListenerInterface } from "./MouseListenerInterface";
import { Thread } from "../../../common/interpreter/Thread";
import { ThreadState } from "../../../common/interpreter/ThreadState";
import { Interpreter } from "../../../common/interpreter/Interpreter";

export interface InternalMouseListener {
    /** `button` is MouseEvent.button for mousedown and mouseup (0 left, 1 middle, 2 right). */
    onMouseEvent(kind: MouseEventKind, x: number, y: number, button?: number): void;
}

export type MouseEventKind = "mouseup" | "mousedown" | "mousemove" | "mouseenter" | "mouseleave";

export interface MouseListenerWorld {
    normalizedCoordinatesToXY(xNormalized: number, yNormalized: number): { x: number, y: number };
    getInterpreter(): Interpreter;
}

export class MouseManager {

    internalMouseListeners: InternalMouseListener[] = [];

    javaMouseListeners: (MouseListenerInterface)[] = [];

    shapesWithImplementedMouseMethods: ShapeClass[] = [];

    listeners: Map<string, any> = new Map();

    isPointerLockEnabled: boolean = false;

    private pointerLockChangeListener: () => void = () => { };
    private pointerLockErrorListener: () => void = () => { };


    constructor(private world: MouseListenerWorld, private graphicsDiv: HTMLDivElement, private coordinateDiv: HTMLDivElement) {
    }

    unregisterListeners() {
        for (let mouseEventKind of ["mouseup", "mousedown", "mousemove", "mouseenter", "mouseleave"]) {
            this.graphicsDiv.removeEventListener(mouseEventKind, this.listeners.get(mouseEventKind));
        }

        this.internalMouseListeners = [];
        this.javaMouseListeners = [];
        this.shapesWithImplementedMouseMethods = [];
        this.listeners = new Map();

        if (this.coordinateDiv) this.coordinateDiv.style.display = 'none';

        this.disablePointerLock();

    }

    registerListeners() {

        let that = this;

        for (let mouseEventKind of ["mouseup", "mousedown", "mousemove", "mouseenter", "mouseleave"]) {

            let eventType = mouseEventKind;
            if (window.PointerEvent) {
                eventType = eventType.replace('mouse', 'pointer');
            }

            let listener: any;
            //@ts-ignore
            this.graphicsDiv.addEventListener(mouseEventKind, listener = (e: MouseEvent) => {
                let p: { x: number, y: number };

                if (this.isPointerLockEnabled) {
                    p = { x: e.movementX, y: e.movementY };
                } else {
                    let canvasRect = this.graphicsDiv.getBoundingClientRect();
                    p = that.world.normalizedCoordinatesToXY(e.offsetX / canvasRect.width, e.offsetY / canvasRect.height);
                }

                that.callShapesWithImplementedMouseMethods(mouseEventKind as MouseEventKind, p.x, p.y, e.button);

                for (let internalListener of that.internalMouseListeners) {
                    internalListener.onMouseEvent(<MouseEventKind>mouseEventKind, p.x, p.y, e.button);
                }

                if (that.javaMouseListeners.length > 0) {
                    let t: Thread = this.world.getInterpreter().scheduler.createThread("mouse event thread");

                    for (let listener of that.javaMouseListeners) {
                        switch (mouseEventKind) {
                            case "mousedown": listener._mj$onMouseDown$void$double$double$int(t, undefined, p.x, p.y, e.button); break;
                            case "mouseup": listener._mj$onMouseUp$void$double$double$int(t, undefined, p.x, p.y, e.button); break;
                            case "mouseenter": listener._mj$onMouseEnter$void$double$double(t, undefined, p.x, p.y); break;
                            case "mouseleave": listener._mj$onMouseLeave$void$double$double(t, undefined, p.x, p.y); break;
                            case "mousemove": listener._mj$onMouseMove$void$double$double(t, undefined, p.x, p.y); break;

                        }
                    }

                    t.startIfNotEmptyOrDestroy();
                }


                if (this.coordinateDiv && mouseEventKind == "mousemove") this.coordinateDiv.textContent = '(' + Math.round(p.x) + "/" + Math.round(p.y) + ")";
                if (this.coordinateDiv && mouseEventKind == "mouseleave") this.coordinateDiv.textContent = '';

                // if (listenerType == "mousedown") {
                //     let gngEreignisbehandlung = this.interpreter.gngEreignisbehandlungHelper;
                //     if (gngEreignisbehandlung != null) {
                //         gngEreignisbehandlung.handleMouseClickedEvent(x, y);
                //     }
                // }

            });

            this.listeners.set(mouseEventKind, listener);

            this.graphicsDiv.addEventListener("contextmenu", (e) => {
                e.preventDefault();
            })

        }

        if (this.coordinateDiv) this.coordinateDiv.style.display = 'block';

    }

    addJavaMouseListener(mouseListener: MouseListenerInterface) {
        this.javaMouseListeners.push(mouseListener);
    }

    removeJavaMouseListener(mouseListener: MouseListenerInterface) {
        this.javaMouseListeners.splice(this.javaMouseListeners.indexOf(mouseListener));
    }

    removeAllListeners() {
        this.javaMouseListeners = [];
        this.shapesWithImplementedMouseMethods = [];
        this.internalMouseListeners = [];
        this.listeners = new Map();
        this.disablePointerLock();
    }

    addShapeWithImplementedMouseMethods(shape: ShapeClass) {
        this.shapesWithImplementedMouseMethods.push(shape);
    }

    removeShapeWithImplementedMouseMethods(shape: ShapeClass) {
        this.shapesWithImplementedMouseMethods.splice(this.shapesWithImplementedMouseMethods.indexOf(shape), 1);
    }


    callShapesWithImplementedMouseMethods(mouseEventKind: MouseEventKind, x: number, y: number, button: number) {

        if (this.shapesWithImplementedMouseMethods.length == 0) return;

        let t: Thread = this.world.getInterpreter().scheduler.createThread("mouse event thread");

        switch (mouseEventKind) {
            case "mousedown":
            case "mouseup":
                for (let shape of this.shapesWithImplementedMouseMethods) {
                    if (!shape.reactToMouseEventsWhenInvisible && !shape.container.visible) continue;
                    let mouseEventMethod: MouseEventMethod = shape.mouseEventsImplemented![mouseEventKind];
                    if (mouseEventMethod && (shape.trackMouseMove || shape._containsPoint(x, y))) {
                        mouseEventMethod.call(shape, t, undefined, x, y, button);
                    }
                }
                break;
            case "mouseenter":
                for (let shape of this.shapesWithImplementedMouseMethods) {
                    if (!shape.reactToMouseEventsWhenInvisible && !shape.container.visible) continue;
                    let mouseEventMethod: MouseEventMethod = shape.mouseEventsImplemented![mouseEventKind];
                    if (mouseEventMethod && shape._containsPoint(x, y) && !shape.mouseLastSeenInsideObject) {
                        shape.mouseLastSeenInsideObject = true;
                        //@ts-ignore
                        mouseEventMethod.call(shape, t, undefined, x, y);
                    }
                }
                break;
            case "mouseleave":
                for (let shape of this.shapesWithImplementedMouseMethods) {
                    if (!shape.reactToMouseEventsWhenInvisible && !shape.container.visible) continue;
                    let mouseEventMethod: MouseEventMethod = shape.mouseEventsImplemented![mouseEventKind];
                    if (mouseEventMethod && shape.mouseLastSeenInsideObject) {
                        shape.mouseLastSeenInsideObject = false;
                        //@ts-ignore
                        mouseEventMethod.call(shape, t, undefined, x, y);
                    }
                }
                break;
            case "mousemove":
                for (let shape of this.shapesWithImplementedMouseMethods) {
                    if (!shape.reactToMouseEventsWhenInvisible && !shape.container.visible) continue;
                    let mouseMoveEventMethod: MouseEventMethod | undefined = shape.mouseEventsImplemented!["mousemove"];
                    let mouseEnterEventMethod: MouseEventMethod | undefined = shape.mouseEventsImplemented!["mouseenter"];
                    let mouseLeaveEventMethod: MouseEventMethod | undefined = shape.mouseEventsImplemented!["mouseleave"];

                    if (mouseMoveEventMethod != null ||
                        (mouseEnterEventMethod != null && !shape.mouseLastSeenInsideObject) ||
                        (mouseLeaveEventMethod != null && shape.mouseLastSeenInsideObject)
                    ) {
                        let containsPoint = shape._containsPoint(x, y);
                        if ((shape.trackMouseMove || containsPoint) && mouseMoveEventMethod != null) {
                            //@ts-ignore
                            mouseMoveEventMethod.call(shape, t, undefined, x, y);
                        }
                        if (containsPoint && mouseEnterEventMethod != null && !shape.mouseLastSeenInsideObject) {
                            shape.mouseLastSeenInsideObject = true;
                            //@ts-ignore
                            mouseEnterEventMethod.call(shape, t, undefined, x, y);
                        }
                        if (!containsPoint && mouseLeaveEventMethod != null && shape.mouseLastSeenInsideObject) {
                            shape.mouseLastSeenInsideObject = false;
                            //@ts-ignore
                            mouseLeaveEventMethod.call(shape, t, undefined, x, y);
                        }
                    }
                }
                break;

        }



        t.startIfNotEmptyOrDestroy();
    }

    hasMouseListeners(): boolean {
        return this.shapesWithImplementedMouseMethods.length > 0;
    }

    enablePointerLock(): void {
        this.pointerLockChangeListener = () => {
            this.isPointerLockEnabled = document.pointerLockElement === this.graphicsDiv;
        };
        this.pointerLockErrorListener = () => {
            this.isPointerLockEnabled = false;
        };

        document.addEventListener("pointerlockchange", this.pointerLockChangeListener);
        document.addEventListener("pointerlockerror", this.pointerLockErrorListener);
        this.graphicsDiv.requestPointerLock();
    }

    disablePointerLock(): void {
        if (this.isPointerLockEnabled) {
            document.exitPointerLock();
        }
        this.isPointerLockEnabled = false;
        document.removeEventListener("pointerlockchange", this.pointerLockChangeListener);
        document.removeEventListener("pointerlockerror", this.pointerLockErrorListener);
    }

}