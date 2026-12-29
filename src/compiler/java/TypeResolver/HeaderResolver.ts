import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode, ASTMethodDeclarationNode, ASTTypeDefinitionWithGenerics } from "../parser/AST";
import { JavaEnum } from "../types/JavaEnum";
import { TypeVariable } from "../types/TypeVariable";
import { IJavaClass, JavaClass } from "../types/JavaClass";
import { IJavaInterface, JavaInterface } from "../types/JavaInterface";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { SystemClassKeys } from "../types/RuntimeNames";
import { Declarations, ResolverContext } from "./ResolverContext";
import { TypeNodeResolver } from "./TypeNodeResolver";

/**
 * Phase 2 of the TypeResolver: afterwards every type parameter (of classes, interfaces and methods) has its bounds
 * and every class and interface its supertypes. This happens before all other type nodes get resolved, so raw types
 * (e.g. Group for class Group<T extends Shape>) get their final type arguments right away.
 */
export class HeaderResolver {

    /**
     * Declarations of this compilation whose type parameter bounds aren't resolved yet. Raw types inside bounds and
     * supertypes need the bounds of other declarations, so these are resolved on demand.
     */
    private pendingBounds: Map<JavaClass | JavaInterface, ASTClassDefinitionNode | ASTInterfaceDefinitionNode> = new Map();

    constructor(private ctx: ResolverContext, private types: TypeNodeResolver) { }

    run(declarations: Declarations) {
        for (let node of [...declarations.classes, ...declarations.interfaces]) {
            if (node.resolvedType) this.pendingBounds.set(node.resolvedType, node);
        }

        this.types.beforeErasureIsNeeded = (decl) => this.resolveTypeParameterBoundsOf(decl);

        for (let klassNode of declarations.classes) {
            let klass = klassNode.resolvedType;
            if (!klass) continue;
            this.resolveTypeParameterBoundsOf(klass);
            this.resolveClassExtendsImplements(klassNode, klass, klassNode.module);
            this.resolveMethodTypeParameters(klassNode.methods, klassNode.module);
        }

        for (let interfaceNode of declarations.interfaces) {
            let javaInterface = interfaceNode.resolvedType;
            if (!javaInterface) continue;
            this.resolveTypeParameterBoundsOf(javaInterface);
            this.resolveInterfaceExtends(interfaceNode, javaInterface, interfaceNode.module);
            this.resolveMethodTypeParameters(interfaceNode.methods, interfaceNode.module);
        }

        for (let enumNode of declarations.enums) {
            let javaEnum = enumNode.resolvedType;
            if (!javaEnum) continue;
            this.resolveEnumImplements(enumNode, javaEnum, enumNode.module);
            this.resolveMethodTypeParameters(enumNode.methods, enumNode.module);
        }

        // from now on all bounds are known
        this.types.beforeErasureIsNeeded = undefined;
    }

    /**
     * If decl is declared in this compilation and its bounds aren't resolved yet: resolve them. Declarations whose
     * bounds are being resolved right now (cyclic bounds, e.g. class Node<T extends Node>) are skipped: inside their
     * own bounds their raw type gets Object as type arguments.
     */
    private resolveTypeParameterBoundsOf(decl: JavaClass | JavaInterface) {
        let node = this.pendingBounds.get(decl);
        if (!node) return;      // library type, type of an unchanged module, or done/in progress
        this.pendingBounds.delete(decl);
        this.resolveTypeParameters(node, node.module);
    }

    private resolveMethodTypeParameters(methods: ASTMethodDeclarationNode[], module: JavaBaseModule) {
        for (let method of methods) {
            this.resolveTypeParameters(method, module);
        }
    }

    private resolveTypeParameters(node: ASTTypeDefinitionWithGenerics, module: JavaBaseModule) {
        for (let gpNode of node.genericParameterDeclarations) {
            let gpType = gpNode.resolvedType;
            if (!gpType) continue;

            // type parameters without a bound of class type (or of type variable type, <U extends T>) get Object as bound
            let objectBoundNeeded: boolean = true;

            if (gpNode.extends) {
                for (let extNode of gpNode.extends) {
                    let extType = this.types.resolve(extNode, module);
                    if (extType) {
                        if (extType instanceof IJavaClass || extType instanceof IJavaInterface || extType instanceof TypeVariable) {
                            gpType.bounds.push(extType);
                            if (!(extType instanceof IJavaInterface)) {
                                objectBoundNeeded = false;
                            }
                        } else {
                            this.ctx.pushError(JCM.onlyClassesOrInterfacesAsUpperBounds(), extNode.range, module);
                        }
                    }
                }
            }

            if (objectBoundNeeded) {
                gpType.bounds.push(this.ctx.objectType);
            }

            if (gpNode.super) {
                // <T super X> isn't Java (only wildcards may have lower bounds)
                this.types.resolve(gpNode.super, module);
                this.ctx.pushError(JCM.typeParameterWithSuperBound(), gpNode.super.range, module);
            }
        }

        // <T extends U, U extends T>: algorithms which follow the bounds would never come to an end
        for (let gpNode of node.genericParameterDeclarations) {
            let gpType = gpNode.resolvedType;
            if (!gpType || !this.isBoundedByItself(gpType)) continue;
            gpType.bounds = [this.ctx.objectType];
            this.ctx.pushError(JCM.cyclicTypeParameterBounds(gpType.identifier), gpNode.range, module);
        }
    }

    private isBoundedByItself(typeVariable: TypeVariable): boolean {
        let visited: Set<TypeVariable> = new Set([typeVariable]);
        for (let tv of visited) {       // also visits the elements added meanwhile
            for (let bound of tv.bounds) {
                if (bound === typeVariable) return true;
                if (bound instanceof TypeVariable) visited.add(bound);
            }
        }
        return false;
    }

    private resolveClassExtendsImplements(declNode: ASTClassDefinitionNode, klass: JavaClass, module: JavaBaseModule) {
        // body of an enum constant: its base type is the enum (see JavaClass.enumConstantIdentifier)
        let enumOfConstant = declNode.enumConstantIdentifier ? (<ASTEnumDefinitionNode>declNode.parent).resolvedType : undefined;
        if (enumOfConstant) klass.setExtends(<IJavaClass><unknown>enumOfConstant);

        // the base class of records is java.lang.Record (by its runtime key, so that a class Record of the workspace
        // doesn't interfere; the parser has dropped an extends clause)
        if (declNode.isRecord) {
            let recordType = this.ctx.libraryModuleManager.typestore.getType(SystemClassKeys.Record);
            if (recordType instanceof IJavaClass) klass.setExtends(recordType);
        }

        if (declNode.extends) {
            let extType = this.types.resolve(declNode.extends, module);

            if (extType instanceof NonPrimitiveType && extType.isFinal) {
                this.ctx.pushError(JCM.cantExtendFinalClass(), declNode.extends.range, module, "error");
            }

            if (extType instanceof IJavaClass) {
                klass.setExtends(extType);
            } else if (declNode.isAnonymousInnerType && extType instanceof IJavaInterface) {
                // new I() {...} with interface I: the parser stores I after extends
                klass.addImplements(extType);
            } else {
                this.ctx.pushError(JCM.afterExtendsClassNeeded(), declNode.extends.range, module);
            }
        }

        if (!klass.getExtends()) {
            klass.setExtends(this.ctx.objectType);
        }

        for (let implNode of declNode.implements) {
            let implType = this.types.resolve(implNode, module);
            if (implType instanceof IJavaInterface) {
                klass.addImplements(implType);
            } else {
                this.ctx.pushError(JCM.onlyInterfacesAfterImplements(), implNode.range, module);
            }
        }
    }

    private resolveEnumImplements(declNode: ASTEnumDefinitionNode, javaEnum: JavaEnum, module: JavaBaseModule) {
        for (let implNode of declNode.implements) {
            let implType = this.types.resolve(implNode, module);
            if (implType instanceof IJavaInterface) {
                javaEnum.addImplements(implType);
            } else {
                this.ctx.pushError(JCM.onlyInterfacesAfterImplements(), implNode.range, module);
            }
        }
    }

    private resolveInterfaceExtends(declNode: ASTInterfaceDefinitionNode, javaInterface: JavaInterface, module: JavaBaseModule) {
        for (let implNode of declNode.implements) {
            let implType = this.types.resolve(implNode, module);
            if (implType instanceof IJavaInterface) {
                javaInterface.addExtends(implType);
            } else {
                this.ctx.pushError(JCM.onlyInterfacesAfterExtends(), implNode.range, module);
            }
        }
    }

}
