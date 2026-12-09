import { IMain } from "../IMain";
import { SchedulerState } from "./SchedulerState";


export type KeyPressedListener = (key: string) => void;
/** event: the browser's event (e.g. for KeyboardEvent.code and KeyboardEvent.repeat) */
export type KeyUpListener = (key: string, event?: KeyboardEvent) => void;
export type KeyDownListener = (key: string, isShift: boolean, isCtrl: boolean, isAlt: boolean, event?: KeyboardEvent) => void;

export interface InternalKeyboardListener {
    onKeyDown(key: string, isShift: boolean, isCtrl: boolean, isAlt: boolean): void;
    looseKeyboardFocus(): void;
}

/**
 * Replaces old KeyboardTool
 */
export class KeyboardManager {

    private pressedKeysLowerCase: Map<string, boolean> = new Map();
    private pressedKeys: Map<string, boolean> = new Map();

    private keyPressedCallbacks: KeyPressedListener[] = [];
    private keyUpCallbacks: KeyUpListener[] = [];
    private keyDownCallbacks: KeyDownListener[] = [];

    public internalKeyboardListeners: InternalKeyboardListener[] = [];

    constructor(private element: JQuery<any>, private main: IMain) {
        this.registerListeners(element);
    }

    destroy() {
        this.element.off("keydown");
        this.element.off("keyup");
        this.element.off("keypressed");
    }



    private registerListeners(element: JQuery<any>) {
        this.element = element;
        let that = this;
        element.on("keydown", (e) => {
            let key = e.key;
            if (key == null) return true;
            // if(e.shiftKey) key = "shift+" + key;
            // if(e.ctrlKey) key = "ctrl+" + key;
            // if(e.altKey) key = "alt+" + key;
            that.pressedKeysLowerCase.set(key.toLowerCase(), true);
            that.pressedKeys.set(key, true);

            for (let kpc of that.keyDownCallbacks.slice()) {
                kpc(key, e.shiftKey, e.ctrlKey, e.altKey, <KeyboardEvent>e.originalEvent);
            }

            // prevent <html>-Element from scrolling in embedded mode - but not while
            // somebody types into a text field, e.g. the program's input line, where
            // the space belongs to what is typed and the arrows move the cursor
            let target = e.target as HTMLElement | null;
            // Monaco types into a <div class="native-edit-context"> (EditContext API, Chrome)
            // instead of a <textarea>, and several IDEs on one page all listen on <html>,
            // so any Monaco editor - this one's, another IDE's, the console - counts as a field.
            let typingIntoField = target != null && (target.tagName == "INPUT" || target.tagName == "TEXTAREA"
                || target.isContentEditable || target.closest?.(".monaco-editor") != null);
            if (this.main.isEmbedded() && this.main.getInterpreter().scheduler.state == SchedulerState.running
                && !this.main.getMainEditor().hasTextFocus() && !typingIntoField) {
                if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].indexOf(e.key) >= 0) {
                    e.preventDefault();
                    return false;
                }
            }

            return true;
        });

        element.on("keyup", (e) => {
            let key = e.key;
            if (key == null) return true;
            if (typeof key == "undefined") return;

            // if(e.shiftKey) key = "shift+" + key;
            // if(e.ctrlKey) key = "ctrl+" + key;
            // if(e.altKey) key = "alt+" + key;
            that.pressedKeysLowerCase.set(key.toLowerCase(), false);
            that.pressedKeys.set(key, false);

            for (let kpc of that.keyUpCallbacks.slice()) {
                kpc(key, <KeyboardEvent>e.originalEvent);
            }

            // in ActionManager.init there is a
            // if(that.main.isEmbedded && key == " "){
            //     for(let kpc of that.keyPressedCallbacks){
            //         kpc(key);
            //     }
            // }

            return true;
        });
        element.on("keyup", (e) => {
            let k = e.key;
            if (e.shiftKey && k.length > 1) {
                k = "[shift]+" + k;
            }
            if (e.ctrlKey && k.length > 1) {
                k = "[ctrl]+" + k;
            }
            if (e.altKey && k.length > 1) {
                k = "[alt]+" + k;
            }
            for (let kpc of that.keyPressedCallbacks) {
                kpc(k);
            }
            return true;
        });

        element.on("keydown", (e) => {
            let k = e.key;
            for (let kpc of that.internalKeyboardListeners) {
                kpc.onKeyDown(k, e.shiftKey, e.ctrlKey, e.altKey);
            }
            return true;
        });

    }

    isPressed(key: string) {
        if (key == null) return null;
        return this.pressedKeysLowerCase.get(key.toLowerCase()) == true;
    }

    isAnyKeyPressed(): boolean {
        return this.pressedKeysLowerCase.size > 0;
    }

    clearPressedKeys(){
        this.pressedKeysLowerCase.clear();
        this.pressedKeys.clear();
    }

    getAnyPressedKey(): string {
        if(this.pressedKeysLowerCase.size == 0) return "";
        return this.pressedKeys.keys().next().value;
    }

    unsubscribeAllListeners() {
        this.keyPressedCallbacks = [];
        this.keyDownCallbacks = [];
        this.keyUpCallbacks = [];
        this.internalKeyboardListeners = [];
    }

    addKeyPressedListener(listener: KeyPressedListener) {
        this.keyPressedCallbacks.push(listener);
    }

    addKeyUpListener(listener: KeyUpListener) {
        this.keyUpCallbacks.push(listener);
    }

    addKeyDownListener(listener: KeyDownListener) {
        this.keyDownCallbacks.push(listener);
    }

    addInternalKeyboardListener(listener: InternalKeyboardListener) {
        this.internalKeyboardListeners.push(listener);
    }

    removeInternalKeyboardListener(listener: InternalKeyboardListener) {
        let index = this.internalKeyboardListeners.indexOf(listener);
        if (index >= 0) this.internalKeyboardListeners.splice(index, 1);
    }

    removeKeyPressedListener(listener: KeyPressedListener) {
        KeyboardManager.#remove(this.keyPressedCallbacks, listener);
    }

    removeKeyUpListener(listener: KeyUpListener) {
        KeyboardManager.#remove(this.keyUpCallbacks, listener);
    }

    removeKeyDownListener(listener: KeyDownListener) {
        KeyboardManager.#remove(this.keyDownCallbacks, listener);
    }

    // listeners may have been removed already by unsubscribeAllListeners
    static #remove<T>(list: T[], listener: T) {
        let index = list.indexOf(listener);
        if (index >= 0) list.splice(index, 1);
    }

}