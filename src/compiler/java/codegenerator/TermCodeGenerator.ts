import { BaseSymbol, SymbolOnStackframe } from "../../common/BaseSymbolTable";
import { CodeReachedAssertion } from "../../common/interpreter/CodeReachedAssertions.ts";
import { Helpers, StepParams } from "../../common/interpreter/StepFunction";
import { EmptyRange, IRange, Range } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ASTAnonymousClassNode, ASTArrayLiteralNode, ASTAttributeDereferencingNode, ASTBaseTypeNode, ASTBinaryNode, ASTBracketNode, ASTCastNode, ASTEnumValueNode, ASTGenericTypeInstantiationNode, ASTLambdaFunctionDeclarationNode, ASTLiteralNode, ASTMethodCallNode, ASTMethodReferenceNode, ASTNode, ASTNewArrayNode, ASTNewObjectNode, ASTPlusPlusMinusMinusSuffixNode, ASTSelectArrayElementNode, ASTSuperNode, ASTSymbolNode, ASTTermNode, ASTTernaryNode, ASTThisNode, ASTTypeNode, ASTUnaryPrefixNode } from "../parser/AST";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType";
import { JavaArrayType } from "../types/JavaArrayType";
import { ParameterizedClassType, IJavaClass, JavaClass } from "../types/JavaClass.ts";
import { JavaEnum } from "../types/JavaEnum.ts";
import { JavaField } from "../types/JavaField";
import { ParameterizedInterfaceType, IJavaInterface, JavaInterface } from "../types/JavaInterface.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { JavaParameter } from "../types/JavaParameter";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { StaticNonPrimitiveType } from "../types/StaticNonPrimitiveType.ts";
import { Visibility } from "../types/Visibility.ts";
import { BinopCastCodeGenerator } from "./BinopCastCodeGenerator.ts";
import { at, Code, jump, Label, STEP } from "./Code";
import { apply, Build, combine, Expr, frame, isConstant, isPure, isVariableReadOrStable, javaCall, joined, map, parenthesize, template, term, toStack, toStatement } from "./Expr";
import { JavaLocalVariable } from "./JavaLocalVariable";
import { JavaSymbolTable } from "./JavaSymbolTable";
import { FlowAnalyzer } from "./FlowAnalyzer.ts";
import { OuterClassFieldAccessTracker } from "./OuterClassFieldAccessTracker.ts";
import { TypeVariable } from "../types/TypeVariable.ts";
import { ThisType } from "../types/ThisType.ts";
import { TypeFactory } from "../types/generics/TypeFactory.ts";
import { TypeRelations } from "../types/generics/TypeRelations.ts";
import { InferenceContext, type InferenceEnvironment } from "../types/generics/InferenceContext.ts";
import { MemberTypes } from "../types/generics/MemberTypes.ts";
import { Substitution } from "../types/generics/Substitution.ts";
import type { ErrormessageWithId } from "../../../tools/language/LanguageManager.ts";
import type { TypeArgument, WildcardType } from "../types/WildcardType.ts";
import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { JavaPackage } from "../types/JavaPackage.ts";
import { recordScratchAssetCall } from "../runtime/graphics/scratch/ScratchAssetCheck.ts";

/**
 * Rest of the compilation of an argument whose type depends on the type of the parameter it is passed to (a poly
 * expression, JLS §15.12.2.2): a diamond new X<>(...) or a call of a generic method whose return type contains type
 * parameters which only the target type determines, e.g. Optional.empty() or comparing(s -> s.length()) with
 * <T> Comparator<T> comparing(Function<T, Integer> key).
 * Overload resolution of the call which gets the argument only uses a provisional type (see deferArgument), then
 * completeArgumentsAndInferTypes completes the argument with the parameter type as target type.
 */
type PendingArgument = (targetType: JavaType | undefined) => Expr | undefined;

/**
 * What the context of a method call or new-expression tells it (see compileTermWithTargetType and
 * getParameterValueSnippets). Other terms ignore it.
 */
type CallContext = {
    /**
     * Type expected by the context, e.g. Optional<String> in Optional<String> o = Optional.empty(); or
     * PriorityQueue<Integer> in PriorityQueue<Integer> pq = new PriorityQueue<>((a, b) -> b - a);
     * Type arguments of generic methods and diamonds which the arguments don't determine are inferred from it.
     */
    targetType?: JavaType;
    /**
     * The term is an argument of another call: if its type depends on its target type, it may stop before compiling
     * the parts which need it and return a ProvisionalArgument (see deferArgument).
     */
    mayDefer?: boolean;
};

/**
 * Snippet with a provisional type of an argument whose compilation has been deferred: pending completes it
 * (see deferArgument)
 */
type ProvisionalArgument = Expr & { pending: PendingArgument };

const argumentContext: CallContext = { mayDefer: true };

/**
 * Compiled arguments of a method call or constructor call (see getParameterValueSnippets)
 */
type ArgumentSnippets = {
    /** undefined for lambda functions, method references and arguments with errors */
    snippets: (Expr | undefined)[],
    /** rest of the compilation of arguments which depend on the parameter type, see PendingArgument */
    pending: (PendingArgument | undefined)[],
    withErrors: boolean
};

/**
 * Placeholders for templates (see Expr.template), e.g. "§2, §3, §4" for first = 2, count = 3
 */
function placeholders(first: number, count: number): string {
    return Array.from({ length: count }, (_, i) => "§" + (first + i)).join(", ");
}

/**
 * Methods found by searchMethod: best is the one to call (if any fits)
 */
type MethodCandidates = { best: JavaMethod | undefined, possible: JavaMethod[], inference?: InferenceContext };

/**
 * Method found for a method call and the receiver to call it on
 */
type MethodSearch = { methods: MethodCandidates, receiver: Receiver };

const noCheck = (object: string) => object;

/**
 * Object on which compileMethodCall calls a method
 */
type Receiver = {
    snippet: Expr,
    /** adds the null check to the object's value (none for static methods, this and super) */
    checkObject: (object: string) => string,
    needsNullCheck: boolean,
    /** method of an enclosing class called from an inner class: outerTypeTemplate leads to the outer object */
    isMethodOfOuterType: boolean,
    outerTypeTemplate: string
};

export abstract class TermCodeGenerator extends BinopCastCodeGenerator {

    constantTypeToTypeMap: { [key: number]: JavaType } = {}


    classOfCurrentlyCompiledStaticInitialization?: NonPrimitiveType;

    /**
     * Flow analysis of the method body, initializer block or lambda body which is currently compiled. Each of them
     * gets its own instance (see InnerClassCodeGenerator.compileMethodDeclaration). The REPL uses this default instance.
     */
    flow: FlowAnalyzer = new FlowAnalyzer();

    outerClassFieldAccessTracker: OuterClassFieldAccessTracker = new OuterClassFieldAccessTracker();

    breakStack: Label[] = [];
    continueStack: Label[] = [];

    // field initializers and instance initializer blocks which have to be executed directly after explicit super(...)-call in constructor
    snippetsToInsertAfterSuperConstructorCall: Code | undefined;

    nextArrayLiteralTypeExpected: JavaType[] = [];

    isRepl: boolean = false;

    private cachedInferenceEnvironment?: InferenceEnvironment;

    /**
     * What type inference (see InferenceContext) needs from the code generator
     */
    get inferenceEnvironment(): InferenceEnvironment {
        return this.cachedInferenceEnvironment ??= {
            isAssignable: (s, t) => this.canCastTo(s, t, "implicit"),
            box: (type) => type == this.stringType ? this.stringNonPrimitiveType : this.getBoxedType(type),
            objectType: this.objectType
        };
    }


    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        settingsStore: SettingsStore | undefined) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);

        this.initConstantTypeToTypeMap();
    }

    /**
     * Terms whose type is shown when the mouse hovers over their end (see addTypePosition)
     */
    static kindsWithTypePosition: Set<TokenType> = new Set([TokenType.literal, TokenType.symbol, TokenType.methodCall,
        TokenType.newObject, TokenType.selectArrayElement, TokenType.dereferenceAttribute, TokenType.keywordThis, TokenType.keywordSuper]);

    /**
     * @param context only for method calls and new-expressions
     */
    compileTerm(ast: ASTTermNode | undefined, isWriteAccess: boolean = false, context?: CallContext): Expr | undefined {

        if (!ast) return undefined;

        let snippet: Expr | undefined;

        switch (ast.kind) {
            case TokenType.binaryOp:
                snippet = this.compileBinaryOperator(<ASTBinaryNode>ast); break;
            case TokenType.ternaryOperator:
                snippet = this.compileTernaryOperator(<ASTTernaryNode>ast); break;
            case TokenType.unaryPrefixOp:
                snippet = this.compileUnaryPrefixOperator(<ASTUnaryPrefixNode>ast); break;
            case TokenType.plusPlusMinusMinusSuffix:
                snippet = this.compilePlusPlusMinusMinusSuffixOperator(<ASTPlusPlusMinusMinusSuffixNode>ast); break;
            case TokenType.literal:
                snippet = this.compileLiteralNode(<ASTLiteralNode>ast); break;
            case TokenType.symbol:
                snippet = this.compileSymbolNode(<ASTSymbolNode>ast, isWriteAccess); break;
            case TokenType.methodCall:
                snippet = this.compileMethodCall(<ASTMethodCallNode>ast, context); break;
            case TokenType.newArray:
                snippet = this.compileNewArrayNode(<ASTNewArrayNode>ast); break;
            case TokenType.newObject:
                snippet = this.compileNewObjectNode(<ASTNewObjectNode>ast, context); break;
            case TokenType.selectArrayElement:
                snippet = this.compileSelectArrayElement(<ASTSelectArrayElementNode>ast, isWriteAccess); break;
            case TokenType.dereferenceAttribute:
                snippet = this.compileDereferenceAttribute(<ASTAttributeDereferencingNode>ast); break;
            case TokenType.anonymousClass:
                snippet = this.compileAnonymousInnerClass(<ASTAnonymousClassNode>ast); break;
            case TokenType.castValue:
                snippet = this.compileExplicitCast(<ASTCastNode>ast); break;
            case TokenType.keywordThis:
                snippet = this.compileKeywordThis(<ASTThisNode>ast); break;
            case TokenType.keywordSuper:
                snippet = this.compileKeywordSuper(<ASTSuperNode>ast); break;
            case TokenType.arrayLiteral:
                if (this.nextArrayLiteralTypeExpected.length > 0) {
                    snippet = this.compileArrayLiteral(this.nextArrayLiteralTypeExpected.pop()!, <ASTArrayLiteralNode>ast);
                } else {
                    this.pushError(JCM.arrayLiteralTypeUnknown(), "error", ast.range)
                }
                break;
            case TokenType.leftBracket:
                snippet = this.compileBrackets(<ASTBracketNode>ast); break;
            case TokenType.lambdaOperator:
                // Lambda functions are compiled by compileLambdaFunction in places where a functional interface
                // is expected (see compileTermWithTargetType). Everywhere else they are not possible.
                this.pushError(JCM.lambdaFunctionHereNotPossible(), "error", ast.range);
                break;
            case TokenType.methodReference:
                this.pushError(JCM.methodReferenceHereNotPossible(), "error", ast.range);
                break;
        }

        if (TermCodeGenerator.kindsWithTypePosition.has(ast.kind)) this.addTypePosition(snippet);

        if (snippet && ast.parenthesisNeeded) {
            snippet = parenthesize(snippet);
        }

        return snippet;
    }

    /**
     * Lambda functions and method references are compiled by compileLambdaFunction as soon as the functional
     * interface they implement is known.
     */
    isLambdaOrMethodReference(node: ASTNode | undefined): boolean {
        return node?.kind == TokenType.lambdaOperator || node?.kind == TokenType.methodReference;
    }

    /**
     * Compiles term in a context that expects targetType (variable initialization, assignment, return statement).
     * If term is a new-expression with diamond operator (new X<>(...)) or a call of a generic method, type arguments
     * which the arguments don't determine are inferred from targetType (see CallContext).
     */
    compileTermWithTargetType(ast: ASTTermNode | undefined, targetType: JavaType | undefined): Expr | undefined {
        if (this.isLambdaOrMethodReference(ast)) {
            if (!targetType) {
                this.pushError(ast.kind == TokenType.methodReference ? JCM.methodReferenceHereNotPossible() : JCM.lambdaFunctionHereNotPossible(), "error", ast.range);
                return undefined;
            }
            return this.compileLambdaFunction(<ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode>ast, targetType);
        }
        return this.compileTerm(ast, false, { targetType: targetType });
    }

    /**
     * Diamond operator: infers type arguments of the generic class instantiated by new X<>(...) from the type
     * the context expects, e.g.
     *   PriorityQueue<Integer> pq = new PriorityQueue<>(...)   => PriorityQueue<Integer>
     *   Queue<Integer> q = new PriorityQueue<>(...)            => PriorityQueue<Integer>
     *   Collection<? super Integer> c = new ArrayList<>()      => ArrayList<Integer>
     * Returns undefined if nothing can be inferred.
     */
    inferTypeArgumentsOfDiamond(typeNode: ASTTypeNode, klassType: JavaType, targetType: JavaType | undefined): IJavaClass | undefined {
        if (typeNode.kind != TokenType.genericTypeInstantiation || !(<ASTGenericTypeInstantiationNode>typeNode).isDiamond) return undefined;
        if (!(klassType instanceof ParameterizedClassType)) return undefined;
        if (!(targetType instanceof ParameterizedClassType || targetType instanceof ParameterizedInterfaceType)) return undefined;

        let genericClass = klassType.genericDeclaration;
        let targetArguments = targetType.typeArguments;

        if (genericClass === targetType.genericDeclaration && !targetArguments.some(a => a.kind == "wildcard")) {
            return <ParameterizedClassType>targetType;
        }

        // supertype of the generic class which is a variant of targetType's declaration, expressed in the type
        // parameters of the generic class: e.g. Collection<E> for class PriorityQueue<E>
        let supertype = TypeRelations.asSuper(genericClass, targetType.genericDeclaration);
        if (!supertype) return undefined;
        let supertypeArguments: readonly TypeArgument[] = supertype instanceof ParameterizedClassType || supertype instanceof ParameterizedInterfaceType
            ? supertype.typeArguments : genericClass.genericTypeParameters;

        let typeArguments: TypeArgument[] = [...klassType.typeArguments];
        let inferredAnything: boolean = false;

        for (let i = 0; i < targetArguments.length; i++) {
            let typeOfClassParameter = supertypeArguments[i];
            if (!(typeOfClassParameter instanceof TypeVariable) || !genericClass.genericTypeParameters.includes(typeOfClassParameter)) continue;

            // wildcards: Collection<? super Integer> => Integer, Collection<? extends Number> => Number, Collection<?> => nothing
            let targetArgument = targetArguments[i];
            let inferredArgument = targetArgument.kind == "wildcard" ? (<WildcardType>targetArgument).bound : <NonPrimitiveType>targetArgument;

            if (inferredArgument && TypeRelations.satisfiesBounds(inferredArgument, typeOfClassParameter, new Substitution(genericClass.genericTypeParameters, typeArguments))) {
                typeArguments[genericClass.genericTypeParameters.indexOf(typeOfClassParameter)] = inferredArgument;
                inferredAnything = true;
            }
        }

        return inferredAnything ? TypeFactory.parameterize(genericClass, typeArguments) : undefined;
    }

    compileBrackets(node: ASTBracketNode): Expr {
        let innerSnippet = this.compileTerm(node.nodeInsideBrackets);
        if (innerSnippet?.type && !innerSnippet.type.isPrimitive) {
            this.addTypePositionByTypeAndRange(innerSnippet.type, node.range)
        }
        if (node.nodeInsideBrackets) {
            node.instanceofVariables = node.nodeInsideBrackets.instanceofVariables;
            node.negatedInstanceofVariables = node.nodeInsideBrackets.negatedInstanceofVariables;
        }
        return innerSnippet;
    }

    addTypePosition(snippet: Expr | undefined) {
        if (!snippet) return;
        let type = snippet.type;
        if (!type) return;
        if (type.identifier == "string") {
            type = this.libraryTypestore.getType("String")!;
        }
        if (snippet.range) {
            this.module.addTypePosition(Range.getEndPosition(snippet.range), type);
        }
    }

    addTypePositionByTypeAndRange(type: JavaType, range: IRange) {
        if (!type) return;
        if (type.identifier == "string") {
            type = this.libraryTypestore.getType("String")!;
        }
        if (range) {
            this.module.addTypePosition(Range.getEndPosition(range), type);
        }

    }

    compileKeywordSuper(node: ASTSuperNode): Expr | undefined {
        let classContext: NonPrimitiveType | StaticNonPrimitiveType | undefined = this.currentSymbolTable.classContext;

        // inside a lambda function (e.g. built for method reference super::m) super denotes the enclosing object
        let template = Helpers.elementRelativeToStackbase(0);
        while (classContext instanceof JavaClass && classContext.isLambdaClass && classContext.outerType) {
            template += "." + Helpers.outerClassAttributeIdentifier;
            classContext = classContext.outerType;
            this.outerClassFieldAccessTracker.onAccessHappened();
        }

        if (!classContext || !(classContext instanceof IJavaClass || classContext instanceof JavaEnum)) {
            this.pushError(JCM.superOnlyInClassesOrEnums(), "error", node);
            return undefined;
        }

        return { ...term(template, classContext.getExtends(), node.range), superLevel: 1, stable: true };
    }

    /**
     * this denotes the object of the innermost class enclosing this position which isn't the class of a lambda
     * function, Outer.this the object of the enclosing class Outer (JLS §15.8.3/4). Objects of non-static inner
     * classes, anonymous classes and lambda functions reference the object of their enclosing class by
     * attribute Helpers.outerClassAttributeIdentifier.
     */
    /**
     * The class whose members the code being compiled may use: the class it is
     * written in, and for a lambda the class around it, since a lambda is part
     * of that class's code (JLS 15.27.2).
     */
    visibilityContext(): NonPrimitiveType | StaticNonPrimitiveType | undefined {
        let classContext: NonPrimitiveType | StaticNonPrimitiveType | undefined = this.currentSymbolTable.classContext;
        while (classContext instanceof JavaClass && classContext.isLambdaClass && classContext.outerType instanceof NonPrimitiveType) {
            classContext = classContext.outerType;
        }
        return classContext;
    }

    compileKeywordThis(node: ASTThisNode): Expr | undefined {
        let qualifier = node.qualifyingIdentifiers?.[node.qualifyingIdentifiers.length - 1];

        let template = Helpers.elementRelativeToStackbase(0);
        let outerClassLevel = 0;
        let objectAvailable = true;      // false if we passed a static context
        let type: NonPrimitiveType | StaticNonPrimitiveType | undefined = this.currentSymbolTable.classContext;
        let klass: NonPrimitiveType | undefined;

        while (type) {
            if (type instanceof StaticNonPrimitiveType) objectAvailable = false;
            klass = type instanceof StaticNonPrimitiveType ? type.nonPrimitiveType : type;
            let isLambdaClass = klass instanceof JavaClass && klass.isLambdaClass;
            if (!isLambdaClass && (!qualifier || klass.identifier == qualifier.identifier)) break;

            // only objects of non-static inner classes, anonymous classes and lambda functions know the enclosing object
            if (!(klass instanceof JavaClass) || klass.isStatic) objectAvailable = false;
            template += "." + Helpers.outerClassAttributeIdentifier;
            outerClassLevel++;
            type = klass.outerType;
        }

        if (qualifier) {
            if (!type) {
                this.pushError(JCM.qualifiedThisNotEnclosingClass(qualifier.identifier), "error", node);
                return undefined;
            }
            this.registerUsagePosition(klass!, qualifier.identifierRange);
            if (!objectAvailable) {
                this.pushError(JCM.qualifiedThisInStaticContext(qualifier.identifier), "error", node);
                return undefined;
            }
        }

        if (!type || !objectAvailable || !(klass instanceof IJavaClass || klass instanceof JavaEnum)) {
            this.pushError(JCM.thisOnlyInClassesOrEnums(), "error", node);
            return undefined;
        }

        // lambda objects only get a reference to the enclosing object if it is needed
        if (outerClassLevel > 0) this.outerClassFieldAccessTracker.onAccessHappened();

        return { ...term(template, klass, node.range), stable: true };
    }

    compileExplicitCast(node: ASTCastNode): Expr | undefined {

        let objectSnippet = this.compileTerm(node.objectToCast);

        let sourceType = objectSnippet?.type;
        let destType = node.castType.resolvedType;

        if (!objectSnippet || !sourceType || !destType) return undefined;

        if (sourceType instanceof NonPrimitiveType && destType instanceof NonPrimitiveType) {
            return this.compileExplicitCastFromObjectToObject(node, objectSnippet, sourceType, destType);
        }

        if (sourceType.identifier == 'Object' && destType instanceof JavaArrayType) {
            let range = node.range;
            return frame(objectSnippet, `${Helpers.checkCastToArray}(§1, ${Helpers.rangeArgs(range)})`
                , destType);

        }

        if (this.canCastTo(sourceType, destType, "explicit")) {
            if (sourceType == destType) this.pushError(JCM.unneccessaryCast(), "info", node);
            let castSnippet = this.compileCast(objectSnippet, destType, "explicit");
            // e.g. (Object)"Test": boxing gives type String, but static type of cast expression is Object (relevant for choosing overloaded methods)
            if (castSnippet?.type && destType instanceof NonPrimitiveType && castSnippet.type != destType) {
                castSnippet = frame(castSnippet, '§1', destType);
            }
            return castSnippet;
        } else {
            this.pushError(JCM.cantCastFromTo(sourceType.identifier, destType.identifier), "error", node);
        }

    }

    /**
     * Is (the class of) context the class or interface of type or one of its subclasses? Type arguments don't matter.
     * Used for checks of visibility (protected) and of assignments to final fields.
     */
    isSubclassOf(context: JavaType | undefined, type: JavaType | undefined): boolean {
        if (!context || !type) return false;
        if (context instanceof StaticNonPrimitiveType) context = context.nonPrimitiveType;
        if (type instanceof StaticNonPrimitiveType) type = type.nonPrimitiveType;
        if (!(context instanceof NonPrimitiveType && type instanceof NonPrimitiveType)) return false;
        return TypeRelations.isSubtype(TypeRelations.declarationOf(context), TypeRelations.declarationOf(type));
    }

    compileExplicitCastFromObjectToObject(node: ASTCastNode, objectSnippet: Expr, sourceType: NonPrimitiveType, destType: NonPrimitiveType): Expr | undefined {
        if (TypeRelations.isSubtype(sourceType, destType)) {
            // upcast: no code needed, but static type of cast expression is destType (relevant for choosing overloaded methods)
            if (sourceType == destType) this.pushError(JCM.unneccessaryCast(), "info", node);
            return frame(objectSnippet, '§1', destType);
        }

        // e.g. (List<String>) listOfObjects: same class, the type arguments can't be checked at runtime
        if (TypeRelations.declarationOf(sourceType) === TypeRelations.declarationOf(destType)) {
            return frame(objectSnippet, '§1', destType);
        }

        if (destType instanceof TypeVariable) {
            this.pushError(JCM.cantCastFromTo(sourceType.identifier, destType.identifier), "error", node);

            return undefined;
        }

        let range = node.range;
        return frame(objectSnippet, `${Helpers.checkCast}(§1, "${destType.pathAndIdentifierAsDotSeparatedString}", ${Helpers.rangeArgs(range)})`
            , destType)
    }


    /**
     * @param newObjectSnippet instantiates the object of an anonymous class (see compileAnonymousInnerClass)
     */
    compileNewObjectNode(node: ASTNewObjectNode, context?: CallContext, newObjectSnippet?: Expr): Expr | undefined {
        // new t.classes[<identifier>]().<constructorIdentifier>(param1, ..., paramN)
        // constructor has to return this or push it to stack!

        // a.new B(): a is the enclosing object of the new object. It's compiled even if B has no outer type, to get
        // proper code completion if the cursor is located just after the dot in situations like
        //   r.
        //   new Circle()
        let objectSnippet = node.object ? this.compileTerm(node.object) : undefined;

        let pv = this.getParameterValueSnippets(node);
        let parameterValues = pv.snippets;

        let resolvedType = node.type.resolvedType;
        if (node.type.isTypeOfQualifiedNew && objectSnippet?.type) {
            // a.new Inner(): inner class of the type of a. Otherwise the type resolved by the TypeNodeResolver, e.g. A.B in b.new A.B()
            resolvedType = this.resolveInnerClassOfObject(node.type, objectSnippet.type, !resolvedType) ?? resolvedType;
        }

        if (!resolvedType) {
            return undefined;
        }

        if (!(resolvedType instanceof IJavaClass)) {
            this.pushError(JCM.cantInstantiateFromType(resolvedType.identifier, resolvedType instanceof IJavaInterface), "error", node.range);
            return undefined;
        }

        let klassType: IJavaClass = this.withTypeArgumentsOfEnclosingObject(resolvedType, objectSnippet?.type);

        if (klassType.isAbstract()) {
            this.pushError(JCM.cantInstantiateFromAbstractClass(), "error", node.range);
        }


        /*
        consider inner classes:
        class A {
            class B {
                class C {
                    
                }
                }
                }
                We need a A-object to construct a new B-object. We need a B-Object to construct a new C-Object
        */

        let parameterTypes = this.convertParameterValueSnippetsToParameterTypes(klassType.identifier, parameterValues);
        if (!parameterTypes) return undefined;

        // diamond as argument of a method call: its type arguments are inferred from the parameter type
        let isDiamond = node.type.kind == TokenType.genericTypeInstantiation && (<ASTGenericTypeInstantiationNode>node.type).isDiamond;
        if (context?.mayDefer && isDiamond && !newObjectSnippet && !pv.withErrors) {
            return this.deferArgument(klassType, (targetType) => this.compileConstructorCall(node, klassType, objectSnippet, pv, parameterTypes, targetType, newObjectSnippet));
        }

        return this.compileConstructorCall(node, klassType, objectSnippet, pv, parameterTypes, context?.targetType, newObjectSnippet);
    }

    /**
     * a.new Inner(...): as in java, Inner is one of the inner classes of the type of a (or of its superclasses). (The
     * TypeNodeResolver has resolved the type if it is a type of its own, e.g. A.B in b.new A.B(), see
     * ASTTypeNode.isTypeOfQualifiedNew.)
     * @param objectType type of a
     * @param reportMissingClass report an error if there's no such inner class
     */
    private resolveInnerClassOfObject(typeNode: ASTTypeNode, objectType: JavaType, reportMissingClass: boolean): JavaType | undefined {
        let instantiationNode = typeNode.kind == TokenType.genericTypeInstantiation ? <ASTGenericTypeInstantiationNode>typeNode : undefined;
        let baseNode = <ASTBaseTypeNode>(instantiationNode ? instantiationNode.baseType : typeNode);
        let identifier = baseNode.identifiers?.[0];
        if (baseNode.kind != TokenType.baseType || !identifier) return undefined;

        let innerClass: JavaClass | undefined;
        let type: JavaType | undefined = objectType;
        while (!innerClass && type instanceof IJavaClass) {
            let declaration = TypeRelations.declarationOf(type);
            innerClass = <JavaClass | undefined>declaration.innerTypes.find(t => t.identifier == identifier.identifier && t instanceof JavaClass);
            type = type.getExtends();
        }
        if (!innerClass || baseNode.identifiers.length > 1) {
            if (reportMissingClass) {
                this.pushError(JCM.typeNotDefined(baseNode.identifiers.map(id => id.identifier).join(".")), "error", typeNode.range);
            }
            return undefined;
        }
        this.module.registerTypeUsage(innerClass, identifier.identifierRange);

        let typeParameters = innerClass.genericTypeParameters;
        if (!instantiationNode || instantiationNode.isDiamond || typeParameters.length == 0) {
            if (instantiationNode && typeParameters.length == 0) {
                this.pushError(JCM.typeIsNotGeneric(innerClass.identifier), "error", typeNode.range);
            }
            // raw type, for diamonds the type arguments are inferred later on (see inferTypeArgumentsOfDiamond)
            return TypeFactory.raw(innerClass, this.objectType);
        }

        let typeArguments = instantiationNode.actualTypeArguments.map(argumentNode => argumentNode.resolvedType);
        if (typeArguments.some(argument => !(argument instanceof NonPrimitiveType))) return undefined;     // error has been reported
        if (typeArguments.length != typeParameters.length) {
            this.pushError(JCM.wrongNumberOfGenericParameters(innerClass.toString(), typeParameters.length, typeArguments.length), "error", typeNode.range);
            return undefined;
        }
        return TypeFactory.parameterize(innerClass, <NonPrimitiveType[]>typeArguments);
    }

    /**
     * a.new B() with a of type A<String>: the new object has type A<String>.B, so the members of B which use the type
     * parameter T of A get String (see ParameterizedClassType.parameterizedOuterType)
     * @param objectType type of a
     */
    private withTypeArgumentsOfEnclosingObject(klassType: IJavaClass, objectType: JavaType | undefined): IJavaClass {
        if (!(objectType instanceof NonPrimitiveType) || klassType.isStatic || !(klassType.outerType instanceof JavaClass)) return klassType;
        let outer = TypeRelations.asSuper(objectType, klassType.outerType);     // a may be an object of a subclass of A<String>
        if (!(outer instanceof ParameterizedClassType) || outer.isRaw) return klassType;

        if (klassType instanceof ParameterizedClassType) {
            if (klassType.isRaw) return klassType;      // e.g. diamond: type arguments are inferred later on
            return TypeFactory.parameterize(klassType.genericDeclaration, klassType.typeArguments, false, outer);
        }
        let declaration = <JavaClass>klassType;
        if (declaration.genericTypeParameters.length > 0) return klassType;
        return TypeFactory.parameterize(declaration, [], false, outer);
    }

    /**
     * Second part of compileNewObjectNode: chooses the constructor and invokes it. For diamonds (new X<>(...)) the type
     * arguments are inferred from targetType.
     * @param objectSnippet a in a.new B()
     */
    private compileConstructorCall(node: ASTNewObjectNode, klassType: IJavaClass, objectSnippet: Expr | undefined, pv: ArgumentSnippets,
        parameterTypes: (JavaType | undefined)[], targetType: JavaType | undefined, newObjectSnippet: Expr | undefined): Expr | undefined {

        let parameterValues = pv.snippets;

        let methods = this.searchMethod(klassType.identifier, klassType, parameterTypes, true, false, true, node.range, undefined, parameterValues);

        // diamond operator (new X<>(...)): infer type arguments from target type. Falls back to the
        // uninferred type if the inferred type has no fitting constructor.
        let inferredKlassType = this.inferTypeArgumentsOfDiamond(node.type, klassType, targetType);
        if (inferredKlassType) {
            let methodsOfInferredType = this.searchMethod(inferredKlassType.identifier, inferredKlassType, parameterTypes, true, false, true, node.range, undefined, parameterValues);
            if (methodsOfInferredType.best) {
                klassType = inferredKlassType;
                methods = methodsOfInferredType;
            }
        }

        let method = methods.best;

        if (pv.withErrors) {
            if (node.rightBracketPosition) {
                this.module.pushMethodCallPosition(node.klassIdentifierRange,
                    node.commaPositions, methods.possible, node.rightBracketPosition,
                    method);
            }

            return term("null", klassType, node.range);
        }

        if (method) {
            this.registerUsagePosition(method, node.klassIdentifierRange);
        }


        this.module.pushMethodCallPosition(node.klassIdentifierRange, node.commaPositions, methods.possible,
            node.rightBracketPosition!, method
        )

        if (!method) {
            this.pushError(JCM.cantFindConstructor(), "error", node.range);
            return term("null", klassType, node.range);
        }

        if (parameterValues.some((value, i) => !value && !this.isLambdaOrMethodReference(node.parameterValues[i]))) {
            return term("null", klassType, node.range);
        }

        method = this.completeArgumentsAndInferTypes(node.parameterValues, parameterValues, method, methods.inference, node.range, undefined, pv.pending);
        if (!method) return undefined;


        // cast parameter values
        let snippet = this.invokeConstructor(<Expr[]>parameterValues, method, klassType, node, newObjectSnippet, undefined, undefined, objectSnippet);

        return snippet;

    }

    castParameterValuesAndPackEllipsis(parameterValues: (Expr | undefined)[], method: JavaMethod,
        callRange?: IRange): Expr[] {

        let ellipsisType: JavaType | undefined;
        let castParameters: Expr[] = [];

        for (let i = 0; i < parameterValues.length; i++) {

            let destinationType = ellipsisType;
            if (!destinationType) {
                let parameter = method.parameters[i];
                if (parameter.isEllipsis) {
                    destinationType = (<JavaArrayType>parameter.type).getElementType();
                    ellipsisType = destinationType;
                } else {
                    destinationType = parameter.type;
                }
            }

            castParameters.push(this.compileArgumentCast(parameterValues[i]!, destinationType));
        }

        // The ellipsis parameter stands for every argument the call leaves off,
        // so a call that passes none of them still has to hand over an empty
        // array — without it the callee would read one value too few off the stack.
        let ellipsisParameter = method.parameters[method.parameters.length - 1];
        if (!ellipsisParameter?.isEllipsis) return castParameters;

        let methodParameterCountMinusOne = method.parameters.length - 1;

        let parametersBeforeEllipsis = castParameters.slice(0, methodParameterCountMinusOne);
        let ellipsisParameters = castParameters.slice(methodParameterCountMinusOne);

        let ellipsisParameterSnippet = joined(ellipsisParameter.type,
            ellipsisParameters[0]?.range ?? callRange ?? EmptyRange.instance,
            "[", ", ", "]", ...ellipsisParameters);

        parametersBeforeEllipsis.push(ellipsisParameterSnippet);

        return parametersBeforeEllipsis;
    }

    /**
     * @param objectSnippet a in a.new B(), the enclosing object of the new object
     */
    protected invokeConstructor(parameterValues: Expr[], method: JavaMethod, klassType: IJavaClass | JavaEnum,
        node: ASTNewObjectNode | ASTEnumValueNode, newObjectSnippet: Expr | undefined,
        enumValueIdentifier?: string, enumValueIndex?: number, objectSnippet?: Expr) {

        // new Box(...) without type arguments: raw type
        if (klassType instanceof JavaClass && klassType.genericTypeParameters.length > 0) {
            klassType = <IJavaClass>TypeFactory.raw(klassType, this.objectType);
        }

        parameterValues = this.castParameterValuesAndPackEllipsis(parameterValues, method, node.range);

        let classHasOuterType: boolean = (klassType.outerType && !klassType.isStatic) ? true : false;

        let callingConvention: CallingConvention = method.hasImplementationWithNativeCallingConvention && !classHasOuterType ? "native" : "java";

        // if this is no library class: use java calling convention because
        // new MyClass() could be compiled before standard constructors of MyClass() are built
        // if new MyClass is part of instanceInitializers of other class.
        if (method.classEnumInterface != klassType) callingConvention = 'java';

        if (!newObjectSnippet) {
            newObjectSnippet = term(`new ${Helpers.classes}["${klassType.pathAndIdentifierAsDotSeparatedString}"](${enumValueIdentifier ? '"' + enumValueIdentifier + '", ' + enumValueIndex : ""})`);
        }

        // call javascript constructor and directly thereafter call java constructor
        let template: string = `§1.${method.getRuntimeName(callingConvention)}(`;

        // instantiation of non-static inner class-object?
        // we can't rely on method.hasOuterClassParameter because this object instantiation
        // could be before standard constructor methods have been built.
        if (classHasOuterType) {
            let objectType: JavaType | undefined;
            if (objectSnippet) {
                parameterValues.unshift(objectSnippet);
                objectType = objectSnippet.type;
            } else {
                parameterValues.unshift({ ...term(Helpers.elementRelativeToStackbase(0)), stable: true });
                objectType = this.currentSymbolTable.classContext;
            }

            if (!objectType || !this.canCastTo(objectType, klassType.outerType, "implicit")) {
                this.pushError(JCM.objectContextNeededForInstantiation(klassType.identifier, klassType.outerType!.identifier), "error", node);
            }

        }

        if (callingConvention == "java") {
            /*
             * if class is child of Actor or Shape then overridden listener-method (act, onMouseDown, onKeyDown, ...)
             * must not be called before constructor is FULLY finished. We achieve this by setting the callback-function
             * of the constructor:
             */
            let callRegisterListeners: string = (!klassType.isLibraryType && klassType.fastExtendsImplements("Actor")) ?
                `() => {${StepParams.stack}[${StepParams.stack}.length - 1]._registerListeners(${StepParams.thread}); }` : "undefined";

            template += `${StepParams.thread}, ${callRegisterListeners}` + (parameterValues.length > 0 ? ", " : "");
        }

        template += placeholders(2, parameterValues.length) + ")";

        let snippet = apply(klassType, node.range, template, newObjectSnippet, ...parameterValues);

        if (callingConvention == "java") {
            snippet = javaCall(snippet, true);
        }
        return snippet;
    }

    pushSymbolTable(symbolTable: JavaSymbolTable) {
        this.symbolTableStack.push(symbolTable);
        this.currentSymbolTable = symbolTable;
    }

    pushAndGetNewSymbolTable(range: IRange, withStackframe: boolean,
        classContext?: JavaClass | JavaEnum | JavaInterface | StaticNonPrimitiveType | undefined, methodContext?: JavaMethod): JavaSymbolTable {

        let newSymbolTable = new JavaSymbolTable(this.module, range, withStackframe,
            this.currentSymbolTable,
            classContext, methodContext);

        this.symbolTableStack.push(newSymbolTable);
        this.currentSymbolTable = newSymbolTable;

        return newSymbolTable;

    }

    popSymbolTable() {
        this.symbolTableStack.pop();
        this.currentSymbolTable = this.symbolTableStack[this.symbolTableStack.length - 1];
    }

    compileSelectArrayElement(node: ASTSelectArrayElementNode, isLeftSideOfAssignment: boolean): Expr | undefined {
        let arraySnippet = this.compileTerm(node.array);
        let arrayType = arraySnippet?.type;
        if (!arraySnippet || !arrayType || !(arrayType instanceof JavaArrayType)) {
            this.pushError(JCM.noArrayBracketAfterType(arrayType?.identifier || "---"), "error", node.array)
            return undefined;
        }

        if (arrayType.dimension < node.indices.length) {
            this.pushError(JCM.wrongArrayDimensionCount(arrayType.dimension, node.indices.length), "error", node);
            return undefined;
        }

        let remainingDimensions = arrayType.dimension - node.indices.length;
        let remainingType = remainingDimensions > 0 ? TypeFactory.arrayOf(arrayType.elementType, remainingDimensions)
            : arrayType.elementType;

        let indexSnippets: Expr[] = [];
        for (let index of node.indices) {
            let indsnip = this.compileTerm(index);

            if (!(indsnip?.type?.isPrimitive)) {
                indsnip = this.unbox(indsnip);
            }

            if (!(indsnip?.type?.isUsableAsIndex())) {
                if (indsnip) this.pushError(JCM.indexMustHaveIntegerValue(), "error", index);

                // set dummy replacement to keep on compiling...
                indsnip = term('0', this.intType, index.range);
            }

            indexSnippets.push(indsnip);

        }

        if (arrayType.elementType.isPrimitive && arrayType.elementType != this.stringType) return this.compileSelectArrayElementFast(node, isLeftSideOfAssignment,
            arraySnippet, indexSnippets, remainingType
        )

        /*
         *  java: 17 + a[3][4]   -> javascript: 17 + __t.ArrayValue2(a, 3, 4)
         *
         *  java: a[4] = 17 -> javascript: (__t.lastCheckedArray = a)[__t.CheckLastIndex(4)] = 17   (__t stores result of __t.Array1(a, 3))
         *  java: a[3][4] = 17 -> javascript: __t.Array1(a, 3)[__t.CheckLastIndex(4)] = 17   (__t stores result of __t.Array1(a, 3))
         *  java: a[3][4][5] = 17 -> javascript: __t.Array2(a, 3, 4)[__t.CheckLastIndex(5)] = 17 (__t stores result of __t.Array2(a, 3, 4))
         */
        let n = indexSnippets.length;
        // checks the indices but the last one and returns the array which contains the element
        let checkAndReturnArrayMethod = [Helpers.array0, Helpers.array1, Helpers.array2][n - 1] ?? Helpers.arrayN;
        let location: Build = (a, ...indices) =>
            `${checkAndReturnArrayMethod}(${[a, ...indices.slice(0, -1)].join(", ")})[${Helpers.checkLastIndex}(${indices[n - 1]}, ${n})]`;

        let checkerMethod = [Helpers.arrayValue1, Helpers.arrayValue2, Helpers.arrayValue3][n - 1] ?? Helpers.arrayValueN;
        let value: Build = isLeftSideOfAssignment ? location : (a, ...indices) => `${checkerMethod}(${a}, ${indices.join(", ")})`;

        return this.arrayElement(node, remainingType, [arraySnippet, ...indexSnippets], value, location, !isLeftSideOfAssignment);
    }

    /**
     * Array element: value is built by value, its location (for assignments, ++, --) by location
     * @param isRead value reads the element (and isn't its location)
     */
    arrayElement(node: ASTSelectArrayElementNode, type: JavaType, parts: Expr[], value: Build, location: Build, isRead: boolean): Expr {
        let element: Expr = {
            ...combine(type, node.range, parts, value), lefty: true, place: { parts: parts, build: location },
            // the location (Array0, CheckLastIndex) has side effects on the thread
            variableRead: isRead && parts.every(isVariableReadOrStable)
        };
        return node.parenthesisNeeded ? parenthesize(element) : element;
    }


    compileSelectArrayElementFast(node: ASTSelectArrayElementNode, isLeftSideOfAssignment: boolean,
        arraySnippet: Expr, indexSnippets: Expr[], remainingType: JavaType
    ): Expr | undefined {

        /*
         *  java: 17 + a[3][4]   -> javascript: 17 + (a[3]??IOBE(...))[4]??IOBE(...)
         *
         *  java: a[4] = 17 -> javascript: __t.Array0(a)[__t.CheckLastIndex(4, 1)] = 17
         *  java: a[3][4] = 17 -> javascript: __t.Array0(a[3]??IOBE(...))[__t.CheckLastIndex(4, 2)] = 17
         */
        let n = indexSnippets.length;

        let elementTemplate = (dimensions: number) => {
            let t = "§1";
            for (let i = 0; i < dimensions; i++) {
                let range = indexSnippets[i].range || EmptyRange.instance;
                t = `(${t}[§${i + 2}]??${Helpers.IOBE}(${Helpers.rangeArgs(range)}))`;
            }
            return t;
        }

        let locationTemplate = n == 1 ? `${Helpers.array0}(§1)[${Helpers.checkLastIndex}(§2, 1)]` :
            `${Helpers.array0}(${elementTemplate(n - 1)})[${Helpers.checkLastIndex}(§${n + 1}, ${n})]`;

        let valueTemplate = isLeftSideOfAssignment ? locationTemplate : elementTemplate(n);

        return this.arrayElement(node, remainingType, [arraySnippet, ...indexSnippets], template(valueTemplate), template(locationTemplate), !isLeftSideOfAssignment);
    }


    /*
     * Helper function for compileNewArrayNode
     *
     */
    private compileDimension(dimensionNode: ASTTermNode): Expr | undefined {
        let dimensionTerm = this.compileTerm(dimensionNode);

        // if compileTerm failed: insert plausible dummy value to enable further compilation
        let type = dimensionTerm?.type;
        if (!type) return term('1', this.intType, dimensionNode.range);

        let unboxedDimesionTerm = this.unbox(dimensionTerm!);       // type != undefined => dimensionTerm != undefined
        if (unboxedDimesionTerm.type?.isPrimitive) {
            if (unboxedDimesionTerm.type.isUsableAsIndex()) {
                return unboxedDimesionTerm;
            }
        }

        this.pushError(JCM.integerValueExpected(dimensionTerm?.type?.identifier || "---"), "error", dimensionNode);
        return term('1', this.intType, dimensionNode.range);   // return plausible dummy to get on compiling...

    }

    compileNewArrayNode(node: ASTNewArrayNode): Expr | undefined {
        let elementType = node.arrayType.resolvedType;
        if (elementType == undefined) {
            return undefined;
        }

        if (node.initialization) {
            let arrayLiteralSnippet = this.compileArrayLiteral(elementType, node.initialization);
            let literalType = arrayLiteralSnippet?.type;
            if (literalType && literalType instanceof JavaArrayType) {
                if (node.dimensionCount && literalType.dimension != node.dimensionCount) {
                    this.pushError(JCM.declaredArrayDimensionDoesNotFitArrayLiteral(node.dimensionCount, literalType.dimension), "error", node.range);
                }
            }
            return arrayLiteralSnippet;
        } else {
            return this.compileNewArrayWithDefaultElements(elementType, node);
        }

    }

    compileArrayLiteral(elementType: JavaType, node: ASTArrayLiteralNode): Expr | undefined {

        if (node.elements.length == 0) {
            return term("[]", TypeFactory.arrayOf(elementType, 1), node.range);
        }

        let elementSnippets: Expr[] = [];

        for (let elementNode of node.elements) {
            if (elementNode.kind == TokenType.arrayLiteral) {
                if (!(elementType instanceof JavaArrayType)) {
                    this.pushError(JCM.arrayLiteralElementDimensionWrong(), "error", node.range);
                    return undefined;
                }
                let snippet = this.compileArrayLiteral(elementType.getElementType(), <ASTArrayLiteralNode>elementNode);
                if (snippet) elementSnippets.push(snippet);
            } else {
                // compileTermWithTargetType compiles lambda functions, too: Runnable[] r = {() -> {...}, ...}
                let elementSnippet = this.compileTermWithTargetType(elementNode, elementType);
                if (!elementSnippet?.type) return undefined; // don't silently create an array with fewer elements

                if (this.canCastTo(elementSnippet.type, elementType, "implicit")) {
                    elementSnippet = this.compileCast(elementSnippet, elementType, "implicit");
                    elementSnippets.push(elementSnippet);
                } else if (this.isImplicitConstantNarrowingPossible(elementSnippet, elementType)) {
                    // byte[] b = {1, 2, 3};
                    elementSnippets.push(this.compileCast(elementSnippet, elementType, "explicit"));
                } else {
                    this.pushError(JCM.cantCastTermTo(elementType.toString()), "error", elementNode.range);
                    return undefined;
                }
            }
        }

        let type = TypeFactory.arrayOf(elementType, 1);

        return joined(type, node.range, "[", ", ", "]", ...elementSnippets);

    }

    compileNewArrayWithDefaultElements(elementType: JavaType, node: ASTNewArrayNode): Expr | undefined {
        let defaultValue = elementType.isPrimitive ? (<PrimitiveType>elementType).defaultValueAsString : "null";

        let maybeUndefinedDimensionTerms: (Expr | undefined)[] = node.dimensions.map(d => this.compileDimension(d));

        if (maybeUndefinedDimensionTerms.includes(undefined)) return undefined;

        //@ts-ignore
        let dimensionTerms: Expr[] = maybeUndefinedDimensionTerms;

        let arrayType = TypeFactory.arrayOf(elementType, dimensionTerms.length);


        let prefix = `${Helpers.newArray}(${defaultValue}, `;
        let suffix = ")";

        return joined(arrayType, node.range, prefix, ', ', suffix, ...dimensionTerms);
    }


    compileSymbolNode(node: ASTSymbolNode, isWriteAccess: boolean): Expr | undefined {

        // first try: symbol table (parameters, local variables, fields)
        let symbolInformation = this.currentSymbolTable.findSymbol(node.identifier);

        if (symbolInformation) {
            let symbol = symbolInformation.symbol;

            if (symbolInformation.outerClassLevel > 0) this.outerClassFieldAccessTracker.onAccessHappened();


            if (symbol.onStackframe()) {
                this.registerUsagePosition(symbol, node.range);
                if (symbolInformation.outerClassLevel == 0) {
                    if (isWriteAccess) {
                        this.flow.onWrite(symbol);
                    } else {
                        this.flow.onRead(symbol, node.range, this.module.errors);
                    }
                    return this.compileSymbolOnStackframeAccess(symbol as SymbolOnStackframe, node.range);
                } else {
                    return this.compileOuterClassLocalVariableAccess(symbol as JavaLocalVariable, node.range);
                }
            } else if (symbol instanceof JavaField) {
                let field = <JavaField>symbol;

                if (this.classOfCurrentlyCompiledStaticInitialization && !field._isStatic) {
                    this.pushError(JCM.cantUseNonstaticFieldsToInitializeStaticOne(), "error", node);
                }

                return this.compileFieldAccess(symbol, node.range, symbolInformation.outerClassLevel);
            }

            return undefined; // should be unreachable
        }

        // second try: class identifier?
        // Imported types come first, mirroring the TypeResolver: a packaged type
        // that an import brings into scope shadows a top-level one of the same name.
        let type: JavaType | undefined = this.module.importedTypes.get(node.identifier);
        if (!type) type = this.libraryTypestore.getType(node.identifier);
        if (!type) type = this.compiledTypesTypestore.getType(node.identifier);

        if (!type && this.currentSymbolTable.classContext) {
            let classContextDotIdentifier = this.currentSymbolTable.classContext.identifier + "." + node.identifier;
            type = this.libraryTypestore.getType(classContextDotIdentifier);
            if (!type) type = this.compiledTypesTypestore.getType(classContextDotIdentifier);
        }


        if(type != null){
            if (type instanceof NonPrimitiveType) {
    
                this.registerUsagePosition(type, node.range);
    
                let staticType = type.staticType;
                return { ...term(`${Helpers.classes}["${type.pathAndIdentifierAsDotSeparatedString}"]`, staticType, node.range), stable: true };
            } else if (type instanceof JavaPackage){
                this.module.addTypePosition(Range.getEndPosition(node.range), type);
                this.pushError(JCM.packageCannotBeUsedAsType(type.identifier), "error", node);
                return undefined;
            }

        }



        // couldn't find symbol => error message

        if (this.currentSymbolTable.classContext) {
            let invisibleField = this.currentSymbolTable.classContext.getField(node.identifier, Number.MAX_SAFE_INTEGER);
            if (invisibleField) {
                this.pushError(JCM.attributeHasWrongVisibility(node.identifier, TokenTypeReadable[invisibleField.visibility]), "error", node);
                return undefined;
            }
        }

        this.pushError(JCM.identifierNotKnown(node.identifier), "error", node);
        return undefined;

    }

    compileOuterClassLocalVariableAccess(symbol: JavaLocalVariable, range: IRange) {

        let klass: JavaClass = <JavaClass>this.currentSymbolTable.classContext;
        let f = klass.fields.find(field => field.innerClassCopyOfOuterClassLocalVariable === symbol);

        if (!f) {
            // generate invisible field
            f = new JavaField(symbol.identifier, symbol.identifierRange, this.module, symbol.type, TokenType.keywordPrivate);
            f.innerClassCopyOfOuterClassLocalVariable = symbol;
            f.classEnum = klass;
            klass.fields.push(f);
        }

        return { ...term(`${Helpers.elementRelativeToStackbase(0)}.${f.getInternalName()}`, symbol.type, range), variableRead: true };
    }

    compileSymbolOnStackframeAccess(symbol: SymbolOnStackframe, range: IRange): Expr | undefined {
        let type = (<JavaLocalVariable | JavaParameter>symbol).type;
        return { ...term(Helpers.elementRelativeToStackbase(symbol.stackframePosition!), type, range), lefty: !symbol.isFinal, variableRead: true };
    }

    /**
     * May field be assigned here? A final field only in the constructors of its class, if it is no static field
     * (static final fields are only assigned by their initializer). Unlike java, it isn't checked that the field is
     * assigned exactly once.
     */
    isAssignable(field: JavaField): boolean {
        if (!field._isFinal) return true;
        let classContext = this.currentSymbolTable.classContext;
        return !field._isStatic && !!this.currentSymbolTable.methodContext?.isConstructor
            && !!classContext && TypeRelations.declarationOf(<NonPrimitiveType>classContext) === field.classEnum;
    }

    compileFieldAccess(symbol: BaseSymbol, range: IRange, outerClassLevel: number = 0): Expr | undefined {
        let field = <JavaField>symbol;

        if (field._isStatic && this.classOfCurrentlyCompiledStaticInitialization) {
            this.classOfCurrentlyCompiledStaticInitialization.staticConstructorsDependOn.set(field.classEnum, true);
        }

        // local variable in main program declared at outmost scope is
        // modeled as field in order to be able to reach it inside methods declared in main program.
        if (field._isStatic && field.classEnum.isMainClass && !this.isRepl) {
            if (range.startLineNumber < field.identifierRange.startLineNumber) {
                this.pushError(JCM.localVariableUsedBeforeDeclaration(field.identifier), "error", range);
            }
            if (outerClassLevel == 0) {   // outerClassLevel > 0 could be inside run-Method or runnable which runs on other thread and has other stack than main program
                const snippet = term(`${StepParams.stack}[0].${field.getInternalName()}`, field.type, range);
                snippet.variableRead = true;
                snippet.lefty = this.isAssignable(field);
                this.registerUsagePosition(field, range);
                return snippet;
            }
        }


        let type = (field).type;


        // Final fields are always read, never replaced by their constant initial value: constructors may assign them.

        let fieldName = (field).getInternalName();

        let snippet: Expr;

        if (field._isStatic) {
            let classIdentifier = field.classEnum.pathAndIdentifierAsDotSeparatedString;
            snippet = term(`${Helpers.classes}["${classIdentifier}"].${fieldName}`, type, range);
            snippet.variableRead = true;
        } else {
            let outerClassPraefix: string = "";
            while (outerClassLevel > 0) {
                outerClassPraefix += "." + Helpers.outerClassAttributeIdentifier;
                outerClassLevel--;
            }

            if (field.template) {
                let objectSnippet = { ...term(`${Helpers.elementRelativeToStackbase(0)}${outerClassPraefix}`, type, range), stable: true };
                snippet = apply(type, range, field.template, objectSnippet);
            } else {
                snippet = term(`${Helpers.elementRelativeToStackbase(0)}${outerClassPraefix}.${fieldName}`, type, range);
                snippet.variableRead = true;
            }

        }
        snippet.lefty = this.isAssignable(field);

        snippet.isFinalField = field._isFinal;

        if (field.innerClassCopyOfOuterClassLocalVariable) {
            this.registerUsagePosition(field.innerClassCopyOfOuterClassLocalVariable, range);
        } else {
            this.registerUsagePosition(field, range);
        }

        return snippet;
    }


    compileLiteralNode(node: ASTLiteralNode): Expr | undefined {
        let type = this.constantTypeToTypeMap[node.constantType];
        if (!type) return undefined;
        let valueAsString: string;

        switch (node.constantType) {
            case TokenType.charLiteral:
            case TokenType.stringLiteral:
                valueAsString = JSON.stringify(node.value);
                break;
            default: valueAsString = "" + node.value;
        }

        return term(valueAsString, type, node.range, node.value);
    }

    compileBinaryOperator(ast: ASTBinaryNode): Expr | undefined {

        let leftOperand = this.compileTerm(ast.leftSide, this.isAssignmentOperator(ast.operator));
        if (ast.operator == TokenType.and) {
            ast.instanceofVariables = ast.leftSide.instanceofVariables;
            ast.negatedInstanceofVariables = ast.leftSide.negatedInstanceofVariables;
            if (ast.rightSide) {
                ast.rightSide.instanceofVariables = ast.instanceofVariables;
            }
        }

        let rightOperand: Expr | undefined;
        if (ast.rightSide) {
            if (ast.rightSide?.instanceofVariables) {
                this.pushAndGetNewSymbolTable(ast.rightSide.range, false);
                ast.rightSide.instanceofVariables.forEach(v => this.currentSymbolTable.addSymbolWithoutAddingToStackframe(v));
            }
            if (this.isLambdaOrMethodReference(ast.rightSide)) {
                rightOperand = this.compileLambdaFunction(<ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode>ast.rightSide, leftOperand?.type);
            } else if (ast.operator == TokenType.assignment) {
                rightOperand = this.compileTermWithTargetType(ast.rightSide, leftOperand?.type);
            } else {
                rightOperand = this.compileTerm(ast.rightSide);
            }
            if (ast.rightSide?.instanceofVariables) {
                this.popSymbolTable();
            }
        } else if (ast.instanceofVariables) {
            this.pushAndGetNewSymbolTable({ startLineNumber: ast.operatorRange.startLineNumber, startColumn: ast.operatorRange.startColumn, endLineNumber: ast.operatorRange.endLineNumber, endColumn: ast.operatorRange.endColumn + 3 }, false);
            ast.instanceofVariables.forEach(v => this.currentSymbolTable.addSymbolWithoutAddingToStackframe(v));
            this.popSymbolTable();
        }

        if (leftOperand && rightOperand && leftOperand.type && rightOperand.type) {
            return this.compileBinaryOperation(leftOperand, rightOperand, ast);
        }

        return undefined;
    }

    /**
     * a ? b : c
     */
    compileTernaryOperator(ast: ASTTernaryNode): Expr | undefined {
        // missing parts: the parser has reported an error
        if (!ast.termIfTrue || !ast.termIfFalse) return undefined;

        let leftOperand = this.compileTerm(ast.condition, false); // a
        let firstAlternative = this.compileTerm(ast.termIfTrue);  // b
        let secondAlternative = this.compileTerm(ast.termIfFalse);  // c

        if (!this.canCastTo(leftOperand?.type, this.booleanType, "implicit")) {
            this.pushError(JCM.booleanOperandOnTernaryOperatorLefthand(), "error", ast.condition);
            return undefined;
        }

        if (!leftOperand || !firstAlternative || !secondAlternative) return undefined;
        leftOperand = this.compileCast(leftOperand, this.booleanType, "implicit");    // Boolean -> boolean
        let firstType = firstAlternative.type;
        let secondType = secondAlternative.type;

        if (!firstType || !secondType) return undefined;

        let destType: JavaType | undefined;
        if (this.canCastTo(secondType, firstType, "implicit")) {
            destType = firstType;
            secondAlternative = this.compileCast(secondAlternative, firstType, "implicit")
        } else if (this.canCastTo(firstType, secondType, "implicit")) {
            destType = secondType;
            firstAlternative = this.compileCast(firstAlternative, secondType, "implicit")
        }

        if (!destType) {
            this.pushError(JCM.ternaryOperatorTypesNotCompatible(), "error", Range.plusRange(ast.termIfTrue.range, ast.termIfFalse.range));
            return undefined;
        }

        let bothAlternativesArePureTerms = isPure(firstAlternative) && isPure(secondAlternative);
        let bothAlternativesHaveVoidType = firstAlternative.type == this.voidType && secondAlternative.type == this.voidType;

        if (bothAlternativesHaveVoidType || !bothAlternativesArePureTerms) {
            let codeOf = (alternative: Expr): Code => bothAlternativesHaveVoidType ? toStatement(alternative) : toStack(alternative).pre;

            let label1 = new Label();
            let label2 = new Label();

            return {
                pre: [
                    ...leftOperand.pre, `if(${leftOperand.value}){\n`, ...at(leftOperand.range), jump(label1), "}\n", STEP,
                    ...codeOf(secondAlternative), jump(label2), STEP,
                    label1, ...codeOf(firstAlternative), STEP,
                    label2
                ],
                value: bothAlternativesHaveVoidType ? "" : `${StepParams.stack}.pop()`,
                type: destType,
                range: ast.range
            };

        } else {
            return apply(destType, ast.range, `((§1) ? (§2) : (§3) )`, leftOperand, firstAlternative, secondAlternative);
        }


    }

    compileUnaryPrefixOperator(ast: ASTUnaryPrefixNode): Expr | undefined {

        let operand = this.compileTerm(ast.term);
        if (ast.operator == TokenType.not) {
            ast.instanceofVariables = ast.term?.negatedInstanceofVariables;
            ast.negatedInstanceofVariables = ast.term?.instanceofVariables;
        }

        return this.compileUnaryOperator(operand, ast.operator);

    }

    compilePlusPlusMinusMinusSuffixOperator(ast: ASTPlusPlusMinusMinusSuffixNode): Expr | undefined {
        let operand = this.compileTerm(ast.term, true);
        if (!operand?.type) return undefined;
        return this.compileIncrementOrDecrement(operand, ast.operator, false, ast.range);
    }

    initConstantTypeToTypeMap() {
        this.constantTypeToTypeMap[TokenType.booleanLiteral] = this.libraryTypestore.getType("boolean")!;
        this.constantTypeToTypeMap[TokenType.charLiteral] = this.libraryTypestore.getType("char")!;
        this.constantTypeToTypeMap[TokenType.integerLiteral] = this.libraryTypestore.getType("int")!;
        this.constantTypeToTypeMap[TokenType.longConstant] = this.libraryTypestore.getType("long")!;
        this.constantTypeToTypeMap[TokenType.floatLiteral] = this.libraryTypestore.getType("float")!;
        this.constantTypeToTypeMap[TokenType.doubleConstant] = this.libraryTypestore.getType("double")!;
        this.constantTypeToTypeMap[TokenType.stringLiteral] = this.libraryTypestore.getType("string")!;
        this.constantTypeToTypeMap[TokenType.keywordNull] = this.libraryTypestore.getType("null")!;
    }

    compileDereferenceAttribute(node: ASTAttributeDereferencingNode): Expr | undefined {

        let objectSnippet = this.compileTerm(node.nodeToGetObject);
        if (!objectSnippet || !objectSnippet.type) return undefined;
        let range = node.range;

        if (objectSnippet.superLevel && node.attributeIdentifier == "super") {
            return { ...objectSnippet, superLevel: objectSnippet.superLevel + 1, type: (<IJavaClass>objectSnippet.type).getExtends() };
        }

        if (objectSnippet.type instanceof JavaArrayType) {
            if (node.attributeIdentifier != 'length') {
                this.pushError(JCM.arraysOnlyHaveLengthField(node.attributeIdentifier), "error", node);
                return undefined;
            }
            return apply(this.intType, range, `(§1 || ${Helpers.throwNPE}(${Helpers.rangeArgs(range)})).length`, objectSnippet);
        }

        let objectType = objectSnippet.type;
        if (!(objectType instanceof NonPrimitiveType || objectType instanceof StaticNonPrimitiveType)) {
            this.pushError(JCM.typeHasNoFields(objectSnippet.type.identifier), "error", node);
            return undefined;
        }

        let visibility: Visibility = TokenType.keywordPublic;
        let visibilityContext = this.visibilityContext();
        if (visibilityContext) {
            if (this.isSubclassOf(visibilityContext, objectType)) {
                visibility = TokenType.keywordProtected;
                if (this.isSubclassOf(objectType, visibilityContext)) {
                    visibility = TokenType.keywordPrivate;
                }
            }
        }

        let field = objectType.getField(node.attributeIdentifier, visibility);

        if (!field && objectType instanceof StaticNonPrimitiveType) {
            let innerType = objectType.nonPrimitiveType.innerTypes.find(type => type.identifier == node.attributeIdentifier) as NonPrimitiveType;
            if (innerType) return { ...term(`${Helpers.classes}["${innerType.pathAndIdentifierAsDotSeparatedString}"]`, innerType.staticType, node.range), stable: true };
        }

        if (!field) {
            let invisibleField = objectType.getField(node.attributeIdentifier, Number.MAX_SAFE_INTEGER);

            if (invisibleField) {
                this.pushError(JCM.attributeHasWrongVisibility(node.attributeIdentifier, TokenTypeReadable[invisibleField.visibility]), "error", node);
            } else {
                this.pushError(JCM.fieldUnknown(node.attributeIdentifier), "error", node);
            }

            return undefined;
        }

        this.registerUsagePosition(field, node.range);
        let isEnum = objectType instanceof StaticNonPrimitiveType && objectType.nonPrimitiveType instanceof JavaEnum;

        /**
         * See user-defined-spritesheets.md
         */
        if (isEnum && objectType.identifier == 'SpriteLibrary') {
            let enumType = <JavaEnum>(<StaticNonPrimitiveType>objectType).nonPrimitiveType;
            let id = enumType.id;

            if (!enumType.runtimeClass) return undefined;

            let value = enumType.runtimeClass!.getSpriteLibrary(id, node.attributeIdentifier);
            if (value) {
                return { ...term(`${Helpers.classes}["SpriteLibrary"].getSpriteLibrary(${id}, "${node.attributeIdentifier}")`, enumType, node.range), isFinalField: field.isFinal() };
            }
        }

        // Final fields are always read, never replaced by their constant initial value: constructors may assign them.


        if (field._isStatic) {
            let classIdentifier = field.classEnum.pathAndIdentifierAsDotSeparatedString;
            if (field.template) {
                let code = field.template.replace("§1", `${Helpers.classes}["${classIdentifier}"]`);
                return { ...term(code, field.type, range), isFinalField: field._isFinal };
            } else {
                return { ...term(`${Helpers.classes}["${classIdentifier}"].${field.getInternalName()}`, field.type, range), lefty: this.isAssignable(field), isFinalField: field._isFinal, variableRead: true };
            }
        } else {
            let objectTemplate: string = objectSnippet.type instanceof JavaEnum ? `§1` : `(§1 || ${Helpers.throwNPE}(${Helpers.rangeArgs(range)}))`;

            if (field.template) {
                let fieldTemplate = field.template;
                let snippet = apply(field.type, range, fieldTemplate, apply(objectSnippet.type, objectSnippet.range!, objectTemplate, objectSnippet));
                let location = (object: string) => template(fieldTemplate)(template(objectTemplate)(object));
                return { ...snippet, lefty: this.isAssignable(field), isFinalField: field._isFinal, place: { parts: [objectSnippet], build: location } };
            } else {
                let fieldTemplate = `${objectTemplate}.${field.getInternalName()}`;
                let snippet = apply(field.type, range, fieldTemplate, objectSnippet);
                return {
                    ...snippet, lefty: this.isAssignable(field), isFinalField: field._isFinal, place: { parts: [objectSnippet], build: template(fieldTemplate) },
                    variableRead: isVariableReadOrStable(objectSnippet)
                };
            }

        }


    }

    /**
     * Compiles the arguments of a method call or constructor call, except lambda functions and method references
     * (their snippets are undefined, see completeArgumentsAndInferTypes). Arguments whose type depends on the
     * parameter type get a provisional snippet and are completed later on (see PendingArgument).
     */
    getParameterValueSnippets(methodCallNode: ASTMethodCallNode | ASTNewObjectNode): ArgumentSnippets {
        let snippets: (Expr | undefined)[] = [];
        let pending: (PendingArgument | undefined)[] = [];
        let withErrors: boolean = false;
        for (let parameterValueNode of methodCallNode.parameterValues) {
            if (this.isLambdaOrMethodReference(parameterValueNode)) {
                snippets.push(undefined);
                pending.push(undefined);
            } else {
                let snippet = this.compileTerm(parameterValueNode, false, argumentContext);
                pending.push((<Partial<ProvisionalArgument> | undefined>snippet)?.pending);
                if (!snippet || !snippet.type) {
                    snippets.push(undefined);
                    withErrors = true;
                } else {
                    snippets.push(snippet);
                }
            }
        }
        return {
            snippets: snippets,
            pending: pending,
            withErrors: withErrors
        };
    }

    /**
     * Stops the compilation of an argument whose type depends on its target type (see PendingArgument).
     * @param provisionalType type for overload resolution
     * @param complete rest of the compilation, gets the parameter type as target type
     * @returns snippet with the provisional type. It has no range, so its type isn't shown (see addTypePosition).
     */
    private deferArgument(provisionalType: JavaType, complete: PendingArgument): ProvisionalArgument {
        return { pre: [], value: "", type: provisionalType, pending: complete };
    }

    /**
     * Type of the parameter which gets argument i: for varargs (int... values) the element type
     */
    parameterTypeOfArgument(method: JavaMethod, i: number): JavaType {
        let parameter = method.parameters[Math.min(i, method.parameters.length - 1)];
        if (parameter.isEllipsis) return (<JavaArrayType>parameter.type).getElementType();
        return parameter.type;
    }


    /**
     * Method call. Generic methods get the type arguments inferred for this call, see searchMethod and
     * completeArgumentsAndInferTypes.
     */
    compileMethodCall(node: ASTMethodCallNode, context?: CallContext): Expr | undefined {

        let pv = this.getParameterValueSnippets(node);
        let parameterValueSnippets = pv.snippets;

        let parameterTypes = this.convertParameterValueSnippetsToParameterTypes(node.identifier, parameterValueSnippets);
        if (!parameterTypes) return undefined;

        // e.g. String in Util.<String>id(x)
        let typeArguments = this.typeArgumentsOfMethodCall(node);
        if (typeArguments === null) return undefined;

        if (!node.nodeToGetObject && !this.currentSymbolTable.classContext && node.identifier == "assertCodeReached") {
            return this.registerCodeReachedAssertion(node, parameterValueSnippets);
        }

        let receiver = this.resolveReceiver(node);
        if (!receiver) return undefined;

        let search = this.searchMethodOfReceiver(node, receiver, parameterTypes, typeArguments, parameterValueSnippets);

        if (pv.withErrors) {
            let methods = search.methods;
            if (node.rightBracketPosition) {
                this.module.pushMethodCallPosition(node.identifierRange, node.commaPositions, methods.possible, node.rightBracketPosition, methods.best);
            }
            if (methods.possible.length > 0) {
                this.registerUsagePosition(methods.best || methods.possible[0], node.identifierRange);
            }
            return undefined;
        }

        if (node.identifier == "assertCodeReached" && (!search.methods.best || search.receiver.snippet.type.identifier == "Assertions")) {
            return this.registerCodeReachedAssertion(node, parameterValueSnippets);
        }

        if (!search.methods.best) search = this.searchMethodOutsideReceiver(node, search.receiver, parameterTypes, typeArguments, parameterValueSnippets, search.methods);
        let { methods, receiver: methodReceiver } = search;
        let method = methods.best;

        if (node.rightBracketPosition) {
            this.module.pushMethodCallPosition(node.identifierRange, node.commaPositions, methods.possible, node.rightBracketPosition, method);
        }

        if (!method) {
            this.reportMethodNotFound(node, methodReceiver.snippet.type, methods, parameterTypes, typeArguments);
            return undefined;
        }

        this.registerUsagePosition(method, node.identifierRange);

        recordScratchAssetCall(this.module.scratchAssetCalls, method, node.parameterValues.map((value, i) => ({
            value: isConstant(parameterValueSnippets[i]) ? parameterValueSnippets[i]!.constant : undefined,
            range: value.range
        })));

        if (method.isAbstract && methodReceiver.snippet.superLevel > 0) {
            this.pushError(JCM.cantCallAbstractMethodOfBaseClass(method.identifier), "error", node);
        }

        let inference = methods.inference;

        let compileCall = (targetType: JavaType | undefined): Expr | undefined => {
            let instantiatedMethod = this.completeArgumentsAndInferTypes(node.parameterValues, parameterValueSnippets,
                method, inference, node.range, targetType, pv.pending);
            if (!instantiatedMethod) return undefined;
            return this.invokeMethod(node, instantiatedMethod, methodReceiver, parameterValueSnippets);
        }

        // call of a generic method as argument of another call, e.g. Optional.empty() in f(Optional.empty()):
        // the type arguments which the arguments don't determine are inferred from the parameter type (see PendingArgument)
        if (context?.mayDefer && inference?.dependsOnTargetType(method.returnParameterType)) {
            return this.deferArgument(this.provisionalTypeOfCall(method, inference), compileCall);
        }

        return compileCall(context?.targetType);
    }

    /**
     * Object on which the method is called: the term in front of the dot, otherwise this (class Assertions for
     * assertEquals, fail, ... in the main program)
     */
    private resolveReceiver(node: ASTMethodCallNode): Receiver | undefined {
        let receiver: Receiver = { snippet: undefined, checkObject: noCheck, needsNullCheck: false, isMethodOfOuterType: false, outerTypeTemplate: "" };

        if (node.nodeToGetObject) {
            let snippet = this.compileTerm(node.nodeToGetObject);
            if (!snippet?.type) return undefined;
            if (snippet.type instanceof StaticNonPrimitiveType || snippet.superLevel) return { ...receiver, snippet };
            // the object is checked for null after the arguments have been evaluated, as in java
            let range = node.nodeToGetObject.range;
            return { ...receiver, snippet, checkObject: object => Helpers.checkNPE(object, range), needsNullCheck: true };
        }

        let classContext = this.currentSymbolTable.classContext;
        if (!classContext) {
            // import static a.b.C.*: searchMethodOutsideReceiver finds the method in C
            let mayBeStaticallyImported = this.module.staticImports.some(si => si.member == "*" || si.member == node.identifier);
            if (!node.identifier.startsWith("assert") && !node.identifier.startsWith("fail") && !mayBeStaticallyImported) {
                this.pushError(JCM.methodCallOutsideClassNeedsDotSyntax(), "error", node);
                return undefined;
            }
            classContext = this.assertionsType;
        }
        return { ...receiver, snippet: { ...term(Helpers.elementRelativeToStackbase(0), classContext, EmptyRange.instance), stable: true } };
    }

    /**
     * Searches the method in the type of the receiver; if there is none, among the methods declared in the main
     * program and the methods of String objects. Returns the receiver on which the method found has to be called.
     */
    private searchMethodOfReceiver(node: ASTMethodCallNode, receiver: Receiver, parameterTypes: JavaType[],
        typeArguments: NonPrimitiveType[] | undefined, argumentSnippets: (Expr | undefined)[]): MethodSearch {
        let type = receiver.snippet.type;
        let isConstructorCall = node.identifier == "" && (node.nodeToGetObject?.kind == TokenType.keywordThis || node.nodeToGetObject?.kind == TokenType.keywordSuper);

        let methods = this.searchMethod(node.identifier, type, parameterTypes, isConstructorCall,
            type instanceof StaticNonPrimitiveType, true, node.identifierRange, typeArguments, argumentSnippets);
        if (methods.best) return { methods, receiver };

        if ((<NonPrimitiveType>type).isMainClass) {
            let globalMethod = this.searchGlobalMethod(node.identifier, parameterTypes, node.identifierRange, typeArguments, argumentSnippets);
            if (globalMethod) {
                let snippet: Expr = { ...term(`${Helpers.classes}["${globalMethod.staticMainClass.identifier}"]`, globalMethod.staticMainClass, node.identifierRange), stable: true };
                return {
                    methods: { ...methods, best: globalMethod.method, inference: globalMethod.inference },
                    receiver: { ...receiver, snippet, checkObject: noCheck, needsNullCheck: false }
                };
            }
        }

        // Methods of class String which are not declared for primitive strings (e.g. step-aware methods
        // like formatted(Object... args)) are called on the boxed value:
        if (type == this.stringType) {
            let stringMethods = this.searchMethod(node.identifier, this.stringNonPrimitiveType, parameterTypes, false, false, true, node.identifierRange, typeArguments, argumentSnippets);
            if (stringMethods.best) {
                let snippet = this.box(map(receiver.snippet, receiver.checkObject));
                return { methods: stringMethods, receiver: { ...receiver, snippet, checkObject: noCheck, needsNullCheck: false } };
            }
        }

        return { methods, receiver };
    }

    /**
     * Methods which aren't methods of the receiver: assertion methods (assertEquals, fail, ...) and, for calls
     * without object, methods of enclosing classes.
     * @param methods result of searchMethodOfReceiver
     */
    private searchMethodOutsideReceiver(node: ASTMethodCallNode, receiver: Receiver, parameterTypes: JavaType[],
        typeArguments: NonPrimitiveType[] | undefined, argumentSnippets: (Expr | undefined)[], methods: MethodCandidates): MethodSearch {

        if (node.identifier.startsWith("assert") || node.identifier.startsWith("fail")) {
            methods = this.searchMethod(node.identifier, this.assertionsType, parameterTypes, false, receiver.snippet.type instanceof StaticNonPrimitiveType, true, node.identifierRange, typeArguments, argumentSnippets);
            if (methods.best) return { methods, receiver };
        }

        if (node.nodeToGetObject) return { methods, receiver };

        // import static a.b.C.*; makes the static methods of C callable by their simple name. Methods of the
        // class and of its enclosing classes come first, as in Java.
        let searchStaticImports = (): MethodSearch => {
            if (this.module.staticImports.length == 0) return { methods, receiver };
            let staticallyImported = this.searchStaticallyImportedMethod(node, parameterTypes, typeArguments, argumentSnippets);
            return staticallyImported ? staticallyImported(receiver) : { methods, receiver };
        }

        let klass: NonPrimitiveType | StaticNonPrimitiveType | undefined = this.currentSymbolTable.classContext;
        if (!klass) return searchStaticImports();

        let outerType: NonPrimitiveType | StaticNonPrimitiveType | undefined = klass.outerType;
        let outerTypeTemplate: string = "";
        // Objects of static nested classes and of anonymous classes or lambda functions declared in a static
        // context don't reference an object of their enclosing class, so only its static methods are callable.
        let outerObjectAvailable: boolean = true;
        while (outerType) {
            if (!(klass instanceof JavaClass) || klass.isStatic || outerType instanceof StaticNonPrimitiveType) outerObjectAvailable = false;
            let outerNonPrimitiveType = outerType instanceof StaticNonPrimitiveType ? outerType.nonPrimitiveType : outerType;
            outerTypeTemplate += "." + Helpers.outerClassAttributeIdentifier;

            methods = this.searchMethod(node.identifier, outerNonPrimitiveType, parameterTypes, false, !outerObjectAvailable, true, node.identifierRange, typeArguments, argumentSnippets);
            if (methods.best) {
                if (!methods.best.isStatic) this.outerClassFieldAccessTracker.onAccessHappened();
                return { methods, receiver: { ...receiver, isMethodOfOuterType: true, outerTypeTemplate: outerTypeTemplate } };
            }
            klass = outerNonPrimitiveType;
            outerType = outerNonPrimitiveType.outerType;
        }

        return searchStaticImports();
    }

    /**
     * The static method of a class named in an `import static` that fits the call, and the receiver to call it on
     */
    private searchStaticallyImportedMethod(node: ASTMethodCallNode, parameterTypes: JavaType[],
        typeArguments: NonPrimitiveType[] | undefined, argumentSnippets: (Expr | undefined)[]): ((receiver: Receiver) => MethodSearch) | undefined {
        for (let staticImport of this.module.staticImports) {
            if (staticImport.member != "*" && staticImport.member != node.identifier) continue;
            let staticType = staticImport.type.staticType;
            let methods = this.searchMethod(node.identifier, staticType, parameterTypes, false, true, true,
                node.identifierRange, typeArguments, argumentSnippets);
            if (methods.best) {
                let snippet: Expr = { ...term(`${Helpers.classes}["${staticImport.type.pathAndIdentifierAsDotSeparatedString}"]`, staticType, node.identifierRange), stable: true };
                return receiver => ({ methods, receiver: { ...receiver, snippet, checkObject: noCheck, needsNullCheck: false, isMethodOfOuterType: false, outerTypeTemplate: "" } });
            }
        }
        return undefined;
    }

    /**
     * Tells why no method fits: wrong number of type arguments, wrong visibility, ... or none at all
     */
    private reportMethodNotFound(node: ASTMethodCallNode, objectType: JavaType, methods: MethodCandidates, parameterTypes: JavaType[],
        typeArguments: NonPrimitiveType[] | undefined) {

        let invisibleMethod = this.searchMethod(node.identifier, objectType, parameterTypes, false, objectType instanceof StaticNonPrimitiveType, false, node.identifierRange, typeArguments).best;

        // e.g. add(E e) of Collection<? extends Number>: parameter accepts only null (see Substitution)
        let methodWithParameterForNullOnly = methods.possible.find(m => m.parameters.some(p => p.type === TypeFactory.nullType));

        // e.g. Util.<String, Integer>id(x) for <T> T id(T t)
        let methodWithOtherNumberOfTypeParameters = typeArguments
            && methods.possible.find(m => m.isGeneric() && m.genericTypeParameters.length != typeArguments.length);

        if (methodWithOtherNumberOfTypeParameters) {
            this.pushError(JCM.wrongNumberOfTypeArgumentsOfMethod(node.identifier, methodWithOtherNumberOfTypeParameters.genericTypeParameters.length, typeArguments.length), "error", node.range);
        } else if (invisibleMethod) {
            this.pushError(JCM.methodHasWrongVisibility(node.identifier, TokenTypeReadable[invisibleMethod.visibility]), "error", node);
        } else if (methodWithParameterForNullOnly) {
            this.pushError(JCM.wildcardParameterOnlyAcceptsNull(objectType.toString(), node.identifier), "error", node.range);
        } else {
            this.pushError(JCM.cantFindMethod(), "error", node.range);
        }
    }

    /**
     * Explicit type arguments of a call of a generic method, e.g. String in Util.<String>id(x) (the TypeNodeResolver
     * has resolved them)
     * @returns undefined if there are none, null if one of them is erroneous (the error has been reported)
     */
    private typeArgumentsOfMethodCall(node: ASTMethodCallNode): NonPrimitiveType[] | undefined | null {
        if (!node.typeArguments) return undefined;
        let typeArguments: NonPrimitiveType[] = [];
        for (let typeNode of node.typeArguments) {
            let type = typeNode.resolvedType;
            if (!type) return null;      // unknown type or wildcard: error has been reported
            if (type.isPrimitive) {
                this.pushError(JCM.noPrimitiveTypeForGenericParameter(type.identifier), "error", typeNode.range);
                return null;
            }
            typeArguments.push(<NonPrimitiveType>type);       // reference type or array type
        }
        return typeArguments;
    }

    /**
     * Type of a call of a generic method whose type depends on its target type (see PendingArgument), for overload
     * resolution: the raw type for Optional<T> (e.g. Optional.empty()), the null type for T. Both fit to every
     * parameterization (see TypeRelations.isSubtype).
     */
    private provisionalTypeOfCall(method: JavaMethod, inference: InferenceContext): JavaType {
        let returnType = method.returnParameterType!;
        if (returnType.kind == "typeVariable" && inference.variablesIn(returnType).length > 0) return this.nullType;
        let type = inference.resolve().applyRead(returnType);
        return type instanceof NonPrimitiveType ? TypeFactory.rawOf(type) : type;
    }

    /**
     * Last part of compileMethodCall: calls method (with the type arguments inferred for this call) on the receiver
     */
    private invokeMethod(node: ASTMethodCallNode, method: JavaMethod, receiver: Receiver, parameterValueSnippets: (Expr | undefined)[]): Expr {
        let { snippet: objectSnippet, checkObject, needsNullCheck: objectNeedsNullCheck,
            isMethodOfOuterType: methodOfOuterType, outerTypeTemplate } = receiver;

        parameterValueSnippets = this.castParameterValuesAndPackEllipsis(parameterValueSnippets, method, node.range);
        let returnParameterType = method.returnParameterType;
        if (returnParameterType == ThisType.this()) {
            returnParameterType = objectSnippet.type;
        }

        returnParameterType = returnParameterType || this.voidType;

        // if(node.identifier == "addBlockSquareWithTiles") debugger;
        // cast parameter values

        if (method.constantFoldingFunction) {
            let allParametersConstant: boolean = !parameterValueSnippets.some(v => !isConstant(v!))
            if (allParametersConstant && (method.isStatic || !objectNeedsNullCheck && isConstant(objectSnippet))) {
                let constantValues = parameterValueSnippets.map(p => p!.constant);
                let result = method.isStatic ? method.constantFoldingFunction(...constantValues) : method.constantFoldingFunction(objectSnippet.constant, ...constantValues);

                let resultAsString: string = "";

                if (method.returnParameterType instanceof JavaArrayType && Array.isArray(result)) {
                    if (this.isStringOrChar(method.returnParameterType.elementType)) {
                        resultAsString = "[" + result.map(r => `"${r}"`).join(", ") + "]";
                    } else {
                        resultAsString = "[" + result.map(r => "" + r).join(", ") + "]";
                    }
                } else {
                    resultAsString = typeof result == "string" ? `"${result}"` : "" + result;
                }

                return term(resultAsString, returnParameterType, node.range, result);
            }
        }

        let callingConvention: CallingConvention = method.hasImplementationWithNativeCallingConvention || method.template ? "native" : "java";
        if (callingConvention == "native") {
            let isFinalOrStatic = (objectSnippet.type instanceof IJavaClass && objectSnippet.type.isFinal) || method.isFinal || method.isStatic;
            if (!isFinalOrStatic) {
                if (method.classEnumInterface instanceof IJavaInterface) {
                    callingConvention = "java";
                } else if (this.module.moduleManager && this.module.moduleManager.overriddenOrImplementedMethodPaths[method.getPathWithMethodIdentifier()]) {
                    callingConvention = "java";
                }
            }
        }

        // For library functions like Math.sin, Math.abs, ... we use templates to compile to nativ javascript functions:
        if (method.template) {
            if (method.isStatic) {
                return apply(returnParameterType, node.range, method.template, ...(<Expr[]>parameterValueSnippets));
            } else if (callingConvention == "native") {
                let methodTemplate = template(method.template);
                return combine(returnParameterType, node.range, [objectSnippet, ...(<Expr[]>parameterValueSnippets)],
                    (object, ...parameters) => methodTemplate(checkObject(object), ...parameters));
            }
        }


        let objectTemplate: string;
        if (methodOfOuterType && method.isStatic) {
            // static method of an enclosing class: neither the current object nor the current class knows it
            let classIdentifier = (<NonPrimitiveType>method.classEnumInterface).pathAndIdentifierAsDotSeparatedString;
            objectTemplate = `${Helpers.classes}["${classIdentifier}"].${method.getRuntimeName(callingConvention)}(`
        } else if (objectSnippet.type instanceof StaticNonPrimitiveType) {
            objectTemplate = `§1.${method.getRuntimeName(callingConvention)}(`
        } else if (objectSnippet.superLevel && !method.isConstructor) {   // constructors of class and base class have distinct names as they include class identifier
            let classIdentifier = (<IJavaClass>objectSnippet.type).pathAndIdentifierAsDotSeparatedString;
            if (method.isStatic) {
                objectTemplate = `${Helpers.classes}["${classIdentifier}"].${method.getRuntimeName(callingConvention)}(`
            } else {
                objectTemplate = `${Helpers.classes}["${classIdentifier}"].prototype`
                    + `.${method.getRuntimeName(callingConvention)}.call(§1,`;
            }
        } else {
            if (method.isStatic) {
                objectTemplate = `§1.constructor.${method.getRuntimeName(callingConvention)}(`
            } else {
                objectTemplate = `§1${outerTypeTemplate}.${method.getRuntimeName(callingConvention)}(`
            }
        }

        if (callingConvention == "java") {
            objectTemplate += `${StepParams.thread}` +
                (method.isStatic ? '' : `, undefined`) +     // non-static methods have callback-function as second parameter
                (parameterValueSnippets.length > 0 ? ", " : "");
        }

        objectTemplate += placeholders(2, parameterValueSnippets.length) + ")";

        let callTemplate = template(objectTemplate);
        let snippet = combine(returnParameterType, node.range, [objectSnippet, ...(<Expr[]>parameterValueSnippets)],
            (object, ...parameters) => callTemplate(checkObject(object), ...parameters));

        if (callingConvention == "java") {
            snippet = javaCall(snippet, returnParameterType != this.voidType);
        }

        return snippet;
    }

    /**
     * Static method of the main program of one of the modules
     * @param typeArguments explicit type arguments of the call (see searchMethod)
     */
    searchGlobalMethod(identifier: string, parameterTypes: (JavaType | undefined)[], methodCallRange: IRange,
        typeArguments?: NonPrimitiveType[], argumentSnippets?: (Expr | undefined)[]): { method: JavaMethod, inference?: InferenceContext, staticMainClass: StaticNonPrimitiveType } | undefined {
        for (let mainClass of this.compiledTypesTypestore.getMainClasses()) {
            let methods = this.searchMethod(identifier, mainClass.staticType,
                parameterTypes, false, true, false, methodCallRange, typeArguments, argumentSnippets
            )
            if (methods.best) {
                return {
                    method: methods.best,
                    inference: methods.inference,
                    staticMainClass: mainClass.staticType
                }
            }
        }

        return undefined;
    }

    isStringOrChar(type: JavaType) {
        return type == this.stringType || type == this.charType;
    }

    registerCodeReachedAssertion(node: ASTMethodCallNode, parameterValues: (Expr | undefined)[]): Expr | undefined {
        if (parameterValues.length != 1 || parameterValues[0]?.type != this.stringType || !isConstant(parameterValues[0])) {
            this.pushError(JCM.assertCodeReachedNeedsStringParameter(), "error", node);
            return undefined;
        }
        let message = <string>parameterValues[0].constant;
        let codeReachedAssertion = new CodeReachedAssertion(message, this.module, node.range);
        this.module.codeReachedAssertions.registerAssertion(codeReachedAssertion);

        return term(`${Helpers.registerCodeReached}("${codeReachedAssertion.key}")`, undefined, node.range);
    }

    convertParameterValueSnippetsToParameterTypes(methodIdentifier: string, parameterSnippets: Expr[]): (JavaType | undefined)[] {
        let parameterTypes: (JavaType | undefined)[] = [];
        for (let i = 0; i < parameterSnippets.length; i++) {
            let snippet = parameterSnippets[i];
            let type = snippet?.type;
            if (type == this.voidType) {
                this.pushError(JCM.voidTypeNotAllowedAsParameterType(methodIdentifier), "error", snippet.range);
                return undefined;
            }
            parameterTypes.push(snippet?.type || undefined);
        }
        return parameterTypes;
    }

    /**
     * Overload resolution: searches the method of objectType with the given identifier which fits best to the
     * argument types (the fewest casts). For generic methods the type arguments are inferred from the arguments, see
     * InferenceContext. Lambda arguments (parameterTypes[i] undefined) are compiled later on with the parameter types
     * of the chosen method, see completeArgumentsAndInferTypes.
     * @param typeArguments explicit type arguments of the call, e.g. String in Util.<String>id(x). Generic methods
     *          get them instead of inferred ones (and have to have as many type parameters), other methods ignore them
     *          (as in java).
     * @param argumentSnippets compiled arguments (if known): a double constant fits to a float parameter
     *          (see isDoubleConstantForFloat)
     * @returns best: the chosen method, inference: its inference context if it's generic
     */
    searchMethod(identifier: string, objectType: JavaType, parameterTypes: (JavaType | undefined)[],
        isConstructor: boolean, hasToBeStatic: boolean, takingVisibilityIntoAccount: boolean,
        methodCallPosition: IRange, typeArguments?: NonPrimitiveType[], argumentSnippets?: (Expr | undefined)[]): MethodCandidates {

        if (objectType == this.stringType) objectType = this.primitiveStringClass.type;

        let possibleMethods: JavaMethod[];

        if (objectType instanceof StaticNonPrimitiveType) {
            possibleMethods = objectType.getPossibleMethods(identifier, isConstructor, hasToBeStatic);
        } else if (objectType instanceof NonPrimitiveType) {
            possibleMethods = objectType.getPossibleMethods(identifier, isConstructor, hasToBeStatic);
            if (objectType instanceof IJavaInterface || objectType instanceof TypeVariable) {
                possibleMethods = possibleMethods.concat(this.objectType.getPossibleMethods(identifier, isConstructor, hasToBeStatic));
            }
        } else {
            return { best: undefined, possible: [] };
        }

        possibleMethods = possibleMethods.filter(m => m.parameters.length >= parameterTypes.length || m.parameters.length > 0 && m.parameters[m.parameters.length - 1]?.isEllipsis);

        if (takingVisibilityIntoAccount) {
            possibleMethods = possibleMethods.filter(m => {
                if (m.visibility == TokenType.keywordPublic) return true;
                if (m.visibility == TokenType.keywordPrivate) {
                    let mClassIdentifier = m.classEnumInterface.identifier;
                    if (this.classOfCurrentlyCompiledStaticInitialization) return this.classOfCurrentlyCompiledStaticInitialization.identifier == mClassIdentifier;
                    let visibilityContext = this.visibilityContext();
                    if (visibilityContext) return visibilityContext.identifier == mClassIdentifier;
                    return false;
                }
                if (m.visibility == TokenType.keywordProtected) {
                    let mClassIdentifier = m.classEnumInterface.identifier;
                    if (this.classOfCurrentlyCompiledStaticInitialization) return this.classOfCurrentlyCompiledStaticInitialization.identifier == mClassIdentifier;
                    let visibilityContext = this.visibilityContext();
                    if (visibilityContext) return this.isSubclassOf(visibilityContext, m.classEnumInterface);
                    return false;
                }
            })
        }

        let bestMethodSoFar: JavaMethod | undefined;
        let bestInferenceSoFar: InferenceContext | undefined;
        let castsNeededWithBestMethodSoFar: number = Number.MAX_SAFE_INTEGER;

        // generic method whose inferred types contradict each other or don't fit to the declared bounds: chosen only
        // if there's no other method, so that compileMethodCall reports these errors
        let methodWithInferenceErrors: { method: JavaMethod, inference: InferenceContext } | undefined;

        // primitive type string and class String are considered the same here
        let isString = (type: JavaType) => type == this.stringType || type == this.stringNonPrimitiveType;

        for (let method of possibleMethods) {

            if (!method.canTakeNumberOfParameters(parameterTypes.length)) continue;

            let explicitTypeArguments = method.isGeneric() ? typeArguments : undefined;
            if (explicitTypeArguments && explicitTypeArguments.length != method.genericTypeParameters.length) continue;
            let inference = method.isGeneric() ? new InferenceContext(method, this.inferenceEnvironment, explicitTypeArguments) : undefined;
            // with explicit type arguments the parameter types are known, nothing is inferred from the arguments
            let explicitSubstitution = explicitTypeArguments ? new Substitution(method.genericTypeParameters, explicitTypeArguments) : undefined;

            let castsNeeded: number = 0;
            let ellipsisType: JavaType | undefined;

            let suitable: boolean = true;
            for (let i = 0; i < parameterTypes.length; i++) {
                let fromType = parameterTypes[i];

                if (!fromType) {
                    // Lambdas are compiled after overload selection. They can
                    // only target a functional interface, never an ordinary
                    // class overload with the same number of arguments.
                    const parameter = method.parameters[Math.min(i, method.parameters.length - 1)];
                    const target = parameter?.isEllipsis
                        ? (<JavaArrayType>parameter.type).getElementType() : parameter?.type;
                    if (!(target instanceof IJavaInterface) || !target.isFunctionalInterface()) {
                        suitable = false;
                        break;
                    }
                    continue;
                }

                let toType = ellipsisType;
                if (!toType) {
                    let parameter = method.parameters[i];
                    if (!parameter) continue;
                    if (parameter.isEllipsis) {
                        toType = (<JavaArrayType>parameter.type).getElementType();
                        ellipsisType = toType;
                    } else {
                        toType = parameter.type;
                    }
                }
                if (explicitSubstitution) toType = explicitSubstitution.applyWrite(toType);

                if (inference?.mentionsVariables(toType)) {
                    if (!inference.addArgument(fromType, toType)) {
                        suitable = false;
                        break;
                    }
                    if (fromType != toType) castsNeeded++;
                } else if (fromType != toType) {
                    if (!(TypeRelations.isSameType(fromType, toType) || isString(fromType) && isString(toType))) {
                        if (this.canCastTo(fromType, toType, "implicit")) {
                            if (isString(toType)) {
                                castsNeeded += 3;
                            } else if (toType == this.objectType) {
                                castsNeeded += 2;
                            } else if (this.isBoxingFollowedByWidening(fromType, toType)) {
                                // int -> Number: worse than int -> Integer or int -> long, better than int -> Object
                                castsNeeded += 1.5;
                            } else {
                                castsNeeded++;
                            }
                        } else if (this.isDoubleConstantForFloat(argumentSnippets?.[i], toType)) {
                            castsNeeded++;
                        } else {
                            suitable = false;
                            break;
                        }
                    }
                }

                if (castsNeeded >= castsNeededWithBestMethodSoFar) {
                    suitable = false;
                    break;
                }
            }

            if (suitable && inference) {
                let errors: ErrormessageWithId[] = [];
                inference.resolve(undefined, errors);
                if (errors.length > 0) {
                    methodWithInferenceErrors ??= { method: method, inference: inference };
                    suitable = false;
                }
            }

            if (suitable && castsNeeded < castsNeededWithBestMethodSoFar) {
                bestMethodSoFar = method;
                bestInferenceSoFar = inference;
                castsNeededWithBestMethodSoFar = castsNeeded;
            }
        }

        if (!bestMethodSoFar && methodWithInferenceErrors) {
            return { best: methodWithInferenceErrors.method, possible: possibleMethods, inference: methodWithInferenceErrors.inference };
        }

        return { best: bestMethodSoFar, possible: possibleMethods, inference: bestInferenceSoFar };
    }

    /**
     * Compiles the arguments of a call of method which need their parameter type: lambda functions, method references
     * and arguments whose type depends on it (see PendingArgument). If method is generic, its type arguments are
     * inferred (see InferenceContext): first from the other arguments and from targetType, then these arguments get
     * the types inferred so far, and their types (for lambda functions: the types of their return values) give further
     * bounds.
     * @param targetType type expected by the context of the call (see CallContext)
     * @param pending rest of the compilation of the arguments which depend on their parameter type
     * @returns method with the inferred types (method itself if it isn't generic), undefined if an argument couldn't
     *          be compiled
     */
    completeArgumentsAndInferTypes(argumentNodes: ASTTermNode[], argumentSnippets: (Expr | undefined)[],
        method: JavaMethod, inference: InferenceContext | undefined, range: IRange, targetType?: JavaType,
        pending?: (PendingArgument | undefined)[]): JavaMethod | undefined {

        // the target type comes before lambda functions and pending arguments, which may need the type parameters it
        // determines, e.g. T in Comparator<String> c = comparing(s -> s.length()) with <T> Comparator<T> comparing(Function<T, Integer> key)
        if (inference && targetType && method.returnParameterType) inference.addTargetType(method.returnParameterType, targetType);

        for (let i = 0; i < argumentNodes.length; i++) {
            let complete = pending?.[i];
            if (!complete) continue;
            let parameterType = this.parameterTypeOfArgument(method, i);
            let targetTypeOfArgument = parameterType;
            if (inference?.mentionsVariables(parameterType)) {
                // e.g. List<String> for List<T> in <T> List<T> concat(List<T> a, List<T> b) called as concat(strings, new ArrayList<>())
                targetTypeOfArgument = inference.resolve(inference.variablesIn(parameterType)).applyWrite(parameterType);
            }
            let snippet = complete(targetTypeOfArgument);
            if (!snippet?.type) return undefined;
            this.addTypePosition(snippet);
            argumentSnippets[i] = snippet;
            // a type which doesn't fit is reported when the argument is cast to the parameter type
            if (inference?.mentionsVariables(parameterType)) inference.addArgument(snippet.type, parameterType);
        }

        let lambdaIndices: number[] = [];

        for (let i = 0; i < argumentNodes.length; i++) {
            let argumentNode = argumentNodes[i];
            if (this.isLambdaOrMethodReference(argumentNode)) {
                let parameterType = this.parameterTypeOfArgument(method, i);
                if (inference?.mentionsVariables(parameterType)) {
                    // e.g. T in map(list, x -> x.length()) for <T, R> List<R> map(List<T> list, Function<T, R> f)
                    parameterType = inference.resolve(inference.inputVariablesOf(parameterType)).applyWrite(parameterType);
                }
                let snippet = this.compileLambdaFunction(<ASTLambdaFunctionDeclarationNode | ASTMethodReferenceNode>argumentNode, parameterType, inference);
                if (!snippet) return undefined;
                argumentSnippets[i] = snippet;
                lambdaIndices.push(i);
            } else if (!argumentSnippets[i]) {
                return undefined;
            }
        }

        if (!inference) return method;

        let errors: ErrormessageWithId[] = [];
        let instantiatedMethod = MemberTypes.instantiateGenericMethod(method, inference.resolve(undefined, errors));
        if (errors.length > 0) {
            // the arguments don't fit to the inferred types anyway, so no further errors about them
            errors.forEach(error => this.pushError(error, "error", range));
            return undefined;
        }

        // The objects of lambda functions implement the functional interface with the type parameters which were
        // still unknown when they were compiled (e.g. R in Function<Integer, R>).
        for (let i of lambdaIndices) {
            argumentSnippets[i] = { ...argumentSnippets[i]!, type: this.parameterTypeOfArgument(instantiatedMethod, i) };
        }

        return instantiatedMethod;
    }


}
