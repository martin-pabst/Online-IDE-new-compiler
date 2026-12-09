import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { ASTImportStatementNode } from "../parser/AST";
import { JavaType } from "../types/JavaType";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { ResolverContext } from "./ResolverContext";

/**
 * Phase 0 of the TypeResolver: afterwards every module knows the types it imports, and the context knows the
 * types of library packages which are imported by default.
 */
export class ImportResolver {

    constructor(private ctx: ResolverContext) { }

    run() {
        let libraryModuleManager = this.ctx.libraryModuleManager;

        libraryModuleManager.getLibraryModulesAndSystemModule().forEach(module => {
            for (let si of module.getStandardImports()) {
                let types = libraryModuleManager.typestore.getTypesMatchingImportPath(si);
                for (let type of types) {
                    this.ctx.globallyImportedTypes.set(type.identifier, type as NonPrimitiveType);
                }
            }
        });

        for (let module of this.ctx.modules) {
            if (!module.ast) continue;
            // Seed the module with the standard imports so that later stages (code generation
            // above all) resolve a simple name to the same type this resolver picks. Explicit
            // import statements are applied afterwards and therefore win.
            this.ctx.globallyImportedTypes.forEach((type, identifier) => {
                module.importedTypes.set(identifier, type);
            });
            for (let importStatement of module.ast.importStatements) {
                if (importStatement.isStatic) {
                    this.registerStaticImport(module, importStatement);
                    continue;
                }
                module.imports.push(importStatement.importedPath);
                let types = libraryModuleManager.typestore.getTypesMatchingImportPath(importStatement.importedPath, module, importStatement.pathRanges);
                if (types.length == 0 && this.isUnpackagedJavaImport(importStatement.importedPath)) {
                    // java.util.*: the standard classes are visible anyway
                    if (importStatement.importedPath[importStatement.importedPath.length - 1] == "*") continue;
                    let type = libraryModuleManager.typestore.getType(importStatement.importedPath[importStatement.importedPath.length - 1]);
                    if (type instanceof NonPrimitiveType) types = [type];
                }
                if (types.length == 0) {
                    this.ctx.pushError(JCM.importedTypesNotFound(importStatement.importedPath.join(".")), importStatement.range, module, "error");
                } else {
                    for (let type of types) {
                        module.importedTypes.set(type.identifier, type as NonPrimitiveType);
                    }
                }
            }
        }
    }

    /**
     * The standard library of this runtime has no packages: java.util.ArrayList
     * is just ArrayList. So an import of java.lang, java.util, java.io ... that no
     * library declares in its package stands for the class of that name.
     */
    private isUnpackagedJavaImport(path: string[]): boolean {
        return path.length >= 2 && (path[0] == "java" || path[0] == "javax");
    }

    /**
     * import static a.b.C.member; and import static a.b.C.*; make the static
     * members of class C usable by their simple name. Only the class is resolved
     * here, the member is looked up where it is used.
     */
    private registerStaticImport(module: JavaCompiledModule, importStatement: ASTImportStatementNode) {
        let libraryTypestore = this.ctx.libraryModuleManager.typestore;
        let path = importStatement.importedPath;
        let type: JavaType | undefined = undefined;
        if (path.length >= 2) {
            let types = libraryTypestore.getTypesMatchingImportPath(path.slice(0, -1), module, importStatement.pathRanges.slice(0, -1));
            if (types.length == 1) type = types[0];
            if (!type) type = this.ctx.moduleManager.typestore.getType(path.slice(0, -1));
            // java.lang.Math and friends live without package in this runtime
            if (!type && this.isUnpackagedJavaImport(path.slice(0, -1))) type = libraryTypestore.getType(path[path.length - 2]);
        }
        if (!(type instanceof NonPrimitiveType)) {
            this.ctx.pushError(JCM.importedTypesNotFound(path.join(".")), importStatement.range, module, "error");
            return;
        }
        module.staticImports.push({ type: type, member: path[path.length - 1] });
    }

}
