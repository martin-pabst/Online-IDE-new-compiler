import { JCM } from "../language/JavaCompilerMessages.ts";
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
            for (let importStatement of module.ast.importStatements) {
                module.imports.push(importStatement.importedPath);
                let types = libraryModuleManager.typestore.getTypesMatchingImportPath(importStatement.importedPath, module, importStatement.pathRanges);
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

}
