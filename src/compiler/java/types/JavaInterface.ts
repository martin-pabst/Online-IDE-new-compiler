import { CompilerFile } from "../../common/module/CompilerFile";
import { IRange } from "../../common/range/Range";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { ClassClass } from "../runtime/system/ClassClass.ts";
import { GenericTypeParameter } from "./GenericTypeParameter";
import { JavaField } from "./JavaField";
import { JavaMethod } from "./JavaMethod";
import { JavaType } from "./JavaType";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { Visibility } from "./Visibility";
import * as monaco from 'monaco-editor'
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { Substitution } from "./generics/Substitution.ts";
import { MemberTypes } from "./generics/MemberTypes.ts";
import { TypeFactory } from "./generics/TypeFactory.ts";
import { TypeRelations } from "./generics/TypeRelations.ts";
import type { TypeArgument, WildcardType } from "./WildcardType.ts";

export abstract class IJavaInterface extends NonPrimitiveType {

    constructor(public identifier: string, public identifierRange: IRange, path: string, public module: JavaBaseModule) {
        super(identifier, identifierRange, path, module);
    }

    abstract getAllImplementedInterfaces(): IJavaInterface[];

    getCompletionItemDetail(): string {
        return JCM.interface();
    }

    getClassObject(): ClassClass {
        return null;
    }

    getFile(): CompilerFile {
        return this.module.file;
    }

    getFields(): JavaField[] { return [] };

    abstract getOwnMethods(): JavaMethod[];

    abstract getExtends(): IJavaInterface[];

    isFunctionalInterface(): boolean {
        return MemberTypes.isFunctionalInterface(this);
    }

    getPossibleMethods(identifier: string, isConstructor: boolean, hasToBeStatic: boolean): JavaMethod[] {
        if(isConstructor) return [];
        return super.getPossibleMethods(identifier, isConstructor, hasToBeStatic);
    }

    findImplementedInterface(identifier: string): IJavaInterface | undefined {
        if (this.identifier == identifier) return this;
        for (let ext of this.getExtends()) {
            let intf = ext.findImplementedInterface(identifier);
            if (intf) return intf;
        }
        return undefined;
    }

    getField(identifier: string, uptoVisibility: Visibility, forceStatic: boolean = false): JavaField | undefined {
        let field = this.getFields().find(f => f.identifier == identifier && f.visibility <= uptoVisibility && (f._isStatic || !forceStatic));
        if (field) return field;
        if (uptoVisibility == TokenType.keywordPrivate) uptoVisibility = TokenType.keywordProtected;
        for (let interf of this.getExtends()) {
            field = interf.getField(identifier, uptoVisibility, forceStatic);
            if (field) return field
        }
        return undefined;
    }

    toString(): string {
        let s: string = this.identifier;

        if (this.genericTypeParameters && this.genericTypeParameters.length > 0) {
            s += "<" + this.genericTypeParameters.map(gi => gi.toString()).join(", ") + ">";
        }
        return s;
    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string,
        rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: false): monaco.languages.CompletionItem[] {

        let itemList: monaco.languages.CompletionItem[] = [];

        for (let method of this.getAllMethods().filter( m => (m.classEnumInterface == this || m.visibility != TokenType.keywordPrivate) && (m.isStatic || !onlyStatic))) {

            itemList.push({
                label: method.getCompletionLabel(),
                filterText: method.identifier,
                command: {
                    id: "editor.action.triggerParameterHints",
                    title: '123',
                    arguments: []
                },
                kind: monaco.languages.CompletionItemKind.Method,
                insertText: method.getCompletionSnippet(leftBracketAlreadyThere),
                detail: method.returnParameterType ? method.returnParameterType.getDeclaration() : "void",
                range: rangeToReplace,
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                documentation: method.documentation == null ? undefined : {
                    value: typeof method.documentation == "string" ? method.documentation : method.documentation()
                }
            });
        }

        return itemList;


    }


}


export class JavaInterface extends IJavaInterface {

    readonly kind = "interface";

    methods: JavaMethod[] = [];
    fields: JavaField[] = [];               // An interface may have fields, but they must be static final

    private extends: IJavaInterface[] = [];

    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule) {
        super(identifier, identifierRange, path, module);
        this.genericTypeParameters = [];
    }

    getFields(): JavaField[] {
        return this.fields;
    }

    isGenericVariant(): boolean {
        return false;
    }

    isGenericTypeParameter(): boolean {
        return false;
    }

    addExtends(ext: IJavaInterface | IJavaInterface[]) {
        if (!Array.isArray(ext)) ext = [ext];
        this.extends = this.extends.concat(ext);
    }

    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        if (type) this.registerChildType(type);

        type = type || this;

        for (let impl of this.extends) {
            (<JavaInterface>impl).registerExtendsImplementsOnAncestors(type);
        }

    }


    getExtends(): IJavaInterface[] {
        return this.extends;
    }

    cachedAllImplementedInterfaces?: IJavaInterface[];
    getAllImplementedInterfaces(): IJavaInterface[] {
        if(!this.cachedAllImplementedInterfaces){
            this.cachedAllImplementedInterfaces = [];
            for(let intf of this.getExtends()){
                this.cachedAllImplementedInterfaces.push(intf);
                this.cachedAllImplementedInterfaces = this.cachedAllImplementedInterfaces?.concat(intf.getAllImplementedInterfaces());
            }
        }
        return this.cachedAllImplementedInterfaces!;
    }


    public getOwnMethods(): JavaMethod[] {
        return this.methods;
    }

    public getAllMethods(): JavaMethod[] {
        let methods: JavaMethod[] = this.methods;
        for (let impl of this.extends) {
            methods = methods.concat(impl.getAllMethods());
        }
        return methods;
    }

    private getAllInheritedMethodsHelper(alreadyFoundSignatureMap: Map<string, JavaMethod>) {
        for (let m of this.methods) {
            let signature = m.getInternalName("java");
            if (!alreadyFoundSignatureMap.get(signature)) {
                alreadyFoundSignatureMap.set(signature, m);
            }
        }
        for (let intf of this.extends) {
            (<JavaInterface>intf).getAllInheritedMethodsHelper(alreadyFoundSignatureMap);
        }
    }

    public getAllInheritedMethods(): JavaMethod[] {
        let map: Map<string, JavaMethod> = new Map();
        this.getAllInheritedMethodsHelper(map);
        let list: JavaMethod[] = [];
        map.forEach((method, signatur) => list.push(method));
        return list;
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        decl += "interface " + this.identifier;

        if (this.genericTypeParameters && this.genericTypeParameters.length > 0) {
            decl += "<" + this.genericTypeParameters.map(gi => {
                return gi.getDeclaration();
            }).join(", ") + ">";
        }

        if(this.getExtends().length > 0){
            decl += " extends " + this.getExtends().map(ext => ext.toString()).join(", ");
        }

        return decl;

    }

    getCompletionItems(visibilityUpTo: Visibility, leftBracketAlreadyThere: boolean, identifierAndBracketAfterCursor: string,
        rangeToReplace: monaco.IRange, methodContext: JavaMethod | undefined, onlyStatic?: false): monaco.languages.CompletionItem[] {
            const items = super.getCompletionItems(visibilityUpTo, leftBracketAlreadyThere, identifierAndBracketAfterCursor, rangeToReplace,
                methodContext, onlyStatic);

            for(let gp of this.genericTypeParameters){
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


export class GenericVariantOfJavaInterface extends IJavaInterface {

    readonly kind = "parameterizedInterface";

    private cachedSubstitution?: Substitution;

    private cachedMethods?: JavaMethod[];

    private cachedExtends?: IJavaInterface[];

    private cachedAllImplementedInterfaces?: IJavaInterface[];

    /**
     * Only TypeFactory.parameterize calls this constructor.
     * @param typeArguments in the order of the type parameters of isGenericVariantOf
     * @param isRaw raw type, e.g. List without type arguments (see TypeFactory.raw)
     */
    constructor(public isGenericVariantOf: JavaInterface, readonly typeArguments: readonly TypeArgument[], readonly isRaw: boolean = false) {
        super(isGenericVariantOf.identifier, isGenericVariantOf.identifierRange, isGenericVariantOf.pathAndIdentifierAsDotSeparatedString, isGenericVariantOf.module);
    }

    /**
     * type parameters of isGenericVariantOf -> type arguments of this type
     */
    get substitution(): Substitution {
        return this.cachedSubstitution ??= new Substitution(this.isGenericVariantOf.genericTypeParameters, this.typeArguments);
    }

    /**
     * Type argument of this type for type parameter tv of isGenericVariantOf
     */
    getTypeArgument(tv: GenericTypeParameter): TypeArgument | undefined {
        return this.substitution.get(tv);
    }

    get runtimeClass(): Klass | undefined {
        return this.isGenericVariantOf?.runtimeClass;
    }

    toString(): string {
        if (this.isRaw) return this.identifier;
        return this.identifier + "<" + this.typeArguments.map(type => type?.toString()).join(", ") + ">";
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        decl += "interface " + this.toString();

        if(this.getExtends().length > 0){
            decl += " extends " + this.getExtends().map(ext => ext.toString()).join(", ");
        }

        return decl;

    }

    isGenericVariant(): boolean {
        return true;
    }

    isGenericTypeParameter(): boolean {
        return false;
    }

    public getOwnMethods(): JavaMethod[] {
        return this.cachedMethods ??= this.isGenericVariantOf.getOwnMethods().map(m => MemberTypes.instantiateMethod(m, this, this.substitution));
    }

    public getAllMethods(): JavaMethod[] {
        let methods: JavaMethod[] = this.getOwnMethods();
        for (let impl of this.getExtends()) {
            methods = methods.concat(impl.getAllMethods());
        }
        return methods;
    }

    getExtends(): IJavaInterface[] {
        return this.cachedExtends ??= this.isGenericVariantOf.getExtends().map(impl => <IJavaInterface>this.supertype(impl));
    }

    getAllImplementedInterfaces(): IJavaInterface[] {
        return this.cachedAllImplementedInterfaces ??= this.isGenericVariantOf.getAllImplementedInterfaces().map(impl => <IJavaInterface>this.supertype(impl));
    }

    /**
     * Supertype of the declaration as seen from this type: substituted, for raw types raw
     */
    private supertype(type: NonPrimitiveType): NonPrimitiveType {
        return this.isRaw ? TypeFactory.rawOf(type) : this.substitution.applyRead(type);
    }


    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        this.isGenericVariantOf.registerExtendsImplementsOnAncestors(type);
    }
}

TypeFactory.constructors.parameterizedInterface = (decl, args, isRaw) => new GenericVariantOfJavaInterface(decl, args, isRaw);
