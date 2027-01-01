/**
 * Interpreter, Scheduler, Thread, RunLoop: starting, pausing, single steps, breakpoints, waiting threads, speed, end of
 * programs. (What programs do is tested in src/test/java, e.g. ExceptionTest.java and ThreadTest.java.)
 */
import { Interpreter, type InterpreterComponents } from "../compiler/common/interpreter/Interpreter";
import { ActionManager } from "../compiler/common/interpreter/ActionManager";
import type { IInputManager } from "../compiler/common/interpreter/IInputManager";
import { describe, expect, test, vi } from "vitest";
import { getActiveControls, isStartButtonVisible, type ControlButtonsInfo } from "../compiler/common/interpreter/ControlButtons";
import { Program } from "../compiler/common/interpreter/Program";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import type { Thread } from "../compiler/common/interpreter/Thread";
import { ThreadState } from "../compiler/common/interpreter/ThreadState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { DebuggerCallstackEntry } from "../compiler/common/debugger/DebuggerCallstackEntry";
import { StepFuser } from "../compiler/common/interpreter/StepFuser";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

/** setText marks the file as changed, like the IDE's files do */
class EditableFile extends CompilerFile {
    setText(text: string) {
        this.localVersion++;
        super.setText(text);
    }
}

class ProgramTest {

    printManager = new StoreOutputPrintManager();
    interpreter: Interpreter;
    compiler = new JavaCompiler();
    file = new EditableFile("Main.java");
    /** further files of the workspace */
    otherFiles: CompilerFile[] = [];
    events: string[] = [];

    constructor(components: InterpreterComponents = {}) {
        this.interpreter = new Interpreter({ printManager: this.printManager, ...components });
        for (const event of ["start", "stop", "done"] as const) {
            this.interpreter.eventManager.on(event, () => this.events.push(event));
        }
    }

    static async compile(program: string): Promise<ProgramTest> {
        const t = new ProgramTest();
        await t.compile(program);
        return t;
    }

    async compile(program: string) {
        this.file.setText(program);
        this.compiler.setFiles([this.file, ...this.otherFiles]);
        const executable = (await this.compiler.compileIfDirty())!;
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);
        this.interpreter.setExecutable(executable);
        this.events = [];
    }

    get state(): string {
        return SchedulerState[this.interpreter.state];
    }

    get output(): string {
        return this.printManager.output;
    }

    /** line of the program pointer */
    get line(): number | undefined {
        return this.interpreter.scheduler.getCurrentThread()?.getCurrentPosition()?.range?.startLineNumber;
    }

    tick() {
        this.interpreter.runLoop.tick(33);
    }

    /** ticks until the program is paused or has ended */
    async runUntilNotRunning(maxMs: number = 3000) {
        const t0 = performance.now();
        while (this.interpreter.state == SchedulerState.running) {
            this.tick();
            if (performance.now() - t0 > maxMs) throw new Error("Program is still running.");
            await wait(2);
        }
    }

    setBreakpoint(line: number, once: boolean = false) {
        this.compiler.findModuleByFile(this.file)!.findStep(line)!.setBreakpoint(line, once);
    }
}

function wait(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

describe("start and end of programs", () => {

    test("events and states", async () => {
        const t = await ProgramTest.compile(`println("a");`);
        expect(t.state).toBe("stopped");
        t.interpreter.start();
        expect(t.state).toBe("running");
        t.interpreter.runSynchronously();
        expect(t.state).toBe("stopped");
        expect(t.output).toBe("a\n");
        // (starting a program stops the previous one)
        expect(t.events).toEqual(["stop", "start", "stop", "done"]);
    });

    test("a program can be started again and again", async () => {
        const t = await ProgramTest.compile(`int n = 0; n++; println(n);`);
        for (let i = 0; i < 3; i++) {
            t.interpreter.runMainProgramSynchronously();
            expect(t.output).toBe("1\n");
        }
    });

    test("without main program there is nothing to start", async () => {
        const t = await ProgramTest.compile(`class A { }`);
        t.interpreter.start();
        expect(t.state).toBe("stopped");
    });

    test("System.exit", async () => {
        const t = await ProgramTest.compile(`println("a"); System.exit(3); println("b");`);
        t.interpreter.runMainProgramSynchronously();
        expect(t.state).toBe("stopped");
        expect(t.output).toMatch(/^a\n.* 3\n$/);
        expect(t.interpreter.exitStatus).toBe(3);
        expect(t.events.slice(-2)).toEqual(["stop", "done"]);

        await t.compile(`println("c");`);
        t.interpreter.runMainProgramSynchronously();
        expect(t.interpreter.exitStatus).toBeUndefined();
    });

    test("test run: callback instead of event done", async () => {
        const t = await ProgramTest.compile(`class A { static int n = 5; }`);
        let finished = 0;
        const module = t.compiler.findModuleByFile(t.file)!;
        const program = new Program(module, undefined, "test");
        program.addCompiledSteps((thread: Thread) => { thread.println("test", undefined); thread.return(undefined); return 0; });
        const thread = t.interpreter.scheduler.initTestAndReturnMainThread(t.interpreter.executable!, program, () => finished++);
        t.interpreter.startTest(thread);
        t.interpreter.runSynchronously();
        expect(finished).toBe(1);
        expect(t.output).toBe("test\n");
        expect(t.state).toBe("stopped");
        expect(t.events).not.toContain("done");
    });

});

describe("exceptions", () => {

    test("uncaught exception: finally blocks run, the program ends with an error", async () => {
        const t = await ProgramTest.compile(`try { throw new RuntimeException("uncaught"); } finally { println("finally"); }\nprintln("not reached");`);
        t.interpreter.runMainProgramSynchronously();
        expect(t.output).toBe("finally\n");
        expect(t.state).toBe("error");
        expect(t.interpreter.exception?.message).toBe("uncaught");
        expect(t.events.slice(-2)).toEqual(["stop", "done"]);

        // the next program run doesn't know it any more
        await t.compile(`println("a");`);
        t.interpreter.runMainProgramSynchronously();
        expect(t.interpreter.exception).toBeUndefined();
        expect(t.state).toBe("stopped");
    });

    test("stack trace contains the positions of the calls", async () => {
        const t = await ProgramTest.compile(`
A a = new A();
int x = 1;
while (x < 5) { a.f(); x++; }
class A {
   void f() {
      int y = 2;
      y = y + g(y);
   }
   int g(int z) {
      println("g");
      throw new RuntimeException("a");
   }
}`);
        t.interpreter.runMainProgramSynchronously();
        const stacktrace = t.interpreter.exception!.stacktrace;
        expect(stacktrace.map(e => [e.methodIdentifierWithClass.split(".").pop(), e.range?.startLineNumber])).toEqual([["g", 12], ["f", 8], [expect.any(String), 4]]);
        expect(t.interpreter.exception!.range?.startLineNumber).toBe(12);
    });

    test("endless recursion ends with an exception, its stack trace is shortened", async () => {
        const t = await ProgramTest.compile(`println("a");
f(0);
int f(int n) {
   return f(n + 1) + 1;
}`);
        t.interpreter.start();
        await t.runUntilNotRunning(10000);
        expect([t.state, t.output]).toEqual(["error", "a\n"]);
        const exception = t.interpreter.exception!;
        expect(exception.getIdentifier()).toBe("java.lang.StackOverflowError");
        expect(exception.range?.startLineNumber).toBe(4);
        const stacktrace = exception.stacktrace;
        expect(stacktrace.length).toBe(50);
        expect(stacktrace.map(e => e.range?.startLineNumber)).toEqual([...Array(49).fill(4), 2]);
        const gaps = stacktrace.filter(e => e.omittedCallsBefore);
        expect(gaps.map(e => e.omittedCallsBefore)).toEqual([1_000_000 - 50]);
    });

    test("exception which is thrown again keeps its original position", async () => {
        const t = await ProgramTest.compile(`
void f() {
   throw new RuntimeException("a");
}
try {
   f();
} catch (RuntimeException e) {
   println("caught");
   throw e;
}`);
        t.interpreter.runMainProgramSynchronously();
        expect(t.output).toBe("caught\n");
        expect(t.interpreter.exception!.stacktrace.map(e => e.range?.startLineNumber)).toEqual([3, 6]);
    });

});

describe("single steps and breakpoints", () => {

    const program = `println("a");
int x = f(3);
println(x);
int f(int p) {
   int y = p * 2;
   return y;
}`;

    test("step over", async () => {
        const t = await ProgramTest.compile(program);
        t.interpreter.executeOneStep(false);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 1]);
        const lines = [];
        while (t.interpreter.state == SchedulerState.paused && lines.length < 10) {
            t.interpreter.executeOneStep(false);
            lines.push(t.line);
        }
        // (the call and the assignment of its value are two steps)
        expect(lines.slice(0, 3)).toEqual([2, 2, 3]);
        expect(t.output).toBe("a\n6\n");
        expect(t.state).toBe("stopped");
    });

    test("step into, step out", async () => {
        const t = await ProgramTest.compile(program);
        t.interpreter.executeOneStep(true);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 1]);
        t.interpreter.executeOneStep(true);
        expect([t.state, t.line]).toEqual(["paused", 2]);
        t.interpreter.executeOneStep(true);
        expect([t.state, t.line]).toEqual(["paused", 5]);
        expect(t.events).toEqual(["stop", "start"]);

        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("a\n6\n");
    });

    test("after stepping to the end of the program it can be started again", async () => {
        const t = await ProgramTest.compile(`println("a");\nprintln("b");`);
        t.interpreter.executeOneStep(true);
        t.tick();
        for (let i = 0; i < 10 && t.interpreter.state == SchedulerState.paused; i++) t.interpreter.executeOneStep(true);
        expect(t.state).toBe("stopped");
        expect(t.output).toBe("a\nb\n");
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("a\nb\n");
        expect(t.state).toBe("stopped");
    });

    test("single steps through try, catch and finally blocks", async () => {
        const t = await ProgramTest.compile(`try {
   println("a");
   throw new RuntimeException("x");
} catch (RuntimeException e) {
   println("b");
} finally {
   println("c");
}
println("d");`);
        t.interpreter.executeOneStep(false);
        t.tick();
        const lines = [t.line];
        while (t.interpreter.state == SchedulerState.paused && lines.length < 20) {
            t.interpreter.executeOneStep(false);
            if (t.interpreter.state == SchedulerState.paused) lines.push(t.line);
        }
        expect(t.output).toBe("a\nb\nc\nd\n");
        expect(lines.slice(0, 6)).toEqual([1, 2, 3, 5, 7, 9]);
    });

    test("breakpoints: in a loop, after step into, when continuing at a breakpoint", async () => {
        const t = await ProgramTest.compile(`int n = 0;
for (int i = 0; i < 3; i++) {
   n += i;
}
println(n);`);
        t.setBreakpoint(3);
        // the one-time breakpoint which stops the program at its first statement doesn't disable the next one
        t.interpreter.executeOneStep(true);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 1]);
        for (let i = 0; i < 3; i++) {
            t.interpreter.start();
            t.interpreter.runSynchronously();
            expect([t.state, t.line]).toEqual(["paused", 3]);
        }
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect([t.state, t.output]).toEqual(["stopped", "3\n"]);
    });

    test("step over stops at a breakpoint inside of the method", async () => {
        const t = await ProgramTest.compile(program);
        t.interpreter.executeOneStep(false);
        t.tick();
        t.setBreakpoint(6);
        t.interpreter.executeOneStep(false);
        expect(t.line).toBe(2);
        t.interpreter.executeOneStep(false);
        expect([t.state, t.line]).toEqual(["paused", 6]);
        // the interrupted single step isn't continued
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.state).toBe("stopped");
    });

    test("goto line: only inside of the same block", async () => {
        const t = new ProgramTest();
        const actions: Record<string, () => void> = {};
        let cursorLine = 0;
        let alerts = 0;
        vi.stubGlobal("alert", () => alerts++);
        t.interpreter = new Interpreter({
            printManager: t.printManager,
            actionManager: <any>{
                registerAction: (name: string, keys: string[], text: string, action: () => void) => actions[name] = action,
                setActive: () => { }, showHideButtons: () => { }, setEditorContext: () => { }, isActive: () => true
            },
            main: <any>new Proxy({}, {
                get: (target, name) => name == "getCurrentWorkspace" ? () => ({ getCurrentlyEditedModule: () => t.compiler.findModuleByFile(t.file) })
                    : name == "getMainEditor" ? () => ({ getSelection: () => ({ startLineNumber: cursorLine }) }) : () => undefined
            })
        });
        await t.compile(`println("a");
println("b");
try {
   println("c");
   for (int i = 0; i < 2; i++) { println("d"); }
} finally { println("e"); }
println("f");`);
        t.setBreakpoint(1, true);
        t.interpreter.start();
        t.interpreter.runSynchronously();

        const goto = (line: number) => { cursorLine = line; actions["interpreter.goto"](); return t.line; };
        expect(goto(5)).toBe(1);
        expect(alerts).toBe(1);
        expect(goto(3)).toBe(3);
        t.interpreter.executeOneStep(false);
        expect(t.line).toBe(4);
        expect(goto(7)).toBe(4);
        expect(alerts).toBe(2);
        expect(goto(5)).toBe(5);
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("d\nd\ne\nf\n");
        vi.unstubAllGlobals();
    });

    test("step over a method which takes longer than a moment", async () => {
        const t = await ProgramTest.compile(`println("a");
f();
println("b");
void f() { for (int i = 0; i < 20000; i++) { } }`);
        t.interpreter.executeOneStep(false);
        t.tick();
        t.interpreter.executeOneStep(false);
        expect(t.line).toBe(2);
        t.interpreter.executeOneStep(false);
        expect(t.state).toBe("running");
        await t.runUntilNotRunning();
        expect([t.state, t.line]).toEqual(["paused", 3]);
    });

});

describe("waiting threads", () => {

    test("a waiting program doesn't use computing time", async () => {
        for (const statement of ["SystemTools.pause(300);", "Thread.sleep(300);"]) {
            const t = await ProgramTest.compile(`println("a");\n${statement}\nprintln("b");`);
            t.interpreter.start();
            t.tick();
            expect(t.output).toBe("a\n");
            expect(t.interpreter.scheduler.getAllThreads()[0].state).toBe(ThreadState.timedWaiting);

            const stepCount = t.interpreter.scheduler.stepCountSinceStartOfProgram;
            const t0 = performance.now();
            for (let i = 0; i < 10; i++) t.tick();
            expect(performance.now() - t0).toBeLessThan(20);      // (it used to be 10 * 26 ms)
            expect(t.interpreter.scheduler.stepCountSinceStartOfProgram).toBe(stepCount);

            await t.runUntilNotRunning();
            expect([t.state, t.output]).toEqual(["stopped", "a\nb\n"]);
        }
    });

    test("pause button while the program waits", async () => {
        const t = await ProgramTest.compile(`println("a");\nSystemTools.pause(150);\nprintln("b");\nprintln("c");`);
        t.interpreter.start();
        t.tick();
        t.interpreter.pause();
        expect([t.state, t.line, t.output]).toEqual(["paused", 3, "a\n"]);

        // the single step is executed as soon as the thread continues
        t.interpreter.executeOneStep(false);
        expect([t.state, t.output]).toEqual(["running", "a\n"]);
        await t.runUntilNotRunning();
        expect([t.state, t.line, t.output]).toEqual(["paused", 4, "a\nb\n"]);
    });

    test("pause button while the program waits for input: ignored (second click of a double click on start)", async () => {
        let enter: ((value: any) => void) | undefined;
        const inputManager: IInputManager = {
            readInput: (_question, _defaultValue, validator, callback) => {
                enter = (text: string) => { enter = undefined; callback(validator(text).convertedValue); };
            },
            waitForKey: () => { },
            hide: () => { enter = undefined; },
            isWaitingForInput: () => !!enter
        };
        const actionManager = new ActionManager();
        const t = new ProgramTest({ actionManager, inputManager });
        await t.compile(`int a = Input.readInt("a?");\nint b = Input.readInt("b?");\nprintln(a + b);`);

        actionManager.trigger("interpreter.start");
        t.tick();
        expect([t.state, !!enter]).toEqual(["running", true]);

        actionManager.trigger("interpreter.pause");
        expect(t.state).toBe("running");
        enter!("3");
        t.tick();
        expect([t.state, t.line, !!enter]).toEqual(["running", 2, true]);
        enter!("4");
        await t.runUntilNotRunning();
        expect([t.state, t.output]).toEqual(["stopped", "7\n"]);

        // without input field the pause button works
        actionManager.trigger("interpreter.start");
        actionManager.trigger("interpreter.pause");
        expect([t.state, t.line]).toEqual(["paused", 1]);
    });

    test("step over a statement which waits", async () => {
        const t = await ProgramTest.compile(`println("a");\nThread.sleep(50);\nprintln("b");`);
        t.interpreter.executeOneStep(false);
        t.tick();
        t.interpreter.executeOneStep(false);
        expect(t.line).toBe(2);
        t.interpreter.executeOneStep(false);
        expect(t.state).toBe("running");
        await t.runUntilNotRunning();
        expect([t.state, t.line, t.output]).toEqual(["paused", 3, "a\n"]);
    });

    test("timeouts of join and wait don't wake up threads which wait for something else in the meantime", async () => {
        const t = await ProgramTest.compile(`
Object lock = new Object();
Thread t = new Thread(() -> { synchronized(lock) { lock.notify(); } });
synchronized (lock) {
   t.start();
   lock.wait(60);
}
t.join(60);
println("a");
long start = System.currentTimeMillis();
Thread.sleep(150);
println(System.currentTimeMillis() - start > 140);`);
        t.interpreter.start();
        await t.runUntilNotRunning();
        expect(t.output).toBe("a\ntrue\n");
    });

    test("wait and join with timeout", async () => {
        const t = await ProgramTest.compile(`
Object lock = new Object();
synchronized (lock) { lock.wait(20); println("wait"); }
Thread t = new Thread(() -> { Thread.sleep(100); println("t"); });
t.start();
t.join(20);
println("join " + t.getState());
t.join();
println(t.getState());`);
        t.interpreter.start();
        await t.runUntilNotRunning();
        expect(t.output).toBe("wait\njoin TIMED_WAITING\nt\nTERMINATED\n");
    });

    test("stopped programs aren't woken up", async () => {
        const t = await ProgramTest.compile(`println("a");\nThread.sleep(30);\nprintln("b");`);
        t.interpreter.start();
        t.tick();
        t.interpreter.stop(false);
        await wait(60);
        t.tick();
        expect([t.state, t.output]).toEqual(["stopped", "a\n"]);
        expect(t.interpreter.scheduler.getAllThreads()).toEqual([]);
    });

    test("the program ends when only threads are left which wait for other threads", async () => {
        const t = await ProgramTest.compile(`
Object lock = new Object();
Thread t = new Thread(() -> { synchronized (lock) { lock.wait(); } });
t.start();
while (t.getState() != Thread.State.WAITING) { }
println("a");`);
        t.interpreter.runMainProgramSynchronously();
        expect([t.state, t.output]).toEqual(["stopped", "a\n"]);
    });

});

describe("speed", () => {

    test("methods with @Fullspeed annotation: full speed ends with the method", async () => {
        const t = await ProgramTest.compile(`
class A {
   @Fullspeed int f() { return 1; }
   @Fullspeed void g() { throw new RuntimeException("a"); }
   @Fullspeed void h() { f(); }
}
A a = new A();
a.f(); a.f(); a.h();
try { a.g(); } catch (RuntimeException e) { println("caught"); }
println("end");
SystemTools.pause(10000);`);
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("caught\nend\n");
        expect(t.interpreter.scheduler.getAllThreads()[0].fullspeedCounter).toBe(0);
        t.interpreter.stop(false);
    });

    test("a slow thread goes on at its speed after a method with @Fullspeed annotation", async () => {
        const t = await ProgramTest.compile(`
class A { @Fullspeed int f() { int s = 0; for (int i = 0; i < 5000; i++) s += i; return s; } }
A a = new A();
println(a.f());
println("end");`);
        t.interpreter.setStepsPerSecond(50, false);
        t.interpreter.start();
        const t0 = performance.now();
        await t.runUntilNotRunning();
        expect(t.output).toBe("12497500\nend\n");
        // about 10 steps at 50 steps/s
        expect(performance.now() - t0).toBeGreaterThan(60);
        expect(performance.now() - t0).toBeLessThan(1000);
    });

    test("Thread.setSpeed", async () => {
        const t = await ProgramTest.compile(`
int n = 0;
Thread t = new Thread(() -> { while (true) n++; });
t.setSpeed(50);
t.start();
SystemTools.pause(400);
println(n);
t.setSpeed(0);
SystemTools.pause(50);
println(n > 1000);
System.exit(0);`);
        t.interpreter.start();
        await t.runUntilNotRunning();
        const [n, fast] = t.output.split("\n");
        // 50 steps/s * 0.4 s = 20 steps, 2 steps for each iteration
        expect(Number(n)).toBeGreaterThan(5);
        expect(Number(n)).toBeLessThan(20);
        expect(fast).toBe("true");
    });

    test("speed limit of the IDE", async () => {
        const t = await ProgramTest.compile(`for (int i = 0; i < 1000000; i++) { }`);
        t.interpreter.setStepsPerSecond(1000, false);
        t.interpreter.start();
        const t0 = performance.now();
        while (performance.now() - t0 < 300) {
            t.tick();
            await wait(5);
        }
        const steps = t.interpreter.scheduler.stepCountSinceStartOfProgram;
        expect(steps).toBeGreaterThan(200);
        expect(steps).toBeLessThan(400);
        t.interpreter.stop(false);
    });

    test("SystemTools.getStepCount", async () => {
        const t = await ProgramTest.compile(`int a = SystemTools.getStepCount();\nint b = SystemTools.getStepCount();\nprintln(b - a);`);
        t.interpreter.runMainProgramSynchronously();
        const n = Number(t.output);
        expect(n).toBeGreaterThan(0);
        expect(n).toBeLessThan(5);
    });

    test("a program with expensive steps doesn't block the browser after a fast one", async () => {
        const t = await ProgramTest.compile(`int n = 0; while (true) { n++; }`);
        t.interpreter.start();
        for (let i = 0; i < 15; i++) t.tick();
        const steps = t.interpreter.scheduler.stepCountSinceStartOfProgram;
        expect(steps).toBeGreaterThan(1e6);

        await t.compile(`while (true) { int[][] a = new int[1000][1000]; }`);
        t.interpreter.start();
        for (let i = 0; i < 5; i++) {
            const t0 = performance.now();
            t.tick();
            expect(performance.now() - t0).toBeLessThan(400);
        }
        t.interpreter.stop(false);
    });

});

describe("threads", () => {

    test("threads take turns", async () => {
        const t = await ProgramTest.compile(`
int[] n = new int[3];
for (int k = 0; k < 3; k++) {
   new Thread(() -> { while (true) n[k]++; }).start();
}
Thread.sleep(50);
println(n[0] > 100 && n[1] > 100 && n[2] > 100);
println(Math.max(n[0], Math.max(n[1], n[2])) < 3 * Math.min(n[0], Math.min(n[1], n[2])));
System.exit(0);`);
        t.interpreter.start();
        await t.runUntilNotRunning();
        expect(t.output).toMatch(/^true\ntrue\n/);
    });

    test("a thread which ends doesn't make the scheduler skip another one", async () => {
        const t = await ProgramTest.compile(`
String s = "";
for (int k = 0; k < 20; k++) {
   new Thread(() -> { s += "x"; }).start();
}
SystemTools.pause(30);
println(s.length());`);
        t.interpreter.start();
        await t.runUntilNotRunning();
        expect(t.output).toBe("20\n");
    });

});

/** (That fused steps do the same as fine steps is tested by JavaTestHarness.ts with each java test.) */
describe("fused steps", () => {

    const loop = `int n = 0;
int m = 0;
while (n < 2000000000) {
   n++;
   m = n * 2;
}
println(n);`;

    /** value of a variable of the main program */
    function getValue(t: ProgramTest, identifier: string): any {
        const thread = t.interpreter.scheduler.getCurrentThread()!;
        return thread.s[thread.frames[0].stackBase]["$f_" + identifier];
    }

    test("pause in a loop: at its beginning, all variables have their values, single steps go on from there", async () => {
        const t = await ProgramTest.compile(loop);
        t.interpreter.start();
        for (let i = 0; i < 3; i++) t.tick();
        t.interpreter.pause();
        expect([t.state, t.line]).toEqual(["paused", 3]);
        const n = getValue(t, "n");
        expect(n).toBeGreaterThan(1000);
        expect(getValue(t, "m")).toBe((n * 2) | 0);

        const lines = [];
        for (let i = 0; i < 3; i++) {
            t.interpreter.executeOneStep(false);
            lines.push(t.line);
        }
        expect(lines).toEqual([4, 5, 3]);
        expect(getValue(t, "n")).toBe(n + 1);
        t.interpreter.stop(false);
    });

    test("a breakpoint which is set while the loop runs", async () => {
        const t = await ProgramTest.compile(loop);
        t.interpreter.start();
        for (let i = 0; i < 3; i++) t.tick();
        t.setBreakpoint(5);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 5]);
        const n = getValue(t, "n");
        expect(getValue(t, "m")).toBe(((n - 1) * 2) | 0);

        t.interpreter.start();
        t.tick();
        expect([t.state, t.line, getValue(t, "n")]).toEqual(["paused", 5, n + 1]);

        // without breakpoint, the loop gets fast again
        t.compiler.findModuleByFile(t.file)!.findStep(5)!.clearBreakpoint(5);
        t.interpreter.start();
        for (let i = 0; i < 5; i++) t.tick();
        t.interpreter.pause();
        expect(getValue(t, "n")).toBeGreaterThan(n + 100000);
        t.interpreter.stop(false);
    });

    test("a breakpoint in a small method which has been executed as a whole before", async () => {
        const t = await ProgramTest.compile(`
class A { int x; int inc(int d) {
   x += d;
   return x;
} }
A a = new A();
while (true) { a.inc(1); }`);
        t.interpreter.start();
        for (let i = 0; i < 3; i++) t.tick();
        t.setBreakpoint(4);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 4]);
        expect(t.interpreter.scheduler.getCurrentThread()!.frames.length).toBe(2);
        t.interpreter.stop(false);
    });

    async function countUp(onlyWithSingleReadyThread: boolean): Promise<number> {
        const t = await ProgramTest.compile(`
int counter = 0;
Thread[] threads = new Thread[4];
for (int k = 0; k < 4; k++) {
   threads[k] = new Thread(() -> { for (int i = 0; i < 50000; i++) { int h = counter; h = h + 1; counter = h; } });
   threads[k].start();
}
for (int k = 0; k < 4; k++) threads[k].join();
println(counter);`);
        t.interpreter.stepFusionOptions.onlyWithSingleReadyThread = onlyWithSingleReadyThread;
        t.interpreter.start();
        // 23 steps for each thread: not a multiple of the 5 steps of an iteration
        while (t.interpreter.state == SchedulerState.running) t.interpreter.scheduler.run(4 * 23);
        return Number(t.output);
    }

    test("race conditions: depends on the setting", async () => {
        expect(await countUp(true)).toBeLessThan(190000);
        // (the first iterations aren't fused yet)
        expect(await countUp(false)).toBeGreaterThan(199000);
    });

    test("only code which is executed often is fused, and only if the setting allows it", async () => {
        const buildFusedStep = vi.spyOn(StepFuser, "buildFusedStep");
        try {
            for (const [program, enabled, isFused] of [
                ["int s = 0; for (int i = 0; i < 100; i++) { s += i; } println(s);", true, false],
                ["int s = 0; for (int i = 0; i < 1000; i++) { s += i; } println(s);", true, true],
                ["int s = 0; for (int i = 0; i < 1000; i++) { s += i; } println(s);", false, false]
            ] as [string, boolean, boolean][]) {
                buildFusedStep.mockClear();
                const t = await ProgramTest.compile(program);
                t.interpreter.stepFusionOptions.enabled = enabled;
                t.interpreter.runMainProgramSynchronously();
                expect(buildFusedStep.mock.calls.length > 0).toBe(isFused);
            }
        } finally {
            buildFusedStep.mockRestore();
        }
    });

    test("the options are taken from the settings when a program starts", async () => {
        const values: Record<string, string> = { "compiler.optimize.fuseSteps": "no", "compiler.optimize.fuseStepsOnlyWithSingleThread": "yes" };
        const t = new ProgramTest();
        t.interpreter = new Interpreter({
            printManager: t.printManager,
            main: <any>new Proxy({}, {
                get: (target, name) => name == "getSettings" ? () => ({ getValue: (key: string) => values[key] }) : () => undefined
            })
        });
        await t.compile(`println("a");`);
        t.interpreter.start();
        expect(t.interpreter.stepFusionOptions).toEqual({ enabled: false, onlyWithSingleReadyThread: true });
        t.interpreter.stop(false);
        values["compiler.optimize.fuseSteps"] = "yes";
        values["compiler.optimize.fuseStepsOnlyWithSingleThread"] = "no";
        t.interpreter.start();
        expect(t.interpreter.stepFusionOptions).toEqual({ enabled: true, onlyWithSingleReadyThread: false });
        t.interpreter.stop(false);
    });

    test("a change of the speed inside of a loop takes effect at once", async () => {
        const t = await ProgramTest.compile(`int n = 0;
while (true) {
   n++;
   if (n == 1000) SystemTools.setSpeed(10);
}`);
        t.interpreter.start();
        for (let i = 0; i < 5; i++) t.tick();
        t.interpreter.pause();
        expect(getValue(t, "n")).toBeGreaterThanOrEqual(1000);
        expect(getValue(t, "n")).toBeLessThan(1005);
        t.interpreter.stop(false);
    });

    test("many calls of small methods by a library method don't exceed the call stack of javascript", async () => {
        const t = await ProgramTest.compile(`
ArrayList<Integer> list = new ArrayList<>();
for (int i = 0; i < 20000; i++) list.add((i * 7919) % 20011);
list.sort((a, b) -> a - b);
println(list.get(0) + " " + list.get(19999));`);
        t.interpreter.start();
        await t.runUntilNotRunning(10000);
        expect([t.state, t.output]).toEqual(["stopped", "0 20010\n"]);
    });

    test("slow statements after a fast loop don't block the browser", async () => {
        const t = await ProgramTest.compile(`
int n = 0;
while (n < 100000000) { n++; }
while (true) { int[] a = new int[10000]; }`);
        t.interpreter.start();
        let longestTick = 0;
        for (let i = 0; i < 40; i++) {
            const t0 = performance.now();
            t.tick();
            longestTick = Math.max(longestTick, performance.now() - t0);
        }
        expect(longestTick).toBeLessThan(1000);
        t.interpreter.stop(false);
    });

});

describe("control buttons", () => {

    const info = (state: SchedulerState, more: Partial<ControlButtonsInfo> = {}): ControlButtonsInfo =>
        ({ state: state, hasStartableModule: true, hasTests: false, consoleIsStandalone: false, ...more });

    const active = (i: ControlButtonsInfo) => Object.entries(getActiveControls(i)).filter(([, isActive]) => isActive).map(([action]) => action).sort();

    test("active actions", () => {
        expect(active(info(SchedulerState.not_initialized))).toEqual([]);
        expect(active(info(SchedulerState.running))).toEqual(["pause", "restart", "stop"]);
        expect(active(info(SchedulerState.paused))).toEqual(["gotoCursor", "restart", "start", "stepInto", "stepOut", "stepOver", "stop"]);
        expect(active(info(SchedulerState.stopped, { hasTests: true }))).toEqual(["gotoCursor", "start", "startTests", "stepInto", "stepOver"]);
        expect(active(info(SchedulerState.error))).toEqual(["gotoCursor", "start", "stepInto", "stepOver"]);
        expect(active(info(SchedulerState.stopped, { consoleIsStandalone: true }))).toContain("stop");
        // paused test of a module without main program
        expect(active(info(SchedulerState.paused, { hasStartableModule: false }))).toEqual(["gotoCursor", "start", "stepInto", "stepOut", "stepOver", "stop"]);
    });

    test("start or pause button", () => {
        expect(isStartButtonVisible(info(SchedulerState.stopped))).toBe(true);
        expect(isStartButtonVisible(info(SchedulerState.stopped, { hasStartableModule: false }))).toBe(false);
        expect(isStartButtonVisible(info(SchedulerState.running))).toBe(false);
        expect(isStartButtonVisible(info(SchedulerState.paused, { hasStartableModule: false }))).toBe(true);
    });

});

describe("code of files hidden from the user", () => {

    /** file of a student which has been read-protected by the teacher (see GUIFile) */
    class HiddenFile extends CompilerFile {
        isHiddenFromUser(): boolean {
            return true;
        }
    }

    async function compileWithHiddenFile(program: string): Promise<ProgramTest> {
        const t = new ProgramTest();
        const hiddenFile = new HiddenFile("Hidden.java");
        hiddenFile.setText(`public class Hidden {
   public static int sum(int n) {
      int s = 0;
      for (int i = 0; i < n; i++) s += i;
      return s;
   }
   public static void callBack(Runnable r) {
      r.run();
   }
   public static void fail() {
      int[] a = new int[1];
      a[1] = 2;
   }
}`);
        t.otherFiles.push(hiddenFile);
        await t.compile(program);
        return t;
    }

    test("step into doesn't stop in hidden code, even with setting stepIntoLibraries", async () => {
        const t = await compileWithHiddenFile(`int a = Hidden.sum(3);\nHidden.callBack(() -> {\n   println("callback");\n});\nprintln(a);`);
        t.interpreter.stepIntoLibraries = true;
        t.interpreter.executeOneStep(true);
        t.tick();
        let lines: number[] = [];
        while (t.state == "paused" && lines.indexOf(3) < 0) {
            t.interpreter.executeOneStep(true);
            expect(t.interpreter.scheduler.getCurrentThread()?.currentFrame?.program.isHiddenCode).toBe(false);
            lines.push(t.line!);
        }
        expect(lines.filter(l => l != 1)).toEqual([2, 3]);
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("callback\n3\n");
    });

    test("hidden code runs at full speed and is never shown in a slow program", async () => {
        const t = await compileWithHiddenFile(`int a = Hidden.sum(500);\nprintln(a);`);
        const shown: boolean[] = [];
        const original = t.interpreter.showProgramPointer.bind(t.interpreter);
        t.interpreter.showProgramPointer = (position?: any, tag?: string) => {
            shown.push(!!position?.programOrmoduleOrFile?.isHiddenCode);
            original(position, tag);
        };
        t.interpreter.setStepsPerSecond(10, false);
        t.interpreter.start();
        const t0 = performance.now();
        await t.runUntilNotRunning();
        expect(t.output).toBe("124750\n");
        expect(performance.now() - t0).toBeLessThan(2000);
        expect(shown.length).toBeGreaterThan(0);
        expect(shown.every(isHidden => !isHidden)).toBe(true);
    });

    test("call stack entries of hidden code have neither position nor variables", async () => {
        const t = await compileWithHiddenFile(`Hidden.fail();`);
        const entries: DebuggerCallstackEntry[] = [];
        const thread = () => t.interpreter.scheduler.getCurrentThread();
        t.interpreter.executeOneStep(true);
        t.tick();
        while (thread()?.currentFrame && !thread()!.currentFrame!.program.isHiddenCode) thread()!.run(1, false);
        for (const frame of thread()?.frames ?? []) entries.push(new DebuggerCallstackEntry(frame));
        const hidden = entries.filter(entry => entry.program.isHiddenCode);
        expect(hidden.length).toBe(1);
        expect(hidden[0].range).toBeUndefined();
        expect(hidden[0].symbolTable).toBeUndefined();
        expect(hidden[0].getCaption()).not.toMatch(/:\d/);
        t.interpreter.stop(false);
    });
});

describe("code of user libraries", () => {

    /** library "lib" with a method that loops and a method that calls back */
    async function compileWithLibrary(program: string, interpreterSetup?: (t: ProgramTest) => void): Promise<ProgramTest> {
        const t = new ProgramTest();
        interpreterSetup?.(t);
        const libraryFile = new CompilerFile("lib/Lib.java");
        libraryFile.setText(`public class Lib {
   public static int sum(int n) {
      int s = 0;
      for (int i = 0; i < n; i++) s += i;
      return s;
   }
   public static void callBack(Runnable r) {
      r.run();
   }
}`);
        t.compiler.setUserLibraries([{ versionId: 1, name: "lib", version: 1, files: [libraryFile], systemLibraries: [] }]);
        await t.compile(program);
        return t;
    }

    test("library code runs at full speed in a slow program", async () => {
        const t = await compileWithLibrary(`println(Lib.sum(5000));\nprintln("end");`);
        t.interpreter.setStepsPerSecond(50, false);
        t.interpreter.start();
        const t0 = performance.now();
        await t.runUntilNotRunning();
        expect(t.output).toBe("12497500\nend\n");
        // a few steps of the program at 50 steps/s, not the ~20000 steps of the library
        expect(performance.now() - t0).toBeLessThan(1500);
        expect(t.interpreter.scheduler.stepCountSinceStartOfProgram).toBeGreaterThan(10000);
    });

    test("callbacks from library code into the program run with the program's speed", async () => {
        const t = await compileWithLibrary(`Lib.callBack(() -> {\n   int s = 0;\n   for (int i = 0; i < 20; i++) s += i;\n   println(s);\n});`);
        t.interpreter.setStepsPerSecond(100, false);
        t.interpreter.start();
        const t0 = performance.now();
        await t.runUntilNotRunning();
        expect(t.output).toBe("190\n");
        // the loop of the lambda (~60 steps) runs with the speed limit
        expect(performance.now() - t0).toBeGreaterThan(300);
    });

    test("step into doesn't stop in library code", async () => {
        const t = await compileWithLibrary(`int a = Lib.sum(3);\nLib.callBack(() -> {\n   println("callback");\n});\nprintln(a);`);
        t.interpreter.executeOneStep(true);
        t.tick();
        expect([t.state, t.line]).toEqual(["paused", 1]);
        // step into never stops in library code: Lib.sum is stepped over (the rest of line 1 is the step after the
        // call), from line 2 the next stop is the lambda, which the library calls
        let lines: number[] = [];
        while (t.state == "paused" && lines.indexOf(3) < 0) {
            t.interpreter.executeOneStep(true);
            expect(t.interpreter.scheduler.getCurrentThread()?.currentFrame?.program.isLibraryCode).toBe(false);
            lines.push(t.line!);
        }
        expect(lines.filter(l => l != 1)).toEqual([2, 3]);
        t.interpreter.start();
        t.interpreter.runSynchronously();
        expect(t.output).toBe("callback\n3\n");
    });

    test("program pointer doesn't enter library code in a slow program", async () => {
        const t = await compileWithLibrary(`int a = Lib.sum(500);\nprintln(a);`);
        const shown: boolean[] = [];
        const original = t.interpreter.showProgramPointer.bind(t.interpreter);
        t.interpreter.showProgramPointer = (position?: any, tag?: string) => {
            shown.push(!!position?.programOrmoduleOrFile?.isLibraryCode);
            original(position, tag);
        };
        t.interpreter.setStepsPerSecond(10, false);       // slow enough to show the program pointer
        t.interpreter.start();
        await t.runUntilNotRunning();
        expect(t.output).toBe("124750\n");
        expect(shown.length).toBeGreaterThan(0);
        expect(shown.every(isLibrary => !isLibrary)).toBe(true);
    });

    test("with setting stepIntoLibraries, step into stops in library code", async () => {
        const t = await compileWithLibrary(`int a = Lib.sum(3);\nprintln(a);`);
        t.interpreter.stepIntoLibraries = true;
        t.interpreter.executeOneStep(true);
        t.tick();
        t.interpreter.executeOneStep(true);
        expect(t.state).toBe("paused");
        expect(t.interpreter.scheduler.getCurrentThread()?.currentFrame?.program.isLibraryCode).toBe(true);
        t.interpreter.stop(false);
    });
});
