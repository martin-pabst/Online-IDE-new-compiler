import type { Executable } from "../Executable";
import type { Module } from "../module/Module";
import type { IRange } from "../range/Range";

/**
 * Position in the source code of a module, e.g. of the identifier of a test method.
 */
export type TestSourcePosition = {
    module: Module,
    range: IRange
}

type TestNodeBase = {
    /**
     * Shown in the test tree and in the output (Java: identifier of the test class or test method).
     */
    identifier: string,

    /**
     * A click on the node's tree entry shows this position.
     */
    position?: TestSourcePosition,

    /**
     * Line in position.module that gets a button in the editor's margin which starts the node's tests
     * (Java: line of the @Test annotation). Undefined: no button.
     */
    startButtonLine?: number
}

/**
 * Group of tests, e.g. a Java test class.
 */
export type TestGroup = TestNodeBase & {
    kind: "group",
    children: TestNode[]
}

/**
 * A single test, e.g. a Java test method.
 */
export type TestCase = TestNodeBase & {
    kind: "test",

    /**
     * Runs the test with the IDE's interpreter. The returned promise resolves after the test has finished.
     */
    run(): Promise<TestResult>
}

export type TestNode = TestGroup | TestCase;

export type TestResult = {
    /**
     * One html element per failed assertion or uncaught exception (see TestFailureHtml). Empty if the test passed.
     */
    failures: HTMLElement[],

    /**
     * Remarks which don't make the test fail, e.g. why it has been skipped (see TestFailureHtml.note)
     */
    notes?: HTMLElement[]
}

/**
 * Gets the progress of TestFramework.runTests
 */
export interface TestRunListener {
    testStarted(test: TestCase): void;
    testFinished(test: TestCase, result: TestResult): void;
}

/**
 * Language-specific part of the test runner: finds the tests of an executable, knows how to run them and how
 * to explain writing tests. The language-agnostic part is the TestRunner (GUI: test tree, output, progress bar,
 * buttons in the editor's margin).
 *
 * A programming language registers one TestFramework per IDE instance via
 * ProgrammingLanguage.registerTestFramework; the TestRunner uses the one of the current language.
 */
export abstract class TestFramework {

    /**
     * Returns the tests of the executable as a tree whose leaves are TestCases. Empty array if there are none.
     * The TestRunner calls this after the interpreter got a new executable; a result that arrives after the
     * next executable is discarded.
     */
    abstract findTests(executable: Executable): Promise<TestNode[]>;

    /**
     * Html shown in the test runner's output if the workspace has no tests, e.g. how to write one.
     */
    abstract getNoTestsAvailableHtml(): Promise<string>;

    /**
     * Optional: runs the given tests one after the other in a single run (Python: one pytest session, which is
     * much faster than one per test) and reports each test to the listener: testStarted, then testFinished.
     * Tests which aren't reported (e.g. because the run has been stopped) count as not executed. The returned
     * promise resolves after the run has ended.
     *
     * Without this method the TestRunner calls TestCase.run for each test.
     */
    runTests?(tests: TestCase[], listener: TestRunListener): Promise<void>;

}
