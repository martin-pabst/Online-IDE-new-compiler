import type { JavaModuleManager } from "../../compiler/java/module/JavaModuleManager";
import { TokenType } from "../../compiler/java/TokenType";
import { JavaEnum } from "../../compiler/java/types/JavaEnum";
import { JavaInterface } from "../../compiler/java/types/JavaInterface";
import type { JavaMethod } from "../../compiler/java/types/JavaMethod";
import type { JavaField } from "../../compiler/java/types/JavaField";
import { NonPrimitiveType } from "../../compiler/java/types/NonPrimitiveType";
import type { CompilerFile } from "../../compiler/common/module/CompilerFile";
import type { LibraryApiClass, LibraryApiSummary } from "./UserLibraryData";

/**
 * API summary of a Java library: the classes it exports (public top level types) with their public and protected
 * members and their documentation, as other workspaces see them (see TypeNameResolver and the rule for members
 * without visibility modifier). Generated from the compiled types when a workspace is published.
 */
export class JavaApiSummary {

    static generate(moduleManager: JavaModuleManager, files: CompilerFile[]): LibraryApiSummary {
        let classes: LibraryApiClass[] = [];
        for (let module of moduleManager.getWorkspaceModules()) {
            if (files.indexOf(module.file) < 0) continue;
            for (let type of module.types) {
                if (!(type instanceof NonPrimitiveType) || type.outerType || type.isMainClass || !type.hasPublicModifier) continue;
                classes.push(JavaApiSummary.#classOf(type));
            }
        }
        classes.sort((a, b) => a.name.localeCompare(b.name));
        return { language: "Java", classes };
    }

    static #doc(symbol: { documentation?: string | (() => string) }): string | undefined {
        let doc = symbol.documentation;
        if (typeof doc == "function") doc = doc();
        return doc ? JavaApiSummary.#stripComment(doc) : undefined;
    }

    /** javadoc without the comment's stars */
    static #stripComment(doc: string): string {
        return doc.replace(/^\s*\/\*\*?/, "").replace(/\*\/\s*$/, "")
            .split("\n").map(l => l.replace(/^\s*\* ?/, "")).join("\n").trim();
    }

    static #isExportedMember(member: JavaMethod | JavaField, type: NonPrimitiveType): boolean {
        if (type instanceof JavaInterface) return true;
        if (!member.hasVisibilityModifier) return false;
        return member.visibility == TokenType.keywordPublic || member.visibility == TokenType.keywordProtected;
    }

    static #classOf(type: NonPrimitiveType): LibraryApiClass {
        let members: { declaration: string, documentation?: string }[] = [];
        let enumValues: string[] | undefined;

        if (type instanceof JavaEnum) {
            // enum constants are static fields of the enum's type without visibility modifier in the source code
            enumValues = type.getFields().filter(f => f.type === type && f._isStatic && f.hasVisibilityModifier === undefined).map(f => f.identifier);
        }

        for (let field of type.getFields()) {
            if (!JavaApiSummary.#isExportedMember(field, type)) continue;
            if (type instanceof JavaEnum && field.type === type && field._isStatic) continue;   // enum constants
            members.push({ declaration: field.getDeclaration(), documentation: JavaApiSummary.#doc(field) });
        }

        for (let method of type.getOwnMethods()) {
            if (!JavaApiSummary.#isExportedMember(method, type)) continue;
            members.push({ declaration: method.getDeclaration(), documentation: JavaApiSummary.#doc(method) });
        }

        let classes: LibraryApiClass[] = [];
        for (let inner of type.innerTypes) {
            if (inner instanceof NonPrimitiveType && inner.hasPublicModifier) classes.push(JavaApiSummary.#classOf(inner));
        }

        let result: LibraryApiClass = {
            name: type.javaName,
            declaration: type.getDeclaration(),
            documentation: JavaApiSummary.#doc(type),
            members
        };
        if (enumValues && enumValues.length > 0) result.enumValues = enumValues;
        if (classes.length > 0) result.classes = classes;
        return result;
    }
}
