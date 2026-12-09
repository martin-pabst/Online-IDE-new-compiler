/**
 * Tests of JavaCompiler's incremental compilation and of its interplay with the event loop: the compiler
 * yields now and then (CompilingProgressManager), so the user may edit files and trigger new runs meanwhile.
 */
import "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { describe, expect, test, vi } from "vitest";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";

/** File whose version changes with every edit, like the files of the IDE (version of the monaco model) */
class VersionedFile extends CompilerFile {
    setText(text: string) {
        this.localVersion++;
        super.setText(text);
    }
}

function file(name: string, text: string): VersionedFile {
    const f = new VersionedFile(name);
    f.setText(text);
    return f;
}

describe("JavaCompiler", () => {

    test("an edit made while the compiler yields keeps the module dirty", async () => {
        const main = file("Main.java", 'println("a");');
        const compiler = new JavaCompiler();
        compiler.setFiles([main]);

        const compilation = compiler.compileIfDirty();  // runs until its first await, after reading the file
        main.setText('println("b");');
        await compilation;

        const module = compiler.findModuleByFile(main)!;
        expect(module.isDirty()).toBe(true);

        await compiler.compileIfDirty();
        expect(module.isDirty()).toBe(false);
    });

    test("triggerCompile never starts a second run while one is in progress", async () => {
        const compiler = new JavaCompiler();
        let running = 0, maxRunning = 0, runs = 0;
        let finishRun = () => { };

        compiler.compileIfDirty = async () => {
            runs++;
            running++;
            maxRunning = Math.max(maxRunning, running);
            compiler.lastTimeCompilationStarted = -1e9;     // no minimum time between two runs
            await new Promise<void>(resolve => finishRun = resolve);
            running--;
            return undefined;
        };

        compiler.triggerCompile();
        await vi.waitUntil(() => runs == 1);

        for (let i = 0; i < 5; i++) compiler.triggerCompile();     // e.g. the user types while the compiler runs
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(runs).toBe(1);

        finishRun();
        await vi.waitUntil(() => runs == 2);    // the edits get compiled after the first run
        finishRun();
        await new Promise(resolve => setTimeout(resolve, 50));

        expect(runs).toBe(2);
        expect(maxRunning).toBe(1);
    });

    test("finishPendingCompilation compiles a scheduled compilation at once", async () => {
        const main = file("Main.java", 'println("a");');
        const compiler = new JavaCompiler();
        compiler.setFiles([main]);
        await compiler.compileIfDirty();

        main.setText('println("b");');
        compiler.lastTimeCompilationStarted = performance.now();   // the scheduled run would start after 800 ms
        compiler.triggerCompile();

        const t0 = performance.now();
        await compiler.finishPendingCompilation();
        expect(performance.now() - t0).toBeLessThan(500);
        expect(compiler.findModuleByFile(main)!.isDirty()).toBe(false);
    });

    test("finishPendingCompilation waits for a running compilation and compiles the edits made meanwhile", async () => {
        const compiler = new JavaCompiler();
        let running = 0, maxRunning = 0, runs = 0;
        let finishRun = () => { };

        compiler.compileIfDirty = async () => {
            runs++;
            running++;
            maxRunning = Math.max(maxRunning, running);
            compiler.lastTimeCompilationStarted = -1e9;
            await new Promise<void>(resolve => finishRun = resolve);
            running--;
            return undefined;
        };

        compiler.triggerCompile();
        await vi.waitUntil(() => runs == 1);
        compiler.triggerCompile();      // an edit while the compiler runs

        let finished = false;
        const waiting = compiler.finishPendingCompilation().then(() => finished = true);
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(finished).toBe(false);

        finishRun();
        await vi.waitUntil(() => runs == 2);    // the edit gets compiled right after the first run
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(finished).toBe(false);

        finishRun();
        await waiting;
        expect(runs).toBe(2);
        expect(maxRunning).toBe(1);
    });

    test("only programs of recompiled modules get new javascript functions", async () => {
        const a = file("A.java", "class A { int f() { return 1; } }");
        const b = file("B.java", "class B { int g() { return 2; } }");
        const compiler = new JavaCompiler();
        compiler.setFiles([a, b]);

        const firstStep = (f: CompilerFile, methodIdentifierWithClass: string) => compiler.findModuleByFile(f)!
            .programsToCompileToFunctions.find(p => p.methodIdentifierWithClass == methodIdentifierWithClass)!.stepsSingle[0];

        await compiler.compileIfDirty();
        // compileIfDirty compiles the steps itself, so Interpreter.setExecutable doesn't have to
        const runOfB = firstStep(b, "B.g").run;
        expect(runOfB).toBeDefined();

        a.setText("class A { int f() { return 3; } }");
        const executable = await compiler.compileIfDirty();

        expect(compiler.findModuleByFile(b)!.isDirty()).toBe(false);
        expect(firstStep(b, "B.g").run).toBe(runOfB);
        expect(firstStep(a, "A.f").run).toBeDefined();
        expect(firstStep(a, "A.f").codeAsString).toContain("3");

        executable!.compileToJavascript();
        expect(executable!.isCompiledToJavascript).toBe(true);
        expect(firstStep(b, "B.g").run).toBe(runOfB);
    });

});
