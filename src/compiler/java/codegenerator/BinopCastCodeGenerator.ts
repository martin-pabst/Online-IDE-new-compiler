import { DefaultValueSettingsStore, SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { ErrormessageWithId } from "../../../tools/language/LanguageManager";
import { BaseSymbol } from "../../common/BaseSymbolTable.ts";
import { Error, ErrorLevel } from "../../common/Error";
import { StepParams } from "../../common/interpreter/StepFunction";
import { IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { JavaLibraryModule } from "../module/libraries/JavaLibraryModule.ts";
import { ASTAnonymousClassNode, ASTBinaryNode, ASTLambdaFunctionDeclarationNode, ASTMethodReferenceNode, ASTNode, AssignmentOperator, BinaryOperator } from "../parser/AST";
import { PrimitiveStringClass } from "../runtime/system/javalang/PrimitiveStringClass";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType";
import { doubleToString, floatToString } from "../runtime/system/primitiveTypes/JavaNumberToString.ts";
import { JavaArrayType } from "../types/JavaArrayType";
import { JavaClass } from "../types/JavaClass";
import { JavaInterface } from "../types/JavaInterface";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { StaticNonPrimitiveType } from "../types/StaticNonPrimitiveType";
import { TypeRelations } from "../types/generics/TypeRelations.ts";
import type { InferenceContext } from "../types/generics/InferenceContext.ts";
import { jump, Label, STEP } from "./Code";
import { apply, Build, combine, compoundAssignment, ConstantValue, Expr, frame, isConstant, isPure, javaCall, template, term, toStack } from "./Expr";
import { Helpers } from "./Helpers.ts";
import { SystemClassKeys } from "../types/RuntimeNames.ts";
import { JavaLocalVariable } from "./JavaLocalVariable.ts";
import { JavaSymbolTable } from "./JavaSymbolTable.ts";
import { classObject } from "./GeneratedCode.ts";

/**
 * Applies a conversion (JLS chapter 5) to a term, see BinopCastCodeGenerator.conversion
 */
type Conversion = (snippet: Expr) => Expr;

const identity: Conversion = snippet => snippet;

type Fold = (left: any, right: any) => ConstantValue;

type OperatorCategory = "assignment" | "compound" | "equality" | "relational" | "arithmetic" | "shift" | "bitwise" | "conditional" | "instanceof";

/**
 * a op= b means a = (T)((a) op (b)), where T is the type of a and a is evaluated only once (JLS 15.26.2)
 */
const operatorOfCompoundAssignment: { [operator: number]: BinaryOperator } = {
    [TokenType.plusAssignment]: TokenType.plus,
    [TokenType.minusAssignment]: TokenType.minus,
    [TokenType.multiplicationAssignment]: TokenType.multiplication,
    [TokenType.divisionAssignment]: TokenType.division,
    [TokenType.moduloAssignment]: TokenType.modulo,
    [TokenType.ANDAssigment]: TokenType.ampersand,
    [TokenType.ORAssigment]: TokenType.OR,
    [TokenType.XORAssigment]: TokenType.XOR,
    [TokenType.shiftLeftAssigment]: TokenType.shiftLeft,
    [TokenType.shiftRightAssigment]: TokenType.shiftRight,
    [TokenType.shiftRightUnsignedAssigment]: TokenType.shiftRightUnsigned,
};

const operatorCategories: { [operator: number]: OperatorCategory } = {};

function setCategory(category: OperatorCategory, ...operators: TokenType[]) {
    for (let operator of operators) operatorCategories[operator] = category;
}

setCategory("assignment", TokenType.assignment);
setCategory("compound", ...Object.keys(operatorOfCompoundAssignment).map(Number));
setCategory("equality", TokenType.equal, TokenType.notEqual);
setCategory("relational", TokenType.lower, TokenType.lowerOrEqual, TokenType.greater, TokenType.greaterOrEqual);
setCategory("arithmetic", TokenType.plus, TokenType.minus, TokenType.multiplication, TokenType.division, TokenType.modulo);
setCategory("shift", TokenType.shiftLeft, TokenType.shiftRight, TokenType.shiftRightUnsigned);
setCategory("bitwise", TokenType.ampersand, TokenType.OR, TokenType.XOR);
setCategory("conditional", TokenType.and, TokenType.or);
setCategory("instanceof", TokenType.keywordInstanceof);

/**
 * Constant folding of operators whose javascript counterpart has java semantics for int, float and double values
 * and for booleans (comparison operators)
 */
const folds: { [operator: string]: Fold } = {
    "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a % b,
    "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b,
    "==": (a, b) => a == b, "!=": (a, b) => a != b, "===": (a, b) => a === b, "!==": (a, b) => a !== b,
    "&": (a, b) => a & b, "|": (a, b) => a | b, "^": (a, b) => a ^ b,
    "<<": (a, b) => a << b, ">>": (a, b) => a >> b, ">>>": (a, b) => (a >>> b) | 0,
};

/**
 * long values are javascript numbers. Bitwise operators and shifts on them need 64 bits, so they compute with BigInt.
 */
const longTemplates: { [operator: string]: string } = {
    "&": "Number(BigInt.asIntN(64, BigInt(§1) & BigInt(§2)))",
    "|": "Number(BigInt.asIntN(64, BigInt(§1) | BigInt(§2)))",
    "^": "Number(BigInt.asIntN(64, BigInt(§1) ^ BigInt(§2)))",
    "<<": "Number(BigInt.asIntN(64, BigInt(§1) << BigInt((§2) & 63)))",
    ">>": "Number(BigInt.asIntN(64, BigInt(§1)) >> BigInt((§2) & 63))",
    ">>>": "Number(BigInt.asIntN(64, BigInt.asUintN(64, BigInt(§1)) >> BigInt((§2) & 63)))",
};

const longFolds: { [operator: string]: Fold } = {
    "&": (a, b) => Number(BigInt.asIntN(64, BigInt(a) & BigInt(b))),
    "|": (a, b) => Number(BigInt.asIntN(64, BigInt(a) | BigInt(b))),
    "^": (a, b) => Number(BigInt.asIntN(64, BigInt(a) ^ BigInt(b))),
    "<<": (a, b) => Number(BigInt.asIntN(64, BigInt(a) << BigInt(b & 63))),
    ">>": (a, b) => Number(BigInt.asIntN(64, BigInt(a)) >> BigInt(b & 63)),
    ">>>": (a, b) => Number(BigInt.asIntN(64, BigInt.asUintN(64, BigInt(a)) >> BigInt(b & 63))),
};

/**
 * int values are javascript numbers: results of +, -, * and / are wrapped around to 32 bits, as in java
 */
const intTemplates: { [operator: string]: Build } = {
    "+": (l, r) => `(${l} + ${r} | 0)`,
    "-": (l, r) => `(${l} - ${r} | 0)`,
    "*": (l, r) => `Math.imul(${l}, ${r})`,
};

const intFolds: { [operator: string]: Fold } = {
    "+": (a, b) => (a + b) | 0,
    "-": (a, b) => (a - b) | 0,
    "*": (a, b) => Math.imul(a, b),
};

/** Placeholders for the old value of the variable and the right side of a compound assignment, see compileCompoundAssignment */
const OLD_VALUE = "\u0001old\u0001";
const RIGHT_VALUE = "\u0001right\u0001";


export abstract class BinopCastCodeGenerator {

    voidType: JavaType;
    booleanType: JavaType;
    charType: JavaType;
    byteType: JavaType;
    shortType: JavaType;
    intType: JavaType;
    longType: JavaType;
    floatType: JavaType;
    doubleType: JavaType;
    /** type of String values which are javascript strings (literals, fields, array elements), see stringNonPrimitiveType */
    stringType: JavaType;
    nullType: JavaType;
    throwableType: JavaType;
    objectType: JavaClass;
    assertionsType: JavaClass;
    /** type of String values which are objects of class StringClass (e.g. local variables) */
    stringNonPrimitiveType: JavaClass;
    iterableType: JavaInterface;
    iteratorType: JavaInterface;

    primitiveStringClass = PrimitiveStringClass;

    /** int -> Integer, ..., string -> String */
    private boxedTypes: Map<JavaType, NonPrimitiveType> = new Map();
    /** Integer -> int, ..., String -> string */
    private unboxedTypes: Map<JavaType, PrimitiveType> = new Map();
    /** int, long, float, double by PrimitiveType.numericRank */
    protected promotedTypes: PrimitiveType[] = [];

    currentSymbolTable!: JavaSymbolTable;

    symbolTableStack: JavaSymbolTable[] = [];

    settingStore: SettingsStore;


    constructor(protected module: JavaCompiledModule,
        protected libraryTypestore: JavaTypeStore,
        protected compiledTypesTypestore: JavaTypeStore,
        settingsStore?: SettingsStore) {

        this.settingStore = settingsStore || new DefaultValueSettingsStore();

        let type = (identifier: string) => this.libraryTypestore.getType(identifier)!;

        this.voidType = type("void");
        this.booleanType = type("boolean");
        this.charType = type("char");
        this.byteType = type("byte");
        this.shortType = type("short");
        this.intType = type("int");
        this.longType = type("long");
        this.floatType = type("float");
        this.doubleType = type("double");
        this.stringType = type("string");
        this.nullType = type("null");
        this.throwableType = type("Throwable");
        this.objectType = <JavaClass>type("Object");
        this.stringNonPrimitiveType = <JavaClass>type("String");
        this.assertionsType = <JavaClass>type("Assertions");
        this.iterableType = <JavaInterface>type("Iterable");
        this.iteratorType = <JavaInterface>type("Iterator");

        for (let [primitive, boxed] of [["boolean", "Boolean"], ["char", "Character"], ["byte", "Byte"], ["short", "Short"],
        ["int", "Integer"], ["long", "Long"], ["float", "Float"], ["double", "Double"], ["string", "String"]]) {
            this.boxedTypes.set(type(primitive), <NonPrimitiveType>type(boxed));
            this.unboxedTypes.set(type(boxed), <PrimitiveType>type(primitive));
        }

        for (let promotedType of [this.intType, this.longType, this.floatType, this.doubleType]) {
            this.promotedTypes[(<PrimitiveType>promotedType).numericRank!] = <PrimitiveType>promotedType;
        }
    }

    /*
     * Binary operators
     */

    compileBinaryOperation(leftSnippet: Expr, rightSnippet: Expr, ast: ASTBinaryNode): Expr | undefined {
        if (!leftSnippet || !rightSnippet) return leftSnippet; // there had been an error before...

        if (!leftSnippet.type) {
            this.pushError(JCM.typeLeftOperandNotFound(), "error", leftSnippet.range!);
            return undefined;
        }

        if (!rightSnippet.type) {
            this.pushError(JCM.typeRightOperandNotFound(), "error", rightSnippet.range!);
            return undefined;
        }

        let operator = ast.operator;
        if (operator == TokenType.keywordInstanceof) return this.compileInstanceOf(leftSnippet, rightSnippet, ast);

        if (this.anyOperandHasVoidType(leftSnippet.type, rightSnippet.type, operator, ast.operatorRange)) return undefined;

        switch (operatorCategories[operator]) {
            case "assignment": return this.compileAssignment(leftSnippet, rightSnippet, ast.operatorRange, ast.range);
            case "compound": return this.compileCompoundAssignment(leftSnippet, rightSnippet, <AssignmentOperator>operator, ast.operatorRange, ast.range);
            default: return this.compileOperation(leftSnippet, rightSnippet, operator, ast.operatorRange, ast.range);
        }
    }

    /**
     * Binary operator which is no assignment and no instanceof
     */
    compileOperation(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        switch (operatorCategories[operator]) {
            case "equality": return this.compileEquality(left, right, operator, operatorRange, range);
            case "relational": return this.compileRelational(left, right, operator, operatorRange, range);
            case "arithmetic": return this.compileArithmetic(left, right, operator, operatorRange, range);
            case "shift": return this.compileShift(left, right, operator, operatorRange, range);
            case "bitwise": return this.compileBitwise(left, right, operator, operatorRange, range);
            case "conditional": return this.compileConditional(left, right, operator, operatorRange, range);
        }
        return undefined;
    }

    /**
     * == and !=. Unlike in java boxed values and Strings are compared by value (setting
     * compiler.equalityOperatorForStringsCompares decides for Strings), except when compared to null.
     */
    compileEquality(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        let op = TokenTypeReadable[operator];

        if (this.isString(left.type) && this.isString(right.type)
            && this.settingStore.getValue("compiler.equalityOperatorForStringsCompares") == "references") {
            return this.operation(this.booleanType, range, left, right, (l, r) => `${l} ${op}= ${r}`, folds[op + "="]);
        }

        if (right.constant !== null) left = this.unbox(left);
        if (left.constant !== null) right = this.unbox(right);
        let leftType = left.type!, rightType = right.type!;
        let compare = (l: Expr, r: Expr) => this.operation(this.booleanType, range, l, r, (lv, rv) => `${lv} ${op} ${rv}`, folds[op]);

        if (leftType == this.nullType || rightType == this.nullType) {
            let otherType = leftType == this.nullType ? rightType : leftType;
            if (!otherType.isPrimitive || otherType == this.stringType) return compare(left, right);
        } else if (leftType == this.charType && rightType == this.charType) {
            return compare(left, right);        // chars are javascript strings
        } else if (this.isNumeric(leftType) && this.isNumeric(rightType)) {
            let promoted = this.binaryNumericPromotion(left, right)!;
            return compare(promoted.left, promoted.right);
        } else if (leftType == rightType && (leftType == this.booleanType || leftType == this.stringType)
            || !leftType.isPrimitive && !rightType.isPrimitive) {
            return compare(left, right);
        } else if (leftType == this.stringType && this.isReferenceComparableWithString(rightType)
            || rightType == this.stringType && this.isReferenceComparableWithString(leftType)) {
            // e.g. Object o; String s (field or main program variable: javascript string): like Strings, they are
            // compared by value if o is a String
            let objectValue = (v: string) => `${Helpers.stringValueOrObject}(${v})`;
            return combine(this.booleanType, range, [left, right], (lv, rv) =>
                leftType == this.stringType ? `${lv} ${op}= ${objectValue(rv)}` : `${objectValue(lv)} ${op}= ${rv}`);
        }

        this.pushError(JCM.badOperandTypesForBinaryOperator(op, left.type!.toString(), right.type!.toString()), "error", operatorRange);
        return undefined;
    }

    /**
     * May a reference of type t be compared with a String by == (JLS 15.21.3: a cast from String to t is possible)?
     */
    private isReferenceComparableWithString(t: JavaType): boolean {
        return !t.isPrimitive && t != this.nullType && TypeRelations.isCastable(this.stringNonPrimitiveType, t);
    }

    /**
     * <, <=, >, >=. Unlike in java Strings can be compared, too.
     */
    compileRelational(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        left = this.unbox(left);
        right = this.unbox(right);
        let op = TokenTypeReadable[operator];
        let compare = (l: Expr, r: Expr) => this.operation(this.booleanType, range, l, r, (lv, rv) => `${lv} ${op} ${rv}`, folds[op]);

        // chars and strings are javascript strings
        if (left.type == right.type && (left.type == this.charType || left.type == this.stringType)) return compare(left, right);

        let promoted = this.binaryNumericPromotion(left, right);
        if (!promoted) return this.operatorNotFeasible(operator, left, right, operatorRange);
        return compare(promoted.left, promoted.right);
    }

    /**
     * +, -, *, /, %. + with a String operand is the string concatenation.
     */
    compileArithmetic(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        if (operator == TokenType.plus && (this.isString(left.type) || this.isString(right.type))) {
            return this.operation(this.stringType, range, this.toStringOperand(left), this.toStringOperand(right), (l, r) => `${l} + ${r}`, folds["+"]);
        }

        left = this.unbox(left);
        right = this.unbox(right);
        let promoted = this.binaryNumericPromotion(left, right);
        if (!promoted) return this.operatorNotFeasible(operator, left, right, operatorRange);
        let type = promoted.type;
        let op = TokenTypeReadable[operator];

        if (type.isIntegral() && (operator == TokenType.division || operator == TokenType.modulo)) {
            return this.compileIntegralDivision(promoted.left, promoted.right, operator, type, range);
        }

        if (type == this.intType) return this.operation(type, range, promoted.left, promoted.right, intTemplates[op], intFolds[op]);
        // results of float operations are rounded to float, as in java
        if (type == this.floatType) return this.operation(type, range, promoted.left, promoted.right, (l, r) => `Math.fround(${l} ${op} ${r})`, (a, b) => Math.fround(<number>folds[op](a, b)));
        return this.operation(type, range, promoted.left, promoted.right, (l, r) => `${l} ${op} ${r}`, folds[op]);
    }

    /**
     * / and % of integral values: division by zero throws an ArithmeticException (floating point division gives
     * Infinity or NaN). Division by constant 0 isn't folded, so that it throws at runtime, as in java.
     * int division: | 0 rounds towards zero and wraps Integer.MIN_VALUE / -1 around to Integer.MIN_VALUE.
     */
    compileIntegralDivision(left: Expr, right: Expr, operator: BinaryOperator, type: JavaType, range: IRange): Expr {
        let divisorIsNonzeroConstant = isConstant(right) && right.constant != 0;
        let divisor = (r: string) => divisorIsNonzeroConstant ? r
            : `(${r} || ${Helpers.throwArithmeticException}("${JCM.divideByZero()}", ${Helpers.rangeArgs(range)}))`;

        let isInt = type == this.intType;
        let build: Build = operator == TokenType.modulo ? (l, r) => `${l} % ${divisor(r)}`
            : isInt ? (l, r) => `(${l} / ${divisor(r)} | 0)`
                : (l, r) => `Math.trunc(${l} / ${divisor(r)})`;

        if (!divisorIsNonzeroConstant) return combine(type, range, [left, right], build);

        let fold: Fold = operator == TokenType.modulo ? folds["%"] : isInt ? (a, b) => (a / b) | 0 : (a, b) => Math.trunc(a / b);
        return this.operation(type, range, left, right, build, fold);
    }

    /**
     * <<, >>, >>>: unary numeric promotion of each operand (JLS 15.19), the type of the left operand is the type
     * of the result.
     */
    compileShift(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        left = this.unaryNumericPromotion(this.unbox(left));
        right = this.unaryNumericPromotion(this.unbox(right));
        if (!this.isIntegral(left.type) || !this.isIntegral(right.type)) return this.operatorNotFeasible(operator, left, right, operatorRange);

        let op = TokenTypeReadable[operator];
        if (left.type == this.longType) return this.operation(this.longType, range, left, right, template(longTemplates[op]), longFolds[op]);

        // javascript's >>> gives an unsigned value
        let build: Build = operator == TokenType.shiftRightUnsigned ? (l, r) => `((${l} >>> ${r}) | 0)` : (l, r) => `${l} ${op} ${r}`;
        return this.operation(this.intType, range, left, right, build, folds[op]);
    }

    /**
     * &, |, ^ on boolean operands (logical operators which, unlike && and ||, always evaluate both operands) and on
     * integral operands
     */
    compileBitwise(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        left = this.unbox(left);
        right = this.unbox(right);
        let op = TokenTypeReadable[operator];

        if (left.type == this.booleanType && right.type == this.booleanType) {
            // javascript's & and | give numbers
            let build: Build = operator == TokenType.XOR ? (l, r) => `(${l} !== ${r})` : (l, r) => `!!(${l} ${op} ${r})`;
            return this.operation(this.booleanType, range, left, right, build, (a, b) => !!folds[op](a, b));
        }

        let promoted = this.binaryNumericPromotion(left, right);
        if (!promoted || !promoted.type.isIntegral()) return this.operatorNotFeasible(operator, left, right, operatorRange);

        if (promoted.type == this.longType) {
            return this.operation(this.longType, range, promoted.left, promoted.right, template(longTemplates[op]), longFolds[op]);
        }
        return this.operation(this.intType, range, promoted.left, promoted.right, (l, r) => `${l} ${op} ${r}`, folds[op]);
    }

    /**
     * && and ||: the right operand is only evaluated if needed
     */
    compileConditional(left: Expr, right: Expr, operator: BinaryOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        left = this.unbox(left);
        right = this.unbox(right);
        if (left.type != this.booleanType || right.type != this.booleanType) return this.operatorNotFeasible(operator, left, right, operatorRange);

        let op = TokenTypeReadable[operator];
        // pure terms => javascript evaluates lazily for us
        if (isPure(left) && isPure(right)) {
            return this.operation(this.booleanType, range, left, right, (l, r) => `${l} ${op} ${r}`, operator == TokenType.and ? (a, b) => a && b : (a, b) => a || b);
        }

        // ... otherwise we have to model lazy evaluation ourselves:
        let label = new Label();
        let S = StepParams.stack;
        let shortCircuit = operator == TokenType.and ? `if(!${S}.pop()){${S}.push(false);` : `if(${S}.pop()){${S}.push(true);`;

        return {
            pre: [
                ...toStack(left).pre, shortCircuit, jump(label), '};', STEP,
                ...toStack(right).pre, STEP,
                label
            ],
            value: `${S}.pop()`,
            type: this.booleanType,
            range: range
        }
    }

    compileInstanceOf(leftSnippet: Expr, rightSnippet: Expr, ast: ASTBinaryNode): Expr | undefined {
        let leftType = leftSnippet.type!;
        let rightType = rightSnippet.type!;

        if (!(rightType instanceof StaticNonPrimitiveType)) {
            this.pushError(JCM.rightSideOfInstanceofError(), "error", ast.operatorRange);
            return undefined;
        }

        if (!(leftType instanceof NonPrimitiveType)) {
            this.pushError(JCM.leftSideOfInstanceofError(), "error", ast.operatorRange);
            return undefined;
        }

        let type = `"${rightType.nonPrimitiveType.pathAndIdentifierAsDotSeparatedString}"`;

        if (ast.instanceofPatternIdentifier) {
            let patternVariable: JavaLocalVariable = new JavaLocalVariable(ast.instanceofPatternIdentifier, ast.instanceofPatternIdentifierRange, rightType.nonPrimitiveType, this.currentSymbolTable);
            patternVariable.isFinal = true;
            this.registerUsagePosition(patternVariable, ast.instanceofPatternIdentifierRange);

            this.currentSymbolTable.getStackFrame().addSymbol(patternVariable, "localVariable");
            if (!ast.instanceofVariables) {
                ast.instanceofVariables = [];
            }
            ast.instanceofVariables.push(patternVariable)

            let variable = Helpers.elementRelativeToStackbase(patternVariable.stackframePosition!);
            return frame(leftSnippet, `((${variable} = ${Helpers.objectIfInstanceof}(§1, ${type})) !== null)`, this.booleanType);
        }

        return frame(leftSnippet, `${Helpers.instanceof}(§1, ${type})`, this.booleanType);

    }

    /**
     * left op right with value build(left, right), folded to a constant if both operands are constant
     */
    private operation(type: JavaType, range: IRange, left: Expr, right: Expr, build: Build, fold: Fold): Expr {
        if (isConstant(left) && isConstant(right)) return this.constantTerm(fold(left.constant, right.constant), type, range);
        return combine(type, range, [left, right], build);
    }

    protected constantTerm(value: ConstantValue, type: JavaType, range: IRange | undefined): Expr {
        let code: string;
        if (typeof value == "string") {
            code = JSON.stringify(value);
        } else if (typeof value == "number" && (value < 0 || Object.is(value, -0))) {
            code = Object.is(value, -0) ? "(-0)" : `(${value})`;
        } else {
            code = "" + value;
        }
        return term(code, type, range, value);
    }

    private operatorNotFeasible(operator: BinaryOperator, left: Expr, right: Expr, operatorRange: IRange): undefined {
        this.pushError(JCM.operatorNotFeasibleForOperands(TokenTypeReadable[operator], left.type!.toString(), right.type!.toString()), "error", operatorRange);
        return undefined;
    }

    anyOperandHasVoidType(leftType: JavaType, rightType: JavaType, operator: TokenType, operatorRange: IRange): boolean {
        if (leftType == this.voidType) {
            this.pushError(JCM.leftExpressionHasNoType(TokenTypeReadable[operator]), "error", operatorRange);
            return true;
        }
        if (rightType == this.voidType) {
            this.pushError(JCM.rightExpressionHasNoType(TokenTypeReadable[operator]), "error", operatorRange);
            return true;
        }
        return false;
    }

    /*
     * Numeric promotion (JLS 5.6)
     */

    isNumeric(type: JavaType | undefined): type is PrimitiveType {
        return type instanceof PrimitiveType && type.isNumeric();
    }

    isIntegral(type: JavaType | undefined): type is PrimitiveType {
        return type instanceof PrimitiveType && type.isIntegral();
    }

    /** string or String */
    isString(type: JavaType | undefined): boolean {
        return type == this.stringType || type == this.stringNonPrimitiveType;
    }

    /**
     * Operands of binary operators on numeric values (unboxed before) get type int, long, float or double.
     * undefined if an operand isn't numeric.
     */
    binaryNumericPromotion(left: Expr, right: Expr): { left: Expr, right: Expr, type: PrimitiveType } | undefined {
        if (!this.isNumeric(left.type) || !this.isNumeric(right.type)) return undefined;
        let type = this.promotedTypes[Math.max(left.type.numericRank!, right.type.numericRank!, PrimitiveType.intRank)];
        return { left: this.widen(left, type), right: this.widen(right, type), type: type };
    }

    /**
     * Operands of unary operators and shifts: byte, short and char values get type int
     */
    unaryNumericPromotion(operand: Expr): Expr {
        if (!this.isNumeric(operand.type)) return operand;
        return this.widen(operand, this.promotedTypes[Math.max(operand.type.numericRank!, PrimitiveType.intRank)]);
    }

    /*
     * Assignments
     */

    /**
     * Assignment with =
     */
    compileAssignment(left: Expr, right: Expr, operatorRange: IRange, range: IRange): Expr | undefined {
        if (!left.lefty) {
            this.pushError(JCM.cantAssignValueToTerm(), "error", operatorRange);
            return undefined;
        }

        let type = left.type!;
        // byte b; b = 10;
        let conversion = this.conversion(right.type!, type, "implicit")
            ?? (this.isImplicitConstantNarrowingPossible(right, type) ? this.conversion(right.type!, type, "explicit") : undefined);

        if (conversion) {
            right = conversion(right);
        } else {
            this.pushError(JCM.cantCastType(right.type!.toString(), type.toString()), "error", right.range!);
        }

        return this.assign(left, right, type, range, (l, r) => `${l} = ${r}`);
    }

    /**
     * Compound assignment a op= b, which means a = (T)((a) op (b)), where T is the type of a and a is evaluated only
     * once (JLS 15.26.2).
     * The operation is compiled like any binary operation, with placeholders for the old value of a and the value
     * of b, which are replaced by compoundAssign.
     */
    compileCompoundAssignment(left: Expr, right: Expr, operator: AssignmentOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        let operatorAsString = TokenTypeReadable[operator];
        if (!left.lefty) {
            this.pushError(JCM.cantAssignValueToTerm(), "error", operatorRange);
            return undefined;
        }

        let leftType = left.type!;
        let binaryOperator = operatorOfCompoundAssignment[operator];

        if (leftType == this.stringNonPrimitiveType) return this.compileStringObjectAppend(left, right, operator, operatorRange, range);

        // a primitive type or a boxed type (Integer, ...)
        let type = this.unboxedTypes.get(leftType) ?? leftType;
        if (!type.isPrimitive) {
            this.pushError(JCM.leftOperatorNotFitForAttribute(operatorAsString), "error", operatorRange);
            return undefined;
        }

        // string s; s += object: object.toString() is a method call, so it has to be called before the placeholders
        // are replaced
        if (type == this.stringType && binaryOperator == TokenType.plus) right = this.toStringOperand(right);

        // placeholders are variable reads, so that combine never assigns them to registers
        let oldValue: Expr = { ...term(OLD_VALUE, leftType, left.range), variableRead: true };
        let rightValue: Expr = { ...term(RIGHT_VALUE, right.type, right.range, right.constant), variableRead: true };

        let result = this.compileOperation(oldValue, rightValue, binaryOperator, operatorRange, range);
        if (!result) return undefined;

        let conversion = this.conversion(result.type!, type, "explicit");
        if (!conversion) {
            this.pushError(JCM.cantUseOperatorForLeftRightTypes(operatorAsString), "error", operatorRange);
            return undefined;
        }
        result = conversion(result);
        if (type != leftType) result = this.box(result);

        // no operator except && and || has code which runs in steps of its own
        if (!isPure(result)) {
            this.pushError(JCM.cantUseOperatorForLeftRightTypes(operatorAsString), "error", operatorRange);
            return undefined;
        }

        // the right side may be an assignment itself: a += b += 10
        let resultValue = result.value;
        let newValue = (oldValue: string, value: string) => resultValue.split(OLD_VALUE).join(`(${oldValue})`).split(RIGHT_VALUE).join(`(${value})`);

        return this.compoundAssign(left, right, leftType, range, (l, r) => `${l} = ${newValue(l, r)}`, newValue);
    }

    /**
     * String s; s += x where s is a String object (e.g. a local variable)
     */
    compileStringObjectAppend(left: Expr, right: Expr, operator: AssignmentOperator, operatorRange: IRange, range: IRange): Expr | undefined {
        if (operator != TokenType.plusAssignment) {
            this.pushError(JCM.leftOperatorNotFitForAttribute(TokenTypeReadable[operator]), "error", operatorRange);
            return undefined;
        }

        let rightType = right.type;
        if (rightType == this.stringType || rightType == this.nullType || rightType == this.stringNonPrimitiveType) {
            right = this.compileCast(right, this.stringType, "implicit");
        } else if (rightType.isPrimitive) {
            right = this.compileCast(right, this.stringType, "explicit");    // String s; s += 5;
        } else if (rightType instanceof JavaArrayType) {
            right = this.wrapWithArrayToString(right);
        } else {
            // String s; s += object;  (calls object.toString(); appends "null" if object is null)
            right = this.wrapWithToStringCall(right);
        }

        // as s = s + x: if s is null, the result is "null" + x
        let append = `${Helpers.classes}["${SystemClassKeys.String}"].append`;
        return this.compoundAssign(left, right, left.type!, range,
            (l, r) => `${l} = ${append}(${l}, ${r})`,
            (old, r) => `${append}(${old}, ${r})`);
    }

    /**
     * Compound assignment (+=, -=, ...)
     * @param build used if right side is pure: gets location and value of right side
     * @param newValue used otherwise: gets old value of variable and value of right side
     */
    compoundAssign(left: Expr, right: Expr, type: JavaType, range: IRange, build: (location: string, value: string) => string,
        newValue: (oldValue: string, value: string) => string): Expr {
        // javascript reads the variable before evaluating the right side (like java), so this is only an issue
        // if the right side has code which runs in steps before
        if (isPure(right)) return this.assign(left, right, type, range, build);

        let place = left.place ?? { parts: [], build: () => left.value };
        return compoundAssignment(type, range, place, right, (location, oldValue, value) => `${location} = ${newValue(oldValue, value)}`);
    }

    /**
     * Assignment: parts of the location of the variable (object, array, index) are evaluated before the right side,
     * as in java. build gets the location and the value of the right side.
     */
    assign(left: Expr, right: Expr, type: JavaType, range: IRange, build: (location: string, value: string) => string): Expr {
        if (left.place) {
            let place = left.place;
            return combine(type, range, [...place.parts, right], (...values) => build(place.build(...values.slice(0, -1)), values[values.length - 1]));
        }
        // location of local variable, static field, field of this doesn't change
        return combine(type, range, [{ ...left, stable: true }, right], build);
    }

    /**
     * ++, --: build gets location of variable
     */
    updateVariable(operand: Expr, type: JavaType, range: IRange, build: (location: string) => string): Expr {
        if (operand.place) {
            let place = operand.place;
            return combine(type, range, place.parts, (...values) => build(place.build(...values)));
        }
        return combine(type, range, [operand], build);
    }

    isAssignmentOperator(tt: TokenType): boolean {
        return operatorCategories[tt] == "assignment" || operatorCategories[tt] == "compound";
    }

    /*
     * Conversions
     */

    /**
     * How a value of type from is converted to type to (JLS chapter 5); undefined if it can't be converted.
     * castType "implicit": assignment and invocation contexts, "explicit": cast operator.
     * fromToStringMethod: every primitive and boxed value may be converted to string (used by print).
     *
     * Deliberately more lenient than java:
     *  - widening primitive conversion followed by boxing, e.g. Double d = 5 (java only allows boxing int -> Integer)
     *  - unboxing followed by narrowing primitive conversion in casts, e.g. (int) doubleObject
     *  - Object -> primitive type, checked at runtime, e.g. int i = object (needed by the Niedersachsen library)
     *  - char -> String
     *  - primitive types -> String in casts, e.g. (String) 5
     */
    conversion(from: JavaType, to: JavaType, castType: "explicit" | "implicit", fromToStringMethod: boolean = false): Conversion | undefined {
        if (from == to) return identity;
        if (from == this.nullType) return to.isPrimitive && to != this.stringType ? undefined : identity;
        if (from == this.voidType || to == this.voidType) return undefined;

        let explicit = castType == "explicit";

        if (to == this.stringType) return this.conversionToString(from, explicit || fromToStringMethod);

        if (from == this.stringType) {
            if (to == this.stringNonPrimitiveType) return snippet => this.box(snippet);
            let stringClass = this.primitiveStringClass.type;
            let fits = explicit ? TypeRelations.isCastable(stringClass, to) : TypeRelations.isSubtype(stringClass, to);
            return fits ? snippet => this.box(snippet) : undefined;
        }

        if (from.isPrimitive && to.isPrimitive) return this.primitiveConversion(<PrimitiveType>from, <PrimitiveType>to, explicit);
        if (from.isPrimitive) return this.boxingConversion(<PrimitiveType>from, to, explicit);
        if (to.isPrimitive) return this.unboxingConversion(from, <PrimitiveType>to, explicit);

        let stringArrayConversion = this.stringArrayConversion(from, to, explicit);
        if (stringArrayConversion !== "notApplicable") return stringArrayConversion;

        // reference types (including arrays): subtyping rules
        return (explicit ? TypeRelations.isCastable(from, to) : TypeRelations.isSubtype(from, to)) ? identity : undefined;
    }

    /**
     * String arrays (type string[]) hold javascript strings, arrays of other reference types String objects, so a
     * String array seen as array of a supertype (Object[] o = strings; T[] in generic code) is a view of it, and a
     * cast back to String[] gives the String array (see runtime/StringArrayView.ts).
     * "notApplicable" if from and to aren't arrays of the same dimension, one of them a String array.
     */
    private stringArrayConversion(from: JavaType, to: JavaType, explicit: boolean): Conversion | undefined | "notApplicable" {
        if (!(from instanceof JavaArrayType) || !(to instanceof JavaArrayType) || from.dimension != to.dimension) return "notApplicable";
        let fromStringArray = from.elementType == this.stringType;
        let toStringArray = to.elementType == this.stringType;
        if (fromStringArray == toStringArray) return "notApplicable";

        let dimension = from.dimension;
        let stringClass = this.stringNonPrimitiveType;

        if (fromStringArray) {
            let toElement = to.elementType;
            if (toElement.isPrimitive) return "notApplicable";
            let fits = toElement == stringClass
                || (explicit ? TypeRelations.isCastable(stringClass, toElement) : TypeRelations.isSubtype(stringClass, toElement));
            if (!fits) return undefined;
            return snippet => frame(snippet, `${Helpers.stringArrayView}(§1, ${dimension})`, to);
        }

        let fromElement = from.elementType;
        if (fromElement.isPrimitive) return "notApplicable";
        // String[] in generic code (T[] with T = String): its elements are String objects or it is a view
        if (fromElement == stringClass) return snippet => frame(snippet, `${Helpers.toStringArray}(§1, ${dimension})`, to);
        if (!explicit || !TypeRelations.isCastable(fromElement, stringClass)) return undefined;
        // (String[]) objects
        return snippet => frame(snippet, `${Helpers.castToStringArray}(§1, ${dimension}, ${Helpers.rangeArgs(snippet.range!)})`, to);
    }

    /**
     * Conversion to string, the type of javascript strings
     * @param allTypes every primitive and boxed value may be converted (explicit casts and print), otherwise only
     * String and char values
     */
    private conversionToString(from: JavaType, allTypes: boolean): Conversion | undefined {
        if (from == this.stringNonPrimitiveType) return snippet => apply(this.stringType, snippet.range, '(§1?.value ?? null)', snippet);
        if (from == this.charType) return snippet => ({ ...snippet, type: this.stringType, lefty: false, place: undefined });
        if (from == this.objectType) return snippet => this.checkedUnboxing(snippet, this.stringType);

        if (from.isPrimitive) return allTypes ? snippet => this.primitiveToString(snippet) : undefined;

        let unboxedType = this.unboxedTypes.get(from);
        if (unboxedType == this.charType) return snippet => ({ ...this.unbox(snippet), type: this.stringType });
        if (unboxedType && allTypes) return snippet => this.boxedToString(snippet, unboxedType);

        return undefined;
    }

    /**
     * Value of a primitive type (no string) as java converts it to a string: 1.0 gives "1.0", not "1" (see
     * JavaNumberToString)
     */
    private primitiveToString(snippet: Expr): Expr {
        let type = snippet.type;
        if (isConstant(snippet)) {
            let value = snippet.constant;
            let text = type == this.doubleType ? doubleToString(<number>value) : type == this.floatType ? floatToString(<number>value) : "" + value;
            return this.constantTerm(text, this.stringType, snippet.range);
        }
        if (type == this.doubleType) return frame(snippet, `${Helpers.doubleToString}(§1)`, this.stringType);
        if (type == this.floatType) return frame(snippet, `${Helpers.floatToString}(§1)`, this.stringType);
        return apply(this.stringType, snippet.range!, '("" + (§1))', snippet);
    }

    /**
     * Boxed value as java converts it to a string, "null" if it is null
     */
    private boxedToString(snippet: Expr, unboxedType: JavaType): Expr {
        if (unboxedType == this.doubleType) return frame(snippet, `${Helpers.doubleToString}(§1?.value)`, this.stringType);
        if (unboxedType == this.floatType) return frame(snippet, `${Helpers.floatToString}(§1?.value)`, this.stringType);
        return apply(this.stringType, snippet.range, '((§1?.value ?? null) + "")', snippet);
    }

    /**
     * Conversion between boolean, char, byte, short, int, long, float and double
     */
    private primitiveConversion(from: PrimitiveType, to: PrimitiveType, explicit: boolean): Conversion | undefined {
        if (from == to) return identity;
        if (!from.isNumeric() || !to.isNumeric()) return undefined;
        if (this.isWidening(from, to)) return snippet => this.widen(snippet, to);
        return explicit ? snippet => this.narrow(snippet, to) : undefined;
    }

    /**
     * Widening primitive conversion (JLS 5.1.2), e.g. int -> long, char -> int, but not byte -> char, char -> short
     */
    isWidening(from: PrimitiveType, to: PrimitiveType): boolean {
        return from.isNumeric() && to.isNumeric() && to != this.charType && from.numericRank! < to.numericRank!;
    }

    /**
     * Converts a numeric value to a numeric type with greater or equal rank. Only chars need code: they are
     * javascript strings.
     */
    private widen(snippet: Expr, to: JavaType): Expr {
        if (snippet.type == to) return snippet;
        if (snippet.type == this.charType) {
            if (isConstant(snippet)) return this.constantTerm((<string>snippet.constant).charCodeAt(0), to, snippet.range);
            return frame(snippet, '(§1).charCodeAt(0)', to);
        }
        // int and long values may have more digits than a float
        if (to == this.floatType && (snippet.type == this.intType || snippet.type == this.longType)) {
            if (isConstant(snippet)) return this.constantTerm(Math.fround(<number>snippet.constant), to, snippet.range);
            return frame(snippet, 'Math.fround(§1)', to);
        }
        return { ...snippet, type: to, lefty: false, place: undefined };
    }

    /**
     * Narrowing primitive conversion like in java (JLS 5.1.3): floating point -> integral type: first convert to int
     * (rounding towards zero, NaN -> 0, values out of range are clamped) or long, then wrap around to the target type.
     */
    private narrow(snippet: Expr, to: PrimitiveType): Expr {
        let from = <PrimitiveType>snippet.type;

        if (from == this.charType) return this.narrow(this.widen(snippet, this.intType), to);           // (byte) c
        if (to == this.charType) {
            if (!from.isIntegral()) snippet = this.narrow(snippet, <PrimitiveType>this.intType);          // (char) 97.5
            if (isConstant(snippet)) return this.constantTerm(String.fromCharCode(<number>snippet.constant), to, snippet.range);
            return frame(snippet, 'String.fromCharCode(§1)', to);
        }

        let fromFloatingPoint = !from.isIntegral();

        if (isConstant(snippet)) {
            let value = <number>snippet.constant;
            let toInt = (v: number) => fromFloatingPoint ? (Math.max(-2147483648, Math.min(2147483647, v)) | 0) : (v | 0);
            let result = value;
            switch (to) {
                case this.byteType: result = (toInt(value) << 24) >> 24; break;
                case this.shortType: result = (toInt(value) << 16) >> 16; break;
                case this.intType: result = toInt(value); break;
                case this.longType: result = fromFloatingPoint ? (Math.trunc(Math.max(-9223372036854775808, Math.min(9223372036854775807, value))) || 0) : value; break;
                case this.floatType: result = Math.fround(value); break;
            }
            return this.constantTerm(result, to, snippet.range);
        }

        let toInt = fromFloatingPoint ? 'Math.max(-2147483648, Math.min(2147483647, §1))' : '(§1)';
        let narrowingTemplate: string | undefined;
        switch (to) {
            case this.byteType: narrowingTemplate = `((${toInt} << 24) >> 24)`; break;
            case this.shortType: narrowingTemplate = `((${toInt} << 16) >> 16)`; break;
            case this.intType: narrowingTemplate = `(${toInt} | 0)`; break;
            case this.longType: narrowingTemplate = fromFloatingPoint ? '(Math.trunc(Math.max(-9223372036854775808, Math.min(9223372036854775807, §1))) || 0)' : undefined; break;
            case this.floatType: narrowingTemplate = 'Math.fround(§1)'; break;
        }

        if (narrowingTemplate) return apply(to, snippet.range!, narrowingTemplate, snippet);
        return { ...snippet, type: to, lefty: false, place: undefined };
    }

    /**
     * Conversion of a primitive value (no string) to a reference type
     */
    private boxingConversion(from: PrimitiveType, to: JavaType, explicit: boolean): Conversion | undefined {
        let boxedType = this.boxedTypes.get(from)!;

        // boxing, possibly followed by widening reference conversion: Integer i = 5; Number n = 5; Object o = 5;
        if (to == boxedType || TypeRelations.isSubtype(boxedType, to)) return snippet => this.box(snippet);

        if (to == this.stringNonPrimitiveType) {
            if (!explicit && from != this.charType) return undefined;
            return snippet => {
                let stringObject = frame(snippet, `new ${classObject(this.stringNonPrimitiveType)}(${from == this.charType ? '§1' : '"" + (§1)'})`, this.stringNonPrimitiveType);
                if (isConstant(snippet) && isPure(stringObject)) stringObject.constant = "" + snippet.constant;
                return stringObject;
            };
        }

        // lenient: widening followed by boxing, e.g. Double d = 5;
        let unboxedTo = this.unboxedTypes.get(to);
        if (unboxedTo && from != this.charType && this.isWidening(from, unboxedTo)) return snippet => this.box(this.widen(snippet, unboxedTo));

        return undefined;
    }

    /**
     * Conversion of a reference type (no String) to a primitive type (no string)
     */
    private unboxingConversion(from: JavaType, to: PrimitiveType, explicit: boolean): Conversion | undefined {
        let unboxedType = this.unboxedTypes.get(from);
        if (unboxedType && unboxedType != this.stringType) {
            let primitiveConversion = this.primitiveConversion(unboxedType, to, explicit);
            return primitiveConversion && (snippet => primitiveConversion(this.unbox(snippet)));
        }
        // lenient: int i = object;
        if (from == this.objectType) return snippet => this.checkedUnboxing(snippet, to);
        return undefined;
    }

    /**
     * Object -> primitive type: throws a ClassCastException if the object isn't a boxed value of the primitive type,
     * a NullPointerException if it is null
     */
    private checkedUnboxing(snippet: Expr, to: JavaType): Expr {
        let checkedObject = `${Helpers.checkCast}(§1, "${(<NonPrimitiveType>this.boxedTypes.get(to)!).pathAndIdentifierAsDotSeparatedString}", ${Helpers.rangeArgs(snippet.range!)})`;
        return frame(snippet, `${Helpers.checkNPE(checkedObject, snippet.range!)}.value`, to);
    }

    canCastTo(typeFrom: JavaType | undefined, typeTo: JavaType | undefined, castType: "explicit" | "implicit"): boolean {
        if (!typeFrom || !typeTo) return false;
        return this.conversion(typeFrom, typeTo, castType) !== undefined;
    }

    /**
     * Converts snippet to type castTo, reports an error if this isn't possible (see conversion)
     */
    compileCast(snippet: Expr, castTo: JavaType, castType: "explicit" | "implicit", fromToStringMethod: boolean = false): Expr {
        if (!snippet || !snippet.type || !castTo) return snippet;

        let conversion = this.conversion(snippet.type, castTo, castType, fromToStringMethod);
        if (!conversion) {
            this.pushError(JCM.cantCastType(snippet.type.toString(), castTo.toString()), "error", snippet.range!);
            return snippet;
        }
        return conversion(snippet);
    }

    /**
     * In assignment contexts java allows implicit narrowing of constant values of type byte, short, char or int
     * to type byte, short or char if the value is representable in the destination type, e.g. byte b = 10;
     * (see https://docs.oracle.com/javase/specs/jls/se21/html/jls-5.html#jls-5.2)
     */
    isImplicitConstantNarrowingPossible(snippet: Expr | undefined, destinationType: JavaType | undefined): boolean {
        if (this.isLenientConstantConversionPossible(snippet, destinationType)) return true;
        if (!snippet?.type || !destinationType || !isConstant(snippet)) return false;
        if (![this.byteType, this.shortType, this.intType, this.charType].includes(snippet.type)) return false;

        let value = snippet.constant;
        if (typeof value == "string") value = value.charCodeAt(0);
        if (typeof value != "number") return false;

        switch (destinationType) {
            case this.byteType: return value >= -128 && value <= 127;
            case this.shortType: return value >= -32768 && value <= 32767;
            case this.charType: return value >= 0 && value <= 65535;
        }

        return false;
    }

    /**
     * Lenient (unlike java): a double or float constant (after constant folding) whose value is integral (within 1e-14)
     * and in the range of int resp. long converts implicitly to int resp. long, e.g. int n = 1e3;
     */
    isIntegralFloatingConstantForInteger(snippet: Expr, destinationType: JavaType): boolean {
        if (snippet.type != this.doubleType && snippet.type != this.floatType) return false;
        let value = snippet.constant;
        if (typeof value != "number" || !isFinite(value)) return false;
        if (Math.abs(value - Math.round(value)) >= 1e-14) return false;
        if (destinationType == this.intType) return value >= -2147483648 && value <= 2147483647;
        if (destinationType == this.longType) return value >= -9223372036854775808 && value < 9223372036854775808;
        return false;
    }

    /**
     * Lenient constant conversions which java does not allow:
     *  - an integral float/double constant to int/long
     *  - a double constant in the range of float to float
     */
    isLenientConstantConversionPossible(snippet: Expr | undefined, destinationType: JavaType | undefined): boolean {
        if (!snippet || !destinationType || !isConstant(snippet)) return false;
        if (this.isIntegralFloatingConstantForInteger(snippet, destinationType)) return true;
        return destinationType == this.floatType && snippet.type == this.doubleType
            && Math.abs(<number>snippet.constant) <= 3.4028234663852886e38;
    }

    /**
     * Converts an argument of a method call to the parameter type (see isLenientConstantConversionPossible)
     */
    compileArgumentCast(snippet: Expr, parameterType: JavaType): Expr {
        let lenient = this.isLenientConstantConversionPossible(snippet, parameterType);
        return this.compileCast(snippet, parameterType, lenient ? "explicit" : "implicit");
    }

    /**
     * Is typeFrom a primitive type whose boxed type is a proper subtype of the reference type typeTo, e.g.
     * int -> Number, double -> Comparable<Double>? (Boxing to exactly typeTo is not included.)
     */
    isBoxingFollowedByWidening(typeFrom: JavaType, typeTo: JavaType): boolean {
        if (!typeFrom.isPrimitive || typeTo.isPrimitive || typeFrom == this.stringType) return false;
        let boxedType = this.boxedTypes.get(typeFrom);
        return !!boxedType && boxedType !== typeTo && TypeRelations.isSubtype(boxedType, typeTo);
    }

    /**
     * Kind of the implicit conversion of an argument of type from to a parameter of type to, for overload resolution
     * (JLS 15.12.2): "strict": identity, widening primitive or widening reference conversion (phase 1), "loose":
     * boxing or unboxing, possibly followed by widening (phase 2), "lenient": conversions which java doesn't allow
     * in invocation contexts (see conversion). undefined: no implicit conversion. The primitive type string and class
     * String are one type here, as in java.
     */
    invocationConversionKind(from: JavaType, to: JavaType): "strict" | "loose" | "lenient" | undefined {
        if (!this.conversion(from, to, "implicit")) return undefined;
        let isString = (type: JavaType) => type == this.stringType || type == this.stringNonPrimitiveType;
        if (from == to || from == this.nullType || isString(from) && isString(to)) return "strict";
        if (to == this.stringType) return "lenient";                  // char, Character, Object -> String
        if (from == this.stringType) return "strict";                 // String -> supertype of String
        if (from.isPrimitive && to.isPrimitive) return "strict";      // widening primitive conversion
        if (from.isPrimitive) {
            // boxing, possibly followed by widening reference conversion (int -> Integer, int -> Number);
            // widening primitive conversion followed by boxing (int -> Double) is lenient
            let boxedType = this.boxedTypes.get(from);
            return boxedType && (to == boxedType || TypeRelations.isSubtype(boxedType, to)) ? "loose" : "lenient";
        }
        // unboxing, possibly followed by widening primitive conversion (Integer -> int, Integer -> double);
        // Object -> int is lenient
        if (to.isPrimitive) return this.unboxedTypes.has(from) ? "loose" : "lenient";
        return "strict";
    }

    /*
     * Boxing and unboxing
     */

    /**
     * Integer -> int, ..., String -> string; other types are left unchanged
     */
    unbox(snippet: Expr | undefined): Expr {
        if (!snippet || !snippet.type) return snippet;
        let unboxedType = this.unboxedTypes.get(snippet.type);
        if (!unboxedType) return snippet;

        if (unboxedType == this.stringType) return frame(snippet, `(§1 || ${classObject(this.stringNonPrimitiveType)}.null).value`, unboxedType);
        return frame(snippet, `${Helpers.checkNPE('§1', snippet.range!)}.value`, unboxedType);
    }

    /**
     * int -> Integer, ..., string -> String; other types are left unchanged
     */
    box(snippet: Expr): Expr {
        if (!snippet.type) return snippet;
        let boxedType = this.boxedTypes.get(snippet.type);
        if (!boxedType) return snippet;

        if (snippet.type == this.stringType) return frame(snippet, `${Helpers.primitiveStringToStringObject}(§1)`, boxedType);
        return frame(snippet, `new ${classObject(<NonPrimitiveType>boxedType)}(§1)`, boxedType);
    }

    getUnboxedType(type: JavaType): JavaType | undefined {
        return this.unboxedTypes.get(type);
    }

    getBoxedType(type: JavaType): NonPrimitiveType | undefined {
        return this.boxedTypes.get(type);
    }

    /*
     * Conversion to string
     */

    /**
     * Operand of the string concatenation: its javascript value converted to string by javascript's + gives the
     * string java would give
     */
    toStringOperand(snippet: Expr): Expr {
        let type = snippet.type!;
        if (type == this.stringNonPrimitiveType) return this.unbox(snippet);
        let unboxedType = this.unboxedTypes.get(type);
        if (unboxedType == this.doubleType || unboxedType == this.floatType) return this.boxedToString(snippet, unboxedType);
        if (unboxedType) return frame(snippet, '(§1?.value ?? null)', unboxedType);      // null gives "null"
        if (type == this.doubleType || type == this.floatType) return this.primitiveToString(snippet);
        if (type.isPrimitive || type == this.nullType) return snippet;
        return this.wrapWithToStringCall(snippet);
    }

    wrapWithArrayToString(source: Expr): Expr {
        if ((<JavaArrayType>source.type!).elementType.isPrimitive) return frame(source, `${Helpers.primitiveArrayToString}(§1)`);
        return javaCall(frame(source, `${Helpers.objectArrayToString}(§1)`), true);
    }

    /**
     * Javascript string with the value of snippet.toString(), "null" if snippet is null
     */
    wrapWithToStringCall(snippet: Expr): Expr {
        if (snippet.type == this.stringNonPrimitiveType) return frame(snippet, `${Helpers.nullstringIfNull}(§1)`, this.stringType);
        if (snippet.type == this.stringType) return snippet;
        if (isConstant(snippet)) return this.constantTerm("" + snippet.constant, this.stringType, snippet.range);

        let toStringCall = javaCall(frame(snippet, `${Helpers.toString}(undefined, §1)`, this.stringNonPrimitiveType), true);
        return frame(toStringCall, `(§1 || ${classObject(this.stringNonPrimitiveType)}.null).value`, this.stringType);
    }

    /*
     * Unary operators
     */

    /**
     * Prefix operators -, +, ~, !, ++, --
     */
    compileUnaryOperator(operand: Expr | undefined, operator: TokenType): Expr | undefined {
        if (!operand) return undefined;
        if (!operand.type) {
            this.pushError(JCM.cantGetTypeOfExpression(), "error", operand.range!);
            return undefined;
        }

        if (operator == TokenType.plusPlus || operator == TokenType.minusMinus) {
            return this.compileIncrementOrDecrement(operand, operator, true, operand.range!);
        }

        operand = this.unbox(operand);
        let operatorAsString = TokenTypeReadable[operator];
        let type = operand.type!;
        let range = operand.range!;

        if (operator == TokenType.not) {
            if (type == this.booleanType) return this.unaryOperation(operand, "!(§1)", value => !value);
            this.pushError(JCM.notOperatorNeedsBooleanOperands(type.toString()), "error", range);
            return operand;
        }

        if (this.isNumeric(type) && (operator != TokenType.tilde || type.isIntegral())) {
            let promoted = this.unaryNumericPromotion(operand);
            switch (operator) {
                case TokenType.minus:
                    // -Integer.MIN_VALUE is Integer.MIN_VALUE
                    if (promoted.type == this.intType) return this.unaryOperation(promoted, "(-(§1) | 0)", value => -value | 0);
                    return this.unaryOperation(promoted, "-(§1)", value => -value);
                case TokenType.plus: return this.unaryOperation(promoted, "+(§1)", value => value);
                case TokenType.tilde:
                    // long values are javascript numbers
                    if (promoted.type == this.longType) return this.unaryOperation(promoted, "(-(§1) - 1)", value => -value - 1);
                    return this.unaryOperation(promoted, "~(§1)", value => ~value);
            }
        }

        this.pushError(JCM.operatorNotUsableForOperands(operatorAsString, type.toString()), "error", range);
        return undefined;
    }

    private unaryOperation(operand: Expr, operatorTemplate: string, fold: (value: any) => ConstantValue): Expr {
        if (isConstant(operand)) return this.constantTerm(fold(operand.constant), operand.type!, operand.range);
        return apply(operand.type, operand.range, operatorTemplate, operand);
    }

    /**
     * ++ and -- (prefix and suffix) for variables of numeric types and their boxed types. byte, short, char and int
     * values wrap around like in java (byte 127 + 1 is -128), float values are rounded to float.
     * Objects of wrapper classes are immutable in java, so a boxed variable gets a new object (otherwise other
     * variables referencing the same object would see the change).
     */
    compileIncrementOrDecrement(operand: Expr, operator: TokenType, isPrefix: boolean, range: IRange): Expr | undefined {
        if (!operand.lefty) {
            this.pushError(JCM.plusPlusMinusMinusOnlyForVariables(), "error", range);
            return undefined;
        }

        let unboxedType = this.unboxedTypes.get(operand.type!);
        let type = unboxedType ?? operand.type!;
        if (!this.isNumeric(type)) {
            this.pushError(JCM.plusPlusMinusMinusOnlyForTypes(), "error", range);
            return undefined;
        }

        let op = operator == TokenType.plusPlus ? "+" : "-";
        // new value computed from the old value v
        let next = (v: string, op: string) => {
            switch (type) {
                case this.charType: return `String.fromCharCode((${v}).charCodeAt(0) ${op} 1)`;
                case this.byteType: return `((${v}) ${op} 1 << 24 >> 24)`;
                case this.shortType: return `((${v}) ${op} 1 << 16 >> 16)`;
                case this.intType: return `((${v}) ${op} 1 | 0)`;
                case this.floatType: return `Math.fround((${v}) ${op} 1)`;
                default: return `((${v}) ${op} 1)`;
            }
        };
        let inverse = op == "+" ? "-" : "+";

        let build: (location: string) => string;
        if (unboxedType) {
            let newObject = (oldObject: string) => `new ${classObject(<NonPrimitiveType>operand.type!)}(${next(oldObject + ".value", op)})`;
            build = isPrefix
                ? location => `(${location} = ${newObject(Helpers.checkNPE(location, range))}).value`
                : location => `((__boxed) => (${location} = ${newObject('__boxed')}, __boxed.value))(${Helpers.checkNPE(location, range)})`;
        } else if (type == this.longType || type == this.doubleType) {
            build = isPrefix ? location => `${op}${op}${location}` : location => `${location}${op}${op}`;
        } else if (isPrefix) {
            build = location => `(${location} = ${next(location, op)})`;
        } else if (type == this.floatType) {
            build = location => `((__old) => (${location} = ${next('__old', op)}, __old))(${location})`;
        } else {
            // the old value of byte, short, char and int variables can be computed from the new one
            build = location => next(`${location} = ${next(location, op)}`, inverse);
        }

        return this.updateVariable(operand, type, range, build);
    }

    /*
     * General helpers
     */

    pushError(messageWithId: ErrormessageWithId, errorLevel: ErrorLevel = "error", nodeOrRange: ASTNode | IRange): Error {

        //@ts-ignore
        let range: IRange = nodeOrRange["kind"] ? nodeOrRange.range : nodeOrRange;

        const error: Error = {
            message: messageWithId.message,
            id: messageWithId.id,
            range: range,
            level: errorLevel
        };

        this.module.errors.push(error);

        return error;
    }

    registerUsagePosition(symbol: BaseSymbol, range: IRange) {
        if (symbol.module instanceof JavaLibraryModule) {
            this.module.systemSymbolsUsageTracker.registerUsagePosition(symbol, this.module.file, range);
        } else {
            this.module.compiledSymbolsUsageTracker.registerUsagePosition(symbol, this.module.file, range);
        }
    }

    /**
     *  Compiles expressions like new MyAbstractClass(p1, p2){ attributeDeclarations, instanceInitializers, methodDeclarations }
     */
    abstract compileAnonymousInnerClass(node: ASTAnonymousClassNode): Expr | undefined;

    abstract compileLambdaFunction(node: ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode, expectedType: JavaType | undefined, inference?: InferenceContext): Expr | undefined;

}
