import { Error } from "../../common/Error.ts";
import { Klass } from "../../common/interpreter/StepFunction.ts";
import { IRange } from "../../common/range/Range";
import { JavaCompilerStringConstants } from "../JavaCompilerStringConstants.ts";
import { TokenType, TokenTypeReadable } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { ColorHelper } from "../lexer/ColorHelper.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { JavaTypeStore } from "../module/JavaTypeStore.ts";
import { ImplementInterfaceOrAbstractClassQuickfix } from "../monacoproviders/quickfix/ImplementInterfaceOrAbstractClassQuickfix.ts";
import { ClassClass } from "../runtime/system/ClassClass.ts";
import { GenericTypeParameter } from "./GenericTypeParameter.ts";
import { JavaField } from "./JavaField";
import { GenericVariantOfJavaInterface, IJavaInterface, JavaInterface } from "./JavaInterface";
import { JavaMethod } from "./JavaMethod";
import { JavaType } from "./JavaType";
import { JavaTypeWithInstanceInitializer } from "./JavaTypeWithInstanceInitializer.ts";
import { NonPrimitiveType } from "./NonPrimitiveType";
import { Visibility } from "./Visibility";
import * as monaco from 'monaco-editor'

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


    findImplementedInterface(identifier: string): IJavaInterface | undefined {

        for (let ext of this.getImplements()) {
            let intf = ext.findImplementedInterface(identifier);
            if (intf) return intf;
        }

        if (this.getExtends()) return this.getExtends()?.findImplementedInterface(identifier);

        return undefined;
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

    getAbsoluteName(): string {
        let s: string = this.pathAndIdentifierAsDotSeparatedString;

        if (this.genericTypeParameters && this.genericTypeParameters.length > 0) {
            s += "<" + this.genericTypeParameters.map(gi => gi.getAbsoluteName()).join(", ") + ">";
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
                for (let i = 0; i < otherMethodsParameterCount; i++) {
                    let methodsParameterType = method.parameters[i].type;
                    let otherMethodsParameterType = otherMethod.parameters[i].type;
                    if (methodsParameterType && otherMethodsParameterType) {
                        if (methodsParameterType.toString() != otherMethodsParameterType.toString()) {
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

    isStatic: boolean = false;
    _isAbstract: boolean = false;

    fields: JavaField[] = [];
    methods: JavaMethod[] = [];

    private extends?: IJavaClass;
    private implements: IJavaInterface[] = [];


    constructor(identifier: string, identifierRange: IRange, path: string, module: JavaBaseModule, public range?: IRange) {
        super(identifier, identifierRange, path, module);
        this.genericTypeParameters = [];
    }

    getAbstractMethodsNotYetImplemented(): JavaMethod[] {

        let abstractMethods: JavaMethod[] = [];
        let concreteMethodSignatures: Map<string, JavaMethod[]> = new Map();

        let klass: IJavaClass | undefined = this;

        while (klass) {
            for (let m of klass.getOwnMethods()) {
                if (m.isAbstract && klass != this) {
                    abstractMethods.push(m);
                } else {
                    let signature = m.getSignatureWithoutReturnParameter();
                    let list = concreteMethodSignatures.get(signature);
                    if (!list) {
                        list = [];
                        concreteMethodSignatures.set(signature, list);
                    }
                    list.push(m);
                }
            }
            klass = klass.getExtends();
        }

        let abstractMethodsNotYetImplemented: JavaMethod[] = [];

        for (let abstractMethod of abstractMethods) {
            let concreteMethods = concreteMethodSignatures.get(abstractMethod.getSignatureWithoutReturnParameter());
            if (!concreteMethods) {
                abstractMethodsNotYetImplemented.push(abstractMethod);
            } else {
                let isImplemented: boolean = false;
                for (let concreteMethod of concreteMethods) {
                    if (concreteMethod.returnParameterType?.toString() == abstractMethod.returnParameterType?.toString()) {
                        isImplemented = true;
                        concreteMethod.implementedMethod = abstractMethod;
                    } else {
                        let concreteReturnType = concreteMethod.returnParameterType;
                        let abstractReturnType = abstractMethod.returnParameterType;
                        if (concreteReturnType instanceof NonPrimitiveType && abstractReturnType instanceof NonPrimitiveType) {
                            if (concreteReturnType.canImplicitlyCastTo(abstractReturnType)) {
                                isImplemented = true;
                                concreteMethod.implementedMethod = abstractMethod;
                            }
                        }
                    }
                    // concreteMethods.forEach(m => m.implementedMethod = abstractMethod);
                }
                if (!isImplemented) {
                    abstractMethodsNotYetImplemented.push(abstractMethod);
                }
            }
        }

        return abstractMethodsNotYetImplemented;

    }
    
    /**
     * 02.04.26: Moved to IJavaClass, because also needed for GenericVariantOfJavaClass
     */
    // findMethodWithSignature(otherMethod: JavaMethod): JavaMethod | undefined {
    //     let otherMethodsIdentifier = otherMethod.identifier;
    //     let otherMethodsParameterCount = otherMethod.parameters.length;
    //     for (let method of this.methods) {
    //         if (method.identifier == otherMethodsIdentifier && method.parameters.length == otherMethodsParameterCount) {
    //             let parameterTypesCompatible: boolean = true;
    //             for (let i = 0; i < otherMethodsParameterCount; i++) {
    //                 let methodsParameterType = method.parameters[i].type;
    //                 let otherMethodsParameterType = otherMethod.parameters[i].type;
    //                 if (methodsParameterType && otherMethodsParameterType) {
    //                     if (methodsParameterType.toString() != otherMethodsParameterType.toString()) {
    //                         if (!(otherMethodsParameterType instanceof NonPrimitiveType && methodsParameterType instanceof NonPrimitiveType)) {
    //                             parameterTypesCompatible = false;
    //                             break;
    //                         } else {
    //                             if (!methodsParameterType.canImplicitlyCastTo(otherMethodsParameterType)) {
    //                                 parameterTypesCompatible = false;
    //                                 break;
    //                             }
    //                         }
    //                     }
    //                 }
    //             }
    //             if (parameterTypesCompatible) return method;
    //         }
    //     }
    //     if (this.extends) {
    //         return (<IJavaClass>this.extends).findMethodWithSignature(otherMethod);
    //     }

    //     return undefined;
    // }

    checkIfAbstractParentsAreImplemented() {
        if (!this._isAbstract) {
            let abstractMethodsNotYetImplemented: JavaMethod[] = this.getAbstractMethodsNotYetImplemented();
            if (abstractMethodsNotYetImplemented.length > 0) {
                let jc = JCM.abstractMethodsNotImplemented(this.identifier, abstractMethodsNotYetImplemented.map(m => m.getSignature()).join(", "));
                let error: Error = {
                    message: jc.message,
                    id: jc.id,
                    level: "error",
                    range: this.identifierRange,
                }

                this.module.errors.push(error);

                if (this.module instanceof JavaCompiledModule) {
                    this.module.quickfixes.push(new ImplementInterfaceOrAbstractClassQuickfix(this, abstractMethodsNotYetImplemented, this.extends, error))
                }

            }
        }
    }

    takeSignaturesFromOverriddenMethods(overriddenOrImplementedMethodPaths: Record<string, boolean>) {

        let baseClass = this.getExtends();
        let allBaseClassMethods = baseClass?.getAllMethods();
        if (!allBaseClassMethods) return;

        for (let m of this.methods) {
            let internalName = m.getInternalName("java");

            // JLS §8.4.8.1: m overrides the methods of its base classes with the same signature, i.e. the same identifier
            // and parameter types. The return type is not part of the signature: m may return a subtype of the overridden
            // method's return type (covariant return type, JLS §8.4.8.3), e.g. B method() in class B overrides
            // A method() in class A. As internal names contain the return type, they differ in this case.
            // Library methods returning primitive type string are left out: their return values have another
            // representation at runtime than those of methods returning String.
            let isOwnInstanceMethod = m.classEnumInterface == this && !m.isConstructor && !m.isStatic;
            let baseMethods: JavaMethod[] = [];
            let baseMethodWithIncompatibleReturnType: JavaMethod | undefined;
            for (let m1 of allBaseClassMethods) {
                if (m1.getInternalName("java") == internalName) {
                    baseMethods.push(m1);
                } else if (isOwnInstanceMethod && !m1.isConstructor && !m1.isStatic && m1.visibility != TokenType.keywordPrivate
                    && !m1.returnsPrimitiveString() && m.hasSameIdentifierAndParameterTypes(m1)) {
                    if (m.isReturnTypeSubstitutableFor(m1)) {
                        baseMethods.push(m1);
                    } else {
                        baseMethodWithIncompatibleReturnType ??= m1;
                    }
                }
            }

            if (baseMethodWithIncompatibleReturnType) {
                let jc = JCM.overridingMethodHasIncompatibleReturnType(m.getSignatureWithoutReturnParameter(),
                    baseMethodWithIncompatibleReturnType.classEnumInterface.identifier,
                    m.returnParameterType?.toString() ?? "void", baseMethodWithIncompatibleReturnType.returnParameterType?.toString() ?? "void");
                m.classEnumInterface.module.errors.push({
                    message: jc.message,
                    id: jc.id,
                    level: "error",
                    range: m.identifierRange
                })
            }

            if (baseMethods.length > 0) {
                let baseMethod = baseMethods[0];
                // name of an interface method which m implements, see checkIfInterfacesAreImplementedAndSupplementDefaultMethods
                let nameOfImplementedInterfaceMethod = m.getInternalNameWithGenericParameterIdentifiers("java");
                m.takeInternalJavaNameWithGenericParamterIdentifiersFrom(baseMethod);
                if (isOwnInstanceMethod) {
                    // Like the bridge methods of javac: m has to be callable by the internal names of all methods
                    // it overrides or implements.
                    if (nameOfImplementedInterfaceMethod != internalName) m.addBridgeInternalJavaName(nameOfImplementedInterfaceMethod);
                    for (let m1 of baseMethods) {
                        m.addBridgeInternalJavaName(m1.getInternalNameWithGenericParameterIdentifiers("java"));
                        m1.getBridgeInternalJavaNames().forEach(name => m.addBridgeInternalJavaName(name));
                    }
                }
                if (baseMethod.isFinal) {
                    let jc = JCM.methodOverridesFinalMethod(m.getSignature(), baseMethod.classEnumInterface.identifier);
                    m.classEnumInterface.module.errors.push({
                        message: jc.message,
                        id: jc.id,
                        level: "error",
                        range: m.identifierRange
                    })
                }
            }
            baseMethods.forEach(m => overriddenOrImplementedMethodPaths[m.getPathWithMethodIdentifier()] = true);

            let overrideAnnotation = m.annotations.find(a => a.identifier == 'Override');
            if (overrideAnnotation) {
                let implementsInterfaceMethod = isOwnInstanceMethod && this.getAllImplementedInterfaces().some(javaInterface =>
                    javaInterface.getOwnMethods().some(interfaceMethod =>
                        !interfaceMethod.isStatic && interfaceMethod.visibility != TokenType.keywordPrivate &&
                        m.hasSameIdentifierAndParameterTypes(interfaceMethod) && m.isReturnTypeSubstitutableFor(interfaceMethod)));
                if (baseMethods.length == 0 && !baseMethodWithIncompatibleReturnType && !implementsInterfaceMethod) {
                    let jc = JCM.overrideAnnotationNotNecessary(m.getSignature());
                    m.classEnumInterface.module.errors.push({
                        message: jc.message,
                        id: jc.id,
                        level: "warning",
                        range: overrideAnnotation.range
                    })
                }
            }
        }

    }


    /**
     * Returns the interfaces whose methods this class has to implement: the directly implemented interfaces and their
     * super-interfaces, each of them once. Every interface comes before its super-interfaces, so a method which a
     * sub-interface implements as default method is already supplemented when its super-interface is checked.
     *
     * Library classes: only the directly implemented interfaces, as before. For them this check takes over the
     * internal names of interface methods, which could rename the TypeScript methods of library classes.
     */
    private getInterfacesToCheck(): IJavaInterface[] {
        let directlyImplemented = this.getImplements();
        if (this.isLibraryType) return directlyImplemented;

        let visited = new Set<IJavaInterface>();
        let postOrder: IJavaInterface[] = [];

        let visit = (intf: IJavaInterface) => {
            let key = intf instanceof GenericVariantOfJavaInterface ? intf.isGenericVariantOf : intf;
            if (visited.has(key)) return;
            visited.add(key);
            for (let superInterface of intf.getExtends()) visit(superInterface);
            postOrder.push(intf);
        }

        // reverse post-order: each interface before its super-interfaces, directly implemented ones in declaration order
        [...directlyImplemented].reverse().forEach(visit);
        return postOrder.reverse();
    }

    checkIfInterfacesAreImplementedAndSupplementDefaultMethods() {
        for (let ji of this.getInterfacesToCheck()) {
            let javaInterface = <JavaInterface>ji;
            let notImplementedMethods: JavaMethod[] = [];
            for (let method of javaInterface.getOwnMethods()) {

                let classesMethod = this.findMethodWithSignature(method);

                if (!classesMethod) {
                    if (method.isDefault) {
                        let copy = method.getCopy();
                        // e.g. default T first() of Container<String>: the code of the default method is stored under the
                        // name with generic parameter identifiers, and calls via the interface use this name, too.
                        if (!this.isLibraryType) copy.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                        this.methods.push(copy);

                        let functionIdentifier = copy.getInternalNameWithGenericParameterIdentifiers("java");

                        // A generic variant (e.g. Container<String>) copies the runtime class of its interface when it is created,
                        // which happens before the runtime classes of the user's interfaces are built. So take the interface's one.
                        let declaringInterface: IJavaInterface = javaInterface instanceof GenericVariantOfJavaInterface ? javaInterface.isGenericVariantOf : javaInterface;

                        let f = () => {
                            let runtimeClass = this.runtimeClass;
                            let otherRuntimeClass = declaringInterface.runtimeClass;
                            if (!runtimeClass || !otherRuntimeClass) return;
                            runtimeClass.prototype[functionIdentifier] = otherRuntimeClass.prototype[functionIdentifier];
                        }

                        // Code of default method has already been generated (e.g. if this class is the class of a lambda
                        // function or an anonymous inner class which is built during code generation)?
                        let defaultMethodCodeExists = declaringInterface.runtimeClass?.prototype?.[functionIdentifier] != null;

                        if (this.isLibraryType || defaultMethodCodeExists) {
                            f();
                        }

                        // code of default methods of library interfaces is never regenerated
                        if (!this.isLibraryType && !javaInterface.isLibraryType) {
                            // the code generator calls the callbacks of the original method, not of copies made for generic variants
                            (method.isCopyOf ?? method).callbackAfterCodeGeneration.push(f);
                        }

                    } else if (this._isAbstract) {
                        // As in Java, an abstract class doesn't have to implement the methods of its interfaces: it
                        // inherits them as abstract methods. The copy makes them callable on the abstract class
                        // (e.g. from its own methods), and checkIfAbstractParentsAreImplemented reports them
                        // in concrete subclasses that don't implement them.
                        // It keeps classEnumInterface == javaInterface, so calls are generated like interface calls.
                        let copy = method.getCopy();
                        copy.isAbstract = true;
                        copy.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                        copy.implementedMethod = method;
                        this.methods.push(copy);
                    } else {
                        notImplementedMethods.push(method);
                    }
                } else {
                    classesMethod.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                    classesMethod.implementedMethod = method;
                }

            }

            if (notImplementedMethods.length > 0) {
                let jc = JCM.interfaceMethodsNotImplemented(this.identifier, javaInterface.identifier, notImplementedMethods.map(m => m.getSignature()).join(", "));
                let error: Error = {
                    message: jc.message,
                    id: jc.id,
                    level: "error",
                    range: this.identifierRange
                };

                this.module.errors.push(error);

                if (this.module instanceof JavaCompiledModule) {
                    this.module.quickfixes.push(new ImplementInterfaceOrAbstractClassQuickfix(this, notImplementedMethods, javaInterface, error))
                }
            }
        }
    }

    isGenericVariant(): boolean {
        return false;
    }

    isGenericTypeParameter(): boolean {
        return false;
    }

    setExtends(ext: IJavaClass) {
        this.extends = ext;
    }

    addImplements(impl: IJavaInterface | IJavaInterface[]) {
        if (!Array.isArray(impl)) impl = [impl];
        this.implements = this.implements.concat(impl);
    }

    getCopyWithConcreteType(typeMap: Map<GenericTypeParameter, NonPrimitiveType>): IJavaClass {
        if (this.genericTypeParameters.length == 0) return this;
        return new GenericVariantOfJavaClass(this, typeMap);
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

    canImplicitlyCastTo(bType: JavaType): boolean {

        if (bType == this || bType.identifier == this.identifier) return true;                   // A can cast to A.

        if (bType instanceof GenericTypeParameter) {

            if (bType.isWildcard) {
                for (let ext of bType.upperBounds) {
                    if (!this.canImplicitlyCastTo(ext)) return false;
                }

                if (bType.lowerBound) {
                    return this.canImplicitlyCastTo(bType.lowerBound);
                }
                return true;
            }


            if (bType.catches) {
                bType.catches.push(this);
                return true;
            }

            return false;
        }

        if (bType instanceof IJavaInterface) {               // can class A cast to interface BI?
            for (let x of this.implements) {                 // A implements X
                if (x.canImplicitlyCastTo(bType)) return true;  // if x can cast to BI, then A can cast, too
            }

            if (this.extends) return this.extends.canImplicitlyCastTo(bType);

            return false;
        }

        if (bType instanceof JavaClass) {                   // can class A cast to class B?
            if (bType == this) return true;
            if (!this.extends) return false;               // A should at least extend Object, so this must not happen...
            return this.extends.canImplicitlyCastTo(bType); // A extends C; if C can cast to B, then also A can
        }

        if (bType instanceof GenericVariantOfJavaClass) {
            // TODO: Group<T extends Shape> can't cast to Group<Rectangle>...

            return this.canImplicitlyCastTo(bType.isGenericVariantOf);
        }

        if (bType instanceof GenericTypeParameter) {
            for (let ext of bType.upperBounds) {
                if (!this.canImplicitlyCastTo(ext)) return false;
            }

            if (bType.lowerBound && !bType.lowerBound.canImplicitlyCastTo(this)) return false;

            return true;
        }

        return false;

    }

    canExplicitlyCastTo(bType: JavaType): boolean {
        if (bType.isPrimitive) return false;

        if (bType == this) return true;                   // A can cast to A.

        if (this.canImplicitlyCastTo(bType)) return true;

        if (bType instanceof NonPrimitiveType) {
            return bType.canImplicitlyCastTo(this);
        }

        return false;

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

    getMinimumConcreteGenericType(libraryTypeStore: JavaTypeStore) {
        let typeMap: Map<GenericTypeParameter, NonPrimitiveType> = new Map();
        if (!(this.genericTypeParameters?.length > 0)) return this;
        for (let gp of this.genericTypeParameters) {
            if (gp.upperBounds.length > 0) {
                typeMap.set(gp, gp.upperBounds[0]);
            } else {
                typeMap.set(gp, <NonPrimitiveType>libraryTypeStore.getType("Object"))
            }
        }

        return new GenericVariantOfJavaClass(this, typeMap);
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

export class GenericVariantOfJavaClass extends IJavaClass {

    private cachedFields?: JavaField[];
    private cachedMethods?: JavaMethod[];

    private cachedExtends?: IJavaClass;

    private cachedImplements?: IJavaInterface[];

    constructor(public isGenericVariantOf: JavaClass, public typeMap: Map<GenericTypeParameter, NonPrimitiveType>) {
        super(isGenericVariantOf.identifier, isGenericVariantOf.identifierRange, isGenericVariantOf.pathAndIdentifierAsDotSeparatedString, isGenericVariantOf.module);
        this.isFinal = this.isGenericVariantOf.isFinal;
        this.documentation = this.isGenericVariantOf.documentation;
    }

    get runtimeClass(): Klass | undefined {
        return this.isGenericVariantOf?.runtimeClass;
    }

    getClassObject(): ClassClass {
        return this.isGenericVariantOf.getClassObject();
    }


    toString(): string {
        let s: string = this.identifier;

        let genericInformation = this.isGenericVariantOf.genericTypeParameters;

        if (genericInformation && genericInformation.length > 0) {
            s += "<" + genericInformation.map(gi => {
                let type = this.typeMap.get(gi);
                return type?.toString();
            }).join(", ") + ">";
        }
        return s;
    }

    getAbsoluteName(): string {
        let s: string = this.pathAndIdentifierAsDotSeparatedString;

        let genericInformation = this.isGenericVariantOf.genericTypeParameters;

        if (genericInformation && genericInformation.length > 0) {
            s += "<" + genericInformation.map(gi => {
                let type = this.typeMap.get(gi);
                return type?.getAbsoluteName();
            }).join(", ") + ">";
        }
        return s;
    }

    getDeclaration(): string {
        let decl: string = TokenTypeReadable[this.visibility] + " ";
        if (this.isStatic) decl += "static ";
        if (this.isAbstract()) decl += "abstract ";
        decl += "class " + this.identifier;

        let genericInformation = this.isGenericVariantOf.genericTypeParameters;
        if (genericInformation && genericInformation.length > 0) {
            decl += "<" + genericInformation.map(gi => {
                let type = this.typeMap.get(gi);
                return type?.toString();
            }).join(", ") + ">";
        }
        if (this.getExtends()) decl += " extends " + this.getExtends()!.toString();
        if (this.getImplements().length > 0) {
            decl += " implements " + this.getImplements().map(impl => impl.toString()).join(", ");
        }

        return decl;
    }

    public registerExtendsImplementsOnAncestors(type?: NonPrimitiveType) {
        this.isGenericVariantOf.registerExtendsImplementsOnAncestors(type);
    }

    getFirstTypeParametersType(): JavaType | undefined {
        let genericInformation = this.isGenericVariantOf.genericTypeParameters;
        if (genericInformation && genericInformation.length > 0) {
            return this.typeMap.get(genericInformation[0]);
        }
        return undefined;
    }

    isAbstract(): boolean {
        return this.isGenericVariantOf.isAbstract();
    }

    isGenericVariant(): boolean {
        return true;
    }

    isGenericTypeParameter(): boolean {
        return false;
    }

    getCopyWithConcreteType(otherTypeMap: Map<GenericTypeParameter, NonPrimitiveType>): IJavaClass {
        let newTypeMap: Map<GenericTypeParameter, NonPrimitiveType> = new Map();
        let copyNeeded = false;
        this.typeMap.forEach((jt, gt) => {
            let jtCopy = <NonPrimitiveType>jt.getCopyWithConcreteType(otherTypeMap);
            if (jt != jtCopy) copyNeeded = true;
            newTypeMap.set(gt, jtCopy);
        })

        if (!copyNeeded) return this;

        return new GenericVariantOfJavaClass(this.isGenericVariantOf, newTypeMap);
    }

    public getFields(): JavaField[] {
        if (!this.cachedFields) {
            this.cachedFields = [];

            for (let field of this.isGenericVariantOf.getFields()) {
                this.cachedFields.push(field.getCopyWithConcreteType(this.typeMap));
            }
        }
        return this.cachedFields;
    }

    public getOwnMethods(): JavaMethod[] {
        if (!this.cachedMethods) {
            this.cachedMethods = [];

            for (let method of this.isGenericVariantOf.getOwnMethods()) {
                this.cachedMethods.push(method.getCopyWithConcreteType(this.typeMap, this));
            }
        }
        return this.cachedMethods;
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
        let originalExtends = this.isGenericVariantOf.getExtends();
        if (!this.cachedExtends && originalExtends) {
            this.cachedExtends = <IJavaClass>originalExtends.getCopyWithConcreteType(this.typeMap);
        }
        return this.cachedExtends;
    }

    getImplements(): IJavaInterface[] {
        if (!this.cachedImplements) {
            this.cachedImplements = this.isGenericVariantOf.getImplements().map(impl => <IJavaInterface>impl.getCopyWithConcreteType(this.typeMap));
        }

        return this.cachedImplements;
    }

    cachedAllImplementedInterfaces?: IJavaInterface[];
    getAllImplementedInterfaces(): IJavaInterface[] {
        if (!this.cachedAllImplementedInterfaces) {
            this.cachedAllImplementedInterfaces = this.isGenericVariantOf.getAllImplementedInterfaces().map(impl => <IJavaInterface>impl.getCopyWithConcreteType(this.typeMap));
        }
        return this.cachedAllImplementedInterfaces!;
    }

    canImplicitlyCastTo(otherType: JavaType): boolean {

        if (otherType instanceof GenericTypeParameter) {
            for (let ext of otherType.upperBounds) {
                if (!this.canImplicitlyCastTo(ext)) return false;
            }

            if (otherType.catches) otherType.catches.push(this);

            return true;
        }


        if (!(otherType instanceof NonPrimitiveType)) return false;          // we can't cast a class type to a primitive type. Auto-Unboxing is done in BinOpCastCodeGenerator.ts

        // ArrayList<Integer> can cast to List or to raw type ArrayList or to raw type List
        if (otherType instanceof JavaInterface || otherType instanceof JavaClass) {
            if (otherType.toString() == "Object") return true;
            if (this.isGenericVariantOf.canExplicitlyCastTo(otherType)) return true;
            return false;
        }

        if (otherType instanceof GenericVariantOfJavaInterface) {

            // Now otherType instanceof GenericVariantOfJavaInterface
            // ArrayList<Integer> can cast to Collection<Integer> or Collection<? extends Number>
            let ot1 = <GenericVariantOfJavaInterface>otherType;

            if (!this.isGenericVariantOf.canImplicitlyCastTo(ot1.isGenericVariantOf)) return false;

            // Find concrete parameterized implemented interface of this.isGenericVariantOf which is generic variant of otherType
            // ... Find concrete parameterized supertype of ArrayList<Integer> which is generic variant of List (so: find List<Integer>)

            // interfaceImplementedByMeWhichIsGenericVariantOfOtherType ==> iibm
            // scenario class ArrayList<X> should get cast to List<String>
            // strategy: construct Type List<X> from ArrayList<X> and then compare X to String
            let iibm = this.findInterfaceImplementedByMeWhichIsGenericVariantOf(ot1);

            if (iibm == null) return false;

            for (let genericParameter of iibm.isGenericVariantOf.genericTypeParameters!) {
                let myType = iibm.typeMap.get(genericParameter);
                let othersType = ot1.typeMap.get(genericParameter);

                if (myType?.toString() == othersType?.toString()) continue;

                if (othersType instanceof GenericTypeParameter) {
                    if (othersType.isWildcard) {
                        for (let ext of othersType.upperBounds) {
                            if (myType?.canImplicitlyCastTo(ext)) return true;
                        }
                    } else if (othersType.catches) {
                        othersType.catches.push(myType);
                    }
                }

            }

            return true;
        }

        if (otherType instanceof GenericVariantOfJavaClass) {
            // Now otherType instanceof GenericVariantOfJavaClass
            // MyArrayList<Integer> can cast to ArrayList<Integer> or ArrayList<? extends Number>
            let ot1 = <GenericVariantOfJavaClass>otherType;

            if (!this.isGenericVariantOf.canImplicitlyCastTo(ot1.isGenericVariantOf)) return false;

            // Find concrete parameterized supertype of this.isGenericVariantFrom which is generic variant from otherType
            // ... Find concrete parameterized supertype of MyArrayList<Integer> which is generic variant from ArrayList (so: find ArrayList<Integer>)

            // superTypeOfMeWhichIsGenericVariantOfOtherType ==> smgvo
            let smgvo = this.findSuperTypeOfMeWhichIsGenericVariantOf(ot1);

            if (smgvo == null) return false;

            for (let genericParameter of smgvo.isGenericVariantOf.genericTypeParameters!) {
                let myType = smgvo.typeMap.get(genericParameter);
                let othersType = ot1.typeMap.get(genericParameter);

                if (myType?.toString() == othersType?.toString()) continue;

                if (othersType instanceof GenericTypeParameter && othersType.isWildcard) {
                    for (let ext of othersType.upperBounds) {
                        if (myType?.canImplicitlyCastTo(ext)) return true;
                    }
                }

                if (othersType instanceof GenericTypeParameter && othersType.catches) {
                    othersType.catches.push(myType);
                }
            }

            return true;

        }

        return false;
    }

    canExplicitlyCastTo(otherType: JavaType): boolean {
        if (this.canImplicitlyCastTo(otherType)) return true;

        if (otherType instanceof NonPrimitiveType) {
            return otherType.canImplicitlyCastTo(this);
        }

        return false;

    }

    findInterfaceImplementedByMeWhichIsGenericVariantOf(otherType: GenericVariantOfJavaInterface): GenericVariantOfJavaInterface | null {

        for (let st of this.getAllImplementedInterfaces()) {
            if (st instanceof GenericVariantOfJavaInterface) {
                let found = st.findSuperTypeOfMeWhichIsGenericVariantOf(otherType);
                if (found != null) return found;
            }
        }

        return null;
    }

    findSuperTypeOfMeWhichIsGenericVariantOf(otherType: GenericVariantOfJavaClass): GenericVariantOfJavaClass | null {
        let otherTypeIsGenericVariantOf = otherType.isGenericVariantOf;
        if (otherTypeIsGenericVariantOf == this.isGenericVariantOf) return this;

        let ext = this.getExtends();

        if (!ext) return null;

        if (ext instanceof GenericVariantOfJavaClass) {
            return ext.findSuperTypeOfMeWhichIsGenericVariantOf(otherType);
        }

        return null;
    }


} 