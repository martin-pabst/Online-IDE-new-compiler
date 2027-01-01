import { DOM } from "../../../tools/DOM";
import type { IMain } from "../IMain";
import { TestRunnerMessages } from "../language/TestRunnerMessages";
import type { CompilerFile } from "../module/CompilerFile";
import type { IRange } from "../range/Range";

/**
 * Builds the html elements for TestResult.failures, so that the failures of all TestFrameworks look alike.
 * Texts given as parameters are shown as they are (not interpreted as html).
 */
export class TestFailureHtml {

    /**
     * Failed assertion: "<assertion> failed (line ...):", then message, expected and actual value.
     * @param expected, actual undefined: the line is left out (e.g. assertTrue has no expected value)
     * @param position if given, "line ..." is a link to it (only the file's name if it is hidden from the user)
     */
    static assertionFailed(main: IMain, assertion: string, message: string, expected: string | undefined, actual: string | undefined,
        position?: { file: CompilerFile | undefined, range: IRange }): HTMLElement {

        let element = DOM.makeDiv(undefined);
        element.innerHTML =
            `<div class="jo_junitFailBlock">` +
            `<div><span class="jo_junitError"></span> </div>\n` +
            `<div>Details: <span class="jo_junitDetails"></span></div>` +
            (expected === undefined ? "" : `<div>${TestRunnerMessages.expectedValue()}<span class="jo_junitExpected"></span></div>\n`) +
            (actual === undefined ? "" : `<div>${TestRunnerMessages.actualValue()}<span class="jo_junitActual"></span></div>\n`) +
            `</div>`;

        let errorSpan = <HTMLSpanElement>element.querySelector(".jo_junitError");
        errorSpan.append(`${assertion} ${TestRunnerMessages.failed()} `);
        let positionSpan = DOM.makeSpan(errorSpan);
        if (position?.file?.isHiddenFromUser()) {
            positionSpan.textContent = `(${position.file.name})`;
        } else if (position) {
            positionSpan.classList.add("jo_junitLink");
            positionSpan.textContent = `(${TestRunnerMessages.line(position.range.startLineNumber, position.range.startColumn)})`;
            positionSpan.addEventListener("click", () => {
                main.showProgramPosition(position.file, position.range);
            });
        } else {
            positionSpan.textContent = `(${TestRunnerMessages.noPositionAvailable()})`;
        }
        errorSpan.append(": ");

        element.querySelector(".jo_junitDetails")!.textContent = message ?? "";
        let expectedSpan = element.querySelector(".jo_junitExpected");
        if (expectedSpan) expectedSpan.textContent = expected ?? "";
        let actualSpan = element.querySelector(".jo_junitActual");
        if (actualSpan) actualSpan.textContent = actual ?? "";

        return element;
    }

    /**
     * Test ended with an uncaught exception.
     * @param details e.g. exception with stack trace
     * @param heading instead of "Test exited with exception:" (shown as it is)
     */
    static uncaughtException(details?: HTMLElement, heading?: string): HTMLElement {
        let element = DOM.makeDiv(undefined);
        element.innerHTML = `<div class="jo_junitFailBlock">` +
            `<div><span class="jo_junitError"></span> </div>\n` +
            `</div>`;
        element.querySelector(".jo_junitError")!.textContent = heading ?? TestRunnerMessages.testExitedWithException();

        if (details) {
            details.classList.add('jo_junitFailBlock');
            element.append(details);
        }

        return element;
    }

    /**
     * Any other reason why a test failed, e.g. it couldn't be started.
     */
    static error(text: string): HTMLElement {
        let element = DOM.makeDiv(undefined);
        element.innerHTML = `<div class="jo_junitFailBlock"><div><span class="jo_junitError"></span></div></div>`;
        element.querySelector(".jo_junitError")!.textContent = text;
        return element;
    }

    /**
     * Remark which doesn't make the test fail (TestResult.notes), e.g. why it has been skipped
     */
    static note(text: string): HTMLElement {
        let element = DOM.makeDiv(undefined);
        element.innerHTML = `<div class="jo_junitFailBlock"><div><span class="jo_junitDetails"></span></div></div>`;
        element.querySelector(".jo_junitDetails")!.textContent = text;
        return element;
    }

}
