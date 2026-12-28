import { JavaModuleManager } from "../module/JavaModuleManager";
import { JavaLibraryModuleManager } from "../module/libraries/JavaLibraryModuleManager";
import { JavaReplCompiledModule } from "../parser/repl/JavaReplCompiledModule.ts";
import { JavaClass } from "../types/JavaClass";
import { JavaEnum } from "../types/JavaEnum";
import { CycleFinder } from "./CycleFinder";
import { DeclarationCollector } from "./DeclarationCollector.ts";
import { DIValidator as DependencyInjectionValidator } from "./DIValidator.ts";
import { HeaderResolver } from "./HeaderResolver.ts";
import { ImportResolver } from "./ImportResolver.ts";
import { InheritanceChecker } from "./InheritanceChecker.ts";
import { MemberBuilder } from "./MemberBuilder.ts";
import { ResolverContext } from "./ResolverContext.ts";
import { TestAnnotationValidator } from "./TestAnnotationValidator.ts";
import { TypeNodeResolver } from "./TypeNodeResolver.ts";
import { WellFormednessChecker } from "./WellFormednessChecker.ts";

/**
 * Step between parser and code generator: builds the types declared in the new or changed modules and resolves all
 * type nodes of their ASTs. Each phase is a class of its own; after phase n everything listed for phase n is known.
 *
 *   1  DeclarationCollector   every class/interface/enum exists (empty) with its type parameters (also those of methods);
 *                             then the TypeNameResolver of the module manager rebuilds its indices
 *      ImportResolver         every module knows its imported types
 *   2  HeaderResolver         every type parameter has its bounds, every class/interface its supertypes
 *      CycleFinder            cyclic inheritance aborts the compilation
 *   3  TypeNodeResolver       every remaining type node (fields, signatures, method bodies) is resolved
 *   4  MemberBuilder          methods, fields and runtime classes exist
 *   5  InheritanceChecker     default methods are added, abstract/interface methods checked, overrides linked
 *   6  WellFormednessChecker  type arguments are checked against the bounds of their type parameters
 *   7  DIValidator            dependency injection annotations are checked
 *      TestAnnotationValidator  methods annotated with @Test, @BeforeEach, ... are checked
 *
 * The phases change the AST only by storing results in it (resolvedType, method, resolvedField).
 */
export class TypeResolver {

    constructor(private moduleManager: JavaModuleManager, private libraryModuleManager: JavaLibraryModuleManager) {
    }

    /**
     * @returns false if there is a cycle in the inheritance hierarchy. Then the compilation stops.
     */
    resolve(): boolean {
        let ctx = new ResolverContext(this.moduleManager, this.libraryModuleManager, this.moduleManager.getNewOrDirtyModules());
        let types = new TypeNodeResolver(ctx);

        let declarations = new DeclarationCollector(ctx).run();
        this.moduleManager.typeNameResolver.rebuild(this.libraryModuleManager);
        new ImportResolver(ctx).run();
        new HeaderResolver(ctx, types).run(declarations);

        if (CycleFinder.findCycle(this.moduleManager)) return false;
        this.moduleManager.typestore.initFastExtendsImplementsLookup();

        types.resolveAll(ctx.modules);
        new MemberBuilder(ctx).run(declarations);

        let classes: JavaClass[] = declarations.classes.filter(cn => cn.resolvedType).map(cn => cn.resolvedType!);
        this.moduleManager.overriddenOrImplementedMethodPaths = {};
        let enums: JavaEnum[] = declarations.enums.filter(en => en.resolvedType).map(en => en.resolvedType!);
        new InheritanceChecker().run(classes, enums, this.moduleManager.overriddenOrImplementedMethodPaths);

        new WellFormednessChecker(ctx).run();

        DependencyInjectionValidator.validate(declarations.classes, declarations.interfaces, declarations.enums, ctx.pushError);
        TestAnnotationValidator.validate(declarations.classes, ctx.pushError);

        return true;
    }

    /**
     * REPL statements don't declare types, so only their type nodes need to be resolved and checked.
     */
    static resolveReplModule(replModule: JavaReplCompiledModule, moduleManager: JavaModuleManager,
        libraryModuleManager: JavaLibraryModuleManager) {
        let ctx = new ResolverContext(moduleManager, libraryModuleManager, [replModule]);
        moduleManager.typeNameResolver.setLibraryModuleManager(libraryModuleManager);
        new ImportResolver(ctx).run();
        new TypeNodeResolver(ctx).resolveAll(ctx.modules);
        new WellFormednessChecker(ctx).run();
    }

}
