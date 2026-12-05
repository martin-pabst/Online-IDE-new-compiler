import * as monaco from 'monaco-editor';
import { IRange } from "../../../common/range/Range";
import { JavaCompiler } from "../../JavaCompiler";
import { JCM } from "../../language/JavaCompilerMessages";
import { JavaCompiledModule } from "../../module/JavaCompiledModule";
import { TokenType } from "../../TokenType";
import { IJavaClass, JavaClass } from "../../types/JavaClass";
import { JavaType } from "../../types/JavaType";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { StaticNonPrimitiveType } from "../../types/StaticNonPrimitiveType";
import { MonacoProviderLanguage } from "../MonacoProviderLanguage";
import { createItem } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";

export type TypeItemOptions = {
    range: IRange,
    classContext?: NonPrimitiveType | StaticNonPrimitiveType,
    withPrimitiveTypes?: boolean,
    withVoid?: boolean,
    withPackages?: boolean,
    /**
     * only types for which filter returns true (e.g. only interfaces after implements)
     */
    filter?: (type: NonPrimitiveType) => boolean,
    /**
     * after new: only instantiable classes, insert "ArrayList<>($0)"
     */
    afterNew?: { expectedType?: JavaType, leftBracketAlreadyThere: boolean }
}

/**
 * Items for classes, interfaces, enums, packages and primitive types
 */
export class TypeCompletions {

    static items(compiler: JavaCompiler, module: JavaCompiledModule, options: TypeItemOptions): monaco.languages.CompletionItem[] {
        let imports = compiler.libraryModuleManager.getImports(module);
        let items: monaco.languages.CompletionItem[] = [];
        let expectedDeclaration = TypeCompletions.declarationOf(options.afterNew?.expectedType);

        for (let typestore of [compiler.libraryModuleManager.typestore, compiler.moduleManager.typestore]) {
            for (let type of typestore.getAllTypes()) {
                if (!TypeCompletions.isImported(type, imports)) continue;
                let item = TypeCompletions.itemFor(type, options, expectedDeclaration);
                if (item) items.push(item);
            }
        }

        if (expectedDeclaration && TypeCompletions.isAbstract(expectedDeclaration)) {
            items.push(TypeCompletions.anonymousClassItem(options.afterNew!.expectedType!, options.range));
        }

        return items;
    }

    /**
     * Is type visible without qualification, i.e. is it imported (or in default package)?
     */
    private static isImported(type: JavaType, imports: string[][]): boolean {
        let path = type.getPath();
        if (path.length == 1) return true;
        return imports.some(importPath => {
            if (importPath.length != path.length) return false;
            for (let i = 0; i < path.length; i++) {
                if (importPath[i] == '*') return true;
                if (importPath[i] != path[i]) return false;
            }
            return true;
        });
    }

    private static itemFor(type: JavaType, options: TypeItemOptions, expectedDeclaration: NonPrimitiveType | undefined): monaco.languages.CompletionItem | undefined {
        let range = options.range;
        switch (type.kind) {
            case "package":
                if (!options.withPackages) return undefined;
                return createItem({
                    label: type.identifier, insertText: type.identifier + ".",
                    kind: monaco.languages.CompletionItemKind.Module,
                    detail: type.getCompletionItemDetail(),
                    documentation: () => type.getDocumentation(),
                    retrigger: "suggest",
                    range, category: CompletionCategory.Type
                });
            case "primitive":
                // the primitive type string is the internal type of string constants
                if (!options.withPrimitiveTypes || type.identifier == "string") return undefined;
                if (type.identifier == "void" && !options.withVoid) return undefined;
                return createItem({
                    label: type.identifier, insertText: type.identifier,
                    kind: monaco.languages.CompletionItemKind.Struct,
                    detail: type.getCompletionItemDetail(),
                    range, category: CompletionCategory.Type
                });
            case "class":
            case "interface":
            case "enum":
                return TypeCompletions.nonPrimitiveTypeItem(<NonPrimitiveType>type, options, expectedDeclaration);
        }
        return undefined;
    }

    private static nonPrimitiveTypeItem(type: NonPrimitiveType, options: TypeItemOptions, expectedDeclaration: NonPrimitiveType | undefined) {
        if (type.isMainClass) return undefined;
        if (options.classContext instanceof NonPrimitiveType && !type.isVisibleFrom(options.classContext)) return undefined;
        if (options.filter && !options.filter(type)) return undefined;

        let isGeneric = (type.genericTypeParameters?.length ?? 0) > 0;
        let detail = type.getCompletionItemDetail() + (isGeneric ? " (" + JCM.genericType() + ")" : "");
        let kind = type.kind == "interface" ? monaco.languages.CompletionItemKind.Interface :
            type.kind == "enum" ? monaco.languages.CompletionItemKind.Enum : monaco.languages.CompletionItemKind.Class;

        let afterNew = options.afterNew;
        if (!afterNew) {
            return createItem({
                label: type.identifier, insertText: type.identifier, kind, detail,
                documentation: () => type.getDocumentation(),
                range: options.range, category: CompletionCategory.Type
            });
        }

        if (!TypeCompletions.isInstantiable(type)) return undefined;
        let typeArguments = isGeneric ? "<>" : "";
        let isExpected = expectedDeclaration != null &&
            type.fastExtendsImplements(expectedDeclaration.pathAndIdentifierAsDotSeparatedString);

        return createItem({
            label: type.identifier, kind, detail,
            insertText: type.identifier + typeArguments + (afterNew.leftBracketAlreadyThere ? "($0" : "($0)"),
            isSnippet: true,
            retrigger: "parameterHints",
            documentation: () => type.getDocumentation(),
            range: options.range,
            category: isExpected ? CompletionCategory.ExpectedType : CompletionCategory.Type
        });
    }

    private static isInstantiable(type: NonPrimitiveType): boolean {
        if (type.kind != "class" || (<JavaClass>type).isAbstract()) return false;
        if (!type.isLibraryType) return true;
        // library classes without public constructor (e.g. Math) can't be instantiated
        return type.getOwnMethods().some(m => m.isConstructor && m.visibility == TokenType.keywordPublic);
    }

    private static declarationOf(type: JavaType | undefined): NonPrimitiveType | undefined {
        if (!type) return undefined;
        switch (type.kind) {
            case "parameterizedClass":
            case "parameterizedInterface":
                return (<any>type).genericDeclaration;
            case "class":
            case "interface":
            case "enum":
                return <NonPrimitiveType>type;
        }
        return undefined;
    }

    private static isAbstract(type: NonPrimitiveType): boolean {
        return type.kind == "interface" || (type.kind == "class" && (<IJavaClass>type).isAbstract());
    }

    /**
     * Comparator<String> c = new Comparator<String>() { ... };
     */
    private static anonymousClassItem(expectedType: JavaType, range: IRange): monaco.languages.CompletionItem {
        let typeIdentifier = expectedType.toString();
        return createItem({
            label: typeIdentifier + "() {...}",
            filterText: expectedType.identifier,
            insertText: typeIdentifier + "() {\n\t$0\n}",
            isSnippet: true,
            kind: monaco.languages.CompletionItemKind.Snippet,
            detail: MonacoProviderLanguage.anonymousClass(),
            retrigger: "suggest",
            range, category: CompletionCategory.ExpectedType
        });
    }

}

