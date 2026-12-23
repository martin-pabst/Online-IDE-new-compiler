import { Error } from "../../common/Error.ts";
import { TokenType } from "../TokenType";
import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule.ts";
import { ImplementInterfaceOrAbstractClassQuickfix } from "../monacoproviders/quickfix/ImplementInterfaceOrAbstractClassQuickfix.ts";
import { ParameterizedClassType, IJavaClass, JavaClass } from "../types/JavaClass";
import { ParameterizedInterfaceType, IJavaInterface } from "../types/JavaInterface";
import { JavaEnum } from "../types/JavaEnum";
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
    run(classes: JavaClass[], enums: JavaEnum[], overriddenOrImplementedMethodPaths: Record<string, boolean>) {
        // Enums before classes: the classes of the bodies of enum constants extend them.
        for (let javaEnum of enums) {
            this.checkEnum(javaEnum);
        }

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
            if (baseClass instanceof ParameterizedClassType) baseClass = baseClass.genericDeclaration;
            if (baseClass instanceof JavaClass && classSet.has(baseClass)) visit(baseClass);
            sorted.push(klass);
        }

        classes.forEach(visit);
        return sorted;
    }

    /**
     * Like an abstract class, an enum doesn't have to implement the methods of its interfaces itself: the bodies of
     * its constants may implement them as well as its own abstract methods (JLS §8.9). Then each constant needs a
     * body which implements them (checked for the classes of the bodies by checkIfAbstractParentsAreImplemented).
     */
    private checkEnum(javaEnum: JavaEnum) {
        this.checkIfInterfacesAreImplementedAndSupplementDefaultMethods(javaEnum);

        let abstractMethods = javaEnum.methods.filter(m => m.isAbstract);
        if (abstractMethods.length == 0) return;
        let signatures = abstractMethods.map(m => m.getSignature()).join(", ");

        for (let constant of javaEnum.constantsWithoutBody) {
            let jc = JCM.enumConstantMustImplementAbstractMethods(constant.identifier, signatures);
            javaEnum.module.errors.push({ message: jc.message, id: jc.id, level: "error", range: constant.identifierRange });
        }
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
            let signatures = abstractMethodsNotYetImplemented.map(m => m.getSignature()).join(", ");
            let jc = klass.enumConstantIdentifier ? JCM.enumConstantMustImplementAbstractMethods(klass.enumConstantIdentifier, signatures)
                : JCM.abstractMethodsNotImplemented(klass.identifier, signatures);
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
                if (isOwnInstanceMethod) {
                    // name of an interface method which m implements, see checkIfInterfacesAreImplementedAndSupplementDefaultMethods
                    let nameOfImplementedInterfaceMethod = m.getRuntimeName("java");
                    m.setRuntimeNameFrom(baseMethod);
                    // Like the bridge methods of javac: m has to be callable by the runtime names of all methods
                    // it overrides or implements.
                    if (nameOfImplementedInterfaceMethod != internalName) m.addBridgeInternalJavaName(nameOfImplementedInterfaceMethod);
                    for (let m1 of baseMethods) {
                        m.addBridgeInternalJavaName(m1.getRuntimeName("java"));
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
                // explicitly declared accessor of a record component (JLS §9.6.4.4)
                let klass = m.classEnumInterface;
                let isRecordAccessor = klass instanceof JavaClass && klass.isRecord() && m.parameters.length == 0
                    && klass.getRecordComponents().some(f => f.identifier == m.identifier);
                if (baseMethods.length == 0 && !baseMethodWithIncompatibleReturnType && !implementsInterfaceMethod && !isRecordAccessor) {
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
    private getInterfacesToCheck(klass: JavaClass | JavaEnum, withSuperInterfacesOfLibraryClasses: boolean = false): IJavaInterface[] {
        let directlyImplemented = klass.getImplements();
        if (klass.isLibraryType && !withSuperInterfacesOfLibraryClasses) return directlyImplemented;

        let visited = new Set<IJavaInterface>();
        let postOrder: IJavaInterface[] = [];

        let visit = (intf: IJavaInterface) => {
            let key = intf instanceof ParameterizedInterfaceType ? intf.genericDeclaration : intf;
            if (visited.has(key)) return;
            visited.add(key);
            for (let superInterface of intf.getExtends()) visit(superInterface);
            postOrder.push(intf);
        }

        // reverse post-order: each interface before its super-interfaces, directly implemented ones in declaration order
        [...directlyImplemented].reverse().forEach(visit);
        return postOrder.reverse();
    }

    checkIfInterfacesAreImplementedAndSupplementDefaultMethods(klass: JavaClass | JavaEnum) {
        // enums: see checkEnum
        let inheritsMethodsAsAbstract = klass instanceof JavaEnum || klass._isAbstract;

        let interfacesToCheck = this.getInterfacesToCheck(klass);
        // library classes get the default methods of the super-interfaces of their interfaces, too (e.g.
        // Queue.element() for LinkedList, which implements Deque), but nothing else is checked for them
        let onlyDefaultMethodsOf = klass.isLibraryType ? this.getInterfacesToCheck(klass, true).filter(i => !interfacesToCheck.includes(i)) : [];

        for (let javaInterface of [...interfacesToCheck, ...onlyDefaultMethodsOf]) {
            let notImplementedMethods: JavaMethod[] = [];
            let onlyDefaultMethods = onlyDefaultMethodsOf.includes(javaInterface);
            for (let method of javaInterface.getOwnMethods()) {
                if (method.isStatic) continue;      // static interface methods are neither inherited nor implemented
                let classesMethod = klass.findMethodWithSignature(method);
                if (onlyDefaultMethods && (classesMethod || !method.isDefault)) continue;

                if (!classesMethod) {
                    if (method.isDefault) {
                        // e.g. default T first() of Container<String>: the copy has the runtime name of the declaration
                        // (_mj$first$T$), the code of the default method is stored under it.
                        let copy = method.getCopy();
                        klass.methods.push(copy);

                        let functionIdentifier = copy.getRuntimeName("java");

                        // the code of the default method is stored in the runtime class of the declaring interface
                        let declaringInterface: IJavaInterface = javaInterface instanceof ParameterizedInterfaceType ? javaInterface.genericDeclaration : javaInterface;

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
                            // the code generator calls the callbacks of the declaration, not of copies made for generic variants
                            method.declaration.callbackAfterCodeGeneration.push(f);
                        }

                    } else if (inheritsMethodsAsAbstract) {
                        // As in Java, an abstract class doesn't have to implement the methods of its interfaces: it
                        // inherits them as abstract methods. The copy makes them callable on the abstract class
                        // (e.g. from its own methods), and checkIfAbstractParentsAreImplemented reports them
                        // in concrete subclasses that don't implement them.
                        // It keeps classEnumInterface == javaInterface, so calls are generated like interface calls.
                        let copy = method.getCopy();
                        copy.isAbstract = true;
                        copy.implementedMethod = method;
                        klass.methods.push(copy);
                    } else {
                        notImplementedMethods.push(method);
                    }
                } else {
                    // Calls via the interface use the interface method's runtime name. Library classes implement both
                    // names, but user classes mustn't rename methods of library classes they inherit.
                    if (klass.isLibraryType || !classesMethod.declaration.classEnumInterface.isLibraryType) {
                        classesMethod.setRuntimeNameFrom(method);
                    }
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
                    klass.module.quickfixes.push(new ImplementInterfaceOrAbstractClassQuickfix(<JavaClass>klass, notImplementedMethods, javaInterface, error))
                }
            }
        }
    }

}
