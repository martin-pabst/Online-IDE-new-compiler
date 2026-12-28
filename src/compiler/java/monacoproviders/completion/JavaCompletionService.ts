import * as monaco from 'monaco-editor';
import { lifecycleAnnotations } from "../../testrunner/JUnitTestClass";
import { TokenType } from "../../TokenType";
import { IJavaClass } from "../../types/JavaClass";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { StaticNonPrimitiveType } from "../../types/StaticNonPrimitiveType";
import { TypeVariable } from "../../types/TypeVariable";
import { getVisibilityUpTo } from "../../types/VisibilityTools";
import { AnnotationCompletions } from "./AnnotationCompletions";
import { ClassBodyGenerators } from "./ClassBodyGenerators";
import { CompletionRequest, ContextOfKind } from "./CompletionRequest";
import { createItem, superConstructorItem, variableItems } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";
import { CursorContextAnalyzer } from "./CursorContextAnalyzer";
import { MemberCompletions } from "./MemberCompletions";
import { StatementSnippets } from "./StatementSnippets";
import { TypeCompletions } from "./TypeCompletions";
import { VisibleVariables } from "./VisibleVariables";

/**
 * Code completion for Java. Independent of IMain and the monaco editor (see JavaCompletionItemProvider, which
 * builds the CompletionRequest), so it is tested directly (src/test/JavaCompletionItemProvider.test.ts).
 */
export class JavaCompletionService {

    /**
     * @returns undefined if there's nothing to complete at the cursor position (e.g. inside a comment)
     */
    static complete(request: CompletionRequest): monaco.languages.CompletionItem[] | undefined {
        let context = CursorContextAnalyzer.analyze(request);
        switch (context.kind) {
            case "none": return undefined;
            case "member": return JavaCompletionService.memberItems(context, request);
            case "afterNew": return TypeCompletions.items(request.compiler, request.module, {
                range: context.replaceRange, classContext: context.classContext,
                afterNew: {
                    expectedType: context.expectedType, leftBracketAlreadyThere: context.leftBracketAlreadyThere,
                    objectType: <IJavaClass>JavaCompletionService.objectType(request)
                }
            });
            case "classHeader": return JavaCompletionService.classHeaderItems(context, request);
            case "annotation": return AnnotationCompletions.items(context);
            case "identifier": return JavaCompletionService.identifierItems(context, request);
        }
    }

    private static objectType(request: CompletionRequest): NonPrimitiveType {
        return <NonPrimitiveType>request.compiler.libraryModuleManager.typestore.getType("Object");
    }

    private static memberItems(context: ContextOfKind<"member">, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let type = context.receiverType;
        let visibilityUpTo = ["class", "parameterizedClass", "enum", "static"].includes(type.kind) ?
            getVisibilityUpTo(<NonPrimitiveType | StaticNonPrimitiveType>type, context.classContext) : TokenType.keywordPublic;
        return MemberCompletions.ofType(type, {
            range: context.replaceRange, leftBracketAlreadyThere: context.leftBracketAlreadyThere,
            visibilityUpTo, onlyStatic: false, classLiteral: true, objectType: JavaCompletionService.objectType(request)
        });
    }

    private static classHeaderItems(context: ContextOfKind<"classHeader">, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let range = context.replaceRange;
        switch (context.expect) {
            case "keywords": {
                let startsWithCurlyBrace = context.restOfLine.trimStart().startsWith("{");
                let keyword = (keyword: string) => createItem({
                    label: keyword, insertText: keyword + " $1" + (startsWithCurlyBrace ? "" : " {\n\t$0\n}"),
                    isSnippet: true, kind: monaco.languages.CompletionItemKind.Keyword, retrigger: "suggest",
                    range, category: CompletionCategory.Keyword
                });
                let items: monaco.languages.CompletionItem[] = [];
                if (!context.hasExtends && context.typeKind != "enum" && context.typeKind != "record" && !context.hasImplements) items.push(keyword("extends"));
                if (!context.hasImplements && context.typeKind != "interface") items.push(keyword("implements"));
                if (!startsWithCurlyBrace) {
                    items.push(createItem({
                        label: "{}", insertText: "{\n\t$0\n}", isSnippet: true, detail: "empty block",
                        range, category: CompletionCategory.Keyword
                    }));
                }
                return items;
            }
            case "bound":
                return [createItem({
                    label: "extends", insertText: "extends ", kind: monaco.languages.CompletionItemKind.Keyword,
                    retrigger: "suggest", range, category: CompletionCategory.Keyword
                })];
            case "componentType":
                return TypeCompletions.items(request.compiler, request.module, {
                    range, classContext: context.classContext, withPrimitiveTypes: true
                });
            case "superclass":
            case "interfaces":
            case "boundType": {
                let expect = context.expect;
                return TypeCompletions.items(request.compiler, request.module, {
                    range, classContext: context.classContext,
                    filter: type => expect == "boundType" ? type.kind != "enum" :
                        expect == "superclass" ? type.kind == "class" && !type.isFinal : type.kind == "interface"
                });
            }
        }
    }

    private static identifierItems(context: ContextOfKind<"identifier">, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let range = context.replaceRange;
        let items: monaco.languages.CompletionItem[] = [];

        if (context.place != "classBody") {
            for (let variable of VisibleVariables.localVariables(context.symbolTable, request.position)) {
                items.push(...variableItems(variable, range, CompletionCategory.LocalVariable));
            }

            if (context.classContext) {
                items.push(...MemberCompletions.ofType(context.classContext, {
                    range, leftBracketAlreadyThere: context.leftBracketAlreadyThere,
                    visibilityUpTo: TokenType.keywordPrivate, onlyStatic: context.isStatic,
                    objectType: JavaCompletionService.objectType(request)
                }));
            }

            items.push(...JavaCompletionService.assertionItems(context, request));

            // super(...) in constructors
            let methodContext = context.methodContext;
            if (methodContext?.isConstructor && context.place == "statement" && context.classContext?.kind == "class") {
                let baseClass = (<IJavaClass>context.classContext).getExtends();
                for (let constructor of baseClass?.getOwnMethods().filter(m => m.isConstructor && m.visibility != TokenType.keywordPrivate) ?? []) {
                    items.push(superConstructorItem(constructor, range, context.leftBracketAlreadyThere));
                }
            }
        }

        items.push(...TypeCompletions.items(request.compiler, request.module, {
            range, classContext: context.classContext,
            withPrimitiveTypes: true, withPackages: true,
            // void is the return type of method declarations: in class bodies and in the main program
            withVoid: context.place == "classBody" || context.place == "statement" && context.inMainProgram
        }));

        items.push(...JavaCompletionService.typeParameterItems(context));
        items.push(...StatementSnippets.items(context, request));

        if (context.place == "classBody" && !request.isConsole) {
            items.push(...ClassBodyGenerators.items(context, request));
        }

        return JavaCompletionService.withoutDuplicates(items);
    }

    /**
     * The static methods of class Assertions (assertEquals, assertTrue, fail, ...) can be called without
     * "Assertions." (see TermCodeGenerator.searchMethodOutsideReceiver). They are offered in test methods
     * (annotated with @Test) and in the methods which run before and after them (@BeforeEach, ...), after the members of the current class, which hide them.
     */
    private static assertionItems(context: ContextOfKind<"identifier">, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let method = context.methodContext;
        if (!method || !["Test", ...lifecycleAnnotations].some(annotation => method.hasAnnotation(annotation))) return [];
        let assertionsType = request.compiler.libraryModuleManager.typestore.getType("Assertions");
        if (!assertionsType || assertionsType.kind != "class") return [];
        return MemberCompletions.ofType(assertionsType, {
            range: context.replaceRange, leftBracketAlreadyThere: context.leftBracketAlreadyThere,
            visibilityUpTo: TokenType.keywordPublic, onlyStatic: true, depth: 99
        }).filter(item => item.kind == monaco.languages.CompletionItemKind.Method);
    }

    /**
     * T in class Box<T> or in <T> void f()
     */
    private static typeParameterItems(context: ContextOfKind<"identifier">): monaco.languages.CompletionItem[] {
        let klass = context.classContext?.kind == "static" ? undefined : context.classContext;
        let typeParameters: TypeVariable[] = [...(klass?.genericTypeParameters ?? []), ...(context.methodContext?.genericTypeParameters ?? [])];
        return typeParameters.map(tp => createItem({
            label: tp.identifier, insertText: tp.identifier, kind: monaco.languages.CompletionItemKind.TypeParameter,
            detail: tp.getDeclaration(), range: context.replaceRange, category: CompletionCategory.Type
        }));
    }

    /**
     * A local variable hides a field with the same identifier: keep the first item with a given text. Overloaded
     * methods have the same text, but different labels.
     */
    private static withoutDuplicates(items: monaco.languages.CompletionItem[]): monaco.languages.CompletionItem[] {
        let seen: Set<string> = new Set();
        return items.filter(item => {
            let key = item.kind == monaco.languages.CompletionItemKind.Method ? "method " + item.label : "text " + item.insertText;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

}
