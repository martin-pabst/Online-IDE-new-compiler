import { BaseSymbolTable } from "../BaseSymbolTable";
import { Module } from "../module/Module";
import chalk from "chalk";
import { getLine, threeDez } from "../../../tools/StringTools.ts";
import { Step } from "./Step.ts";
import { StepFunction, StepParams } from "./StepFunction.ts";
import type { TryInfo } from "./Handler.ts";
import { Marker } from "./StepCode.ts";
import { StepFuser, type FusedStepFunction, type LeafFunction } from "./StepFuser.ts";
import { Error } from "../Error.ts";
import { InterpreterMessages } from "../language/InterpreterMessages.ts";



export class Program {

    numberOfThisObjects: number = 0;
    numberOfParameters: number = 0;         // without "this"
    numberOfLocalVariables: number = 0;

    stepsSingle: Step[] = [];

    /** try statements of this program, see Thread.enterTry */
    tryInfos: TryInfo[] = [];

    /** for running at full speed, see StepFuser; undefined: not needed yet */
    #fusedSteps?: FusedStepFunction[];

    /** number of executions of the steps at full speed until they are fused */
    executionCounts: number[] = [];

    /** index: step which has called a method at full speed, value: the program which then had to be executed step by step */
    callees: Map<number, Program> = new Map();

    /** see StepFuser.buildLeaf; undefined: not decided yet, null: program is no leaf */
    leaf: LeafFunction | null | undefined = undefined;

    #callCount: number = 0;
    #breakpointCount: number = 0;

    isReplProgram?: boolean;

    /**
     * Code of a user library (see documentation/claude-tasks/user-libraries): runs at full speed and is stepped over
     * unless Interpreter.stepIntoLibraries is set
     */
    isLibraryCode: boolean;

    /** Code of a file which is hidden from the user (read-protected): runs at full speed and is always stepped over */
    isHiddenCode: boolean;

    /**
     * True as soon as all steps have run functions (see compileToJavascriptFunctions). Programs of modules which
     * haven't changed since the last compilation run keep them, so ModuleManager.compileModuleToJavascript skips them.
     */
    isCompiledToJavascript: boolean = false;

    constructor(
        public module: Module,
        public symbolTable: BaseSymbolTable | undefined,
        public methodIdentifierWithClass: string
    ) {
        module.programsToCompileToFunctions.push(this);
        this.isLibraryCode = !!(<any>module)?.userLibrary;
        this.isHiddenCode = !!module?.file?.isHiddenFromUser();

        const stackFrame = symbolTable?.stackframe;
        if (stackFrame) {
            this.numberOfThisObjects = stackFrame.numberOfThisObjects;
            this.numberOfParameters = stackFrame.numberOfParameters;
            this.numberOfLocalVariables = stackFrame.numberOfLocalVariables;
        }

    }

    compileToJavascriptFunctions(): Error {
        let i = -1;
        try {
            for (let step of this.stepsSingle) {
                i++;
                step.compileToJavascriptFunction();
            }
        } catch (ex) {
            let message = "";
            message += chalk.red("Error compiling program to javascript functions: ") + ex + "\n";
            message += chalk.gray("file: ") + this.module.file.name + "\n";
            let step = this.stepsSingle[i];
            message += chalk.gray("at java sourcecode position line ") + chalk.blue(step.range.startLineNumber) + chalk.gray(", column ") + chalk.blue(step.range.startColumn) + "\n";
            message += chalk.blue("\njava-code:") + "\n";
            message += this.#printCode(this.module.file.getText(), step.range.startLineNumber!, 0);

            message += chalk.blue("\njavascript-code:") + "\n";
            message += this.#printSteps(this.stepsSingle, i);
            console.error(message);
            return {
                id: "internalError",
                level: "error",
                message: InterpreterMessages.InternalCompilerError(),
                //@ts-ignore
                range: step.range
            };
        }

        this.isCompiledToJavascript = true;
        return undefined;
    }

    // ----------------- step fusion ----------------------------------------------------

    /**
     * Same length and same indexes as stepsSingle. The array always stays the same, so that frames may keep it.
     */
    getFusedSteps(): FusedStepFunction[] {
        if (!this.#fusedSteps || this.#fusedSteps.length != this.stepsSingle.length) {
            this.#fusedSteps = [];
            this.executionCounts = [];
            for (let i = 0; i < this.stepsSingle.length; i++) {
                this.#fusedSteps.push(this.#breakpointCount > 0 ? StepFuser.fineStep : StepFuser.countingStep);
                this.executionCounts.push(0);
            }
        }
        return this.#fusedSteps;
    }

    /**
     * Only fine steps halt at breakpoints.
     */
    #resetFusion() {
        const hasBreakpoints = this.#breakpointCount > 0;
        this.#fusedSteps?.fill(hasBreakpoints ? StepFuser.fineStep : StepFuser.countingStep);
        this.executionCounts.fill(0);
        this.leaf = hasBreakpoints ? null : undefined;
        this.#callCount = 0;
    }

    /** Called by Step.setBreakpoint */
    onBreakpointSet() {
        this.#breakpointCount++;
        this.#resetFusion();
    }

    /** Called by Step.clearBreakpoint */
    onBreakpointCleared() {
        this.#breakpointCount--;
        this.#resetFusion();
    }

    /**
     * Called when the program is called at full speed and it isn't decided yet whether it is a leaf
     */
    countCall(): LeafFunction | null | undefined {
        if (++this.#callCount >= StepFuser.threshold) this.leaf = StepFuser.buildLeaf(this);
        return this.leaf;
    }

    #printCode(code: string, errorLine: number, lineOffset: number): string {
        let message = "";

        for(let i = -4; i <= 2; i++){
            let line = errorLine + i;
            if(i == 0){
                message += chalk.blue(threeDez(line + lineOffset) + ": ") + chalk.italic.white(getLine(code, line)) + "\n";
            } else {
                message += chalk.blue(threeDez(line + lineOffset) + ": ") + chalk.gray(getLine(code, line)) + "\n";
            }
        }

        return message;
    }

    #printSteps(stepList: Step[], errorIndex: number){
        let message = "";

        for(let i = -2; i <= 2; i++){
            let index = errorIndex + i;
            if(index < 0 || index >= stepList.length) continue;
            if(i == 0){
                message += chalk.white("Step ") + chalk.blue(threeDez(index) + ": ") + chalk.italic.white(stepList[index].codeAsString) + "\n";
            } else {
                message += chalk.white("Step ") + chalk.blue(threeDez(index) + ": ") + chalk.gray(stepList[index].codeAsString) + "\n";
            }
        }

        return message;
    }

    logAllSteps(){
        let i: number = 0;
        for(let step of this.stepsSingle){
            console.log((i++) + step.codeAsString);
        }
    }

    /**
     * @param statement may contain markers (see StepCode.ts)
     */
    createAndAddStep(statement: string) {
        let step = new Step(this.stepsSingle.length, this.module);
        step.codeAsString = Marker.replace(statement, index => `${StepParams.stack}[${StepParams.stackBase} + ${index}]`, "this");
        this.stepsSingle.push(step);
    }

    addStep(step: Step) {
        step.index = this.stepsSingle.length;
        this.stepsSingle.push(step);
    }

    addCompiledSteps(f: StepFunction | StepFunction[]){
        if(!Array.isArray(f)) f = [f];
        for(let f1 of f){
            let step = new Step(this.stepsSingle.length, this.module);
            step.run = f1;
            this.stepsSingle.push(step);
        }
    }

    findStep(line: number): Step | undefined {
        let nearestStep: Step | undefined;

        for (let step of this.stepsSingle) {
            let range = step.range;
            if (range) {
                if (range.startLineNumber! <= line && line <= range.endLineNumber!) {
                    if(nearestStep){
                        if(Math.abs(step.range.startLineNumber! - line) < Math.abs(nearestStep.range.startLineNumber! - line)){
                            nearestStep = step;
                        }
                    } else {
                        nearestStep = step;
                    }
                }
            }
        }
        return nearestStep;
    }
}
