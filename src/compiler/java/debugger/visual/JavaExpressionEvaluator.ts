import type { Error } from "../../../common/Error";
import type { IMain } from "../../../common/IMain";
import type { Program } from "../../../common/interpreter/Program";
import type { Frame } from "../../../common/interpreter/Frame";
import type { Thread } from "../../../common/interpreter/Thread";
import { VDM } from "../../../common/debugger/visual/VisualDebuggerMessages";
import type { JavaCompiledModule } from "../../module/JavaCompiledModule";
import type { ProgramAndModule } from "../../parser/repl/JavaReplCompiler";
import { JavaRepl } from "../../parser/repl/JavaRepl";
import type { JavaType } from "../../types/JavaType";
import { JavaSynchronousRunner } from "./JavaSynchronousRunner";

/**
 * Where expressions are evaluated: a frame of the running/paused program (selected in the call stack of the
 * debugger view) or - after console statements while no program runs - the console's standalone context.
 */
export type JavaEvaluationContext =
    | { kind: "frame", thread: Thread, frame: Frame }
    | { kind: "standalone", repl: JavaRepl };

type CompiledExpression = { program?: Program, type?: JavaType, error?: string };

export type EvaluationResult = { ok: true, value: any, type: JavaType } | { ok: false, error: string };

/**
 * Evaluates expressions of the visual debugger: they are compiled with the console's compiler in the symbol table of
 * the frame (compiled programs are cached per symbol table, as the visual debugger may evaluate them after each step)
 * and run synchronously by a JavaSynchronousRunner. They may access private and protected fields everywhere, as the
 * debugger view shows these fields, too.
 */
export class JavaExpressionEvaluator {

    #cache: WeakMap<object, Map<string, CompiledExpression>> = new WeakMap();

    constructor(private main: IMain) {
    }

    getRepl(): JavaRepl | undefined {
        let repl = this.main.getRepl();
        return repl instanceof JavaRepl ? repl : undefined;
    }

    #compile(expression: string, context: JavaEvaluationContext): ProgramAndModule | undefined {
        let repl = this.getRepl();
        if (!repl) return undefined;
        if (context.kind == "frame") return repl.compileInFrame(expression, context.frame, false, true);
        return repl.compileStandalone(expression, false, true);
    }

    #getCompiled(expression: string, context: JavaEvaluationContext): CompiledExpression {
        let cacheKey: object | undefined = context.kind == "frame" ? JavaRepl.getSymbolTableOfFrame(context.frame) : undefined;
        let cached = cacheKey ? this.#cache.get(cacheKey)?.get(expression) : undefined;
        if (cached) return cached;

        let compiled: CompiledExpression;
        let programAndModule = this.#compile(expression, context);
        if (!programAndModule) {
            compiled = { error: VDM.notEvaluated() };
        } else {
            let error = programAndModule.module.errors.find(e => e.level == "error");
            let type = <JavaType | undefined>programAndModule.module.returnType;
            if (error) {
                compiled = { error: error.message };
            } else if (!programAndModule.program) {
                compiled = { error: VDM.notEvaluated() };
            } else if (!type || type.identifier == "void") {
                compiled = { error: VDM.noValue() };
            } else {
                programAndModule.module.programsToCompileToFunctions.forEach(program => program.compileToJavascriptFunctions());
                programAndModule.program.isReplProgram = true;
                compiled = { program: programAndModule.program, type: type };
            }
        }

        // the console's variables may change: don't cache in the standalone context
        if (cacheKey) {
            let map = this.#cache.get(cacheKey);
            if (!map) {
                map = new Map();
                this.#cache.set(cacheKey, map);
            }
            map.set(expression, compiled);
        }
        return compiled;
    }

    evaluate(expression: string, context: JavaEvaluationContext, runner: JavaSynchronousRunner): EvaluationResult {
        if (expression.trim() == "") return { ok: false, error: VDM.emptyExpression() };
        let compiled = this.#getCompiled(expression, context);
        if (compiled.error || !compiled.program || !compiled.type) return { ok: false, error: compiled.error ?? VDM.notEvaluated() };

        let result = context.kind == "frame"
            ? runner.runReplProgram(compiled.program, context.thread.s, context.frame.stackBase, context.thread.classes)
            : runner.runReplProgram(compiled.program, context.repl.standaloneThread.s, 0, context.repl.standaloneThread.classes);
        if (result.completed === false) return { ok: false, error: result.error };
        return { ok: true, value: result.value, type: compiled.type };
    }

    /**
     * Errors of expression (error markers in the expression editor)
     */
    check(expression: string, context: JavaEvaluationContext): Error[] {
        return this.#compile(expression, context)?.module.errors ?? [];
    }

    /**
     * Module for code completion and signature help in the expression editor
     */
    compileForCodeAssistance(expression: string, context: JavaEvaluationContext): JavaCompiledModule | undefined {
        return this.#compile(expression, context)?.module;
    }
}
