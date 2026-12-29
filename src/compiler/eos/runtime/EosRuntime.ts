import type { Interpreter } from "../../common/interpreter/Interpreter";
import type { LanguageRuntime } from "../../common/interpreter/LanguageRuntime";
import type { Program } from "../../common/interpreter/Program";
import type { EosModule } from "../EosModule";
import type { EosClassType, MeasureTypeName } from "../types/EosTypes";
import { EosScene } from "./EosScene";
import type { EosObject } from "./EosObject";
import { EosScreen } from "./graphics/EosScreen";

/**
 * this in the whole program: its fields $f_<name> are the global variables (undefined until the program reaches their
 * declaration)
 */
export class EosProgramObject {

    [field: string]: any;

    $methods: Program[];

    constructor(readonly module: EosModule | undefined) {
        this.$methods = module?.methodPrograms ?? [];
    }
}

/**
 * State of the EOS runtime which belongs to an interpreter
 */
export class EosRuntime implements LanguageRuntime {

    static #instances: WeakMap<Interpreter, EosRuntime> = new WeakMap();

    #scene?: EosScene;
    #screen?: EosScreen;

    /** variables of the program which has been started last (the console may use them after its end) */
    programObject?: EosProgramObject;

    /** The current program has been compiled with this type for positions and lengths. */
    measureType: MeasureTypeName = "Real";

    private constructor(private interpreter: Interpreter) {
        interpreter.eventManager.on("resetRuntime", () => this.#reset());
    }

    static of(interpreter: Interpreter): EosRuntime {
        let runtime = EosRuntime.#instances.get(interpreter);
        if (!runtime) {
            runtime = new EosRuntime(interpreter);
            EosRuntime.#instances.set(interpreter, runtime);
        }
        return runtime;
    }

    get scene(): EosScene {
        return this.#scene ??= new EosScene(() => this.#showScene(), () => this.measureType);
    }

    /** The window appears as soon as there's something to see. */
    #showScene() {
        if (!this.#screen && this.interpreter.graphicsManager?.graphicsDiv) {
            this.#screen = new EosScreen(this.interpreter, this.scene);
        }
        this.#screen?.requestFrame();
    }

    #reset() {
        this.#screen?.destroy();
        this.#screen = undefined;
        this.#scene = undefined;
        this.programObject = undefined;
    }

    beforeProgramInitialized() {
        this.#reset();
    }

    createProgramObject(module: EosModule | undefined): EosProgramObject {
        this.scene.showsAllFigures = !module?.declaresWindow;
        return this.programObject = new EosProgramObject(module);
    }

    createObject(type: EosClassType): EosObject {
        return this.scene.createObject(type);
    }
}
