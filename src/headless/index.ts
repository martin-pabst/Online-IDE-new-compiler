import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { JavaLibraryManager } from "../compiler/java/runtime/JavaLibraryManager";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { IPrintManager } from "../compiler/common/interpreter/IPrintManager";
import { NRWListClass } from "../compiler/java/runtime/modules/nrw/NRWListClass";
import { NRWQueueClass } from "../compiler/java/runtime/modules/nrw/NRWQueueClass";
import { NRWStackClass } from "../compiler/java/runtime/modules/nrw/NRWStackClass";

/**
 * Headless compile and run of a Java program with the NRW Abitur classes,
 * without any DOM. Time is simulated: the program runs in slices of scheduler
 * steps, never on a real timer, so results are deterministic and a runaway
 * loop ends after `maxSteps`.
 *
 * The import of Interpreter has to come before the import of JavaCompiler:
 * the other order breaks an import cycle.
 */

/** A compiler error at a source position. DOM-free. */
export interface CompileError {
  line: number;
  column: number;
  message: string;
}

/** One recorded call of a native NRW method. DOM-free. */
export interface NrwOp {
  cls: "List" | "Queue" | "Stack";
  method: string;
}

/** The result of one run. DOM-free. */
export interface RunOutput {
  /** "error" = compile error or uncaught exception, "stopped" = step budget used up. */
  status: "ok" | "error" | "stopped";
  compileErrors: CompileError[];
  exception?: string;
  output: string;
  steps: number;
  ops: NrwOp[];
}

/** Budgets for one run. DOM-free. */
export interface RunOptions {
  maxSteps?: number;
  /** Ops beyond this many are not recorded (a loop must not fill the memory). */
  maxOps?: number;
}

/** Collects stdout of a headless run; nothing is rendered. Internal. */
class CapturePrintManager extends IPrintManager {
  output = "";
  isTestPrintManager(): boolean {
    return true;
  }
  printHtmlElement(): void {}
  printIntern(text: string | undefined, withNewline: boolean): void {
    if (text === undefined || text.startsWith("Execution")) return;
    this.output += text;
    if (withNewline) this.output += "\n";
  }
  clear(): void {
    this.output = "";
  }
  flush(): void {}
}

/** Native NRW methods to observe, by the fork's implementation names. */
const OBSERVED: Array<{ klass: { prototype: object }; cls: NrwOp["cls"]; methods: string[] }> = [
  { klass: NRWListClass, cls: "List", methods: ["toFirst", "toLast", "next", "insert", "append", "concat", "remove", "setContent"] },
  { klass: NRWQueueClass, cls: "Queue", methods: ["enqueue", "dequeue"] },
  { klass: NRWStackClass, cls: "Stack", methods: ["push", "pop"] },
];

/**
 * The compiler copies every native method onto the prototype under an
 * internal name (`_mn$remove$void$`) while compiling, so the wrapping happens
 * after compiling, and is undone after the run.
 *
 * Only the outermost call is recorded: natives call each other (`append` uses
 * `insert`), and the log must show what the program called, not how the
 * library implements it.
 */
function observe(ops: NrwOp[], maxOps: number): () => void {
  const restore: Array<() => void> = [];
  let depth = 0;
  for (const { klass, cls, methods } of OBSERVED) {
    const proto = klass.prototype as Record<string, unknown>;
    for (const method of methods) {
      const native = proto[`_${method}`];
      if (typeof native !== "function") continue;
      for (const key of Object.getOwnPropertyNames(proto)) {
        if (proto[key] !== native) continue;
        const orig = native as (...a: unknown[]) => unknown;
        proto[key] = function (this: unknown, ...a: unknown[]) {
          if (depth === 0 && ops.length < maxOps) ops.push({ cls, method });
          depth++;
          try {
            return orig.apply(this, a);
          } finally {
            depth--;
          }
        };
        restore.push(() => (proto[key] = orig));
      }
    }
  }
  return () => restore.forEach((r) => r());
}

/**
 * Compiles Java source with the NRW libraries and returns the compiler errors
 * of level "error" plus, when there are none, the executable. DOM-free: no
 * editor, no monaco model, no output panel is involved.
 */
export async function compileJava(source: string): Promise<{ errors: CompileError[]; executable?: unknown }> {
  const file = new CompilerFile();
  file.setText(source);
  const compiler = new JavaCompiler();
  const libs = new JavaLibraryManager();
  libs.addLibraries("nrw");
  libs.addLibrariesToCompiler(compiler);
  compiler.setFiles([file as never]);
  const executable = await compiler.compileIfDirty();
  const errors = (executable?.getAllErrors() ?? [])
    .filter((e) => e.level == "error")
    .map((e) => ({ line: e.range.startLineNumber, column: e.range.startColumn, message: e.message }));
  return errors.length > 0 || !executable ? { errors } : { errors, executable };
}

/**
 * Compiles and runs Java source with the NRW libraries and returns output,
 * step count, recorded NRW operations and how the program ended. DOM-free: the
 * program runs in a step loop of this function, not on an interpreter timer.
 */
export async function runJava(source: string, opts: RunOptions = {}): Promise<RunOutput> {
  const maxSteps = opts.maxSteps ?? 200_000;
  const { errors, executable } = await compileJava(source);
  if (!executable) return { status: "error", compileErrors: errors, output: "", steps: 0, ops: [] };

  const ops: NrwOp[] = [];
  const unobserve = observe(ops, opts.maxOps ?? 10_000);
  const out = new CapturePrintManager();
  const interpreter = new Interpreter(out);
  try {
    interpreter.setExecutable(executable as never);
    interpreter.isExternalTimer = true;
    interpreter.start();
    const scheduler = interpreter.scheduler;
    scheduler.runsSynchronously = true;
    scheduler.setState(SchedulerState.running);
    let stopped = false;
    while (scheduler.state == SchedulerState.running) {
      if (scheduler.stepCountSinceStartOfProgram > maxSteps) {
        stopped = true;
        scheduler.setState(SchedulerState.stopped);
        break;
      }
      // 0 = nothingMoreToDo in SchedulerExitState
      if ((scheduler.run(1000) as unknown as number) == 0) break;
    }
    scheduler.runsSynchronously = false;
    const steps = scheduler.stepCountSinceStartOfProgram;
    const exception = (interpreter as unknown as { exception?: { message?: string } }).exception;
    if (stopped) return { status: "stopped", compileErrors: [], output: out.output, steps, ops };
    if (exception) return { status: "error", compileErrors: [], exception: exception.message ?? "Exception", output: out.output, steps, ops };
    return { status: "ok", compileErrors: [], output: out.output, steps, ops };
  } finally {
    interpreter.dispose();
    unobserve();
  }
}
