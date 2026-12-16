import type { Frame } from "./Frame";
import type { Program } from "./Program";
import type { Step } from "./Step";
import { Marker, type JumpPart, type LeavePart, type StepPart } from "./StepCode";
import { StepParams } from "./StepFunction";
import type { Thread } from "./Thread";
import { RunResult } from "./ThreadState";

/*
 * Step fusion: at full speed, many steps are executed by a single javascript function (concept and measurements:
 * documentation/claude-tasks/rewrite_interpreter/step_fusion.md).
 *
 * program.fusedSteps has the same length and the same indexes as program.stepsSingle. fusedSteps[i] starts at step i,
 * executes as many steps as possible and returns the index of the step which comes next. So a thread can switch between
 * both lists before any step. Fused steps are built while the program runs, and only for code which is executed often.
 * Where steps can't be fused, the fine step takes their place.
 */

/**
 * Executes steps from frame.stepIndex on, counts them (thread.numberOfSteps) and returns the index of the step which
 * comes next.
 */
export type FusedStepFunction = (thread: Thread, stack: any[], stackBase: number, frame: Frame) => number;

/**
 * Small method as a single javascript function (see buildLeaf): gets this and the arguments, returns the return value.
 */
export type LeafFunction = (thread: Thread, ...stackElements: any[]) => any;

/** Larger regions hardly make programs faster, but it takes longer to build them, and regions of different entries overlap. */
const MAX_STEPS_OF_REGION = 200;

const T = StepParams.thread;
const S = StepParams.stack;
const SB = StepParams.stackBase;

// Names in generated code, see also StepParams. Elements of the stack: __v<index>, fields of this: __field<number>
/** type Frame */
const FRAME = "__f";
/** position (in the region) of the current step; -1: the code below takes care of everything in case of an exception */
const POSITION = "__p";
/** thread.numberOfSteps, without the steps since the last update */
const COUNT = "__n";
/** index of the step which comes after leaving the region */
const NEXT = "__x";
/** type Program */
const PROGRAM = "__program";
/** arrays, index: position in the region */
const STEP_INDEXES = "__i";
const UNCOUNTED_STEPS = "__u";

/** Condition after a call: the interpreter has to go on, e.g. with the called method */
const HAS_TO_LEAVE = `${T}.currentFrame !== ${FRAME} || ${T}.result !== ${RunResult.budgetExhausted}`;

export class StepFuser {

    /**
     * Code is fused as soon as it has been executed this often: building the function takes as long as executing a few
     * thousand fine steps. (Tests set it to 1.)
     */
    static threshold: number = 300;

    /** for tests: errors while building fused steps */
    static onError: (message: string) => void = message => console.error(message);

    /**
     * Fused step which is used until the code has been executed often enough
     */
    static countingStep(thread: Thread, stack: any[], stackBase: number, frame: Frame): number {
        const index = frame.stepIndex;
        const program = frame.program;
        if (++program.executionCounts[index] >= StepFuser.threshold) {
            const fusedStep = StepFuser.buildFusedStep(program, index) ?? StepFuser.fineStep;
            frame.fusedSteps[index] = fusedStep;
            return fusedStep(thread, stack, stackBase, frame);
        }

        thread.numberOfSteps++;
        frame.lastStepIndex = index;
        const step = frame.steps[index];
        const nextIndex = step.run!(thread, stack, stackBase);

        if (step.endsWithCall && thread.currentFrame !== frame && thread.currentFrame) {
            program.callees.set(index, thread.currentFrame.program);
        }
        return nextIndex;
    }

    /**
     * Fused step which consists of a single fine step
     */
    static fineStep(thread: Thread, stack: any[], stackBase: number, frame: Frame): number {
        const index = frame.stepIndex;
        thread.numberOfSteps++;
        frame.lastStepIndex = index;
        return frame.steps[index].run!(thread, stack, stackBase);
    }

    /**
     * @returns undefined if the step with the given index can't be fused
     */
    static buildFusedStep(program: Program, index: number): FusedStepFunction | undefined {
        if (program.isReplProgram) return undefined;        // it shares the frame's part of the stack with another program
        return StepFuser.#build(() => Region.of(program, index, false)?.compile());
    }

    /**
     * A leaf is a method without calls, loops, try statements and locks. It is executed as a whole, so it needs neither
     * a frame nor a part of the stack: callers simply call the function (see installJavaStubs).
     * @returns null if program isn't a leaf
     */
    static buildLeaf(program: Program): LeafFunction | null {
        if (!StepFuser.mayBeLeaf(program)) return null;
        return StepFuser.#build(() => Region.of(program, 0, true)?.compile()) ?? null;
    }

    static mayBeLeaf(program: Program): boolean {
        return program.leaf !== null && !program.isReplProgram && program.stepsSingle.length <= MAX_STEPS_OF_REGION
            && program.stepsSingle.every(step => step.parts && !step.endsWithCall && !step.enclosingBlock)
            && !Region.hasLoops(program);
    }

    static #build<T>(build: () => T): T | undefined {
        try {
            return build();
        } catch (error) {
            StepFuser.onError("Step fusion: " + error);
            return undefined;
        }
    }

}

/** Javascript variable which holds an element of the stack or a field inside of a part of the region */
type Variable = { name: string, isWritten: boolean, readCode: string };

/**
 * Loop without method calls: nobody else can access the fields of this in the meantime, so they are javascript variables.
 * Positions: begin to end - 1
 */
type FieldCache = { begin: number, end: number, variables: Map<string, Variable> };

/** Part of the generated code: "name: { ... }" or "name: while(true) { ... }" around the steps from begin to end - 1 */
type Scope = { kind: "block" | "loop", name: string, begin: number, end: number };

/**
 * The steps which can be reached from an entry step by going forward until the innermost loop around it (if any) ends.
 * They are emitted in their order:
 * - Forward jumps become break statements which leave a labeled block. The block ends in front of the jump target.
 * - Backward jumps become continue statements of a labeled loop which begins at the jump target.
 * - Jumps to steps outside of the region leave the function.
 *
 * Positions are indexes in this.steps, unlike the indexes of the steps in the program.
 */
class Region {

    #positionOf: Map<number, number> = new Map();
    #scopes: Scope[] = [];

    /** Elements of the frame's part of the stack which are javascript variables inside of the region */
    #variables: Variable[] = [];
    #stackElementIsVariable: boolean = false;
    #fieldCaches: FieldCache[] = [];

    #code: string[] = [];
    /** Position of the step which is being compiled */
    #position: number = 0;
    /** Steps since the last update of COUNT */
    #uncounted: number = 0;
    /** index: position; steps since the last update of COUNT if an exception occurs in the step, -1: all are counted */
    #uncountedAtPosition: number[] = [];
    #mayThrow: boolean = false;

    private constructor(private program: Program, private steps: Step[], private isLeaf: boolean) {
        steps.forEach((step, position) => this.#positionOf.set(step.index, position));
    }

    /**
     * @returns undefined if the steps can't be fused
     */
    static of(program: Program, entryIndex: number, isLeaf: boolean): Region | undefined {
        const reachable = new Set([entryIndex]);
        const steps: Step[] = [];
        const end = Region.#getEnd(program, entryIndex);

        // a step only leads to steps with higher indexes (other jumps are no part of the search)
        for (let index = entryIndex; index < end && steps.length < MAX_STEPS_OF_REGION; index++) {
            const step = program.stepsSingle[index];
            if (!reachable.has(index) || !step.parts) continue;
            steps.push(step);
            Region.#jumps(step).forEach(jump => reachable.add(jump.to));

            // If the step calls a method which gets a frame, the region always ends here: the interpreter executes the method.
            const callee = program.callees.get(index);
            if (Region.#fallsThrough(step) && (!callee || StepFuser.mayBeLeaf(callee))) reachable.add(index + 1);
        }

        if (steps.length == 0 || steps[0].index != entryIndex) return undefined;

        const region = new Region(program, steps, isLeaf);
        if (isLeaf && !region.#isClosed()) return undefined;
        return region.#findScopes() ? region : undefined;
    }

    /** Loops of the programs, inner loops before outer ones. Indexes of steps: begin to end - 1 */
    static #loops: WeakMap<Program, { begin: number, end: number }[]> = new WeakMap();

    static #getLoops(program: Program): { begin: number, end: number }[] {
        let loops = Region.#loops.get(program);
        if (!loops) {
            const ends: Map<number, number> = new Map();
            for (const step of program.stepsSingle) {
                if (!step.parts) continue;
                for (const jump of Region.#jumps(step)) if (jump.to <= step.index) ends.set(jump.to, step.index + 1);
            }
            loops = [...ends].map(([begin, end]) => ({ begin, end })).sort((a, b) => b.begin - a.begin);
            Region.#loops.set(program, loops);
        }
        return loops;
    }

    static hasLoops(program: Program): boolean {
        return Region.#getLoops(program).length > 0;
    }

    /**
     * Index of the step behind the innermost loop which contains the step. The code behind a loop is executed far less often
     * than the loop, so it isn't worth the time for building a larger function.
     */
    static #getEnd(program: Program, index: number): number {
        return Region.#getLoops(program).find(loop => loop.begin <= index && index < loop.end)?.end ?? program.stepsSingle.length;
    }

    static #jumps(step: Step): JumpPart[] {
        return <JumpPart[]>step.parts!.filter(part => typeof part == "object" && part.kind == "jump");
    }

    /** Does the next step follow if there's no jump inside of the step? */
    static #fallsThrough(step: Step): boolean {
        return typeof step.parts![step.parts!.length - 1] != "object";
    }

    /** Is the region only left by return and throw statements? */
    #isClosed(): boolean {
        return this.steps.every(step =>
            Region.#jumps(step).every(jump => !jump.via && this.#positionOf.has(jump.to))
            && (!Region.#fallsThrough(step) || this.#positionOf.has(step.index + 1)));
    }

    // ----------------- blocks and loops -----------------------------------------------

    /**
     * Where do the blocks and loops begin and end? They may be inside of each other, but must not overlap partially.
     * @returns false if there's a jump into the middle of a loop (java has none)
     */
    #findScopes(): boolean {
        const loops: Map<number, Scope> = new Map();        // key: begin
        const blocks: Map<number, Scope> = new Map();       // key: end

        this.steps.forEach((step, from) => {
            for (const jump of Region.#jumps(step)) {
                const to = this.#positionOf.get(jump.to);
                if (to === undefined) continue;
                if (to <= from) {
                    if (!loops.has(to)) loops.set(to, { kind: "loop", name: "L" + jump.to, begin: to, end: 0 });
                    loops.get(to)!.end = from + 1;          // (from increases)
                } else if (!blocks.has(to)) {
                    blocks.set(to, { kind: "block", name: "B" + jump.to, begin: from, end: to });
                }
            }
        });

        // A scope which overlaps with another one partially gets larger until it contains the other one.
        let hasChanged = true;
        while (hasChanged) {
            hasChanged = false;

            for (const outer of loops.values()) {
                for (const inner of loops.values()) {
                    if (outer.begin < inner.begin && inner.begin < outer.end && outer.end < inner.end) {
                        outer.end = inner.end;
                        hasChanged = true;
                    }
                }
            }

            for (const block of blocks.values()) {
                for (const loop of loops.values()) {
                    if (loop.begin < block.begin && block.begin < loop.end && loop.end <= block.end) {
                        block.begin = loop.begin;
                        hasChanged = true;
                    } else if (block.begin < loop.begin && loop.begin < block.end && block.end < loop.end) {
                        return false;
                    }
                }
                for (const other of blocks.values()) {
                    if (other.begin < block.begin && block.begin < other.end && other.end < block.end) {
                        block.begin = other.begin;
                        hasChanged = true;
                    }
                }
            }
        }

        // outer scopes first; a block around a loop of the same size is the outer one: its end is behind the loop
        this.#scopes = [...blocks.values(), ...loops.values()]
            .sort((a, b) => a.begin - b.begin || b.end - a.end || (a.kind == "block" ? -1 : 1));
        return true;
    }

    // ----------------- javascript variables -------------------------------------------

    /**
     * Inside of a region with a loop, the elements of the stack are javascript variables: they are read at its beginning
     * and written back when it is left.
     */
    #findVariables() {
        if (this.isLeaf) {
            this.#stackElementIsVariable = true;        // parameters of the function
            return;
        }
        if (!this.#scopes.some(scope => scope.kind == "loop")) return;

        this.#stackElementIsVariable = true;
        for (const [index, isWritten] of Marker.findStackElements(this.#getCode(0, this.steps.length))) {
            this.#variables.push({ name: "__v" + index, isWritten, readCode: stackElement(index) });
        }

        // (Initializers have no this: element 0 of the stack is a local variable then.)
        if (this.program.numberOfThisObjects == 0) return;
        for (const loop of this.#scopes) {
            if (loop.kind == "block" || this.#fieldCaches.some(cache => loop.begin < cache.end)) continue;
            this.#findFieldsOfLoop(loop);
        }
    }

    #getCode(begin: number, end: number): string {
        return this.steps.slice(begin, end).map(codeOfStep).join("\n");
    }

    /**
     * Inside of a loop without method calls, fields of this (and of the objects enclosing it) are javascript variables, too:
     * they are read before the loop and written back when it is left. (The variables of the main program are such fields.)
     */
    #findFieldsOfLoop(loop: Scope) {
        if (this.steps.slice(loop.begin, loop.end).some(step => step.endsWithCall)) return;
        const code = this.#getCode(loop.begin, loop.end);
        if (code.includes(Marker.readsFields)) return;

        const cache: FieldCache = { begin: loop.begin, end: loop.end, variables: new Map() };
        for (const field of Marker.findFieldsOfThis(code)) {
            // The object may be accessible in another way, too, e.g. var m = this; m.x = 1;
            if (field.isAccessedElsewhere) continue;
            const key = field.path + "." + field.name;
            cache.variables.set(key, {
                name: `__field${this.#fieldCaches.length}_${cache.variables.size}`,
                isWritten: field.isWritten,
                readCode: "__v0" + key
            });
        }
        if (cache.variables.size > 0) this.#fieldCaches.push(cache);
    }

    #getFieldCache(position: number = this.#position): FieldCache | undefined {
        return this.#fieldCaches.find(cache => cache.begin <= position && position < cache.end);
    }

    /** Code with markers => javascript code */
    #toJavascript(code: string, step: Step): string {
        const fieldCache = this.#getFieldCache();
        if (fieldCache) {
            code = Marker.replaceFieldsOfThis(code, (path, name) =>
                fieldCache.variables.get(path + "." + name)?.name ?? `${Marker.stackElement(0)}${path}.${name}`);
        }
        return Marker.replace(code, index => this.#stackElementIsVariable ? "__v" + index : stackElement(index),
            `${PROGRAM}.stepsSingle[${step.index}]`);
    }

    static #writeBack(variables: Iterable<Variable>): string {
        return [...variables].filter(v => v.isWritten).map(v => `${v.readCode} = ${v.name}; `).join("");
    }

    #writeBackStackElements(): string {
        return Region.#writeBack(this.#variables);
    }

    /** Code for leaving the loop the fields are cached in */
    #writeBackFields(fieldCache: FieldCache | undefined): string {
        return fieldCache ? Region.#writeBack(fieldCache.variables.values()) : "";
    }

    // ----------------- code -----------------------------------------------------------

    compile(): any {
        this.#findVariables();

        const scopes = [...this.#scopes];
        const openScopes: Scope[] = [];
        let fallsThrough = false;

        const closeScopes = (position: number) => {
            while (openScopes.length > 0 && openScopes[openScopes.length - 1].end == position) {
                const scope = openScopes.pop()!;
                if (fallsThrough) this.#updateCount();
                if (scope.kind == "loop" && fallsThrough) {
                    const fieldCache = this.#fieldCaches.find(cache => cache.begin == scope.begin);
                    this.#code.push(`${this.#writeBackFields(fieldCache)}break ${scope.name};`);
                }
                this.#code.push("}");
                this.#uncounted = 0;
                // the end of a block is a jump target
                if (scope.kind == "block") fallsThrough = true;
            }
        }

        this.steps.forEach((step, position) => {
            closeScopes(position);
            while (scopes.length > 0 && scopes[0].begin == position) {
                const scope = scopes.shift()!;
                if (scope.kind == "loop") {
                    this.#updateCount();
                    this.#fieldCaches.find(cache => cache.begin == position)?.variables
                        .forEach(v => this.#code.push(`${v.name} = ${v.readCode};`));
                }
                this.#code.push(scope.kind == "loop" ? `${scope.name}: while (true) {` : `${scope.name}: {`);
                openScopes.push(scope);
            }

            this.#position = position;
            this.#compileStep(step);
            fallsThrough = Region.#fallsThrough(step);

            if (fallsThrough && !this.#positionOf.has(step.index + 1)) {
                this.#updateCount();
                this.#code.push(this.#leaveRegion(step.index + 1));
                fallsThrough = false;
            }
        });
        closeScopes(this.steps.length);

        return this.#buildFunction();
    }

    #updateCount() {
        if (this.#uncounted > 0) this.#code.push(`${COUNT} += ${this.#uncounted};`);
        this.#uncounted = 0;
    }

    #compileStep(step: Step) {
        this.#uncounted++;
        this.#uncountedAtPosition.push(this.#uncounted);

        if (step.endsWithCall) {
            // the called method may look at the number of steps and (for stack traces) at the position
            this.#updateCount();
            this.#code.push(`${T}.numberOfSteps = ${COUNT}; ${FRAME}.lastStepIndex = ${step.index};`);
            this.#uncountedAtPosition[this.#position] = -1;
        }

        const code = codeOfStep(step);
        if (mayThrow(code, this.program.numberOfThisObjects > 0) || step.parts!.some(part => typeof part == "object" && part.kind == "throw")) {
            this.#mayThrow = true;
            this.#code.push(`${POSITION} = ${this.#position};`);
        }

        // templates of library methods may declare variables
        const needsBlock = /\b(let|const)\b/.test(code);
        if (needsBlock) this.#code.push("{");

        for (const part of step.parts!) {
            if (typeof part == "string") {
                this.#code.push(this.#toJavascript(part, step));
            } else if (part.kind == "jump") {
                this.#compileJump(part, step);
            } else {
                this.#compileLeave(part, step);
            }
        }

        if (needsBlock) this.#code.push("}");

        if (step.endsWithCall) {
            // Most library methods are done when they return, so are leaves. Otherwise there's a frame on top of this one,
            // or the thread waits for something, ...
            this.#code.push(`${COUNT} = ${T}.numberOfSteps;`,
                `if (${HAS_TO_LEAVE}) ${this.#leaveRegion(step.index + 1)}`);
        }
    }

    #compileJump(jump: JumpPart, step: Step) {
        const targetPosition = this.#positionOf.get(jump.to);
        const fieldCache = this.#getFieldCache();
        let uncounted = this.#uncounted;

        if (jump.via) {
            // The function may execute a return statement (end of a finally block): then the frame doesn't exist any more.
            this.#code.push(`${this.#writeBackFields(fieldCache)}${this.#writeBackStackElements()}`,
                `${T}.numberOfSteps = ${COUNT} + ${uncounted}; ${FRAME}.lastStepIndex = ${step.index}; ${POSITION} = -1;`,
                `${NEXT} = ${this.#toJavascript(jump.via, step)};`);
            if (targetPosition === undefined) {
                this.#code.push(`return ${NEXT};`);
                return;
            }
            this.#code.push(`if (${NEXT} !== ${jump.to} || ${HAS_TO_LEAVE}) return ${NEXT};`,
                `${COUNT} = ${T}.numberOfSteps;`);
            uncounted = 0;
        }

        // The steps since the last update have to be counted on this path, but remain uncounted if the jump is inside of
        // an if statement.
        if (uncounted > 0) this.#code.push(`${COUNT} += ${uncounted};`);

        if (targetPosition === undefined) {
            this.#code.push(this.#leaveRegion(jump.to));
            return;
        }

        if (fieldCache && this.#getFieldCache(targetPosition) !== fieldCache) this.#code.push(this.#writeBackFields(fieldCache));

        if (targetPosition > this.#position) {
            this.#code.push(`break B${jump.to};`);
        } else {
            // The thread has used up its steps: without this check, long loops would freeze the page.
            this.#code.push(`if (${COUNT} >= ${T}.maxSteps) ${this.#leaveRegion(jump.to, targetPosition)}`, `continue L${jump.to};`);
        }
    }

    /**
     * COUNT has to be up to date.
     * @param position which fields are javascript variables there?
     */
    #leaveRegion(nextIndex: number, position: number = this.#position): string {
        return `{ ${this.#writeBackFields(this.#getFieldCache(position))}${NEXT} = ${nextIndex}; break REGION; }`;
    }

    #compileLeave(part: LeavePart, step: Step) {
        const value = this.#toJavascript(part.value, step);

        if (part.kind == "throw") {
            this.#code.push(`throw ${value};`);
            return;
        }

        // (The value may contain assignments.)
        this.#code.push(`{ const __value = ${value || "undefined"};`);
        if (this.isLeaf) {
            this.#code.push(`${T}.numberOfSteps += ${COUNT} + ${this.#uncounted}; return __value; }`);
            return;
        }

        // the stack's elements are only needed by finally blocks
        this.#code.push(`${this.#writeBackFields(this.#getFieldCache())}${part.leavesHandlers ? this.#writeBackStackElements() : ""}`,
            `${T}.numberOfSteps = ${COUNT} + ${this.#uncounted}; ${FRAME}.lastStepIndex = ${step.index}; ${POSITION} = -1;`,
            part.leavesHandlers ? `return ${T}.leaveByReturn(__value); }` : `${T}.return(__value); return 0; }`);
    }

    #buildFunction(): any {
        const names = new Set(this.steps.flatMap(step => step.registers));
        for (const cache of this.#fieldCaches) cache.variables.forEach(v => names.add(v.name));
        const declarations = names.size > 0 ? `let ${[...names].join(", ")};\n` : "";
        return this.isLeaf ? this.#buildLeafFunction(declarations) : this.#buildRegionFunction(declarations);
    }

    #buildRegionFunction(declarations: string): FusedStepFunction {
        const variables = this.#variables.map(v => `let ${v.name} = ${v.readCode};\n`).join("");
        const body = `REGION: {\n${this.#code.join("\n")}\n}\n`;
        const writeBackFields = this.#fieldCaches.map(cache => ({ cache, code: this.#writeBackFields(cache) })).filter(f => f.code != "")
            .map(({ cache, code }) => `if (${POSITION} >= ${cache.begin} && ${POSITION} < ${cache.end}) { ${code}}\n`).join("");

        const code = `${variables}${declarations}let ${COUNT} = ${T}.numberOfSteps, ${NEXT} = 0, ${POSITION} = 0;\n`
            + (this.#mayThrow ? `try {\n${body}} catch (__e) {
if (${POSITION} >= 0) {
${writeBackFields}${this.#writeBackStackElements()}${FRAME}.lastStepIndex = ${STEP_INDEXES}[${POSITION}];
if (${UNCOUNTED_STEPS}[${POSITION}] >= 0) ${T}.numberOfSteps = ${COUNT} + ${UNCOUNTED_STEPS}[${POSITION}];
}
throw __e;
}\n` : body)
            + `${this.#writeBackStackElements()}${T}.numberOfSteps = ${COUNT};\nreturn ${NEXT};`;

        return this.#evaluate(`function(${T}, ${S}, ${SB}, ${FRAME}) {\n${code}\n}`);
    }

    /**
     * The function's parameters are this and the parameters of the method.
     */
    #buildLeafFunction(declarations: string): LeafFunction {
        const numberOfParameters = this.program.numberOfThisObjects + this.program.numberOfParameters;
        const elements = Array.from({ length: numberOfParameters + this.program.numberOfLocalVariables }, (_, i) => "__v" + i);
        const localVariables = elements.slice(numberOfParameters).map(v => `let ${v} = null;\n`).join("");
        const body = this.#code.join("\n") + "\n";

        // after an exception, the stack trace has to contain the method
        const code = `const ${S} = ${T}.s;\n${localVariables}${declarations}let ${COUNT} = 0, ${POSITION} = 0;\n`
            + (this.#mayThrow ? `try {\n${body}} catch (__e) {
${T}.pushFrameOfLeaf(${PROGRAM}, ${STEP_INDEXES}[${POSITION}], ${COUNT} + ${UNCOUNTED_STEPS}[${POSITION}], [${elements.join(", ")}]);
throw __e;
}` : body);

        return this.#evaluate(`function(${[T, ...elements.slice(0, numberOfParameters)].join(", ")}) {\n${code}\n}`);
    }

    #evaluate(functionCode: string): any {
        // (javascript engines compile functions in parentheses at once instead of parsing them twice)
        return new Function(PROGRAM, STEP_INDEXES, UNCOUNTED_STEPS, `return (${functionCode});`)(this.program,
            this.steps.map(step => step.index), this.#uncountedAtPosition);
    }

}

/** Code with markers */
function codeOfStep(step: Step): string {
    const codeOfPart = (part: StepPart) => typeof part == "string" ? part : part.kind == "jump" ? part.via ?? "" : part.value;
    return step.parts!.length == 1 ? codeOfPart(step.parts![0]) : step.parts!.map(codeOfPart).join("\n");
}

/** javascript code for an element of the frame's part of the stack */
function stackElement(index: number): string {
    return `${S}[${SB} + ${index}]`;
}

/**
 * May the code throw an exception? Returns false only for simple calculations with variables and fields of this.
 * @param hasThis element 0 of the stack is this, so it isn't null
 */
function mayThrow(code: string, hasThis: boolean): boolean {
    if (hasThis) code = Marker.replaceFieldsOfThis(code, () => "0");
    code = Marker.replace(code, () => "0", "0")
        .replace(/\bMath\.\w+\(|__s\.(push|pop)\(/g, "(")
        .replace(/\b(if|switch)\s*\(/g, "(")
        .replace(/\d+\.\d+/g, "0");
    return /[\p{L}\p{N}_$\])]\s*\(|[.[`]|\b(new|throw)\b/u.test(code);
}
