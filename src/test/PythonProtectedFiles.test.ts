/**
 * Write- and read-protected files of students in python programs (see GUIFile.isHiddenFromUser): hidden files are part
 * of the program, but neither stack traces nor the library system show their text. In process, mode "basic" (see
 * PythonTestHarness.ts).
 */
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { TestCase, TestNode, TestResult } from "../compiler/common/testrunner/TestFramework";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { PythonLibraryManager } from "../compiler/python/libraries/PythonLibraryManager";
import type { FromEngine, ProgramError } from "../compiler/python/runtime/PythonProtocol";
import { PytestTestFramework } from "../compiler/python/testrunner/PytestTestFramework";
import { getHost } from "./PythonTestHarness";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

const TIMEOUT_MS = 60_000;

class ProtectedFile extends CompilerFile {
    constructor(name: string, text: string, private protection: "w" | "r") {
        super(name);
        this.setText(text);
    }
    isHiddenFromUser(): boolean { return this.protection == "r"; }
    isProtectedFromUser(): boolean { return true; }
}

function normalFile(name: string, text: string): CompilerFile {
    const file = new CompilerFile(name);
    file.setText(text);
    return file;
}

async function run(files: CompilerFile[]): Promise<{ stdout: string, stderr: string, error: ProgramError | null }> {
    const host = await getHost();
    const compiler = new PythonCompiler();
    compiler.setFiles(files);
    await host.engine!.loadImportedPackages(files.map(f => ({ path: f.name, text: f.getText() })), PythonLibraryManager.getLibraryModules());
    const result = { stdout: "", stderr: "", error: <ProgramError | null>null };
    const listener = (message: FromEngine) => {
        if (message.type == "stdout") result.stdout += message.text;
        if (message.type == "stderr") result.stderr += message.text;
        if (message.type == "done") result.error = message.error;
    };
    host.addListener(listener);
    try {
        const interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
        interpreter.setExecutable(compiler.compileIfDirty());
        interpreter.start(<any>files[0]);
        interpreter.runSynchronously();
    } finally {
        host.removeListener(listener);
    }
    return result;
}

const HIDDEN_MODULE = `def check(value):
    secret_solution = 42
    if value != secret_solution:
        raise ValueError("wrong")
`;

describe("protected files in python programs", () => {

    test("stack traces contain no source lines of hidden files", async () => {
        const files = [
            normalFile("main.py", `import traceback
from hidden import check
try:
    check(1)
except ValueError:
    traceback.print_exc()
check(2)
`), new ProtectedFile("hidden.py", HIDDEN_MODULE, "r")];
        const result = await run(files);
        expect(result.stderr).toContain("ValueError: wrong");
        expect(result.stderr).toContain("check(1)");
        expect(result.stderr).not.toContain("raise ValueError");
        expect(result.error?.message).toBe("wrong");
        expect(result.error?.traceback).toContain("check(2)");
        expect(result.error?.traceback).toContain("hidden.py");
        expect(result.error?.traceback).not.toContain("raise ValueError");

        // as soon as the file isn't hidden any more, its lines are shown again
        const visible = await run([files[0], normalFile("hidden.py", HIDDEN_MODULE)]);
        expect(visible.error?.traceback).toContain("raise ValueError");
    }, TIMEOUT_MS);

    test("library system: hidden files don't exist, protected files can't be changed", async () => {
        const result = await run([
            normalFile("main.py", `from system import Files
for action in (lambda: Files.read("hidden.txt"), lambda: Files.write("task.txt", "x"), lambda: Files.append("task.txt", "x")):
    try:
        action()
    except Exception as e:
        print(type(e).__name__, "hidden.txt'." in str(e), str(e).count("hidden.txt"))
print(Files.read("task.txt"))
Files.write("own.txt", "b")
print(Files.read("own.txt"))
`), new ProtectedFile("hidden.txt", "secret", "r"), new ProtectedFile("task.txt", "task", "w"), normalFile("own.txt", "a")]);
        expect(result.error).toBeNull();
        expect(result.stdout).toBe("FileNotFoundError True 1\nPermissionError False 0\nPermissionError False 0\ntask\nb\n");
    }, TIMEOUT_MS);

    test("failures of hidden tests: file name without line and link", async () => {
        const files = [
            normalFile("rechner.py", "def add(a, b):\n    return a - b\n\ndef fail():\n    return 1 / 0\n"),
            new ProtectedFile("tests.py", "from rechner import add, fail\n\ndef test_add():\n    assert add(1, 2) == 3\n\ndef test_fail():\n    fail()\n", "r")];
        const compiler = new PythonCompiler();
        compiler.setFiles(files);
        const interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
        const main = <IMain><unknown>{ getInterpreter: () => interpreter, showProgramPosition: () => { } };
        const framework = new PytestTestFramework(main, compiler);
        interpreter.setExecutable(compiler.compileIfDirty());

        const host = await getHost();
        await host.engine!.loadImportedPackages(files.map(f => ({ path: f.name, text: f.getText() })), PythonLibraryManager.getLibraryModules(), true);

        const tests: TestCase[] = [];
        const visit = (node: TestNode) => node.kind == "test" ? tests.push(node) : node.children.forEach(visit);
        (await framework.findTests(interpreter.executable!)).forEach(visit);
        const results: Map<string, TestResult> = new Map();
        await framework.runTests(tests, { testStarted: () => { }, testFinished: (test, result) => { results.set(test.identifier, result) } });

        const assertion = results.get("test_add")!.failures[0];
        expect(assertion.textContent).toContain("(tests.py)");
        expect(assertion.querySelector(".jo_junitExpected")!.textContent).toBe("3");
        expect(assertion.querySelector(".jo_junitActual")!.textContent).toBe("-1");
        expect(assertion.querySelector(".jo_junitLink")).toBeNull();

        const exception = results.get("test_fail")!.failures[0];
        expect(Array.from(exception.querySelectorAll(".jo_stacktraceLink")).map(link => link.textContent)).toEqual([expect.stringContaining("rechner.py")]);
        expect(exception.textContent).toContain("(tests.py)");
    }, TIMEOUT_MS);

});
