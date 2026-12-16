/**
 * Running java tests (methods annotated with @Test) with JUnitTestFramework, without the GUI of the test runner.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { TestCase, TestGroup } from "../compiler/common/testrunner/TestFramework";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { JUnitTestFramework } from "../compiler/java/testrunner/JUnitTestFramework";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

/**
 * @returns for each test (in the order of declaration) the number of failures
 */
async function runTests(program: string): Promise<Record<string, number>> {
    const file = new CompilerFile("Main.java");
    file.setText(program);
    const compiler = new JavaCompiler();
    compiler.setFiles([file]);
    const executable = (await compiler.compileIfDirty())!;
    expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

    const interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
    interpreter.setExecutable(executable);
    const framework = new JUnitTestFramework(<IMain><unknown>{ getInterpreter: () => interpreter });

    const results: Record<string, number> = {};
    for (const group of <TestGroup[]>await framework.findTests(executable)) {
        for (const testCase of <TestCase[]>group.children) {
            const result = testCase.run();
            interpreter.runSynchronously();
            results[testCase.identifier] = (await result).failures.length;
        }
    }
    return results;
}

test("tests in a class", async () => {
    expect(await runTests(`
class A {
    int x = 3;
    @Test void ok() { x++; assertEquals(4, x, "x"); }
    @Test void alsoOk() { x++; assertEquals(4, x, "x"); }
    @Test void fails() { assertEquals(4, x, "x"); }
}`)).toEqual({ ok: 0, alsoOk: 0, fails: 1 });
});

test("tests outside of classes: each one starts with new variables of the main program", async () => {
    expect(await runTests(`
int x;
@Test void ok() { increment(); assertEquals(1, x, "x"); }
@Test void alsoOk() { increment(); assertEquals(1, x, "x"); }
@Test void fails() { assertEquals(4, x, "x"); }
void increment() { x++; }`)).toEqual({ ok: 0, alsoOk: 0, fails: 1 });
});
