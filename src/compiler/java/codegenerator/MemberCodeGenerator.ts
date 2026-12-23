import { SettingsStore } from "../../../client/settings/SettingsStore.ts";
import { Program } from "../../common/interpreter/Program";
import { EmptyRange, IRange, Range } from "../../common/range/Range.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaTypeStore } from "../module/JavaTypeStore";
import { ASTAnnotationNode, ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTFieldDeclarationNode, ASTInstanceInitializerNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, ASTStatementNode, ASTStaticInitializerNode } from "../parser/AST";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType.ts";
import { JavaAnnotation } from "../types/JavaAnnotation.ts";
import { IJavaClass, JavaClass } from "../types/JavaClass.ts";
import { JavaEnum } from "../types/JavaEnum.ts";
import { JavaField } from "../types/JavaField.ts";
import { JavaInterface } from "../types/JavaInterface.ts";
import { JavaMethod } from "../types/JavaMethod.ts";
import { JavaParameter } from "../types/JavaParameter.ts";
import { NonPrimitiveType } from "../types/NonPrimitiveType.ts";
import { at, CALL_STEP, Code, isEmptyCode, link, returnOp, STEP } from "./Code";
import { statement, term, toStatement } from "./Expr";
import { FlowAnalyzer } from "./FlowAnalyzer.ts";
import { classObject, constructorCall, DI_INSTANCES, storeOuterObject, THIS } from "./GeneratedCode.ts";
import { Helpers } from "./Helpers.ts";
import { JavaSymbolTable } from "./JavaSymbolTable.ts";
import { installJavaStubs } from "./RuntimeClasses.ts";
import { explicitConstructorCall, StatementCodeGenerator } from "./StatementCodeGenerator";

/**
 * Compiles the members of classes, interfaces and enums: methods and constructors (also the standard constructors
 * which MemberBuilder declares), initializers of fields and initializer blocks.
 */
export abstract class MemberCodeGenerator extends StatementCodeGenerator {

    constructor(module: JavaCompiledModule, libraryTypestore: JavaTypeStore, compiledTypesTypestore: JavaTypeStore,
        settingsStore: SettingsStore | undefined) {
        super(module, libraryTypestore, compiledTypesTypestore, settingsStore);
    }

    /**
     * Compiles a method body, a lambda body or a part of an initializer. Everything that belongs to the body which is
     * being compiled is saved before and restored afterwards: method bodies of lambda functions and anonymous classes
     * are compiled in the middle of other bodies.
     * @param method undefined for initializers
     * @param staticInitializationOf class whose static initializer is being compiled (see registerStaticFieldRead)
     */
    protected compileBody<T>(parameters: JavaParameter[], method: JavaMethod | undefined, compile: () => T,
        staticInitializationOf?: NonPrimitiveType): T {
        const saved = [this.flow, this.breakStack, this.continueStack, this.enclosingBlocks,
            this.classOfCurrentlyCompiledStaticInitialization, this.switchExpressionStack] as const;

        this.flow = new FlowAnalyzer(parameters);
        this.breakStack = [];
        this.continueStack = [];
        this.enclosingBlocks = [];
        this.switchExpressionStack = [];
        this.classOfCurrentlyCompiledStaticInitialization = staticInitializationOf;

        try {
            const result = compile();
            this.flow.end(method, this.module.errors);
            return result;
        } finally {
            [this.flow, this.breakStack, this.continueStack, this.enclosingBlocks,
                this.classOfCurrentlyCompiledStaticInitialization, this.switchExpressionStack] = saved;
        }
    }

    /**
     * Compiles the parts of the static or the instance initializer of a type: the initializers of its static/instance
     * fields and its static/instance initializer blocks, in the order of their declaration. Each of them is a body of
     * its own (see compileBody), they share the stack frame of the current symbol table.
     */
    protected compileInitializerParts(node: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode,
        type: JavaClass | JavaEnum | JavaInterface, isStatic: boolean): Code {
        const code: Code = [];

        for (const member of node.fieldsOrInstanceInitializers) {
            let compile: (() => Code | undefined) | undefined;
            switch (member.kind) {
                case TokenType.fieldDeclaration:
                    // fields of interfaces are implicitly static (see MemberBuilder), duplicates have no JavaField
                    let field = member.resolvedField;
                    if (field?._isStatic == isStatic) compile = () => this.compileFieldDeclaration(member, field!, type);
                    break;
                case TokenType.staticInitializerBlock:
                    if (isStatic) compile = () => this.compileInitializerBlock(member);
                    break;
                case TokenType.instanceInitializerBlock:
                    if (!isStatic) compile = () => this.compileInitializerBlock(member);
                    break;
            }
            if (compile) code.push(...this.compileBody([], undefined, () => compile!() ?? [], isStatic ? type : undefined));
        }

        return code;
    }

    /**
     * Compiles the instance initializer of a class or enum into a program of its own, which the constructors call after
     * the constructor of the base class (see instanceInitializerCall): the initializers of its instance fields, its
     * instance initializer blocks and the injection of dependencies. Its stack frame: [this, local variables of the
     * instance initializer blocks]. type.instanceInitializer stays undefined if there is nothing to initialize.
     */
    protected compileInstanceInitializer(node: ASTClassDefinitionNode | ASTEnumDefinitionNode, type: JavaClass | JavaEnum) {
        const symbolTable = this.pushAndGetNewSymbolTable(node.range, true, type);
        const code = [...this.compileInitializerParts(node, type, false), ...this.dependencyInjectionCode(node, type)];
        this.popSymbolTable();

        type.instanceInitializer = isEmptyCode(code) ? undefined : this.buildInitializer(code, symbolTable, type.identifier + ".instanceInitializer");
    }

    /**
     * Static or instance initializer block. Its local variables are on the stack frame of the static/instance
     * initializer.
     */
    private compileInitializerBlock(node: ASTStaticInitializerNode | ASTInstanceInitializerNode): Code {
        this.pushAndGetNewSymbolTable(node.range, false);
        const code = this.compileStatementSequence(node.statements);
        this.popSymbolTable();
        return code;
    }

    /**
     * Program of a static initializer, an instance initializer or of the creation of an @Instance object
     * @param symbolTable gives the program's stack frame
     */
    protected buildInitializer(code: Code, symbolTable: JavaSymbolTable, identifier: string): Program {
        let program = new Program(this.module, symbolTable, identifier);
        if (code.length > 0) {
            code.push(returnOp());
        }
        link(code, program, "Initialize " + identifier);
        return program;
    }

    /**
     * Assignments of the objects of the classes annotated with @Instance("name") to the fields annotated with
     * @Inject("name"), see CodeGenerator.compileDependencyInjectionInstance
     */
    private dependencyInjectionCode(node: ASTClassDefinitionNode | ASTEnumDefinitionNode, classContext: JavaClass | JavaEnum): Code {
        if (!(classContext instanceof JavaClass)) return [];
        if (!node.hasInjectedFields) return []; // optimization to avoid iterating through all fields if there are none with @Inject annotation

        const code: Code = [];
        for (const fieldOrInit of node.fieldsOrInstanceInitializers) {
            if (fieldOrInit.kind !== TokenType.fieldDeclaration || fieldOrInit.isStatic) continue;

            const instanceName = fieldOrInit.annotations?.find(a => a.identifier === "Inject")?.parameter;
            const field = fieldOrInit.resolvedField;
            if (!instanceName || !field) continue;

            code.push(`${THIS}.${field.getInternalName()} = (${DI_INSTANCES} && ${DI_INSTANCES}["${instanceName}"]) || null;\n`,
                ...at(fieldOrInit.range));
        }
        return code;
    }

    /**
     * Compiles the standard constructors of klass which need code of their own (see
     * MemberBuilder.buildStandardConstructorsOf).
     */
    protected compileStandardConstructors(klass: JavaClass) {
        for (const method of klass.methods) {
            if (method.superConstructor) this.compileStandardConstructor(method, method.superConstructor, klass);
        }
    }

    /**
     * Standard constructor which calls the constructor of the base class with the same parameters and then the
     * instance initializer
     */
    private compileStandardConstructor(method: JavaMethod, baseConstructor: JavaMethod, classContext: JavaClass) {
        const symbolTable = this.pushAndGetNewSymbolTable(EmptyRange.instance, true, classContext, method);
        if (method.hasOuterClassParameter) symbolTable.insertInvisibleParameter();     // position 1: enclosing object
        for (const parameter of method.parameters) symbolTable.addSymbol(parameter);
        this.popSymbolTable();

        const args = method.parameters.map(p => Helpers.elementRelativeToStackbase(p.stackframePosition!));
        if (baseConstructor.hasOuterClassParameter) args.unshift(this.outerObjectForConstructorCall(classContext, baseConstructor));

        const code: Code = [
            ...(method.hasOuterClassParameter ? [storeOuterObject()] : []),
            ...toStatement(constructorCall(THIS, baseConstructor, args, baseConstructor.classEnumInterface)),
            ...this.instanceInitializerCall(classContext),
            STEP, returnOp(THIS)
        ];

        method.program = new Program(this.module, symbolTable, classContext.identifier + "." + method.identifier);
        link(code, method.program, "Constructor " + method.program.methodIdentifierWithClass);

        if (classContext.runtimeClass) installJavaStubs(classContext.runtimeClass, method, false);
    }


    /**
     * Compiles the implicit canonical constructor and the implicit accessors of a record (see
     * MemberBuilder.buildRecordMembers): members without AST node.
     */
    protected compileImplicitRecordMembers(klass: JavaClass) {
        if (!klass.isRecord()) return;
        for (const method of klass.methods) {
            if (!method.isImplicit) continue;
            if (method.isConstructor) {
                this.compileImplicitCanonicalConstructor(method, klass);
            } else if (method.recordComponent) {
                this.compileImplicitAccessor(method, method.recordComponent, klass);
            }
        }
    }

    /**
     * Implicit canonical constructor of a record: calls the constructor of Record, then assigns the parameters to the
     * fields of the components. The assignments are one step with the range of the record's identifier.
     */
    private compileImplicitCanonicalConstructor(method: JavaMethod, klass: JavaClass) {
        const symbolTable = this.pushAndGetNewSymbolTable(EmptyRange.instance, true, klass, method);
        for (const parameter of method.parameters) symbolTable.addSymbol(parameter);
        this.popSymbolTable();

        const range = klass.identifierRange;
        const code: Code = [
            ...this.implicitSuperConstructorCall(klass, range),
            ...this.instanceInitializerCall(klass),
            STEP, ...this.recordFieldAssignments(method.parameters, klass, range),
            STEP, returnOp(THIS), ...at(range)
        ];

        method.program = new Program(this.module, symbolTable, klass.identifier + "." + method.identifier);
        link(code, method.program, "Constructor " + method.program.methodIdentifierWithClass);

        if (klass.runtimeClass) installJavaStubs(klass.runtimeClass, method, false);
    }

    /**
     * this.x = x for each component x of a record (implicit canonical constructor, end of a compact constructor).
     * Parameters of type String become javascript strings (type of the fields).
     */
    private recordFieldAssignments(parameters: JavaParameter[], klass: JavaClass, range: IRange): Code {
        const code: Code = [];
        klass.getRecordComponents().forEach((field, i) => {
            const parameter = parameters[i];
            if (!parameter) return;
            let value = term(Helpers.elementRelativeToStackbase(parameter.stackframePosition!), parameter.type, range);
            if (this.canCastTo(parameter.type, field.type, "implicit")) value = this.compileCast(value, field.type, "implicit");
            code.push(...statement(value, v => `${THIS}.${field.getInternalName()} = ${v};\n`, range));
        });
        return code;
    }

    /**
     * Implicit accessor of a record component: returns the value of its field (a leaf, which step fusion runs without
     * a frame of its own)
     */
    private compileImplicitAccessor(method: JavaMethod, field: JavaField, klass: JavaClass) {
        const symbolTable = this.pushAndGetNewSymbolTable(EmptyRange.instance, true, klass, method);
        this.popSymbolTable();

        const range = field.identifierRange;
        let value = term(`${THIS}.${field.getInternalName()}`, field.type, range);
        if (method.returnParameterType && method.returnParameterType != field.type) value = this.compileCast(value, method.returnParameterType, "implicit");
        const code: Code = [STEP, ...value.pre, returnOp(value.value), ...at(range)];

        method.program = new Program(this.module, symbolTable, klass.identifier + "." + method.identifier);
        link(code, method.program, "Method " + method.program.methodIdentifierWithClass);

        if (klass.runtimeClass) installJavaStubs(klass.runtimeClass, method, false);
    }

    /**
     * Compiles the initialization of a field (the TypeResolver has built the field itself, see
     * MemberBuilder.buildRuntimeClassesAndTheirFields). Each field gets an initial value in the runtime class (static
     * field) or in its prototype, and an assignment in the static/instance initializer if that doesn't suffice.
     * @returns the assignment, if needed
     */
    private compileFieldDeclaration(fieldNode: ASTFieldDeclarationNode, field: JavaField, classContext: JavaClass | JavaEnum | JavaInterface): Code | undefined {

        if (fieldNode.type.kind != TokenType.varType && !fieldNode.type.resolvedType) return undefined;

        this.registerUsagePosition(field, fieldNode.identifierRange);

        const isStatic = field._isStatic;
        if (!isStatic && fieldNode.initialization) field.initializedBeforeConstructor = true;

        const snippet = this.compileInitialValue(fieldNode.initialization, fieldNode.type.resolvedType);

        const defaultValue = field.type instanceof PrimitiveType ? field.type.getDefaultValue() : null;
        const constant = snippet?.constant;

        // Static fields are always assigned: the static initializer runs at every program start and has to reset the
        // values which the previous run left in the runtime class.
        // Like in java, fields get their initial values after the constructor of the base class has been executed. If
        // the base class is a user defined class, its constructor may call overridden methods which see the default
        // values (0, false, null) of the fields of this class. Therefore constant initial values of primitive type
        // can only be stored in the prototype instead of being assigned if the base class is a library class.
        const baseClass = classContext instanceof JavaClass ? classContext.getExtends() : undefined;
        const baseClassConstructorMayAccessFields = baseClass != null && !baseClass.isLibraryType;
        const prototypeHoldsInitialValue = constant !== undefined && field.type?.isPrimitive && !baseClassConstructorMayAccessFields;
        const needsAssignment = isStatic || (snippet !== undefined && !prototypeHoldsInitialValue);

        // until the assignment of an instance field runs, its object has to see the default value
        const valueInRuntimeClass = needsAssignment && !isStatic ? defaultValue : (constant !== undefined ? constant : defaultValue);
        const holder = isStatic ? classContext.runtimeClass : classContext.runtimeClass?.prototype;
        if (holder) holder[field.getInternalName()] = valueInRuntimeClass;

        if (!needsAssignment) return undefined;

        const target = `${isStatic ? classObject(classContext) : THIS}.${field.getInternalName()}`;
        if (!snippet) return [`${target} = ${field.type instanceof PrimitiveType ? field.type.defaultValueAsString : "null"};\n`];
        return [...statement(snippet, value => `${target} = ${value};\n`, fieldNode.initialization?.range), STEP];
    }

    protected compileAnnotation(node: ASTAnnotationNode): JavaAnnotation {
        return new JavaAnnotation(node.identifier, node.range, node.parameter);
    }

    protected compileMethodDeclaration(methodNode: ASTMethodDeclarationNode, classContext: JavaClass | JavaEnum | JavaInterface) {

        // the main program is compiled to the method $main of the main class: no declaration in the source code
        if (methodNode.identifier != JavaCompilerStringConstants.mainMethodIdentifier || !methodNode.parentTypeScope["isMainClass"]) {
            this.module.methodDeclarationRanges.push(methodNode.range);
        }

        const method = methodNode.method;
        if (!method) return;

        method.setAnnotations(methodNode.annotations.map(this.compileAnnotation));
        if (method.isConstructor) this.registerUsagePosition(method.classEnumInterface, methodNode.identifierRange);
        this.registerUsagePosition(method, methodNode.identifierRange);

        // declarations without body: checks see MemberBuilder.checkMethodDeclaration
        if (!methodNode.statement) return;

        method.program = this.compileMethodBody(method, methodNode.statement, classContext, methodNode.range, methodNode.identifierRange);
        methodNode.program = method.program;    // only for debugging purposes

        let runtimeClass = classContext.runtimeClass;
        if (runtimeClass) {
            installJavaStubs(runtimeClass, method, methodNode.statement.isEmpty);

            // e.g. copy default method of interface to classes implementing this interface.
            // This has to be done after the stubs have been stored in runtimeClass.
            method.callbackAfterCodeGeneration.forEach(callback => callback());
        }
    }

    /**
     * Compiles the body of a method, a constructor or a lambda function into a program.
     * @param range range of the declaration: range of the symbol table, its end is the position of the implicit return
     * @param identifierRange errors concerning the whole method are reported here
     */
    protected compileMethodBody(method: JavaMethod, body: ASTStatementNode, classContext: JavaClass | JavaEnum | JavaInterface,
        range: IRange, identifierRange: IRange): Program {

        const symbolTable = this.pushAndGetNewSymbolTable(range, true, method.isStatic ? classContext.staticType : classContext, method);
        if (method.hasOuterClassParameter) symbolTable.insertInvisibleParameter();     // position 1: enclosing object
        for (const parameter of method.parameters) symbolTable.addSymbol(parameter);

        const endOfMethod: IRange = Range.fromPositions(Range.getEndPosition(range));

        const code = this.compileBody(method.parameters, method, () => [
            ...this.methodPrologue(method),
            ...(method.isConstructor ? this.constructorPrologue(method, <JavaClass | JavaEnum>classContext, body, identifierRange) : []),
            ...this.compileStatementOrTerm(body) ?? [],
            ...this.compactConstructorEpilogue(method, <JavaClass>classContext, endOfMethod),
            ...this.methodEpilogue(method, endOfMethod)
        ]);

        this.popSymbolTable();

        const program = new Program(this.module, symbolTable, classContext.identifier + "." + method.identifier);
        link(code, program, "Method " + program.methodIdentifierWithClass);
        return program;
    }

    /**
     * End of the body of a compact constructor of a record: the parameters (which the body may have changed, e.g.
     * name = name.trim();) are assigned to the fields (JLS §8.10.4.2)
     */
    private compactConstructorEpilogue(method: JavaMethod, klass: JavaClass, endOfMethod: IRange): Code {
        if (!method.isCompactConstructor || !this.flow.state.alive) return [];
        return [STEP, ...this.recordFieldAssignments(method.parameters, klass, endOfMethod)];
    }

    /**
     * Beginning of a constructor. Like in java, the instance initializer runs after the constructor of the base class:
     * - without explicit constructor call: implicit super() call, then the instance initializer;
     * - super(...): the instance initializer follows it (see StatementCodeGenerator.compileStatementOrTerm);
     * - this(...): the constructor which it calls does both.
     */
    private constructorPrologue(method: JavaMethod, classContext: JavaClass | JavaEnum, body: ASTStatementNode, identifierRange: IRange): Code {
        const code: Code = [];

        // field initializers may need the enclosing object, so it is stored first
        if (method.hasOuterClassParameter) code.push(storeOuterObject());

        // records (JLS §8.10.4): the canonical constructor calls no other constructor, the other constructors begin
        // with this(...)
        if (classContext instanceof JavaClass && classContext.isRecord()) {
            const call = explicitConstructorCall(body);
            if (method.isCanonicalConstructor && call) {
                this.pushError(JCM.recordCanonicalConstructorCallsConstructor(), "error", identifierRange);
            } else if (!method.isCanonicalConstructor && call != "this") {
                this.pushError(JCM.recordConstructorMustCallThis(), "error", identifierRange);
            }
        }

        if (!explicitConstructorCall(body)) {
            code.push(...this.implicitSuperConstructorCall(classContext, identifierRange), ...this.instanceInitializerCall(classContext));
        }

        return code;
    }

    /**
     * Call of the parameterless constructor of the base class. A constructor with the java calling convention may hand
     * control back to the scheduler before it is done, so the rest of this constructor runs in a later step - exactly
     * as after an explicit super(...) call (see TermCodeGenerator.compileMethodCall).
     */
    private implicitSuperConstructorCall(classContext: JavaClass | JavaEnum, errorRange: IRange): Code {
        let baseClass = classContext.getExtends();
        if (!(baseClass instanceof IJavaClass)) return [];

        let constructor = baseClass.getPossibleMethods(baseClass.identifier, true, false).find(m => m.parameters.length == 0);
        if (!constructor) {
            this.pushError(JCM.superCallInConstructorMissing(baseClass.identifier), "error", errorRange);
            return [];
        }

        let args = constructor.hasOuterClassParameter ? [this.outerObjectForConstructorCall(classContext, constructor)] : [];
        return toStatement(constructorCall(THIS, constructor, args));
    }

    /**
     * Beginning of a synchronized method (waits until it gets the lock of this) and of a method with @Fullspeed
     * annotation. The return statements undo both.
     */
    private methodPrologue(method: JavaMethod): Code {
        const code: Code = [];

        if (method.isSynchronized) {
            code.push(`${Helpers.enterSynchronized}(${THIS});\n`, CALL_STEP, this.enterBlock());
        }
        if (method.isFullSpeedMethod()) {
            code.push(`${Helpers.enterFullspeedMode}();\n`, this.enterBlock());
        }

        return code;
    }

    /**
     * End of a method body: constructors return this, other methods return if the end of the body is reachable.
     */
    private methodEpilogue(method: JavaMethod, endOfMethod: IRange): Code {
        if (method.isConstructor) this.checkRecordFieldsAssigned(method.identifierRange);
        if (!method.isConstructor && !this.flow.state.alive) return [];
        return [STEP, this.returnCode(method.isConstructor ? THIS : undefined), ...at(endOfMethod)];
    }

    /**
     * Methods of an anonymous class. (CodeGenerator.start compiles the methods of the other types itself: it yields to
     * the event loop between them.)
     */
    protected compileMethods(cdef: ASTClassDefinitionNode, classContext: JavaClass) {
        for (let method of cdef.methods) {
            this.compileMethodDeclaration(method, classContext);
        }
    }

}
