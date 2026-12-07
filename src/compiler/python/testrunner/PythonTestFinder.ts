import type { IRange } from "../../common/range/Range";
import type { TestCase, TestGroup, TestNode, TestResult } from "../../common/testrunner/TestFramework";
import type { PythonModule } from "../PythonModule";
import type { ScannedClass, ScannedFunction } from "./PythonTestScanner";

/**
 * A python file to search for tests
 */
export type PythonTestFile = {
    module: PythonModule,
    /** path relative to the project folder as pytest sees it (see RunFile.path) */
    path: string,
    /** path in the IDE (see RunFile.displayPath) */
    displayPath: string
};

/**
 * A test: test function or test method (with all its parameter sets, see ide_pytest.py)
 */
export type PythonTestCase = TestCase & {
    /** pytest node id, e.g. "tests.py::TestKlasse::test_add" */
    nodeId: string,
    /** file of the node id */
    file: PythonTestFile
};

type ClassRef = { cls: ScannedClass, file: PythonTestFile };

type TestMethod = { method: ScannedFunction, file: PythonTestFile, inherited: boolean };

/** base classes of unittest's test classes (also found when imported with "from unittest import *") */
const UNITTEST_CLASSES = ["TestCase", "IsolatedAsyncioTestCase"];
const UNITTEST_MODULES = ["unittest", "unittest.case", "unittest.async_case"];

/**
 * Finds the tests of python files the way pytest collects them (with its default settings), but statically from the
 * declarations found by PythonTestScanner:
 *  - functions at module level whose name starts with "test",
 *  - classes whose name starts with "Test" and which have no constructor (__init__, __new__), with their methods
 *    whose name starts with "test" (also inherited ones) and nested test classes,
 *  - subclasses of unittest.TestCase (whatever their name) with their methods whose name starts with "test".
 * Base classes are resolved by name across all files. conftest.py files contain no tests.
 *
 * Result: one TestGroup per file containing tests (identifier: module name), with TestGroups for test classes and
 * PythonTestCases for test functions and methods.
 */
export class PythonTestFinder {

    #classesByName: Map<string, ClassRef[]> = new Map();
    #unittestCache: Map<ScannedClass, boolean> = new Map();

    /**
     * @param run TestCase.run of the tests
     */
    private constructor(private files: PythonTestFile[], private run: (test: PythonTestCase) => Promise<TestResult>) {
        for (const file of files) {
            for (const cls of file.module.getTestScan().classes) {
                let list = this.#classesByName.get(cls.name);
                if (!list) {
                    list = [];
                    this.#classesByName.set(cls.name, list);
                }
                list.push({ cls: cls, file: file });
            }
        }
    }

    static find(files: PythonTestFile[], run: (test: PythonTestCase) => Promise<TestResult>): TestGroup[] {
        files = files.filter(file => PythonTestFinder.#fileName(file.path) != "conftest.py");
        return new PythonTestFinder(files, run).#find();
    }

    /**
     * "sub/test_rechner.py" -> "sub.test_rechner" (as in an import statement)
     */
    static moduleName(path: string): string {
        return path.replace(/\.py$/, "").replace(/\//g, ".");
    }

    static #fileName(path: string): string {
        return path.substring(path.lastIndexOf("/") + 1);
    }

    #find(): TestGroup[] {
        const groups: TestGroup[] = [];
        for (const file of this.files) {
            const scan = file.module.getTestScan();
            const nodes: { line: number, node: TestNode }[] = [];
            for (const fn of PythonTestFinder.#lastDefinitions(scan.functions)) {
                if (fn.name.startsWith("test")) {
                    nodes.push({ line: fn.line, node: this.#testCase(fn, file, file, fn.name, false) });
                }
            }
            for (const cls of PythonTestFinder.#lastDefinitions(scan.classes)) {
                const group = this.#classGroup(cls, file, cls.name);
                if (group) nodes.push({ line: cls.line, node: group });
            }
            if (nodes.length == 0) continue;
            nodes.sort((a, b) => a.line - b.line);
            groups.push({
                kind: "group",
                identifier: PythonTestFinder.moduleName(file.displayPath),
                position: { module: file.module, range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 } },
                children: nodes.map(n => n.node)
            });
        }
        return groups;
    }

    /**
     * @param path node id of the class without file, e.g. "TestOuter::TestInner"
     */
    #classGroup(cls: ScannedClass, file: PythonTestFile, path: string): TestGroup | undefined {
        if (cls.testDisabled) return undefined;
        const unittest = this.#isUnittestClass(cls, file, new Set());
        if (!unittest && (!cls.name.startsWith("Test") || this.#hasConstructor(cls, file, new Set()))) return undefined;

        const children: TestNode[] = this.#testMethods(cls, file, new Set())
            .map(m => this.#testCase(m.method, m.file, file, path + "::" + m.method.name, m.inherited));
        // pytest's unittest support doesn't look for nested classes
        if (!unittest) {
            for (const inner of cls.classes) {
                const group = this.#classGroup(inner, file, path + "::" + inner.name);
                if (group) children.push(group);
            }
        }
        if (children.length == 0) return undefined;

        return {
            kind: "group",
            identifier: cls.name,
            position: { module: file.module, range: PythonTestFinder.#range(cls) },
            startButtonLine: cls.line,
            children: children
        };
    }

    /**
     * @param origin file containing the function's definition
     * @param file file whose test it is (differs from origin for methods inherited from a class of another file)
     * @param path node id without file
     */
    #testCase(fn: ScannedFunction, origin: PythonTestFile, file: PythonTestFile, path: string, inherited: boolean): PythonTestCase {
        const test: PythonTestCase = {
            kind: "test",
            identifier: fn.name,
            position: { module: origin.module, range: PythonTestFinder.#range(fn) },
            // an inherited method's line belongs to its base class
            startButtonLine: inherited ? undefined : fn.line,
            nodeId: file.path + "::" + path,
            file: file,
            run: () => this.run(test)
        };
        return test;
    }

    /**
     * If a name is defined twice, the second definition replaces the first one (python keeps only the last one).
     */
    static #lastDefinitions<T extends ScannedFunction>(definitions: T[]): T[] {
        const byName: Map<string, T> = new Map();
        for (const definition of definitions) {
            byName.delete(definition.name);
            byName.set(definition.name, definition);
        }
        return Array.from(byName.values());
    }

    static #range(fn: ScannedFunction): IRange {
        return { startLineNumber: fn.line, startColumn: fn.column, endLineNumber: fn.line, endColumn: fn.column + fn.name.length };
    }

    /**
     * Test methods of the class: its own ones in source order, then the inherited ones which it doesn't override
     */
    #testMethods(cls: ScannedClass, file: PythonTestFile, visited: Set<ScannedClass>): TestMethod[] {
        if (visited.has(cls)) return [];
        visited.add(cls);
        const own = new Set(cls.methods.map(m => m.name));
        const methods: TestMethod[] = PythonTestFinder.#lastDefinitions(cls.methods).filter(m => m.name.startsWith("test"))
            .map(m => ({ method: m, file: file, inherited: false }));
        for (const base of cls.bases) {
            const ref = this.#resolve(base, file);
            if (!ref) continue;
            for (const inherited of this.#testMethods(ref.cls, ref.file, visited)) {
                if (own.has(inherited.method.name)) continue;
                own.add(inherited.method.name);
                methods.push({ ...inherited, inherited: true });
            }
        }
        return methods;
    }

    #isUnittestClass(cls: ScannedClass, file: PythonTestFile, visited: Set<ScannedClass>): boolean {
        const cached = this.#unittestCache.get(cls);
        if (cached !== undefined) return cached;
        if (visited.has(cls)) return false;
        visited.add(cls);
        const result = cls.bases.some(base => {
            const ref = this.#resolve(base, file);
            if (ref) return this.#isUnittestClass(ref.cls, ref.file, visited);
            return PythonTestFinder.#isUnittestBase(base);
        });
        this.#unittestCache.set(cls, result);
        return result;
    }

    static #isUnittestBase(base: string): boolean {
        const dot = base.lastIndexOf(".");
        const name = base.substring(dot + 1);
        if (!UNITTEST_CLASSES.includes(name)) return false;
        return dot < 0 || UNITTEST_MODULES.includes(base.substring(0, dot));
    }

    #hasConstructor(cls: ScannedClass, file: PythonTestFile, visited: Set<ScannedClass>): boolean {
        if (cls.hasConstructor) return true;
        if (visited.has(cls)) return false;
        visited.add(cls);
        return cls.bases.some(base => {
            const ref = this.#resolve(base, file);
            return ref !== undefined && this.#hasConstructor(ref.cls, ref.file, visited);
        });
    }

    /**
     * Class of the workspace a base class name refers to: "module.Name" a class Name in that module, "Name" a class
     * in the same file, otherwise any class of that name. undefined: no class of the workspace (e.g. a library class).
     */
    #resolve(base: string, file: PythonTestFile): ClassRef | undefined {
        const dot = base.lastIndexOf(".");
        const name = base.substring(dot + 1);
        const candidates = this.#classesByName.get(name);
        if (!candidates) return undefined;
        if (dot >= 0) {
            const moduleName = base.substring(0, dot);
            if (UNITTEST_MODULES.includes(moduleName)) return undefined;
            return candidates.find(c => PythonTestFinder.moduleName(c.file.path) == moduleName) ??
                candidates.find(c => PythonTestFinder.moduleName(c.file.path).endsWith("." + moduleName)) ??
                candidates[0];
        }
        return candidates.find(c => c.file == file) ?? candidates[0];
    }
}
