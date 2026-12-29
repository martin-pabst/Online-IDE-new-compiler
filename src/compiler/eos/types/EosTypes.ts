import { BaseField, BaseSymbol } from "../../common/BaseSymbolTable";
import { BaseType } from "../../common/BaseType";
import type { CodeFragment } from "../../common/disassembler/CodeFragment";
import { CompilerFile } from "../../common/module/CompilerFile";
import { Module } from "../../common/module/Module";
import { EmptyRange, type IRange } from "../../common/range/Range";
import { libraryKey, replaceUmlauts } from "../EosNames";

/**
 * All types and library members belong to this module.
 */
class EosSystemModule extends Module {
    constructor() {
        super(new CompilerFile("EOS"), true);
    }
    hasMainProgram(): boolean { return false; }
    startMainProgram(): boolean { return false; }
    isReplModule(): boolean { return false; }
    getCodeFragments(): CodeFragment[] { return []; }
    clearAllBreakpoints(): void { }
}

export const eosSystemModule: Module = new EosSystemModule();

export type EosTypeKind = "void" | "Integer" | "Real" | "Boolean" | "Char" | "String" | "object"
    /** type of terms with errors: fits everywhere, so there are no subsequent errors */
    | "error";

export class EosType extends BaseType {

    constructor(readonly kind: EosTypeKind, identifier: string, documentation?: () => string) {
        super(identifier, EmptyRange.instance, eosSystemModule);
        this.documentation = documentation;
    }

    get isNumeric(): boolean {
        return this.kind == "Integer" || this.kind == "Real";
    }

    get isText(): boolean {
        return this.kind == "String" || this.kind == "Char";
    }

    toString(): string {
        return this.identifier;
    }

    getDeclaration(): string {
        return this.identifier;
    }

    getCompletionItemDetail(): string {
        return this.identifier;
    }
}

/** Setting programmingLanguages.EOS.attributeType: type of the attributes which describe position and size of a figure */
export type MeasureTypeName = "Integer" | "Real";

let measureType: MeasureTypeName = "Real";

/**
 * All IDE instances of a page share the class table, but each has settings of its own. So everything which is going to
 * read the types of attributes says before which ones it needs (see EosCompiler). Running programs don't depend on this,
 * see EosRuntime.measureType.
 */
export function setMeasureType(name: MeasureTypeName) {
    measureType = name;
}

/** Groups of constants which an attribute accepts, see EosConstants.ts */
export type ConstantGroup = "color" | "lineStyle" | "fillStyle" | "horizontalAlignment" | "verticalAlignment";

export type EosParameterDescription = { identifier: string, type: EosType, constants?: ConstantGroup };

/**
 * Attribute of a class of the library
 */
export class EosAttribute extends BaseField {

    /** name of the javascript property */
    readonly propertyName: string;
    readonly key: string;

    constructor(identifier: string, private type: EosType, public owner: EosClassType,
        documentation: () => string, readonly constants?: ConstantGroup) {
        super(identifier, EmptyRange.instance, eosSystemModule);
        this.documentation = documentation;
        this.propertyName = replaceUmlauts(identifier);
        this.key = libraryKey(identifier);
    }

    getFieldIndentifier(): string { return this.propertyName; }
    isStatic(): boolean { return false; }
    isFinal(): boolean { return false; }
    getType(): EosType { return this.type === EosTypes.measure ? EosTypes[measureType] : this.type; }

    /** Declaration without class */
    get signature(): string {
        return `${this.identifier}: ${this.getType()}`;
    }

    getDeclaration(): string {
        return `${this.owner.displayName}.${this.signature}`;
    }
}

/**
 * Method of a class of the library or function (without owner)
 */
export class EosLibraryMethod extends BaseSymbol {

    readonly functionName: string;
    readonly key: string;

    /** method "...Setzen" of this attribute */
    attribute?: EosAttribute;

    constructor(identifier: string, readonly parameters: EosParameterDescription[], readonly returnType: EosType,
        public owner: EosClassType | undefined, documentation: () => string) {
        super(identifier, EmptyRange.instance, eosSystemModule);
        this.documentation = documentation;
        this.functionName = replaceUmlauts(identifier);
        this.key = libraryKey(identifier);
    }

    getType(): EosType { return this.returnType; }

    get parameterText(): string {
        return this.parameters.map(p => `${p.identifier}: ${p.type}`).join("; ");
    }

    /** Declaration without class */
    get signature(): string {
        const returnType = this.returnType.kind == "void" ? "" : ": " + this.returnType;
        return `${this.identifier}(${this.parameterText})${returnType}`;
    }

    getDeclaration(): string {
        return (this.owner ? this.owner.displayName + "." : "") + this.signature;
    }
}

export class EosConstant extends BaseSymbol {

    readonly key: string;

    /** @param value color (css) or number */
    constructor(identifier: string, private type: EosType, readonly value: [number, number, number] | number,
        readonly group: ConstantGroup, documentation?: () => string) {
        super(identifier, EmptyRange.instance, eosSystemModule);
        this.documentation = documentation;
        this.key = libraryKey(identifier);
    }

    getType(): EosType { return this.type; }

    getDeclaration(): string {
        return `${this.identifier}: ${this.type}`;
    }
}

/**
 * Class of the library. (EOS programs can't declare classes.)
 */
export class EosClassType extends EosType {

    readonly attributes: EosAttribute[] = [];
    readonly methods: EosLibraryMethod[] = [];
    /** keys of inherited members which this class doesn't have */
    readonly hiddenMembers: Set<string> = new Set();

    /** implementation; undefined: programs can't create objects of this class */
    runtimeClass?: new (...args: any[]) => any;

    constructor(identifier: string, readonly baseClass: EosClassType | undefined, documentation: () => string) {
        super("object", identifier, documentation);
    }

    /** Users needn't know this class: its members are shown as members of its base class. */
    isInternal: boolean = false;

    get displayName(): string {
        return this.isInternal ? this.baseClass!.displayName : this.identifier;
    }

    get isAbstract(): boolean {
        return !this.runtimeClass;
    }

    isSubclassOf(other: EosType): boolean {
        return this === other || !!this.baseClass?.isSubclassOf(other);
    }

    findAttribute(key: string): EosAttribute | undefined {
        return this.attributes.find(a => a.key == key)
            ?? (this.hiddenMembers.has(key) ? undefined : this.baseClass?.findAttribute(key));
    }

    findMethod(key: string): EosLibraryMethod | undefined {
        return this.methods.find(m => m.key == key)
            ?? (this.hiddenMembers.has(key) ? undefined : this.baseClass?.findMethod(key));
    }

    /** Own members first */
    getAllAttributes(): EosAttribute[] {
        return this.#withInherited(this.attributes, this.baseClass?.getAllAttributes());
    }

    getAllMethods(): EosLibraryMethod[] {
        return this.#withInherited(this.methods, this.baseClass?.getAllMethods());
    }

    #withInherited<T extends { key: string }>(own: T[], inherited: T[] = []): T[] {
        return own.concat(inherited.filter(m => !this.hiddenMembers.has(m.key) && !own.some(o => o.key == m.key)));
    }

    /** Used by the debugger */
    getOwnAndInheritedFields(): EosAttribute[] {
        return this.getAllAttributes();
    }
}

export const EosTypes = {
    void: new EosType("void", "void"),
    error: new EosType("error", "?"),
    Integer: new EosType("Integer", "Integer"),
    Real: new EosType("Real", "Real"),
    /** Only in EosClassTable: Integer or Real, see setMeasureType */
    measure: new EosType("Real", "Measure"),
    Boolean: new EosType("Boolean", "Boolean"),
    Char: new EosType("Char", "Char"),
    String: new EosType("String", "String")
};

EosTypes.Boolean.booleanTexts = { true: "wahr", false: "falsch" };

/** Position for symbols of the library */
export const noRange: IRange = EmptyRange.instance;
