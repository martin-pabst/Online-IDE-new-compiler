import { BaseSymbol, BaseSymbolTable, SymbolOnStackframe } from "../../common/BaseSymbolTable";
import type { Program } from "../../common/interpreter/Program";
import type { Module } from "../../common/module/Module";
import type { IPosition } from "../../common/range/Position";
import type { IRange } from "../../common/range/Range";
import { nameKey } from "../EosNames";
import type { EosType } from "../types/EosTypes";

/** Value of a variable which is passed by reference (var parameters of simple types) */
export type EosReference = { v: any };

/**
 * global: field of the program object (which is this in the whole program); the others are on the stack
 */
export type EosVariableKind = "global" | "local" | "parameter" | "varParameter" | "console";

export class EosVariable extends SymbolOnStackframe {

    /**
     * The value is in an EosReference: variables on the stack which are passed to var parameters, and these parameters.
     * (Objects never need this, they are references anyway.)
     */
    isBoxed: boolean = false;

    constructor(identifier: string, identifierRange: IRange, module: Module, public type: EosType, readonly kind: EosVariableKind) {
        super(identifier, identifierRange, module);
        this.isBoxed = type.kind != "object" && (kind == "varParameter" || kind == "console");
    }

    /** The StepFuser recognizes fields of the program object by $f_. */
    get fieldName(): string {
        return "$f_" + nameKey(this.identifier);
    }

    getType(): EosType {
        return this.type;
    }

    getDeclaration(): string {
        return (this.kind == "varParameter" ? "var " : "") + `${this.identifier}: ${this.type}`;
    }

    // ----------------- debugger ----------------------------------------------------------

    getValue(stack: any[], stackBase: number): any {
        if (this.kind == "global") return stack[stackBase]?.[this.fieldName];
        const value = stack[stackBase + this.stackframePosition!];
        return this.isBoxed ? value?.v : value;
    }

    setValue(stack: any[], stackBase: number, value: any) {
        if (this.kind == "global") {
            stack[stackBase][this.fieldName] = value;
        } else if (this.isBoxed) {
            stack[stackBase + this.stackframePosition!].v = value;
        } else {
            stack[stackBase + this.stackframePosition!] = value;
        }
    }

    /** Variables have no value until the program reaches their declaration. */
    isDefinedAt(position: IPosition, stack: any[], stackBase: number): boolean {
        return this.getValue(stack, stackBase) != null;
    }
}

export class EosMethod extends BaseSymbol {

    parameters: EosVariable[] = [];
    program?: Program;

    /** @param index of the method in EosProgramObject.$methods */
    constructor(identifier: string, identifierRange: IRange, module: Module, public returnType: EosType, readonly index: number) {
        super(identifier, identifierRange, module);
    }

    getType(): EosType {
        return this.returnType;
    }

    get parameterText(): string {
        return this.parameters.map(p => p.getDeclaration()).join("; ");
    }

    getDeclaration(): string {
        return `methode ${this.identifier}(${this.parameterText})` + (this.returnType.kind == "void" ? "" : ": " + this.returnType);
    }
}

/**
 * Variables of the program (global) or of a method
 */
export class EosSymbolTable extends BaseSymbolTable {

    /** methods of the program (only in the global symbol table) */
    methods: Map<string, EosMethod> = new Map();

    /** Method the table belongs to */
    method?: EosMethod;

    addVariable(variable: EosVariable) {
        this.identifierToSymbolMap.set(nameKey(variable.identifier), variable);
    }

    getVariable(name: string): EosVariable | undefined {
        return <EosVariable | undefined>this.identifierToSymbolMap.get(nameKey(name));
    }

    getVariables(): EosVariable[] {
        return <EosVariable[]>[...this.identifierToSymbolMap.values()];
    }

    getSymbolsOnStackframeForDebugger(): SymbolOnStackframe[] {
        return this.getVariables();
    }
}
