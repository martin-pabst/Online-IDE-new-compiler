import { SoundTools } from "../../../../tools/SoundTools";
import type { Interpreter } from "../../../common/interpreter/Interpreter";
import { SchedulerState } from "../../../common/interpreter/SchedulerState";
import type { PythonHost } from "../PythonHost";
import {
    FromEngine, GAMEPAD_AXES, GAMEPAD_BUTTONS, GAMEPAD_CONNECTED, GAMEPAD_FIELDS, MAX_GAMEPAD_AXES, MAX_GAMEPAD_BUTTONS,
    MAX_GAMEPADS, SYS_GAMEPADS, SYS_VOLUME, SystemState
} from "../PythonProtocol";
import type { RunFile } from "../PythonRuntime";

/**
 * Main thread side of the library system (python module ../scripts/system.py, engine side: SystemEngineSupport).
 *
 * It carries out the requests of the program (clear the output, change the speed, play sounds, write files of the
 * workspace) and sends the state of the gamepads and the microphone volume (polled once per animation frame after the
 * program has asked for it for the first time). The engine can't do this itself: a web worker has no access to
 * gamepads, microphone, audio output and the IDE.
 *
 * One instance per run (created by PythonRuntime).
 */
export class SystemLibrarySupport {

    #active: boolean = true;
    #cancelFrame?: () => void;
    #lastSentState?: string;

    constructor(private interpreter: Interpreter, private host: PythonHost, private runId: number,
        private files: RunFile[]) {
    }

    /**
     * Called before the run request is sent: the program gets the state of the gamepads and the microphone at its
     * start. Mode "sab": they are written into the shared buffer, otherwise they are returned for the run request.
     */
    start(): SystemState | undefined {
        const state = SystemLibrarySupport.#readState();
        const shared = this.host.shared;
        if (this.host.mode == "sab" && shared) {
            this.#writeState(state);
            return undefined;
        }
        this.#lastSentState = JSON.stringify(state);
        return state;
    }

    /**
     * The program has ended.
     */
    stop() {
        this.#active = false;
        this.#cancelFrame?.();
        this.#cancelFrame = undefined;
    }

    /**
     * @returns true if the message belongs to the library system
     */
    handleMessage(message: FromEngine): boolean {
        switch (message.type) {
            case "clearScreen":
                this.interpreter.printManager.clear();
                return true;
            case "setSpeed":
                // as in java (SystemToolsClass.setSpeed)
                if (this.interpreter.state == SchedulerState.running) {
                    this.interpreter.setStepsPerSecond(message.stepsPerSecond, message.stepsPerSecond < 0);
                }
                return true;
            case "playSound":
                if (this.#canUseAudio()) this.interpreter.soundPlayer.play(message.sound);
                return true;
            case "stopAllSounds":
                this.interpreter.soundPlayer.stopAll();
                return true;
            case "writeFile": {
                const file = this.files[message.file]?.file;
                if (file && !file.isProtectedFromUser()) file.setText(message.append ? file.getText() + message.text : message.text);
                return true;
            }
            case "systemInput":
                this.#startInput(message.input);
                return true;
        }
        return false;
    }

    #canUseAudio(): boolean {
        // tests (jsdom) have no audio
        return typeof window !== "undefined" && !this.interpreter.printManager.isTestPrintManager();
    }

    #startInput(input: "gamepads" | "volume") {
        if (!this.#active) return;
        switch (input) {
            case "volume":
                // the browser asks the user for permission to use the microphone; until then the volume is -1
                if (this.#canUseAudio()) SoundTools.startDetectingVolume();
                this.#startPolling();
                break;
            case "gamepads":
                this.#startPolling();
                break;
        }
    }

    // ---------------- state of gamepads and microphone ------------------------------------------

    /**
     * The browser only shows gamepads to a page after a button has been pressed while the page was visible.
     */
    static #readState(): SystemState {
        const gamepads: SystemState["gamepads"] = [];
        for (let i = 0; i < MAX_GAMEPADS; i++) gamepads.push(null);
        let pads: (Gamepad | null)[] = [];
        try {
            if (typeof navigator !== "undefined" && navigator.getGamepads) pads = Array.from(navigator.getGamepads());
        } catch (e) {
            // e.g. not allowed in this frame (permissions policy)
        }
        for (const pad of pads) {
            if (!pad || !pad.connected || pad.index >= MAX_GAMEPADS) continue;
            gamepads[pad.index] = {
                buttons: Array.from(pad.buttons).slice(0, MAX_GAMEPAD_BUTTONS).map(button => button.pressed),
                axes: Array.from(pad.axes).slice(0, MAX_GAMEPAD_AXES)
            };
        }
        // SoundTools.getVolume returns -1 until the user has allowed to use the microphone
        const volume = SoundTools.volumeDetectionRunning ? SoundTools.getVolume() : -1;
        return { volume: volume, gamepads: gamepads };
    }

    /**
     * Sends the state once per animation frame (as long as the program runs)
     */
    #startPolling() {
        if (this.#cancelFrame || !this.#active) return;
        const poll = () => {
            this.#cancelFrame = undefined;
            if (!this.#active) return;
            this.#sendState(SystemLibrarySupport.#readState());
            this.#cancelFrame = SystemLibrarySupport.#nextFrame(poll);
        };
        this.#cancelFrame = SystemLibrarySupport.#nextFrame(poll);
    }

    static #nextFrame(callback: () => void): () => void {
        if (typeof requestAnimationFrame === "function") {
            const id = requestAnimationFrame(callback);
            return () => cancelAnimationFrame(id);
        }
        const timer = setTimeout(callback, 16);
        return () => clearTimeout(timer);
    }

    #sendState(state: SystemState) {
        switch (this.host.mode) {
            case "sab":
                if (this.host.shared) this.#writeState(state);
                break;
            case "jspi": {
                const json = JSON.stringify(state);
                if (json == this.#lastSentState) return;
                this.#lastSentState = json;
                this.host.send({ type: "systemState", runId: this.runId, state: state });
                break;
            }
            // mode "basic": the engine can't receive messages while the program runs
        }
    }

    #writeState(state: SystemState) {
        const data = this.host.shared!.system;
        Atomics.store(data, SYS_VOLUME, Math.round(state.volume * 1000000));
        for (let i = 0; i < MAX_GAMEPADS; i++) {
            const base = SYS_GAMEPADS + i * GAMEPAD_FIELDS;
            const pad = state.gamepads[i];
            let buttons = 0;
            pad?.buttons.forEach((pressed, button) => {
                if (pressed) buttons |= 1 << button;
            });
            Atomics.store(data, base + GAMEPAD_CONNECTED, pad ? 1 : 0);
            Atomics.store(data, base + GAMEPAD_BUTTONS, buttons);
            for (let axis = 0; axis < MAX_GAMEPAD_AXES; axis++) {
                Atomics.store(data, base + GAMEPAD_AXES + axis, Math.round((pad?.axes[axis] ?? 0) * 1000000));
            }
        }
    }
}
