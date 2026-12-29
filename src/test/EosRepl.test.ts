/**
 * Console (REPL) for EOS: statements executed while a program is paused (at its current position), after its end (with its
 * variables and methods) and without program. See also JavaRepl.test.ts.
 */
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { EosCompiler } from "../compiler/eos/EosCompiler";
import { EosRepl } from "../compiler/eos/repl/EosRepl";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

class ConsoleTest {

    printManager = new StoreOutputPrintManager();
    interpreter = new Interpreter({ printManager: this.printManager });
    compiler = new EosCompiler();
    file = new CompilerFile("Test.eos");
    repl: EosRepl;

    constructor(program: string) {
        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => ({ getCurrentlyEditedModule: () => this.compiler.findModuleByFile(this.file) }),
            getBottomDiv: () => undefined,
            getDebugger: () => undefined,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.compiler.eventManager.on("compilationFinishedWithNewExecutable", executable => this.interpreter.setExecutable(executable));
        this.repl = new EosRepl(main, this.compiler);
        this.edit(program);
    }

    edit(program: string) {
        this.file.setText(program);
        this.compiler.setFiles([this.file]);
        this.compiler.setFileDirty(this.file);
        this.compiler.compileIfDirty();
        expect(this.compiler.findModuleByFile(this.file)!.errors.map(e => e.message)).toEqual([]);
    }

    /** @param breakpointLine undefined: until its end */
    run(breakpointLine?: number): this {
        if (breakpointLine) this.compiler.findModuleByFile(this.file)!.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        this.interpreter.start();
        this.interpreter.runSynchronously();
        expect(this.interpreter.state).toBe(breakpointLine ? SchedulerState.paused : SchedulerState.stopped);
        return this;
    }

    /** What the console shows for the statement */
    async enter(statement: string): Promise<string | undefined> {
        // the console checks the statement while it is typed
        for (let length = 1; length <= statement.length; length++) this.repl.checkStatement(statement.substring(0, length));

        const result = await this.repl.executeAsync(statement, true);
        const error = result?.errors?.find(e => e.level == "error");
        return error ? "error " + error.id : this.repl.returnValueToConsoleText(result);
    }

    async enterAll(...statements: string[]): Promise<(string | undefined)[]> {
        const results: (string | undefined)[] = [];
        for (const statement of statements) results.push(await this.enter(statement));
        return results;
    }
}

const PROGRAM = `r: Rechteck
j: Integer
q: Real
j := 3
q := quadrat(2.5)
ausgabe('q = ' + q)

methode quadrat(x: Real): Real
   h: Real
   h := x*x
   return h
ende`;

describe("EOS console in a paused program", () => {

    test("variables of method and program", async () => {
        const t = new ConsoleTest(PROGRAM).run(11);
        expect(await t.enterAll("h", "x*2", "j", "quadrat(3)", "'a' + j", "x > 2")).toEqual(["6.25", "5", "3", "9", '"a3"', "wahr"]);
        await t.enter("h := 5");
        t.run();
        expect(t.printManager.output).toContain("q = 5");
    });

    test("loops", async () => {
        const t = new ConsoleTest(PROGRAM).run(11);
        expect(await t.enterAll("wiederhole 2 mal j := j + 10 *wiederhole", "j")).toEqual([undefined, "23"]);
        expect(await t.enterAll("wiederhole 2 mal wiederhole 3 mal h := h + 1 *wiederhole *wiederhole", "h")).toEqual([undefined, "12.25"]);
        t.run();
        expect(t.printManager.output).toContain("q = 12.25");
    });

    test("no declarations", async () => {
        const t = new ConsoleTest(PROGRAM).run(11);
        expect(await t.enter("z: Integer")).toMatch(/^error /);
        expect(await t.enter("foo")).toMatch(/^error /);
    });
});

/** e.g. a method with a var parameter gets a reference to the variable of the paused method */
const PROGRAM_WITH_VAR_PARAMETER = `a: Integer
test()
methode test()
   b: Integer
   b := 1
   ausgabe('b = ' + b)
ende
methode plus(var x: Integer)
   x := x + 1
ende`;

test("EOS console: local variable of a paused method as argument for a var parameter", async () => {
    const t = new ConsoleTest(PROGRAM_WITH_VAR_PARAMETER).run(6);
    expect(await t.enterAll("plus(b)", "b", "plus(a)", "plus(a)", "a")).toEqual([undefined, "2", undefined, undefined, "2"]);
    t.run();
    expect(t.printManager.output).toContain("b = 2");
});

describe("EOS console without running program", () => {

    test("variables, methods and figures of the finished program", async () => {
        const t = new ConsoleTest(PROGRAM).run();
        expect(await t.enterAll("j", "q", "quadrat(4)")).toEqual(["3", "6.25", "16"]);
        await t.enterAll("r.verschieben(100, 50)", "j := j + 1");
        expect(await t.enterAll("r.links", "j", "r")).toEqual(["90", "4", "Rechteck (links: 90, oben: 60, rechts: 110, unten: 40)"]);
    });

    test("variables of the console", async () => {
        const t = new ConsoleTest(PROGRAM).run();
        await t.enterAll("z: Integer", "k: Kreis", "z := j * 2", "k.radius := z");
        expect(await t.enterAll("z", "k.radius", "wiederhole z mal z := z - 1 *wiederhole", "z")).toEqual(["6", "6", undefined, "0"]);
    });

    test("a program which hasn't been started", async () => {
        const t = new ConsoleTest(PROGRAM);
        expect(await t.enterAll("a: Real", "a := quadrat(3)", "a")).toEqual([undefined, undefined, "9"]);
    });

    test("editing or starting the program resets the console", async () => {
        const t = new ConsoleTest(PROGRAM).run();
        await t.enterAll("z: Integer", "z := 5", "j := 77");
        t.edit(PROGRAM + "\n");
        expect(await t.enter("z")).toMatch(/^error /);
        t.run();
        expect(await t.enter("j")).toBe("3");
    });

    test("statement ends with an error", async () => {
        const t = new ConsoleTest(PROGRAM).run();
        await t.enter("j := j / 0");
        expect(await t.enterAll("j", "j := 8", "j")).toEqual(["3", undefined, "8"]);
    });
});
