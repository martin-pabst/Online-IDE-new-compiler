import { ErrormessageWithId } from "../../../tools/language/LanguageManager.ts";
import { ErrorLevel } from "../../common/Error";
import { IRange } from "../../common/range/Range";
import { JavaBaseModule } from "../module/JavaBaseModule";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaModuleManager } from "../module/JavaModuleManager";
import { JavaLibraryModuleManager } from "../module/libraries/JavaLibraryModuleManager";
import { ASTClassDefinitionNode, ASTEnumDefinitionNode, ASTInterfaceDefinitionNode } from "../parser/AST";
import { JavaClass } from "../types/JavaClass";
import { NonPrimitiveType } from "../types/NonPrimitiveType";

/**
 * Declaration nodes of all classes, interfaces and enums of the modules being compiled (see DeclarationCollector).
 */
export type Declarations = {
    classes: ASTClassDefinitionNode[],
    interfaces: ASTInterfaceDefinitionNode[],
    enums: ASTEnumDefinitionNode[]
}

/**
 * State shared by the phases of the TypeResolver: the type stores, the modules being compiled and the error sink.
 */
export class ResolverContext {

    /**
     * Types of library packages which are imported by default, e.g. class Robot of package robot.
     * Filled by ImportResolver.
     */
    globallyImportedTypes: Map<string, NonPrimitiveType> = new Map();

    readonly objectType: JavaClass;

    /**
     * @param modules new or changed modules (they get compiled), or the module of a REPL statement
     */
    constructor(readonly moduleManager: JavaModuleManager, readonly libraryModuleManager: JavaLibraryModuleManager,
        readonly modules: JavaCompiledModule[]) {
        this.objectType = <JavaClass>libraryModuleManager.typestore.getType("Object");
    }

    pushError = (messageWithId: ErrormessageWithId, range: IRange, module: JavaBaseModule, level: ErrorLevel = "error") => {
        module.errors.push({
            message: messageWithId.message,
            id: messageWithId.id,
            range: range,
            level: level
        })
    }

}
