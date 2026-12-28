/**
 * Running java tests (methods annotated with @Test, @BeforeEach, ...) with JUnitTestFramework, without the GUI of the
 * test runner.
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { StepFuser } from "../compiler/common/interpreter/StepFuser";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { TestCase, TestGroup } from "../compiler/common/testrunner/TestFramework";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { JUnitTestFramework } from "../compiler/java/testrunner/JUnitTestFramework";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

class TestRun {

    private constructor(readonly interpreter: Interpreter, readonly framework: JUnitTestFramework, readonly tests: TestCase[],
        private printManager: StoreOutputPrintManager) {
    }

    /** texts of the failures of each finished test */
    failures: Record<string, string[]> = {};
    /** e.g. ["+a", "-a", "+b"]: a has been started, a has finished, b has been started */
    events: string[] = [];

    static async create(program: string): Promise<TestRun> {
        const file = new CompilerFile("Main.java");
        file.setText(program);
        const compiler = new JavaCompiler();
        compiler.setFiles([file]);
        const executable = (await compiler.compileIfDirty())!;
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

        const printManager = new StoreOutputPrintManager();
        const interpreter = new Interpreter({ printManager: printManager });
        interpreter.setExecutable(executable);
        const framework = new JUnitTestFramework(<IMain><unknown>{ getInterpreter: () => interpreter });
        const tests = (<TestGroup[]>await framework.findTests(executable)).flatMap(group => <TestCase[]>group.children);
        return new TestRun(interpreter, framework, tests, printManager);
    }

    /**
     * @param onIdle called when the interpreter has nothing to do although the tests haven't finished
     */
    async run(tests: TestCase[] = this.tests, onIdle?: () => void) {
        let done = false;
        const run = this.framework.runTests(tests, {
            testStarted: test => this.events.push("+" + test.identifier),
            testFinished: (test, result) => {
                this.events.push("-" + test.identifier);
                this.failures[test.identifier] = result.failures.map(f => f.textContent!.replace(/\s+/g, " ").trim());
            }
        }).then(() => done = true);

        for (let i = 0; !done; i++) {
            if (i > 1000) throw new Error("The tests don't come to an end.");
            this.interpreter.runSynchronously();
            await new Promise(resolve => setTimeout(resolve));
            if (!done && this.interpreter.state != SchedulerState.running) onIdle?.();
        }
        await run;
    }

    get output(): string[] {
        return this.printManager.output.trim().split(/\s+/);
    }

    failureCounts(): Record<string, number> {
        return Object.fromEntries(Object.entries(this.failures).map(([name, failures]) => [name, failures.length]));
    }
}

async function runTests(program: string): Promise<TestRun> {
    const run = await TestRun.create(program);
    await run.run();
    return run;
}

/** Each program runs with fine steps and with steps which are fused from the first execution on. */
describe.each([{ fused: false }, { fused: true }])("fused steps: $fused", ({ fused }) => {

    async function run(program: string): Promise<TestRun> {
        const testRun = await TestRun.create(program);
        testRun.interpreter.stepFusionOptions = { enabled: fused, onlyWithSingleReadyThread: true };
        const threshold = StepFuser.threshold;
        if (fused) StepFuser.threshold = 1;
        try {
            await testRun.run();
        } finally {
            StepFuser.threshold = threshold;
        }
        return testRun;
    }

    test("tests in a class", async () => {
        expect((await run(`
class A {
    int x = 3;
    @Test void ok() { x++; assertEquals(4, x, "x"); }
    @Test void alsoOk() { x++; assertEquals(4, x, "x"); }
    @Test void fails() { assertEquals(4, x, "x"); }
}`)).failureCounts()).toEqual({ ok: 0, alsoOk: 0, fails: 1 });
    });

    test("tests outside of classes: each one starts with new variables of the main program", async () => {
        expect((await run(`
int x;
@Test void ok() { increment(); assertEquals(1, x, "x"); }
@Test void alsoOk() { increment(); assertEquals(1, x, "x"); }
@Test void fails() { assertEquals(4, x, "x"); }
void increment() { x++; }`)).failureCounts()).toEqual({ ok: 0, alsoOk: 0, fails: 1 });
    });

    test("order of the lifecycle methods, inheritance, overriding", async () => {
        const r = await run(`
class Base<E> {
    E e;
    @BeforeAll static void baseAll() { println("baseAll"); }
    @AfterAll static void baseEnd() { println("baseEnd"); }
    @BeforeEach void baseEach() { println("baseEach"); }
    @BeforeEach void overridden() { println("wrong"); }
    @BeforeEach void withoutAnnotation() { println("wrong"); }
    @BeforeEach private void privateEach() { println("privateBase"); }
    @AfterEach void baseAfter() { println("baseAfter"); }
}
class T extends Base<String> {
    @BeforeAll static void all() { println("all"); }
    @AfterAll static void end() { println("end"); }
    @BeforeEach void overridden() { println("each"); }
    void withoutAnnotation() { println("wrong"); }
    @BeforeEach private void privateEach() { println("private"); }
    @AfterEach void after() { println("after"); }
    @Test void a() { println("a"); }
    @Test void b() { println("b"); }
}`);
        const beforeEach = ["baseEach", "privateBase", "each", "private"];
        const afterEach = ["after", "baseAfter"];
        expect(r.output).toEqual(["baseAll", "all", ...beforeEach, "a", ...afterEach, ...beforeEach, "b", ...afterEach, "end", "baseEnd"]);
        expect(r.events).toEqual(["+a", "-a", "+b", "-b"]);
        expect(r.failureCounts()).toEqual({ a: 0, b: 0 });
    });

    test("exceptions in tests: @AfterEach and the other tests run nevertheless", async () => {
        const r = await run(`
class T {
    int x = 1;
    static int count = 0;
    @BeforeAll static void all() { count = 10; }
    @BeforeEach void each() { x++; count++; }
    @AfterEach void after() { println("after"); }
    @Test void a() { throw new RuntimeException("boom"); }
    @Test void b() { int[] f = null; f[0] = 1; }
    @Test void c() { recursion(); }
    @Test void d() { assertEquals(2, x, "x"); assertEquals(14, count, "count"); }
    void recursion() { recursion(); }
}`);
        expect(r.failureCounts()).toEqual({ a: 1, b: 1, c: 1, d: 0 });
        expect(r.failures.a[0]).toContain("boom");
        expect(r.output).toEqual(["after", "after", "after", "after"]);
        expect(r.interpreter.state).toBe(SchedulerState.stopped);
    });
});

test("static variables: fresh for each test without @BeforeAll/@AfterAll", async () => {
    expect((await runTests(`
class T {
    static int count = 0;
    @BeforeEach void each() { count++; }
    @Test void a() { assertEquals(1, count, "count"); }
    @Test void b() { assertEquals(1, count, "count"); }
}`)).failureCounts()).toEqual({ a: 0, b: 0 });
});

test("constructors: explicit, private, of a base class, missing", async () => {
    const r = await runTests(`
class A { int x; A() { x = 5; } @Test void a() { assertEquals(5, x, "x"); } }
class B extends A { int y = x + 1; @Test void b() { assertEquals(6, y, "y"); } }
class C { int x; private C() { x = 5; } @Test void c() { assertEquals(5, x, "x"); } }
class D { D(int i) { println(i); } @Test void d() { println("wrong"); } }
class E { E() { throw new RuntimeException("boom"); } @Test void e() { println("wrong"); } }
class F { F(int i) { println(i); } @Test static void f() { println("static"); } }`);
    expect(r.failureCounts()).toEqual({ a: 0, b: 0, c: 0, d: 1, e: 1, f: 0 });
    expect(r.failures.e[0]).toContain("boom");
    expect(r.output).toEqual(["static"]);
});

test("failure in @BeforeEach: test isn't executed", async () => {
    const r = await runTests(`
class T {
    static int count = 0;
    @BeforeAll static void all() { }
    @BeforeEach void first() { count++; if (count == 1) throw new RuntimeException("boom"); assertEquals(3, count, "count"); println("first"); }
    @BeforeEach void second() { println("second"); }
    @AfterEach void after() { println("after"); }
    @Test void a() { println("a"); }
    @Test void b() { println("b"); }
    @Test void c() { println("c"); }
}`);
    expect(r.failureCounts()).toEqual({ a: 1, b: 1, c: 0 });
    expect(r.failures.a[0]).toContain("@BeforeEach");
    expect(r.failures.a[0]).toContain("first");
    expect(r.output).toEqual(["after", "first", "after", "first", "second", "c", "after"]);
});

test("failure in @AfterEach: the test fails, the other methods run", async () => {
    const r = await runTests(`
class T {
    @AfterEach void after1() { throw new RuntimeException("boom"); }
    @AfterEach void after2() { println("after2"); }
    @Test void a() { fail("a"); }
}`);
    expect(r.failureCounts()).toEqual({ a: 2 });
    expect(r.failures.a[1]).toContain("@AfterEach");
    expect(r.output).toEqual(["after2"]);
});

test("failure in @BeforeAll: no test is executed, @AfterAll runs", async () => {
    const r = await runTests(`
class T {
    @BeforeAll static void all() { throw new RuntimeException("boom"); }
    @AfterAll static void end() { println("end"); }
    @BeforeEach void each() { println("each"); }
    @Test void a() { println("a"); }
    @Test void b() { println("b"); }
}
class U { @Test void c() { println("c"); } }`);
    expect(r.failureCounts()).toEqual({ a: 1, b: 1, c: 0 });
    expect(r.failures.a[0]).toContain("boom");
    expect(r.failures.b[0]).toContain("@BeforeAll");
    expect(r.output).toEqual(["end", "c"]);
});

test("failure in @AfterAll belongs to the last test", async () => {
    const r = await runTests(`
class T {
    @AfterAll static void end() { throw new RuntimeException("boom"); }
    @Test void a() { }
    @Test void b() { }
}`);
    expect(r.failureCounts()).toEqual({ a: 0, b: 1 });
    expect(r.failures.b[0]).toContain("@AfterAll");
});

test("single test of a class with @BeforeAll, TestCase.run", async () => {
    const r = await TestRun.create(`
class T {
    @BeforeAll static void all() { println("all"); }
    @AfterAll static void end() { println("end"); }
    @Test void a() { println("a"); }
    @Test void b() { println("b"); }
}`);
    await r.run([r.tests[1]]);
    expect(r.output).toEqual(["all", "b", "end"]);
    expect(r.events).toEqual(["+b", "-b"]);

    const result = r.tests[0].run();
    r.interpreter.runSynchronously();
    expect((await result).failures).toEqual([]);
    expect(r.output).toEqual(["all", "b", "end", "all", "a", "end"]);
});

test("main program: lifecycle methods without static", async () => {
    expect((await runTests(`
int x = 7;
@BeforeEach void each() { x += 3; }
@Test void a() { assertEquals(3, x, "x"); }
@Test void b() { assertEquals(3, x, "x"); }`)).failureCounts()).toEqual({ a: 0, b: 0 });

    const r = await runTests(`
int x;
@BeforeAll void all() { x = 5; }
@AfterAll void end() { println("end" + x); }
@Test void a() { x++; assertEquals(6, x, "x"); }
@Test void b() { x++; assertEquals(7, x, "x"); }`);
    expect(r.failureCounts()).toEqual({ a: 0, b: 0 });
    expect(r.output).toEqual(["end7"]);
});

test("System.exit ends the shared run", async () => {
    const r = await runTests(`
class T {
    @BeforeAll static void all() { }
    @Test void a() { }
    @Test void b() { System.exit(1); }
    @Test void c() { println("wrong"); }
}
class U { @Test void d() { } }`);
    expect(r.failureCounts()).toEqual({ a: 0, b: 1, c: 1, d: 0 });
    expect(r.failures.b[0]).toContain("System.exit");
    expect(r.events).toEqual(["+a", "-a", "+b", "-b", "+c", "-c", "+d", "-d"]);
});

test("exceptions in other threads and in static initializers end the run", async () => {
    const r = await runTests(`
class T {
    @BeforeAll static void all() { }
    @Test void a() {
        new Thread(() -> { throw new RuntimeException("boom"); }).start();
        while (true) { }
    }
    @Test void b() { println("wrong"); }
}`);
    expect(r.failureCounts()).toEqual({ a: 1, b: 1 });
    expect(r.failures.a[0]).toContain("boom");

    const r1 = await runTests(`
class S { static int x = f(); static int f() { throw new RuntimeException("static"); } }
class T { @Test void a() { println("wrong"); } }`);
    expect(r1.failureCounts()).toEqual({ a: 1 });
    expect(r1.failures.a[0]).toContain("static");
});

const programWithSleep = `
class T {
    @BeforeAll static void all() { }
    @Test void a() { }
    @Test void b() { while (true) { Thread.sleep(1); } }
    @Test void c() { }
}
class U { @Test void d() { } }`;

test.each(["stop", "stop while paused", "new run"])("%s", async (action) => {
    const r = await TestRun.create(programWithSleep);
    const run = r.run();
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(r.events).toEqual(["+a", "-a", "+b"]);

    if (action == "new run") {
        const events: string[] = [];
        let done = false;
        const newRun = r.framework.runTests([r.tests[3]], {
            testStarted: test => events.push("+" + test.identifier),
            testFinished: test => events.push("-" + test.identifier)
        }).then(() => done = true);
        await Promise.all([run, newRun]);
        expect(events).toEqual(["+d", "-d"]);
    } else {
        if (action == "stop while paused") {
            // the thread sleeps most of the time
            for (let i = 0; i < 100 && r.interpreter.state != SchedulerState.paused; i++) {
                r.interpreter.pause();
                await new Promise(resolve => setTimeout(resolve, 1));
            }
            expect(r.interpreter.state).toBe(SchedulerState.paused);
        }
        r.interpreter.stop(false);
        await run;
    }

    expect(r.events).toEqual(["+a", "-a", "+b", "-b"]);
    expect(r.failureCounts()).toEqual({ a: 0, b: 1 });
    expect(r.interpreter.assertionObserverList.length).toBe(0);
});
