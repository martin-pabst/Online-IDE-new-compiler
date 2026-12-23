import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { Helpers } from "./Helpers.ts";
import { IRange } from "../../common/range/Range.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ASTAnonymousClassNode, ASTLambdaFunctionDeclarationNode, ASTMethodReferenceNode, ASTNewObjectNode, ASTParameterNode, ASTReturnNode, ASTStatementNode, ASTTermNode, ASTTypeNode } from "../parser/AST";
import { TermParser } from "../parser/TermParser.ts";
import { InheritanceChecker } from "../TypeResolver/InheritanceChecker.ts";
import type { InferenceContext } from "../types/generics/InferenceContext.ts";
import { MemberTypes } from "../types/generics/MemberTypes.ts";
import { TypeFactory } from "../types/generics/TypeFactory.ts";
import { JavaArrayType } from "../types/JavaArrayType.ts";
import { JavaClass } from "../types/JavaClass.ts";
import { JavaType } from "../types/JavaType.ts";
import { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { StaticNonPrimitiveType } from "../types/StaticNonPrimitiveType.ts";
import { Code } from "./Code";
import { Expr, statement, toStatement } from "./Expr";
import { THIS } from "./GeneratedCode.ts";
import { JavaLocalVariable } from "./JavaLocalVariable";
import { buildCapturingRuntimeClass, installJavaStubs } from "./RuntimeClasses.ts";
import { SyntheticNodes } from "./SyntheticNodes.ts";
import { MemberCodeGenerator } from "./MemberCodeGenerator.ts";

/**
 * Compiles what is compiled to inner classes in the middle of a method: anonymous classes, lambda functions and method
 * references (which are compiled like lambda functions).
 */
export class InnerClassCodeGenerator extends MemberCodeGenerator {

    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        settingsStore: SettingsStore | undefined) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);
    }

    /**
     * Compiles expressions like new MyAbstractClass(p1, p2){ attributeDeclarations, instanceInitializers, methodDeclarations }.
     * The anonymous class is compiled here, in the middle of the enclosing method, because its methods may read local
     * variables of the enclosing method (see capturedVariables).
     */
    compileAnonymousInnerClass(node: ASTAnonymousClassNode): Expr | undefined {

        let klass = node.klass.resolvedType;
        if (!klass) return undefined;

        // the outer object is a parameter of the java constructor, see constructorPrologue
        let capturedFields = buildCapturingRuntimeClass(klass, false);

        node.newObjectNode.type.resolvedType = klass;

        // Field initializers are compiled in the context of the anonymous class, not of the enclosing method:
        // they access local variables of the enclosing method via the object's copies of them (as methods do).
        this.pushAndGetNewSymbolTable(node.klass.range, false, klass);
        this.compileInstanceInitializer(node.klass, klass);
        this.popSymbolTable();
        this.compileStandardConstructors(klass);
        this.compileMethods(node.klass, klass);

        let captured = this.capturedVariables(klass, node.range);
        capturedFields.push(...captured.fieldNames);

        // creates the javascript object, compileNewObjectNode adds the call of the java constructor
        let runtimeClass = this.stepConstant("innerClass", step => step.innerClass = klass.runtimeClass);
        let newObject: Expr = {
            pre: [runtimeClass.hook],
            value: `new ${runtimeClass.value}(${captured.values.join(", ")})`,
            type: klass,
            range: node.range
        };

        return this.compileNewObjectNode(node.newObjectNode, undefined, newObject);
    }

    /**
     * Local variables of the enclosing method which the methods of klass (lambda function or anonymous class) read
     * (see TermCodeGenerator.compileOuterClassLocalVariableAccess). As in java, the object gets their values when it
     * is created.
     * @returns the javascript expressions of their values and the names of the object's fields for them
     */
    private capturedVariables(klass: JavaClass, range: IRange): { values: string[], fieldNames: string[] } {
        let fields = klass.fields.filter(f => f.innerClassCopyOfOuterClassLocalVariable);

        return {
            values: fields.map(f => this.capturedValue(f.innerClassCopyOfOuterClassLocalVariable!, range)),
            fieldNames: fields.map(f => f.getInternalName())
        };
    }

    /**
     * Value of a captured variable where the object which captures it is created: a local variable of the method being
     * compiled, or, if it belongs to a method further out (e.g. lambda function inside a lambda function), the copy which
     * the enclosing lambda function or anonymous class captures in turn.
     */
    private capturedValue(variable: JavaLocalVariable, range: IRange): string {
        let symbolInformation = this.currentSymbolTable.findSymbol(variable.identifier);
        if (symbolInformation?.symbol === variable && symbolInformation.outerClassLevel > 0) {
            return this.compileOuterClassLocalVariableAccess(variable, range).value;
        }

        this.flow.onRead(variable, range, this.module.errors);
        return Helpers.elementRelativeToStackbase(variable.stackframePosition!);
    }

    private methodReferenceCounter: number = 0;

    /**
     * A method reference is compiled like a lambda function with the parameters p0, p1, ... of the functional
     * interface's method (JLS §15.13):
     *   Math::max           =>  (p0, p1) -> Math.max(p0, p1)     static method
     *   String::length      =>  (p0) -> p0.length()              instance method of the first parameter
     *   ArrayList::new      =>  () -> new ArrayList<>()          constructor
     *   list::add, this::m  =>  (p0) -> list.add(p0)             instance method of the given object
     *   int[]::new          =>  (p0) -> new int[p0]              array constructor
     * As in Java, the object in front of :: is evaluated only once, when the method reference is evaluated:
     * it is stored in an invisible local variable which the lambda function captures.
     */
    private compileMethodReference(node: ASTMethodReferenceNode, expectedType: JavaType | undefined, inference?: InferenceContext): Expr | undefined {
        let functionType = MemberTypes.functionType(expectedType);
        if (!functionType) {
            this.pushError(JCM.methodReferenceHereNotPossible(), "error", node.range);
            return undefined;
        }

        let parameterTypes = functionType.method.parameters.map(p => p.type);
        // errors inside the lambda function are reported at the method identifier
        let range = node.identifierRange;
        let methodCall = (object: ASTTermNode, parameterValues: ASTTermNode[]) => SyntheticNodes.methodCall(node.identifier, object, parameterValues, range);

        let parameters: ASTParameterNode[] = [];
        let parameterValues: ASTTermNode[] = [];
        for (let i = 0; i < parameterTypes.length; i++) {
            let identifier = "$methodReferenceParameter" + i;
            parameters.push(SyntheticNodes.parameter(identifier, range));
            parameterValues.push(SyntheticNodes.symbol(identifier, range));
        }

        if (node.arrayType) {
            let arrayType = node.arrayType.resolvedType;
            if (!(arrayType instanceof JavaArrayType)) return undefined;    // the error has been reported
            if (parameterTypes.length != 1) {
                this.pushError(JCM.arrayConstructorReferenceNeedsOneParameter(functionType.method.identifier, parameterTypes.length), "error", node.range);
                return undefined;
            }
            let newArray = SyntheticNodes.newArray(arrayType.getElementType(), parameterValues[0], range);
            let lambdaNode = SyntheticNodes.lambdaFromMethodReference(parameters, SyntheticNodes.returnStatement(newArray, range), node.range);
            return this.compileLambdaFunction(lambdaNode, expectedType, inference);
        }

        let objectOrType = node.objectOrType!;
        let body: ASTTermNode;
        let storeObjectCode: Code = [];

        // this and super inside lambda functions denote the enclosing object
        let isThisOrSuper = objectOrType.kind == TokenType.keywordThis || objectOrType.kind == TokenType.keywordSuper;
        let objectOrTypeSnippet = isThisOrSuper ? undefined : this.compileTerm(objectOrType);
        if (!isThisOrSuper && !objectOrTypeSnippet?.type) return undefined;

        if (objectOrTypeSnippet?.type instanceof StaticNonPrimitiveType) {
            let klass = objectOrTypeSnippet.type.nonPrimitiveType;
            if (node.identifier == "new") {
                body = this.buildNewObjectNodeForConstructorReference(klass, parameterValues, range);
            } else if (parameterTypes.length == 0 || klass.getPossibleMethods(node.identifier, false, true)
                .some(m => m.isStatic && m.canTakeNumberOfParameters(parameterTypes.length))) {
                body = methodCall(objectOrType, parameterValues);
            } else {
                // instance method of the first parameter. If its type is e.g. a generic type parameter, cast it.
                let object: ASTTermNode = parameterValues[0];
                if (!this.canCastTo(parameterTypes[0], klass, "implicit")) {
                    // e.g. String::length for a ToIntFunction<Integer>
                    if (!this.canCastTo(parameterTypes[0], klass, "explicit")) {
                        this.pushError(JCM.methodReferenceReceiverDoesNotFit(klass.identifier + "::" + node.identifier,
                            parameterTypes[0].toString(), klass.identifier), "error", node.range);
                        return undefined;
                    }
                    object = SyntheticNodes.cast(klass, object, range);
                }
                body = methodCall(object, parameterValues.slice(1));
            }
        } else {
            if (node.identifier == "new") {
                this.pushError(JCM.constructorReferenceNeedsClass(), "error", objectOrType.range);
                return undefined;
            }

            // The console's statements in a paused program can't declare variables: the frame is the paused method's.
            let stackframe = this.codeGenerationMode == "repl" ? undefined : this.currentSymbolTable.getStackFrame();
            if (objectOrTypeSnippet && stackframe) {
                let variable = new JavaLocalVariable("$methodReferenceObject" + this.methodReferenceCounter++, range,
                    objectOrTypeSnippet.type!, this.currentSymbolTable);
                variable.isFinal = true;
                this.currentSymbolTable.addSymbol(variable);
                this.flow.declare(variable, true);
                let variableSnippet = this.compileSymbolOnStackframeAccess(variable, range)!;
                storeObjectCode = toStatement(this.assign(variableSnippet, objectOrTypeSnippet, variable.type, node.range,
                    (location, value) => `${location} = ${Helpers.checkNPE(value, objectOrType.range)}`));
                body = methodCall(SyntheticNodes.symbol(variable.identifier, range), parameterValues);
            } else {
                // this::m and super::m (the object is this, which doesn't change), console in paused program
                body = methodCall(objectOrType, parameterValues);
            }
        }

        let lambdaNode = SyntheticNodes.lambdaFromMethodReference(parameters, SyntheticNodes.returnStatement(body, range), node.range);

        let lambdaSnippet = this.compileLambdaFunction(lambdaNode, expectedType, inference);
        if (!lambdaSnippet || storeObjectCode.length == 0) return lambdaSnippet;

        return { ...lambdaSnippet, pre: [...storeObjectCode, ...lambdaSnippet.pre] };
    }

    /**
     * ArrayList::new => new ArrayList<>(p0, ...): like for the diamond operator, type arguments are inferred from
     * the return type of the functional interface's method.
     */
    private buildNewObjectNodeForConstructorReference(klass: NonPrimitiveType, parameterValues: ASTTermNode[], range: IRange): ASTNewObjectNode {
        let typeNode: ASTTypeNode = SyntheticNodes.type(klass, range);
        if (klass instanceof JavaClass && klass.genericTypeParameters?.length > 0) {
            typeNode = SyntheticNodes.diamond(typeNode, TypeFactory.raw(klass, this.objectType), range);
        }

        return SyntheticNodes.newObject(typeNode, parameterValues, range);
    }

    /**
     * A lambda function is compiled to an object of a class of its own which implements the functional interface. Its
     * method is the lambda function, compiled in the middle of the enclosing method: it may read the enclosing method's
     * local variables (see capturedVariables) and the fields and methods of the enclosing object (this inside the lambda function).
     * @param inference if the lambda function is the argument of a call of a generic method whose type arguments are
     *        being inferred: the types of the values returned by the lambda function give bounds for them
     */
    compileLambdaFunction(node: ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode, expectedType: JavaType | undefined,
        inference?: InferenceContext): Expr | undefined {
        if (node?.kind == TokenType.methodReference) return this.compileMethodReference(node, expectedType, inference);

        if (!node || !expectedType) return undefined;

        // JLS §9.9: the function type of e.g. Function<? super T, ? extends R> is the one of Function<T, R>, so
        // x -> x * 2 for a parameter of this type in <R> Stream<R> map(...) returns an Integer and R is inferred as Integer.
        let functionType = MemberTypes.functionType(expectedType);
        if (!functionType) {
            this.pushError(JCM.lambdaFunctionHereNotPossible(), "error", node.range);
            return undefined;
        }

        if (!node.statement) return undefined;

        let functionalInterface = functionType.interfaceType;
        let methodToImplement = functionType.method;

        if (node.parameters.length != methodToImplement.parameters.length) {
            this.pushError(JCM.lambdaFunctionWrongParameterCount(node.parameters.length, methodToImplement.parameters.length, functionalInterface.identifier), "error", node.range);
            return;
        }

        let methodToImplementParameterTypes: JavaType[] = methodToImplement.parameters.map(p => p.type);

        for (let i = 0; i < node.parameters.length; i++) {
            let lambdaParameter = node.parameters[i];
            let fiParameterType = methodToImplementParameterTypes[i];
            if (lambdaParameter.type && lambdaParameter.type.resolvedType) {
                if (!this.canCastTo(fiParameterType, lambdaParameter.type.resolvedType, "implicit")) {
                    this.pushError(JCM.lambdaFunctionWrongParameterType(lambdaParameter.identifier, fiParameterType.toString()), "error", lambdaParameter.range);
                }
            }
            if (!lambdaParameter.type && !node.builtFromMethodReference) {
                this.module.addInlayHint(1, lambdaParameter.range, fiParameterType.toString(),
                    false, true, fiParameterType.toString() + " " + methodToImplement.parameters[i].identifier);
            }
        }

        let method = methodToImplement.getCopy();
        for (let i = 0; i < method.parameters.length; i++) {
            method.parameters[i].identifier = node.parameters[i].identifier;
            method.parameters[i].type = methodToImplementParameterTypes[i];
            method.parameters[i].identifierRange = node.parameters[i].identifierRange;
            if (!node.builtFromMethodReference) this.registerUsagePosition(method.parameters[i], node.parameters[i].identifierRange);
        }

        method.identifierRange = node.statement?.range || node.range;

        // e.g. R of Function<Integer, R> in a call of <R> Stream<R> map(Function<? super T, ? extends R> mapper):
        // the return statements collect the types of their values instead of casting them to R
        let collectReturnTypes = inference?.mentionsVariables(method.returnParameterType) ?? false;
        if (collectReturnTypes) {
            method.lambdaReturnTypes = [];
            method.lambdaReturnTargetType = inference!.lambdaReturnTargetType(method.returnParameterType);
        }

        // Parser converts lambda functions with expression body (x -> expression) into lambda functions
        // with body { return expression; }. If the functional interface's method has return type void
        // then expression has to be a statement expression (e.g. method call, assignment, ...) which is
        // executed without returning it's value.
        let statement: ASTStatementNode = node.statement;
        if (statement.kind == TokenType.keywordReturn && (<ASTReturnNode>statement).term &&
            (!method.returnParameterType || method.returnParameterType == this.voidType) &&
            TermParser.isStatementExpression((<ASTReturnNode>statement).term!)) {
            statement = (<ASTReturnNode>statement).term!;
        }

        let klass = new JavaClass("", node.range, "", this.module);
        klass.isLambdaClass = true;
        // no enclosing class: statements of the console without running program
        let outerClass = this.currentSymbolTable.classContext;
        if (outerClass) klass.outerType = outerClass;
        klass.setExtends(this.objectType);
        klass.addImplements(functionalInterface);
        klass.registerExtendsImplementsOnAncestors();    // for casts and instanceof at runtime
        klass.methods = [method];

        // the outer object is this inside the lambda function
        let capturedFields = buildCapturingRuntimeClass(klass, true);

        this.outerClassFieldAccessTracker.startTracking();

        method.program = this.compileMethodBody(method, statement, klass, method.identifierRange, method.identifierRange);
        installJavaStubs(klass.runtimeClass!, method, !!statement.isEmpty);

        let outerObjectNeeded = this.outerClassFieldAccessTracker.hasAccessHappened();

        if (collectReturnTypes) inference!.addLambdaReturnTypes(method.lambdaReturnTypes!, method.returnParameterType!);

        new InheritanceChecker().checkIfInterfacesAreImplementedAndSupplementDefaultMethods(klass);

        let captured = this.capturedVariables(klass, node.range);
        capturedFields.push(...captured.fieldNames);

        if (!outerObjectNeeded && captured.values.length == 0) {
            // one object for all evaluations of the lambda function
            let lambdaObject = this.stepConstant("lambdaObject", step => step.lambdaObject = new klass.runtimeClass!(null));
            return { pre: [lambdaObject.hook], value: lambdaObject.value, type: klass, range: node.range };
        }

        let runtimeClass = this.stepConstant("innerClass", step => step.innerClass = klass.runtimeClass);
        return {
            pre: [runtimeClass.hook],
            value: `new ${runtimeClass.value}(${[THIS, ...captured.values].join(", ")})`,
            type: klass,
            range: node.range
        };
    }

}
