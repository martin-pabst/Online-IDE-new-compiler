/**
 * Static discovery of python tests (PythonTestScanner, PythonTestFinder): which tests the test runner shows (with
 * their pytest node ids and the lines of their start buttons), without running python.
 */
import { describe, expect, test } from "vitest";
import "../compiler/common/interpreter/Interpreter";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { TestNode } from "../compiler/common/testrunner/TestFramework";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { PythonTestCase, PythonTestFinder } from "../compiler/python/testrunner/PythonTestFinder";
import { scanPythonSource } from "../compiler/python/testrunner/PythonTestScanner";

/**
 * @returns the tests as lines "node id @ start button line" in tree order
 */
function findTests(files: Record<string, string>): string[] {
    const compilerFiles = Object.entries(files).map(([name, text]) => {
        const file = new CompilerFile(name);
        file.setText(text);
        return file;
    });
    const compiler = new PythonCompiler();
    compiler.setFiles(compilerFiles);
    const testFiles = compiler.getPythonRunFiles().map(f => ({ module: f.module!, path: f.path, displayPath: f.displayPath }));
    const lines: string[] = [];
    const visit = (node: TestNode) => {
        if (node.kind == "test") {
            lines.push(`${(<PythonTestCase>node).nodeId} @ ${node.startButtonLine ?? "-"}`);
        } else {
            node.children.forEach(visit);
        }
    }
    PythonTestFinder.find(testFiles, () => Promise.resolve({ failures: [] })).forEach(visit);
    return lines;
}

function groups(files: Record<string, string>): string[] {
    const compilerFiles = Object.entries(files).map(([name, text]) => {
        const file = new CompilerFile(name);
        file.setText(text);
        return file;
    });
    const compiler = new PythonCompiler();
    compiler.setFiles(compilerFiles);
    const testFiles = compiler.getPythonRunFiles().map(f => ({ module: f.module!, path: f.path, displayPath: f.displayPath }));
    const lines: string[] = [];
    const visit = (node: TestNode, depth: number) => {
        lines.push("  ".repeat(depth) + node.identifier + (node.startButtonLine ? ` @ ${node.startButtonLine}` : ""));
        if (node.kind == "group") node.children.forEach(child => visit(child, depth + 1));
    }
    PythonTestFinder.find(testFiles, () => Promise.resolve({ failures: [] })).forEach(node => visit(node, 0));
    return lines;
}

describe("python test discovery", () => {

    test("test functions, test classes and unittest classes", () => {
        expect(findTests({
            "tests.py": `import unittest

def add(a, b):
    return a + b

def test_add():
    assert add(1, 2) == 3

class TestAdd:
    def test_positive(self):
        assert add(1, 1) == 2

    def helper(self):
        pass

    @staticmethod
    def test_static():
        pass

class AddTest(unittest.TestCase):
    def test_negative(self):
        self.assertEqual(add(-1, -1), -2)

    async def test_async(self):
        pass

class NoTests:
    def test_ignored(self):
        pass
`
        })).toEqual([
            "tests.py::test_add @ 6",
            "tests.py::TestAdd::test_positive @ 10",
            "tests.py::TestAdd::test_static @ 17",
            "tests.py::AddTest::test_negative @ 21",
            "tests.py::AddTest::test_async @ 24",
        ]);
    });

    test("tree: file, classes, tests with start buttons", () => {
        expect(groups({
            "sub/test_x.py": "def test_a():\n    pass\n\nclass TestB:\n    def test_c(self):\n        pass\n"
        })).toEqual([
            "sub.test_x",
            "  test_a @ 1",
            "  TestB @ 4",
            "    test_c @ 5",
        ]);
    });

    test("aliases of unittest", () => {
        expect(findTests({
            "a.py": "import unittest as ut\nclass A(ut.TestCase):\n    def test_a(self): pass\n",
            "b.py": "from unittest import TestCase as TC\nclass B(TC):\n    def test_b(self): pass\n",
            "c.py": "from unittest import *\nclass C(TestCase):\n    def test_c(self): pass\n",
            "d.py": "import unittest.case\nclass D(unittest.case.TestCase):\n    def test_d(self): pass\n",
        })).toEqual(["a.py::A::test_a @ 3", "b.py::B::test_b @ 3", "c.py::C::test_c @ 3", "d.py::D::test_d @ 3"]);
    });

    test("base classes of the workspace: unittest, inherited test methods, constructors", () => {
        expect(findTests({
            "basis.py": `import unittest

class Basis(unittest.TestCase):
    def test_basis(self):
        pass

class WithInit:
    def __init__(self):
        pass
`,
            "tests.py": `from basis import Basis, WithInit
import basis

class Tests(Basis):
    def test_own(self):
        pass

class TestOverride(basis.Basis):
    def test_basis(self):
        pass

class TestInit(WithInit):
    def test_never(self):
        pass
`
        })).toEqual([
            "basis.py::Basis::test_basis @ 4",
            "tests.py::Tests::test_own @ 5",
            // inherited: no start button (the line belongs to Basis)
            "tests.py::Tests::test_basis @ -",
            "tests.py::TestOverride::test_basis @ 9",
        ]);
    });

    test("nested classes, __test__ = False, constructor, duplicate definitions", () => {
        expect(findTests({
            "tests.py": `class TestOuter:
    def test_a(self):
        pass

    class TestInner:
        def test_b(self):
            pass

class TestDisabled:
    __test__ = False
    def test_c(self):
        pass

class TestWithConstructor:
    def __init__(self):
        self.x = 1
    def test_d(self):
        pass

def test_twice():
    pass

def test_twice():
    pass
`
        })).toEqual([
            "tests.py::TestOuter::test_a @ 2",
            "tests.py::TestOuter::TestInner::test_b @ 6",
            "tests.py::test_twice @ 23",
        ]);
    });

    test("definitions in strings, functions and the main block don't count", () => {
        expect(findTests({
            "tests.py": `text = """
def test_in_string():
    pass
"""
other = 'def test_x(): pass'
value = f"{'}'}{text!r:>{10}} {"nested" + f'{1}'}"

def outer():
    def test_inner():
        pass
    class TestLocal:
        def test_local(self):
            pass

if __name__ == "__main__":
    def test_main():
        pass

def test_after_strings():
    x = (1,
         2)  # comment with def test_comment():
    y = 1 + \\
        2

@decorator(
    "arg"
)
def test_decorated():
    pass
`
        })).toEqual([
            "tests.py::test_after_strings @ 19",
            "tests.py::test_decorated @ 28",
        ]);
    });

    test("code being typed: an unclosed bracket doesn't hide the following definitions", () => {
        expect(findTests({
            "tests.py": "def test_a(\n\ndef test_b():\n    pass\n\nclass TestC:\n    def test_d(self:\n    def test_e(self):\n        pass\n"
        })).toEqual([
            "tests.py::test_a @ 1",
            "tests.py::test_b @ 3",
            "tests.py::TestC::test_d @ 7",
            "tests.py::TestC::test_e @ 8",
        ]);
    });

    test("conftest.py has no tests, files without suffix are imported as <name>.py", () => {
        expect(findTests({
            "conftest.py": "def test_x():\n    pass\n",
            "rechner": "def test_y():\n    pass\n",
        })).toEqual(["rechner.py::test_y @ 1"]);
    });

    test("scanner: positions, bases and tabs", () => {
        const scan = scanPythonSource("class TestÄ(Generic[T], metaclass=Meta, other.Base):\n\tdef test_ü(self): pass\n");
        expect(scan.classes[0].name).toBe("TestÄ");
        expect(scan.classes[0].bases).toEqual(["Generic", "other.Base"]);
        expect(scan.classes[0].methods).toEqual([{ name: "test_ü", line: 2, column: 6 }]);
    });

});
