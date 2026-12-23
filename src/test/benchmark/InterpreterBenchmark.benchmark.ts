/**
 * Benchmark of the interpreter: typical java programs, run like the RunLoop runs them (Scheduler.run in big batches).
 *
 *   npm run benchmark                    compares with baseline.json
 *   npm run benchmark -- -t fib          only one program
 *   UPDATE_BASELINE=1 npm run benchmark  writes a new baseline.json
 *
 * Absolute times depend on the computer, so each time is divided by the time of a small piece of pure javascript
 * ("calibration") before it is compared with the baseline. Differences below ~10 % are noise.
 *
 * Beware: vitest turns every read of an imported binding (e.g. of an enum constant) into a function call. Neither the
 * production bundle nor the browser's native modules do this, so code which reads them in a hot loop looks far slower
 * here than it is in the IDE.
 */
import { Interpreter } from "../../compiler/common/interpreter/Interpreter";
import { readFileSync, writeFileSync } from "fs";
import path from "path";
import { afterAll, expect, test } from "vitest";
import { SchedulerState } from "../../compiler/common/interpreter/SchedulerState";
import { CompilerFile } from "../../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../../compiler/java/JavaCompiler";
import { JavaLibraryManager } from "../../compiler/java/runtime/JavaLibraryManager";
import { StoreOutputPrintManager } from "../StoreOutputPrintManager";

const PROGRAMS: Record<string, { program: string, output: string }> = {
    loop: {
        program: `
long sum = 0;
for (int i = 0; i < 20000000; i++) { sum += i; }
println(sum);`, output: "199999990000000\n"
    },
    fib: {
        program: `
println(fib(27));
int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }`, output: "196418\n"
    },
    instanceCalls: {
        program: `
class Counter { int value; void inc() { value++; } int get() { return value; } }
Counter c = new Counter();
for (int i = 0; i < 3000000; i++) { c.inc(); }
println(c.get());`, output: "3000000\n"
    },
    newObjects: {
        program: `
class P { int x; int y; P(int x, int y) { this.x = x; this.y = y; } }
long s = 0;
for (int i = 0; i < 1000000; i++) { P p = new P(i, i + 1); s += p.y - p.x; }
println(s);`, output: "1000000\n"
    },
    bubbleSort: {
        program: `
int n = 2000;
int[] a = new int[n];
for (int i = 0; i < n; i++) a[i] = (i * 7919) % n;
for (int i = 0; i < n - 1; i++)
   for (int j = 0; j < n - 1 - i; j++)
      if (a[j] > a[j + 1]) { int h = a[j]; a[j] = a[j + 1]; a[j + 1] = h; }
println(a[0] + " " + a[n - 1]);`, output: "0 1999\n"
    },
    tryCatch: {
        program: `
long s = 0;
for (int i = 0; i < 3000000; i++) { try { s += i; } catch (Exception e) { s = 0; } }
println(s);`, output: "4499998500000\n"
    },
    arrayList: {
        program: `
ArrayList<Integer> list = new ArrayList<>();
for (int i = 0; i < 1000000; i++) list.add(i);
long s = 0;
for (int i = 0; i < list.size(); i++) s += list.get(i);
println(s);`, output: "499999500000\n"
    },
    virtualCalls: {
        program: `
Fig[] shapes = new Fig[100];
for (int i = 0; i < 100; i++) { if (i % 2 == 0) shapes[i] = new Sq(i); else shapes[i] = new Ci(i); }
double total = 0;
for (int k = 0; k < 20000; k++) for (int i = 0; i < 100; i++) total += shapes[i].area();
println(total > 0);
interface Fig { double area(); }
class Sq implements Fig { double a; Sq(double a) { this.a = a; } public double area() { return a * a; } }
class Ci implements Fig { double r; Ci(double r) { this.r = r; } public double area() { return 3.14 * r * r; } }`, output: "true\n"
    },
    synchronizedCalls: {
        program: `
class Acc { int v; synchronized void add(int x) { v += x; } }
Acc acc = new Acc();
for (int i = 0; i < 1000000; i++) acc.add(1);
println(acc.v);`, output: "1000000\n"
    },
    stringConcat: {
        program: `
String s = "";
int count = 0;
for (int i = 0; i < 300000; i++) { s = "a" + i + "b"; count += s.length(); }
println(count);`, output: "2288890\n"
    },
    intStream: {
        program: `
println(IntStream.range(0, 1000000).filter(i -> i % 3 == 0).map(i -> i * 2).sum());`, output: "-1673782422\n"
    },
    streams: {
        program: `
List<Integer> list = IntStream.range(0, 200000).boxed().toList();
println(list.stream().filter(x -> x % 2 == 0).map(x -> x + 1).collect(Collectors.toList()).size());
println(list.stream().collect(Collectors.groupingBy(x -> x % 10, Collectors.counting())).get(3));`, output: "100000\n20000\n"
    }
};

const RUNS = 5;
const BASELINE_FILE = path.join(import.meta.dirname, "baseline.json");

/** relative: best time / calibration time; ms, steps: only for information */
type Result = { relative: number, ms: number, steps: number };

const results: Record<string, Result> = {};

/** Time of a fixed amount of work which doesn't depend on the interpreter */
function calibrate(): number {
    let best = Infinity;
    for (let run = 0; run < 5; run++) {
        const stack: any[] = [0, 0];
        const functions = [(s: any[]) => { s[0] += s[1]; return 1; }, (s: any[]) => { s[1] = s[1] + 1 | 0; return 0; }];
        const t0 = performance.now();
        let index = 0;
        for (let i = 0; i < 20_000_000; i++) index = functions[index](stack);
        best = Math.min(best, performance.now() - t0);
    }
    return best;
}

async function measure(name: string): Promise<Result> {
    const compiler = new JavaCompiler();
    new JavaLibraryManager().addLibrariesToCompiler(compiler);
    const file = new CompilerFile("Main.java");
    file.setText(PROGRAMS[name].program);
    compiler.setFiles([file]);
    const executable = (await compiler.compileIfDirty())!;
    expect(executable.getAllErrors().filter(e => e.level == "error").map(e => e.message)).toEqual([]);

    const printManager = new StoreOutputPrintManager();
    const interpreter = new Interpreter({ printManager: printManager });
    interpreter.setExecutable(executable);

    let best = Infinity;
    let steps = 0;
    for (let run = 0; run < RUNS; run++) {
        interpreter.start();
        const t0 = performance.now();
        while (interpreter.state == SchedulerState.running) interpreter.scheduler.run(100000);
        best = Math.min(best, performance.now() - t0);
        steps = interpreter.scheduler.stepCountSinceStartOfProgram;
        expect(printManager.output).toBe(PROGRAMS[name].output);
    }
    return { relative: best, ms: best, steps: steps };
}

const calibration = calibrate();

test.each(Object.keys(PROGRAMS))("%s", { timeout: 120000 }, async (name) => {
    const result = await measure(name);
    result.relative = result.ms / calibration;
    results[name] = result;
});

afterAll(() => {
    let baseline: Record<string, Result> = {};
    try {
        baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf-8"));
    } catch (e) {
        // first run
    }

    const lines = [`calibration: ${calibration.toFixed(0)} ms`,
        "program".padEnd(20) + "ms".padStart(8) + "M steps/s".padStart(11) + "ns/step".padStart(9) + "time vs. baseline".padStart(19)];
    for (const [name, r] of Object.entries(results)) {
        const b = baseline[name];
        const change = b ? `${(100 * r.relative / b.relative).toFixed(0)} %` : "-";
        lines.push(name.padEnd(20) + r.ms.toFixed(0).padStart(8) + (r.steps / r.ms / 1000).toFixed(1).padStart(11)
            + (r.ms * 1e6 / r.steps).toFixed(1).padStart(9) + change.padStart(19));
    }
    console.log(lines.join("\n"));

    if (process.env.UPDATE_BASELINE) {
        const rounded = Object.entries({ ...baseline, ...results }).map(([name, r]) =>
            [name, { relative: Number(r.relative.toFixed(3)), ms: Math.round(r.ms), steps: r.steps }]);
        writeFileSync(BASELINE_FILE, JSON.stringify(Object.fromEntries(rounded), undefined, 4) + "\n");
    }
});
