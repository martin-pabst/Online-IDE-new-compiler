import type { Error } from "../../../common/Error";
import type { IMain } from "../../../common/IMain";
import { SchedulerState } from "../../../common/interpreter/SchedulerState";
import { ProgrammingLanguageData } from "../../../common/programminglanguage/ProgrammingLanguageData";
import type { ExpressionEditorContext } from "../../../common/debugger/visual/ExpressionEditorRegistry";
import type { VisualDebuggerLanguageSupport } from "../../../common/debugger/visual/VisualDebugger";
import { configurationToJava } from "../../../common/debugger/visual/VisualDebuggerApi";
import type { VisualDebuggerConfiguration } from "../../../common/debugger/visual/VisualDebuggerConfiguration";
import { JavaRepl } from "../../parser/repl/JavaRepl";
import { JavaDebugger } from "../JavaDebugger";
import { JavaDataFetcher } from "./JavaDataFetcher";
import type { JavaEvaluationContext } from "./JavaExpressionEvaluator";
import { JavaVisualizableValues } from "./JavaVisualizableValues";

/** below this speed the visual debugger is updated after each step (like the debugger view) */
const MAX_STEPS_PER_SECOND_FOR_UPDATES = 20;

/**
 * Visual debugger for java programs (see VisualDebugger)
 */
export class JavaVisualDebuggerSupport implements VisualDebuggerLanguageSupport {

    monacoLanguageId = ProgrammingLanguageData.Java.monacoLanguageSelector;
    fetcher: JavaDataFetcher;
    thisExpression = "this";

    constructor(private main: IMain) {
        this.fetcher = new JavaDataFetcher(main, () => this.getContext());
    }

    /**
     * Where expressions are evaluated: in the frame selected in the debugger view's call stack while the program is
     * paused or runs with less than 20 steps/s, in the console's context after console statements. undefined: the
     * program runs at higher speed.
     */
    getContext(): JavaEvaluationContext | undefined {
        let interpreter = this.main.getInterpreter();
        if (!interpreter) return undefined;
        let repl = this.main.getRepl();
        let state = interpreter.state;
        let slow = state == SchedulerState.running && !interpreter.isMaxSpeed
            && (interpreter.stepsPerSecondGoal ?? Infinity) < MAX_STEPS_PER_SECOND_FOR_UPDATES;

        let debugger_ = this.main.getDebugger();
        if ((state == SchedulerState.paused || slow) && debugger_ instanceof JavaDebugger) {
            let selected = debugger_.getSelectedFrame();
            if (selected && !selected.frame.program.isReplProgram) {
                return { kind: "frame", thread: selected.thread, frame: selected.frame };
            }
        }
        if (repl instanceof JavaRepl && repl.state == "standalone" && state != SchedulerState.running && repl.standaloneThread) {
            return { kind: "standalone", repl: repl };
        }
        return undefined;
    }

    /** for the context menu of the debugger view's variables and watch expressions */
    getVisualizableValues(): JavaVisualizableValues {
        return new JavaVisualizableValues(this.main, this.fetcher.getEvaluator(), () => this.getContext());
    }

    toSource(configuration: VisualDebuggerConfiguration): string {
        return configurationToJava(configuration);
    }

    checkExpression(expression: string): Error[] | undefined {
        let context = this.getContext();
        if (!context || expression.trim() == "") return context ? [] : undefined;
        return this.fetcher.getEvaluator().check(expression, context);
    }

    codeAssistance(): ExpressionEditorContext | undefined {
        return {
            main: this.main,
            compileForCodeAssistance: (text: string) => {
                let context = this.getContext();
                return context ? this.fetcher.getEvaluator().compileForCodeAssistance(text, context) : undefined;
            }
        };
    }
}
