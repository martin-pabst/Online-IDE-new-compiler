import * as monaco from 'monaco-editor';
import { Token } from "../../lexer/Token";
import { TokenType, TokenTypeReadable } from "../../TokenType";
import { JavaArrayType } from "../../types/JavaArrayType";
import { TypeFactory } from "../../types/generics/TypeFactory";
import { TypeRelations } from "../../types/generics/TypeRelations";
import { IJavaClass, JavaClass, ParameterizedClassType } from "../../types/JavaClass";
import { JavaEnum } from "../../types/JavaEnum";
import { JavaField } from "../../types/JavaField";
import { IJavaInterface, JavaInterface, ParameterizedInterfaceType } from "../../types/JavaInterface";
import { JavaMethod } from "../../types/JavaMethod";
import { JavaParameter } from "../../types/JavaParameter";
import { JavaType } from "../../types/JavaType";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { TypeVariable } from "../../types/TypeVariable";
import { TypeArgument, WildcardType } from "../../types/WildcardType";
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

/**
 * Converts a type (e.g. "List<T>") to snippet text
 */
type TypeText = (type: string) => string;

function parameterDeclaration(p: JavaParameter, typeText: TypeText): string {
    if (p.isEllipsis) return typeText((<JavaArrayType>p.type).getElementType().toString()) + "... " + escapeSnippetText(p.identifier);
    return typeText(p.type.toString()) + " " + escapeSnippetText(p.identifier);
}

/**
 * Head of a method declaration which overrides or implements m, as snippet text, e.g. "public int compare(String o1, String o2)"
 * @param thisTypeIdentifier return type for methods returning "this" type
 */
function overridingMethodHead(m: JavaMethod, start: DeclarationStart, thisTypeIdentifier: string,
    typeText: TypeText = escapeSnippetText): string {
    let typeParameters = m.genericTypeParameters.length > 0 ? "<" + m.genericTypeParameters.map(tp => typeText(tp.getDeclaration())).join(", ") + "> " : "";
    let returnType = m.returnParameterType == null ? "void" :
        m.returnParameterType.kind == "this" ? thisTypeIdentifier : m.returnParameterType.toString();
    return declarationHead(start, TokenTypeReadable[m.visibility] + " ", typeParameters + typeText(returnType),
        escapeSnippetText(m.identifier) + "(" + m.parameters.map(p => parameterDeclaration(p, typeText)).join(", ") + ")");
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
        if (klass.kind == "class" && (<JavaClass>klass).isRecord()) {
            // the components of records have accessors and the canonical constructor; a compact constructor is
            // the way to check them
            if (request.settings.constructorSnippet && start != "identifierOnly") {
                let item = generators.compactConstructorItem(<JavaClass>klass);
                if (item) items.push(item);
            }
            items.push(...generators.overrideItems());
            return items;
        }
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

    /**
     * Compact constructor of a record (Point { ... }), if it has neither a compact nor an explicit canonical constructor
     */
    private compactConstructorItem(record: JavaClass): monaco.languages.CompletionItem | undefined {
        if (record.getOwnMethods().some(m => m.isCanonicalConstructor && !m.isImplicit)) return undefined;
        let head = (this.start == "full" ? "public " : "") + escapeSnippetText(record.identifier);
        return createItem({
            label: record.identifier + " {...}", filterText: record.identifier,
            insertText: `${head} {\n\t$0\n}`,
            isSnippet: true, kind: monaco.languages.CompletionItemKind.Snippet, detail: MPL.compactConstructorDefinition(),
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

        return ClassBodyGenerators.overrideCandidates(klass.getExtends(), klass.getImplements())
            .filter(c => !ownSignatures.has(c.method.getSignatureWithoutReturnParameter()))
            .map(c => this.overrideItem(c.method, c.isAbstract));
    }

    /**
     * Methods which a subclass of baseClass that implements interfaces may override, each signature once (the
     * declaration nearest to the subclass). isAbstract: the subclass has to implement the method.
     */
    static overrideCandidates(baseClass: IJavaClass | undefined, interfaces: IJavaInterface[]): OverrideCandidate[] {
        let candidates: OverrideCandidate[] = [];
        // A declaration hides all declarations with the same signature farther from the subclass, also if it is final
        // (e.g. abstract method in a base class, implemented as final method in a subclass of it) and also those in
        // interfaces (e.g. equals of Comparator is implemented by Object).
        let declared: Set<string> = new Set();
        let isHidden = (m: JavaMethod) => {
            let signature = m.getSignatureWithoutReturnParameter();
            if (declared.has(signature)) return true;
            declared.add(signature);
            return false;
        }
        interfaces = [...interfaces];

        for (let c: IJavaClass | undefined = baseClass; c; c = c.getExtends()) {
            for (let m of c.getOwnMethods()) {
                // generated methods include the compiler's copies of interface methods (e.g. in abstract classes)
                if (m.isConstructor || m.isStatic || m.visibility == TokenType.keywordPrivate || ClassBodyGenerators.isGenerated(m)) continue;
                if (isHidden(m) || m.isFinal) continue;
                candidates.push({ method: m, isAbstract: m.isAbstract });
            }
            interfaces.push(...c.getImplements());
        }

        for (let intf of interfaces) {
            for (let m of intf.getAllMethods()) {
                if (m.isStatic || isHidden(m)) continue;
                candidates.push({ method: m, isAbstract: !m.isDefault });
            }
        }

        return candidates;
    }

    /**
     * Methods the compiler generates (e.g. toJson) can't be overridden
     */
    private static isGenerated(m: JavaMethod): boolean {
        return m.identifier.startsWith("$") || (m.identifierRange.startLineNumber < 1 && !m.classEnumInterface?.isLibraryType);
    }

    private overrideItem(m: JavaMethod, isAbstract: boolean): monaco.languages.CompletionItem {
        let head = overridingMethodHead(m, this.start, this.klass.identifier);
        let label = (isAbstract ? "implement " : "override ") + methodLabel(m, false);

        return createItem({
            label, filterText: m.identifier,
            insertText: head + " {\n\t$0\n}",
            isSnippet: true, kind: monaco.languages.CompletionItemKind.Snippet,
            detail: MPL.implementOverrideMethod(isAbstract),
            range: this.context.replaceRange, category: CompletionCategory.ClassBodyGenerator
        });
    }
}

export type AnonymousClassCode = {
    /** e.g. "Comparator<T>() {...}" or "Figur(int x, int y) {...}" */
    label: string,
    /** type with type arguments, e.g. "Comparator<${1:T}>" */
    typeSnippet: string,
    /** code after new: type, constructor arguments and class body */
    snippet: string,
    hasConstructorParameters: boolean,
    hasMethodStubs: boolean
}

/**
 * Code of an object of an anonymous class after new, e.g. new Comparator<String>() { ... } (implements an interface)
 * or new Figur(x, y) { ... } (extends an abstract class). The class body contains a stub for each method the class
 * has to implement. Snippet placeholders in this order: type arguments which can't be taken from the expected type
 * (all occurrences of a type variable are one placeholder, so they change together), constructor arguments, the TODO
 * comment in each method stub.
 */
export class AnonymousClassGenerator {

    private placeholderIndex = 1;

    /**
     * type variable identifier -> index of its placeholder
     */
    private typeVariablePlaceholders: Map<string, number> = new Map();

    private constructor() { }

    /**
     * @param type an interface or an abstract class (declaration, not parameterized)
     * @param expectedType type of the variable the new object gets assigned to; gives type arguments if possible
     */
    static generate(type: JavaClass | JavaInterface, expectedType: JavaType | undefined, objectType: IJavaClass): AnonymousClassCode {
        return new AnonymousClassGenerator().generate(type, expectedType, objectType);
    }

    private generate(declaration: JavaClass | JavaInterface, expectedType: JavaType | undefined, objectType: IJavaClass): AnonymousClassCode {
        let typeParameters = declaration.genericTypeParameters ?? [];
        let typeArguments = AnonymousClassGenerator.typeArgumentsFromExpectedType(declaration, expectedType);

        let argumentSnippets: string[] = [];
        let argumentLabels: string[] = [];
        typeParameters.forEach((tp, i) => {
            let argument = typeArguments[i];
            if (argument) {
                argumentSnippets.push(escapeSnippetText(argument.toString()));
                argumentLabels.push(argument.toString());
            } else {
                let index = this.placeholderIndex++;
                this.typeVariablePlaceholders.set(tp.identifier, index);
                argumentSnippets.push("${" + index + ":" + escapeSnippetText(tp.identifier) + "}");
                argumentLabels.push(tp.identifier);
            }
        });
        let withTypeArguments = (identifier: string, args: string[]) => identifier + (args.length > 0 ? "<" + args.join(", ") + ">" : "");
        let typeSnippet = withTypeArguments(escapeSnippetText(declaration.identifier), argumentSnippets);
        let typeLabel = withTypeArguments(declaration.identifier, argumentLabels);

        // type variables without type argument stay type variables
        let type: IJavaClass | IJavaInterface = typeArguments.some(a => a) ?
            TypeFactory.parameterize(declaration, typeParameters.map((tp, i) => typeArguments[i] ?? tp)) : declaration;
        let isClass = type.kind == "class" || type.kind == "parameterizedClass";

        let constructor = isClass ? AnonymousClassGenerator.superConstructor(<IJavaClass>type) : undefined;
        let parameters = constructor?.parameters ?? [];
        let constructorArguments = parameters.map(p => "${" + this.placeholderIndex++ + ":" + escapeSnippetText(p.identifier) + "}").join(", ");
        let label = (constructor ? methodLabel(constructor).replace(constructor.identifier, typeLabel) : typeLabel + "()") + " {...}";

        let methodsToImplement = ClassBodyGenerators.overrideCandidates(isClass ? <IJavaClass>type : objectType,
            isClass ? [] : [<IJavaInterface>type]).filter(c => c.isAbstract).map(c => c.method);
        let stubs = methodsToImplement.map(m => this.methodStub(m, declaration.identifier));
        let body = stubs.length > 0 ? stubs.join("\n\n") + "\n}$0" : "\t$0\n}";

        return {
            label, typeSnippet,
            snippet: typeSnippet + "(" + constructorArguments + ") {\n" + body,
            hasConstructorParameters: parameters.length > 0,
            hasMethodStubs: stubs.length > 0
        };
    }

    /**
     * Type arguments for the type parameters of declaration, so that it is a subtype of expectedType, e.g. String for
     * Comparator<T> and expected type Comparator<String>. undefined for type parameters that the expected type doesn't
     * determine.
     */
    private static typeArgumentsFromExpectedType(declaration: JavaClass | JavaInterface, expectedType: JavaType | undefined): (NonPrimitiveType | undefined)[] {
        let typeParameters: TypeVariable[] = declaration.genericTypeParameters ?? [];
        let result: (NonPrimitiveType | undefined)[] = typeParameters.map(() => undefined);
        if (typeParameters.length == 0 || !expectedType) return result;
        if (expectedType.kind != "parameterizedClass" && expectedType.kind != "parameterizedInterface") return result;
        let expected = <ParameterizedClassType | ParameterizedInterfaceType>expectedType;
        if (expected.isRaw) return result;

        // e.g. Comparable<E> for class MyList<E> implements Comparable<E> and expected type Comparable<String>
        let superType = TypeRelations.asSuper(declaration, expected.genericDeclaration);
        if (!superType) return result;
        let superTypeArguments: readonly TypeArgument[] = superType === declaration ? typeParameters :
            (<ParameterizedClassType | ParameterizedInterfaceType>superType).typeArguments ?? [];

        superTypeArguments.forEach((superTypeArgument, i) => {
            let index = typeParameters.indexOf(<TypeVariable>superTypeArgument);
            let argument = expected.typeArguments[i];
            if (index < 0 || !argument || result[index]) return;
            // Comparator<String> is a Comparator<? super String>
            result[index] = argument.kind == "wildcard" ? (<WildcardType>argument).bound : argument;
        });
        return result;
    }

    /**
     * Constructor of the abstract class which the anonymous class calls: the parameterless one if there is one
     */
    private static superConstructor(klass: IJavaClass): JavaMethod | undefined {
        let constructors = klass.getOwnMethods().filter(m => m.isConstructor && m.visibility != TokenType.keywordPrivate);
        return constructors.find(c => c.parameters.length == 0) ?? constructors[0];
    }

    private methodStub(m: JavaMethod, thisTypeIdentifier: string): string {
        // a type parameter of the method hides a type parameter of the class with the same identifier
        let ownTypeParameters = new Set(m.genericTypeParameters.map(tp => tp.identifier));
        let typeText = (type: string) => escapeSnippetText(type).replace(/[A-Za-z_]\w*/g, identifier => {
            let index = this.typeVariablePlaceholders.get(identifier);
            return index == null || ownTypeParameters.has(identifier) ? identifier : "${" + index + ":" + identifier + "}";
        });

        let lines = [overridingMethodHead(m, "full", thisTypeIdentifier, typeText) + " {",
        "\t${" + this.placeholderIndex++ + ":" + escapeSnippetText(MPL.todoImplementMethod()) + "}"];
        let returnValue = AnonymousClassGenerator.defaultValue(m.returnParameterType);
        if (returnValue) lines.push("\treturn " + returnValue + ";");
        lines.push("}");
        return lines.map(line => "\t" + line).join("\n");
    }

    /**
     * Return value of a method stub, so that it compiles. undefined for void methods.
     */
    private static defaultValue(type: JavaType | undefined): string | undefined {
        if (!type) return undefined;
        if (type.kind != "primitive") return "null";
        switch (type.identifier) {
            case "boolean": return "false";
            case "char": return "' '";
            // the compiler doesn't narrow constants in return statements
            case "byte": case "short": return "(" + type.identifier + ") 0";
            case "int": case "long": case "float": return "0";
            case "double": return "0.0";
        }
        return undefined;
    }
}
