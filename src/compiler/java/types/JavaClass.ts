import { Klass } from "../../common/interpreter/StepFunction.ts";
import { IRange } from "../../common/range/Range";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ColorHelper } from "../lexer/ColorHelper.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaTypeStore } from "../module/JavaTypeStore.ts";
import { ClassClass } from "../runtime/system/ClassClass.ts";
import { TypeVariable } from "./TypeVariable.ts";
import { JavaField } from "./JavaField";
import { ParameterizedInterfaceType, IJavaInterface, JavaInterface } from "./JavaInterface";
import { JavaMethod } from "./JavaMethod";
import { JavaType } from "./JavaType";
import { JavaTypeWithInstanceInitializer } from "./JavaTypeWithInstanceInitializer.ts";
import { NonPrimitiveType } from "./NonPrimitiveType";
import type { StaticNonPrimitiveType } from "./StaticNonPrimitiveType.ts";
import { Visibility } from "./Visibility";
import * as monaco from 'monaco-editor'
import { Substitution } from "./generics/Substitution.ts";
import { MemberTypes } from "./generics/MemberTypes.ts";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { TypeRelations } from "./generics/TypeRelations.ts";
import type { TypeArgument, WildcardType } from "./WildcardType.ts";

export abstract class IJavaClass extends JavaTypeWithInstanceInitializer {

    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule) {
        super(identifier, identifierRange, path, module);
        this.isPrimitive = false;
    }

    abstract getFields(): JavaField[];
    abstract getOwnMethods(): JavaMethod[];

    abstract getExtends(): IJavaClass | undefined;
    abstract getImplements(): IJavaInterface[];

    abstract getAllImplementedInterfaces(): ConcatArray<IJavaInterface>;


    getOwnAndInheritedFields(): JavaField[] {
        let fields: JavaField[] = this.getFields();

        let baseClass = this.getExtends();
        if (baseClass) {
            fields = fields.concat(baseClass.getOwnAndInheritedFields())
        }

        return fields;
    }

    getCompletionItemDetail(): string {
        return JCM.class();
    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string,
        rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: false): monaco.languages.CompletionItem[] {

        let itemList: monaco.languages.CompletionItem[] = [];

        for (let field of this.getFields().filter(f => f.visibility <= visibilityUpTo && (f._isStatic || !onlyStatic))) {
            let isColor = this.identifier == 'Color' && field._isStatic;

            itemList.push({
                label: field.identifier, // field.toString(),
                kind: isColor ? monaco.languages.CompletionItemKind.Color : monaco.languages.CompletionItemKind.Field,
                detail: isColor ? ColorHelper.intColorToHexRGB(ColorHelper.predefinedColors[field.identifier]) : (field.type ? field.type.toString() : ""),
                insertText: field.identifier,
                range: rangeToReplace,
                documentation: field.documentation == null ? undefined : {
                    value: typeof field.documentation == "string" ? field.documentation : field.documentation()
                },
                //@ts-ignore
                signature: field.toString()
            });

            if (field?.type && field.type["dimension"] !== undefined) { 
                let dimension: number = field.type["dimension"];
                itemList.push({
                    label: field.identifier + "[]".repeat(dimension),
                    kind: monaco.languages.CompletionItemKind.Field,
                    insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                    detail: field.getDeclaration(),
                    insertText: field.identifier + this.getArraySnippetEnding(dimension),
                    filterText: field.identifier,
                    range: rangeToReplace
                })

            }
        }

        for (let method of this.getOwnMethods().filter(m => (m.classEnumInterface == this || m.visibility != TokenType.keywordPrivate) && (m.isStatic || !onlyStatic))) {
            if (method.isConstructor) {
                if (methodContext?.isConstructor && methodContext != method && method.classEnumInterface == this.getExtends()) {
                    this.pushSuperCompletionItem(itemList, method, leftBracketAlreadyThere, rangeToReplace);
                    continue;
                } else {
                    continue;
                }
            }

            itemList.push({
                label: method.getCompletionLabel(),
                filterText: method.identifier,
                command: {
                    id: "editor.action.triggerParameterHints",
                    title: '123',
                    arguments: []
                },
                detail: method.returnParameterType ? method.returnParameterType.getDeclaration() : "void",
                kind: monaco.languages.CompletionItemKind.Method,
                insertText: method.getCompletionSnippet(leftBracketAlreadyThere),
                range: rangeToReplace,
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                documentation: method.documentation == null ? undefined : {
                    value: typeof method.documentation == "string" ? method.documentation : method.documentation()
                },
                sortText: method.identifier,
                //@ts-ignore
                signature: method.getSignature()
            });
        }

        if (this.getExtends()) {
            if (visibilityUpTo == TokenType.keywordPrivate) visibilityUpTo = TokenType.keywordProtected;
            itemList = itemList.concat(this.getExtends()!.getCompletionItems(visibilityUpTo, leftBracketAlreadyThere, identifierAndBracketAfterCursor,
                rangeToReplace, methodContext, onlyStatic));
        }

        if (this.isMainClass) {
            let identifiers = ['args', '$main', 'fromJson', 'class'];
            itemList = itemList.filter(item => {
                if (identifiers.indexOf(item.filterText) >= 0) return false;
                if (identifiers.indexOf(item.insertText) >= 0) return false;
                return true;
            });
        }

        return itemList;


    }


    pushSuperCompletionItem(itemList: monaco.languages.CompletionItem[], method: JavaMethod, leftBracketAlreadyThere: boolean,
        rangeToReplace: monaco.IRange) {
        itemList.push({
            label: method.getCompletionLabel().replace(method.identifier, "super"),
            filterText: "super",
            command: {
                id: "editor.action.triggerParameterHints",
                title: '123',
                arguments: []
            },
            kind: monaco.languages.CompletionItemKind.Method,
            insertText: method.getCompletionSnippet(leftBracketAlreadyThere).replace(method.identifier, "super"),
            range: rangeToReplace,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: method.documentation == null ? undefined : {
                value: typeof method.documentation == "string" ? method.documentation : method.documentation()
            }
        });

    }


    getField(identifier: string, uptoVisibility: Visibility, forceStatic: boolean = false): JavaField | undefined {
        let field = this.getFields().find(f => f.identifier == identifier && f.visibility <= uptoVisibility && (f._isStatic || !forceStatic));
        if (field) return field;
        if (uptoVisibility == TokenType.keywordPrivate) uptoVisibility = TokenType.keywordProtected;

        let baseClass = this.getExtends();
        if (baseClass) {
            return baseClass.getField(identifier, uptoVisibility, forceStatic);
        } else {
            return undefined;
        }
    }

    toString(): string {
        let s: string = this.identifier;

        if (this.genericTypeParameters && this.genericTypeParameters.length > 0) {
            s += "<" + this.genericTypeParameters.map(gi => gi.toString()).join(", ") + ">";
        }
        return s;
    }

    abstract isAbstract(): boolean;

    hasAncestorOrIs(objectType: NonPrimitiveType): boolean {
        if (this == objectType) return true;
        let ext = this.getExtends();
        if (ext == null) return false;
        if (ext == objectType) return true;
        return ext.hasAncestorOrIs(objectType);
    }

    findMethodWithSignature(otherMethod: JavaMethod): JavaMethod | undefined {
        let otherMethodsIdentifier = otherMethod.identifier;
        let otherMethodsParameterCount = otherMethod.parameters.length;
        for (let method of this.getOwnMethods()) {
            if (method.identifier == otherMethodsIdentifier && method.parameters.length == otherMethodsParameterCount) {
                let parameterTypesCompatible: boolean = true;
                let adaptation = MemberTypes.adaptTypeParameters(method, otherMethod);
                for (let i = 0; i < otherMethodsParameterCount; i++) {
                    let methodsParameterType = method.parameters[i].type;
                    let otherMethodsParameterType = otherMethod.parameters[i].type;
                    if (methodsParameterType && otherMethodsParameterType) {
                        otherMethodsParameterType = adaptation.applyWrite(otherMethodsParameterType);
                        if (!TypeRelations.isSameType(methodsParameterType, otherMethodsParameterType)) {
                            if (!(otherMethodsParameterType instanceof NonPrimitiveType && methodsParameterType instanceof NonPrimitiveType)) {
                                parameterTypesCompatible = false;
                                break;
                            } else {
                                if (!methodsParameterType.canImplicitlyCastTo(otherMethodsParameterType)) {
                                    parameterTypesCompatible = false;
                                    break;
                                }
                            }
                        }
                    }
                }
                if (parameterTypesCompatible) return method;
            }
        }
        if (this.getExtends()) {
            return (<IJavaClass>this.getExtends()).findMethodWithSignature(otherMethod);
        }

        return undefined;
    }

}


export class JavaClass extends IJavaClass {

    readonly kind = "class";

    isStatic: boolean = false;
    _isAbstract: boolean = false;

    // class built for a lambda function: inside the lambda function, this denotes the enclosing object
    isLambdaClass: boolean = false;

    fields: JavaField[] = [];
    methods: JavaMethod[] = [];

    private extends?: IJavaClass;
    private implements: IJavaInterface[] = [];


    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule, public range?: IRange) {
        super(identifier, identifierRange, path, module);
        this.genericTypeParameters = [];
    }

    setExtends(ext: IJavaClass) {
        this.extends = ext;
    }

    addImplements(impl: IJavaInterface | IJavaInterface[]) {
        if (!Array.isArray(impl)) impl = [impl];
        this.implements = this.implements.concat(impl);
    }

    getExtends(): IJavaClass | undefined {
        return this.extends;
    }

    getImplements(): IJavaInterface[] {
        return this.implements;
    }

    cachedAllImplementedInterfaces?: IJavaInterface[];
    getAllImplementedInterfaces(): IJavaInterface[] {

        if (!this.cachedAllImplementedInterfaces) {
            this.cachedAllImplementedInterfaces = [];
            for (let intf of this.getImplements()) {
                this.cachedAllImplementedInterfaces.push(intf);
                this.cachedAllImplementedInterfaces = this.cachedAllImplementedInterfaces.concat(intf.getAllImplementedInterfaces());
            }
            let baseClass = this.getExtends();
            if (baseClass) {
                this.cachedAllImplementedInterfaces = this.cachedAllImplementedInterfaces.concat(baseClass.getAllImplementedInterfaces());
            }
        }

        return this.cachedAllImplementedInterfaces;

    }

    isAbstract(): boolean {
        return this._isAbstract;
    }

    public getFields(): JavaField[] {

        return this.fields;

    }

    public getOwnMethods(): JavaMethod[] {
        return this.methods;
    }

    public getAllMethods(): JavaMethod[] {
        if (this.extends) {
            return this.methods.concat(this.extends?.getAllMethods());
        } else {
            return this.methods;
        }
    }

    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        if (type) this.registerChildType(type);

        type = type || this;

        (<JavaClass>this.extends)?.registerExtendsImplementsOnAncestors(type);
        for (let impl of this.implements) {
            (<JavaInterface>impl).registerExtendsImplementsOnAncestors(type);
        }

    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        if (this.isAbstract()) decl += "abstract ";
        decl += "class " + this.identifier;
        if (this.genericTypeParameters && this.genericTypeParameters.length > 0) {
            decl += "<" + this.genericTypeParameters.map(gp => gp.getDeclaration()) + ">";
        }
        if (this.extends && this.extends.identifier != 'Object') decl += " extends " + this.extends.toString();
        if (this.implements.length > 0) {
            decl += " implements " + this.implements.map(impl => impl.toString()).join(", ");
        }
        return decl;
    }

    getMainMethod(): JavaMethod | undefined {
        let method: JavaMethod | undefined = this.methods.find(m => m.identifier == JavaCompilerStringConstants.mainMethodIdentifier);
        if (method) return method;
        return this.methods.find(m => m.isStatic && m.identifier == 'main' && m.getSignature().toLocaleLowerCase() == 'void main(string[])')
    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string,
        rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: false): monaco.languages.CompletionItem[] {
        const items = super.getCompletionItems(visibilityUpTo, leftBracketAlreadyThere, identifierAndBracketAfterCursor, rangeToReplace,
            methodContext, onlyStatic);

        for (let gp of this.genericTypeParameters) {
            items.push({
                label: gp.identifier,
                detail: gp.getDeclaration(),
                kind: monaco.languages.CompletionItemKind.TypeParameter,
                range: rangeToReplace,
                insertText: gp.identifier
            })
        }

        return items;
    }

}

export class ParameterizedClassType extends IJavaClass {

    readonly kind = "parameterizedClass";

    private cachedSubstitution?: Substitution;

    private cachedFields?: JavaField[];
    private cachedMethods?: JavaMethod[];

    private cachedExtends?: IJavaClass;

    private cachedImplements?: IJavaInterface[];

    private cachedAllImplementedInterfaces?: IJavaInterface[];

    /**
     * Only TypeFactory.parameterize calls this constructor.
     * @param typeArguments in the order of the type parameters of genericDeclaration
     * @param isRaw raw type, e.g. ArrayList without type arguments (see TypeFactory.raw)
     * @param parameterizedOuterType for a non-static inner class of a generic class: the type of the enclosing object,
     *          e.g. Outer<String> in Outer<String>.Inner. Its type arguments replace the type parameters of the outer
     *          class which the members of the inner class use. (genericDeclaration may have no type parameters then.)
     */
    constructor(public genericDeclaration: JavaClass, readonly typeArguments: readonly TypeArgument[], readonly isRaw: boolean = false,
        readonly parameterizedOuterType?: ParameterizedClassType) {
        super(genericDeclaration.identifier, genericDeclaration.identifierRange, genericDeclaration.pathAndIdentifierAsDotSeparatedString, genericDeclaration.module);
        this.isFinal = this.genericDeclaration.isFinal;
        this.isStatic = this.genericDeclaration.isStatic;
        this.documentation = this.genericDeclaration.documentation;
    }

    /**
     * type parameters of genericDeclaration (and of the outer classes, see parameterizedOuterType) -> type arguments of this type
     */
    get substitution(): Substitution {
        if (!this.cachedSubstitution) {
            let own = new Substitution(this.genericDeclaration.genericTypeParameters, this.typeArguments);
            this.cachedSubstitution = this.parameterizedOuterType ? this.parameterizedOuterType.substitution.extendedBy(own) : own;
        }
        return this.cachedSubstitution;
    }

    get outerType(): NonPrimitiveType | StaticNonPrimitiveType | undefined {
        return this.genericDeclaration.outerType;
    }

    /**
     * Type argument of this type for type parameter tv of genericDeclaration
     */
    getTypeArgument(tv: TypeVariable): TypeArgument | undefined {
        return this.substitution.get(tv);
    }

    get runtimeClass(): Klass | undefined {
        return this.genericDeclaration?.runtimeClass;
    }

    getClassObject(): ClassClass {
        return this.genericDeclaration.getClassObject();
    }


    toString(): string {
        let prefix = this.parameterizedOuterType ? this.parameterizedOuterType.toString() + "." : "";
        if (this.isRaw || this.typeArguments.length == 0) return prefix + this.identifier;
        return prefix + this.identifier + "<" + this.typeArguments.map(type => type?.toString()).join(", ") + ">";
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        if (this.isAbstract()) decl += "abstract ";
        decl += "class " + this.toString();

        if (this.getExtends()) decl += " extends " + this.getExtends()!.toString();
        if (this.getImplements().length > 0) {
            decl += " implements " + this.getImplements().map(impl => impl.toString()).join(", ");
        }

        return decl;
    }

    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        this.genericDeclaration.registerExtendsImplementsOnAncestors(type);
    }

    isAbstract(): boolean {
        return this.genericDeclaration.isAbstract();
    }

    public getFields(): JavaField[] {
        return this.cachedFields ??= this.genericDeclaration.getFields().map(f => MemberTypes.instantiateField(f, this.substitution));
    }

    public getOwnMethods(): JavaMethod[] {
        return this.cachedMethods ??= this.genericDeclaration.getOwnMethods().map(m => MemberTypes.instantiateMethod(m, this, this.substitution));
    }

    public getAllMethods(): JavaMethod[] {
        let extend = this.getExtends();
        if (extend) {
            return this.getOwnMethods().concat(extend.getAllMethods());
        } else {
            return this.getOwnMethods();
        }
    }

    getExtends(): IJavaClass | undefined {
        let originalExtends = this.genericDeclaration.getExtends();
        if (!originalExtends) return undefined;
        return this.cachedExtends ??= <IJavaClass>this.supertype(originalExtends);
    }

    getImplements(): IJavaInterface[] {
        return this.cachedImplements ??= this.genericDeclaration.getImplements().map(impl => <IJavaInterface>this.supertype(impl));
    }

    getAllImplementedInterfaces(): IJavaInterface[] {
        return this.cachedAllImplementedInterfaces ??= this.genericDeclaration.getAllImplementedInterfaces().map(impl => <IJavaInterface>this.supertype(impl));
    }

    /**
     * Supertype of the declaration as seen from this type: substituted, for raw types raw
     */
    private supertype(type: NonPrimitiveType): NonPrimitiveType {
        return this.isRaw ? TypeFactory.rawOf(type) : this.substitution.applyRead(type);
    }


}

TypeFactory.constructors.parameterizedClass = (decl, args, isRaw, outer) => new ParameterizedClassType(decl, args, isRaw, outer);
