import { BaseSymbol } from "../../common/BaseSymbolTable.ts";
import { BaseType } from "../../common/BaseType.ts";
import { Error } from "../../common/Error";
import { Program } from "../../common/interpreter/Program";
import { IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { GenericTypeParameters, GenericTypeParameter } from "./GenericTypeParameter";
import { JavaArrayType } from "./JavaArrayType.ts";
import { IJavaClass, JavaClass } from "./JavaClass";
import { JavaEnum } from "./JavaEnum";
import { IJavaInterface, JavaInterface } from "./JavaInterface";
import { JavaType } from "./JavaType";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { JavaParameter } from "./JavaParameter";
import { Visibility } from "./Visibility";
import { JavaAnnotation } from "./JavaAnnotation.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { ThisType } from "./ThisType.ts";
import { JavaAnnotations } from "./JavaAnnotations.ts";

export class JavaMethod extends BaseSymbol {

    isStatic: boolean = false;
    isFinal: boolean = false;
    isAbstract: boolean = false;

    isConstructor: boolean = false;

    isDefault: boolean = false;

    isSynchronized: boolean = false;

    annotations: JavaAnnotation[] = [];

    program?: Program;

    parameters: JavaParameter[] = [];
    hasOuterClassParameter: boolean = false;            // constructors of non-static inner classes have invisible first parameter with identifier outerClassAttributeIdentifier

    template?: string;      // only for library Methods, i.e. Math.sin

    constantFoldingFunction?: (...parms: any) => any;

    /**
     * undefined, if null
     */
    returnParameterType?: JavaType;

    implementedMethod?: JavaMethod;

    declare module: JavaCompiledModule;

    protected internalNameCache: { [callingConvention: string]: string } = {}
    protected internalNameCacheWithGenericParameterIdentifiers: { [callingConvention: string]: string } = {}

    /**
     * Additional internal names (java calling convention) under which the code generator stores this method in the
     * runtime class, like the bridge methods of javac. Needed if a method overrides/implements several methods with
     * different internal names, e.g. a method with covariant return type which overrides a method of its base class
     * and implements a method of an interface.
     */
    protected bridgeInternalJavaNames: string[] = [];

    public hasImplementationWithNativeCallingConvention: boolean = false;

    classEnumInterface!: IJavaClass | JavaEnum | IJavaInterface;

    programStub?: string;       // only for debugging purposes

    callbackAfterCodeGeneration: (() => void)[] = [];

    isCopyOf?: JavaMethod;

    constructor(identifier: string, identifierRange: IRange, module: JavaBaseModule,
        public visibility: Visibility = TokenType.keywordPublic) {
        super(identifier, identifierRange, module);

    }

    canTakeNumberOfParameters(n: number) {
        if (this.parameters.length == 0) return n == 0;
        if (this.parameters[this.parameters.length - 1].isEllipsis) {
            return n >= this.parameters.length - 1;
        } else {
            return n == this.parameters.length;
        }
    }

    getCopyWithConcreteType(typeMap: Map<GenericTypeParameter, NonPrimitiveType>, genericClassOrInterfaceOrEnum: IJavaClass | JavaEnum | IJavaInterface): JavaMethod {

        let copyNeeded: boolean = false;
        let newParameters: JavaParameter[] = [];
        for (let p of this.parameters) {
            let copy = p.getCopyWithConcreteType(typeMap);
            newParameters.push(copy);
            if (copy != p) copyNeeded = true;
        }

        let newReturnParameter = this.returnParameterType;
        if (this.returnParameterType && !this.returnParameterType.isPrimitive) {
            newReturnParameter = (<NonPrimitiveType>this.returnParameterType).getCopyWithConcreteType(typeMap);
        }

        if (newReturnParameter != this.returnParameterType) copyNeeded = true;

        if (!copyNeeded) return this;

        let newMethod = new JavaMethod(this.identifier, this.identifierRange, this.module, this.visibility);
        newMethod.isConstructor = this.isConstructor;
        newMethod.isFinal = this.isFinal;
        newMethod.isAbstract = this.isAbstract;
        newMethod.isDefault = this.isDefault;
        newMethod.hasOuterClassParameter = this.hasOuterClassParameter;
        newMethod.parameters = newParameters;
        newMethod.returnParameterType = newReturnParameter;
        newMethod.hasImplementationWithNativeCallingConvention = this.hasImplementationWithNativeCallingConvention;
        newMethod.template = this.template;
        newMethod.classEnumInterface = genericClassOrInterfaceOrEnum;
        newMethod.isCopyOf = this;
        newMethod.documentation = this.documentation;
        newMethod.isStatic = this.isStatic;

        this.getInternalName("java");
        this.getInternalName("native");
        newMethod.internalNameCacheWithGenericParameterIdentifiers = this.internalNameCache;

        return newMethod;

    }

    getCopy(): JavaMethod {

        let newParameters: JavaParameter[] = [];
        for (let p of this.parameters) newParameters.push(p.getCopy());

        let newMethod = new JavaMethod(this.identifier, this.identifierRange, this.module, this.visibility);
        newMethod.isConstructor = this.isConstructor;
        newMethod.isFinal = this.isFinal;
        newMethod.isAbstract = this.isAbstract;
        newMethod.returnParameterType = this.returnParameterType;
        newMethod.parameters = newParameters;
        newMethod.isCopyOf = this;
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
            this.internalNameCache[callingConvention] = s;
        }
        return this.internalNameCache[callingConvention];
    }

    getInternalNameWithGenericParameterIdentifiers(callingConvention: CallingConvention): string {
        if (!this.internalNameCacheWithGenericParameterIdentifiers[callingConvention]) {
            this.internalNameCacheWithGenericParameterIdentifiers[callingConvention] = this.getInternalName(callingConvention);
        }
        return this.internalNameCacheWithGenericParameterIdentifiers[callingConvention];
    }

    takeInternalJavaNameWithGenericParamterIdentifiersFrom(method: JavaMethod) {
        this.internalNameCacheWithGenericParameterIdentifiers["java"] = method.getInternalNameWithGenericParameterIdentifiers("java");
    }

    /**
     * Copies of a method (e.g. for generic variants of its class) share the bridge names of the original method.
     * A copy for a generic variant is called by the original method's own internal name, the original method itself
     * by its internal name with generic parameter identifiers, which may differ (e.g. if it took over the name of an
     * implemented interface method). So methods overriding the copy have to be callable by the names of all methods
     * it is a copy of, too.
     */
    getBridgeInternalJavaNames(): string[] {
        if (!this.isCopyOf) return this.bridgeInternalJavaNames;

        let ownName = this.getInternalNameWithGenericParameterIdentifiers("java");
        let names: string[] = [];
        let original: JavaMethod = this;
        while (original.isCopyOf) {
            original = original.isCopyOf;
            let name = original.getInternalNameWithGenericParameterIdentifiers("java");
            if (name != ownName && !names.includes(name)) names.push(name);
        }

        return original.bridgeInternalJavaNames.concat(names.filter(name => !original.bridgeInternalJavaNames.includes(name)));
    }

    addBridgeInternalJavaName(name: string) {
        if (name == this.getInternalNameWithGenericParameterIdentifiers("java")) return;
        if (!this.bridgeInternalJavaNames.includes(name)) this.bridgeInternalJavaNames.push(name);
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
        return JavaMethod.isReturnTypeSubstitutable(this.returnParameterType, overriddenMethod.returnParameterType);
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

        // no instanceof here: runtime imports of GenericTypeParameter/JavaArrayType could cause import cycles
        let isTypeParameterOrThisType = (t: JavaType) => t == ThisType.this() || ((<NonPrimitiveType>t).isGenericTypeParameter?.() ?? false);
        if (isTypeParameterOrThisType(type) || isTypeParameterOrThisType(overriddenType)) return true;

        let array = <JavaArrayType>type;
        let overriddenArray = <JavaArrayType>overriddenType;
        let isArray = array.dimension !== undefined;
        let overriddenIsArray = overriddenArray.dimension !== undefined;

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
        return this.classEnumInterface.pathAndIdentifierAsDotSeparatedString + "." + this.getInternalNameWithGenericParameterIdentifiers("java");
    }

    getCompletionLabel(withTypes: boolean = true) {

        let label = "";

        // if (this.returnParameterType != null && this.returnParameterType.identifier != "void") {
        //     label += this.returnParameterType.toString() + " ";
        // }

        label += this.identifier + "(";

        let parameters = this.parameters;
        for (let i = 0; i < parameters.length; i++) {

            let p = parameters[i];
            if (p.isEllipsis) {
                let arrayType: JavaArrayType = <any>p.type;
                label += arrayType.getElementType().toString() + "... " + p.identifier;
            } else {
                label += (withTypes ? (p.type.toString() + " ") : "") + p.identifier;
            }

            if (i < parameters.length - 1) {
                label += ", ";
            }

        }

        label += ")";

        return label;
    }

    getCompletionSnippet(leftBracketAlreadyThere: boolean) {

        if (leftBracketAlreadyThere) return this.identifier + "($0";

        let snippet = "";

        snippet += this.identifier + "(";

        let isVoidReturn = this.returnParameterType == null || this.returnParameterType.identifier == "void";
        // let isVoidReturnDelta = isVoidReturn ? 1 : 0;
        let isVoidReturnDelta = 1;

        let parameters = this.parameters;
        for (let i = 0; i < parameters.length; i++) {

            let p = parameters[i];
            snippet += "${" + ((i + 1) % (parameters.length + isVoidReturnDelta)) + ":" + p.identifier + "}";

            if (i < parameters.length - 1) {
                snippet += ", ";
            }

        }

        snippet += ")";

        if (this.returnParameterType == null || this.returnParameterType.identifier == "void") {
            snippet += ";$0";
        } else {
            snippet += "$0";
        }

        return snippet;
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


export class GenericMethod extends JavaMethod {

    constructor(identifier: string, identifierRange: IRange, module: JavaBaseModule,
        visibility: Visibility = TokenType.keywordPublic, public genericTypeParameters: GenericTypeParameters) {
        super(identifier, identifierRange, module, visibility);

    }

    initCatches() {
        for (let p of this.genericTypeParameters) {
            p.catches = [];
        }
    }

    checkCatches(methodCallPosition: IRange): Error[] {
        let errors: Error[] = [];
        for (let gp of this.genericTypeParameters) {
            gp.checkCatches(errors, methodCallPosition);
        }
        return errors;
    }

    getNonGenericCopyWithConcreteTypes(): JavaMethod {

        let typeMap: Map<GenericTypeParameter, NonPrimitiveType> = new Map();

        let theresAtLeastOneUncatchedTypeParameter: boolean = false;

        for (let gp of this.genericTypeParameters) {
            let catchedParameterType = gp.catches![0];
            if (!catchedParameterType) {
                theresAtLeastOneUncatchedTypeParameter = true;
            } else {
                typeMap.set(gp, gp.catches![0]);
            }
        }

        if (theresAtLeastOneUncatchedTypeParameter) {
            return this.getCopyWithConcreteType(typeMap, this.classEnumInterface);
        } else {
            return super.getCopyWithConcreteType(typeMap, this.classEnumInterface);
        }

    }

    getNonGenericCopyOfReturnParameterType(): JavaType | undefined {
        if (!this.returnParameterType) return undefined;

        if (this.returnParameterType.isPrimitive) return this.returnParameterType;

        let typeMap: Map<GenericTypeParameter, NonPrimitiveType> = new Map();

        let theresAtLeastOneUncatchedTypeParameter: boolean = false;

        for (let gp of this.genericTypeParameters) {
            let catchedParameterType = gp.catches![0];
            if (!catchedParameterType) {
                theresAtLeastOneUncatchedTypeParameter = true;
            } else {
                typeMap.set(gp, gp.catches![0]);
            }
        }



        return (<NonPrimitiveType>this.returnParameterType).getCopyWithConcreteType(typeMap);

    }

    getCopyWithConcreteType(typeMap: Map<GenericTypeParameter, NonPrimitiveType>, genericClassOrInterfaceOrEnum: IJavaClass | JavaEnum | IJavaInterface): GenericMethod {

        let newGenericTypeParameters: GenericTypeParameter[] = [];
        for (let gp of this.genericTypeParameters) {
            let newType = <NonPrimitiveType>gp.getCopyWithConcreteType(typeMap);
            // Type parameters whose actual type is already known (e.g. T of <T, R> List<R> map(List<T> list,
            // Function<T, R> f), inferred from list before R gets inferred from lambda function f) are replaced by it.
            if (newType.isGenericTypeParameter()) newGenericTypeParameters.push(<GenericTypeParameter>newType);
            typeMap.set(gp, newType);
        }

        let copyNeeded: boolean = false;
        let newParameters: JavaParameter[] = [];
        for (let p of this.parameters) {
            let copy = p.getCopyWithConcreteType(typeMap);
            newParameters.push(copy);
            if (copy != p) copyNeeded = true;
        }

        let newReturnParameter = this.returnParameterType;
        if (this.returnParameterType && !this.returnParameterType.isPrimitive) {
            newReturnParameter = (<NonPrimitiveType>this.returnParameterType).getCopyWithConcreteType(typeMap);
        }

        if (newReturnParameter != this.returnParameterType) copyNeeded = true;

        if (!copyNeeded) return this;

        let newMethod = new GenericMethod(this.identifier, this.identifierRange, this.module, this.visibility, newGenericTypeParameters);
        newMethod.isConstructor = this.isConstructor;
        newMethod.isFinal = this.isFinal;
        newMethod.isAbstract = this.isAbstract;
        newMethod.isDefault = this.isDefault;
        newMethod.hasOuterClassParameter = this.hasOuterClassParameter;
        newMethod.parameters = newParameters;
        newMethod.returnParameterType = newReturnParameter;
        newMethod.hasImplementationWithNativeCallingConvention = this.hasImplementationWithNativeCallingConvention;
        newMethod.template = this.template;
        newMethod.classEnumInterface = genericClassOrInterfaceOrEnum;
        newMethod.isCopyOf = this;
        newMethod.documentation = this.documentation;
        newMethod.isStatic = this.isStatic;

        this.getInternalName("java");
        this.getInternalName("native");
        newMethod.internalNameCacheWithGenericParameterIdentifiers = this.internalNameCache;

        return newMethod;

    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        if (this.isFinal) decl += "final ";
        decl += "<" + this.genericTypeParameters.map(p => p.identifier).join(", ") + "> ";
        decl += this.returnParameterType?.toString() + " " + this.identifier;
        return decl + "(" + this.parameters.map(p => p.getDeclaration()).join(", ") + ")";
    }

}