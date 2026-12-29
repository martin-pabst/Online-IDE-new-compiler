import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { CHECK_CONCURRENT_MODIFICATION, FOR_EACH_VIA_GET_ELEMENTS } from "../../common/BaseType.ts";
import { ErrorLevel } from "../../common/Error.ts";
import { StepParams } from "../../common/interpreter/StepFunction";
import { EmptyRange, IRange, Range } from "../../common/range/Range.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ReplaceTokenQuickfix } from "../monacoproviders/quickfix/ReplaceTokenQuickfix.ts";
import { SwitchLabelsQuickfix } from "../monacoproviders/quickfix/SwitchLabelsQuickfix.ts";
import { ASTLiteralNode, ASTYieldNode, ASTArrayLiteralNode, ASTAttributeDereferencingNode, ASTBinaryNode, ASTBlockNode, ASTBreakNode, ASTCaseNode, ASTContinueNode, ASTDoWhileNode, ASTEnhancedForLoopNode, ASTForLoopNode, ASTIfNode, ASTInitialFieldAssignmentInMainProgramNodes, ASTLambdaFunctionDeclarationNode, ASTMethodReferenceNode, ASTLocalVariableDeclaration, ASTLocalVariableDeclarations, ASTMethodCallNode, ASTNode, ASTPrintStatementNode, ASTReturnNode, ASTStatementNode, ASTSwitchCaseNode, ASTSymbolNode, ASTSynchronizedBlockNode, ASTTermNode, ASTThrowNode, ASTTryCatchNode, ASTUnaryPrefixNode, ASTWhileNode } from "../parser/AST";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType";
import { JavaArrayType } from "../types/JavaArrayType.ts";
import { IJavaClass, JavaClass } from "../types/JavaClass.ts";
import { JavaEnum } from "../types/JavaEnum.ts";
import { JavaField } from "../types/JavaField.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { JavaType } from "../types/JavaType.ts";
import { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { at, BlockOp, CALL_STEP, Code, isEmptyCode, jump, Label, lateCode, LeaveOp, returnOp, STEP, throwOp } from "./Code";
import { combine, Expr, frame, isConstant, statement, term, toStatement } from "./Expr";
import { FlowState } from "./FlowAnalyzer.ts";
import { THIS } from "./GeneratedCode.ts";
import { Helpers } from "./Helpers.ts";
import { JavaLocalVariable } from "./JavaLocalVariable";
import { PatternCodeGenerator } from "./PatternCodeGenerator.ts";
import { checkExhaustiveness, dominates, PatternSummary } from "./Exhaustiveness.ts";
import { TypeRelations } from "../types/generics/TypeRelations.ts";
import type { BaseStackframe } from "../../common/BaseSymbolTable.ts";
import { MemberTypes } from "../types/generics/MemberTypes.ts";

export type CodeGenerationMode = "normal" | "repl" | "replStandalone";

/**
 * Switch expression whose values are being compiled: target of yield statements (see StatementCodeGenerator.compileSwitch)
 */
export type SwitchExpressionContext = {
    endLabel: Label,
    /** number of enclosing blocks (see StatementCodeGenerator.enclosingBlocks) around the switch expression */
    enclosingBlockCount: number,
    /** break and continue statements whose targets are outside of the switch expression are errors */
    breakStackLength: number,
    continueStackLength: number,
    /** hidden local variable which holds the value */
    resultSlot: string,
    /** values are converted to this type, if given; otherwise see convertSwitchExpressionValues */
    targetType: JavaType | undefined,
    /** values of a switch expression without target type, each with the code which converts it to the expression's type */
    values: { expression: Expr, conversion: { code: string } }[]
}

/**
 * Target of break or continue statements
 */
export type JumpTarget = {
    label: Label,
    /** number of enclosing blocks (see StatementCodeGenerator.enclosingBlocks) around the target */
    enclosingBlockCount: number
}

/**
 * Explicit constructor call this(...) or super(...). Only the first statement of a constructor body may be one (the
 * parser reports others), so a body is checked by its first statement. Calls of methods on this or super (e.g.
 * super.foo()) are none.
 * @param statement a statement or a constructor body
 */
export function explicitConstructorCall(statement: ASTStatementNode | undefined): "this" | "super" | undefined {
    if (statement?.kind == TokenType.block) statement = (<ASTBlockNode>statement).statements[0];
    if (statement?.kind != TokenType.methodCall || (<ASTMethodCallNode>statement).identifier != "") return undefined;

    switch ((<ASTMethodCallNode>statement).nodeToGetObject?.kind) {
        case TokenType.keywordThis: return "this";
        case TokenType.keywordSuper: return "super";
        default: return undefined;
    }
}

export abstract class StatementCodeGenerator extends PatternCodeGenerator {

    /**
     * Try statements (try block, catch block or finally block), synchronized blocks, ... around the current position in
     * the method body. At runtime the method's frame has a handler for each of them (see Handler.ts): statements which
     * leave them have to take care of these handlers.
     */
    enclosingBlocks: object[] = [];

    breakStack: JumpTarget[] = [];
    continueStack: JumpTarget[] = [];

    /** switch expressions around the current position (innermost last), see compileSwitch */
    switchExpressionStack: SwitchExpressionContext[] = [];

    codeGenerationMode: CodeGenerationMode = "normal";

    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        settingsStore: SettingsStore | undefined) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);

    }

    /** The code after the returned operation is inside of a new enclosing block. */
    protected enterBlock(): BlockOp {
        const block = {};
        this.enclosingBlocks.push(block);
        return { k: "block", block: block };
    }

    protected leaveBlock(): BlockOp {
        this.enclosingBlocks.pop();
        return { k: "block", block: this.enclosingBlocks[this.enclosingBlocks.length - 1] };
    }

    private jumpTarget(label: Label): JumpTarget {
        return { label: label, enclosingBlockCount: this.enclosingBlocks.length };
    }

    /** break or continue: leaves enclosing blocks, if necessary */
    private jumpTo(target: JumpTarget, range: IRange): Code {
        this.flow.jumpTo(target.label);
        if (this.enclosingBlocks.length == target.enclosingBlockCount) return [jump(target.label, range)];
        return [jump(target.label, range, stepIndex => `${Helpers.leaveByJump}(${target.enclosingBlockCount}, ${stepIndex})`)];
    }

    /** return: leaves enclosing blocks, if necessary */
    protected returnCode(value: string = ""): LeaveOp {
        return returnOp(value, this.enclosingBlocks.length > 0);
    }


    /**
     * @param termToCode converts term statements (method call, assignment, ...) into code; default: evaluate and
     * discard value
     */
    compileStatementOrTerm(ast: ASTStatementNode | undefined, termToCode: (term: Expr) => Code = toStatement): Code | undefined {

        if (!ast) return undefined;

        let snippet: Code | undefined;

        switch (ast.kind) {
            case TokenType.localVariableDeclaration:
                snippet = this.compileLocalVariableDeclaration(<ASTLocalVariableDeclaration>ast); break;
            case TokenType.localVariableDeclarations:
                snippet = this.compileLocalVariableDeclarations(<ASTLocalVariableDeclarations>ast); break;
            case TokenType.print:
                snippet = this.compilePrintStatement(<ASTPrintStatementNode>ast); break;
            case TokenType.keywordBreak:
                snippet = this.compileBreakStatement(<ASTBreakNode>ast); break;
            case TokenType.keywordContinue:
                snippet = this.compileContinueStatement(<ASTContinueNode>ast); break;
            case TokenType.keywordIf:
                snippet = this.compileIfStatement(<ASTIfNode>ast); break;
            case TokenType.keywordSwitch:
                snippet = this.compileSwitchCaseStatement(<ASTSwitchCaseNode>ast); break;
            case TokenType.yieldStatement:
                snippet = this.compileYieldStatement(<ASTYieldNode>ast); break;
            case TokenType.block:
                snippet = this.compileBlockNode(<ASTBlockNode>ast, undefined, undefined); break;
            case TokenType.synchronizedBlock:
                let block = <ASTSynchronizedBlockNode>ast;
                snippet = this.compileBlockNode(block.block, block.lockObject, block.range); break;
            case TokenType.keywordWhile:
                snippet = this.compileWhileStatement(<ASTWhileNode>ast); break;
            case TokenType.keywordDo:
                snippet = this.compileDoStatement(<ASTDoWhileNode>ast); break;
            case TokenType.keywordFor:
                snippet = this.compileForStatement(<ASTForLoopNode>ast); break;
            case TokenType.enhancedForLoop:
                snippet = this.compileEnhancedForLoop(<ASTEnhancedForLoopNode>ast); break;
            case TokenType.keywordReturn:
                snippet = this.compileReturnStatement(<ASTReturnNode>ast);
                this.flow.markDead();   // not before: compiling the return value may read variables
                break;
            case TokenType.keywordTry:
                snippet = this.compileTryCatchStatement(<ASTTryCatchNode>ast); break;
            case TokenType.keywordThrow:
                snippet = this.compileThrowStatement(<ASTThrowNode>ast);
                this.flow.markDead();   // not before: compiling the exception term may read variables
                break;
            case TokenType.initialFieldAssignementInMainProgram:
                snippet = this.compileInitialFieldAssignmentInMainProgram(<ASTInitialFieldAssignmentInMainProgramNodes>ast); break;


            default:
                let termSnippet = this.compileTerm(ast);
                if (termSnippet) snippet = termToCode(termSnippet);

                // like in java, the instance initializer runs after the constructor of the base class
                let classContext = this.currentSymbolTable.classContext;
                if (snippet && explicitConstructorCall(ast) == "super" && this.currentSymbolTable.methodContext?.isConstructor &&
                    (classContext instanceof JavaClass || classContext instanceof JavaEnum)) {
                    snippet = [...snippet, ...this.instanceInitializerCall(classContext)];
                }
        }

        // each statement begins with a new step
        if (snippet) snippet = [STEP, ...snippet];

        return snippet;

    }

    /**
     * Call of the instance initializer of classContext: the initializers of its instance fields and its instance
     * initializer blocks, compiled into a program of its own (see MemberCodeGenerator.compileInstanceInitializer).
     * Constructors call it after the constructor of the base class.
     * @param object javascript expression of the object to initialize (the static initializer of an enum initializes
     *        the objects of its constants with class bodies, see CodeGenerator.compileEnumValueConstruction)
     */
    instanceInitializerCall(classContext: JavaClass | JavaEnum, object: string = THIS): Code {
        let initializer = classContext.instanceInitializer;
        if (!initializer) return [];

        let program = this.stepConstant("instanceInitializer", () => initializer);
        return [program.hook, `${StepParams.stack}.push(${object});\n${Helpers.pushProgram}(${program.value});\n`, CALL_STEP];
    }

    /**
     * Compiles the statements of a block or of a statement group in a switch statement and warns about the first
     * one which can't be reached, e.g. because it follows a return statement.
     * see https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.22
     */
    compileStatementSequence(statements: ASTStatementNode[]): Code {
        // if the sequence itself is unreachable then the statement containing it has already been reported
        let reportUnreachableStatement = this.flow.state.alive;

        return statements.map(statementNode => {
            if (reportUnreachableStatement && !this.flow.state.alive && statementNode && !statementNode.isEmpty) {
                this.pushError(JCM.unreachableStatement(), "warning", statementNode);
                reportUnreachableStatement = false;
            }
            return this.compileStatementOrTerm(statementNode) ?? [];
        }).flat();
    }

    compileInitialFieldAssignmentInMainProgram(node: ASTInitialFieldAssignmentInMainProgramNodes): Code | undefined {

        let code: Code = [];
        for (let assignment of node.assignments) {
            let field = <JavaField>this.currentSymbolTable.findSymbol(assignment.fieldNode.identifier).symbol;
            let leftSideExpression = this.compileSymbolNode(assignment.fieldNode, true);
            let rightSideExpression = this.compileInitialValue(assignment.initialTerm, leftSideExpression.type);

            if (rightSideExpression?.type && !field.type) field.type = rightSideExpression.type;

            if (leftSideExpression && rightSideExpression) {
                let assignmentExpression = this.assign(leftSideExpression, rightSideExpression, this.voidType, node.range, (l, r) => `${l} = ${r}`);
                code.push(...statement(assignmentExpression, value => value + ";"));
            }

        }

        if (code.length == 0) return undefined;

        return code;

    }

    compileBreakStatement(node: ASTBreakNode): Code | undefined {
        let target = this.breakStack[this.breakStack.length - 1];
        if (!target) {
            this.pushError(JCM.breakNotExpected(), "error", node);
            return undefined;
        }
        if (this.isJumpOutOfSwitchExpression("break", node.range, "break")) return undefined;
        return this.jumpTo(target, node.range);
    }

    compileContinueStatement(node: ASTContinueNode): Code | undefined {
        let target = this.continueStack[this.continueStack.length - 1];
        if (!target) {
            this.pushError(JCM.continueNotExpected(), "error", node);
            return undefined;
        }
        if (this.isJumpOutOfSwitchExpression("continue", node.range, "continue")) return undefined;
        return this.jumpTo(target, node.range);
    }


    /**
     * Explicit canonical constructor of a record: every component's field has to be assigned at its end
     * (JLS §8.10.4.1). See TermCodeGenerator.trackRecordFieldWrite.
     * @param range position of the error: end of the constructor or a return statement
     */
    protected checkRecordFieldsAssigned(range: IRange) {
        const method = this.currentSymbolTable.methodContext;
        if (!method?.isCanonicalConstructor || method.isCompactConstructor || !this.flow.state.alive) return;
        const klass = method.classEnumInterface;
        if (!(klass instanceof JavaClass)) return;
        const missing = klass.getRecordComponents().find(field => !this.flow.state.assigned.has(field));
        if (missing) this.pushError(JCM.recordFieldNotInitialized(missing.identifier), "error", range);
    }

    compileReturnStatement(node: ASTReturnNode): Code | undefined {

        let code: Code = [];

        let method: JavaMethod | undefined = this.currentSymbolTable.methodContext;
        if (!method) {
            this.pushError(JCM.returnNotExpected(), "error", node.range);
            return undefined;
        }

        // the fields of a record are assigned at the end of its compact constructor (JLS §8.10.4.2)
        if (method.isCompactConstructor) {
            this.pushError(JCM.recordCompactConstructorReturn(), "error", node.keywordReturnRange);
        } else if (method.isConstructor) {
            this.checkRecordFieldsAssigned(node.keywordReturnRange);
        }

        if (this.isJumpOutOfSwitchExpression("return", node.range)) {
            this.compileTerm(node.term);
            return undefined;
        }

        if (node.term) {

            if (!method.returnParameterType || method.returnParameterType == this.voidType) {
                // compile term nevertheless: errors inside it and type information for code completion
                // (e.g. e -> e.§ in a lambda function whose functional interface method returns void)
                this.compileTerm(node.term);
                this.pushError(JCM.returnValueNotExpected(), "error", node.range);
                return undefined;
            }

            let termExpression = this.compileTermWithTargetType(node.term, method.lambdaReturnTargetType ?? method.returnParameterType);
            if (!termExpression) return undefined;

            if (method.lambdaReturnTypes) {
                // lambda function whose return type is being inferred, see InnerClassCodeGenerator.compileLambdaFunction
                if (termExpression.type.isPrimitive) termExpression = this.box(termExpression);
                if (termExpression.type != this.voidType) method.lambdaReturnTypes.push(termExpression.type);
            } else {
                let lenient = this.isLenientConstantConversionPossible(termExpression, method.returnParameterType);
                if (!lenient && !this.canCastTo(termExpression.type, method.returnParameterType, "implicit")) {
                    this.pushError(JCM.wrongReturnValueType(method.returnParameterType.toString(), termExpression.type?.toString() || "(---)"), "error", node.keywordReturnRange);
                    return undefined;
                }

                termExpression = this.compileCast(termExpression, method.returnParameterType, lenient ? "explicit" : "implicit");

            }


            code.push(...statement(termExpression, value => this.returnCode(value), node.range));

        } else {

            if (method.isConstructor) {
                code.push(this.returnCode(THIS), ...at(node.range));
            } else {
                if (method.returnParameterType && method.returnParameterType != this.voidType) {
                    this.pushError(JCM.returnValueExpected(method.returnParameterType.identifier), "error", node.range);
                    return undefined;
                }
                code.push(this.returnCode(), ...at(node.range));
            }
        }

        code.push(STEP);

        return code;
    }

    compileEnhancedForLoop(node: ASTEnhancedForLoopNode): Code | undefined {

        let elementType = node.elementType.resolvedType;
        let collectionExpression = this.compileTerm(node.collection);

        if (!(elementType || node.elementType.kind == TokenType.varType) || !collectionExpression || !collectionExpression.type) return undefined;

        /*
        * Local variables declared in head of for statement are valid inside whole for statement,
        * so we need a symbol table that encompasses the whole for statement:
        */
        let forLoopSymbolTable = this.pushAndGetNewSymbolTable(node.range, false);

        // the loop body may be executed zero times, so the state before it is valid after the loop, too
        let stateBeforeBody = this.flow.snapshot();

        let continueLabel = new Label();
        this.continueStack.push(this.jumpTarget(continueLabel));

        let breakLabel = new Label();
        this.breakStack.push(this.jumpTarget(breakLabel));

        let stackIndexForCollection = forLoopSymbolTable.getStackFrame()!.insertInvisibleLocalVariableAndGetItsIndex();


        let code: Code = [];
        let collectionRange = node.collection.range;

        /*
        * There are 3 cases:
        * a) loop over array (using an index)
        * b) loop over a library class with getElements()
        * c) loop over an Iterable
        */

        let collectionType = collectionExpression.type;
        let collectionElementType: JavaType;

        if (collectionType instanceof JavaArrayType) {
            /*
            * Loop over array
            */
            code.push(...statement(collectionExpression, value => `${Helpers.elementRelativeToStackbase(stackIndexForCollection)} = ${Helpers.checkNPE(value, collectionRange)};\n`, collectionRange));

            collectionElementType = collectionType.getElementType();
            let loopVariableNeedsConversion = false;
            if (node.elementType.kind != TokenType.varType) {
                if (!this.typesAreIdentical(elementType!, collectionElementType)) {
                    if (this.isForEachLoopVariableTypeCompatible(elementType!, collectionElementType)) {
                        loopVariableNeedsConversion = true;
                    } else if (!this.canCastTo(collectionElementType, elementType, "implicit")) {
                        // (if canCastTo is true nevertheless, e.g. for(int i : Object[]), the loop variable gets the
                        // array's element type as before)
                        this.pushError(JCM.wrongArrayElementType(elementType!.toString(), node.elementIdentifier, collectionElementType.toString()), "error", node.elementIdentifierPosition);
                    }
                }
            }
            if (!loopVariableNeedsConversion) elementType = collectionElementType;
            let elementVariable = new JavaLocalVariable(node.elementIdentifier, node.elementIdentifierPosition,
                elementType, forLoopSymbolTable);
            forLoopSymbolTable.addSymbol(elementVariable);


            let stackIndexForLoopIndex = forLoopSymbolTable.getStackFrame()!.insertInvisibleLocalVariableAndGetItsIndex();
            let loopIndex = Helpers.elementRelativeToStackbase(stackIndexForLoopIndex);
            let collection = Helpers.elementRelativeToStackbase(stackIndexForCollection);
            code.push(`${loopIndex} = -1;\n`, ...at(collectionRange), STEP,
                continueLabel,
                `${loopIndex}++;\nif(${loopIndex} >= ${collection}.length){\n   `, ...at(collectionRange), jump(breakLabel), `}\n`,
                `${Helpers.elementRelativeToStackbase(elementVariable.stackframePosition!)} = ${collection}[${loopIndex}];\n`);
            if (loopVariableNeedsConversion) {
                code.push(...this.compileForEachLoopVariableConversion(elementVariable, collectionElementType, node.elementIdentifierPosition) ?? []);
            }

            code.push(...this.compileStatementOrTerm(node.statementToRepeat) ?? [], jump(continueLabel), STEP, breakLabel);

        } else if (collectionType instanceof IJavaClass && collectionType.runtimeClass!.prototype.getElements
            && collectionType.runtimeClass![FOR_EACH_VIA_GET_ELEMENTS] !== false) {

            if (elementType == this.stringType) elementType = this.stringNonPrimitiveType;

            /*
             * Loop over a library class with getElements()
            */
            code.push(...statement(collectionExpression, value => `${Helpers.elementRelativeToStackbase(stackIndexForCollection)} = ${Helpers.checkNPE(value, collectionRange)}.getElements();\n`, collectionRange));

            collectionElementType = MemberTypes.elementTypeOfIterable(collectionType, this.iterableType)
                ?? (collectionType.identifier == "Group" ? this.libraryTypestore.getType("Shape")! : this.objectType);
            let loopVariableNeedsConversion = false;
            if (node.elementType.kind != TokenType.varType) {
                if (!this.typesAreIdentical(elementType!, collectionElementType)) {
                    if (this.isForEachLoopVariableTypeCompatible(elementType!, collectionElementType)) {
                        loopVariableNeedsConversion = true;
                    } else {
                        this.pushError(JCM.wrongCollectionElementType(elementType!.toString(), node.elementIdentifier, collectionElementType.toString()), "error", node.elementIdentifierPosition);
                    }
                }
            }
            if (!loopVariableNeedsConversion) elementType = collectionElementType;
            let elementVariable = new JavaLocalVariable(node.elementIdentifier, node.elementIdentifierPosition,
                elementType, forLoopSymbolTable);
            forLoopSymbolTable.addSymbol(elementVariable);


            let stackIndexForLoopIndex = forLoopSymbolTable.getStackFrame()!.insertInvisibleLocalVariableAndGetItsIndex();
            let loopIndex = Helpers.elementRelativeToStackbase(stackIndexForLoopIndex);
            let collection = Helpers.elementRelativeToStackbase(stackIndexForCollection);

            // as in java: ConcurrentModificationException if the collection has been changed, unless the loop ends
            // anyway because the next index is the new size (see CHECK_CONCURRENT_MODIFICATION)
            let checkModification = "";
            if (collectionType.runtimeClass![CHECK_CONCURRENT_MODIFICATION] === true) {
                let size = Helpers.elementRelativeToStackbase(forLoopSymbolTable.getStackFrame()!.insertInvisibleLocalVariableAndGetItsIndex());
                code.push(`${size} = ${collection}.length;\n`);
                checkModification = `if(${collection}.length != ${size} && ${loopIndex} != ${collection}.length) ${Helpers.throwConcurrentModificationException}();\n`;
            }

            code.push(`${loopIndex} = -1;\n`, ...at(collectionRange), STEP,
                continueLabel,
                `${loopIndex}++;\n${checkModification}if(${loopIndex} >= ${collection}.length){\n   `, ...at(collectionRange), jump(breakLabel), `}\n`,
                `${Helpers.elementRelativeToStackbase(elementVariable.stackframePosition!)} = ${collection}[${loopIndex}];\n`);
            if (loopVariableNeedsConversion) {
                code.push(...this.compileForEachLoopVariableConversion(elementVariable, collectionElementType, node.elementIdentifierPosition) ?? []);
            }

            code.push(...this.compileStatementOrTerm(node.statementToRepeat) ?? [], jump(continueLabel), STEP, breakLabel);


        } else if (this.canCastTo(collectionType, this.iterableType, "implicit")) {
            /*
             * Loop over Iterable
            */
            let iterator = Helpers.elementRelativeToStackbase(stackIndexForCollection);
            code.push(...statement(collectionExpression, value => `${Helpers.checkNPE(value, collectionRange)}._mj$iterator$Iterator$(${StepParams.thread}, undefined);\n`), CALL_STEP,
                `${iterator} = ${Helpers.threadStack}.pop();\n`, ...at(collectionRange));

            // raw Iterable: elements of type Object
            collectionElementType = MemberTypes.elementTypeOfIterable(<NonPrimitiveType>collectionType, this.iterableType) ?? this.objectType;

            let loopVariableNeedsConversion = false;
            if (node.elementType.kind != TokenType.varType) {
                if (elementType == this.stringType && collectionElementType == this.stringNonPrimitiveType) {
                    elementType = collectionElementType;
                } else if (!this.typesAreIdentical(elementType!, collectionElementType)) {
                    if (this.isForEachLoopVariableTypeCompatible(elementType!, collectionElementType)) {
                        loopVariableNeedsConversion = true;
                    } else {
                        this.pushError(JCM.elementTypeDoesntFitToIterable(elementType!.toString(), node.elementIdentifier, collectionElementType.toString()), "error", node.elementIdentifierPosition);
                    }
                }
            }
            if (!loopVariableNeedsConversion) elementType = collectionElementType;
            let elementVariable = new JavaLocalVariable(node.elementIdentifier, node.elementIdentifierPosition,
                elementType, forLoopSymbolTable);
            forLoopSymbolTable.addSymbol(elementVariable);

            code.push(STEP,
                continueLabel,
                `${iterator}._mj$hasNext$boolean$(${StepParams.thread}, undefined);\n`, ...at(collectionRange), CALL_STEP,
                `if(!${Helpers.threadStack}.pop()){\n   `, ...at(collectionRange), jump(breakLabel), `}\n`,
                `${iterator}._mj$next$E$(${StepParams.thread}, undefined);\n`, ...at(collectionRange), CALL_STEP,
                `${Helpers.elementRelativeToStackbase(elementVariable.stackframePosition!)} = ${Helpers.threadStack}.pop();\n`, ...at(collectionRange));
            if (loopVariableNeedsConversion) {
                code.push(...this.compileForEachLoopVariableConversion(elementVariable, collectionElementType, node.elementIdentifierPosition) ?? []);
            }

            code.push(...this.compileStatementOrTerm(node.statementToRepeat) ?? [], jump(continueLabel), STEP, breakLabel);

        } else {
            this.pushError(JCM.enhancedForLoopOnlyForArraysCollectionsIterables(), "error", node.collection.range);
        }

        this.continueStack.pop();
        this.breakStack.pop();

        this.flow.restore(stateBeforeBody);
        this.flow.joinJumpsTo(breakLabel);

        this.popSymbolTable();
        return code;

    }

    typesAreIdentical(type1: JavaType, type2: JavaType) {
        if (!type1 || !type2) return false;
        return TypeRelations.isSameType(type1, type2);
    }

    /**
     * Enhanced for loop whose declared loop variable type differs from the element type of the array/collection:
     * as in Java, each element is assigned to the loop variable with an assignment conversion, e.g.
     * for(int i : List<Integer>) (unboxing), for(long l : List<Integer>) (unboxing and widening),
     * for(double d : int[]) (widening), for(Integer i : int[]) (boxing), for(Object o : List<String>).
     */
    isForEachLoopVariableTypeCompatible(loopVariableType: JavaType, elementType: JavaType): boolean {
        if (!loopVariableType || !elementType) return false;
        if (loopVariableType.isPrimitive && !elementType.isPrimitive) {
            // only unboxing (canCastTo would also allow Object -> primitive type, which java doesn't)
            let unboxedType = this.getUnboxedType(elementType);
            if (!unboxedType || unboxedType == this.stringType) return false;
        }
        return this.canCastTo(elementType, loopVariableType, "implicit");
    }

    compileForEachLoopVariableConversion(loopVariable: JavaLocalVariable, elementType: JavaType, range: IRange): Code | undefined {
        if (!loopVariable.type.isPrimitive && !elementType.isPrimitive) return undefined;  // widening reference conversion
        let loopVariableAccess = Helpers.elementRelativeToStackbase(loopVariable.stackframePosition!);
        let converted = this.compileCast(term(loopVariableAccess, elementType, range), loopVariable.type, "implicit");
        return statement(converted, value => `${loopVariableAccess} = ${value};\n`);
    }

    compileForStatement(node: ASTForLoopNode): Code | undefined {

        /*
        * Local variables declared in head of for statement are valid inside whole for statement,
        * so we need a symbol table that encompasses the whole for statement:
        */
        this.pushAndGetNewSymbolTable(node.range, false);

        let firstStatements = this.compileStatementsOrTerms(node.firstStatements);


        let conditionNode = node.condition;
        // if (!conditionNode) return undefined;


        let negationResult = this.negateConditionIfPossible(conditionNode);

        conditionNode = negationResult?.newNode;

        let conditionExpr = this.compileTerm(conditionNode);
        conditionExpr = this.convertToBooleanPrimitiveAndPrintErrorIfNotPossible(conditionExpr, node.condition);
        // if (!condition) condition = term('true', this.booleanType, node.range);

        let labelBeforeCheckingCondition = new Label();

        let labelBeforeLastStatement = new Label();
        this.continueStack.push(this.jumpTarget(labelBeforeLastStatement));

        let labelAfterForBlock = new Label();
        this.breakStack.push(this.jumpTarget(labelAfterForBlock));

        // the loop body may be executed zero times, so the state after the condition is valid after the loop, too
        let stateAfterCondition = this.flow.snapshot();

        let statementsToRepeat = this.compileStatementOrTerm(node.statementToRepeat);

        // the last statement (e.g. i++) is executed after the body and after continue statements
        this.flow.joinJumpsTo(labelBeforeLastStatement);
        let lastStatements = this.compileStatementsOrTerms(node.lastStatements);

        this.continueStack.pop();
        this.breakStack.pop();

        // for(...; ; ...) and for(...; true; ...) can only be left by a break statement
        let conditionIsConstantTrue = !node.condition || this.isConstantWithValue(conditionExpr, !negationResult?.negationHappened);
        this.flow.restore(conditionIsConstantTrue ? FlowState.dead() : stateAfterCondition);
        this.flow.joinJumpsTo(labelAfterForBlock);

        if (!statementsToRepeat) {
            this.popSymbolTable();
            return undefined;
        }
        let code: Code = [];

        if (firstStatements) {
            code.push(...firstStatements, STEP);
        }
        code.push(labelBeforeCheckingCondition);
        if (conditionExpr) {
            code.push(...statement(conditionExpr, value => negationResult?.negationHappened ? `if(${value}){\n` : `if(!(${value})){\n`, node.condition!.range),
                jump(labelAfterForBlock), "}\n", STEP);
        }

        code.push(...statementsToRepeat, STEP, labelBeforeLastStatement);

        let rangeOfJumpBack: IRange | undefined;
        if (lastStatements) {
            code.push(...lastStatements);
        } else {
            rangeOfJumpBack = {
                startLineNumber: node.range.endLineNumber,
                startColumn: node.range.endColumn,
                endLineNumber: node.range.endLineNumber,
                endColumn: node.range.endColumn
            }
        }

        code.push(jump(labelBeforeCheckingCondition, rangeOfJumpBack), STEP, labelAfterForBlock);

        this.popSymbolTable();
        return code;
    }


    /**
     * Statements in the head of a for statement, e.g. i++, j-- (undefined if there are none or none could be compiled)
     */
    private compileStatementsOrTerms(nodes: ASTStatementNode[]): Code | undefined {
        let code: Code = [];
        for (let node of nodes) code.push(...this.compileStatementOrTerm(node) ?? []);
        return code.length > 0 ? code : undefined;
    }

    compileDoStatement(node: ASTDoWhileNode): Code | undefined {
        let labelBeforeEvaluatingCondition = new Label();
        this.continueStack.push(this.jumpTarget(labelBeforeEvaluatingCondition));

        let labelAfterDoWhileBlock = new Label();
        this.breakStack.push(this.jumpTarget(labelAfterDoWhileBlock));

        let statementToRepeat = this.compileStatementOrTerm(node.statementToRepeat);

        this.breakStack.pop();
        this.continueStack.pop();

        // The condition is evaluated after the body and after continue statements, so it has to be compiled
        // after the body: do { x = ... } while (x < 0) reads x after the assignment.
        this.flow.joinJumpsTo(labelBeforeEvaluatingCondition);
        let condition = this.compileTerm(node.condition);

        condition = this.convertToBooleanPrimitiveAndPrintErrorIfNotPossible(condition, node.condition);

        // do ... while(true) can only be left by a break statement
        if (this.isConstantWithValue(condition, true)) this.flow.markDead();
        this.flow.joinJumpsTo(labelAfterDoWhileBlock);

        if (!condition || !statementToRepeat) return undefined;

        let labelAtBeginOfDoWhileBlock = new Label();

        return [
            labelAtBeginOfDoWhileBlock,
            ...statementToRepeat, STEP,
            labelBeforeEvaluatingCondition,
            ...statement(condition, value => `if(${value}){\n`), jump(labelAtBeginOfDoWhileBlock), "}", STEP,
            labelAfterDoWhileBlock
        ];
    }

    compileBlockNode(node: ASTBlockNode, lockObject: ASTTermNode | undefined, synchronizedTokenRange: IRange | undefined): Code | undefined {
        this.pushAndGetNewSymbolTable(node.range, false);

        let code: Code = [];

        if (lockObject) {
            let lockObjectExpr = this.compileTerm(lockObject);
            if (lockObjectExpr) {
                code.push(...statement(lockObjectExpr, value => `${Helpers.enterSynchronized}(${Helpers.checkNPE(value, lockObject.range)});\n`), CALL_STEP);
            }
            code.push(this.enterBlock());
        }

        code.push(...this.compileStatementSequence(node.statements));

        if (lockObject) {
            code.push(`${Helpers.leaveResource}();\n`, CALL_STEP, this.leaveBlock());
        }

        this.popSymbolTable();
        return code;
    }

    convertToBooleanPrimitiveAndPrintErrorIfNotPossible(snippet: Expr, node: ASTNode): Expr {
        let type = snippet?.type
        if (!type) return snippet;

        if (type.identifier != "boolean") {
            if (type.identifier == "Boolean") {
                return this.unbox(snippet);
            } else if (node.kind == TokenType.binaryOp && (<ASTBinaryNode>node).operator == TokenType.assignment) {
                let error = this.pushError(JCM.assignmentInsteadOfComparisonOperator(), "error", (<ASTBinaryNode>node).operatorRange);
                this.module.quickfixes.push(new ReplaceTokenQuickfix((<ASTBinaryNode>node).operatorRange, "==", JCM.ReplaceTokenQuickfixDefaultMessage("=", "=="), error))
            } else {
                this.pushError(JCM.booleanTermExpected(type.identifier), "error", node);
            }
        }

        return snippet;
    }

    compileWhileStatement(node: ASTWhileNode): Code | undefined {
        let conditionNode = node.condition;
        if (!conditionNode) return undefined;

        let negationResult = this.negateConditionIfPossible(conditionNode);

        conditionNode = negationResult.newNode;

        let condition = this.compileTerm(conditionNode);

        condition = this.convertToBooleanPrimitiveAndPrintErrorIfNotPossible(condition, node.condition);

        let labelAtBeginOfWhileBlock = new Label();
        this.continueStack.push(this.jumpTarget(labelAtBeginOfWhileBlock));

        let labelAfterWhileBlock = new Label();
        this.breakStack.push(this.jumpTarget(labelAfterWhileBlock));

        // the loop body may be executed zero times, so the state after the condition is valid after the loop, too
        let stateAfterCondition = this.flow.snapshot();

        let statementToRepeat = this.compileStatementOrTerm(node.statementToRepeat);

        this.breakStack.pop();
        this.continueStack.pop();

        // while(true) can only be left by a break statement
        let conditionIsConstantTrue = this.isConstantWithValue(condition, !negationResult.negationHappened);
        this.flow.restore(conditionIsConstantTrue ? FlowState.dead() : stateAfterCondition);
        this.flow.joinJumpsTo(labelAfterWhileBlock);

        if (!condition || !statementToRepeat) return undefined;

        return [
            labelAtBeginOfWhileBlock,
            ...statement(condition, value => negationResult.negationHappened ? `if(${value}){\n` : `if(!(${value})){\n`), jump(labelAfterWhileBlock), "}", STEP,
            ...statementToRepeat,
            jump(labelAtBeginOfWhileBlock, Range.fromPositions(Range.getEndPosition(node.statementToRepeat.range))), STEP,
            labelAfterWhileBlock
        ];
    }


    isConstantWithValue(snippet: Expr | undefined, value: boolean): boolean {
        return !!snippet && isConstant(snippet) && snippet.constant === value;
    }

    negateConditionIfPossible(node: ASTTermNode): { newNode: ASTTermNode, negationHappened: boolean } {
        if (!node) return undefined;
        if (node.kind == TokenType.binaryOp) {
            let node1 = <ASTBinaryNode>node;
            switch (node1.operator) {
                case TokenType.lower: node1.operator = TokenType.greaterOrEqual; break;
                case TokenType.lowerOrEqual: node1.operator = TokenType.greater; break;
                case TokenType.greater: node1.operator = TokenType.lowerOrEqual; break;
                case TokenType.greaterOrEqual: node1.operator = TokenType.lower; break;
                case TokenType.notEqual: node1.operator = TokenType.equal; break;
                case TokenType.equal: node1.operator = TokenType.notEqual; break;
                default:
                    return { newNode: node1, negationHappened: false };
            }
            return { newNode: node1, negationHappened: true };
        }

        if (node.kind == TokenType.unaryPrefixOp) {
            let node1 = <ASTUnaryPrefixNode>node;
            if (node1.operator == TokenType.not) {
                return { newNode: node1.term, negationHappened: true }
            }
        }

        return { newNode: node, negationHappened: false }
    }

    // General helper function
    // -> where to go?
    isDefined<A>(x: A | undefined | null): x is A {
        return x != undefined;
    }

    /**
     * Constants of a case label as javascript literals which the selector's dispatch value (see compileSwitch) is
     * compared with: ordinals for enum constants, JSON strings for strings and chars, numbers otherwise.
     * @param typeId type of the constants (int for enum switches)
     * @returns undefined if there were errors
     */
    compileCaseConstants(constantNodes: ASTTermNode[], typeId: string | undefined, enumType: JavaEnum | undefined): string[] | undefined {

        let constants: Expr[] = [];
        let errors = false;

        for (let constantNode of constantNodes) {
            let constant: Expr | undefined;

            if (enumType) {
                let enumIdentifier = "";
                let enumIdentifierRange: IRange = EmptyRange.instance;
                switch (constantNode.kind) {
                    case TokenType.dereferenceAttribute:
                        enumIdentifier = (<ASTAttributeDereferencingNode>constantNode).attributeIdentifier;
                        enumIdentifierRange = (<ASTAttributeDereferencingNode>constantNode).range;
                        break;
                    case TokenType.symbol:
                        enumIdentifier = (<ASTSymbolNode>constantNode).identifier;
                        enumIdentifierRange = constantNode.range;
                        break;
                }
                // fields of an enum also hold its other fields, so the position in fields is no ordinal
                let enumConstant = enumType.fields.find(field => field.identifier == enumIdentifier && field.enumOrdinal !== undefined);
                if (!enumConstant) {
                    this.pushError(JCM.enumIdentifierUnknown(enumType.identifier, enumIdentifier), "error", constantNode.range);
                    errors = true;
                    continue;
                }
                this.registerUsagePosition(enumConstant, enumIdentifierRange);
                constant = term(enumConstant.enumOrdinal + "", this.intType, enumIdentifierRange, enumConstant.enumOrdinal);
            } else {
                constant = this.compileTerm(constantNode);
            }

            if (constant) {
                if (!(isConstant(constant) || constant.isFinalField)) {
                    this.pushError(JCM.constantValueExpectedAfterCase(), "error", constantNode.range);
                    errors = true;
                } else if (!constant.type || constant.type.identifier.toLowerCase() != typeId?.toLowerCase()) {
                    this.pushError(JCM.caseValueDoesntFitToSwitchValue(typeId || "---", constant.type?.identifier ?? "---"), "error", constantNode.range);
                    errors = true;
                }
                constants.push(constant);
            } else {
                this.pushError(JCM.valueNotComputable(), "error", constantNode);
                errors = true;
            }
        }

        if (errors || constants.length == 0) return undefined;

        return constants.map(constant => {
            let constantValue = constant.constant;
            if (typeof constantValue == 'undefined') return constant.value;      // final field
            return (typeId == 'String' || typeId == 'string' || typeId == 'char') ? JSON.stringify(constantValue) : "" + constantValue;
        });
    }

    compileCaseStatement(node: ASTCaseNode, label: Label,
        typeId: string | undefined, enumType: JavaEnum | undefined): [Code, Code] | undefined {

        let caseCode: Code = [];

        if (node.isDefaultNode) {
            caseCode.push("default: \n", ...at(node.range));
        } else {
            let constants = this.compileCaseConstants(node.constants, typeId, enumType);
            if (!constants) return undefined;
            for (let constant of constants) caseCode.push(`case ${constant}: \n`, ...at(node.range));
        }

        caseCode.push(jump(label));

        let statementCode = this.compileStatementSequence(node.statements);

        return [caseCode, [label, ...statementCode, STEP]];
    }

    /**
     * switch statement. Classic ones (case ...: with constants, selector of type char, byte, short, int, their wrapper
     * types, String or an enum type) are compiled to a javascript switch statement (compileClassicSwitchStatement),
     * the others (switch rules case ... ->, patterns, case null, other selector types) by compileSwitch.
     */
    compileSwitchCaseStatement(node: ASTSwitchCaseNode): Code | undefined {
        let selector = this.compileTerm(node.term);
        if (!selector?.type) return undefined;

        let isClassic = node.caseNodes.every(caseNode => !caseNode.isArrow && !caseNode.pattern && !caseNode.constants.some(c => this.isNullLiteral(c)))
            && (selector.type instanceof JavaEnum || ["byte", "short", "int", "char", "String", "string", "Byte", "Short", "Integer", "Character"].includes(selector.type.identifier));

        if (isClassic) return this.compileClassicSwitchStatement(node, selector);
        return this.compileSwitch(node, selector, false, undefined)?.code;
    }

    private isNullLiteral(node: ASTTermNode): boolean {
        return node.kind == TokenType.literal && (<ASTLiteralNode>node).constantType == TokenType.keywordNull;
    }

    compileClassicSwitchStatement(node: ASTSwitchCaseNode, term: Expr): Code | undefined {

        let type = term.type!;

        let enumType = type instanceof JavaEnum ? type as JavaEnum : undefined;

        if (enumType) {
            // as in java: NullPointerException if the value is null
            term = frame(term, Helpers.checkNPE("§1", node.term.range) + ".ordinal");
        }

        // switch on wrapper types: unboxing (throws NullPointerException if value is null, like in java)
        if (type.identifier && ["Byte", "Short", "Integer", "Character"].includes(type.identifier)) {
            term = this.unbox(term);
            type = term.type!;
        }

        if (type == this.stringNonPrimitiveType) {
            term = this.unbox(term);
            type = this.stringType;
        }

        if (!type) return undefined;

        this.pushAndGetNewSymbolTable(node.range, false);

        let breakLabel = new Label();
        this.breakStack.push(this.jumpTarget(breakLabel));

        // Statement groups (case ...: statements; default: statements) are compiled and emitted
        // in source code order, because control falls through from each group to the next one.
        // Each of them gets its own label; the javascript switch statement only jumps to these labels.
        let caseLabelSnippets: Code[] = [];
        let statementGroupSnippets: Code[] = [];

        let stateBeforeSwitchBlock = this.flow.snapshot();

        for (let caseNode of node.caseNodes) {
            // a statement group is reached by jumping to its label or by falling through from the previous group
            this.flow.joinWith(stateBeforeSwitchBlock);
            let caseSnippets = this.compileCaseStatement(caseNode, new Label(), enumType ? "int" : type.identifier, enumType);
            if (caseSnippets) {
                caseLabelSnippets.push(caseSnippets[0]);
                statementGroupSnippets.push(caseSnippets[1]);
            }
        }

        // without default label no statement group is executed if no case label matches
        let hasDefaultNode = node.caseNodes.some(caseNode => caseNode.isDefaultNode);
        if (!hasDefaultNode) this.flow.joinWith(stateBeforeSwitchBlock);
        this.flow.joinJumpsTo(breakLabel);

        this.breakStack.pop();
        this.popSymbolTable();

        return [
            ...statement(term, value => `switch(${value}){\n`),
            ...caseLabelSnippets.flat(),
            "\n }\n", jump(breakLabel), STEP,
            ...statementGroupSnippets.flat(),
            breakLabel
        ];
    }

    compileSwitchExpression(node: ASTSwitchCaseNode, context?: { targetType?: JavaType }): Expr | undefined {
        let selector = this.compileTerm(node.term);
        if (!selector?.type) return undefined;

        let targetType = context?.targetType;
        if (targetType == this.voidType || targetType == this.nullType) targetType = undefined;

        let compiled = this.compileSwitch(node, selector, true, targetType);
        if (!compiled) return undefined;

        return { pre: compiled.code, value: compiled.resultSlot, type: compiled.type, range: node.range };
    }

    /**
     * Switch statements with switch rules (case ... ->), patterns or case null and switch expressions
     * (JLS 14.11, 15.28; "enhanced" switch statements have patterns, case null or a selector type which a classic
     * switch doesn't allow).
     *
     * The selector is stored in a hidden local variable. If it is null, the code jumps to the case null label (or
     * throws a NullPointerException), then the labels are tested: without patterns by a javascript switch statement
     * over the dispatch value (ordinal, primitive value), otherwise one after the other in source code order (guards
     * may contain method calls). The default label is taken if no other label fits. The bodies follow in source code
     * order, so statement groups (case ...:) fall through into the next one.
     *
     * Switch expressions store the value of each yield (case ... -> value; is a yield) in a second hidden local
     * variable, which is the value of the expression. With a target type (int x = switch...) each value is converted
     * to it at once; otherwise the type of the expression depends on the types of all values (JLS 15.28.1), so each
     * value is converted by lateCode after the whole switch has been compiled.
     */
    private compileSwitch(node: ASTSwitchCaseNode, selector: Expr, isExpression: boolean, targetType: JavaType | undefined):
        { code: Code, type: JavaType | undefined, resultSlot: string } | undefined {

        if (selector.type == this.stringType) selector = this.box(selector);
        let selectorType = selector.type!;
        let enumType = selectorType instanceof JavaEnum ? selectorType : undefined;

        // type of the constants after case and the javascript value they are compared with
        let constantTypeId: string | undefined;
        let dispatchValue: (sel: string) => string = sel => sel;
        let wrapperToPrimitive: Record<string, string> = { Byte: "byte", Short: "short", Integer: "int", Character: "char" };

        if (enumType) {
            constantTypeId = "int";
            dispatchValue = sel => `${sel}.ordinal`;
        } else if (selectorType.isPrimitive) {
            if (!["byte", "short", "int", "char"].includes(selectorType.identifier)) {
                this.pushError(JCM.switchOnlyFeasibleForTypes(), "error", node.term.range);
                return undefined;
            }
            constantTypeId = selectorType.identifier;
        } else if (selectorType instanceof NonPrimitiveType && selectorType.isPrimitiveTypeWrapper && wrapperToPrimitive[selectorType.identifier]) {
            constantTypeId = wrapperToPrimitive[selectorType.identifier];
            dispatchValue = sel => `${sel}.value`;
        } else if (selectorType == this.stringNonPrimitiveType) {
            constantTypeId = "String";
            dispatchValue = sel => `${sel}.value`;
        }
        // selectors of other reference types: only patterns, case null and default

        let switchSymbolTable = this.pushAndGetNewSymbolTable(node.range, false);
        let stackframe = switchSymbolTable.getStackFrame()!;
        let sel = this.hiddenLocalVariable(stackframe);
        let resultSlot = isExpression ? this.hiddenLocalVariable(stackframe) : "";

        let endLabel = new Label();
        let code: Code = [...statement(selector, value => `${sel} = ${value};\n`, node.term.range)];

        let stateBeforeSwitchBlock = this.flow.snapshot();

        let caseNodes = node.caseNodes;
        let bodyLabels = caseNodes.map(() => new Label());
        let hasPatterns = caseNodes.some(caseNode => caseNode.pattern);
        let defaultIndex = caseNodes.findIndex(caseNode => caseNode.isDefaultNode);
        let noMatchLabel = defaultIndex >= 0 ? bodyLabels[defaultIndex] : endLabel;

        // case null
        let nullCaseIndex = caseNodes.findIndex(caseNode => caseNode.constants.some(c => this.isNullLiteral(c)));
        if (nullCaseIndex >= 0) {
            if (selectorType.isPrimitive) {
                let nullNode = caseNodes[nullCaseIndex].constants.find(c => this.isNullLiteral(c))!;
                this.pushError(JCM.caseValueDoesntFitToSwitchValue(selectorType.identifier, "null"), "error", nullNode.range);
            }
            code.push(`if(${sel} === null){\n`, jump(bodyLabels[nullCaseIndex]), "}\n");
        } else if (!selectorType.isPrimitive) {
            // as in java: NullPointerException if the value is null and there's no case null
            code.push(`${Helpers.checkNPE(sel, node.term.range)};\n`);
        }

        /*
         * the case labels
         */
        let exhaustivenessLabels: PatternSummary[] = [];
        // earlier unguarded patterns (see dominates)
        let dominatingPatterns: { summary: PatternSummary, line: number }[] = [];
        let isSubtype = (a: JavaType, b: JavaType) => this.canCastTo(a, b, "implicit");
        let defaultLine = defaultIndex >= 0 ? caseNodes[defaultIndex].range.startLineNumber : 0;
        let patternVariables: JavaLocalVariable[][] = [];
        let javascriptSwitchCode: Code = [];

        caseNodes.forEach((caseNode, index) => {
            let constantNodes = caseNode.constants.filter(c => !this.isNullLiteral(c));

            if (caseNode.pattern) {
                let pattern = caseNode.pattern;
                let compiled = this.compilePatternTest(pattern, sel, selectorType, true);
                patternVariables.push(compiled?.variables ?? []);
                if (!compiled) return;

                let summary = compiled.summary;
                let dominating = dominatingPatterns.find(p => dominates(p.summary, summary, isSubtype));
                if (dominating) {
                    this.pushError(JCM.caseLabelDominated(dominating.line), "error", caseNode.range);
                } else if (defaultIndex >= 0 && defaultIndex < index) {
                    this.pushError(JCM.caseLabelDominated(defaultLine), "error", caseNode.range);
                }

                // a guard which is the constant true counts as no guard (JLS 14.11.1)
                let guard: Expr | undefined;
                if (caseNode.guard) {
                    let guardSymbolTable = this.pushAndGetNewSymbolTable(caseNode.guard.range, false);
                    compiled.variables.forEach(v => guardSymbolTable.addSymbolWithoutAddingToStackframe(v));
                    guard = this.compileTerm(caseNode.guard);
                    this.popSymbolTable();
                    if (guard) guard = this.convertToBooleanPrimitiveAndPrintErrorIfNotPossible(guard, caseNode.guard);
                }
                let isUnguarded = !caseNode.guard || (guard && this.isConstantWithValue(guard, true));

                if (isUnguarded) {
                    dominatingPatterns.push({ summary: summary, line: caseNode.range.startLineNumber });
                    exhaustivenessLabels.push(summary);
                }

                // test: the pattern (which assigns its variables), then the guard
                let nextTest = new Label();
                javascriptSwitchCode.push(...this.patternTestCode(compiled, nextTest));
                if (guard && caseNode.guard && !isUnguarded) {
                    javascriptSwitchCode.push(...statement(guard, value => `if(!(${value})){\n`, caseNode.guard.range), jump(nextTest), "}\n");
                }

                javascriptSwitchCode.push(jump(bodyLabels[index]), STEP, nextTest);
                return;
            }

            patternVariables.push([]);
            if (constantNodes.length == 0) return;      // default, case null

            if (!constantTypeId) {
                this.pushError(JCM.caseValueDoesntFitToSwitchValue(selectorType.toString(), "---"), "error", constantNodes[0].range);
                return;
            }

            let constants = this.compileCaseConstants(constantNodes, constantTypeId, enumType);
            if (!constants) return;
            if (enumType) constants.forEach(c => exhaustivenessLabels.push({ kind: "enum", enumType: enumType, ordinal: Number(c) }));

            // constants are dominated by earlier patterns which match every value of the selector's type
            let dominating = dominatingPatterns.find(p => p.summary.kind == "any" || p.summary.kind == "type" && this.canCastTo(selectorType, p.summary.type, "implicit"));
            if (dominating) this.pushError(JCM.caseLabelDominated(dominating.line), "error", caseNode.range);

            if (hasPatterns) {
                let condition = constants.map(c => `${dispatchValue(sel)} === ${c}`).join(" || ");
                javascriptSwitchCode.push(`if(${condition}){\n`, jump(bodyLabels[index]), "}\n");
            } else {
                for (let c of constants) javascriptSwitchCode.push(`case ${c}:\n`);
                javascriptSwitchCode.push(jump(bodyLabels[index]));
            }
        });

        let isEnhanced = hasPatterns || nullCaseIndex >= 0 || !constantTypeId;
        let exhaustive = defaultIndex >= 0;
        if (!exhaustive) {
            let exhaustiveness = checkExhaustiveness(exhaustivenessLabels, selectorType);
            exhaustive = exhaustiveness.exhaustive;
            if ((isExpression || isEnhanced) && !exhaustive) {
                let missing = exhaustiveness.missingEnumConstants;
                let error = this.pushError(missing && missing.length > 0 ? JCM.switchNotExhaustiveMissing(isExpression, missing)
                    : JCM.switchNotExhaustive(isExpression), "error", node.range);
                let isArrow = caseNodes.length == 0 || caseNodes[0].isArrow;
                if (missing && missing.length > 0) {
                    this.module.quickfixes.push(new SwitchLabelsQuickfix(node.range, missing.map(c => "case " + c), isArrow, isExpression, JCM.missingCasesQuickfix(), error));
                }
                this.module.quickfixes.push(new SwitchLabelsQuickfix(node.range, ["default"], isArrow, isExpression, JCM.addDefaultQuickfix(), error));
            }
        }

        // An exhaustive switch without default label throws a MatchException if no label matches (JLS 14.11.3,
        // 15.28.2), e.g. case Line(Point(var x1, var y1), var b) for new Line(null, p).
        let noMatchCode: Code = defaultIndex < 0 && exhaustive && (isExpression || isEnhanced)
            ? [`${Helpers.throwMatchException}(${Helpers.rangeArgs(node.range)});\n`, jump(endLabel)]
            : [jump(noMatchLabel)];

        if (hasPatterns) {
            code.push(...javascriptSwitchCode, ...noMatchCode, STEP);
        } else {
            code.push(`switch(${dispatchValue(sel)}){\n`, ...javascriptSwitchCode, "}\n", ...noMatchCode, STEP);
        }

        /*
         * the bodies
         */
        let expressionContext: SwitchExpressionContext | undefined;
        if (isExpression) {
            expressionContext = {
                endLabel: endLabel, enclosingBlockCount: this.enclosingBlocks.length,
                breakStackLength: this.breakStack.length, continueStackLength: this.continueStack.length,
                resultSlot: resultSlot, targetType: targetType, values: []
            };
            this.switchExpressionStack.push(expressionContext);
        } else {
            this.breakStack.push(this.jumpTarget(endLabel));
        }

        // a body is reached by jumping to its label or (statement groups) by falling through from the previous one
        this.flow.restore(stateBeforeSwitchBlock);
        this.flow.markDead();

        caseNodes.forEach((caseNode, index) => {
            if (caseNode.isArrow) this.flow.markDead();
            if (caseNode.pattern && !caseNode.isArrow && this.flow.state.alive) {
                this.pushError(JCM.fallThroughIntoPattern(), "error", caseNode.range);
            }
            this.flow.joinWith(stateBeforeSwitchBlock);

            // the pattern variables' scope is the body; other declarations in statement groups are visible in the
            // following groups, too
            let variablesOfPattern = patternVariables[index] ?? [];
            let hasPatternScope = !!caseNode.pattern;
            if (hasPatternScope) {
                let bodySymbolTable = this.pushAndGetNewSymbolTable(caseNode.range, false);
                variablesOfPattern.forEach(v => bodySymbolTable.addSymbolWithoutAddingToStackframe(v));
            }

            code.push(bodyLabels[index], STEP);

            if (caseNode.arrowExpression) {
                if (expressionContext) {
                    code.push(...this.compileYieldValue(expressionContext, caseNode.arrowExpression, caseNode.arrowExpression.range));
                } else {
                    // compileStatementOrTerm: println(...) is a print statement, no term
                    code.push(...this.compileStatementOrTerm(caseNode.arrowExpression) ?? []);
                    code.push(...this.jumpTo({ label: endLabel, enclosingBlockCount: this.enclosingBlocks.length }, caseNode.range));
                }
            } else {
                code.push(...this.compileStatementSequence(caseNode.statements));
                if (this.flow.state.alive) {
                    if (caseNode.isArrow) {
                        if (isExpression) {
                            this.pushError(JCM.switchExpressionBranchWithoutValue(), "error", caseNode.range);
                            this.flow.markDead();
                        } else {
                            code.push(...this.jumpTo({ label: endLabel, enclosingBlockCount: this.enclosingBlocks.length }, caseNode.range));
                        }
                    } else if (isExpression && index == caseNodes.length - 1) {
                        this.pushError(JCM.switchExpressionBranchWithoutValue(), "error", caseNode.range);
                        this.flow.markDead();
                    }
                }
            }

            code.push(STEP);
            if (hasPatternScope) this.popSymbolTable();
        });

        // no label fits: on to the end, unless the switch is exhaustive
        if (defaultIndex < 0 && !(exhaustive && (isExpression || isEnhanced))) this.flow.joinWith(stateBeforeSwitchBlock);
        if (isExpression && this.flow.state.alive) this.flow.markDead();
        this.flow.joinJumpsTo(endLabel);

        if (isExpression) {
            this.switchExpressionStack.pop();
        } else {
            this.breakStack.pop();
        }
        this.popSymbolTable();

        code.push(endLabel);

        let type: JavaType | undefined = undefined;
        if (expressionContext) {
            type = targetType ?? this.convertSwitchExpressionValues(expressionContext);
        }

        return { code, type, resultSlot };
    }

    /**
     * yield value (or case ... -> value) in a switch expression: stores the value in the expression's hidden local
     * variable and jumps to the end of the switch expression
     */
    private compileYieldValue(context: SwitchExpressionContext, valueNode: ASTTermNode, range: IRange): Code {
        let code: Code = [];
        let value: Expr | undefined;
        if (valueNode.kind == TokenType.print) {
            // println(...) has no value
            this.compileStatementOrTerm(valueNode);
            this.pushError(JCM.switchExpressionValueExpected(), "error", valueNode.range);
        } else {
            value = context.targetType ? this.compileTermWithTargetType(valueNode, context.targetType) : this.compileTerm(valueNode);
        }

        if (value?.type) {
            if (value.type == this.voidType) {
                this.pushError(JCM.switchExpressionValueExpected(), "error", valueNode.range);
            } else if (context.targetType) {
                let lenient = this.isLenientConstantConversionPossible(value, context.targetType);
                if (!lenient && !this.canCastTo(value.type, context.targetType, "implicit")) {
                    this.pushError(JCM.localVariableDeclarationWrongInitializerType(value.type.toString(), context.targetType.toString()), "error", valueNode.range);
                } else {
                    value = this.compileCast(value, context.targetType, lenient ? "explicit" : "implicit");
                    code.push(...statement(value, v => `${context.resultSlot} = ${v};\n`, range));
                }
            } else {
                // converted to the type of the switch expression after all values are known (convertSwitchExpressionValues)
                let conversion = { code: "" };
                context.values.push({ expression: value, conversion: conversion });
                code.push(...statement(value, v => `${context.resultSlot} = ${v};\n`, range), lateCode(() => conversion.code));
            }
        }

        code.push(...this.jumpTo({ label: context.endLabel, enclosingBlockCount: context.enclosingBlockCount }, range));
        return code;
    }

    /**
     * Type of a standalone switch expression (JLS 15.28.1): the type of its values if they all have the same type,
     * boolean, the promoted numeric type or the least upper bound of the boxed types. Sets the code which converts
     * each value to it.
     */
    private convertSwitchExpressionValues(context: SwitchExpressionContext): JavaType {
        let values = context.values.filter(v => v.expression.type);
        let types = values.map(v => v.expression.type!);
        if (types.length == 0) return this.objectType;

        let destType: JavaType | undefined;
        let unboxedTypes = types.map(t => this.getUnboxedType(t) ?? t);

        if (types.every(t => t == types[0])) {
            destType = types[0];
        } else if (types.every(t => t == this.stringType || t == this.stringNonPrimitiveType)) {
            destType = this.stringNonPrimitiveType;
        } else if (unboxedTypes.every(t => t == this.booleanType)) {
            destType = this.booleanType;
        } else if (unboxedTypes.every(t => t.isPrimitive && t != this.booleanType && t != this.stringType)) {
            destType = unboxedTypes.every(t => t == unboxedTypes[0]) ? unboxedTypes[0] :
                [this.doubleType, this.floatType, this.longType].find(t => unboxedTypes.includes(t)) ?? this.intType;
        } else {
            let referenceTypes = types.filter(t => t != this.nullType)
                .map(t => t == this.stringType ? this.stringNonPrimitiveType : (this.getBoxedType(t) ?? t));
            if (referenceTypes.length > 0 && referenceTypes.every(t => t instanceof NonPrimitiveType)) {
                destType = TypeRelations.lub(<NonPrimitiveType[]>referenceTypes, this.objectType);
            } else {
                destType = referenceTypes.length == 0 ? this.objectType : undefined;
            }
        }

        if (!destType) {
            this.pushError(JCM.ternaryOperatorTypesNotCompatible(), "error", values[0].expression.range);
            return this.objectType;
        }

        for (let value of values) {
            let type = value.expression.type!;
            if (type == destType) continue;
            let converted = term(context.resultSlot, type, value.expression.range);
            if (type == this.stringType && !destType.isPrimitive) converted = this.box(converted);
            if (!this.canCastTo(converted.type, destType, "implicit")) {
                this.pushError(JCM.ternaryOperatorTypesNotCompatible(), "error", value.expression.range);
                continue;
            }
            converted = this.compileCast(converted, destType, "implicit");
            if (converted.pre.length == 0 && converted.value != context.resultSlot) {
                value.conversion.code = `${context.resultSlot} = ${converted.value};\n`;
            }
        }

        return destType;
    }

    compileYieldStatement(node: ASTYieldNode): Code | undefined {
        let context = this.switchExpressionStack[this.switchExpressionStack.length - 1];
        if (!context) {
            this.pushError(JCM.yieldOutsideOfSwitchExpression(), "error", node.range);
            this.compileTerm(node.term);
            return undefined;
        }
        if (!node.term) return undefined;
        return this.compileYieldValue(context, node.term, node.range);
    }

    /**
     * break, continue and return must not leave a switch expression (JLS 15.28.1)
     * @param jumpStack the statement's jump targets, undefined for return
     */
    private isJumpOutOfSwitchExpression(keyword: string, range: IRange, jumpStack?: "break" | "continue"): boolean {
        let context = this.switchExpressionStack[this.switchExpressionStack.length - 1];
        if (!context) return false;
        if (jumpStack == "break" && this.breakStack.length > context.breakStackLength) return false;
        if (jumpStack == "continue" && this.continueStack.length > context.continueStackLength) return false;
        this.pushError(JCM.jumpOutOfSwitchExpression(keyword), "error", range);
        this.flow.markDead();
        return true;
    }


    compileIfStatement(node: ASTIfNode): Code | undefined {

        let conditionNode = node.condition;
        if (!conditionNode) return undefined;


        let negationResult = this.negateConditionIfPossible(conditionNode);

        conditionNode = negationResult.newNode;

        let condition = this.compileTerm(conditionNode);

        condition = this.convertToBooleanPrimitiveAndPrintErrorIfNotPossible(condition, node.condition);

        let instanceOfVariables = negationResult.negationHappened ? conditionNode.negatedInstanceofVariables : conditionNode.instanceofVariables;
        let negatedInstanceofVariables = negationResult.negationHappened ? conditionNode.instanceofVariables : conditionNode.negatedInstanceofVariables;

        let stateAfterCondition = this.flow.snapshot();

        if (instanceOfVariables) {
            let symbolTable = this.pushAndGetNewSymbolTable(conditionNode.range, false);
            instanceOfVariables.forEach(v => symbolTable.addSymbolWithoutAddingToStackframe(v));
        }
        let statementIfTrue = this.compileStatementOrTerm(node.statementIfTrue);

        if (statementIfTrue && isEmptyCode(statementIfTrue)) {
            this.pushError(JCM.emptyStatementAfterIf(), "warning", node.statementIfTrue.range);
        }

        if (instanceOfVariables) {
            this.popSymbolTable();
        }
        // if(!(o instanceof String s)) return; -> s is in scope after the if statement
        if (negatedInstanceofVariables && !this.flow.state.alive) {
            negatedInstanceofVariables.forEach(v => this.currentSymbolTable.addSymbolWithoutAddingToStackframe(v));
        }
        let stateAfterStatementIfTrue = this.flow.snapshot();

        this.flow.restore(stateAfterCondition);
        if (negatedInstanceofVariables) {
            let symbolTable = this.pushAndGetNewSymbolTable(conditionNode.range, false);
            negatedInstanceofVariables.forEach(v => symbolTable.addSymbolWithoutAddingToStackframe(v));
        }
        let statementIfFalse = this.compileStatementOrTerm(node.statementIfFalse);
        if (negatedInstanceofVariables) {
            this.popSymbolTable();
        }
        if (instanceOfVariables && !this.flow.state.alive) {
            instanceOfVariables.forEach(v => this.currentSymbolTable.addSymbolWithoutAddingToStackframe(v));
        }

        this.flow.joinWith(stateAfterStatementIfTrue);

        if (!condition || !statementIfTrue) return undefined;

        let label1 = new Label();
        let code: Code = [
            ...statement(condition, value => negationResult.negationHappened ? `if(${value}){\n` : `if(!(${value})){\n`), jump(label1), "}\n", STEP
        ];

        if (statementIfFalse) {
            let label2 = new Label();
            code.push(...statementIfTrue, jump(label2), STEP,
                label1, ...statementIfFalse, STEP,
                label2);
        } else {
            // without else case:
            code.push(...statementIfTrue, STEP, label1);
        }

        return code;

    }

    compilePrintStatement(node: ASTPrintStatementNode): Code | undefined {
        let firstParameter = this.compileTerm(node.firstParameter);
        let secondParameter = node.secondParameter ? this.compileTerm(node.secondParameter) : undefined;


        let printMethod = node.isPrintln ? Helpers.println : Helpers.print;

        if (firstParameter?.type && firstParameter.type != this.voidType) {

            if (firstParameter.type.isPrimitive) {
                firstParameter = this.compileCast(firstParameter, this.stringType, "implicit", true);
            } else {
                firstParameter = this.wrapWithToStringCall(firstParameter);
            }

            if (secondParameter) {
                let suffix = secondParameter.type == this.stringNonPrimitiveType ? '.value' : '';
                let printCall = combine(this.voidType, node.range, [firstParameter, secondParameter], (first, second) => `${printMethod}(${first}, ${second}${suffix});\n`);
                return statement(printCall, value => value);
            }
            return statement(firstParameter, value => `${printMethod}(${value}, undefined);\n`, node.range);
        }
        return [`${printMethod}(undefined, undefined);\n`, ...at(node.range)];
    }

    compileLocalVariableDeclarations(node: ASTLocalVariableDeclarations): Code | undefined {
        let code: Code = [];

        for (let lvd of node.declarations) {
            code.push(...this.compileLocalVariableDeclaration(lvd) ?? []);
        }

        if (code.length == 0) return undefined;

        return code;

    }

    compileLocalVariableDeclaration(node: ASTLocalVariableDeclaration): Code | undefined {

        if (this.codeGenerationMode == "repl") {
            this.pushError(JCM.noVariableDeclarationWhileProgramIsRunning(), "error", node.range);
        }

        let variable = new JavaLocalVariable(node.identifier, node.identifierRange,
            node.type.resolvedType!, this.currentSymbolTable);
        variable.isFinal = node.isFinal;

        let stringConstant: { value?: number | string | boolean } = {};
        let initValueSnippet: Expr | undefined = this.compileInitialValue(node.initialization, variable.type, stringConstant);

        let shadowedSymbolInformation = this.currentSymbolTable.findSymbol(variable.identifier);
        let shadowedSymbol = shadowedSymbolInformation?.symbol;

        if (shadowedSymbolInformation) {
            let shadowedVariableErrorLevel: ErrorLevel | "ignore" = this.settingStore.getValue("compiler.shadowedSymbolErrorLevel") as ErrorLevel | "ignore";
            if (this.codeGenerationMode == "replStandalone") shadowedVariableErrorLevel = "error";
            if (["normal", "replStandalone"].includes(this.codeGenerationMode)) {
                let shadowedSymbolLine = shadowedSymbol.identifierRange.startLineNumber;
                if (shadowedSymbol instanceof JavaLocalVariable) {
                    if (shadowedSymbolInformation.symbolTable == this.currentSymbolTable && this.codeGenerationMode == "normal") {
                        this.pushError(JCM.cantRedeclareVariableError(variable.identifier), "error", node.range);
                        variable = shadowedSymbol;
                    } else {
                        if (shadowedVariableErrorLevel != "ignore") this.pushError(JCM.shadowedVariableError(variable.identifier, shadowedSymbolLine), shadowedVariableErrorLevel, node.identifierRange);
                    }
                } else if (shadowedSymbol instanceof JavaField && shadowedSymbol.classEnum.isMainClass) {
                    if (shadowedVariableErrorLevel != "ignore") this.pushError(JCM.shadowedVariableError(variable.identifier, shadowedSymbolLine), shadowedVariableErrorLevel, node.identifierRange);
                }
            }
        }

        if (variable != shadowedSymbolInformation?.symbol) {
            if (shadowedSymbolInformation == null || this.codeGenerationMode != "replStandalone") {
                this.currentSymbolTable.addSymbol(variable);
            }
        }

        this.module.compiledSymbolsUsageTracker.registerUsagePosition(variable, this.module.file, node.identifierRange);

        this.flow.declare(variable, node.initialization ? true : false);

        let accesLocalVariableSnippet = this.compileSymbolOnStackframeAccess(variable, node.identifierRange);

        if (initValueSnippet && accesLocalVariableSnippet) {
            if (node.type.kind == TokenType.varType) {
                let valueType = initValueSnippet.type!;
                variable.type = valueType;
                if (valueType == this.floatType && isConstant(initValueSnippet)) {
                    variable.type = this.doubleType;
                }

            }

            // constant variable, e.g. final int K = 3; (JLS 4.12.4)
            // (it has no type if its type is unknown or missing: final x = 3;)
            if (variable.isFinal && variable.type && variable != shadowedSymbol) {
                if (variable.type.isPrimitive && isConstant(initValueSnippet)) {
                    variable.constantValue = <number | string | boolean>initValueSnippet.constant;
                } else if (variable.type == this.stringNonPrimitiveType && stringConstant.value !== undefined) {
                    variable.constantValue = stringConstant.value;
                }
            }

            return toStatement(this.assign(accesLocalVariableSnippet, initValueSnippet, variable.type, node.range, (l, r) => `${l} = ${r}`));
        }

        return undefined;
    }

    /**
     * @param constant gets the value of a String constant initializer for a variable of type String (whose initial
     * value is a String object, which is no constant)
     */
    compileInitialValue(initializationNode: ASTTermNode | undefined, destinationType: JavaType, constant?: { value?: number | string | boolean }): Expr | undefined {

        let initValueSnippet: Expr | undefined;

        if (initializationNode) {

            switch (initializationNode.kind) {
                case TokenType.lambdaOperator:
                case TokenType.methodReference:
                    initValueSnippet = this.compileLambdaFunction(<ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode>initializationNode, destinationType);
                    break;
                case TokenType.arrayLiteral:
                    let type1 = destinationType;
                    if (type1 && type1 instanceof JavaArrayType) {
                        initValueSnippet = this.compileArrayLiteral(type1.getElementType(), <ASTArrayLiteralNode>initializationNode);
                    } else {
                        this.pushError(JCM.cantAssignArrayLiteralToNonArrayVariable(), "error", initializationNode);
                    }
                    break;
                default:
                    initValueSnippet = this.compileTermWithTargetType(initializationNode, destinationType);
            }



            if (!initValueSnippet?.type) return undefined;


            if (destinationType) {

                // (new ArrayList() without type arguments and diamonds which couldn't be inferred are raw types, which
                // fit to every parameterization, see TypeRelations.isSubtype)
                if (!this.canCastTo(initValueSnippet.type, destinationType, "implicit")) {
                    // byte b = 10; short s = 300; char c = 65;
                    if (this.isImplicitConstantNarrowingPossible(initValueSnippet, destinationType)) {
                        return this.compileCast(initValueSnippet, destinationType, "explicit");
                    }
                    this.pushError(JCM.localVariableDeclarationWrongInitializerType(initValueSnippet.type.toString(), destinationType.toString()), "error", initializationNode);
                    return undefined;
                }

                // String s = "a": the boxed value is no constant any more, but "a" is the value of the constant variable s
                if (constant && destinationType == this.stringNonPrimitiveType && typeof initValueSnippet.constant == "string") {
                    constant.value = initValueSnippet.constant;
                }
                initValueSnippet = this.compileCast(initValueSnippet, destinationType, "implicit");
            }


        } else {
            if (!destinationType) return undefined;

            let defaultValueAsString: string = destinationType.isPrimitive ? (<PrimitiveType>destinationType).defaultValueAsString : "null";
            let defaultValue = destinationType.isPrimitive ? (<PrimitiveType>destinationType).defaultValue : null;
            initValueSnippet = term(defaultValueAsString, destinationType, EmptyRange.instance, defaultValue);

        }

        return initValueSnippet;
    }

    compileThrowStatement(node: ASTThrowNode): Code | undefined {
        let exceptionSnippet = this.compileTerm(node.exception);
        if (!exceptionSnippet) return undefined;

        if(exceptionSnippet.type){
            if (!this.canCastTo(exceptionSnippet.type, this.throwableType, "implicit")) {
                this.pushError(JCM.throwExpressionTypeMustBeThrowable(exceptionSnippet.type.toString()), "error", node.exception.range);
                return undefined;
            }
        }

        // as in java, throw null throws a NullPointerException
        let range = node.exception.range;
        return statement(exceptionSnippet, value => throwOp(Helpers.checkNPE(value, range)), node.range);
    }

    /**
     * A finally block is compiled only once, so control gets there in several ways: from the end of the try block and the
     * catch blocks, by exceptions and by return, break and continue statements. Thread.endFinally at its end knows what
     * happens next.
     */
    compileTryCatchStatement(node: ASTTryCatchNode): Code {
        const catchLabels = node.catchCases.map(() => new Label());
        const finallyLabel = node.finallyStatement ? new Label() : undefined;
        const labelAfterTryStatement = new Label();

        const enterTry = lateCode(program => {
            const tryInfoIndex = program.tryInfos.push({
                catches: node.catchCases.map((catchCase, i) => ({
                    exceptionTypes: catchCase.exceptionTypes.map(type => type.resolvedType).filter(type => type instanceof NonPrimitiveType)
                        .map(type => type.pathAndIdentifierAsDotSeparatedString),
                    stepIndex: catchLabels[i].stepIndex
                })),
                finallyStepIndex: finallyLabel?.stepIndex
            }) - 1;
            return `${Helpers.enterTry}(${tryInfoIndex});\n`;
        });

        // These steps have no position in the source code, so they aren't shown when the user steps through the program.
        const exitTry: Code = [`${Helpers.exitTry}();\n`, jump(finallyLabel ?? labelAfterTryStatement)];

        /** @param end code at the end of the block */
        const compileBlock = (block: ASTStatementNode, end: Code): Code => {
            const enter = this.enterBlock();
            const code = this.compileStatementOrTerm(block) ?? [];
            return [enter, ...code, ...end, this.leaveBlock()];
        }

        // catch blocks and finally block may be entered after an exception anywhere in the try block,
        // so they start with the state before the try statement
        const stateBeforeTryStatement = this.flow.snapshot();
        const tryBlock = compileBlock(node.tryStatement, exitTry);
        let stateAfterTryAndCatchBlocks = this.flow.snapshot();

        // (The first statement of the try block has a step of its own: exceptions are reported with the position of the step.)
        const code: Code = [enterTry, ...at(node.range), STEP, ...tryBlock];

        node.catchCases.forEach((catchCase, i) => {
            const exceptionType = catchCase.exceptionTypes.length == 1 ? catchCase.exceptionTypes[0].resolvedType! : this.throwableType;
            // the catch parameter's scope is the catch clause only
            this.pushAndGetNewSymbolTable(catchCase.range, false);
            const exceptionVariable = new JavaLocalVariable(catchCase.exceptionIdentifier, catchCase.exceptionIdentifierPosition, exceptionType, this.currentSymbolTable);
            exceptionVariable.isFinal = true;
            this.currentSymbolTable.addSymbol(exceptionVariable);

            this.flow.restore(stateBeforeTryStatement);
            const catchBlock = compileBlock(catchCase.statement, exitTry);
            this.popSymbolTable();
            stateAfterTryAndCatchBlocks = stateAfterTryAndCatchBlocks.join(this.flow.state);

            code.push(STEP, catchLabels[i],
                `${Helpers.elementRelativeToStackbase(exceptionVariable.stackframePosition!)} = ${Helpers.caughtException}();\n`,
                ...this.withoutLeadingSteps(catchBlock));
        });

        if (node.finallyStatement) {
            this.flow.restore(stateBeforeTryStatement);
            const finallyBlock = compileBlock(node.finallyStatement,
                [jump(labelAfterTryStatement, undefined, stepIndex => `${Helpers.endFinally}(${stepIndex})`)]);
            this.flow.afterFinallyBlock(stateAfterTryAndCatchBlocks);

            code.push(STEP, finallyLabel!, ...finallyBlock);
        } else {
            this.flow.restore(stateAfterTryAndCatchBlocks);
        }

        code.push(STEP, labelAfterTryStatement);
        return code;
    }

    /**
     * The beginning of code becomes part of the step before it.
     */
    withoutLeadingSteps(code: Code): Code {
        let i = 0;
        while (i < code.length && (code[i] === STEP || (<{ k?: string }>code[i]).k == "block")) i++;
        return [...code.slice(0, i).filter(op => op !== STEP), ...code.slice(i)];
    }



}