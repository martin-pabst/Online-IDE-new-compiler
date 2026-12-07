import * as monaco from 'monaco-editor';
import type { Executable } from "../../common/Executable";
import type { IMain } from "../../common/IMain";
import { Program } from "../../common/interpreter/Program";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { ThreadState } from "../../common/interpreter/ThreadState";
import { TestRunnerMessages } from "../../common/language/TestRunnerMessages";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { TestFailureHtml } from "../../common/testrunner/TestFailureHtml";
import { TestCase, TestFramework, TestNode, TestResult, TestRunListener } from "../../common/testrunner/TestFramework";
import { PytestMessages } from "../language/PytestMessages";
import type { PythonCompiler } from "../PythonCompiler";
import { PythonExecutable } from "../PythonExecutable";
import { pythonErrorHtml, pythonErrorRange } from "../runtime/PythonErrorHtml";
import type { ProgramError, TestEvent, TestFailure, TestNote, TestReport } from "../runtime/PythonProtocol";
import type { PythonRuntime } from "../runtime/PythonRuntime";
import { PythonTestCase, PythonTestFinder } from "./PythonTestFinder";

/**
 * Python part of the test runner: tests are found statically (PythonTestFinder: pytest's naming rules, no code is
 * executed) and run with pytest (ide_pytest.py), which also runs unittest tests.
 *
 * All tests started together run in one pytest session, i.e. in one program run of the python engine: a thread of
 * the interpreter with a PythonRuntime, so that output, input, the stop button and breakpoints work as for programs.
 * The engine reports each test while the tests run (message "testEvent").
 */
export class PytestTestFramework extends TestFramework {

    constructor(private main: IMain, private compiler: PythonCompiler) {
        super();
    }

    async findTests(executable: Executable): Promise<TestNode[]> {
        if (!(executable instanceof PythonExecutable)) return [];
        const files = this.compiler.getPythonRunFiles()
            .map(runFile => ({ module: runFile.module!, path: runFile.path, displayPath: runFile.displayPath }));
        return PythonTestFinder.find(files, (test) => this.#runSingleTest(test));
    }

    async getNoTestsAvailableHtml(): Promise<string> {
        const exampleHtml = await monaco.editor.colorize(PytestMessages.noTestsAvailableExampleProgram(),
            ProgrammingLanguageData.Python.monacoLanguageSelector, {});
        return PytestMessages.noTestsAvailableHtml(exampleHtml);
    }

    async runTests(testCases: TestCase[], listener: TestRunListener): Promise<void> {
        const tests = <PythonTestCase[]>testCases;
        if (tests.length == 0) return;

        const interpreter = this.main.getInterpreter();
        const executable = interpreter.executable;
        const module = tests[0].file.module;
        if (!(executable instanceof PythonExecutable)) {
            this.#failAll(tests, listener, () => TestFailureHtml.error(PytestMessages.pythonNotAvailable()));
            return;
        }

        // the engine runs one program at a time: a running program (or test run) is stopped (its thread is
        // terminated, which stops the runtime; this run starts when the engine is idle)
        if (interpreter.isRunningOrPaused()) interpreter.setState(SchedulerState.stopped);

        const testsById: Map<string, PythonTestCase> = new Map(tests.map(test => [test.nodeId, test]));
        const started: Set<PythonTestCase> = new Set();
        const finished: Set<PythonTestCase> = new Set();
        let running: PythonTestCase | undefined;
        let runtime: PythonRuntime | undefined;

        const onEvent = (event: TestEvent) => {
            const test = testsById.get(event.test);
            if (!test || finished.has(test)) return;
            if (!started.has(test)) {
                started.add(test);
                listener.testStarted(test);
            }
            if (event.kind == "started") {
                running = test;
            } else {
                if (running == test) running = undefined;
                finished.add(test);
                listener.testFinished(test, this.#toTestResult(event.report, test, runtime!));
            }
        }

        // the run's only step lets the runtime drive the engine (see PythonStep)
        const program = new Program(module, undefined, "pytest");
        module.programsToCompileToFunctions.splice(module.programsToCompileToFunctions.indexOf(program), 1);
        program.addStep(module.step);

        let resolveThreadFinished!: () => void;
        const threadFinished = new Promise<void>(resolve => resolveThreadFinished = resolve);
        const thread = interpreter.scheduler.initTestAndReturnMainThread(executable, program, () => resolveThreadFinished());
        runtime = this.compiler.createTestRuntime(thread, { tests: Array.from(testsById.keys()), onEvent: onEvent });
        if (!runtime) {
            interpreter.setState(SchedulerState.stopped);
            this.#failAll(tests, listener, () => TestFailureHtml.error(PytestMessages.pythonNotAvailable()));
            return;
        }

        // Interpreter.start doesn't initialize a new program run if it is paused
        interpreter.setState(SchedulerState.paused);
        thread.state = ThreadState.running;
        interpreter.start();

        const done = await runtime.whenDone();
        if (done.status != "stopped") {
            // the interpreter ends the thread in its next step (a stopped thread has ended already)
            await Promise.race([threadFinished, new Promise(resolve => setTimeout(resolve, 2000))]);
        }

        if (running && !finished.has(running)) {
            finished.add(running);
            listener.testFinished(running, { failures: [TestFailureHtml.error(PytestMessages.testStopped())] });
        }
        if (done.status == "error") {
            // pytest couldn't be started (e.g. its library couldn't be loaded)
            const error = done.error;
            const unfinished = tests.filter(test => !finished.has(test));
            this.#failAll(unfinished, listener, () => TestFailureHtml.uncaughtException(
                error ? pythonErrorHtml(error, index => runtime!.getRunFile(index), this.main) : undefined,
                PytestMessages.testsCouldNotBeRun()));
        }
    }

    /**
     * TestCase.run (the TestRunner uses runTests)
     */
    async #runSingleTest(test: PythonTestCase): Promise<TestResult> {
        let result: TestResult = { failures: [TestFailureHtml.error(PytestMessages.testStopped())] };
        await this.runTests([test], {
            testStarted: () => { },
            testFinished: (_test, testResult) => { result = testResult; }
        });
        return result;
    }

    #failAll(tests: PythonTestCase[], listener: TestRunListener, failure: () => HTMLElement) {
        for (const test of tests) {
            listener.testStarted(test);
            listener.testFinished(test, { failures: [failure()] });
        }
    }

    // ----------------- results ----------------------------------------------------------

    #toTestResult(report: TestReport, test: PythonTestCase, runtime: PythonRuntime): TestResult {
        return {
            failures: report.failures.map(failure => this.#failureHtml(failure, test, runtime)),
            notes: report.notes.map(note => TestFailureHtml.note(PytestTestFramework.#noteText(note)))
        };
    }

    static #noteText(note: TestNote): string {
        const text = note.kind == "skipped" ? PytestMessages.skipped(note.reason)
            : note.kind == "xfailed" ? PytestMessages.xfailed(note.reason) : PytestMessages.xpassed(note.reason);
        return PytestMessages.withParameters(text, note.parameters);
    }

    #failureHtml(failure: TestFailure, test: PythonTestCase, runtime: PythonRuntime): HTMLElement {
        const errorHtml = (error: ProgramError | undefined) =>
            error ? pythonErrorHtml(error, index => runtime.getRunFile(index), this.main) : undefined;

        switch (failure.kind) {
            case "assertion": {
                const error = failure.error;
                const runFile = error?.file != null ? runtime.getRunFile(error.file) : undefined;
                const range = pythonErrorRange(error?.line ?? null, error?.column ?? null);
                const assertion = PytestMessages.withParameters(failure.assertion ?? "assert", failure.parameters);
                return TestFailureHtml.assertionFailed(this.main, assertion, failure.message, failure.expected, failure.actual,
                    runFile && range ? { file: runFile.file, range: range } : undefined);
            }
            case "error": {
                const heading = failure.phase == "setup" ? PytestMessages.errorInSetup()
                    : failure.phase == "teardown" ? PytestMessages.errorInTeardown() : TestRunnerMessages.testExitedWithException();
                return TestFailureHtml.uncaughtException(errorHtml(failure.error), PytestMessages.withParameters(heading, failure.parameters));
            }
            case "collection":
                return TestFailureHtml.uncaughtException(errorHtml(failure.error), PytestMessages.fileCouldNotBeImported(test.file.displayPath));
            case "notFound":
                return TestFailureHtml.error(PytestMessages.testNotFound());
            default:
                return TestFailureHtml.error(PytestMessages.withParameters(failure.message, failure.parameters));
        }
    }

}
