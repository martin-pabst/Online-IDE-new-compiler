/**
 * Python test runner through the whole stack: PytestTestFramework finds the tests statically and runs them with
 * pytest (ide_pytest.py) via Interpreter, PythonRuntime and PythonEngine (in process, mode "basic", see
 * PythonTestHarness.ts). Checks what the test runner gets: which tests started, passed, failed and the texts of
 * their failures.
 */
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { TestCase, TestNode, TestResult } from "../compiler/common/testrunner/TestFramework";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { PythonLibraryManager } from "../compiler/python/libraries/PythonLibraryManager";
import { PytestTestFramework } from "../compiler/python/testrunner/PytestTestFramework";
import type { PythonTestCase } from "../compiler/python/testrunner/PythonTestFinder";
import { getHost } from "./PythonTestHarness";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

const TIMEOUT_MS = 60_000;

class FrameworkTest {

    interpreter: Interpreter;
    printManager = new StoreOutputPrintManager();
    compiler = new PythonCompiler();
    framework: PytestTestFramework;
    files: CompilerFile[];
    /** node id -> description of the result (see #describe) */
    results: Map<string, string> = new Map();
    events: string[] = [];

    constructor(files: Record<string, string>) {
        this.files = Object.entries(files).map(([name, text]) => {
            const file = new CompilerFile(name);
            file.setText(text);
            return file;
        });
        this.compiler.setFiles(this.files);
        this.interpreter = new Interpreter({ printManager: this.printManager });
        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            showProgramPosition: () => { }
        };
        this.framework = new PytestTestFramework(main, this.compiler);
        this.interpreter.setExecutable(this.compiler.compileIfDirty());
    }

    async tests(): Promise<PythonTestCase[]> {
        const tests: PythonTestCase[] = [];
        const visit = (node: TestNode) => node.kind == "test" ? tests.push(<PythonTestCase>node) : node.children.forEach(visit);
        (await this.framework.findTests(this.interpreter.executable!)).forEach(visit);
        return tests;
    }

    async run(tests?: TestCase[]) {
        const host = await getHost();
        // runs in process are synchronous, they can't load libraries (see PythonTestHarness.ts)
        await host.engine!.loadImportedPackages(this.files.map(f => ({ path: f.name, text: f.getText() })),
            PythonLibraryManager.getLibraryModules(), true);
        this.results.clear();
        this.events = [];
        await this.framework.runTests(tests ?? await this.tests(), {
            testStarted: (test) => this.events.push("started " + (<PythonTestCase>test).nodeId),
            testFinished: (test, result) => {
                this.events.push("finished " + (<PythonTestCase>test).nodeId);
                this.results.set((<PythonTestCase>test).nodeId, FrameworkTest.#describe(result));
            }
        });
    }

    /**
     * "passed" or the failures' texts: "error | details | expected | actual" for assertions, "heading | exception |
     * links" for exceptions; notes are appended after "note:"
     */
    static #describe(result: TestResult): string {
        const text = (element: Element, selector: string) =>
            Array.from(element.querySelectorAll(selector)).map(e => e.textContent!.trim()).join(", ");
        const parts = result.failures.map(failure => {
            if (failure.querySelector(".jo_junitDetails")) {
                return [text(failure, ".jo_junitError"), text(failure, ".jo_junitDetails"),
                text(failure, ".jo_junitExpected"), text(failure, ".jo_junitActual")].join(" | ");
            }
            return [text(failure, ".jo_junitError"), text(failure, ".jo_exceptionPrinter_heading"),
            text(failure, ".jo_stacktraceLink")].filter(t => t).join(" | ");
        });
        const notes = (result.notes ?? []).map(note => "note: " + note.textContent!.trim());
        return parts.length == 0 ? ["passed", ...notes].join(", ") : [...parts, ...notes].join(" || ");
    }
}

describe("python test runner (pytest)", () => {

    test("results of pytest and unittest tests", async () => {
        const t = new FrameworkTest({
            "rechner.py": "def add(a, b):\n    return a + b\n",
            "tests.py": `import unittest
import pytest
from rechner import add

def test_add():
    print("output of test_add")
    assert add(1, 2) == 3

def test_add_fails():
    assert add(1, 2) == 4

class TestKlasse:
    def test_error(self):
        add(1, "a")

class RechnerTest(unittest.TestCase):
    def test_equal(self):
        self.assertEqual(add(1, 1), 3)

    @unittest.skip("later")
    def test_skipped(self):
        pass

@pytest.mark.parametrize("a, b, c", [(1, 2, 3), (2, 2, 5)])
def test_parameters(a, b, c):
    assert add(a, b) == c

class TestWithConstructor:
    def __init__(self):
        pass
`
        });
        await t.run();

        expect(t.results.get("tests.py::test_add")).toBe("passed");
        expect(t.printManager.output).toContain("output of test_add");

        const fails = t.results.get("tests.py::test_add_fails")!;
        expect(fails).toMatch(/^assert .* \(.* 10\): \| assert 3 == 4\n \+  where 3 = add\(1, 2\) \| 4 \| 3$/);

        const error = t.results.get("tests.py::TestKlasse::test_error")!;
        expect(error).toContain("TypeError");
        // links to the lines of the traceback (innermost first)
        expect(error).toMatch(/rechner\.py.* 2, .*tests\.py.* 14$/);

        expect(t.results.get("tests.py::RechnerTest::test_equal")).toMatch(/^assertEqual .* 18\): \| 2 != 3 \| 3 \| 2$/);
        expect(t.results.get("tests.py::RechnerTest::test_skipped")).toMatch(/^passed, note: .*later$/);

        // one test with two parameter sets, one of them fails
        expect(t.results.get("tests.py::test_parameters")).toMatch(/^assert .*2-2-5.* \| assert 4 == 5\n.*where 4 = add\(2, 2\) \| 5 \| 4$/);

        expect(t.interpreter.state).toBe(SchedulerState.stopped);
    }, TIMEOUT_MS);

    test("each test is reported (started, then finished); a broken file doesn't stop the others", async () => {
        const t = new FrameworkTest({
            "a.py": "def test_a():\n    pass\n\ndef test_b():\n    assert False\n",
            "broken.py": "import does_not_exist\n\ndef test_c():\n    pass\n",
            "syntax.py": "def test_d():\n    pass\n\nx = (1,\n",
        });
        const tests = await t.tests();
        expect(tests.map(test => test.nodeId)).toEqual(["a.py::test_a", "a.py::test_b", "broken.py::test_c", "syntax.py::test_d"]);
        await t.run(tests);

        expect(t.events).toEqual(["started a.py::test_a", "finished a.py::test_a", "started a.py::test_b", "finished a.py::test_b",
            "started broken.py::test_c", "finished broken.py::test_c", "started syntax.py::test_d", "finished syntax.py::test_d"]);
        expect(t.results.get("a.py::test_a")).toBe("passed");
        expect(t.results.get("broken.py::test_c")).toMatch(/broken\.py.* \| ModuleNotFoundError: No module named 'does_not_exist' \| .*broken\.py.* 1$/);
        expect(t.results.get("syntax.py::test_d")).toMatch(/syntax\.py.* \| SyntaxError: /);
    }, TIMEOUT_MS);

    test("only the given tests run; changed code is run anew", async () => {
        const t = new FrameworkTest({
            "tests.py": "def value():\n    return 1\n\ndef test_one():\n    assert value() == 1\n\ndef test_two():\n    print('two')\n",
        });
        const tests = await t.tests();
        await t.run([tests[0]]);
        expect(Array.from(t.results.keys())).toEqual(["tests.py::test_one"]);
        expect(t.results.get("tests.py::test_one")).toBe("passed");
        expect(t.printManager.output).not.toContain("two");

        t.files[0].setText(t.files[0].getText().replace("return 1", "return 2"));
        await t.run([tests[0]]);
        expect(t.results.get("tests.py::test_one")).toMatch(/assert 2 == 1/);
    }, TIMEOUT_MS);

});
