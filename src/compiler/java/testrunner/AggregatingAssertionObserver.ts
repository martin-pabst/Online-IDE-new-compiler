import { IAssertionObserver } from "../../common/interpreter/IAssertionObserver";
import { Step } from "../../common/interpreter/Step";
import { Thread } from "../../common/interpreter/Thread";
import { IMain } from "../../common/IMain";
import { IRange } from "../../common/range/Range";
import { TestFailureHtml } from "../../common/testrunner/TestFailureHtml";

/**
 * Collects the failed assertions of one test run (see JUnitTestFramework).
 */
export class AggregatingAssertionObserver implements IAssertionObserver {

    /**
     * one html element per failed assertion
     */
    public failures: HTMLElement[] = [];

    constructor(private main: IMain) {

    }

    notifyOnAssemblyAssertion(thread: Thread, step: Step, expectedMemoryState: string, actualMemoryState: string, message: string): void {
        if (expectedMemoryState !== actualMemoryState) {
            this.addFailedResult(thread, step, "notifyOnAssemblyAssertion", expectedMemoryState, actualMemoryState, message);
        }
    }

    notifyOnAssertTrue(thread: Thread, step: Step, condition: boolean, message: string): void {
        if (condition !== true) {
            this.addFailedResult(thread, step, "notifyOnAssertTrue", "true", "false", message);
        }
    }

    notifyOnAssertFalse(thread: Thread, step: Step, condition: boolean, message: string): void {
        if (condition !== false) {
            this.addFailedResult(thread, step, "notifyOnAssertFalse", "false", "true", message);
        }
    }

    notifyOnAssertEqualsBoolean(thread: Thread, step: Step, expected: boolean, actual: boolean, message: string): void {
        if (actual !== expected) {
            this.addFailedResult(thread, step, "notifyOnAssertEquals", "" + expected, "" + actual, message);
        }
    }

    notifyOnAssertEqualsNumber(thread: Thread, step: Step, expected: number, actual: number, message: string): void {
        if (Math.abs(actual - expected) > 1e-14) {
            this.addFailedResult(thread, step, "notifyOnAssertEquals", "" + expected, "" + actual, message);
        }
    }

    notifyOnAssertEqualsString(thread: Thread, step: Step, expected: string, actual: string, message: string): void {
        if (expected !== actual) {
            this.addFailedResult(thread, step, "notifyOnAssertEquals", expected == null ? "null" : expected, actual == null ? "null" : actual, message);
        }
    }

    notifyOnAssertEqualsObject(thread: Thread, step: Step, expected: string, actual: string, message: string): void {
        if (expected !== actual) {
            this.addFailedResult(thread, step, "notifyOnAssertEquals", expected, actual, message);
        }
    }

    notifyOnAssertThrows(thread: Thread, step: Step, message: string, expectedExceptionIdentifier: string): void {
        this.addFailedResult(thread, step, "notifyOnAssertThrows", "Executable was expected to throw an exception of type " + expectedExceptionIdentifier + ".", "No exception was thrown.", message);
    }

    notifyOnFail(thread: Thread, step: Step, message: string): void {
        this.addFailedResult(thread, step, "notifyOnFail", "---", "---", message);
    }

    addFailedResult(thread: Thread, step: Step, notifyMethodIdentifier: string, expected: string, actual: string, message: string) {

        let range: IRange | undefined = thread.hasCPU() ? thread.__cpu.getRangeOfCurrentInstruction() : step.getValidRangeOrUndefined();

        // step is null for assembly assertions
        let position = range ? { file: step?.module?.file, range: range } : undefined;

        this.failures.push(TestFailureHtml.assertionFailed(this.main, notifyMethodIdentifier, message, expected, actual, position));

        // TODO: stacktrace!
    }
}
