/**
 * Console (REPL) for python: statements executed while no program runs, through the whole stack (PythonRepl,
 * Interpreter, PythonRuntime, PythonEngine in process). Statements in a paused program can't be tested here (pyodide
 * runs in mode "basic", see PythonTestHarness.ts); request "execute" of ide_inspect.py is tested in
 * src/test/python/ConsoleTest.py.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { ReplReturnValue } from "../compiler/common/repl/ReplReturnValue";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { PythonRepl } from "../compiler/python/repl/PythonRepl";
import { PythonConsoleValue } from "../compiler/python/repl/PythonReplValuePresenter";
import { getHost } from "./PythonTestHarness";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

const TIMEOUT_MS = 30_000;

class ConsoleTest {

    interpreter: Interpreter;
    printManager = new StoreOutputPrintManager();
    repl: PythonRepl;
    compiler = new PythonCompiler();
    files: CompilerFile[];

    /**
     * @param files the first one is the program's start file
     */
    constructor(files: Record<string, string>) {
        this.files = Object.entries(files).map(([name, text]) => {
            const file = new CompilerFile(name);
            file.setText(text);
            return file;
        });
        this.compiler.setFiles(this.files);
        this.interpreter = new Interpreter(this.printManager);
        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => undefined,
            getBottomDiv: () => undefined,
            getDebugger: () => undefined,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.repl = new PythonRepl(main, this.compiler);
        this.interpreter.setExecutable(this.compiler.compileIfDirty());
    }

    runProgram() {
        this.interpreter.start(<any>this.files[0]);
        this.interpreter.runREPLSynchronously();
    }

    execute(statement: string): Promise<ReplReturnValue> {
        return this.repl.executeAsync(statement, true);
    }

    async text(statement: string): Promise<string | undefined> {
        const result = await this.execute(statement);
        expect(result?.errors, statement).toBeUndefined();
        return result?.text;
    }

    async error(statement: string): Promise<string | undefined> {
        const result = await this.execute(statement);
        expect(result?.value).toBeUndefined();
        return result?.errors?.[0]?.message;
    }

    async children(value: any): Promise<string[]> {
        const presenter = this.repl.valuePresenter;
        expect(presenter.hasChildren(value)).toBe(true);
        return (await presenter.getChildren(value)).map(child => (child.identifier ? child.identifier + " = " : "") + presenter.render(child.value));
    }
}

async function consoleTest(files: Record<string, string>): Promise<ConsoleTest> {
    await getHost();
    return new ConsoleTest(files);
}

describe("python console", () => {

    test("continues with the variables of the program", async () => {
        const t = await consoleTest({ "main.py": "x = 21\nnames = ['anna', 'bert']\n" });
        t.runProgram();
        expect(await t.text("x * 2")).toBe("42");

        const result = await t.execute("names");
        expect(result?.text).toBe("['anna', 'bert']");
        expect(result?.value).toBeInstanceOf(PythonConsoleValue);
        expect(await t.children(result!.value)).toEqual(["[0] = 'anna'", "[1] = 'bert'"]);

        // after the statement, the interpreter is stopped again, the debugger view shows the console's namespace
        expect(t.interpreter.scheduler.state).toBe(SchedulerState.stopped);
        expect(t.repl.state).toBe("standalone");
    }, TIMEOUT_MS);

    test("statements without value, output and input", async () => {
        const t = await consoleTest({ "main.py": "x = 21\n" });
        t.runProgram();
        expect(await t.text("y = x + 1")).toBeUndefined();
        expect(await t.text("y")).toBe("22");
        expect(await t.text("for i in range(3): y += i")).toBeUndefined();
        expect(await t.text("y")).toBe("25");
        // None isn't shown (as in python's interactive mode)
        expect(await t.text("None")).toBeUndefined();

        t.printManager.clear();
        expect(await t.text("print('hello')")).toBeUndefined();
        expect(t.printManager.output).toBe("hello\n");

        (await getHost()).engine!.inputQueue = ["Tom"];
        expect(await t.text("name = input()\nname.upper()")).toBe("'TOM'");
    }, TIMEOUT_MS);

    test("errors", async () => {
        const t = await consoleTest({ "main.py": "def divide(a, b):\n    return a // b\n" });
        t.runProgram();
        expect(await t.error("1 / 0")).toBe("ZeroDivisionError: division by zero");
        expect(await t.error("unknown")).toBe("NameError: name 'unknown' is not defined");
        expect(await t.error("1 +")).toMatch(/^SyntaxError: /);

        // an error inside the program's files is printed with its traceback
        t.printManager.clear();
        expect(await t.error("divide(1, 0)")).toMatch(/^ZeroDivisionError: /);
        expect(t.printManager.output).toContain('File "main.py", line 2, in divide');

        // the console still works afterwards
        expect(await t.text("divide(7, 2)")).toBe("3");
        expect(t.interpreter.scheduler.state).toBe(SchedulerState.stopped);
    }, TIMEOUT_MS);

    test("namespace: replaced by program runs, discarded by the stop button", async () => {
        const t = await consoleTest({ "main.py": "x = 1\n" });
        expect(await t.error("x")).toBe("NameError: name 'x' is not defined");
        expect(await t.text("z = 5\nz")).toBe("5");

        t.runProgram();
        expect(await t.text("x")).toBe("1");
        expect(await t.error("z")).toBe("NameError: name 'z' is not defined");

        const result = await t.execute("[x]");
        expect(t.repl.valuePresenter.hasChildren(result!.value)).toBe(true);
        // stop button after console statements
        t.repl.init(undefined);
        expect(t.repl.state).toBe("none");
        expect(await t.error("x")).toBe("NameError: name 'x' is not defined");
        // values of a discarded namespace can't be expanded any more
        expect(t.repl.valuePresenter.hasChildren(result!.value)).toBe(false);
    }, TIMEOUT_MS);

    test("files of the project", async () => {
        const t = await consoleTest({
            "main.py": "with open('out.txt', 'w') as f:\n    f.write('written by the program')\n",
            "helper.py": "def double(a):\n    return 2 * a\n",
            "data.txt": "data"
        });
        t.runProgram();
        expect(await t.text("from helper import double\ndouble(4)")).toBe("8");
        // the console sees files the program has written
        expect(await t.text("open('out.txt').read()")).toBe("'written by the program'");
        expect(await t.text("open('data.txt').read()")).toBe("'data'");
    }, TIMEOUT_MS);

    test("objects and requests for the console's namespace", async () => {
        const t = await consoleTest({
            "main.py": "class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\np = Point(1, 2)\ncount = 3\n"
        });
        t.runProgram();
        const result = await t.execute("p");
        expect(result?.text).toBe("Point(x=1, y=2)");
        expect(await t.children(result!.value)).toEqual(["x = 1", "y = 2"]);

        // the debugger view shows the variables of the console's namespace
        const frame = await t.repl.requestDebugInfo({ kind: "frame", frame: 0 });
        const count = frame?.variables?.find(v => v.name == "count");
        expect(count?.value).toBe("3");
        expect((await t.repl.requestDebugInfo({ kind: "evaluate", expression: "count + p.x", frame: 0 }))?.variables?.[0].value).toBe("4");
        expect(await t.repl.requestDebugInfo({ kind: "set", edit: count!.edit!, expression: "10", frame: 0 })).toEqual({ id: expect.any(Number) });
        expect(await t.text("count")).toBe("10");

        // such requests can't wait for input
        const response = await t.repl.requestDebugInfo({ kind: "evaluate", expression: "input()", frame: 0 });
        expect(response?.error).toMatch(/^EOFError/);
    }, TIMEOUT_MS);

    test("statements while a program runs", async () => {
        const t = await consoleTest({ "main.py": "x = 1\n" });
        t.interpreter.setState(SchedulerState.running);
        expect(await t.error("x")).toMatch(/program is running|Programm läuft/);
        t.interpreter.setState(SchedulerState.stopped);
    }, TIMEOUT_MS);

});
