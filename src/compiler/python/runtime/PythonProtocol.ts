/**
 * Protocol between the main thread (PythonRuntime, PythonWorkerHost) and the python engine
 * (PythonEngine, running in a web worker or - in tests - in process).
 *
 * The engine needs to block while the program is paused, waits for input or (in paced mode) for permission
 * to execute the next line. Depending on the browser it does so in one of three ways:
 *  - "sab":   SharedArrayBuffer + Atomics.wait (only if the page is cross-origin isolated). Everything works,
 *             the main thread gets the engine's attention at any time via pyodide's interrupt buffer.
 *  - "jspi":  WebAssembly JavaScript Promise Integration (pyodide.ffi.run_sync). Everything works, but line
 *             events are always on (slower), the engine yields to its event loop periodically to receive
 *             messages.
 *  - "basic": neither of them: programs run at full speed, can't be paused and can't read input.
 */
import { createPygameEventBuffer } from "./pygame/PygameEventQueue";
import type { FetchResult } from "../../common/debugger/visual/DataFetcher";
import type { VisualizerType } from "../../common/debugger/visual/VisualDebuggerConfiguration";

export type BlockingMode = "sab" | "jspi" | "basic";

/**
 * Commands for the paused program. Request isn't a command: the debugger view sent a DebugRequest, the program
 * answers it and stays paused.
 */
export const DebugCommand = { Continue: 1, StepInto: 2, StepOver: 3, StepOut: 4, Request: 5 } as const;
export type DebugCommand = (typeof DebugCommand)[keyof typeof DebugCommand];

/** signal numbers written into pyodide's interrupt buffer */
export const SIGINT = 2;        // KeyboardInterrupt -> stops the program
export const SIGATTENTION = 10; // SIGUSR1: python signal handler reads control state (breakpoints, pause request, ...)

// Layout of the control buffer (Int32Array indices) in mode "sab":
export const CTL_CMD_READY = 0;     // 1: command for paused program is ready
export const CTL_CMD = 1;           // DebugCommand
export const CTL_PERMITS = 2;       // paced mode: number of lines the program may execute
export const CTL_VERSION = 3;       // incremented by main thread whenever control state changes
export const CTL_PAUSE_REQUEST = 4; // 1: pause at next line
export const CTL_PACED = 5;         // 1: paced mode (execute lines only with permit)
export const CTL_POS_FILE = 6;      // position of the line the program waits at (paced mode)
export const CTL_POS_LINE = 7;
export const CTL_WAKE = 8;          // 1: wake up from sleep (program is stopped)
export const CTL_STDIN_STATE = 9;   // see STDIN_...
export const CTL_STDIN_LENGTH = 10;
export const CTL_CONSUMED = 11;     // number of permits consumed so far
export const CTL_REQUEST_LENGTH = 12; // length of the DebugRequest (json, utf-8) in the request buffer
export const CTL_FRAME_PENDING = 13; // 1: the main thread hasn't shown the last pygame frame yet (see PygameScreen)
export const CTL_SPEED = 14;        // speed in lines per second, -1: maximum speed (SystemTools.get_speed)
export const CTL_SIZE = 16;

export const STDIN_IDLE = 0, STDIN_WAITING = 1, STDIN_READY = 2, STDIN_EOF = 3;

/** Breakpoints: one byte per line (1: breakpoint, 2: one-time breakpoint), room for MAX_FILES files with MAX_LINES lines */
export const MAX_FILES = 64, MAX_LINES = 8192;
export function breakpointIndex(fileIndex: number, line: number): number {
    return fileIndex < MAX_FILES && line < MAX_LINES ? fileIndex * MAX_LINES + line : -1;
}

export interface SharedBuffers {
    control: SharedArrayBuffer;
    stdin: SharedArrayBuffer;
    breakpoints: SharedArrayBuffer;
    interrupt: SharedArrayBuffer;
    /** DebugRequest of the debugger view */
    request: SharedArrayBuffer;
    /** keyboard and mouse input for pygame (ring buffer, see PygameEventQueue) */
    pygameEvents: SharedArrayBuffer;
    /** gamepads and microphone volume for the library system (see SYS_...) */
    system: SharedArrayBuffer;
}

/*
 * Library system (see runtime/scripts/system.py): layout of the shared buffer "system" (Int32Array indices) in mode
 * "sab". The main thread writes the state of the gamepads and the microphone volume, the engine reads it whenever the
 * program asks.
 */
export const SYS_VOLUME = 0;                // microphone volume * 1000000, -1000000: not available (yet)
export const SYS_GAMEPADS = 1;              // MAX_GAMEPADS gamepads with GAMEPAD_FIELDS numbers each:
export const MAX_GAMEPADS = 4, MAX_GAMEPAD_BUTTONS = 32, MAX_GAMEPAD_AXES = 8;
export const GAMEPAD_CONNECTED = 0;         //   1: connected
export const GAMEPAD_BUTTONS = 1;           //   bit i: button i is pressed
export const GAMEPAD_AXES = 2;              //   MAX_GAMEPAD_AXES values * 1000000
export const GAMEPAD_FIELDS = 2 + MAX_GAMEPAD_AXES;
export const SYS_SIZE = SYS_GAMEPADS + MAX_GAMEPADS * GAMEPAD_FIELDS;

export function createSharedBuffers(): SharedBuffers {
    return {
        control: new SharedArrayBuffer(4 * CTL_SIZE),
        stdin: new SharedArrayBuffer(64 * 1024),
        breakpoints: new SharedArrayBuffer(MAX_FILES * MAX_LINES),
        interrupt: new SharedArrayBuffer(4),
        request: new SharedArrayBuffer(64 * 1024),
        pygameEvents: createPygameEventBuffer(),
        system: new SharedArrayBuffer(4 * SYS_SIZE),
    };
}

/**
 * State of the gamepads and the microphone for the library system (modes "jspi" and "basic"; mode "sab" uses the
 * shared buffer "system")
 */
export interface SystemState {
    /** microphone volume, -1: not available (yet) */
    volume: number;
    /** index: gamepad index, null: not connected */
    gamepads: ({ buttons: boolean[], axes: number[] } | null)[];
}

/** Breakpoint as sent to the engine */
export type BreakpointInfo = { file: number, line: number, once: boolean };

/**
 * Control state as seen by the engine. In mode "sab" the engine reads it from the shared buffers,
 * otherwise the main thread sends it with each "control" message.
 */
export interface ControlState {
    paced: boolean;
    pauseRequested: boolean;
    breakpoints: BreakpointInfo[];
    /** speed in lines per second, -1: maximum speed (SystemTools.get_speed) */
    speed: number;
}

export interface StackEntry { function: string, file: number, line: number }

export interface PauseSnapshot {
    file: number;
    line: number;
    /** frames of project files, innermost first */
    stack: StackEntry[];
}

/**
 * Request of the debugger view while the program is paused, answered by ide_inspect.py. frame: index into
 * PauseSnapshot.stack.
 */
export type DebugRequest =
    /** variables of a stack frame */
    | { id: number, kind: "frame", frame: number }
    /** elements/attributes of an expandable value */
    | { id: number, kind: "children", ref: number }
    /** watch expression */
    | { id: number, kind: "evaluate", expression: string, frame: number }
    /** the user changed a value: the value of expression replaces the value at place edit (DebugVariable.edit) */
    | { id: number, kind: "set", edit: number, expression: string, frame: number }
    /** console statement (see PythonRepl) */
    | { id: number, kind: "execute", statement: string, frame: number }
    /**
     * visual debugger (see PythonDataFetcher, ide_visual.py): evaluates the datasource expressions and describes the
     * objects reachable from their values (FetchResult). reset: forget the values stored by previous requests, except
     * those of the roots in keep. lock: use the stored value instead of evaluating the expression, identityOnly: only
     * the identity of the value is needed, nothing is stored (see DataFetcher). programValue: the value is the one the
     * program has passed (VisualDebugger.set_array/set_start_object, ide_visual.PROGRAM_VALUES), no value if there is none.
     */
    | {
        id: number, kind: "visualize", frame: number,
        roots: { key: string, expression: string, lock: boolean, identityOnly: boolean, programValue: boolean }[],
        maxDepth: number | null, maxObjects: number, reset: boolean, keep: string[]
    };

/** Omit for each member of a union type */
export type DistributiveOmit<T, K extends PropertyKey> = T extends any ? Omit<T, K> : never;

/** DebugRequest without id (it's added when the request is sent) */
export type DebugRequestWithoutId = DistributiveOmit<DebugRequest, "id">;

export interface DebugVariable {
    name: string;
    /** short repr */
    value: string;
    type: string;
    /** > 0: value has children (request "children"); valid while the program stays paused */
    ref: number;
    /**
     * > 0: the value can be replaced (request "set"): it is in a variable, list element, dict value or attribute,
     * and value shows it completely. Valid while the program stays paused.
     */
    edit?: number;
    /** placeholder for further children which aren't sent */
    more?: number;
    /**
     * context menu of the debugger view: visualizers of the visual debugger which can show the value and the expression
     * which leads to it in the selected frame (both missing if there are none)
     */
    expression?: string;
    visualizers?: VisualizerType[];
}

export interface DebugResponse {
    id: number;
    /**
     * request "frame": local variables (module level: global variables); "evaluate": the expression's value;
     * "execute": the value of the statement's last expression (missing if there's nothing to show, see ide_inspect.py)
     */
    variables?: DebugVariable[];
    /** request "frame" for a function: global variables */
    globals?: DebugVariable[] | null;
    /** request "set": no error means that the value has been replaced */
    error?: string;
    /** request "execute": error raised by the statement */
    exception?: ProgramError;
    /** request "visualize" */
    visual?: FetchResult;
}

/** Error of the python program, prepared by ide_runner.py (only lines of project files) */
export interface ProgramError {
    type: string;
    message: string;
    file: number | null;    // index into files
    line: number | null;
    column: number | null;
    traceback: string;
    /** frames of project files, outermost first */
    frames: { file: number, line: number, function: string }[];
}

export type RunStatus = "finished" | "stopped" | "exited" | "error";

/**
 * Test run (see ide_pytest.py, PytestTestFramework): one test is a test function or method, given by its pytest node
 * id ("tests.py::TestKlasse::test_add"). Its result combines the results of its parameter sets
 * (pytest.mark.parametrize).
 */
export type TestEvent =
    /** the test's first parameter set starts */
    | { kind: "started", test: string }
    | { kind: "finished", test: string, report: TestReport };

export interface TestReport {
    /** "skipped": all parameter sets have been skipped (pytest.skip, unittest.skip, xfail) */
    outcome: "passed" | "failed" | "skipped";
    /** empty unless outcome == "failed" */
    failures: TestFailure[];
    /** remarks which don't make the test fail, e.g. why a parameter set has been skipped */
    notes: TestNote[];
}

export interface TestNote {
    /** xfailed: failed as expected (pytest.mark.xfail), xpassed: passed although it was expected to fail */
    kind: "skipped" | "xfailed" | "xpassed";
    reason: string;
    /** parameter set of a parametrized test */
    parameters?: string;
}

export interface TestFailure {
    /**
     * assertion: failed assert statement, unittest assertion, pytest.fail or pytest.raises
     * error: any other exception (phase tells whether it happened in the test, its setup or teardown)
     * collection: the test's file couldn't be imported (error: its exception)
     * notFound: pytest didn't find the test (although the IDE did, see PythonTestFinder)
     * other: anything else (message only)
     */
    kind: "assertion" | "error" | "collection" | "notFound" | "other";
    /** setup: fixtures, setUp, setUpClass; call: the test itself; teardown: fixtures, tearDown */
    phase?: "setup" | "call" | "teardown";
    /** parameter set of a parametrized test, e.g. "1-2" */
    parameters?: string;
    /** kind "assertion": e.g. "assert", "assertEqual", "pytest.fail" */
    assertion?: string;
    message: string;
    /** kind "assertion" with comparison ==: right side resp. second argument of assertEqual (repr) */
    expected?: string;
    /** kind "assertion" with comparison ==: left side resp. first argument of assertEqual (repr) */
    actual?: string;
    /** exception with frames of project files (kinds "assertion", "error", "collection") */
    error?: ProgramError;
}

export interface ProjectFile {
    /** path relative to the project folder, e.g. "main.py" or "utils/helper.py" */
    path: string;
    text: string;
    /**
     * The file's path in the IDE if it differs from path (python file without suffix, ".py" has been added, see
     * PythonCompiler.#collectRunFiles): the engine creates a symbolic link there, so that open() finds the file
     * under its name in the IDE, and tracebacks show this name.
     */
    alias?: string;
    /** the file is hidden from the user: the debugger steps over its code, tracebacks don't contain its lines */
    hidden?: boolean;
    /** library system: programs mustn't change the file with Files.write/append */
    writeProtected?: boolean;
}

/**
 * Files of a user library version (see documentation/claude-tasks/user-libraries): the engine writes them into the
 * folder of their package below USER_LIBRARIES (outside of the project folder: the debugger treats them as library
 * code, pytest doesn't collect them).
 */
export interface UserLibraryFiles {
    /** package name, e.g. "mylib" (programs write from mylib import ...) */
    pythonPackage: string;
    /** id of the library version: the engine writes the files anew only if the versions change */
    versionId: number;
    /** paths relative to the package folder */
    files: ProjectFile[];
}

export interface RunRequest {
    runId: number;
    files: ProjectFile[];
    /** user libraries the workspace uses */
    userLibraries?: UserLibraryFiles[];
    /** index of file to start (ignored for console statements) */
    entry: number;
    /**
     * Console statement (see PythonRepl): if given, it is executed in the console's namespace instead of the
     * program (see ide_runner.py). The project folder keeps files the previous run has written, only files changed
     * in the IDE are written anew.
     */
    statement?: string;
    /** console statement: execute it in a new namespace (otherwise the namespace of the previous run or statement) */
    newSession?: boolean;
    /**
     * Test run: pytest node ids of the tests to run instead of the program (see ide_pytest.py). The engine reports
     * them with messages "testEvent". Runs in a new console namespace.
     */
    tests?: string[];
    /**
     * Libraries the IDE provides: top level module name -> pyodide packages to load if the program imports this
     * module (see PythonLibraryManager.getLibraryModules and ide_imports.py)
     */
    libraryModules: Record<string, string[]>;
    pauseAtStart: boolean;
    control: ControlState;
    /** language of the IDE ("de", "en"): messages of the engine, e.g. errors of VisualDebugger.configure(...) */
    languageId?: string;
    /**
     * Sprite libraries of the workspace (user spritesheet, see spritelibrary.py). undefined: unchanged since the
     * engine's previous run, null: none.
     */
    userSpritesheet?: UserSpritesheet | null;
    /** names of the workspace's own sounds (library system, Sound.play_sound) */
    ownSounds?: string[];
    /** gamepads and microphone when the program starts (library system, modes "jspi" and "basic") */
    systemState?: SystemState;
}

export interface UserSpritesheet {
    width: number;
    height: number;
    /** RGBA, 4 bytes per pixel */
    pixels: Uint8Array;
    /** frames of the spritesheet ("library#index" -> frame) as json, see PixiSpritesheetData.frames */
    frames: string;
}

/**
 * Fonts of graphics2d (see graphics/_text.py): name -> file in /assets/fonts. A python program in a web worker
 * can't use the browser's fonts, so the engine reads these files when a program needs them.
 */
export const GRAPHICS2D_FONTS: Record<string, string> = {
    "sans": "roboto-v20-latin-regular.ttf",
    "sans-bold": "roboto-v20-latin-700.ttf",
    "sans-italic": "roboto-v20-latin-italic.ttf",
    "sans-bold-italic": "roboto-v20-latin-700italic.ttf",
    "mono": "RobotoMono-Regular.ttf",
    "mono-bold": "RobotoMono-Bold.ttf",
    "mono-italic": "RobotoMono-Italic.ttf",
    "mono-bold-italic": "RobotoMono-BoldItalic.ttf"
};

/** URLs of the IDE's spritesheet (the same as for java's SpriteLibrary, see spritelibrary.py) */
export interface SystemSpritesheetUrls {
    png: string;
    /** PixiSpritesheetData as json */
    json: string;
}

export interface EngineConfig {
    indexURL: string;
    packageBaseUrl: string;
    mode: BlockingMode;
    buffers?: SharedBuffers;
    systemSpritesheet?: SystemSpritesheetUrls;
    /** font files for graphics2d: "sans", "sans-bold", "sans-italic", "sans-bold-italic", "mono", ... -> url */
    fonts?: Record<string, string>;
    /** names of the built-in sounds of the library system (Sound.play_sound, see SoundTools) */
    sounds?: string[];
}

/** Messages main thread -> engine */
export type ToEngine =
    | { type: "init", config: EngineConfig }
    | { type: "run", request: RunRequest }
    // the following messages are only used in modes "jspi" and "basic" (in mode "sab" the shared buffers are used):
    | { type: "control", control: ControlState }
    | { type: "permits", count: number }
    | { type: "command", runId: number, command: DebugCommand }
    | { type: "input", runId: number, text: string | undefined }
    | { type: "debugRequest", runId: number, request: DebugRequest }
    /** keyboard and mouse input for pygame: PygameInputEvents, flattened (see PygameEventQueue) */
    | { type: "pygameEvents", runId: number, events: number[] }
    /** library system: gamepads and microphone changed */
    | { type: "systemState", runId: number, state: SystemState }
    | { type: "stop", runId: number }
    /**
     * Request for the console's namespace while no program runs (values shown in the console, debugger view after
     * console statements, see PythonRepl), answered by "sessionResponse". Queued behind a running program.
     */
    | { type: "sessionRequest", request: DebugRequest };

/** Messages engine -> main thread */
export type FromEngine =
    | { type: "ready", pythonVersion: string, loadMs: number, mode: BlockingMode }
    | { type: "initFailed", error: string }
    | { type: "stdout", runId: number, text: string }
    | { type: "stderr", runId: number, text: string }
    /**
     * loading python packages: names of packages, details: seconds (loaded) or error message (failed).
     * "deferred": imported while the program runs, but the program can't wait (no JSPI): they are loaded after the
     * program has ended.
     */
    | { type: "packages", runId: number, event: "loading" | "loaded" | "failed" | "deferred", names: string, details?: string }
    /**
     * pyodide starts (loading: true) or has finished loading packages (also after the program, see "deferred").
     * A stop request takes effect only afterwards, so the host doesn't count this time against its stop timeout
     * (see PythonRuntime.#armStopTimer).
     */
    | { type: "packageLoading", runId: number, loading: boolean }
    | { type: "started", runId: number }
    | { type: "input", runId: number, prompt: string }
    | { type: "image", runId: number, png: Uint8Array }
    /** pygame: the program opened the display (pygame.display.set_mode) */
    | { type: "pygameDisplay", runId: number, width: number, height: number }
    /** pygame: content of the display (pygame.display.flip/update) */
    | { type: "pygameFrame", runId: number, bitmap: ImageBitmap }
    /** pygame: pygame.mouse.set_visible */
    | { type: "pygameMouseVisible", runId: number, visible: boolean }
    /** graphics2d: mouse cursor over the display (css cursor) */
    | { type: "pygameCursor", runId: number, cursor: string }
    /** graphics2d: World.lock_pointer/unlock_pointer */
    | { type: "pygamePointerLock", runId: number, locked: boolean }
    /** graphics2d: TextField copies text */
    | { type: "clipboard", runId: number, text: string }
    /** graphics2d: the browser downloads a file (Bitmap.download_as_png_file) */
    | { type: "download", runId: number, filename: string, data: Uint8Array }
    /** library system: SystemTools.clear_screen */
    | { type: "clearScreen", runId: number }
    /** library system: SystemTools.set_speed (negative: maximum speed) */
    | { type: "setSpeed", runId: number, stepsPerSecond: number }
    /** library system: Sound.play_sound */
    | { type: "playSound", runId: number, sound: string }
    /** library system: Sound.stop_all_sounds */
    | { type: "stopAllSounds", runId: number }
    /** library system: Files.write/append changed a file of the workspace (file: index into RunRequest.files) */
    | { type: "writeFile", runId: number, file: number, text: string, append: boolean }
    /**
     * library system: the program uses gamepads or the microphone for the first time, so the main thread starts
     * sending their state
     */
    | { type: "systemInput", runId: number, input: "gamepads" | "volume" }
    /** test run: a test starts or has finished (see RunRequest.tests) */
    | { type: "testEvent", runId: number, event: TestEvent }
    | { type: "paused", runId: number, snapshot: PauseSnapshot }
    | { type: "debugResponse", runId: number, response: DebugResponse }
    /** VisualDebugger.set_type(...) etc.: configuration of the visual debugger (JSON, built by the engine with VisualDebuggerApi) */
    | { type: "visualDebugger", runId: number, configuration: string }
    /** mode "jspi": engine waits for permits (paced mode) at given position */
    | { type: "waitingForPermit", runId: number, file: number, line: number, consumed: number }
    | { type: "resumed", runId: number }
    /** value: console statement's result (null if there's nothing to show, see ide_inspect.py) */
    | { type: "done", runId: number, status: RunStatus, error: ProgramError | null, statementCount: number | null, value?: DebugVariable | null }
    | { type: "fatal", runId: number, error: string }
    | { type: "sessionResponse", response: DebugResponse };
