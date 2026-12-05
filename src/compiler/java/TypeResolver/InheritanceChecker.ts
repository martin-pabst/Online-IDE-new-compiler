import { Error } from "../../common/Error.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { ImplementInterfaceOrAbstractClassQuickfix } from "../monacoproviders/quickfix/ImplementInterfaceOrAbstractClassQuickfix.ts";
import { GenericVariantOfJavaClass, IJavaClass, JavaClass } from "../types/JavaClass";
import { GenericVariantOfJavaInterface, IJavaInterface } from "../types/JavaInterface";
import { JavaMethod } from "../types/JavaMethod";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { MemberTypes } from "../types/generics/MemberTypes.ts";
import { TypeRelations } from "../types/generics/TypeRelations.ts";

/**
 * Phase 5 of the TypeResolver: checks methods of classes against those of their base classes and interfaces:
 * - adds default methods of implemented interfaces to classes which don't implement them,
 * - reports interface methods and abstract methods which aren't implemented,
 * - links methods to the methods they override or implement (runtime names, bridge names, @Override).
 *
 * Library classes (only the directly implemented interfaces) and classes of lambda functions use
 * checkIfInterfacesAreImplementedAndSupplementDefaultMethods, too.
 */
export class InheritanceChecker {

    /**
     * @param overriddenOrImplementedMethodPaths gets the paths of all overridden or implemented methods
     *        (see JavaModuleManager.overriddenOrImplementedMethodPaths)
     */
    run(classes: JavaClass[], overriddenOrImplementedMethodPaths: Record<string, boolean>) {
        // Base classes first: the loop below adds methods to classes (default methods of interfaces, abstract copies
        // of interface methods in abstract classes) which subclasses need to see.
        for (let javaClass of this.sortBaseClassesFirst(classes)) {
            this.checkIfInterfacesAreImplementedAndSupplementDefaultMethods(javaClass);
            this.takeSignaturesFromOverriddenMethods(javaClass, overriddenOrImplementedMethodPaths);
            this.checkIfAbstractParentsAreImplemented(javaClass);
        }
    }

    /**
     * Returns the classes in an order in which each class comes after its base class (if that is in the list, too).
     * Classes without base class in the list keep their relative order.
     */
    private sortBaseClassesFirst(classes: JavaClass[]): JavaClass[] {
        let classSet = new Set(classes);
        let visited = new Set<JavaClass>();
        let sorted: JavaClass[] = [];

        let visit = (klass: JavaClass) => {
            if (visited.has(klass)) return;
            visited.add(klass);
            let baseClass = klass.getExtends();
            if (baseClass instanceof GenericVariantOfJavaClass) baseClass = baseClass.isGenericVariantOf;
            if (baseClass instanceof JavaClass && classSet.has(baseClass)) visit(baseClass);
            sorted.push(klass);
        }

        classes.forEach(visit);
        return sorted;
    }

    getAbstractMethodsNotYetImplemented(klass: JavaClass): JavaMethod[] {

        let abstractMethods: JavaMethod[] = [];
        let concreteMethodSignatures: Map<string, JavaMethod[]> = new Map();

        let k: IJavaClass | undefined = klass;

        while (k) {
            for (let m of k.getOwnMethods()) {
                if (m.isAbstract && k != klass) {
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
            k = k.getExtends();
        }

        let abstractMethodsNotYetImplemented: JavaMethod[] = [];

        for (let abstractMethod of abstractMethods) {
            let concreteMethods = concreteMethodSignatures.get(abstractMethod.getSignatureWithoutReturnParameter());
            if (!concreteMethods) {
                abstractMethodsNotYetImplemented.push(abstractMethod);
            } else {
                let isImplemented: boolean = false;
                for (let concreteMethod of concreteMethods) {
                    let concreteReturnType = concreteMethod.returnParameterType;
                    let abstractReturnType = abstractMethod.returnParameterType;
                    if (abstractReturnType) abstractReturnType = MemberTypes.adaptTypeParameters(concreteMethod, abstractMethod).applyRead(abstractReturnType);
                    if (TypeRelations.isSameType(concreteReturnType, abstractReturnType)) {
                        isImplemented = true;
                        concreteMethod.implementedMethod = abstractMethod;
                    } else {
                        if (concreteReturnType instanceof NonPrimitiveType && abstractReturnType instanceof NonPrimitiveType) {
                            if (concreteReturnType.canImplicitlyCastTo(abstractReturnType)) {
                                isImplemented = true;
                                concreteMethod.implementedMethod = abstractMethod;
                            }
                        }
                    }
                }
                if (!isImplemented) {
                    abstractMethodsNotYetImplemented.push(abstractMethod);
                }
            }
        }

        return abstractMethodsNotYetImplemented;

    }

    checkIfAbstractParentsAreImplemented(klass: JavaClass) {
        if (klass._isAbstract) return;

        let abstractMethodsNotYetImplemented: JavaMethod[] = this.getAbstractMethodsNotYetImplemented(klass);
        if (abstractMethodsNotYetImplemented.length > 0) {
            let jc = JCM.abstractMethodsNotImplemented(klass.identifier, abstractMethodsNotYetImplemented.map(m => m.getSignature()).join(", "));
            let error: Error = {
                message: jc.message,
                id: jc.id,
                level: "error",
                range: klass.identifierRange,
            }

            klass.module.errors.push(error);

            if (klass.module instanceof JavaCompiledModule) {
                klass.module.quickfixes.push(new ImplementInterfaceOrAbstractClassQuickfix(klass, abstractMethodsNotYetImplemented, klass.getExtends(), error))
            }
        }
    }

    takeSignaturesFromOverriddenMethods(klass: JavaClass, overriddenOrImplementedMethodPaths: Record<string, boolean>) {

        let baseClass = klass.getExtends();
        let allBaseClassMethods = baseClass?.getAllMethods();
        if (!allBaseClassMethods) return;

        for (let m of klass.methods) {
            let internalName = m.getInternalName("java");

            // JLS §8.4.8.1: m overrides the methods of its base classes with the same signature, i.e. the same identifier
            // and parameter types. The return type is not part of the signature: m may return a subtype of the overridden
            // method's return type (covariant return type, JLS §8.4.8.3), e.g. B method() in class B overrides
            // A method() in class A. As internal names contain the return type, they differ in this case.
            // Library methods returning primitive type string are left out: their return values have another
            // representation at runtime than those of methods returning String.
            let isOwnInstanceMethod = m.classEnumInterface == klass && !m.isConstructor && !m.isStatic;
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
                // m.implementedMethod: method of an implemented interface (or one of its super-interfaces) which m
                // implements, see checkIfInterfacesAreImplementedAndSupplementDefaultMethods
                let implementsInterfaceMethod = isOwnInstanceMethod && m.implementedMethod != null
                    && m.isReturnTypeSubstitutableFor(m.implementedMethod);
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
     * Returns the interfaces whose methods klass has to implement: the directly implemented interfaces and their
     * super-interfaces, each of them once. Every interface comes before its super-interfaces, so a method which a
     * sub-interface implements as default method is already supplemented when its super-interface is checked.
     *
     * Library classes: only the directly implemented interfaces, as before. For them this check takes over the
     * internal names of interface methods, which could rename the TypeScript methods of library classes.
     */
    private getInterfacesToCheck(klass: JavaClass): IJavaInterface[] {
        let directlyImplemented = klass.getImplements();
        if (klass.isLibraryType) return directlyImplemented;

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

    checkIfInterfacesAreImplementedAndSupplementDefaultMethods(klass: JavaClass) {
        for (let javaInterface of this.getInterfacesToCheck(klass)) {
            let notImplementedMethods: JavaMethod[] = [];
            for (let method of javaInterface.getOwnMethods()) {

                let classesMethod = klass.findMethodWithSignature(method);

                if (!classesMethod) {
                    if (method.isDefault) {
                        let copy = method.getCopy();
                        // e.g. default T first() of Container<String>: the code of the default method is stored under the
                        // name with generic parameter identifiers, and calls via the interface use this name, too.
                        if (!klass.isLibraryType) copy.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                        klass.methods.push(copy);

                        let functionIdentifier = copy.getInternalNameWithGenericParameterIdentifiers("java");

                        // the code of the default method is stored in the runtime class of the declaring interface
                        let declaringInterface: IJavaInterface = javaInterface instanceof GenericVariantOfJavaInterface ? javaInterface.isGenericVariantOf : javaInterface;

                        let f = () => {
                            let runtimeClass = klass.runtimeClass;
                            let otherRuntimeClass = declaringInterface.runtimeClass;
                            if (!runtimeClass || !otherRuntimeClass) return;
                            runtimeClass.prototype[functionIdentifier] = otherRuntimeClass.prototype[functionIdentifier];
                        }

                        // Code of default method has already been generated (e.g. if this class is the class of a lambda
                        // function or an anonymous inner class which is built during code generation)?
                        let defaultMethodCodeExists = declaringInterface.runtimeClass?.prototype?.[functionIdentifier] != null;

                        if (klass.isLibraryType || defaultMethodCodeExists) {
                            f();
                        }

                        // code of default methods of library interfaces is never regenerated
                        if (!klass.isLibraryType && !javaInterface.isLibraryType) {
                            // the code generator calls the callbacks of the original method, not of copies made for generic variants
                            (method.isCopyOf ?? method).callbackAfterCodeGeneration.push(f);
                        }

                    } else if (klass._isAbstract) {
                        // As in Java, an abstract class doesn't have to implement the methods of its interfaces: it
                        // inherits them as abstract methods. The copy makes them callable on the abstract class
                        // (e.g. from its own methods), and checkIfAbstractParentsAreImplemented reports them
                        // in concrete subclasses that don't implement them.
                        // It keeps classEnumInterface == javaInterface, so calls are generated like interface calls.
                        let copy = method.getCopy();
                        copy.isAbstract = true;
                        copy.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                        copy.implementedMethod = method;
                        klass.methods.push(copy);
                    } else {
                        notImplementedMethods.push(method);
                    }
                } else {
                    classesMethod.takeInternalJavaNameWithGenericParamterIdentifiersFrom(method);
                    classesMethod.implementedMethod = method;
                }

            }

            if (notImplementedMethods.length > 0) {
                let jc = JCM.interfaceMethodsNotImplemented(klass.identifier, javaInterface.identifier, notImplementedMethods.map(m => m.getSignature()).join(", "));
                let error: Error = {
                    message: jc.message,
                    id: jc.id,
                    level: "error",
                    range: klass.identifierRange
                };

                klass.module.errors.push(error);

                if (klass.module instanceof JavaCompiledModule) {
                    klass.module.quickfixes.push(new ImplementInterfaceOrAbstractClassQuickfix(klass, notImplementedMethods, javaInterface, error))
                }
            }
        }
    }

}
