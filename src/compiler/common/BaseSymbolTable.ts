import { BaseType } from "./BaseType.ts";
import { CompilerFile } from "./module/CompilerFile";
import { Module } from "./module/Module.ts";
import { IPosition, Position } from "./range/Position.ts";
import { IRange, Range } from "./range/Range";

/**
 * Fields, parameters and local variables
 */
export abstract class BaseSymbol {

    documentation?: string | (() => string);
    hiddenWhenDebugging?: boolean;

    constructor(public identifier: string, public identifierRange: IRange, public module: Module) {

    }

    onStackframe(): boolean {
        return false;
    }

    abstract getDeclaration(): string;

    /**
     * For debugger;
     */
    abstract getType(): BaseType;

    getDocumentation(): string | undefined {
        if(!this.documentation) return undefined;
        if(typeof this.documentation === "string") return this.documentation;
        return this.documentation();
    }

}

export abstract class SymbolOnStackframe extends BaseSymbol {
    public stackframePosition?: number;
    public isFinal: boolean = false;

    onStackframe(): boolean {
        return true;
    }

    // mouseover in debugger-mode => show value ...
    getValue(stack: any[], stackframeStart: number): any {
        return stack[stackframeStart + this.stackframePosition!];
    }

    /** The user has changed the value in the debugger. */
    setValue(stack: any[], stackframeStart: number, value: any) {
        stack[stackframeStart + this.stackframePosition!] = value;
    }

    /**
     * Has the program reached the declaration of the variable? (If not, the debugger doesn't show it.)
     * @param position of the statement which is executed next
     */
    isDefinedAt(position: IPosition, stack: any[], stackframeStart: number): boolean {
        return this.identifierRange.endLineNumber < position.lineNumber
            || this.identifierRange.endLineNumber == position.lineNumber && this.identifierRange.endColumn < position.column;
    }
}

/**
 * For a given program position the debugger has to know what to expect on the current stackframe
 */
export abstract class BaseSymbolTable {

    childTables: BaseSymbolTable[] = [];

    stackframe?: BaseStackframe;

    identifierToSymbolMap: Map<string, BaseSymbol> = new Map();

    hiddenWhenDebugging?: boolean;

    constructor(public range: IRange, public parent?: BaseSymbolTable) {
        if (parent) parent.childTables.push(this);
    }

    addSymbol(symbol: BaseSymbol) {
        this.identifierToSymbolMap.set(symbol.identifier, symbol);
    }

    abstract getSymbolsOnStackframeForDebugger(): SymbolOnStackframe[];

    /**
     * Innermost symbol table which contains position. The ranges of child tables may overlap: e.g. the tables of a
     * class's static and instance initializer span the whole class, like the tables of the methods' bodies. Then a
     * table whose range lies inside the range of the best table found so far wins, otherwise the later one.
     */
    findSymbolTableAtPosition(position: IPosition): BaseSymbolTable | undefined {
        if (!Range.containsPosition(this.range, position)) return undefined;
        let bestTable: BaseSymbolTable = this;
        for (let child of this.childTables) {
            let t1 = child.findSymbolTableAtPosition(position);
            if (t1 && (bestTable == this || !Range.strictContainsRange(t1.range, bestTable.range))) bestTable = t1;
        }

        return bestTable;
    }


}


export class BaseStackframe {

    nextFreePosition: number = 0;

    numberOfThisObjects: number = 0;
    numberOfParameters: number = 0;         // without "this"
    numberOfLocalVariables: number = 0;

    numberOfReplLocalVariables: number = 0;

    positionToSymbolMap: { [position: number]: BaseSymbol } = {};

    constructor(firstFreePosition: number) {
        this.nextFreePosition = firstFreePosition;
        this.numberOfThisObjects = firstFreePosition;
    }

    addSymbol(symbol: SymbolOnStackframe, parameterOrLocalVariable: "parameter" | "localVariable") {
        switch (parameterOrLocalVariable) {
            case "parameter":
                this.numberOfParameters++;
                break;
            case "localVariable":
                this.numberOfLocalVariables++;
                break;
        }

        let position: number = this.nextFreePosition++;
        symbol.stackframePosition = position;
        this.positionToSymbolMap[position] = symbol;

    }

    /**
     * Reserves a stack position for a parameter that is not visible in source code
     * (e.g. reference to outer class object passed to constructors of non-static inner classes)
     */
    insertInvisibleParameter() {
        this.numberOfParameters++;
        this.nextFreePosition++;
    }

    insertInvisibleLocalVariableAndGetItsIndex(): number {
        let index = this.nextFreePosition++;
        this.numberOfLocalVariables++;
        return index;
    }

}

export abstract class BaseField extends BaseSymbol {
    abstract getFieldIndentifier(): string;
    abstract isStatic(): boolean;
    abstract isFinal(): boolean;

}