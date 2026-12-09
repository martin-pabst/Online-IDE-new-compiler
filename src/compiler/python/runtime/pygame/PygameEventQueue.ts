/**
 * Keyboard and mouse input for pygame programs.
 *
 * The main thread (PygameScreen) sends input events to the python engine, ide_pygame.py turns them into pygame
 * events. Each event consists of PYGAME_EVENT_FIELDS numbers:
 *
 *  KeyDown     [1, key code, scancode, unicode code point (0: no text), 1: repeated by holding the key down]
 *  KeyUp       [2, key code, scancode, 0, 0]
 *  MouseDown   [3, x, y, button, 0]
 *  MouseUp     [4, x, y, button, 0]
 *  MouseMove   [5, x, y, 0, 0]
 *  MouseWheel  [6, x, y, wheel x, wheel y]     (wheel y > 0: away from the user)
 *  FocusLost   [7, 0, 0, 0, 0]                 (all keys and buttons are released)
 *  MouseEnter  [8, x, y, 0, 0]
 *  MouseLeave  [9, x, y, 0, 0]
 *
 * Events for graphics2d (they don't become pygame events):
 *  MouseMoveRelative   [10, dx, dy, 0, 0]          (pointer lock: movement of the mouse)
 *  GamepadButton       [11, gamepad index, button index, 1: pressed, 0]
 *  GamepadAxis         [12, gamepad index, axis index, value * 1000000, 0]
 *  GamepadConnected    [13, gamepad index, 1: connected, 0, 0]
 *  Paste               [14, code point, 0, 0, 0]   (text from the clipboard, one event per character, code
 *                                                   point 0 ends the text)
 *
 * Key codes and scancodes are SDL's (see PygameKeys.ts), x and y are pixel coordinates of the pygame display.
 * Keep in sync with ide_pygame.py.
 */
export const PygameInput = {
    KeyDown: 1, KeyUp: 2, MouseDown: 3, MouseUp: 4, MouseMove: 5, MouseWheel: 6, FocusLost: 7, MouseEnter: 8, MouseLeave: 9,
    MouseMoveRelative: 10, GamepadButton: 11, GamepadAxis: 12, GamepadConnected: 13, Paste: 14
} as const;

export const PYGAME_EVENT_FIELDS = 5;

const SLOTS = 1024;

export function createPygameEventBuffer(): SharedArrayBuffer {
    return new SharedArrayBuffer(4 * (2 + SLOTS * PYGAME_EVENT_FIELDS));
}

/**
 * Ring buffer for input events in shared memory (blocking mode "sab"): the main thread writes, the engine reads,
 * even while python runs without pause. Layout (Int32): [write index, read index, then PYGAME_EVENT_FIELDS
 * numbers per event]. In the other blocking modes the events are sent as messages (ToEngine "pygameEvents").
 */
export class PygameEventQueue {

    readonly #data: Int32Array;
    readonly #slots: number;

    constructor(data: Int32Array) {
        this.#data = data;
        this.#slots = (data.length - 2) / PYGAME_EVENT_FIELDS;
    }

    /**
     * Appends an event. If the buffer is full (the program doesn't fetch its events), the event is dropped.
     */
    push(event: number[]): boolean {
        const write = Atomics.load(this.#data, 0);
        const next = (write + 1) % this.#slots;
        if (next == Atomics.load(this.#data, 1)) return false;
        const base = 2 + write * PYGAME_EVENT_FIELDS;
        for (let i = 0; i < PYGAME_EVENT_FIELDS; i++) this.#data[base + i] = event[i] ?? 0;
        Atomics.store(this.#data, 0, next);
        return true;
    }

    /**
     * Takes all waiting events (flattened, in the order in which they arrived).
     */
    drain(): number[] {
        const events: number[] = [];
        let read = Atomics.load(this.#data, 1);
        const write = Atomics.load(this.#data, 0);
        while (read != write) {
            const base = 2 + read * PYGAME_EVENT_FIELDS;
            for (let i = 0; i < PYGAME_EVENT_FIELDS; i++) events.push(this.#data[base + i]);
            read = (read + 1) % this.#slots;
        }
        Atomics.store(this.#data, 1, read);
        return events;
    }
}
