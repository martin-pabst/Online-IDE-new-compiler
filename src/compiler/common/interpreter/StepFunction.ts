import type { Thread } from "./Thread.ts";

/**
 * Executes a step and returns the index of the step which follows
 */
export type StepFunction = (thread: Thread, stack: any[], stackBase: number) => number;

export type CallbackFunction = (() => void) | undefined;

/**
 * Names of the parameters of step functions in generated code
 */
export class StepParams {
    static thread = "__t";            // type Thread
    static stack = "__s";             // type any[]
    static stackBase = "__sb";        // type number
}

export type Klass = { new(...args: any[]): any, [index: string]: any };
export type KlassObjectRegistry = Record<string, Klass>;
