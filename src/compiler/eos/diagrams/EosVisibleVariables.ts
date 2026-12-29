import type { BaseSymbolTable } from "../../common/BaseSymbolTable";
import type { Interpreter } from "../../common/interpreter/Interpreter";
import type { Repl } from "../../common/repl/Repl";
import { EosSymbolTable, type EosVariable } from "../checker/EosSymbols";
import { nameKey } from "../EosNames";
import { EosRepl } from "../repl/EosRepl";
import { EosObject } from "../runtime/EosObject";
import { EosRuntime } from "../runtime/EosRuntime";

export type EosObjectVariable = { variable: EosVariable, value: EosObject };

/**
 * Variables which contain an object (not those of simple types like Integer) and are visible at the current position of the program: those of the current method, then the
 * global ones. After the end of the program: its global variables (their figures are still drawn) and those of the console.
 */
export function getVisibleObjectVariables(interpreter: Interpreter, repl?: Repl): EosObjectVariable[] {
    if (interpreter.isRunningOrPaused()) {
        const thread = interpreter.scheduler.getCurrentThread();
        // a statement of the console may be on top of the paused method
        const frame = thread?.frames.findLast(f => !f.program.isReplProgram);
        if (frame) return collect(frame.program.symbolTable, thread!.s, frame.stackBase);
    }

    if (repl instanceof EosRepl && repl.state == "standalone") {
        return collect(repl.standaloneSymbolTable, repl.standaloneThread.s, 0);
    }

    const programObject = EosRuntime.of(interpreter).programObject;
    return collect(programObject?.module?.globals, [programObject], 0);
}

function collect(table: BaseSymbolTable | undefined, stack: any[], stackBase: number): EosObjectVariable[] {
    const variables: Map<string, { variable: EosVariable, value: any }> = new Map();
    for (; table instanceof EosSymbolTable; table = table.parent) {
        for (const variable of table.getVariables()) {
            const key = nameKey(variable.identifier);
            const value = variable.getValue(stack, stackBase);
            // (a local variable hides the global one with the same name, even if it is of a simple type)
            if (value != null && !variables.has(key)) variables.set(key, { variable, value });
        }
    }
    return [...variables.values()].filter(v => v.value instanceof EosObject);
}
