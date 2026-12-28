import { JCM } from "../language/JavaCompilerMessages.ts";
import { JavaAnnotationsArray } from "../types/JavaAnnotations";
import { NonPrimitiveType } from "../types/NonPrimitiveType";
import { ResolverContext } from "./ResolverContext";

/**
 * Runs after the DeclarationCollector (imports may refer to types of the workspace and of user libraries):
 * afterwards every module knows the types it imports. Types of packages which are imported by default are in the
 * global namespace (JavaLibraryModuleManager.globalTypes), see TypeNameResolver.
 */
export class ImportResolver {

    constructor(private ctx: ResolverContext) { }

    run() {
        let resolver = this.ctx.moduleManager.typeNameResolver;

        for (let module of this.ctx.modules) {
            if (!module.ast) continue;
            for (let importStatement of module.ast.importStatements) {
                module.imports.push(importStatement.importedPath);
                let types = resolver.findTypesMatchingImportPath(importStatement.importedPath, module, importStatement.pathRanges);
                if (types.length == 0) {
                    if (ImportResolver.isAnnotation(importStatement.importedPath)) continue;
                    this.ctx.pushError(JCM.importedTypesNotFound(importStatement.importedPath.join(".")), importStatement.range, module, "error");
                } else {
                    let onDemand = importStatement.importedPath[importStatement.importedPath.length - 1] == "*";
                    let map = onDemand ? module.importedTypesOnDemand : module.importedTypes;
                    for (let type of types) {
                        map.set(type.identifier, type as NonPrimitiveType);
                    }
                }
            }
        }
    }

    /**
     * e.g. import org.junit.jupiter.api.Test; Annotations aren't types in the IDE, they are known everywhere.
     */
    private static isAnnotation(importedPath: string[]): boolean {
        let path = importedPath.join(".");
        return JavaAnnotationsArray.some(annotation => annotation.package && annotation.package + "." + annotation.identifier == path);
    }

}
