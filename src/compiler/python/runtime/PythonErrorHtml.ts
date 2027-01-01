import { DOM } from "../../../tools/DOM";
import type { IMain } from "../../common/IMain";
import type { IRange } from "../../common/range/Range";
import { PythonMessages } from "../language/PythonMessages";
import type { ProgramError } from "./PythonProtocol";
import type { RunFile } from "./PythonRuntime";

/**
 * Range of an error's position (one character), undefined if the line is unknown
 */
export function pythonErrorRange(line: number | null, column: number | null): IRange | undefined {
    if (line == null) return undefined;
    const c = column ?? 1;
    return { startLineNumber: line, startColumn: c, endLineNumber: line, endColumn: c + 1 };
}

/**
 * Error of a python program as shown in the output and in the test runner: "Type: message", then its frames in
 * project files (innermost first, as in java stack traces) with links to their lines.
 * Files hidden from the user: only their names.
 * @param getRunFile file of ProgramError.file and of its frames' file indices
 */
export function pythonErrorHtml(error: ProgramError, getRunFile: (index: number) => RunFile | undefined,
    main: IMain | undefined): HTMLDivElement {

    const heading = error.message ? `${error.type}: ${error.message}` : error.type;
    const errorRange = pythonErrorRange(error.line, error.column);

    const outerDiv = DOM.makeDiv(undefined, 'jo_exceptionPrinter_outer');
    DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_heading').textContent = heading;

    let frames = error.frames.slice().reverse();
    if (frames.length == 0 && error.file != null && error.line != null) {
        frames = [{ file: error.file, line: error.line, function: "<module>" }];
    }
    frames.forEach((frame, index) => {
        const runFile = getRunFile(frame.file);
        if (!runFile) return;
        const range = index == 0 && errorRange ? errorRange : pythonErrorRange(frame.line, 1)!;
        const div = DOM.makeDiv(outerDiv, 'jo_exceptionPrinter_stacktrace');
        const where = frame.function == "<module>" ? PythonMessages.inMainProgram() : PythonMessages.inFunction(frame.function);
        if (runFile.file.isHiddenFromUser()) {
            DOM.makeSpan(div).textContent = `${where} (${runFile.displayPath})`;
            return;
        }
        DOM.makeSpan(div).textContent = where + " (";
        const link = DOM.makeSpan(div, "jo_stacktraceLink");
        link.textContent = PythonMessages.fileAndLine(runFile.displayPath, frame.line);
        DOM.makeSpan(div).textContent = ")";
        link.addEventListener("click", () => main?.showProgramPosition(runFile.file, range));
    });

    return outerDiv;
}
