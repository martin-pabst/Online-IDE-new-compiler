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
     * @param position if given, "line ..." is a link to it
     */
    static assertionFailed(main: IMain, assertion: string, message: string, expected: string, actual: string,
        position?: { file: CompilerFile | undefined, range: IRange }): HTMLElement {

        let element = DOM.makeDiv(undefined);
        element.innerHTML =
            `<div class="jo_junitFailBlock">` +
            `<div><span class="jo_junitError"></span> </div>\n` +
            `<div>Details: <span class="jo_junitDetails"></span></div>` +
            `<div>${TestRunnerMessages.expectedValue()}<span class="jo_junitExpected"></span></div>\n` +
            `<div>${TestRunnerMessages.actualValue()}<span class="jo_junitActual"></span></div>\n` +
            `</div>`;

        let errorSpan = <HTMLSpanElement>element.querySelector(".jo_junitError");
        errorSpan.append(`${assertion} ${TestRunnerMessages.failed()} `);
        let positionSpan = DOM.makeSpan(errorSpan);
        if (position) {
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
        element.querySelector(".jo_junitExpected")!.textContent = expected ?? "";
        element.querySelector(".jo_junitActual")!.textContent = actual ?? "";

        return element;
    }

    /**
     * Test ended with an uncaught exception.
     * @param details e.g. exception with stack trace
     */
    static uncaughtException(details?: HTMLElement): HTMLElement {
        let element = DOM.makeDiv(undefined);
        element.innerHTML = `<div class="jo_junitFailBlock">` +
            `<div><span class="jo_junitError">${TestRunnerMessages.testExitedWithException()}</span> </div>\n` +
            `</div>`;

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

}
