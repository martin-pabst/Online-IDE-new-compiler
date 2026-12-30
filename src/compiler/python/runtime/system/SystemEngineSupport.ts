import type { PyodideAPI } from "pyodide";
import {
    FromEngine, GAMEPAD_AXES, GAMEPAD_BUTTONS, GAMEPAD_CONNECTED, GAMEPAD_FIELDS, MAX_GAMEPAD_AXES, MAX_GAMEPAD_BUTTONS,
    MAX_GAMEPADS, SYS_GAMEPADS, SYS_SIZE, SYS_VOLUME, SystemState
} from "../PythonProtocol";

type SystemInput = "gamepads" | "volume";

/**
 * Engine side of the library system (python module ../scripts/system.py, main thread side: SystemLibrarySupport).
 *
 * It registers the javascript module ide_system_ctl. Requests of the program (clear the output, change the speed,
 * play a sound, write a file of the workspace) are posted to the main thread. The state of the gamepads and the
 * microphone volume come from the main thread: in mode "sab" through the shared buffer "system" (read whenever the
 * program asks), otherwise as messages, which the engine receives while python waits or yields. The main thread only
 * sends them after the program has asked for them for the first time (message "systemInput"); the state at the start
 * of the program comes with the run request.
 *
 * It also keeps the print log (SystemTools.start_logging_print_output): all output of the program passes the engine.
 */
export class SystemEngineSupport {

    #runId: number = -1;

    // mode "sab":
    #state?: Int32Array;

    // modes "jspi" and "basic":
    #receivedState: SystemState = { volume: -1, gamepads: [] };

    #requested: Set<SystemInput> = new Set();

    /** json array: built-in sounds and own ones of the workspace */
    #soundNames: string = "[]";

    #logging: boolean = false;
    #log: string = "";

    /**
     * @param builtInSounds names of the built-in sounds (Sound.play_sound)
     */
    constructor(pyodide: PyodideAPI, private post: (message: FromEngine) => void, buffer?: SharedArrayBuffer,
        private builtInSounds: string[] = []) {
        if (buffer) this.#state = new Int32Array(buffer, 0, SYS_SIZE);
        pyodide.registerJsModule("ide_system_ctl", this.#moduleFunctions());
    }

    #moduleFunctions() {
        return {
            // SystemTools
            clearScreen: () => {
                this.post({ type: "clearScreen", runId: this.#runId });
            },
            setSpeed: (stepsPerSecond: number) => {
                this.post({ type: "setSpeed", runId: this.#runId, stepsPerSecond: stepsPerSecond });
            },
            processorCores: () => globalThis.navigator?.hardwareConcurrency ?? 1,
            startLogging: () => {
                this.#log = "";
                this.#logging = true;
            },
            stopLogging: () => {
                this.#logging = false;
            },
            printLog: () => this.#log,
            // Files
            writeFile: (file: number, text: string, append: boolean) => {
                this.post({ type: "writeFile", runId: this.#runId, file: file, text: text, append: append });
            },
            // Gamepad
            gamepadConnected: (gamepad: number) => this.#gamepadField(gamepad, GAMEPAD_CONNECTED) == 1,
            gamepadButton: (gamepad: number, button: number) => this.#gamepadButton(gamepad, button),
            gamepadAxis: (gamepad: number, axis: number) => this.#gamepadAxis(gamepad, axis),
            // Sound
            soundNames: () => this.#soundNames,
            playSound: (sound: string) => {
                this.post({ type: "playSound", runId: this.#runId, sound: sound });
            },
            stopAllSounds: () => {
                this.post({ type: "stopAllSounds", runId: this.#runId });
            },
            volume: () => {
                this.#request("volume");
                return this.#state ? Atomics.load(this.#state, SYS_VOLUME) / 1000000 : this.#receivedState.volume;
            }
        };
    }

    /**
     * @param state gamepads and microphone at the start of the program (modes "jspi" and "basic"; in mode "sab"
     * the main thread has written them into the shared buffer)
     * @param ownSounds names of the workspace's own sounds
     */
    startRun(runId: number, state: SystemState | undefined, ownSounds: string[] = []) {
        this.#runId = runId;
        this.#soundNames = JSON.stringify(Array.from(new Set([...this.builtInSounds, ...ownSounds])));
        this.#requested.clear();
        this.#receivedState = state ?? { volume: -1, gamepads: [] };
        this.#logging = false;
        this.#log = "";
    }

    /**
     * Output of the program (stdout and stderr)
     */
    log(text: string) {
        if (this.#logging) this.#log += text;
    }

    /**
     * modes "jspi" and "basic": state of gamepads and microphone sent as message
     */
    receiveState(runId: number, state: SystemState) {
        if (runId == this.#runId) this.#receivedState = state;
    }

    /**
     * The program uses this input for the first time: the main thread starts sending it.
     */
    #request(input: SystemInput) {
        if (this.#requested.has(input)) return;
        this.#requested.add(input);
        this.post({ type: "systemInput", runId: this.#runId, input: input });
    }

    // ---------------- gamepads ----------------------------------------------------------------

    static #isIndex(value: number, limit: number): boolean {
        return Number.isInteger(value) && value >= 0 && value < limit;
    }

    /**
     * mode "sab": field of a gamepad in the shared buffer (0 for unknown gamepads)
     */
    #gamepadField(gamepad: number, field: number): number {
        this.#request("gamepads");
        if (!SystemEngineSupport.#isIndex(gamepad, MAX_GAMEPADS)) return 0;
        if (this.#state) return Atomics.load(this.#state, SYS_GAMEPADS + gamepad * GAMEPAD_FIELDS + field);
        // modes "jspi" and "basic": only "connected" is asked for this way
        return this.#receivedState.gamepads[gamepad] ? 1 : 0;
    }

    #gamepadButton(gamepad: number, button: number): boolean {
        if (!SystemEngineSupport.#isIndex(button, MAX_GAMEPAD_BUTTONS)) return false;
        if (this.#state) return ((this.#gamepadField(gamepad, GAMEPAD_BUTTONS) >>> button) & 1) == 1;
        this.#request("gamepads");
        return this.#receivedState.gamepads[gamepad]?.buttons[button] ?? false;
    }

    #gamepadAxis(gamepad: number, axis: number): number {
        if (!SystemEngineSupport.#isIndex(axis, MAX_GAMEPAD_AXES)) return 0;
        if (this.#state) return this.#gamepadField(gamepad, GAMEPAD_AXES + axis) / 1000000;
        this.#request("gamepads");
        return this.#receivedState.gamepads[gamepad]?.axes[axis] ?? 0;
    }
}
