import type { IMain } from "../../common/IMain";
import type { Interpreter } from "../../common/interpreter/Interpreter";
import { ExceptionPrinter } from "../../common/interpreter/ExceptionPrinter";
import { NativeHandler } from "../../common/interpreter/Handler";
import { Program } from "../../common/interpreter/Program";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import type { Thread } from "../../common/interpreter/Thread";
import type { Throwable } from "../../common/interpreter/ThrowableType";
import { TestFailureHtml } from "../../common/testrunner/TestFailureHtml";
import type { TestCase, TestRunListener } from "../../common/testrunner/TestFramework";
import { JUnitMessages } from "../language/JUnitMessages";
import { JavaRuntime } from "../runtime/JavaRuntime";
import type { JavaMethod } from "../types/JavaMethod";
import { AggregatingAssertionObserver } from "./AggregatingAssertionObserver";
import type { JUnitTestClass, LifecycleAnnotation } from "./JUnitTestClass";

export type JUnitTestCase = TestCase & { testClass: JUnitTestClass, method: JavaMethod };

/** Starts the call of a java method. Its steps are executed afterwards. */
type JavaCall = (thread: Thread) => void;

/**
 * One program run which executes tests of a class: static initializers, then the course of a JUnit run (see #course).
 *
 * The program has only two steps, both of them typescript functions: the first one calls the next java method, the
 * second one is reached when this method has returned or has thrown an exception.
 */
export class JUnitTestSession {

    #interpreter: Interpreter;
    #assertionObserver: AggregatingAssertionObserver;

    /** Test which is running: it gets all failures. undefined: its result has been reported */
    #currentTest?: JUnitTestCase;

    /** number of tests which have been started */
    #startedTests: number = 0;

    /** All tests have been executed. false after the end of the run: it has ended too early */
    #isComplete: boolean = false;

    /** last exception of a test or lifecycle method which has been shown to the user */
    #shownException?: Throwable;

    /**
     * @param tests at least one, all of the same class
     */
    constructor(private main: IMain, private testClass: JUnitTestClass, private tests: JUnitTestCase[], private listener: TestRunListener) {
        this.#interpreter = main.getInterpreter();
        this.#assertionObserver = new AggregatingAssertionObserver(main);
    }

    /**
     * @returns false if the run has been stopped (by the user or because something else has been started)
     */
    async run(): Promise<boolean> {
        const interpreter = this.#interpreter;
        const executable = interpreter.executable;

        // stops the previous run, which then detaches its own assertion observer
        interpreter.terminateProgram();

        if (!executable) {
            for (const test of this.tests) {
                this.#startNextTest();
                this.#addFailure(TestFailureHtml.error(JUnitMessages.couldntGetMainThread()));
            }
            this.#finishTest();
            return true;
        }

        // the test runner doesn't reset the runtime: if the code was edited since the last run, the
        // new steps don't know the breakpoints yet
        interpreter.breakpointManager?.writeAllBreakpointsIntoPrograms();

        this.#startNextTest();
        interpreter.attachAssertionObserver(this.#assertionObserver);

        const hasFinished = await new Promise<boolean>(resolve => {
            const mainThread = interpreter.scheduler.initTestAndReturnMainThread(executable, this.#createProgram(), () => resolve(true));

            // Every run ends with event "stop". If it ends by itself, the callback above is called immediately afterwards,
            // i.e. before the microtask. If it is stopped from outside, the callback isn't called.
            const onStop = () => {
                interpreter.eventManager.off(onStop);
                queueMicrotask(() => resolve(false));
            };
            interpreter.eventManager.on("stop", onStop);

            interpreter.startTest(mainThread);
        });

        interpreter.detachAssertionObserver(this.#assertionObserver);

        if (hasFinished) {
            this.#addFailuresOfRun();
        } else if (!this.#isComplete) {
            this.#addFailure(TestFailureHtml.error(JUnitMessages.testStopped()));
        }
        this.#finishTest();

        return hasFinished;
    }

    // ----------------- program --------------------------------------------------------

    #createProgram(): Program {
        const module = this.testClass.klass.module;
        const program = new Program(module, undefined, this.testClass.klass.identifier + ".testStub");
        // the steps have no source code which could be compiled to functions
        module.programsToCompileToFunctions.splice(module.programsToCompileToFunctions.indexOf(program), 1);

        const course = this.#course();
        let exception: Throwable | undefined;

        const callNextMethod = (thread: Thread): number => {
            const next = course.next(exception);
            exception = undefined;
            if (next.done === true) {
                thread.return(undefined);
                return 0;
            }
            // after an exception, execution continues with the next step, too
            thread.currentFrame!.pushHandler(new NativeHandler(thread.s.length, () => true, e => exception = e));
            next.value(thread);
            return 1;
        };

        const afterCall = (thread: Thread, _stack: any[], stackBase: number): number => {
            thread.currentFrame!.handlers = undefined;
            thread.s.length = stackBase;        // a constructor returns the new object
            return 0;
        };

        program.addCompiledSteps([callNextMethod, afterCall]);
        return program;
    }

    /**
     * Order of the calls. The generator yields one call after the other and gets the exception which has ended it, if any.
     *
     * The first test has already been started, so it gets the failures of the @BeforeAll methods. The result of the last
     * one is reported after the end of the run, so it gets the failures of the @AfterAll methods.
     */
    *#course(): Generator<JavaCall, void, Throwable | undefined> {

        const failedMethod = yield* this.#callUntilFailure("BeforeAll");

        for (const test of this.tests) {
            if (test != this.tests[0]) this.#startNextTest();
            if (!failedMethod) {
                yield* this.#runTest(test.method);
            } else if (test != this.tests[0]) {
                this.#addFailure(TestFailureHtml.error(JUnitMessages.notExecutedAfterBeforeAll(failedMethod.identifier)));
            }
        }

        for (const method of this.testClass.getLifecycleMethods("AfterAll")) {
            yield* this.#call(this.#methodCall(method, undefined), JUnitMessages.exceptionInLifecycleMethod("AfterAll", method.identifier));
        }

        this.#isComplete = true;
    }

    *#runTest(test: JavaMethod): Generator<JavaCall, void, Throwable | undefined> {
        const afterEach = this.testClass.getLifecycleMethods("AfterEach");
        const needsObject = [test, ...this.testClass.getLifecycleMethods("BeforeEach"), ...afterEach].some(method => !method.isStatic);

        let object: any;
        if (needsObject) {
            const klass = this.testClass.klass;
            if (klass.isMainClass) {
                object = JavaRuntime.of(this.#interpreter).getMainObject(klass.runtimeClass!);
            } else {
                // (not getAllMethods: it contains the constructors of the base classes, too)
                const constructor = klass.getOwnMethods().find(m => m.isConstructor && m.parameters.length == 0);
                if (!constructor) {
                    this.#addFailure(TestFailureHtml.error(JUnitMessages.noParameterlessConstructor(klass.identifier)));
                    return;
                }
                object = new klass.runtimeClass!();
                const success = yield* this.#call(thread => object[constructor.getRuntimeName("java")](thread, undefined));
                if (!success) return;
            }
        }

        if (!(yield* this.#callUntilFailure("BeforeEach", object))) {
            yield* this.#call(this.#methodCall(test, object));
        }

        for (const method of afterEach) {
            yield* this.#call(this.#methodCall(method, object), JUnitMessages.exceptionInLifecycleMethod("AfterEach", method.identifier));
        }
    }

    /**
     * Calls the methods with the given annotation.
     * @returns the method which has failed: the methods after it haven't been called
     */
    *#callUntilFailure(annotation: LifecycleAnnotation, object?: any): Generator<JavaCall, JavaMethod | undefined, Throwable | undefined> {
        for (const method of this.testClass.getLifecycleMethods(annotation)) {
            const success = yield* this.#call(this.#methodCall(method, object),
                JUnitMessages.exceptionInLifecycleMethod(annotation, method.identifier));
            if (!success) return method;
        }
        return undefined;
    }

    /**
     * @param heading shown above an exception, undefined: "Test exited with exception:"
     * @returns false if the method has thrown an exception or if one of its assertions has failed
     */
    *#call(call: JavaCall, heading?: string): Generator<JavaCall, boolean, Throwable | undefined> {
        const failureCount = this.#assertionObserver.failures.length;

        const exception = yield call;
        if (exception) {
            this.#shownException = exception;
            this.#interpreter.showUncaughtException(exception);
            this.#addException(exception, heading);
        }

        return this.#assertionObserver.failures.length == failureCount;
    }

    /**
     * @param object undefined: static method or method of the main program
     */
    #methodCall(method: JavaMethod, object: any): JavaCall {
        const name = method.getRuntimeName("java");
        // static methods have no callback parameter, see installJavaStubs in codegenerator/RuntimeClasses.ts
        if (method.isStatic) return thread => method.declaration.classEnumInterface.runtimeClass![name](thread);
        // methods of the main program can't be static, not even if they are annotated with @BeforeAll or @AfterAll
        return thread => (object ?? JavaRuntime.of(this.#interpreter).getMainObject(this.testClass.klass.runtimeClass!))[name](thread, undefined);
    }

    // ----------------- results --------------------------------------------------------

    /**
     * Reports the result of the current test and starts the next one.
     */
    #startNextTest() {
        this.#finishTest();
        this.#currentTest = this.tests[this.#startedTests++];
        this.#assertionObserver.failures = [];
        this.listener.testStarted(this.#currentTest);
    }

    #finishTest() {
        const test = this.#currentTest;
        if (!test) return;
        this.#currentTest = undefined;
        this.listener.testFinished(test, { failures: this.#assertionObserver.failures });
    }

    #addFailure(failure: HTMLElement) {
        this.#assertionObserver.failures.push(failure);
    }

    #addException(exception: Throwable | undefined, heading?: string) {
        const details = exception ? ExceptionPrinter.getHtmlWithLinks(exception, exception.stacktrace, this.main) : undefined;
        this.#addFailure(TestFailureHtml.uncaughtException(details, heading));
    }

    /**
     * The run has ended. Has something else than a test or lifecycle method failed, or has it ended too early?
     */
    #addFailuresOfRun() {
        const interpreter = this.#interpreter;

        if (interpreter.state == SchedulerState.error) {
            // exception in a static initializer or in another thread: it ends the whole program
            const exception = <Throwable | undefined>interpreter.exception;
            this.#addException(exception === this.#shownException ? undefined : exception);
        } else if (!this.#isComplete) {
            this.#addFailure(TestFailureHtml.error(interpreter.exitStatus !== undefined ?
                JUnitMessages.systemExitInTest() : JUnitMessages.runEndedTooEarly()));
        }

        if (this.#isComplete) return;
        while (this.#startedTests < this.tests.length) {
            this.#startNextTest();
            this.#addFailure(TestFailureHtml.error(JUnitMessages.notExecutedAfterEndOfRun()));
        }
    }

}
