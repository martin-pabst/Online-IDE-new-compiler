import type { IRange } from "../../common/range/Range";
import type { EosAttribute, EosConstant, EosLibraryMethod, EosType } from "../types/EosTypes";
import type { EosMethod, EosVariable } from "../checker/EosSymbols";

export type ASTName = { name: string, range: IRange };

// ----------------- terms ------------------------------------------------------------------

/** The checker sets type (and the symbols). */
type ASTTermBase = {
    range: IRange,
    type?: EosType,
    /** The value has to be converted to this type. */
    convertTo?: EosType
};

export type ASTLiteral = ASTTermBase & { kind: "literal", literalType: "Integer" | "Real" | "String" | "Boolean", value: number | string | boolean };

/** variable, constant or (inside of für) attribute */
export type ASTIdentifier = ASTTermBase & {
    kind: "identifier", name: string,
    symbol?: EosVariable | EosConstant,
    attribute?: EosAttribute,
    /** object the attribute belongs to: object of the statement für */
    withObject?: ASTTerm
};

export type ASTMember = ASTTermBase & {
    kind: "member", object: ASTTerm, member: ASTName,
    attribute?: EosAttribute
};

export type ASTCall = ASTTermBase & {
    kind: "call",
    /** undefined: method of the program, function or (inside of für) method of the object */
    object?: ASTTerm,
    method: ASTName,
    args: ASTTerm[],
    /** from ( to ) */
    argumentsRange: IRange,
    commaRanges: IRange[],
    target?: EosMethod | EosLibraryMethod,
    withObject?: ASTTerm
};

export type BinaryOperator = "+" | "-" | "*" | "/" | "=" | "<>" | "<" | ">" | "<=" | ">=" | "und" | "oder";

export type ASTBinary = ASTTermBase & { kind: "binary", operator: BinaryOperator, operatorRange: IRange, left: ASTTerm, right: ASTTerm };

export type ASTUnary = ASTTermBase & { kind: "unary", operator: "-" | "nicht", operand: ASTTerm };

/** Something is missing here; the error has been reported by the parser. */
export type ASTErrorTerm = ASTTermBase & { kind: "error" };

export type ASTTerm = ASTLiteral | ASTIdentifier | ASTMember | ASTCall | ASTBinary | ASTUnary | ASTErrorTerm;

// ----------------- statements -------------------------------------------------------------

export type ASTTypeName = ASTName & { type?: EosType };

export type ASTDeclaration = { kind: "declaration", range: IRange, names: ASTName[], typeName: ASTTypeName, variables?: EosVariable[] };

export type ASTAssignment = { kind: "assignment", range: IRange, target: ASTTerm, value: ASTTerm };

/** Call of a method; only in the console: any term */
export type ASTTermStatement = { kind: "termStatement", range: IRange, term: ASTTerm };

export type ASTIf = {
    kind: "if", range: IRange, condition: ASTTerm,
    /** from wenn to dann */
    headerRange: IRange,
    thenBlock: ASTStatement[], elseBlock?: ASTStatement[]
};

export type ASTLoop = {
    kind: "loop", range: IRange,
    /** wiederhole immer */
    isEndless?: boolean,
    /** beginning of the loop: "wiederhole 10 mal", "solange x < 5 tue", ... */
    headerRange: IRange,
    /** last line: "*wiederhole bis x > 5", "*solange", ... */
    footerRange: IRange,
    body: ASTStatement[],
    /** wiederhole ... mal */
    count?: ASTTerm,
    /** condition for repeating at the beginning */
    whileCondition?: ASTTerm,
    /** condition at the end; isUntil: the loop ends when it's true */
    endCondition?: ASTTerm,
    isUntil?: boolean
};

export type ASTWith = { kind: "with", range: IRange, headerRange: IRange, object: ASTTerm, body: ASTStatement[] };

export type ASTReturn = { kind: "return", range: IRange, value?: ASTTerm };

export type ASTStatement = ASTDeclaration | ASTAssignment | ASTTermStatement | ASTIf | ASTLoop | ASTWith | ASTReturn;

// ----------------- methods, program ------------------------------------------------------

export type ASTParameterGroup = { names: ASTName[], typeName: ASTTypeName, isVar: boolean };

export type ASTMethod = {
    range: IRange, name: ASTName, parameters: ASTParameterGroup[],
    /** undefined: the method returns nothing */
    returnTypeName?: ASTTypeName,
    body: ASTStatement[],
    /** range of ende */
    endRange: IRange,
    symbol?: EosMethod
};

export type ASTProgram = {
    range: IRange,
    methods: ASTMethod[],
    statements: ASTStatement[]
};
