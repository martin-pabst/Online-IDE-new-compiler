/**
 * Test harness for the Java test files in src/test/java/*.java.
 *
 * vitest treats every .java file there as a test file of its own (see "include" in vitest.config.ts):
 * the plugin javaTestFilePlugin in vitest.config.ts transforms each .java file into a small module
 * that calls runJavaTestFile(source, fileName). Therefore vitest runs the .java files in parallel
 * workers and reports each of them separately.
 */
import chalk from "chalk";
import { test } from "vitest";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { getLine, getLineNumber, threeDez } from "../tools/StringTools";
import { ViteTestAssertions } from "./ViteTestAssertions";
import { JavaLibraryManager } from "../compiler/java/runtime/JavaLibraryManager";
import { JavaRuntime } from "../compiler/java/runtime/JavaRuntime";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";
import type { Error as CompilerError } from "../compiler/common/Error";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { getRunProtocol, runWithChecks, type RunProtocol } from "./InterpreterChecks";
import type { CompilerUserLibrary } from "../compiler/common/module/CompilerUserLibrary";

/**
 * Splits the content of a .java test file at the /**:: markers and registers one vitest test per block.
 */
export function runJavaTestFile(sourcecode: string, file: string) {
    test1(sourcecode, file);
}


/**
 * Expected compiler message (error or warning). line is relative to the /**:: line of the test (= line 1).
 */
type ExpectedMessage = { id: string, line?: number, found?: boolean }

type TestInfo = {
    expectedOutput?: string,
    expectedCompilationError?: ExpectedMessage,
    expectedCompilationErrors?: ExpectedMessage[],
    /**
     * If present (even as empty array), the test checks warnings too: every warning must be listed here
     * and every listed warning must occur. If absent, warnings are ignored.
     */
    expectedWarnings?: ExpectedMessage[],
    libraries?: string[]
}

/**
 * Marks the first expected message matching id and (if given) line as found (preferably one which hasn't been found
 * before).
 * @returns true if message was expected
 */
function markIfExpected(message: CompilerError, expectedMessages: ExpectedMessage[]): boolean {
    // expectations which haven't been found yet first: the same id may be expected several times on one line
    let matches = (expected: ExpectedMessage) => expected.id == message.id && (!expected.line || expected.line == message.range.startLineNumber);
    let expectedMessage = expectedMessages.find(expected => !expected.found && matches(expected)) ?? expectedMessages.find(matches);
    if (expectedMessage) expectedMessage.found = true;
    return !!expectedMessage;
}

function test1(sourcecode: string, file: string) {
    /**::
     * Test switch case with constant
     * {expectedOutput: "Here!", expectedError: { id: "id13", line: 10 }}
     */

    sourcecode = sourcecode.replace(/\r\n/g, "\n");
    let testBegin = sourcecode.indexOf("/**::");
    while (testBegin >= 0) {
        let lineOffset = getLineNumber(sourcecode, testBegin);
        let titleBegin = sourcecode.indexOf(" * ", testBegin) + 3;
        let titleEnd = sourcecode.indexOf("\n", titleBegin);

        // vitest shows the file name in front of the test name anyway
        let title = sourcecode.substring(titleBegin, titleEnd);

        let testEnd = sourcecode.indexOf("/**::", testBegin + 1);
        if (testEnd <= testBegin + 1) testEnd = sourcecode.length;

        let code = sourcecode.substring(testBegin, testEnd);

        let headerEnd = sourcecode.indexOf("*/", testBegin);

        let expectedOutput: string | undefined;
        let expectedErrors: ExpectedMessage[] = [];
        let expectedWarnings: ExpectedMessage[] | undefined;
        let libraries: string[] = [];

        let leftCurlyBraceIndex = sourcecode.indexOf("{", testBegin);
        if (leftCurlyBraceIndex >= 0 && leftCurlyBraceIndex < headerEnd) {
            let infoText = sourcecode.substring(leftCurlyBraceIndex, headerEnd);
            // infoText = infoText.replace(/\s*\s/g, "");

            let testInfo: TestInfo = JSON.parse(infoText);
            if (testInfo) {
                expectedOutput = testInfo.expectedOutput;
                if (testInfo.expectedCompilationError) expectedErrors.push(testInfo.expectedCompilationError);
                if (testInfo.expectedCompilationErrors) expectedErrors = expectedErrors.concat(testInfo.expectedCompilationErrors);
                if (testInfo.expectedWarnings) expectedWarnings = testInfo.expectedWarnings;
                if (testInfo.libraries) libraries = testInfo.libraries;
            }
        }

        compileAndTest(title, code, lineOffset, expectedOutput, expectedErrors, expectedWarnings, libraries);

        testBegin = sourcecode.indexOf("/**::", testBegin + 1);
    }



}

/**
 * A test block may consist of several files: a line
 *     //:: file Other.java
 * starts a further file of the workspace, a line
 *     //:: library mylib/Graph.java
 * starts a file of user library mylib (see CompilerUserLibrary). Lines before the first such line belong to the
 * first file of the workspace. Every file gets all lines of the block, the lines of other files replaced by empty
 * lines, so line numbers stay relative to the block.
 */
export function splitIntoFiles(program: string): { workspaceFiles: CompilerFile[], userLibraries: CompilerUserLibrary[] } {
    let lines = program.split("\n");
    let sections: { kind: "file" | "library", path: string }[] = [{ kind: "file", path: "" }];
    let owner: number[] = [];
    let current = 0;
    for (let line of lines) {
        let match = /^\s*\/\/::\s*(file|library)\s+(\S+)/.exec(line);
        if (match) {
            sections.push({ kind: <"file" | "library">match[1], path: match[2] });
            current = sections.length - 1;
            owner.push(-1);
        } else {
            owner.push(current);
        }
    }

    let workspaceFiles: CompilerFile[] = [];
    let libraryByName: Map<string, CompilerUserLibrary> = new Map();
    sections.forEach((section, index) => {
        let text = lines.map((line, i) => owner[i] == index ? line : "").join("\n");
        if (section.kind == "file") {
            if (index > 0 || text.trim() != "" || sections.length == 1) {
                let file = new CompilerFile(section.path);
                file.setText(text);
                workspaceFiles.push(file);
            }
            return;
        }
        let slash = section.path.indexOf("/");
        let libraryName = slash > 0 ? section.path.substring(0, slash) : section.path;
        let library = libraryByName.get(libraryName);
        if (!library) {
            library = { versionId: libraryByName.size + 1, name: libraryName, version: 1, files: [], systemLibraries: [] };
            libraryByName.set(libraryName, library);
        }
        let file = new CompilerFile(section.path);
        file.setText(text);
        library.files.push(file);
    });

    return { workspaceFiles, userLibraries: Array.from(libraryByName.values()) };
}

function compileAndTest(name: string, program: string, lineOffset: number,
    expectedOutput: string | undefined, expectedCompiliationErrors: ExpectedMessage[],
    expectedWarnings: ExpectedMessage[] | undefined, libraries: string[]) {

    test(name, async (context) => {
        let { workspaceFiles, userLibraries } = splitIntoFiles(program);

        let compiler = new JavaCompiler();

        let libManager = new JavaLibraryManager();
        libManager.addLibraries(...libraries);
        libManager.addLibrariesToCompiler(compiler);

        compiler.setUserLibraries(userLibraries);
        compiler.setFiles(workspaceFiles);
        let executable = await compiler.compileIfDirty();
        if (!executable) {
            return;
        }


        if (expectedWarnings) {
            let allWarnings = executable.getAllErrors().filter(error => error.level == "warning");
            let allNotExpectedWarnings = allWarnings.filter(warning => !markIfExpected(warning, expectedWarnings));

            if (allNotExpectedWarnings.length > 0) {
                console.log(chalk.red("Unexpected warnings ") + "in " + name);
                for (let warning of allNotExpectedWarnings) {
                    console.log(chalk.white("Line ") +
                        chalk.blue(warning.range.startLineNumber + lineOffset) +
                        chalk.gray("(relative: " + warning.range.startLineNumber + ")")
                        + chalk.white(", Column ") +
                        chalk.blue(warning.range.startColumn) + chalk.white(", id ") + chalk.blue(warning.id) +
                        chalk.white(": " + warning.message));
                    printCode(program, warning.range.startLineNumber, lineOffset);
                }
                //@ts-ignore
                context.task.fails = 1;
            }
        }

        let allErrors = executable.getAllErrors().filter(error => error.level == "error");

        let allNotExpectedErrors = allErrors.filter(error => !markIfExpected(error, expectedCompiliationErrors));

        if (allNotExpectedErrors.length > 0) {
            console.log(chalk.red("Compilation errors ") + "in " + name);
            for (let error of allNotExpectedErrors) {

                let expectedError = expectedCompiliationErrors.find(expectedError => expectedError.id == error.id && (!expectedError.line || expectedError.line == error.range.startLineNumber + lineOffset));
                if (expectedError) {
                    expectedError.found = true;
                } else {
                    console.log(chalk.white("Line ") +
                        chalk.blue(error.range.startLineNumber + lineOffset) +
                        chalk.gray("(relative: " + error.range.startLineNumber + ")")
                        + chalk.white(", Column ") +
                        chalk.blue(error.range.startColumn) + chalk.white(": " + error.message));
                    printCode(program, error.range.startLineNumber, lineOffset);
                }

            }

            //@ts-ignore
            context.task.fails = 1;

        } else if (allErrors.length == 0) {

            // The program runs twice. The results have to be the same, see src/compiler/common/interpreter/StepFuser.ts.
            const fineRun = runProgram(false);
            const fusedRun = runProgram(true);

            if (fineRun && fusedRun) {
                for (const key of ["output", "steps", "exception"] as const) {
                    if (fineRun[key] === fusedRun[key]) continue;
                    console.log(chalk.red("Test failed: ") + `Fused steps: ${key} is different` + chalk.gray(" (test beginning with line " + lineOffset + ")"));
                    console.log(chalk.gray("Details:     ") + "Fine steps: " + chalk.green(fineRun[key] + "") + " Fused steps: " + chalk.yellow(fusedRun[key] + ""));
                    //@ts-ignore
                    context.task.fails = 1;
                }
            }
        }

        /**
         * @returns undefined if the program hasn't ended, e.g. because it waits for something
         */
        function runProgram(withFusedSteps: boolean): RunProtocol | undefined {

            const mode = withFusedSteps ? " (fused steps)" : " (fine steps)";
            let printManager = new StoreOutputPrintManager();

            let interpreter = new Interpreter({ printManager: printManager });
            interpreter.stepFusionOptions = { enabled: withFusedSteps, onlyWithSingleReadyThread: true };
            interpreter.setExecutable(executable);

            if (!executable.isCompiledToJavascript) {
                //@ts-ignore
                context.task.fails = 1;
                return;
            }

            interpreter.attachAssertionObserver(new ViteTestAssertions(context, lineOffset));

            const errors = runWithChecks(executable, withFusedSteps, () => interpreter.runMainProgramSynchronously());
            for (const message of errors) {
                console.log(chalk.red("Test failed: ") + message + mode + chalk.gray(" (test beginning with line " + lineOffset + ")"));
                //@ts-ignore
                context.task.fails = 1;
            }

            if (interpreter.exception) {
                console.log(chalk.red("Test failed: ") + "Program terminated with uncaught exception" + mode + ": " +
                    chalk.yellow(interpreter.exception.message ?? "") + chalk.gray(" (test beginning with line " + lineOffset + ")"));
                //@ts-ignore
                context.task.fails = 1;
            }

            let codeNotReachedAssertions = JavaRuntime.of(interpreter).codeReachedAssertions.getUnreachedAssertions();
            if (codeNotReachedAssertions.length > 0) {
                console.log(chalk.red("Test failed: ") + "CodeReached-assertions not reached" + mode);

                for (let cnr of codeNotReachedAssertions) {
                    console.log(chalk.gray("Details:     ") + cnr.messageIfNotReached);
                    console.log(chalk.gray("Position:    ") + chalk.white("Line ") +
                        chalk.blue(cnr.range.startLineNumber + lineOffset) + chalk.white(", Column ") +
                        chalk.blue(cnr.range.startColumn) + chalk.white(": " + cnr.messageIfNotReached));
                    printCode(program, cnr.range.startLineNumber, lineOffset);
                }

                //@ts-ignore
                context.task.fails = 1;
            }

            if (expectedOutput) {
                let actualOutput = printManager.output; // printManager.output.replace(/\n/g, "\\n");
                if (expectedOutput != actualOutput) {
                    console.log(chalk.gray("Position:    ") + chalk.white("Test beginning with Line ") + chalk.blue(lineOffset));
                    console.log(chalk.red("Test failed: ") + "Output doesn't match expected output" + mode + ".");
                    console.log(chalk.gray("Details:     ") + "Expected: " + chalk.green(expectedOutput) + " Actual: " + chalk.yellow(actualOutput));
                    //@ts-ignore
                    context.task.fails = 1;
                }

            }

            return interpreter.state == SchedulerState.running ? undefined : getRunProtocol(interpreter, printManager.output);
        }

        reportMissingMessages("Expected Error", expectedCompiliationErrors);
        reportMissingMessages("Expected Warning", expectedWarnings ?? []);

        function reportMissingMessages(kind: string, expectedMessages: ExpectedMessage[]) {
            for (let expectedMessage of expectedMessages.filter(e => !e.found)) {
                let message = chalk.red(kind) + " with id " + chalk.blue(expectedMessage.id);
                if (expectedMessage.line) {
                    message += " on line " + chalk.blue(expectedMessage.line);
                    console.error(message);
                    printCode(program, expectedMessage.line, lineOffset);
                } else {
                    console.error(message);
                }
                //@ts-ignore
                context.task.fails = 1;
            }
        }

    });

    function printCode(code: string, errorLine: number, lineOffset: number) {

        for (let i = -4; i <= 2; i++) {
            let line = errorLine + i;
            if (i == 0) {
                console.log(chalk.blue(threeDez(line + lineOffset) + ": ") + chalk.italic.white(getLine(code, line)))
            } else {
                console.log(chalk.blue(threeDez(line + lineOffset) + ": ") + chalk.gray(getLine(code, line)))
            }
        }
    }



}