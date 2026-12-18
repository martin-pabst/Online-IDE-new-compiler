import { Interpreter } from "../../../../common/interpreter/Interpreter";
import { KeyDownListener, KeyPressedListener, KeyUpListener } from "../../../../common/interpreter/KeyboardManager";
import { Thread } from "../../../../common/interpreter/Thread";
import { ThreadState } from "../../../../common/interpreter/ThreadState";
import { StringClass } from "../../system/javalang/ObjectClassStringClass";
import { IWorld } from "../IWorld";
import { InternalMouseListener, MouseEventKind } from "../MouseManager2D";
import { KeyCodeEnum } from "./KeyCodeEnum";
import { MouseCodeEnum } from "./MouseCodeEnum";
import { GamepadButtonEnum } from "./ScratchGamepadClasses";
import { GamepadEvent, diffAndDispatchGamepads, gamepadButtonPressed, gamepadConnected, gamepadStick, gamepadTrigger, GAMEPAD_BUTTON_COUNT, GAMEPAD_PLAYERS, pollGamepads } from "./ScratchGamepadState";
import { ActionChange, GAMEPAD_AXES, updateActions } from "./ScratchActionsState";
import { ScratchSpriteClass } from "./ScratchSpriteClass";
import { uiFocusHook, UiMouseEvent } from "./ScratchUiHook";
import { activeScratchStage, isScratchStageActive } from "./ScratchStages";
import { WeakIterableSet } from '../WeakIterableSet';

/**
 * Any Stage/Sprite can receive Scratch events. These are the interpreter-aware
 * (overridable) hook methods dispatched by ScratchRuntimeManager.
 */
export interface IScratchEventReceiver {
    _mj$whenIReceive$void$String?: (t: Thread, cb: any, message: StringClass) => void;
    _mj$whenBackdropSwitches$void$String?: (t: Thread, cb: any, name: StringClass) => void;
    _mj$whenKeyPressed$void$KeyCode?: (t: Thread, cb: any, key: KeyCodeEnum) => void;
    _mj$whenKeyReleased$void$KeyCode?: (t: Thread, cb: any, key: KeyCodeEnum) => void;
    _mj$whenClicked$void$?: (t: Thread, cb: any) => void;
    _mj$whenClicked$void$MouseCode?: (t: Thread, cb: any, code: MouseCodeEnum) => void;
    _mj$whenMouseClicked$void$MouseCode?: (t: Thread, cb: any, code: MouseCodeEnum) => void;
    _mj$whenMouseReleased$void$MouseCode?: (t: Thread, cb: any, code: MouseCodeEnum) => void;
    _mj$whenCharacterTyped$void$String?: (t: Thread, cb: any, character: StringClass) => void;
    _mj$whenMouseMoved$void$double$double?: (t: Thread, cb: any, x: number, y: number) => void;
    _mj$whenMouseWheelMoved$void$double?: (t: Thread, cb: any, steps: number) => void;
    _mj$whenAddedToStage$void$?: (t: Thread, cb: any) => void;
    _mj$whenRemovedFromStage$void$?: (t: Thread, cb: any) => void;
    // GamepadListener hooks; only objects implementing the interface have them.
    _mj$whenGamepadButtonPressed$void$GamepadButton?: (t: Thread, cb: any, button: GamepadButtonEnum) => void;
    _mj$whenGamepadButtonReleased$void$GamepadButton?: (t: Thread, cb: any, button: GamepadButtonEnum) => void;
    _mj$whenGamepadConnected$void$int?: (t: Thread, cb: any, player: number) => void;
    // ActionListener hooks (the actions extension)
    _mj$whenActionPressed$void$String?: (t: Thread, cb: any, action: StringClass) => void;
    _mj$whenActionReleased$void$String?: (t: Thread, cb: any, action: StringClass) => void;
    _containsPoint?: (x: number, y: number) => boolean;
    /**
     * Where this receiver stands in the draw order (7.0's whenClicked only
     * reaches the frontmost sprite under the pointer). Larger is in front.
     */
    _frontmostOrder?: () => number;
    /**
     * The stage this receiver belongs to, if any. Input only reaches the stage on
     * screen, and a broadcast only the sprites of the stage it was sent from —
     * upstream reaches both through the stage, so a stage waiting off screen and
     * everything on it hears nothing.
     */
    _scratchStage?: () => object | undefined;
}

type ListenerKind = "iReceive" | "keyPressed" | "keyReleased" | "clicked" | "mouseClicked" | "mouseReleased" | "characterTyped"
    | "backdropSwitches" | "mouseMoved" | "mouseWheelMoved" | "gamepad";

/** What the runtime manager needs of a sprite for whenReleased and drag mode. */
type PressableSprite = IScratchEventReceiver & {
    isDestroyed?: boolean;
    _mj$whenReleased$void$MouseCode(t: Thread, cb: any, code: MouseCodeEnum): void;
    _mj$whenDropped$void$(t: Thread, cb: any): void;
    _isDraggable(): boolean;
    _goToFrontLayer(): void;
    _getX(): number;
    _getY(): number;
    _getMouseX(): number;
    _getMouseY(): number;
    _setPosition(x: number, y: number): void;
};

/**
 * Per-world dispatcher for Scratch events (broadcasts, keyboard, mouse clicks),
 * mirroring how GNGEventlistenerManager bridges browser events into interpreted
 * Java. Created by the Stage; sprites/stages register themselves via register().
 */
export class ScratchRuntimeManager implements InternalMouseListener {
    private lists: Record<ListenerKind, WeakIterableSet<IScratchEventReceiver>> = {
        iReceive: new WeakIterableSet(), keyPressed: new WeakIterableSet(), keyReleased: new WeakIterableSet(),
        clicked: new WeakIterableSet(), mouseClicked: new WeakIterableSet(), mouseReleased: new WeakIterableSet(),
        characterTyped: new WeakIterableSet(), backdropSwitches: new WeakIterableSet(),
        mouseMoved: new WeakIterableSet(), mouseWheelMoved: new WeakIterableSet(),
        gamepad: new WeakIterableSet(),
    };

    private keyPressedListener: KeyPressedListener = (key) => this.onKeyPressed(key);
    private keyUpListener: KeyUpListener = (key) => this.onKeyReleased(key);
    private keyDownListener: KeyDownListener = (key, _shift, ctrl, alt, event) => this.onKeyTyped(key, ctrl, alt, event);

    /** Per mouse button, the sprite whenClicked went to for the press held now (whenReleased). */
    private pressedSprites = new Map<number, PressableSprite>();
    /** The draggable sprite the left button holds, and where it was grabbed. */
    private dragged?: PressableSprite;
    private dragOffsetX = 0;
    private dragOffsetY = 0;

    lastMouseButton: number = 0;

    /**
     * Browser keys that went down since the last batch: a tap shorter than a
     * tick still presses its action for one batch, as on the desktop.
     */
    private keysTapped = new Set<string>();
    /** Mouse events since the last batch, in stage coordinates without the camera, for the widgets. */
    private uiMice: UiMouseEvent[] = [];

    constructor(private interpreter: Interpreter, readonly world: IWorld) {
        const km = interpreter.keyboardManager;
        if (km) {
            km.addKeyPressedListener(this.keyPressedListener);
            km.addKeyUpListener(this.keyUpListener);
            km.addKeyDownListener?.(this.keyDownListener);
        }
        world.mouseManager.internalMouseListeners.push(this);

        // MouseManager2D has no wheel event, so listen on the canvas ourselves.
        const canvas = (world.app as any)?.canvas;
        if (canvas) canvas.addEventListener("wheel", this.wheelListener, { passive: true });
    }

    /**
     * `steps` as upstream's whenMouseWheelMoved(double): positive when the
     * wheel is rolled down (toward the user), one per notch as GLFW counts it.
     */
    private wheelListener = (e: WheelEvent) => {
        const list = [...this.lists.mouseWheelMoved].filter(o => this.receivesInput(o));
        if (list.length === 0 || e.deltaY === 0) return;
        const steps = e.deltaY > 0 ? 1 : -1;
        const t = this.interpreter.scheduler.createThread("scratch whenMouseWheelMoved");
        for (const obj of list) obj._mj$whenMouseWheelMoved$void$double!(t, undefined, steps);
        t.state = ThreadState.running;
    };

    /**
     * The dispatcher for a program run. The interpreter outlives a single run, so
     * a manager that still holds the previous run's world — and its listener
     * lists, full of sprites that no longer exist — is thrown away here.
     */
    static forInterpreter(interpreter: Interpreter, world: IWorld): ScratchRuntimeManager {
        let mgr = interpreter.retrieveObject("ScratchRuntimeManager") as ScratchRuntimeManager;
        if (mgr && mgr.world !== world) {
            mgr.destroy();
            mgr = undefined as any;
        }
        if (!mgr) {
            mgr = new ScratchRuntimeManager(interpreter, world);
            interpreter.storeObject("ScratchRuntimeManager", mgr);
        }
        return mgr;
    }

    /**
     * Keyboard and mouse events go to the stage on screen and to what is on it.
     * A receiver with no stage — a sprite that was built but never added — still
     * hears them, so that half-finished programs behave as they always did.
     */
    private receivesInput(obj: IScratchEventReceiver): boolean {
        const owner = obj._scratchStage?.();
        return owner === undefined || isScratchStageActive(owner as any);
    }

    /** A broadcast stays on the stage it was sent from. */
    private belongsTo(obj: IScratchEventReceiver, sender: object | undefined): boolean {
        if (sender === undefined) return true;
        const owner = obj._scratchStage?.();
        return owner === undefined || owner === sender;
    }

    /** Register an object for exactly the hooks it overrides. */
    register(obj: IScratchEventReceiver, overrides: Partial<Record<ListenerKind, boolean>>) {
        for (const kind of Object.keys(overrides) as ListenerKind[]) {
            if (overrides[kind]) this.lists[kind].add(obj);
        }
    }

    unregister(obj: IScratchEventReceiver) {
        for (const kind of Object.keys(this.lists) as ListenerKind[]) {
            this.lists[kind].delete(obj);
        }
    }

    // ---- broadcasts ----
    broadcastInThread(t: Thread, callback: (() => void) | undefined, message: StringClass, sender: any) {
        const receivers: IScratchEventReceiver[] = sender ? [...sender.sprites, sender] : [...this.lists.iReceive];
        let index = 0;
        const next = () => {
            const receiver = receivers[index++];
            if (!receiver) { callback?.(); return; }
            if (receiver._mj$whenIReceive$void$String) receiver._mj$whenIReceive$void$String(t, next, message);
            else next();
        };
        next();
    }

    /**
     * `message` may arrive as a raw JS string (internal callers) or already boxed
     * as a StringClass (when it came through a Java `String` parameter). Boxing a
     * StringClass again would yield a StringClass whose value is an object, which
     * prints as "[object Object]" — so normalise first.
     */
    broadcast(message: string | StringClass, sender?: object) {
        const list = [...this.lists.iReceive].filter(o => this.belongsTo(o, sender));
        if (list.length === 0) return;
        const t = this.interpreter.scheduler.createThread("scratch whenIReceive");
        const msg = message instanceof StringClass ? message : new StringClass(String(message));
        for (const obj of list) obj._mj$whenIReceive$void$String!(t, undefined, msg);
        t.state = ThreadState.running;
    }

    /** Notify every receiver on `sender` that overrides whenBackdropSwitches(String). */
    backdropSwitch(name: string, sender?: object) {
        const list = [...this.lists.backdropSwitches].filter(o => this.belongsTo(o, sender));
        if (list.length === 0) return;
        const t = this.interpreter.scheduler.createThread("scratch whenBackdropSwitches");
        const msg = new StringClass(name);
        for (const obj of list) obj._mj$whenBackdropSwitches$void$String!(t, undefined, msg);
        t.state = ThreadState.running;
    }

    // ---- keyboard ----
    /**
     * Several KeyCodes can share one browser key — a browser KeyboardEvent.key of
     * "arrowleft" matches both LEFT and KP_LEFT, "5" matches DIGIT_5 and NUMPAD_5.
     * Dispatching all of them would call whenKeyPressed twice for one keystroke, so
     * only the first (non-numpad) match in declaration order is delivered.
     */
    private keyCodeFor(browserKey: string): KeyCodeEnum | undefined {
        const k = browserKey.toLowerCase();
        return KeyCodeEnum.values.find(kc => kc.browserKeys.indexOf(k) >= 0);
    }

    /**
     * While a question is on screen the keys belong to it, so sprites do not
     * react to someone typing their name — the same guard upstream's keyEvent
     * puts in front of whenKeyPressed/whenKeyReleased.
     */
    private stageIsAsking(): boolean {
        return activeScratchStage<{ _isAsking?: () => boolean }>()?._isAsking?.() === true;
    }

    onKeyPressed(browserKey: string) {
        // KeyCodeEnum's browser keys are lower case ("escape"), KeyboardEvent.key
        // is not ("Escape"): a tap released before the next batch must still match
        this.keysTapped.add(browserKey.toLowerCase());
        if (this.stageIsAsking()) return;
        // as upstream: the stage first, then its sprites from back to front
        const list = ScratchRuntimeManager.backToFront([...this.lists.keyPressed].filter(o => this.receivesInput(o)));
        if (list.length === 0) return;
        const code = this.keyCodeFor(browserKey);
        if (!code) return;
        const t = this.interpreter.scheduler.createThread("scratch whenKeyPressed");
        for (const obj of list) obj._mj$whenKeyPressed$void$KeyCode!(t, undefined, code);
        t.state = ThreadState.running;
    }

    onKeyReleased(browserKey: string) {
        if (this.stageIsAsking()) return;
        // as upstream: the stage first, then its sprites from back to front
        const list = ScratchRuntimeManager.backToFront([...this.lists.keyReleased].filter(o => this.receivesInput(o)));
        if (list.length === 0) return;
        const code = this.keyCodeFor(browserKey);
        if (!code) return;
        const t = this.interpreter.scheduler.createThread("scratch whenKeyReleased");
        for (const obj of list) obj._mj$whenKeyReleased$void$KeyCode!(t, undefined, code);
        t.state = ThreadState.running;
    }

    /**
     * whenCharacterTyped(String): every character a key types, as the keyboard
     * layout makes it. A browser names a key that types something by that
     * character, and every other key ("Shift", "Dead", "ArrowLeft") by a longer
     * name; a key held down repeats, as the desktop's character callback does.
     * Shortcuts (Ctrl or Cmd held) type nothing; Ctrl with Alt is AltGr, which does.
     */
    onKeyTyped(key: string, ctrl: boolean, alt: boolean, event?: KeyboardEvent) {
        if (!key || [...key].length !== 1) return;
        if (event?.metaKey || (ctrl && !alt)) return;
        if (this.stageIsAsking()) return;
        const list = ScratchRuntimeManager.backToFront([...this.lists.characterTyped].filter(o => this.receivesInput(o)));
        if (list.length === 0) return;
        const t = this.interpreter.scheduler.createThread("scratch whenCharacterTyped");
        const character = new StringClass(key);
        for (const obj of list) obj._mj$whenCharacterTyped$void$String!(t, undefined, character);
        t.state = ThreadState.running;
    }

    // ---- gamepad ----
    /**
     * Reads the controllers, then tells the listener objects what changed since
     * the last batch. Called once per batch of ticks, right before they run —
     * the counterpart of the desktop's window-thread poll and the beforeTick
     * dispatch on the batch's first tick (Game.runTicks). A paused batch runs
     * no ticks, so no gamepad events reach the listeners — as on the desktop,
     * where only the keys are handed out while paused (Game.runInputOnly).
     * And because the act thread of a batch has to finish before the next one
     * starts, the IDE's speed slider paces this along with the program.
     */
    pollAndDispatchGamepads() {
        pollGamepads();
        diffAndDispatchGamepads(event => this.dispatchGamepadEvent(event));
        // the actions extension: worked out from the same poll, as the desktop's
        // ActionsExtension reads the controllers alongside the gamepad extension
        const changes = updateActions(this.actionInputs());
        this.keysTapped.clear();
        for (const change of changes) this.dispatchActionChange(change);
        // the ui extension: the focus of the widgets on the stage on screen
        const stage = activeScratchStage<object>();
        const mice = this.uiMice;
        this.uiMice = [];
        if (stage && uiFocusHook) uiFocusHook(stage, mice, this.interpreter);
    }

    /** What the actions read this batch: keys, mouse buttons and every controller. */
    private actionInputs() {
        const km = this.interpreter.keyboardManager;
        const keys = new Map(KeyCodeEnum.values.map(k => [k.name, k.browserKeys]));
        const buttons = Array.from({ length: GAMEPAD_BUTTON_COUNT }, (_, o) => gamepadButtonPressed(o));
        const axes = GAMEPAD_AXES.map(() => 0);
        for (let player = 1; player <= GAMEPAD_PLAYERS; player++) {
            if (!gamepadConnected(player)) continue;
            const left = gamepadStick(0, player), right = gamepadStick(1, player);
            const pushed = [left.y, -left.y, -left.x, left.x, right.y, -right.y, -right.x, right.x,
                gamepadTrigger(0, player), gamepadTrigger(1, player)];
            pushed.forEach((v, o) => { axes[o] = Math.max(axes[o], v); });
        }
        return {
            keys: [...keys.keys()],
            keyDown: (name: string) => (keys.get(name) ?? []).some(k => this.keysTapped.has(k) || !!km?.isPressed(k)),
            mouseDown: (name: string) => ScratchSpriteClass.mouseDown
                && MouseCodeEnum.values.find(m => m.name === name)?.button === this.lastMouseButton,
            buttons,
            axes,
        };
    }

    /** An action started or ended: the ActionListeners of the stage on screen hear it. */
    private dispatchActionChange(change: ActionChange) {
        const receivers = [...this.lists.gamepad].filter(o => this.receivesInput(o) && (change.pressed
            ? o._mj$whenActionPressed$void$String : o._mj$whenActionReleased$void$String));
        if (receivers.length === 0) return;
        const t = this.interpreter.scheduler.createThread(change.pressed
            ? "scratch whenActionPressed" : "scratch whenActionReleased");
        const action = new StringClass(change.action);
        for (const obj of receivers) {
            if (change.pressed) obj._mj$whenActionPressed$void$String!(t, undefined, action);
            else obj._mj$whenActionReleased$void$String!(t, undefined, action);
        }
        t.state = ThreadState.running;
    }

    /**
     * Hands one gamepad event to the objects that implement the matching
     * GamepadListener hook. Every stage and sprite sits in the gamepad list
     * (see _registerListeners); the hook's presence decides who is told.
     */
    private dispatchGamepadEvent(event: GamepadEvent) {
        const list = [...this.lists.gamepad].filter(o => this.receivesInput(o));
        if (event.kind === "connected") {
            const receivers = list.filter(o => o._mj$whenGamepadConnected$void$int);
            if (receivers.length === 0) return;
            const t = this.interpreter.scheduler.createThread("scratch whenGamepadConnected");
            for (const obj of receivers) obj._mj$whenGamepadConnected$void$int!(t, undefined, event.player);
            t.state = ThreadState.running;
            return;
        }
        const pressed = event.kind === "buttonPressed";
        const receivers = list.filter(o => pressed
            ? o._mj$whenGamepadButtonPressed$void$GamepadButton
            : o._mj$whenGamepadButtonReleased$void$GamepadButton);
        if (receivers.length === 0) return;
        const button = GamepadButtonEnum.values[event.button];
        const t = this.interpreter.scheduler.createThread(pressed
            ? "scratch whenGamepadButtonPressed" : "scratch whenGamepadButtonReleased");
        for (const obj of receivers) {
            if (pressed) obj._mj$whenGamepadButtonPressed$void$GamepadButton!(t, undefined, button);
            else obj._mj$whenGamepadButtonReleased$void$GamepadButton!(t, undefined, button);
        }
        t.state = ThreadState.running;
    }

    /** A stage before its sprites, the sprites back to front (upstream: spritesInOrder). */
    private static frontness(o: any): number { return o._frontmostOrder ? o._frontmostOrder() : -Infinity; }
    private static backToFront<T>(list: T[]): T[] {
        return list.sort((a, b) => ScratchRuntimeManager.frontness(a) - ScratchRuntimeManager.frontness(b));
    }

    // ---- mouse ----
    onMouseEvent(kind: MouseEventKind, x: number, y: number, button?: number): void {
        // widgets sit on the UI layer: stage coordinates without the camera
        const uiKind = kind === "mousemove" ? "move" : kind === "mousedown" ? "press" : kind === "mouseup" ? "release" : undefined;
        if (uiKind) this.uiMice.push({ kind: uiKind, x: x - this.world.width / 2, y: this.world.height / 2 - y });
        // the pointer where this event happened, whichever listener heard it first
        ScratchSpriteClass.mouseScreenX = x;
        ScratchSpriteClass.mouseScreenY = y;
        if (kind === "mousemove") {
            this.followDrag();
            this.fireMouseMoved(x, y);
            return;
        }
        if (kind === "mouseup") {
            this.onMouseReleased(button ?? 0);
            return;
        }
        // 7.0, as in Scratch: the click counts the moment the button goes DOWN
        if (kind !== "mousedown") return;
        this.lastMouseButton = button ?? 0;
        const code = MouseCodeEnum.values.find(m => m.button === this.lastMouseButton) || MouseCodeEnum.values[0];
        // only the frontmost sprite under the pointer is clicked, as in Scratch;
        // a sprite in front that does not listen keeps the click from the ones
        // behind it (6.x called every sprite under it, on mouse-up)
        const order = ScratchRuntimeManager.frontness;
        const sprites: any[] = activeScratchStage<{ sprites: any[] }>()?.sprites ?? [];
        const frontmost = sprites
            .filter(s => s._touchesPoint?.(x, y))
            .sort((a, b) => order(a) - order(b)).at(-1) as PressableSprite | undefined;
        if (frontmost) this.pressedSprites.set(this.lastMouseButton, frontmost);
        else this.pressedSprites.delete(this.lastMouseButton);
        // drag mode: the left button picks a draggable sprite up and brings it to the front
        if (frontmost && this.lastMouseButton === 0 && frontmost._isDraggable?.()) {
            this.dragged = frontmost;
            this.dragOffsetX = frontmost._getX() - frontmost._getMouseX();
            this.dragOffsetY = frontmost._getY() - frontmost._getMouseY();
            frontmost._goToFrontLayer();
        }

        const clicked = [...this.lists.clicked].filter(o => this.receivesInput(o));
        const mouseClicked = [...this.lists.mouseClicked].filter(o => this.receivesInput(o));
        if (clicked.length === 0 && mouseClicked.length === 0) return;
        const t = this.interpreter.scheduler.createThread("scratch click");
        // as upstream's Stage.dispatch: the stage's whenMouseClicked, then its
        // sprites' from back to front ...
        for (const obj of ScratchRuntimeManager.backToFront(mouseClicked)) {
            obj._mj$whenMouseClicked$void$MouseCode!(t, undefined, code);
        }
        // ... then whenClicked of the frontmost sprite under the pointer
        // (with its button; the overload calls whenClicked() unless overridden)
        if (frontmost && clicked.includes(frontmost)) frontmost._mj$whenClicked$void$MouseCode!(t, undefined, code);
        t.state = ThreadState.running;
    }

    /** Whether a pressed or dragged sprite is still on the stage on screen. */
    private stillThere(sprite: PressableSprite): boolean {
        return !sprite.isDestroyed && this.receivesInput(sprite);
    }

    /** The dragged sprite to the pointer, where it was grabbed; let go of when it cannot be dragged any more. */
    private followDrag() {
        const sprite = this.dragged;
        if (!sprite) return;
        if (!this.stillThere(sprite) || !sprite._isDraggable() || !ScratchSpriteClass.buttonsDown.has(0)) {
            this.dragged = undefined;
            return;
        }
        sprite._setPosition(sprite._getMouseX() + this.dragOffsetX, sprite._getMouseY() + this.dragOffsetY);
    }

    /**
     * As upstream's Stage.dispatch for a release: the drop lands where the
     * button was let go; then whenMouseReleased for the stage and its sprites,
     * whenReleased for the sprite the press clicked (even if the pointer has
     * left it), and whenDropped for the sprite that was dragged.
     */
    private onMouseReleased(button: number) {
        let dropped = button === 0 ? this.dragged : undefined;
        if (dropped) {
            this.dragged = undefined;
            if (this.stillThere(dropped) && dropped._isDraggable()) {
                dropped._setPosition(dropped._getMouseX() + this.dragOffsetX, dropped._getMouseY() + this.dragOffsetY);
            } else {
                dropped = undefined;
            }
        }
        const released = this.pressedSprites.get(button);
        this.pressedSprites.delete(button);
        const code = MouseCodeEnum.values.find(m => m.button === button) || MouseCodeEnum.values[0];
        // one after the other on one thread, each when the one before has finished
        const steps: ((t: Thread, next: () => void) => void)[] = [];
        for (const obj of ScratchRuntimeManager.backToFront([...this.lists.mouseReleased].filter(o => this.receivesInput(o)))) {
            steps.push((t, next) => obj._mj$whenMouseReleased$void$MouseCode!(t, next, code));
        }
        if (released && this.stillThere(released)) steps.push((t, next) => released._mj$whenReleased$void$MouseCode(t, next, code));
        if (dropped) steps.push((t, next) => dropped._mj$whenDropped$void$(t, next));
        if (steps.length === 0) return;
        const t = this.interpreter.scheduler.createThread("scratch mouse released");
        let index = 0;
        const next = () => { const step = steps[index++]; if (step) step(t, next); };
        next();
        t.state = ThreadState.running;
    }

    /** whenMouseMoved receives Scratch coordinates (centre origin, y up). */
    private fireMouseMoved(screenX: number, screenY: number) {
        const list = [...this.lists.mouseMoved].filter(o => this.receivesInput(o));
        if (list.length === 0) return;
        const x = screenX - this.world.width / 2;
        const y = this.world.height / 2 - screenY;
        const t = this.interpreter.scheduler.createThread("scratch whenMouseMoved");
        for (const obj of list) obj._mj$whenMouseMoved$void$double$double!(t, undefined, x, y);
        t.state = ThreadState.running;
    }

    // NOTE: there is no fireAddedToStage here. Stage.add() calls the hook on the
    // caller's own thread so it finishes before add() returns, the way upstream
    // does it — running it on a separate thread meant the next line of the
    // program saw a sprite that had no costume yet.

    /**
     * Fire whenRemovedFromStage. Runs before the sprite is destroyed, so the
     * hook can still read the sprite's position and costume.
     */
    fireRemovedFromStage(obj: IScratchEventReceiver) {
        if (!obj._mj$whenRemovedFromStage$void$) return;
        const t = this.interpreter.scheduler.createThread("scratch whenRemovedFromStage");
        obj._mj$whenRemovedFromStage$void$(t, undefined);
        t.state = ThreadState.running;
    }

    destroy() {
        const km = this.interpreter.keyboardManager;
        if (km) {
            km.removeKeyPressedListener(this.keyPressedListener);
            km.removeKeyUpListener(this.keyUpListener);
            km.removeKeyDownListener?.(this.keyDownListener);
        }
        const canvas = (this.world.app as any)?.canvas;
        if (canvas) canvas.removeEventListener("wheel", this.wheelListener);
    }
}
