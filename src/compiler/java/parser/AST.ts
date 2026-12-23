import { Program } from "../../common/interpreter/Program.ts";
import { IRange } from "../../common/range/Range";
import { TokenType } from "../TokenType";
import { JavaSymbolTable } from "../codegenerator/JavaSymbolTable.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { TypeVariable } from "../types/TypeVariable.ts";
import { JavaClass } from "../types/JavaClass.ts";
import { JavaEnum } from "../types/JavaEnum.ts";
import { JavaInterface } from "../types/JavaInterface.ts";
import { JavaType } from "../types/JavaType.ts";
import type { WildcardType } from "../types/WildcardType.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { Visibility } from "../types/Visibility.ts";
import type * as monaco from 'monaco-editor'
import { JavaLocalVariable } from "../codegenerator/JavaLocalVariable.ts";
import { JavaField } from "../types/JavaField.ts";


export type ASTNodes = ASTNode[];

export type AssignmentOperator = TokenType.assignment | TokenType.minusAssignment | TokenType.plusAssignment | TokenType.multiplicationAssignment | TokenType.divisionAssignment | TokenType.moduloAssignment
    | TokenType.ANDAssigment | TokenType.XORAssigment | TokenType.ORAssigment | TokenType.shiftLeftAssigment | TokenType.shiftRightAssigment | TokenType.shiftRightUnsignedAssigment;

export type LogicOperator = TokenType.and | TokenType.or | TokenType.XOR;

export type ShiftOperator = TokenType.shiftLeft | TokenType.shiftRight | TokenType.shiftRightUnsigned;

export type ComparisonOperator = TokenType.lower | TokenType.greater | TokenType.lowerOrEqual | TokenType.greaterOrEqual | TokenType.notEqual | TokenType.equal;

export type BinaryOperator = AssignmentOperator |
    TokenType.plus | TokenType.minus | TokenType.multiplication | TokenType.division | TokenType.modulo |
    ShiftOperator | LogicOperator | ComparisonOperator | TokenType.ampersand | TokenType.OR;

export type UnaryPrefixOperator = TokenType.minus | TokenType.not | TokenType.tilde | TokenType.plus | TokenType.plusPlus | TokenType.minusMinus;

export type ConstantType = TokenType.shortConstant | TokenType.integerLiteral | TokenType.longConstant | TokenType.charLiteral | TokenType.stringLiteral | TokenType.booleanLiteral;

export interface ASTNode {
    kind: TokenType;
    range: IRange;
}

export interface ASTDebugProgram extends ASTNode {
    kind: TokenType.astProgram,
    program: Program;
}

export interface TypeScope {
    kind: TokenType.keywordClass | TokenType.keywordInterface | TokenType.keywordEnum | TokenType.global | TokenType.methodDeclaration;

    innerTypes: (ASTClassDefinitionNode | ASTInterfaceDefinitionNode | ASTEnumDefinitionNode)[];
    path: string;
    symbolTable?: JavaSymbolTable;

}

export interface ASTGlobalNode extends ASTNode, TypeScope {
    kind: TokenType.global;
    mainProgramNode: ASTProgramNode;

    collectedTypeNodes: ASTTypeNode[];      // if compile target is "Program"

    importStatements: ASTImportStatementNode[];

}

/**
 * Building blocks for nodes...
 */

export interface ASTNodeWithIdentifier {
    identifier: string;
    identifierRange: IRange;
}

export interface ASTNodeWithModifiers {
    range: IRange,
    visibility: Visibility;
    /** written in the source code, e.g. enum constructors without visibility modifier are implicitly private */
    hasVisibilityModifier?: boolean;
    isFinal: boolean;
    isStatic: boolean;
    isAbstract: boolean;
    isDefault: boolean;
    isSynchronized: boolean;
    documentation?: string;
    /** range of the modifier static, if present (only used by the parser for error messages) */
    staticRange?: IRange;
    /** range of the modifier abstract, if present (only used by the parser for error messages) */
    abstractRange?: IRange;
}


// e.g. ..., int count, ...
export interface ASTParameterNode extends ASTNode, ASTNodeWithIdentifier {
    kind: TokenType.parameterDeclaration;
    type: ASTTypeNode | undefined;    // lambda functions may have parameters without type declaration
    isEllipsis: boolean;
    isFinal: boolean;
    trackMissingReadAccess: boolean;
}

export interface AnnotatedNode {
    annotations: ASTAnnotationNode[]
}

export interface TypeDefinition {
    resolvedType: JavaType | undefined;
    path: string;
    parent?: TypeScope;
    module: JavaCompiledModule;
}

export interface TypeDefinitionWithMethods {
    methods: ASTMethodDeclarationNode[]
}

export interface ASTTypeDefinitionWithFields {
    fieldsOrInstanceInitializers: (ASTFieldDeclarationNode | ASTInstanceInitializerNode | ASTStaticInitializerNode)[]
}

export interface ASTGenericParameterDeclarationNode extends ASTNodeWithIdentifier, ASTNode {
    kind: TokenType.genericParameterDefinition;
    extends?: ASTTypeNode[];
    super?: ASTTypeNode;
    resolvedType?: TypeVariable;
}

// e.g. class List<E extends Comparable<E>>
export interface ASTTypeDefinitionWithGenerics {
    genericParameterDeclarations: ASTGenericParameterDeclarationNode[]
}


/**
 * Nodes for class, interface, enum
 */
// e.g. HashMap<String, Integer>
export interface ASTTypeNode extends ASTNode {
    kind: TokenType.baseType | TokenType.wildcardType | TokenType.varType
    | TokenType.voidType | TokenType.arrayType | TokenType.genericTypeInstantiation,

    parentTypeScope?: TypeScope
    resolvedType?: JavaType;
    /**
     * Type of a qualified class instance creation a.new Inner(): java looks Inner up among the inner classes of the
     * type of a. TypeNodeResolver only resolves it if it's a type of its own (e.g. A.B in b.new A.B()), otherwise the
     * code generator does (TermCodeGenerator.resolveInnerClassOfObject).
     */
    isTypeOfQualifiedNew?: boolean;
}

export interface ASTWildcardTypeNode extends ASTTypeNode {
    kind: TokenType.wildcardType,
    extends: ASTTypeNode[],
    super?: ASTTypeNode,
    resolvedWildcard?: WildcardType     // a wildcard isn't a type (resolvedType), see TypeNodeResolver.resolveTypeArgument
}

export interface ASTVoidTypeNode extends ASTTypeNode {
    kind: TokenType.voidType
}

// type inference...
export interface ASTVarTypeNode extends ASTTypeNode {
    kind: TokenType.varType
}

export interface ASTArrayTypeNode extends ASTTypeNode {
    kind: TokenType.arrayType,
    arrayDimensions: number,
    arrayOf: ASTTypeNode
}

// instantiation of a generic type with actual type arguments
export interface ASTGenericTypeInstantiationNode extends ASTTypeNode {
    kind: TokenType.genericTypeInstantiation,
    baseType: ASTTypeNode,
    actualTypeArguments: ASTTypeNode[],
    isDiamond?: boolean     // true for diamond operator, e.g. new ArrayList<>()
}

export interface ASTBaseTypeNode extends ASTTypeNode {
    kind: TokenType.baseType,
    identifiers: ASTNodeWithIdentifier[],
    isInStaticContext?: boolean     // inside static field, static method or static initializer
    /** parameterized type in front of the identifiers, e.g. Outer<String> in Outer<String>.Inner */
    qualifier?: ASTGenericTypeInstantiationNode
}

// e.g. public int getValue(String key)
export interface ASTMethodDeclarationNode extends ASTNode, ASTNodeWithModifiers,
    ASTNodeWithIdentifier, AnnotatedNode, TypeScope, ASTTypeDefinitionWithGenerics {
    kind: TokenType.methodDeclaration;
    parameters: ASTParameterNode[];
    returnParameterType: ASTTypeNode | undefined;  // undefined in case of constructor
    isConstructor: boolean;
    /**
     * compact canonical constructor of a record, e.g. Point { if (x < 0) throw ...; }; its parameters are copies of
     * the record components which share their type nodes
     */
    isCompactConstructor?: boolean;
    isAbstract: boolean;
    statement: ASTStatementNode | undefined;  // undefined in case of abstract method and methoddeclaration in interface
    method?: JavaMethod;
    program?: Program,       // only for debugging purposes
    parentTypeScope: TypeScope,   // class or interface or enum containing this method
    innerTypes: (ASTClassDefinitionNode | ASTInterfaceDefinitionNode | ASTEnumDefinitionNode)[];
    path: string;
}

export interface ASTLambdaFunctionDeclarationNode extends ASTNode {
    kind: TokenType.lambdaOperator,
    parameters: ASTParameterNode[],
    statement: ASTStatementNode | undefined,
    builtFromMethodReference?: boolean     // see TermCodeGenerator.buildLambdaFunctionForMethodReference
}

// e.g. String::length, list::add, this::draw, Math::max, ArrayList::new, int[]::new
export interface ASTMethodReferenceNode extends ASTTermNode {
    kind: TokenType.methodReference,
    objectOrType?: ASTTermNode,         // term or class identifier in front of ::, undefined if arrayType is given
    arrayType?: ASTTypeNode,            // array constructor reference: type in front of ::new, e.g. int[]
    identifier: string,                 // method identifier or "new" for a constructor reference
    identifierRange: IRange
}

export interface ASTFieldDeclarationNode extends ASTNodeWithModifiers, ASTNode,
    ASTNodeWithIdentifier, AnnotatedNode {
    kind: TokenType.fieldDeclaration;
    type: ASTTypeNode;
    initialization: ASTTermNode | undefined;
    resolvedField?: JavaField;
}

export interface ASTInstanceInitializerNode extends ASTStatementNode {
    kind: TokenType.instanceInitializerBlock,
    statements: ASTStatementNode[]
}

export interface ASTStaticInitializerNode extends ASTStatementNode {
    kind: TokenType.staticInitializerBlock,
    statements: ASTStatementNode[]
}

export interface ASTImportStatementNode extends ASTNode {
    kind: TokenType.keywordImport,
    importedPath: string[],
    pathRanges: IRange[],
}

export interface ASTClassDefinitionNode
    extends ASTNode, TypeDefinitionWithMethods, ASTTypeDefinitionWithGenerics, ASTNodeWithModifiers,
    ASTTypeDefinitionWithFields, TypeScope, ASTNodeWithIdentifier, AnnotatedNode, TypeDefinition {
    kind: TokenType.keywordClass;
    extends: ASTTypeNode | undefined,
    implements: ASTTypeNode[],
    resolvedType: JavaClass | undefined;
    isAnonymousInnerType: boolean;

    // Anonymous inner class: method in which it is declared (undefined e.g. if declared in a field initializer).
    // Its generic type parameters are visible inside the anonymous class.
    enclosingMethod?: ASTMethodDeclarationNode;

    // Body of an enum constant (anonymous class whose base type is the enum, parent is the enum): identifier of the constant
    enumConstantIdentifier?: string;

    isMainClass: boolean;

    /** record Point(int x, int y) {...} (JLS §8.10): a final class whose base class is java.lang.Record */
    isRecord?: boolean;
    /**
     * Record components in declaration order. Their type nodes are shared with the parameters of a compact
     * constructor. MemberBuilder builds the fields, the accessors and the canonical constructor from them.
     */
    recordComponents?: ASTParameterNode[];

    staticInitializer?: Program;       // only for debugging purposes,
    hasInjectedFields?: boolean; // only for optimization purposes, to avoid iterating through all fields when there are none with @Inject annotation
}

export interface ASTInterfaceDefinitionNode
extends ASTNode, TypeDefinitionWithMethods, ASTTypeDefinitionWithGenerics, ASTNodeWithModifiers,
ASTNodeWithIdentifier, AnnotatedNode, ASTTypeDefinitionWithFields, TypeScope, TypeDefinition {
    kind: TokenType.keywordInterface;
    implements: ASTTypeNode[];
    resolvedType: JavaInterface | undefined;
    isAnonymousInnerType: boolean;

    staticInitializer?: Program;       // only for debugging purposes,
    hasInjectedFields?: boolean; // only for optimization purposes, to avoid iterating through all fields when there are none with @Inject annotation
}

export interface ASTEnumValueNode extends ASTNode {
    kind: TokenType.initializeEnumValue;
    identifier: string;
    identifierRange: IRange;
    parameterValues: ASTTermNode[];
    documentation?: string;
    /** class body of the constant, e.g. PLUS { int apply(int a, int b) { return a + b; } } */
    body?: ASTClassDefinitionNode;
}

export interface ASTEnumDefinitionNode
    extends ASTNode, TypeDefinitionWithMethods, ASTNodeWithModifiers,
    ASTTypeDefinitionWithFields, ASTNodeWithIdentifier,
    AnnotatedNode, TypeDefinition, TypeScope {
    kind: TokenType.keywordEnum;
    valueNodes: ASTEnumValueNode[];
    implements: ASTTypeNode[];
    resolvedType: JavaEnum | undefined;
    isAnonymousInnerType: boolean;

    staticInitializer?: Program;       // only for debugging purposes,
    hasInjectedFields?: boolean; // only for optimization purposes, to avoid iterating through all fields when there are none with @Inject annotation
}


/**
 * Nodes for Program, statements
 */

export interface ASTSynchronizedBlockNode extends ASTStatementNode {
    kind: TokenType.synchronizedBlock,
    lockObject: ASTTermNode,
    block: ASTBlockNode
}


export interface ASTBlockNode extends ASTStatementNode {
    kind: TokenType.block;
    statements: ASTStatementNode[];
    collectedTypeNodes?: ASTTypeNode[];      // if compile target is "REPL"
}

export interface ASTProgramNode extends ASTNode {
    kind: TokenType.program;
    statements: ASTStatementNode[];
}

export interface ASTStatementNode extends ASTNode {
    isEmpty?: boolean;
}

/**
 * Nodes for Terms
 */

export interface ASTTermNode extends ASTStatementNode {
    parenthesisNeeded?: boolean;

    instanceofVariables?: JavaLocalVariable[];
    negatedInstanceofVariables?: JavaLocalVariable[];
}

export interface ASTBracketNode extends ASTTermNode {
    kind: TokenType.leftBracket;
    nodeInsideBrackets: ASTTermNode;
}

export interface ASTCastNode extends ASTTermNode {
    kind: TokenType.castValue;
    castType: ASTTypeNode;
    objectToCast: ASTTermNode;
}

export interface ASTSymbolNode extends ASTTermNode {
    kind: TokenType.symbol;
    identifier: string;
}

// export interface ASTAssignmentNode extends ASTTermNode {
//     kind: AssignmentOperator;
//     leftSide: ASTTermNode;
//     rightSide: ASTTermNode;
// }

/**
 * condition ? termIfTrue : termIfFalse. termIfTrue or termIfFalse is undefined if the parser has reported a syntax
 * error.
 */
export interface ASTTernaryNode extends ASTTermNode {
    kind: TokenType.ternaryOperator;
    condition: ASTTermNode;
    termIfTrue: ASTTermNode | undefined;
    termIfFalse: ASTTermNode | undefined;
    questionMarkRange: IRange;
}

export interface ASTInitialFieldAssignmentInMainProgramNodes extends ASTTermNode {
    kind: TokenType.initialFieldAssignementInMainProgram,
    assignments: ASTInitialFieldAssignmentInMain[]
}

export type ASTInitialFieldAssignmentInMain = {
    fieldNode: ASTSymbolNode;
    assignmentOperatorRange: IRange,
    initialTerm: ASTTermNode;
} 

export interface ASTBinaryNode extends ASTTermNode {
    kind: TokenType.binaryOp;
    operator: BinaryOperator;
    operatorRange: IRange,
    leftSide: ASTTermNode;
    rightSide: ASTTermNode;
}

export interface ASTUnaryPrefixNode extends ASTTermNode {
    kind: TokenType.unaryPrefixOp;
    operator: UnaryPrefixOperator;
    term: ASTTermNode;
}

export interface ASTPlusPlusMinusMinusSuffixNode extends ASTTermNode {
    kind: TokenType.plusPlusMinusMinusSuffix;
    operator: TokenType.plusPlus | TokenType.minusMinus;
    term: ASTTermNode;
}

export interface ASTMethodCallNode extends ASTNodeWithIdentifier, ASTTermNode {
    kind: TokenType.methodCall;
    nodeToGetObject: ASTTermNode | undefined; // undefined if method is called inside class
    parameterValues: ASTTermNode[];
    commaPositions: monaco.IPosition[];
    rightBracketPosition?: monaco.IPosition;
    /** explicit type arguments of a generic method, e.g. String in Util.<String>id("x") */
    typeArguments?: ASTTypeNode[];
}

export interface ASTAttributeDereferencingNode extends ASTTermNode {
    kind: TokenType.dereferenceAttribute;
    nodeToGetObject: ASTTermNode | undefined;
    attributeIdentifier: string;
}

export interface ASTNewObjectNode extends ASTTermNode {
    kind: TokenType.newObject;
    klassIdentifierRange: monaco.IRange;
    type: ASTTypeNode;
    parameterValues: ASTTermNode[];
    object?: ASTTermNode;
    commaPositions: monaco.IPosition[];
    rightBracketPosition?: monaco.IPosition;
}

export interface ASTAnonymousClassNode extends ASTTermNode {
    kind: TokenType.anonymousClass;
    newObjectNode: ASTNewObjectNode;
    klass: ASTClassDefinitionNode;
}

// Tobias: new Array
export interface ASTNewArrayNode extends ASTTermNode {
    kind: TokenType.newArray;
    arrayType: ASTTypeNode;
    // first alternative: Array with given number of null/0-entries:
    dimensions: ASTTermNode[];
    /** number of dimensions without length, e.g. 1 in new int[2][]: the elements are null then */
    dimensionsWithoutLength?: number;

    // second alternative: Array literal
    dimensionCount?: number,
    initialization?: ASTArrayLiteralNode
}

export interface ASTSelectArrayElementNode extends ASTTermNode {
    kind: TokenType.selectArrayElement,
    array: ASTTermNode,
    indices: ASTTermNode[]
}

export interface ASTPrintStatementNode extends ASTTermNode {
    kind: TokenType.print,
    isPrintln: boolean,
    firstParameter: ASTTermNode | undefined,
    secondParameter: ASTTermNode | undefined,
    commaPositions: monaco.IPosition[],
    rightBracketPosition?: monaco.IPosition
}

export interface ASTLiteralNode extends ASTTermNode {
    kind: TokenType.literal,
    constantType: TokenType,
    value: string | boolean | number | null
}

export interface ASTArrayLiteralNode extends ASTTermNode {
    kind: TokenType.arrayLiteral,
    elements: ASTTermNode[]
}

export interface ASTThisNode extends ASTTermNode {
    kind: TokenType.keywordThis;
    // qualified this, e.g. Outer.this: identifiers in front of .this (here: Outer)
    qualifyingIdentifiers?: ASTNodeWithIdentifier[];
}

export interface ASTSuperNode extends ASTTermNode {
    kind: TokenType.keywordSuper;
}

export interface ASTLocalVariableDeclarations extends ASTStatementNode {
    kind: TokenType.localVariableDeclarations,
    declarations: ASTLocalVariableDeclaration[]
}

export interface ASTLocalVariableDeclaration extends ASTStatementNode, ASTNodeWithIdentifier {
    kind: TokenType.localVariableDeclaration;
    type: ASTTypeNode;
    initialization: ASTTermNode | undefined;
    isFinal: boolean;
}

/**
 * Structural statements: while, if, for, case, do...while
 */
export interface ASTWhileNode extends ASTStatementNode {
    kind: TokenType.keywordWhile;
    condition: ASTTermNode;
    statementToRepeat: ASTStatementNode;
}

export interface ASTDoWhileNode extends ASTStatementNode {
    kind: TokenType.keywordDo;
    condition: ASTTermNode;
    statementToRepeat: ASTStatementNode;
}

export interface ASTIfNode extends ASTStatementNode {
    kind: TokenType.keywordIf;
    condition: ASTTermNode;
    statementIfTrue: ASTStatementNode;
    statementIfFalse: ASTStatementNode | undefined;
}

export interface ASTForLoopNode extends ASTStatementNode {
    kind: TokenType.keywordFor;
    /** declaration of local variables (int i = 0, j = 10) or statement expressions (i = 0, j = 10) */
    firstStatements: ASTStatementNode[];
    condition: ASTTermNode | undefined;
    /** statement expressions (i++, j--) */
    lastStatements: ASTTermNode[];
    statementToRepeat: ASTStatementNode;
}

export interface ASTEnhancedForLoopNode extends ASTStatementNode {
    kind: TokenType.enhancedForLoop;
    elementIsFinal: boolean,
    elementType: ASTTypeNode;
    elementIdentifier: string;
    elementIdentifierPosition: IRange;
    collection: ASTTermNode;
    statementToRepeat: ASTStatementNode;
}

/**
 * Pattern of a case label or of instanceof (JLS §14.30): type pattern or record pattern
 */
export type ASTPattern = ASTTypePatternNode | ASTRecordPatternNode;

/**
 * Type pattern: case Circle c, o instanceof final String s, var x (only inside record patterns)
 */
export interface ASTTypePatternNode extends ASTNode {
    kind: TokenType.typePattern;
    type: ASTTypeNode;
    identifier: string;
    identifierRange: IRange;
    isFinal: boolean;
}

/**
 * Record pattern: case Point(int x, var y), case Line(Point(var x1, var y1), Point p2), case Box<String>(var s)
 */
export interface ASTRecordPatternNode extends ASTNode {
    kind: TokenType.recordPattern;
    type: ASTTypeNode;
    components: ASTPattern[];
}

/**
 * term instanceof Type, term instanceof Type identifier, term instanceof RecordPattern
 */
export interface ASTInstanceofNode extends ASTTermNode {
    kind: TokenType.keywordInstanceof;
    term: ASTTermNode;
    operatorRange: IRange;
    type: ASTTypeNode;
    pattern?: ASTPattern;
}

/**
 * case label (case 1, 2:, case null, default ->, case String s when s.isEmpty() -> ...) with the statements it labels
 */
export interface ASTCaseNode extends ASTNode {
    kind: TokenType.keywordCase;
    isDefaultNode: boolean;     // default or case null, default
    constants: ASTTermNode[];   // empty in case of default; case null: literal null
    pattern?: ASTPattern;
    guard?: ASTTermNode;        // case String s when s.isEmpty()
    isArrow: boolean;           // case ... -> (no fall-through)
    /**
     * case ... -> expression; (in a switch expression the expression's value is the value of the switch expression)
     */
    arrowExpression?: ASTTermNode;
    /**
     * statements of the statement group (case ...:); case ... -> { block } and case ... -> throw ...; have one
     */
    statements: ASTStatementNode[];
}

/**
 * switch statement (kind keywordSwitch) or switch expression (kind switchExpression)
 */
export interface ASTSwitchCaseNode extends ASTTermNode {
    kind: TokenType.keywordSwitch | TokenType.switchExpression;
    term: ASTTermNode;
    caseNodes: ASTCaseNode[];   // case and default nodes in source code order
}

export interface ASTYieldNode extends ASTStatementNode {
    kind: TokenType.yieldStatement;
    term: ASTTermNode | undefined;
}

export interface ASTContinueNode extends ASTStatementNode {
    kind: TokenType.keywordContinue;
}

export interface ASTBreakNode extends ASTStatementNode {
    kind: TokenType.keywordBreak;
}

export interface ASTContinueNode extends ASTStatementNode {
    kind: TokenType.keywordContinue;
}

export interface ASTReturnNode extends ASTStatementNode {
    kind: TokenType.keywordReturn;
    term: ASTTermNode | undefined;
    keywordReturnRange: IRange;
}

export interface ASTCatchNode extends ASTStatementNode {
    kind: TokenType.keywordCatch;
    exceptionTypes: ASTTypeNode[],
    exceptionIdentifier: string,
    exceptionIdentifierPosition: IRange,
    statement: ASTStatementNode
}

export interface ASTThrowNode extends ASTStatementNode {
    kind: TokenType.keywordThrow;
    exception: ASTTermNode;
}

export interface ASTTryCatchNode extends ASTStatementNode {
    kind: TokenType.keywordTry;
    tryStatement: ASTStatementNode;
    catchCases: ASTCatchNode[];
    finallyStatement?: ASTStatementNode;
}

export interface ASTAnnotationNode extends ASTStatementNode {
    kind: TokenType.annotation;
    identifier: string;
    parameter?: string;
}