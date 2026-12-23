/**
 * Console (REPL) for java: statements executed while no program runs (standalone mode, the console's variables are on
 * a stack frame of its own) and while a program is paused (statements run in the frame of the paused method).
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { describe, expect, test } from "vitest";
import type { IMain } from "../compiler/common/IMain";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { ReplReturnValue } from "../compiler/common/repl/ReplReturnValue";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaExecutable } from "../compiler/java/JavaExecutable";
import { JavaRepl } from "../compiler/java/parser/repl/JavaRepl";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

class ConsoleTest {

    interpreter: Interpreter;
    printManager = new StoreOutputPrintManager();
    repl!: JavaRepl;
    compiler = new JavaCompiler();
    file = new CompilerFile("Main.java");

    constructor() {
        this.interpreter = new Interpreter({ printManager: this.printManager });
    }

    /**
     * Compiles program. The console is created afterwards, so that it doesn't reinitialize itself 100 ms after the
     * compilation (see JavaRepl's constructor).
     */
    async compile(program: string) {
        this.file.setText(program);
        this.compiler.setFiles([this.file]);
        const executable = <JavaExecutable>(await this.compiler.compileIfDirty());
        expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

        const main = <IMain><unknown>{
            getInterpreter: () => this.interpreter,
            getRepl: () => this.repl,
            getCurrentWorkspace: () => undefined,
            getBottomDiv: () => undefined,
            getDebugger: () => undefined,
            hideDebugger: () => { },
            showDebugger: () => { }
        };
        this.interpreter.setExecutable(executable);
        this.repl = new JavaRepl(main, this.compiler);
        this.repl.init(executable);
    }

    /**
     * Runs the program until it stops at the breakpoint in line breakpointLine
     */
    runUntilBreakpoint(breakpointLine: number) {
        const module = this.compiler.findModuleByFile(this.file)!;
        module.findStep(breakpointLine)!.setBreakpoint(breakpointLine, true);
        this.interpreter.start();
        this.interpreter.runSynchronously();
        expect(this.interpreter.state).toBe(SchedulerState.paused);
    }

    execute(statement: string): Promise<ReplReturnValue> {
        return this.repl.executeAsync(statement, true);
    }

    /**
     * Text of the value of statement (result of toString()), without the quotes of strings
     */
    async text(statement: string): Promise<string | undefined> {
        const result = await this.execute(statement);
        expect(result?.errors?.filter(e => e.level == "error").map(e => e.message) ?? [], statement).toEqual([]);
        const text: any = result?.text;
        return text?.value ?? text;
    }

    /** Continues the paused program until it ends */
    continueProgram() {
        this.interpreter.start();
        this.interpreter.runSynchronously();
    }

    /** message of the first error of statement */
    async error(statement: string): Promise<string | undefined> {
        const result = await this.execute(statement);
        return result?.errors?.find(e => e.level == "error")?.message;
    }
}

describe("java console without running program", () => {

    test("lambda function which captures a variable of the console", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        await t.text("int x = 5;");
        await t.text("Function<Integer, Integer> f = n -> n + x;");
        expect(await t.text("f.apply(2)")).toBe("7");
    });

    test("lambda function without captured variables, called later", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        await t.text("Runnable r = () -> println(\"hello\");");
        await t.text("r.run();");
        expect(t.printManager.output).toContain("hello");
    });

    test("lambda functions as arguments", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        await t.text("ArrayList<Integer> list = new ArrayList<>();");
        await t.text("list.add(3); list.add(1); list.add(2);");
        await t.text("list.sort((p, q) -> p - q);");
        expect(await t.text("list.toString()")).toBe("[1, 2, 3]");
        await t.text("int sum = 0;");
        await t.text("for (int i : list) { Function<Integer, Integer> twice = n -> 2 * n; sum += twice.apply(i); }");
        expect(await t.text("sum")).toBe("12");
    });

    test("method references", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        await t.text("Function<String, Integer> length = String::length;");
        expect(await t.text("length.apply(\"abcd\")")).toBe("4");
        await t.text("ArrayList<Integer> list = new ArrayList<>();");
        await t.text("Consumer<Integer> add = list::add;");
        await t.text("add.accept(7);");
        expect(await t.text("list.size()")).toBe("1");
    });

    test("switch expressions and switch statements with patterns", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        await t.text("int v = switch (3) { case 3 -> 30; default -> 0; };");
        expect(await t.text("v")).toBe("30");
        expect(await t.text("\"x\" + switch (v) { case 30 -> { int q = 2; yield q * 2; } default -> 0; }")).toBe("x4");
        await t.text("Object o = \"abc\";");
        await t.text("switch (o) { case String s when s.length() > 2 -> println(\"long \" + s); default -> println(\"other\"); }");
        await t.text("switch (v) { case 30 -> println(\"thirty\"); default -> println(\"other\"); }");
        expect(t.printManager.output).toBe("long abc\nthirty\n");
    });

    test("class of the program in a lambda function", async () => {
        const t = new ConsoleTest();
        await t.compile("class Counter { int n; void inc() { n++; } }");
        await t.text("Counter c = new Counter();");
        await t.text("Runnable r = () -> c.inc();");
        await t.text("r.run(); r.run();");
        expect(await t.text("c.n")).toBe("2");
    });

    test("records: toString, accessors, record patterns; record declarations are errors", async () => {
        const t = new ConsoleTest();
        await t.compile("record Point(int x, int y) { }");
        expect(await t.text("new Point(1, 2)")).toBe("Point[x=1, y=2]");
        await t.text("Point p = new Point(3, 4);");
        expect(await t.text("p.x() + p.y()")).toBe("7");
        expect(await t.text("p.equals(new Point(3, 4))")).toBe("true");
        expect(await t.text("p instanceof Point(var a, var b) && a < b")).toBe("true");
        expect(await t.text("2 * switch (p) { case Point(int a, int b) -> a * b; }")).toBe("24");
        expect(await t.error("record Q(int a) { }")).toBeDefined();
    });

    test("anonymous classes are reported as error", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 1;");
        expect(await t.error("Runnable r = new Runnable() { public void run() { } };")).toBeDefined();
        expect(await t.text("1 + 2")).toBe("3");
    });

});

describe("java console in paused program", () => {

    // the console can't declare variables in a paused program, so lambda functions are arguments here
    const program = [
        "new Holder().test(4);",                                                            // 1
        "class Holder {",                                                                   // 2
        "   int field = 10;",                                                               // 3
        "   void test(int p) {",                                                            // 4
        "      int local = 3;",                                                             // 5
        "      println(local + p);",                                                        // 6
        "   }",                                                                             // 7
        "   int applyTo(Function<Integer, Integer> f, int v) { return f.apply(v); }",       // 8
        "   int lengthOf(Function<String, Integer> f, String s) { return f.apply(s); }",    // 9
        "}"].join("\n");

    test("lambda function reads local variables, parameters and fields of the paused method", async () => {
        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(6);
        expect(await t.text("applyTo(n -> n + local + p + field, 100)")).toBe("117");
        expect(await t.text("local")).toBe("3");
        expect(await t.text("p")).toBe("4");
        t.continueProgram();
        expect(t.printManager.output).toContain("7");
    });

    test("switch expression in paused method", async () => {
        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(6);
        expect(await t.text("local + switch (p) { case 4 -> { if (p > 1) yield 10; yield 20; } default -> 0; }")).toBe("13");
        expect(await t.text("local")).toBe("3");
        expect(await t.text("p")).toBe("4");
        // pattern variables would be variables of the paused method
        expect(await t.error("switch ((Object) local) { case Integer i -> println(i); default -> {} }")).toContain("Variable");
        t.continueProgram();
        expect(t.printManager.output).toContain("7");
    });

    test("method reference in paused method", async () => {
        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(6);
        expect(await t.text("lengthOf(String::length, \"abc\") + local")).toBe("6");
        expect(await t.text("applyTo(Math::abs, -5)")).toBe("5");
        t.continueProgram();
        expect(t.printManager.output).toContain("7");
    });

    test("exception in a statement ends the statement, but not the paused program", async () => {
        const t = new ConsoleTest();
        await t.compile(program.replace("println(local + p);", "try { println(local + p); } catch (Exception e) { println(\"caught\"); }"));
        t.runUntilBreakpoint(6);
        t.interpreter.executeOneStep(false);
        const result = await t.execute("applyTo(n -> n / 0, 1)");
        expect(result?.value).toBeUndefined();
        expect(t.interpreter.exception?.getIdentifier()).toBe("java.lang.ArithmeticException");
        expect(t.interpreter.state).toBe(SchedulerState.paused);
        expect(await t.text("local")).toBe("3");
        t.continueProgram();
        expect(t.printManager.output).toBe("7\n");
        expect(t.interpreter.state).toBe(SchedulerState.stopped);
    });

    test("synchronous evaluation (tooltips) doesn't continue the program", async () => {
        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(6);
        expect(t.repl.executeSynchronously("local + p")?.value).toBe(7);
        expect(t.interpreter.state).toBe(SchedulerState.paused);
        expect(t.printManager.output).toBe("");
        // can't be done synchronously
        expect(t.repl.executeSynchronously("Thread.sleep(10)")).toBeUndefined();
        expect(t.repl.executeSynchronously("applyTo(n -> n / 0, 1)")?.value).toBeUndefined();
        expect(t.repl.executeSynchronously("local")?.value).toBe(3);
        t.continueProgram();
        expect(t.printManager.output).toBe("7\n");
    });

    test("statement while the paused thread sleeps", async () => {
        const t = new ConsoleTest();
        await t.compile("int a = 5;\nThread.sleep(100);\nprintln(a);");
        t.interpreter.start();
        t.interpreter.runSynchronously();
        t.interpreter.pause();
        expect(t.interpreter.state).toBe(SchedulerState.paused);
        expect(await t.text("a + 1")).toBe("6");
        await t.text("a = 7;");
        expect(t.repl.executeSynchronously("a")?.value).toBe(7);

        // it still sleeps
        t.continueProgram();
        expect(t.printManager.output).toBe("");
        await new Promise(resolve => setTimeout(resolve, 150));
        t.interpreter.runSynchronously();
        expect(t.printManager.output).toBe("7\n");
        expect(t.interpreter.state).toBe(SchedulerState.stopped);
    });

    test("statement which sleeps", async () => {
        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(6);
        await t.text("Thread.sleep(20);");
        expect(t.interpreter.state).toBe(SchedulerState.paused);
        expect(await t.text("local")).toBe("3");
        t.continueProgram();
        expect(t.printManager.output).toBe("7\n");
    });

    test("variables and methods of the main program", async () => {
        const t = new ConsoleTest();
        await t.compile([
            "int x = 5;",                                                   // 1
            "int twice(int n) {",                                           // 2
            "   return 2 * n;",                                             // 3
            "}",                                                            // 4
            "Runnable r = () -> {",                                         // 5
            "   println(x);",                                               // 6
            "};",                                                           // 7
            "println(x);",                                                  // 8
            "r.run();",                                                     // 9
            "println(twice(1));"].join("\n"));                              // 10

        t.runUntilBreakpoint(8);
        expect(await t.text("twice(x)")).toBe("10");
        await t.text("x = 7;");
        expect(await t.text("this.x")).toBe("7");
        t.continueProgram();
        expect(t.printManager.output).toBe("7\n7\n2\n");
    });

    test("variables and methods of the main program, paused in a method or a lambda function of the main program", async () => {
        const program = [
            "int x = 5;",                                                   // 1
            "int twice(int n) {",                                           // 2
            "   return 2 * n;",                                             // 3
            "}",                                                            // 4
            "Runnable r = () -> {",                                         // 5
            "   println(twice(x));",                                        // 6
            "};",                                                           // 7
            "r.run();"].join("\n");                                         // 8

        const t = new ConsoleTest();
        await t.compile(program);
        t.runUntilBreakpoint(3);
        expect(await t.text("n + x")).toBe("10");
        await t.text("x = 7;");
        expect(await t.text("twice(x)")).toBe("14");
        t.continueProgram();
        expect(t.printManager.output).toBe("10\n");

        const t1 = new ConsoleTest();
        await t1.compile(program);
        t1.runUntilBreakpoint(6);
        await t1.text("x = 7;");
        expect(await t1.text("twice(x)")).toBe("14");
        t1.continueProgram();
        expect(t1.printManager.output).toBe("14\n");
    });

});
