import { BaseSymbol } from "../../common/BaseSymbolTable.ts";
import { BaseType } from "../../common/BaseType.ts";
import { Error } from "../../common/Error";
import { Program } from "../../common/interpreter/Program";
import { IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { TypeVariables, TypeVariable } from "./TypeVariable";
import { JavaArrayType } from "./JavaArrayType.ts";
import { IJavaClass, JavaClass } from "./JavaClass";
import { JavaEnum } from "./JavaEnum";
import { IJavaInterface, JavaInterface } from "./JavaInterface";
import { JavaType } from "./JavaType";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { JavaParameter } from "./JavaParameter";
import type { JavaField } from "./JavaField";
import { Visibility } from "./Visibility";
import { JavaAnnotation } from "./JavaAnnotation.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { ThisType } from "./ThisType.ts";
import { JavaAnnotations } from "./JavaAnnotations.ts";
import { MemberTypes } from "./generics/MemberTypes.ts";
import { Substitution } from "./generics/Substitution.ts";

export class JavaMethod extends BaseSymbol {

    isStatic: boolean = false;
    isFinal: boolean = false;
    isAbstract: boolean = false;

    /** declared without visibility modifier in a user library: not visible outside of the library */
    isLibraryInternal?: boolean;

    /** compiled methods: visibility modifier written in the source code (API summary of libraries) */
    hasVisibilityModifier?: boolean;

    isConstructor: boolean = false;

    isDefault: boolean = false;

    isSynchronized: boolean = false;

    /** compact canonical constructor of a record, e.g. Point { ... } (see MemberCodeGenerator.compileMethodBody) */
    isCompactConstructor?: boolean;
    /** canonical constructor of a record: explicit, compact or implicit (see MemberBuilder.buildRecordMembers) */
    isCanonicalConstructor?: boolean;
    /**
     * Implicit accessor or implicit canonical constructor of a record: no AST node, its code is compiled by
     * MemberCodeGenerator.compileImplicitRecordMembers
     */
    isImplicit?: boolean;
    /** implicit accessor of a record: the field of its component */
    recordComponent?: JavaField;

    annotations: JavaAnnotation[] = [];

    program?: Program;

    parameters: JavaParameter[] = [];

    /**
     * Type parameters of a generic method, e.g. T of <T> T id(T t). Empty if the method isn't generic.
     */
    genericTypeParameters: TypeVariable[] = [];
    hasOuterClassParameter: boolean = false;            // constructors of non-static inner classes have invisible first parameter with identifier outerClassAttributeIdentifier

    /**
     * Only for standard constructors with code of their own (see MemberBuilder.buildStandardConstructorsOf): the
     * constructor of the base class which they call
     */
    superConstructor?: JavaMethod;

    template?: string;      // only for library Methods, i.e. Math.sin

    constantFoldingFunction?: (...parms: any) => any;

    /**
     * undefined, if null
     */
    returnParameterType?: JavaType;

    implementedMethod?: JavaMethod;

    /**
     * Only for methods of lambda functions whose return type is being inferred (see
     * InnerClassCodeGenerator.compileLambdaFunction): the types of the values their return statements return
     */
    lambdaReturnTypes?: JavaType[];

    /**
     * Target type of the values returned by a lambda function whose return type is being inferred, if it differs from
     * the return type (see InferenceContext.lambdaReturnTargetType), e.g. Map<String, Long> for TreeMap::new as
     * Supplier<M> with M extends Map<K, D>
     */
    lambdaReturnTargetType?: JavaType;

    declare module: JavaCompiledModule;

    /**
     * Declaration of this method: the method itself, or, for a copy, the declaration of the method it was copied from.
     * Copies are made for parameterized types (String get(int) of List<String>), calls of generic methods, lambda
     * functions and default methods which classes inherit. A copy has the runtime name of its declaration.
     */
    declaration: JavaMethod = this;

    protected internalNameCache: { [callingConvention: string]: string } = {}

    /**
     * Runtime name (java calling convention) of the method which this declaration overrides or implements, see
     * setRuntimeNameFrom
     */
    private inheritedRuntimeName?: string;

    /**
     * Additional internal names (java calling convention) under which the code generator stores this method in the
     * runtime class, like the bridge methods of javac. Needed if a method overrides/implements several methods with
     * different runtime names, e.g. a method with covariant return type which overrides a method of its base class
     * and implements a method of an interface. Only declarations have bridge names.
     */
    protected bridgeInternalJavaNames: string[] = [];

    public hasImplementationWithNativeCallingConvention: boolean = false;

    /**
     * The method is written in typescript and reads the fields of java objects (e.g. toJson). Only declarations have this
     * property, see Marker.readsFields.
     */
    readsFieldsOfObjects: boolean = false;

    classEnumInterface!: IJavaClass | JavaEnum | IJavaInterface;

    programStub?: string;       // only for debugging purposes

    callbackAfterCodeGeneration: (() => void)[] = [];

    constructor(identifier: string, identifierRange: IRange, module: JavaBaseModule,
        public visibility: Visibility = TokenType.keywordPublic) {
        super(identifier, identifierRange, module);

    }

    isGeneric(): boolean {
        return this.genericTypeParameters.length > 0;
    }

    canTakeNumberOfParameters(n: number) {
        if (this.parameters.length == 0) return n == 0;
        if (this.parameters[this.parameters.length - 1].isEllipsis) {
            return n >= this.parameters.length - 1;
        } else {
            return n == this.parameters.length;
        }
    }

    /**
     * Copy of this method with other parameter and return types: for a parameterized type (e.g. String get(int)
     * of List<String> for E get(int) of List<E>) or for a call of a generic method. See MemberTypes.
     * @param genericTypeParameters type parameters of the copy; if undefined, it isn't generic.
     */
    createInstantiatedCopy(owner: IJavaClass | JavaEnum | IJavaInterface, parameters: JavaParameter[],
        returnParameterType: JavaType | undefined, genericTypeParameters?: TypeVariable[]): JavaMethod {

        let newMethod = new JavaMethod(this.identifier, this.identifierRange, this.module, this.visibility);
        newMethod.genericTypeParameters = genericTypeParameters ?? [];
        newMethod.isConstructor = this.isConstructor;
        newMethod.isFinal = this.isFinal;
        newMethod.isAbstract = this.isAbstract;
        newMethod.isDefault = this.isDefault;
        newMethod.hasOuterClassParameter = this.hasOuterClassParameter;
        newMethod.parameters = parameters;
        newMethod.returnParameterType = returnParameterType;
        newMethod.hasImplementationWithNativeCallingConvention = this.hasImplementationWithNativeCallingConvention;
        newMethod.template = this.template;
        newMethod.classEnumInterface = owner;
        newMethod.declaration = this.declaration;
        newMethod.documentation = this.documentation;
        newMethod.isStatic = this.isStatic;

        return newMethod;

    }

    /**
     * Copy with copies of the parameters (e.g. for a lambda function, which renames them). It has the runtime name of
     * this method's declaration.
     */
    getCopy(): JavaMethod {

        let newParameters: JavaParameter[] = [];
        for (let p of this.parameters) newParameters.push(p.getCopy());

        let newMethod = new JavaMethod(this.identifier, this.identifierRange, this.module, this.visibility);
        newMethod.genericTypeParameters = this.genericTypeParameters;     // a copy of a generic method is generic, too
        newMethod.isConstructor = this.isConstructor;
        newMethod.isFinal = this.isFinal;
        newMethod.isAbstract = this.isAbstract;
        newMethod.returnParameterType = this.returnParameterType;
        newMethod.parameters = newParameters;
        newMethod.declaration = this.declaration;
        newMethod.classEnumInterface = this.classEnumInterface;
        newMethod.isStatic = this.isStatic;

        return newMethod;

    }

    getInternalName(callingConvention: CallingConvention): string {
        if (!this.internalNameCache[callingConvention]) {
            let cc = callingConvention == "java" ? "j" : "n";

            let shorthand = this.isConstructor ? 'c' : 'm';
            let s = `_${shorthand}${cc}$${this.isConstructor ? "_constructor_" : this.identifier.replace(/\./g, "_")}$${this.returnParameterType ? this.returnParameterType.getInternalName() : 'void'}$`;
            s += this.parameters.map(p => p.type.getInternalName()).join("$");
            s += this.privateMethodSuffix();
            this.internalNameCache[callingConvention] = s;
        }
        return this.internalNameCache[callingConvention];
    }

    /**
     * Private instance methods aren't overridden (JLS §8.4.8): a call inside their class has to reach them even if a
     * subclass declares a method with the same signature. Since methods are called via the prototype chain, private
     * instance methods of compiled classes get a runtime name which is unique per class.
     * (Methods of library classes written in TypeScript keep the names of their implementations.)
     */
    private privateMethodSuffix(): string {
        if (this.visibility != TokenType.keywordPrivate || this.isConstructor || this.isStatic) return "";
        let owner = this.classEnumInterface;
        if (!(owner instanceof JavaClass || owner instanceof JavaEnum) || owner.isLibraryType) return "";
        return "$$private_" + owner.pathAndIdentifierAsDotSeparatedString.replace(/[^\p{L}\p{N}_$]/gu, "_");
    }

    /**
     * Name of the function which implements this method in the runtime class. Copies have the name of their
     * declaration, computed from the declaration's types (e.g. _mj$get$E$int for E get(int) of List<E>, also for the
     * copy for List<String>). A declaration which overrides or implements another method has that method's runtime
     * name (see setRuntimeNameFrom); the code generator stores it under its own internal name and its bridge names, too.
     */
    getRuntimeName(callingConvention: CallingConvention): string {
        let declaration = this.declaration;
        if (callingConvention == "java" && declaration.inheritedRuntimeName) return declaration.inheritedRuntimeName;
        return declaration.getInternalName(callingConvention);
    }

    /**
     * The declaration of this method overrides or implements method, so calls of method have to reach it.
     * Only InheritanceChecker calls this.
     */
    setRuntimeNameFrom(method: JavaMethod) {
        this.declaration.inheritedRuntimeName = method.getRuntimeName("java");
    }

    /**
     * Bridge names of the declaration (see bridgeInternalJavaNames)
     */
    getBridgeInternalJavaNames(): string[] {
        return this.declaration.bridgeInternalJavaNames;
    }

    addBridgeInternalJavaName(name: string) {
        let declaration = this.declaration;
        if (name == declaration.getRuntimeName("java")) return;
        if (!declaration.bridgeInternalJavaNames.includes(name)) declaration.bridgeInternalJavaNames.push(name);
    }

    /**
     * Same signature as otherMethod in the sense of JLS §8.4.2: same identifier and same parameter types.
     * As in getInternalName, parameter types are compared by their internal names (without type arguments).
     */
    hasSameIdentifierAndParameterTypes(otherMethod: JavaMethod): boolean {
        if (this.identifier != otherMethod.identifier) return false;
        if (this.parameters.length != otherMethod.parameters.length) return false;
        for (let i = 0; i < this.parameters.length; i++) {
            let type = this.parameters[i].type;
            let otherType = otherMethod.parameters[i].type;
            if (!type || !otherType) return false;
            if (type.getInternalName() != otherType.getInternalName()) return false;
        }
        return true;
    }

    /**
     * JLS §8.4.5, §8.4.8.3: May this method override overriddenMethod regarding its return type? Primitive types and void
     * have to be identical, reference types may be replaced by subtypes (covariant return types).
     * Generic types are not checked exactly (erasure, type arguments): in case of doubt they are considered substitutable.
     */
    isReturnTypeSubstitutableFor(overriddenMethod: JavaMethod): boolean {
        // generic methods: R of <R> LazyStream<R> map(...) has to be compared with R of <R> Stream<R> map(...)
        let overriddenType = overriddenMethod.returnParameterType;
        if (overriddenType) overriddenType = MemberTypes.adaptTypeParameters(this, overriddenMethod).applyRead(overriddenType);
        return JavaMethod.isReturnTypeSubstitutable(this.returnParameterType, overriddenType);
    }

    /**
     * Library methods often return primitive type string instead of class String, their values have a different
     * representation at runtime.
     */
    returnsPrimitiveString(): boolean {
        return JavaMethod.isPrimitiveString(this.returnParameterType);
    }

    private static isPrimitiveString(type: JavaType | undefined): boolean {
        return !!type && type.isPrimitive && type.identifier == "string";
    }

    private static isReturnTypeSubstitutable(type: JavaType | undefined, overriddenType: JavaType | undefined): boolean {
        if (!type || !overriddenType) return true;      // unresolved type: there's already an error message

        if (type.getInternalName() == overriddenType.getInternalName()) return true;

        // Primitive types and void have to be identical (see above). This also applies to the element type of
        // String[], which is primitive type string: as for assignments, String[] isn't compatible with Object[].
        if (type.isPrimitive || overriddenType.isPrimitive) return false;

        let isTypeParameterOrThisType = (t: JavaType) => t.kind == "typeVariable" || t.kind == "this";
        if (isTypeParameterOrThisType(type) || isTypeParameterOrThisType(overriddenType)) return true;

        let array = <JavaArrayType>type;
        let overriddenArray = <JavaArrayType>overriddenType;
        let isArray = type.kind == "array";
        let overriddenIsArray = overriddenType.kind == "array";

        if (overriddenIsArray) {
            if (!isArray || array.dimension < overriddenArray.dimension) return false;
            if (array.dimension == overriddenArray.dimension) {
                return JavaMethod.isReturnTypeSubstitutable(array.elementType, overriddenArray.elementType);
            }
            // e.g. MyClass[][] for Object[]
            return overriddenArray.elementType.identifier == "Object";
        }

        if (isArray) return overriddenType.identifier == "Object";

        return (<NonPrimitiveType>type).canImplicitlyCastTo(overriddenType);
    }


    getSignature() {
        if (this.isConstructor) {
            return this.identifier + "(" + this.parameters.map(p => p.type.identifier).join(", ") + ")";
        } else {
            let returnParameterTypeIdentifier = this.returnParameterType?.identifier;
            if (this.returnParameterType == ThisType.this()) {
                returnParameterTypeIdentifier = this.classEnumInterface.identifier;
            }
            return returnParameterTypeIdentifier + " " + this.identifier + "(" + this.parameters.map(p => p.type.identifier).join(", ") + ")";
        }
    }

    getSignatureWithoutReturnParameter() {
        if (this.isConstructor) {
            return this.identifier + "(" + this.parameters.map(p => p.type.identifier).join(", ") + ")";
        } else {
            return this.identifier + "(" + this.parameters.map(p => p.type.identifier).join(", ") + ")";
        }
    }

    getDeclaration(thisClass?: string): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        if (this.isFinal) decl += "final ";
        if (this.isGeneric()) decl += "<" + this.genericTypeParameters.map(p => p.identifier).join(", ") + "> ";
        if (!this.isConstructor) {
            let returnParameterTypeIdentifier = this.returnParameterType?.toString();
            if (this.returnParameterType == ThisType.this()) {
                returnParameterTypeIdentifier = thisClass || this.classEnumInterface.identifier;
            }

            decl += returnParameterTypeIdentifier + " ";
        }
        decl += this.identifier;
        return decl + "(" + this.parameters.map(p => p.getDeclaration()).join(", ") + ")";
    }

    getPathWithMethodIdentifier(): string {
        return this.classEnumInterface.pathAndIdentifierAsDotSeparatedString + "." + this.getRuntimeName("java");
    }

    isFullSpeedMethod(): boolean {
        return this.hasAnnotation(JavaAnnotations.Fullspeed.identifier) || (this.classEnumInterface?.hasFullSpeedMethods() ?? false);
    }

    hasAnnotation(identifier: string) {
        return this.annotations.find(a => a.identifier == identifier) != null;
    }

    getAnnotation(identifier: string) {
        return this.annotations.find(a => a.identifier == identifier);
    }

    setAnnotations(annotations: JavaAnnotation[]) {
        this.annotations = annotations;
    }

    getType(): BaseType {
        return this.returnParameterType!;
    }

    isMainMethod(): boolean {
        return this.identifier.startsWith(JavaCompilerStringConstants.mainMethodIdentifier);
    }


}
