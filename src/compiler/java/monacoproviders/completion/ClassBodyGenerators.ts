import * as monaco from 'monaco-editor';
import { Token } from "../../lexer/Token";
import { TokenType, TokenTypeReadable } from "../../TokenType";
import { JavaArrayType } from "../../types/JavaArrayType";
import { IJavaClass, JavaClass } from "../../types/JavaClass";
import { JavaEnum } from "../../types/JavaEnum";
import { JavaField } from "../../types/JavaField";
import { IJavaInterface } from "../../types/JavaInterface";
import { JavaMethod } from "../../types/JavaMethod";
import { JavaParameter } from "../../types/JavaParameter";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { MonacoProviderLanguage as MPL } from "../MonacoProviderLanguage";
import { CompletionRequest, ContextOfKind } from "./CompletionRequest";
import { createItem, methodLabel } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";
import { VisibleVariables } from "./VisibleVariables";

/**
 * How much of a declaration the user has already typed on the current line:
 *  - full: nothing (insert modifiers, type and identifier)
 *  - withoutModifiers: modifiers (insert type and identifier)
 *  - identifierOnly: modifiers and type (insert identifier)
 */
export type DeclarationStart = "full" | "withoutModifiers" | "identifierOnly";

const modifierTokens: Set<TokenType> = new Set([TokenType.keywordPublic, TokenType.keywordProtected, TokenType.keywordPrivate,
TokenType.keywordStatic, TokenType.keywordFinal, TokenType.keywordAbstract, TokenType.keywordSynchronized]);

function declarationStart(tokensBeforePrefix: Token[]): DeclarationStart {
    let last = tokensBeforePrefix[tokensBeforePrefix.length - 1];
    if (!last) return "full";
    return modifierTokens.has(last.tt) ? "withoutModifiers" : "identifierOnly";
}

function declarationHead(start: DeclarationStart, modifiers: string, type: string, identifierAndParameters: string): string {
    switch (start) {
        case "full": return modifiers + type + " " + identifierAndParameters;
        case "withoutModifiers": return type + " " + identifierAndParameters;
        case "identifierOnly": return identifierAndParameters;
    }
}

function escapeSnippetText(text: string): string {
    return text.replace(/[\\$}]/g, "\\$&");
}

function parameterDeclaration(p: JavaParameter): string {
    if (p.isEllipsis) return (<JavaArrayType>p.type).getElementType().toString() + "... " + p.identifier;
    return p.type.toString() + " " + p.identifier;
}

/**
 * Code of getters and setters. Used by code completion and by GenerateGetterAndSetterQuickfix.
 * The code has no indentation of the class body and uses "\t" as indentation unit (see indent).
 */
export class AccessorGenerator {

    static accessorName(prefix: string, field: JavaField): string {
        return prefix + field.identifier.charAt(0).toLocaleUpperCase() + field.identifier.substring(1);
    }

    static hasMethod(klass: NonPrimitiveType, identifier: string): boolean {
        return klass.getOwnMethods().some(m => m.identifier == identifier);
    }

    static canHaveGetter(field: JavaField): boolean {
        return field.identifier != "class" && field.type != null;
    }

    static canHaveSetter(field: JavaField): boolean {
        return AccessorGenerator.canHaveGetter(field) && !field.isFinal();
    }

    private static modifiers(field: JavaField): string {
        return "public " + (field.isStatic() ? "static " : "");
    }

    static getter(field: JavaField, prefix: string = "get", start: DeclarationStart = "full"): string {
        let head = declarationHead(start, AccessorGenerator.modifiers(field), field.type.toString(),
            AccessorGenerator.accessorName(prefix, field) + "()");
        return `${head} {\n\treturn ${field.identifier};\n}`;
    }

    static setter(field: JavaField, prefix: string = "set", start: DeclarationStart = "full"): string {
        let target = field.isStatic() ? field.classEnum.identifier : "this";
        let head = declarationHead(start, AccessorGenerator.modifiers(field), "void",
            AccessorGenerator.accessorName(prefix, field) + `(${field.type.toString()} ${field.identifier})`);
        return `${head} {\n\t${target}.${field.identifier} = ${field.identifier};\n}`;
    }

    /**
     * For plain text edits (monaco indents snippets of completion items itself): replaces the leading tabs of
     * each line by unit and prepends baseIndentation.
     */
    static indent(code: string, baseIndentation: string, unit: string): string {
        return code.split("\n").map(line => {
            let tabs = line.match(/^\t*/)![0].length;
            return baseIndentation + unit.repeat(tabs) + line.substring(tabs);
        }).join("\n");
    }
}

type OverrideCandidate = { method: JavaMethod, isAbstract: boolean };

/**
 * Items which generate code in a class body: constructor, getters, setters, overriding and implementing methods.
 * Their snippets have no indentation of their own, monaco indents them like the current line.
 */
export class ClassBodyGenerators {

    static items(context: ContextOfKind<"identifier">, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let klass = context.classContext;
        if (!klass || (klass.kind != "class" && klass.kind != "enum") || klass.isMainClass) return [];
        let start = declarationStart(context.declarationTokensBeforePrefix);
        let generators = new ClassBodyGenerators(<JavaClass | JavaEnum>klass, context, start);

        let items: monaco.languages.CompletionItem[] = [];
        if (request.settings.constructorSnippet && klass.kind == "class" && start != "identifierOnly") {
            let item = generators.constructorItem(<JavaClass>klass);
            if (item) items.push(item);
        }
        items.push(...generators.accessorItems(), ...generators.overrideItems());
        return items;
    }

    private constructor(private klass: JavaClass | JavaEnum, private context: ContextOfKind<"identifier">,
        private start: DeclarationStart) { }

    private accessorItems(): monaco.languages.CompletionItem[] {
        let items: monaco.languages.CompletionItem[] = [];
        let range = this.context.replaceRange;
        for (let field of this.klass.getFields().filter(f => AccessorGenerator.canHaveGetter(f))) {
            for (let prefix of ["get", "gib"]) {
                let identifier = AccessorGenerator.accessorName(prefix, field);
                if (AccessorGenerator.hasMethod(this.klass, identifier)) continue;
                items.push(createItem({
                    label: `${field.type.toString()} ${identifier}()`, filterText: identifier,
                    insertText: AccessorGenerator.getter(field, prefix, this.start),
                    kind: monaco.languages.CompletionItemKind.Method, detail: MPL.addGetter(),
                    documentation: () => ClassBodyGenerators.codePreview(AccessorGenerator.getter(field, prefix)),
                    range, category: CompletionCategory.ClassBodyGenerator
                }));
            }
            if (!AccessorGenerator.canHaveSetter(field)) continue;
            for (let prefix of ["set", "setze"]) {
                let identifier = AccessorGenerator.accessorName(prefix, field);
                if (AccessorGenerator.hasMethod(this.klass, identifier)) continue;
                items.push(createItem({
                    label: `void ${identifier}(${field.type.toString()} ${field.identifier})`, filterText: identifier,
                    insertText: AccessorGenerator.setter(field, prefix, this.start),
                    kind: monaco.languages.CompletionItemKind.Method, detail: MPL.addSetter(),
                    documentation: () => ClassBodyGenerators.codePreview(AccessorGenerator.setter(field, prefix)),
                    range, category: CompletionCategory.ClassBodyGenerator
                }));
            }
        }
        return items;
    }

    private static codePreview(code: string): string {
        return "```java\n" + code.replace(/\t/g, "   ") + "\n```";
    }

    /**
     * Constructor with a parameter for each field without initializer. If the base class has no parameterless
     * constructor, the constructor gets the parameters of a base class constructor and calls it.
     */
    private constructorItem(klass: JavaClass): monaco.languages.CompletionItem | undefined {
        // constructors which the compiler copies from the base class aren't their own declaration
        if (klass.getOwnMethods().some(m => m.isConstructor && m.declaration === m)) return undefined;

        let fields = klass.getFields().filter(f => !f.isStatic() && f.identifier != "class" && f.type && !f.initializedBeforeConstructor);
        let fieldNames = new Set(fields.map(f => f.identifier));
        let superConstructor = ClassBodyGenerators.baseConstructorWithArguments(klass);
        let superParameters = (superConstructor?.parameters ?? []).map(p => ({
            type: p.isEllipsis ? (<JavaArrayType>p.type).getElementType().toString() + "..." : p.type.toString(),
            identifier: VisibleVariables.unusedName(p.identifier, fieldNames)
        }));

        // each field parameter is a placeholder (including the following comma), so the user may delete it with one keystroke
        let placeholderIndex = 1;
        let parameterList = superParameters.map(p => escapeSnippetText(p.type + " " + p.identifier)).join(", ");
        if (superParameters.length > 0 && fields.length > 0) parameterList += ", ";
        parameterList += fields.map((f, i) => "${" + placeholderIndex++ + ":" + escapeSnippetText(f.type.toString() + " " + f.identifier) +
            (i < fields.length - 1 ? ", " : "") + "}").join("");

        let body: string[] = [];
        if (superConstructor) body.push("\tsuper(" + superParameters.map(p => escapeSnippetText(p.identifier)).join(", ") + ");");
        for (let f of fields) {
            body.push("\t${" + placeholderIndex++ + ":" + escapeSnippetText(`this.${f.identifier} = ${f.identifier};`) + "}");
        }
        body.push("\t$0");

        let head = (this.start == "full" ? "public " : "") + escapeSnippetText(klass.identifier);
        return createItem({
            label: klass.identifier + "(){...}", filterText: klass.identifier,
            insertText: `${head}(${parameterList}) {\n${body.join("\n")}\n}`,
            isSnippet: true, kind: monaco.languages.CompletionItemKind.Snippet, detail: MPL.addConstructor(),
            range: this.context.replaceRange, category: CompletionCategory.ClassBodyGenerator
        });
    }

    private static baseConstructorWithArguments(klass: JavaClass): JavaMethod | undefined {
        let constructors = klass.getExtends()?.getOwnMethods().filter(m => m.isConstructor && m.visibility != TokenType.keywordPrivate) ?? [];
        if (constructors.length == 0 || constructors.some(c => c.parameters.length == 0)) return undefined;
        return constructors[0];
    }

    private overrideItems(): monaco.languages.CompletionItem[] {
        let klass = this.klass;
        let ownSignatures = new Set(klass.getOwnMethods().filter(m => !m.isConstructor && m.declaration === m)
            .map(m => m.getSignatureWithoutReturnParameter()));

        let candidates: OverrideCandidate[] = [];
        let implementedInBaseClasses: Set<string> = new Set();
        let interfaces: IJavaInterface[] = [...klass.getImplements()];

        for (let c: IJavaClass | undefined = klass.getExtends(); c; c = c.getExtends()) {
            for (let m of c.getOwnMethods()) {
                if (m.isConstructor || m.isStatic || m.visibility == TokenType.keywordPrivate) continue;
                if (!m.isAbstract) implementedInBaseClasses.add(m.getSignatureWithoutReturnParameter());
                if (m.isFinal || ClassBodyGenerators.isGenerated(m)) continue;
                candidates.push({ method: m, isAbstract: m.isAbstract });
            }
            interfaces.push(...c.getImplements());
        }

        for (let intf of interfaces) {
            for (let m of intf.getAllMethods()) {
                if (m.isStatic) continue;
                let signature = m.getSignatureWithoutReturnParameter();
                candidates.push({ method: m, isAbstract: !m.isDefault && !implementedInBaseClasses.has(signature) });
            }
        }

        let items: monaco.languages.CompletionItem[] = [];
        let seen: Set<string> = new Set();
        for (let { method, isAbstract } of candidates) {
            let signature = method.getSignatureWithoutReturnParameter();
            if (seen.has(signature) || ownSignatures.has(signature)) continue;
            seen.add(signature);
            items.push(this.overrideItem(method, isAbstract));
        }
        return items;
    }

    /**
     * Methods the compiler generates (e.g. toJson) can't be overridden
     */
    private static isGenerated(m: JavaMethod): boolean {
        return m.identifier.startsWith("$") || (m.identifierRange.startLineNumber < 1 && !m.classEnumInterface?.isLibraryType);
    }

    private overrideItem(m: JavaMethod, isAbstract: boolean): monaco.languages.CompletionItem {
        let typeParameters = m.genericTypeParameters.length > 0 ? "<" + m.genericTypeParameters.map(tp => tp.getDeclaration()).join(", ") + "> " : "";
        let returnType = m.returnParameterType == null ? "void" :
            m.returnParameterType.kind == "this" ? this.klass.identifier : m.returnParameterType.toString();
        let head = declarationHead(this.start, TokenTypeReadable[m.visibility] + " ", typeParameters + returnType,
            m.identifier + "(" + m.parameters.map(parameterDeclaration).join(", ") + ")");
        let label = (isAbstract ? "implement " : "override ") + methodLabel(m, false);

        return createItem({
            label, filterText: m.identifier,
            insertText: escapeSnippetText(head) + " {\n\t$0\n}",
            isSnippet: true, kind: monaco.languages.CompletionItemKind.Snippet,
            detail: MPL.implementOverrideMethod(isAbstract),
            range: this.context.replaceRange, category: CompletionCategory.ClassBodyGenerator
        });
    }
}
