import { CompilerFile } from "../../common/module/CompilerFile";
import { EmptyRange, IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaField } from "./JavaField";
import { TypeVariable } from "./TypeVariable";
import { findMethodWithSignature, JavaClass } from "./JavaClass";
import { JavaTypeWithInstanceInitializer } from "./JavaTypeWithInstanceInitializer.ts";
import { IJavaInterface, JavaInterface } from "./JavaInterface";
import { JavaType } from "./JavaType";
import { JavaMethod } from "./JavaMethod";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { Visibility } from "./Visibility.ts";
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { PrimitiveType } from "../runtime/system/primitiveTypes/PrimitiveType.ts";
import { JavaParameter } from "./JavaParameter.ts";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ClassClass } from "../runtime/system/ClassClass.ts";


export class JavaEnum extends JavaTypeWithInstanceInitializer {

    readonly kind = "enum";

    fields: JavaField[] = [];
    methods: JavaMethod[] = [];

    /**
     * needed for user defined Sprites in SpriteLibraryEnum, see document user-defined-spritesheets.md
     */
    id: number;

    private implements: IJavaInterface[] = [];

    /**
     * Fields of the enum constants which have no class body (see MemberBuilder). If the enum has abstract methods (own
     * ones or methods of its interfaces which it doesn't implement), each of them is an error.
     */
    constantsWithoutBody: JavaField[] = [];



    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule, public baseEnumClass: JavaClass) {
        super(identifier, identifierRange, path, module);
        this.id = Math.trunc(Math.random() * Number.MAX_SAFE_INTEGER);
    }

    getCompletionItemDetail(): string {
        return JCM.enum();
    }

    getField(identifier: string, uptoVisibility: Visibility, forceStatic: boolean = false): JavaField | undefined {
        let field = this.getFields().find(f => f.identifier == identifier && f.visibility <= uptoVisibility && (f._isStatic || !forceStatic));
        if (field) return field;
        if (uptoVisibility == TokenType.keywordPrivate) uptoVisibility = TokenType.keywordProtected;

        return this.baseEnumClass.getField(identifier, uptoVisibility, forceStatic);

    }

    removeField(identifier: string){
        let index = this.fields.findIndex(field => field.identifier == identifier);
        if(index >= 0) this.fields.splice(index, 1);
    }

    initRuntimeClass(baseClass: Klass) {
        let that = this;
        this.runtimeClass = class extends baseClass {
            static type = that;
            constructor(name: string, ordinal: number){
                super(name, ordinal);
            }
         };
    }

    getExtends(): JavaClass {
        return this.baseEnumClass;
    }

    getFile(): CompilerFile {
        return this.module.file;
    }

    getImplements(): IJavaInterface[] {
        return this.implements;
    }

    addImplements(impl: IJavaInterface) {
        this.implements.push(impl);
    }

    getAllImplementedInterfaces(): IJavaInterface[] {
        let interfaces: IJavaInterface[] = [];
        for (let intf of this.implements) interfaces.push(intf, ...intf.getAllImplementedInterfaces());
        return interfaces;
    }

    /**
     * The classes of the bodies of enum constants extend the enum (see JavaClass.enumConstantIdentifier), so the enum
     * offers what a JavaClass expects of its base class.
     */
    getOwnAndInheritedFields(): JavaField[] {
        return this.getFields().concat(this.baseEnumClass.getOwnAndInheritedFields());
    }

    hasAncestorOrIs(objectType: NonPrimitiveType): boolean {
        return this == objectType || this.baseEnumClass.hasAncestorOrIs(objectType);
    }

    findMethodWithSignature(otherMethod: JavaMethod): JavaMethod | undefined {
        return findMethodWithSignature(this, otherMethod);
    }

    isAbstract(): boolean {
        return false;
    }

    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        if (type) this.registerChildType(type);
        type = type || this;

        this.baseEnumClass.registerExtendsImplementsOnAncestors(type);
        for (let impl of this.implements) {
            (<JavaInterface>impl).registerExtendsImplementsOnAncestors(type);
        }
    }

    public getFields(): JavaField[] {

        return this.fields;

    }

    public getOwnMethods(): JavaMethod[] {
        return this.methods;
    }

    getAllMethods(): JavaMethod[] {
        return this.getOwnMethods().concat(this.baseEnumClass.getAllMethods());
    }


    toString(): string {
        return this.identifier;
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        decl += "enum " + this.identifier;
        return decl;
    }

    /**
     * Methods every enum type has: static values() and valueOf(String), and compareTo (as in java, enum types are
     * Comparable to themselves)
     * @param comparableInterface declaration of Comparable<T> (undefined: the enum type doesn't implement it)
     */
    addValuesMethod(klass: Klass, stringType: PrimitiveType, intType: PrimitiveType, comparableInterface: JavaInterface | undefined) {

        klass["_values"] = (klass["_mn$values$" + this.identifier + "_I$"] = () => {
            return klass.values;
        })

        let valuesMethod = new JavaMethod("values", EmptyRange.instance, this.module, TokenType.keywordPublic);
        valuesMethod.returnParameterType = TypeFactory.arrayOf(this, 1);
        valuesMethod.isStatic = true;
        valuesMethod.hasImplementationWithNativeCallingConvention = true;
        valuesMethod.classEnumInterface = this;

        this.methods.push(valuesMethod);

        // klass extends EnumClass (runtime class of Enum), see EnumClass.valueOfName
        klass["_valueOf"] = (klass["_mn$valueOf$" + this.identifier + "$string"] = (name: string) => {
            return klass.valueOfName(name, this.javaName);
        })

        let valueOfMethod = new JavaMethod("valueOf", EmptyRange.instance, this.module, TokenType.keywordPublic);
        valueOfMethod.returnParameterType = this;
        valueOfMethod.parameters.push(new JavaParameter("name", EmptyRange.instance, this.module, stringType, true, false, false));
        valueOfMethod.isStatic = true;
        valueOfMethod.hasImplementationWithNativeCallingConvention = true;
        valueOfMethod.classEnumInterface = this;

        this.methods.push(valueOfMethod);

        if (comparableInterface) this.addCompareToMethod(klass, intType, comparableInterface);
    }

    /**
     * public final int compareTo(E other): difference of the ordinals, as in java (see EnumClass._compareTo)
     */
    private addCompareToMethod(klass: Klass, intType: PrimitiveType, comparableInterface: JavaInterface) {
        this.implements.push(TypeFactory.parameterize(comparableInterface, [this]));
        comparableInterface.registerExtendsImplementsOnAncestors(this);     // instanceof Comparable

        let compareToMethod = new JavaMethod("compareTo", EmptyRange.instance, this.module, TokenType.keywordPublic);
        compareToMethod.returnParameterType = intType;
        compareToMethod.parameters.push(new JavaParameter("other", EmptyRange.instance, this.module, this, true, false, false));
        compareToMethod.isFinal = true;
        compareToMethod.hasImplementationWithNativeCallingConvention = true;
        compareToMethod.classEnumInterface = this;
        this.methods.push(compareToMethod);

        // klass extends EnumClass, which implements compareTo (calls via Comparable: _mj$compareTo$int$T)
        klass.prototype[compareToMethod.getInternalName("native")] = klass.prototype._compareTo;
    }


}

