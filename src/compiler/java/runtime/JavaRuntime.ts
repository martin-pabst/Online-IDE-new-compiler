import type { Executable } from "../../common/Executable.ts";
import type { Interpreter } from "../../common/interpreter/Interpreter.ts";
import type { LanguageRuntime } from "../../common/interpreter/LanguageRuntime.ts";
import type { Klass } from "../../common/interpreter/StepFunction.ts";
import type { JavaModuleManager } from "../module/JavaModuleManager.ts";
import { ActorManager } from "./graphics/ActorManager.ts";
import type { IWorld } from "./graphics/IWorld.ts";
import { ArrayClassSimulator } from "./system/javalang/ArrayClassSimulator.ts";
import { CodeReachedAssertions } from "./unittests/CodeReachedAssertions.ts";

/**
 * State of the java runtime library which belongs to an interpreter (and not to a single object)
 */
export class JavaRuntime implements LanguageRuntime {

    static #instances: WeakMap<Interpreter, JavaRuntime> = new WeakMap();

    actorManager: ActorManager;
    codeReachedAssertions: CodeReachedAssertions = new CodeReachedAssertions();

    /** number of timers started by Timer.repeat */
    runningTimers: number = 0;

    /** see getMainObject */
    #mainObjects: Map<Klass, any> = new Map();

    private constructor(private interpreter: Interpreter) {
        ArrayClassSimulator.prepareArrayPrototype();
        this.actorManager = new ActorManager(interpreter);
        interpreter.eventManager.on("resetRuntime", () => this.runningTimers = 0);
    }

    static of(interpreter: Interpreter): JavaRuntime {
        let runtime = JavaRuntime.#instances.get(interpreter);
        if (!runtime) {
            runtime = new JavaRuntime(interpreter);
            JavaRuntime.#instances.set(interpreter, runtime);
        }
        return runtime;
    }

    onTick(intervalMs: number) {
        this.actorManager.callActMethods(intervalMs);
    }

    keepsProgramRunning(): boolean {
        if (this.interpreter.retrieveObject("PAppletClass")) return true;

        const world: IWorld | undefined = this.interpreter.retrieveObject("WorldClass");
        return this.actorManager.hasActors() || !!world?.hasActors() || !!world?.hasGUIElementsWithUserDefinedListeners
            || this.runningTimers > 0;
    }

    /**
     * The statements, variables and methods outside of classes belong to the main class of their file. Like in java
     * (JEP 512, implicitly declared classes) they are instance members of a single object: the main object of the file.
     * A program may call such methods of other files, so there is one object for each file. It is created when it is
     * needed for the first time and belongs to one program run.
     */
    getMainObject(mainRuntimeClass: Klass): any {
        let mainObject = this.#mainObjects.get(mainRuntimeClass);
        if (!mainObject) {
            mainObject = new mainRuntimeClass();
            this.#mainObjects.set(mainRuntimeClass, mainObject);
        }
        return mainObject;
    }

    beforeProgramInitialized() {
        this.#mainObjects.clear();
    }

    onProgramInitialized(executable: Executable) {
        this.codeReachedAssertions.init(<JavaModuleManager>executable.getModuleManager());
    }

    onProgramStopped() {
        this.actorManager.clear();
        this.actorManager.registerKeyboardListeners(this.interpreter);
    }

}
