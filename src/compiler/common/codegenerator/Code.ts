import type { Program } from "../interpreter/Program";
import { Step } from "../interpreter/Step";
import { Marker, type LeavePart, type StepPart } from "../interpreter/StepCode";
import { StepParams } from "../interpreter/StepFunction";
import type { Thread } from "../interpreter/Thread";
import type { IRange } from "../range/Range";

/**
 * Generated code is a flat list of operations (Op). The linker (see link below) cuts it into steps:
 * each step becomes a javascript function which returns the index of the next step. That's what makes
 * single stepping, breakpoints, speed control and simulated threads possible.
 * (Used by the code generators of all languages which are compiled to steps: java, EOS.)
 */

/** e.g. __t.leaveByReturn (type check: the method exists) */
function threadMember(name: keyof Thread): string {
    return StepParams.thread + "." + name;
}

/** Javascript code for the function of a fine step */
export function replaceMarkers(code: string): string {
    return Marker.replace(code, index => `${StepParams.stack}[${StepParams.stackBase}${index != 0 ? " + " + index : ""}]`, "this");
}

/**
 * Jump target. After linking, stepIndex is the index of the step the label is in.
 */
export class Label {
    stepIndex: number = -1;
}

/**
 * Step boundary: the current step returns the index of the next step.
 * afterCall: see CALL_STEP
 */
export type StepOp = { readonly k: "step", readonly afterCall?: boolean };

/**
 * Jump to label: "return <stepIndex of label>;" or "return via(<stepIndex of label>)". via gives a function call which
 * returns the index of the next step (e.g. the beginning of a finally block which is executed before the jump).
 */
export type JumpOp = { readonly k: "jump", readonly to: Label, readonly range?: IRange, readonly via?: (stepIndex: number) => string };

/** Leaves the method by a return or throw statement. */
export type LeaveOp = { readonly k: "leave", readonly part: LeavePart };

/** Source position of the code around it (range of the step for the debugger). */
export type RangeOp = { readonly k: "range", readonly range: IRange };

/**
 * Called by link() during its second pass with the Step currently being built at this position.
 * Labels already have their step indices then, but the Step has not yet been finished or run; this is
 * used to attach compile-time metadata such as catch-block information.
 */
export type HookOp = { readonly k: "hook", readonly fn: (step: Step) => void };

/**
 * Code which can't be built before linking because it depends on the program or on the step indices of labels.
 */
export type LateCodeOp = { readonly k: "lateCode", readonly build: (program: Program) => string };

/** The following code is inside of this block (see Step.enclosingBlock). */
export type BlockOp = { readonly k: "block", readonly block: object | undefined };

/** Declares a javascript variable which is local to the step containing this position. */
export type RegisterOp = { readonly k: "register", readonly name: string };

/**
 * Code which doesn't need a step of its own, e.g. discarding the return value of a method call: a step boundary
 * directly following it is dropped, so it runs at the beginning of the next step - unless a label follows, which
 * would then be the target of jumps. range is used if the step has no range otherwise.
 */
export type CleanupOp = { readonly k: "cleanup", readonly code: string, readonly range?: IRange };

export type Op = string | Label | StepOp | JumpOp | LeaveOp | RangeOp | HookOp | LateCodeOp | BlockOp | RegisterOp | CleanupOp;

export type Code = Op[];

export const STEP: StepOp = { k: "step" };

/**
 * Step boundary after a call of a java method or anything else which may change the current frame or stop the thread:
 * the interpreter gets control before the next step if this has happened (see StepFuser). Every such call has to be
 * followed by this step boundary instead of STEP (the test harnesses check this).
 */
export const CALL_STEP: StepOp = { k: "step", afterCall: true };

export function jump(to: Label, range?: IRange, via?: (stepIndex: number) => string): JumpOp {
    return { k: "jump", to, range, via };
}

/**
 * @param leavesHandlers the statement is inside of a try statement, a synchronized block, ... of the method
 */
export function returnOp(value: string = "", leavesHandlers: boolean = false): LeaveOp {
    return { k: "leave", part: { kind: "return", value, leavesHandlers } };
}

export function throwOp(value: string): LeaveOp {
    return { k: "leave", part: { kind: "throw", value } };
}

export function lateCode(build: (program: Program) => string): LateCodeOp {
    return { k: "lateCode", build };
}

/** Source position of the following code; empty if range is undefined. */
export function at(range: IRange | undefined): Code {
    return range ? [{ k: "range", range }] : [];
}

export function hook(fn: (step: Step) => void): HookOp {
    return { k: "hook", fn };
}

export function cleanup(code: string, range?: IRange): CleanupOp {
    return { k: "cleanup", code, range };
}

/** Does code contain anything to execute (besides labels, ranges, hooks, blocks and step boundaries)? */
export function isEmptyCode(code: Code): boolean {
    return code.every(op => typeof op == "string" ? op.trim() == "" : (op instanceof Label || op.k == "step" || op.k == "range" || op.k == "hook" || op.k == "block"));
}

/**
 * Cuts code into steps and stores them in program.stepsSingle.
 */
export function link(code: Code, program: Program, identifier: string): void {

    // logCode(code, identifier);

    // pass 1: drop step boundaries which would end an empty step (e.g. one which only holds labels) or a step which
    // only holds cleanup code; number the labels
    const ops: Code = [];
    let stepIndex = 0;
    let stepHasCode = false;
    let stepHasCleanupCode = false;

    const nextStep = (boundary: StepOp) => {
        ops.push(boundary);
        stepIndex++;
        stepHasCode = stepHasCleanupCode = false;
    }

    for (const op of code) {
        if (isStepBoundary(op)) {
            if (stepHasCode) nextStep(op);
            continue;
        }

        if (op instanceof Label) {
            // jumps go to the beginning of a step, so a label has to start a new step
            if (stepHasCode || stepHasCleanupCode) nextStep(STEP);
            op.stepIndex = stepIndex;
        } else if (typeof op == "string" ? op.length > 0 : op.k == "jump" || op.k == "leave" || op.k == "lateCode") {
            stepHasCode = true;
        } else if (typeof op == "object" && op.k == "cleanup") {
            stepHasCleanupCode = true;
        }
        ops.push(op);
    }

    // pass 2: build steps
    const steps: Step[] = [];
    let step = new Step(0, program.module, program);
    let parts: StepPart[] = [];
    let registers: string[] = [];
    let cleanupRange: IRange | undefined;
    let endsWithJump = false;
    let block: object | undefined;

    /** @param code javascript code of the step, part: the same code for the StepFuser */
    const addCode = (code: string, part: StepPart = code) => {
        step.codeAsString += replaceMarkers(code);
        if (typeof part == "string" && typeof parts[parts.length - 1] == "string") {
            parts[parts.length - 1] += part;
        } else if (part !== "") {
            parts.push(part);
        }
    }

    const finishStep = (endsWithCall: boolean) => {
        step.parts = parts;
        step.registers = registers;
        step.endsWithCall = endsWithCall;
        parts = [];
        if (registers.length > 0) step.codeAsString = `let ${registers.join(", ")};\n` + step.codeAsString;
        step.setRangeStartIfUndefined(cleanupRange);
        registers = [];
        cleanupRange = undefined;
        steps.push(step);
    }

    for (const op of ops) {
        if (step.codeAsString == "") step.enclosingBlock = block;

        if (isStepBoundary(op)) {
            if (!endsWithJump) step.codeAsString += `return ${step.index + 1};`;
            finishStep(!!op.afterCall);
            step = new Step(step.index + 1, program.module, program);
            endsWithJump = false;
        } else if (typeof op == "string") {
            addCode(op);
            if (op.length > 0) endsWithJump = false;
        } else if (op instanceof Label) {
            // labels only mark a position
        } else {
            switch (op.k) {
                case "jump":
                    const to = op.to.stepIndex;
                    const via = op.via?.(to);
                    addCode(`return ${via ?? to};\n`, { kind: "jump", to, via });
                    step.setRangeStartIfUndefined(op.range);
                    endsWithJump = true;
                    break;
                case "leave":
                    addCode(leaveCode(op.part), op.part);
                    endsWithJump = false;
                    break;
                case "range":
                    step.setRangeStartIfUndefined(op.range);
                    step.adaptRangeEnd(op.range);
                    break;
                case "hook":
                    op.fn(step);
                    break;
                case "lateCode":
                    addCode(op.build(program));
                    endsWithJump = false;
                    break;
                case "block":
                    block = op.block;
                    break;
                case "register":
                    if (!registers.includes(op.name)) registers.push(op.name);
                    break;
                case "cleanup":
                    addCode(op.code);
                    cleanupRange ??= op.range;
                    endsWithJump = false;
                    break;
            }
        }
    }

    if (!step.isEmpty()) finishStep(false);

    program.stepsSingle = steps;
}

function isStepBoundary(op: Op): op is StepOp {
    return typeof op == "object" && !(op instanceof Label) && op.k == "step";
}

function leaveCode(part: LeavePart): string {
    if (part.kind == "throw") return `throw ${part.value};\n`;
    return part.leavesHandlers ? `return ${threadMember("leaveByReturn")}(${part.value});\n` : `${threadMember("return")}(${part.value});\n`;
}

/**
 * Logs code to the console in human readable form (for debugging the code generator): javascript code is printed
 * as it is, every other op on a line of its own. Labels are named L0, L1, ... in order of appearance (as label or
 * as jump target); after linking, their step index is appended.
 */
function logCode(code: Code, title: string = "Code"): void {
    console.log(codeToString(code, title));
}


/**
 * Transforms code to a human readable string (for debugging the code generator): javascript code is printed
 * as it is, every other op on a line of its own. Labels are named L0, L1, ... in order of appearance (as label or
 * as jump target); after linking, their step index is appended.
 */
export function codeToString(code: Code, title: string = "Code"): string {
    const labelNames = new Map<Label, string>();
    const labelName = (label: Label) => {
        if (!labelNames.has(label)) labelNames.set(label, "L" + labelNames.size);
        return labelNames.get(label) + (label.stepIndex >= 0 ? ` (step ${label.stepIndex})` : "");
    }
    const rangeToString = (range: IRange) => `${range.startLineNumber}:${range.startColumn}-${range.endLineNumber}:${range.endColumn}`;
    const withRange = (range: IRange | undefined) => range ? ", " + rangeToString(range) : "";

    let text = "";
    const line = (s: string) => {
        if (text.length > 0 && !text.endsWith("\n")) text += "\n";
        text += s + "\n";
    }

    for (const op of code) {
        if (typeof op == "string") {
            text += replaceMarkers(op);
        } else if (op instanceof Label) {
            line(`${labelName(op)}:`);
        } else {
            switch (op.k) {
                case "step": line(`-------------------- STEP${op.afterCall ? " after call" : ""} --------------------`); break;
                case "leave": line(replaceMarkers(leaveCode(op.part)).trim()); break;
                case "jump": line(`[jump to ${labelName(op.to)}${withRange(op.range)}]`); break;
                case "range": line(`[range ${rangeToString(op.range)}]`); break;
                case "hook": line(`[hook${op.fn.name ? " " + op.fn.name : ""}]`); break;
                case "lateCode": line(`[code which is built when the program is linked]`); break;
                case "block": line(`[${op.block ? "block" : "method body"}]`); break;
                case "register": line(`[register ${op.name}]`); break;
                case "cleanup": line(`[cleanup${withRange(op.range)}] ${op.code.trim()}`); break;
            }
        }
    }

    return `==================== ${title} (${code.length} ops) ====================\n${text}`;
}


