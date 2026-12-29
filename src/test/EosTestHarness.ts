/**
 * Test harness for src/test/eos/*.eos: each file is a vitest test file of its own (plugin eosTestFilePlugin in
 * vitest.config.ts). The comments of the programs say what is expected:
 *
 *     //:: title             beginning of a test
 *     //> text               the program prints this line (one comment for each line of the output)
 *     //< text               the user enters this text (one comment for each call of eingabe)
 *     a := 1.5  //! id id    the compiler reports these errors and warnings in this line (and no others)
 *     a := b/0  //!! text    the program ends in this line with a runtime error whose message contains text
 *
 * As in JavaTestHarness.ts, each program runs with fine and with fused steps.
 */
import { expect, test } from "vitest";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import type { IInputManager } from "../compiler/common/interpreter/IInputManager";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosRuntime } from "../compiler/eos/runtime/EosRuntime";
import type { EosScene } from "../compiler/eos/runtime/EosScene";
import { getRunProtocol, runWithChecks, type RunProtocol } from "./InterpreterChecks";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

/** Gives the prepared answers, but not before the program waits for them. */
class PreparedInput {

    errors: string[] = [];
    #callback?: (value: any) => void;

    constructor(private answers: string[]) {
    }

    inputManager = <IInputManager><any>{
        readInput: (question: string, defaultValue: string | undefined, validator: (input: string) => { convertedValue: any, errorMessage?: string },
            callback: (value: any) => void) => {
            this.#callback = () => {
                let answer: string | undefined;
                while ((answer = this.answers.shift()) !== undefined) {
                    const { convertedValue, errorMessage } = validator(answer);
                    if (!errorMessage) return callback(convertedValue);
                    this.errors.push(errorMessage);
                }
            };
        },
        hide: () => { },
        isWaitingForInput: () => !!this.#callback
    };

    /** @returns Did the program wait for an answer? */
    answer(): boolean {
        const callback = this.#callback;
        this.#callback = undefined;
        if (!callback || this.answers.length == 0) return false;
        callback(undefined);
        return true;
    }
}

export type EosRun = RunProtocol & { scene: EosScene, errorMessage?: string, errorLine?: number, errorsOfCode: string[] };

export function compileEos(source: string) {
    const file = new CompilerFile("test.eos");
    file.setText(source);
    const compiler = new EosCompiler();
    compiler.setFiles([file]);
    const executable = compiler.compileIfDirty()!;
    return { executable, module: compiler.findModuleByFile(file)! };
}

/**
 * @param maxSteps for programs which don't end; undefined: no limit
 */
export function runEos({ executable }: ReturnType<typeof compileEos>, withFusedSteps: boolean = true, answers: string[] = [], maxSteps?: number): EosRun {
    const input = new PreparedInput([...answers]);
    const printManager = new StoreOutputPrintManager();
    const interpreter = new Interpreter({ printManager, inputManager: input.inputManager });
    interpreter.stepFusionOptions = { enabled: withFusedSteps, onlyWithSingleReadyThread: true };
    interpreter.setExecutable(executable);
    const errorsOfCode = runWithChecks(executable, withFusedSteps, () => {
        if (maxSteps !== undefined) {
            interpreter.start();
            for (let steps = 0; steps < maxSteps && interpreter.scheduler.run(100).moreToDo;) steps += 100;
            return;
        }
        interpreter.runMainProgramSynchronously();
        while (input.answer()) interpreter.runSynchronously();
    });

    return {
        ...getRunProtocol(interpreter, printManager.output), errorsOfCode, scene: EosRuntime.of(interpreter).scene,
        errorMessage: interpreter.exception?.message, errorLine: interpreter.exception?.stacktrace?.[0]?.range?.startLineNumber
    };
}

type Expected = { output: string[], input: string[], messages: string[], runtimeError?: { line: number, text: string } };

function getExpected(lines: string[], lineOffset: number): Expected {
    const expected: Expected = { output: [], input: [], messages: [] };
    lines.forEach((line, i) => {
        const [, kind, text] = /\/\/(!!|!|>|<) ?(.*)$/.exec(line) ?? [];
        const lineNumber = i + 1 + lineOffset;
        if (kind == ">") expected.output.push(text);
        else if (kind == "<") expected.input.push(text);
        else if (kind == "!") expected.messages.push(...text.trim().split(/\s+/).map(id => `line ${lineNumber}: ${id}`));
        else if (kind == "!!") expected.runtimeError = { line: lineNumber, text: text.trim() };
    });
    return expected;
}

export function runEosTestFile(source: string) {
    const lines = source.replace(/\r\n/g, "\n").split("\n");
    const starts = lines.flatMap((line, i) => line.startsWith("//:: ") ? [i] : []);

    starts.forEach((start, index) => {
        const linesOfTest = lines.slice(start, starts[index + 1]);

        test(lines[start].substring(5), () => {
            const expected = getExpected(linesOfTest, start);
            const compiled = compileEos(linesOfTest.join("\n"));
            const messages = compiled.module.errors.map(e => ({ text: `line ${e.range.startLineNumber + start}: ${e.id}`, ...e }));
            expect(messages.map(m => m.text).sort(), messages.map(m => `${m.text}: ${m.message}`).join("\n")).toEqual(expected.messages.sort());
            if (compiled.module.hasErrors()) return;

            const [fine, fused] = [false, true].map(withFusedSteps => runEos(compiled, withFusedSteps, expected.input));

            for (const run of [fine, fused]) {
                expect(run.errorsOfCode).toEqual([]);
                if (expected.runtimeError) {
                    expect(run.errorMessage).toContain(expected.runtimeError.text);
                    expect(run.errorLine! + start).toBe(expected.runtimeError.line);
                } else {
                    expect(run.errorMessage).toBeUndefined();
                }
                expect(run.output.replace(/\n$/, "").split("\n")).toEqual(expected.output.length > 0 ? expected.output : [""]);
            }
            expect({ output: fused.output, steps: fused.steps, exception: fused.exception })
                .toEqual({ output: fine.output, steps: fine.steps, exception: fine.exception });
        });
    });
}
