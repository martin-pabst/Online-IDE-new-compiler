import { Program } from "../../common/interpreter/Program.ts";
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { EmptyRange, IRange, Range } from "../../common/range/Range";
import { TokenType } from "../TokenType.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaField } from "./JavaField";
import { JavaType } from "./JavaType";
import { JavaMethod } from "./JavaMethod";
import { StaticNonPrimitiveType } from "./StaticNonPrimitiveType.ts";
import { Visibility } from "./Visibility.ts";
import { BaseObjectType } from "../../common/BaseType.ts";
import { JavaAnnotation } from "./JavaAnnotation.ts";
import type { ClassClass } from "../runtime/system/ClassClass.ts";
import { JRC } from "../language/JavaRuntimeLibraryComments.ts";
import type { JavaClass } from "./JavaClass.ts";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { TypeRelations } from "./generics/TypeRelations.ts";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { JavaAnnotations } from "./JavaAnnotations.ts";
import { stripLibraryKeyPrefix, SystemClassKeys } from "./RuntimeNames.ts";

/**
 * A NonPrimitiveType
 *  - may have attributes
 *  - may have fields (de: "Attribute")
 *  - may have methods
 */
export abstract class NonPrimitiveType extends JavaType implements BaseObjectType {

    /**
     * Is a cast to otherType possible, e.g. (Integer)number? See TypeRelations.isCastable. Conversions of primitive
     * types are in BinopCastCodeGenerator.conversion.
     */
    canExplicitlyCastTo(otherType: JavaType): boolean {
        return TypeRelations.isCastable(this, otherType);
    }

    /**
     * Is this a subtype of otherType, e.g. Integer of Number? See TypeRelations.isSubtype.
     */
    canImplicitlyCastTo(otherType: JavaType): boolean {
        return TypeRelations.isSubtype(this, otherType);
    }

    abstract getFields(): JavaField[];
    abstract getOwnMethods(): JavaMethod[];
    abstract getAllMethods(): JavaMethod[];

    private _isMainClass?: boolean;

    set isMainClass(isMainClass: boolean) {
        this._isMainClass = true;
    }

    get isMainClass(): boolean {
        return this._isMainClass != null;
    }

    getOwnAndInheritedFields(): JavaField[] {
        return this.getFields();
    }

    abstract getField(identifier: string, uptoVisibility: Visibility, forceStatic?: boolean): JavaField | undefined;

    visibility: Visibility = TokenType.keywordPublic;
    isStatic: boolean = false; // static inner classes behave differently from non-static inner classes
    isFinal: boolean = false;

    private _outerType?: NonPrimitiveType | StaticNonPrimitiveType;      // a local class defined inside a static method has a StaticNonPrimitiveType outerType

    public isPrimitiveTypeWrapper: boolean = false;

    set outerType(ot: NonPrimitiveType | StaticNonPrimitiveType) {
        this._outerType = ot;
        ot.innerTypes.push(this);
    }

    get outerType(): NonPrimitiveType | StaticNonPrimitiveType | undefined {
        return this._outerType;
    }

    innerTypes: (NonPrimitiveType | StaticNonPrimitiveType)[] = [];

    private runtimeClass_?: Klass;

    public get runtimeClass(): Klass | undefined {
        return this.runtimeClass_;
    }

    public set runtimeClass(klass: Klass) {
        this.runtimeClass_ = klass;
    }

    isLibraryType: boolean = false;

    private extendsImplements: Record<string, boolean> = {};

    staticInitializer?: Program;

    diInstanceName?: string;
    diInitializer?: Program;

    staticConstructorsDependOn: Map<NonPrimitiveType, boolean> = new Map();

    /**
     * Runtime key (see RuntimeNames.ts): if B is inner Class of A which resides in package p, then this is "p.A.B".
     * Types of user libraries have a prefix per library version, e.g. "#lib12.p.A.B".
     */
    public pathAndIdentifierAsDotSeparatedString: string;

    public pathAndIdentifierAsArray: string[]; // If B is inner Class of A which resides in package p, then this is ["p", "A", "B"]

    /**
     * Qualified name as in Java (without the prefix of user library types), e.g. "java.util.ArrayList", "p.A.B"
     */
    public javaName: string;

    /** declared with modifier public (the compiler treats a missing visibility modifier as public as well) */
    public hasPublicModifier: boolean = false;

    public staticType: StaticNonPrimitiveType;

    annotations: JavaAnnotation[] = [];

    constructor(identifier: string, identifierRange: IRange, pathAndIdentifier: string, module: JavaBaseModule) {
        super(identifier, identifierRange, module);
        this.isPrimitive = false;
        this.pathAndIdentifierAsDotSeparatedString = pathAndIdentifier || identifier;
        this.pathAndIdentifierAsArray = this.pathAndIdentifierAsDotSeparatedString.split(".");
        this.javaName = stripLibraryKeyPrefix(this.pathAndIdentifierAsDotSeparatedString);
        this.extendsImplements[this.pathAndIdentifierAsDotSeparatedString] = true;
        this.extendsImplements[SystemClassKeys.Object] = true;
        this.staticType = new StaticNonPrimitiveType(this);
    }

    /**
     * Name as returned by Class.getName() in Java: nested types are separated by $, e.g. "p.A$B"
     */
    getBinaryName(): string {
        let outer = this.outerType;
        if (outer && outer.kind != "static" && outer !== this) return (<NonPrimitiveType>outer).getBinaryName() + "$" + this.identifier;
        return this.javaName;
    }



    getExtendedImplementedIdentifiers(): string[] {
        return Object.getOwnPropertyNames(this.extendsImplements);
    }

    fastExtendsImplements(identifier: string) {
        return this.extendsImplements[identifier] ? true : false;
    }

    registerChildType(childType: NonPrimitiveType) {
        childType.extendsImplements[this.pathAndIdentifierAsDotSeparatedString] = true;
    }

    getDefaultValue() {
        return null;
    }

    initRuntimeClass(baseClass: Klass) {
        let that = this;
        this.runtimeClass = class extends baseClass {
            static type = that;
            constructor() {
                super();
            }
        };
    }

    getPossibleMethods(identifier: string, isConstructor: boolean, hasToBeStatic: boolean): JavaMethod[] {
        let methodsWithArbitraryParameterCount: JavaMethod[] = [];

        if (isConstructor) {
            let type: NonPrimitiveType | undefined = this;
            while (type) {
                let constructorList = type.getOwnMethods().filter(m => m.isConstructor);
                methodsWithArbitraryParameterCount = methodsWithArbitraryParameterCount
                    .concat(constructorList);
                //@ts-ignore
                if (type["getExtends"] && constructorList.length == 0) {
                    //@ts-ignore
                    type = type.getExtends();
                } else {
                    break;
                }
            }

        } else {

            methodsWithArbitraryParameterCount = this.getOwnMethods()
                .filter(m => !m.isConstructor && m.identifier == identifier && (!hasToBeStatic || m.isStatic))

            //@ts-ignore
            let ext = this.getExtends() as NonPrimitiveType | NonPrimitiveType[] | undefined;        // is array if this instanceOf JavaInterface

            if (ext) {
                if (!Array.isArray(ext)) ext = [ext];

                for (let type of ext) {
                    methodsWithArbitraryParameterCount = methodsWithArbitraryParameterCount
                        .concat(type.getPossibleMethods(identifier, isConstructor, hasToBeStatic));
                }
            }

        }

        return methodsWithArbitraryParameterCount;
    }

    isVisibleFrom(classContext: NonPrimitiveType | undefined) {
        if (this.visibility == TokenType.keywordPublic || !classContext) return true;
        if (this.outerType == classContext || this.innerTypes.includes(classContext)) return true;
        if (this.visibility == TokenType.keywordProtected) {
            if (this.outerType && classContext.extendsImplements[(<NonPrimitiveType>this.outerType).pathAndIdentifierAsDotSeparatedString]) {
                return true;
            }
        }
        return false;
    }

    hasFullSpeedMethods(): boolean {
        return this.hasAnnotation(JavaAnnotations.Fullspeed.identifier);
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

    createClassField(classType: NonPrimitiveType): JavaField {
        const cf = new JavaField("class", EmptyRange.instance, this.module, this, TokenType.keywordPublic);
        cf._isStatic = true;
        cf.template = "§1.type.getClassObject()";
        cf.classEnum = <any>this;
        cf.documentation = JRC.classFieldComment;
        cf.hiddenWhenDebugging = true;
        cf.type = TypeFactory.parameterize(<JavaClass>classType, [this]);
        return cf;
    }

    getChildTypeByIdentifier(identifier: string): JavaType | undefined {
        return this.innerTypes.find(t => t.identifier == identifier);
    }

    getPath(): string[] {
        return this.pathAndIdentifierAsArray;
    }

} 