import * as monaco from 'monaco-editor';
import { keywordList } from "../../TokenType";
import { JavaArrayType } from "../../types/JavaArrayType";
import { JavaInterface } from "../../types/JavaInterface";
import { JavaType } from "../../types/JavaType";
import { MemberTypes } from "../../types/generics/MemberTypes";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { MonacoProviderLanguage as MPL } from "../MonacoProviderLanguage";
import { CompletionRequest, ContextOfKind } from "./CompletionRequest";
import { createItem, Retrigger } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";
import { VisibleVariables } from "./VisibleVariables";

type IdentifierContext = ContextOfKind<"identifier">;

type SnippetEnvironment = {
    context: IdentifierContext,
    request: CompletionRequest,
    /** identifiers of visible variables */
    usedNames: Set<string>
}

type SnippetDefinition = {
    label: string | ((e: SnippetEnvironment) => string),
    filterText?: string,
    insertText: string | ((e: SnippetEnvironment) => string),
    detail: () => string,
    when: (e: SnippetEnvironment) => boolean,
    /**
     * Snippets which help with control structures can be switched off (setting editor.contextSensitiveHelp.StructureStatements)
     */
    isStructureHelp?: boolean,
    /**
     * Keywords are offered in the console, too
     */
    inConsole?: boolean,
    isKeyword?: boolean,
    retrigger?: Retrigger
}

const atStatementStart = (e: SnippetEnvironment) => e.context.place == "statement";
const inExpression = (e: SnippetEnvironment) => e.context.place == "expression";
const atStatementOrExpression = (e: SnippetEnvironment) => e.context.place != "classBody";
const inClassBody = (e: SnippetEnvironment) => e.context.place == "classBody";
const inMethod = (e: SnippetEnvironment) => atStatementStart(e) && !e.context.inMainProgram && e.context.methodContext != null;

function freeLoopVariable(e: SnippetEnvironment): string {
    return ["i", "j", "k", "l", "m", "n"].find(name => !e.usedNames.has(name)) ?? VisibleVariables.unusedName("i", e.usedNames);
}

function returnsVoid(e: SnippetEnvironment): boolean {
    let returnType = e.context.methodContext?.returnParameterType;
    return returnType == null || returnType.identifier == "void";
}

function classIdentifierForNewFile(e: SnippetEnvironment): string | undefined {
    let file = e.request.module.file;
    if (!file || file.getText().trim().length >= 5) return undefined;
    return file.name.replace('.java', '');
}

const snippetDefinitions: SnippetDefinition[] = [
    // statements
    {
        label: () => MPL.whileLabel(), filterText: "while", insertText: "while($1){\n\t$0\n}",
        detail: MPL.whileLoop, when: atStatementStart, isStructureHelp: true, retrigger: "suggest"
    },
    {
        label: "for(){}", filterText: "for", insertText: "for( $1 ; $2 ; $3 ){\n\t$0\n}",
        detail: MPL.forLoop, when: atStatementStart, isStructureHelp: true
    },
    {
        label: e => { let i = freeLoopVariable(e); return `for(int ${i} = 0; ${i} < 10; ${i}++){}` }, filterText: "for",
        insertText: e => { let i = freeLoopVariable(e); return `for(int \${1:${i}} = 0; \${1:${i}} < \${2:10}; \${1:${i}}++){\n\t$0\n}` },
        detail: MPL.countingForLoop, when: atStatementStart, isStructureHelp: true
    },
    {
        label: () => MPL.doWhileLabel(), filterText: "do", insertText: "do {\n\t$0\n} while($1);",
        detail: MPL.doWhileLoop, when: atStatementStart, isStructureHelp: true
    },
    {
        label: "switch(){case...}", filterText: "switch",
        insertText: "switch($1){\n\tcase $2:\n\t\t$3\n\t\tbreak;\n\tcase $4:\n\t\t$5\n\t\tbreak;\n\tdefault:\n\t\t$0\n}",
        detail: MPL.switchStatement, when: atStatementStart, isStructureHelp: true, retrigger: "suggest"
    },
    {
        label: "if(){}", filterText: "if", insertText: "if($1){\n\t$0\n}",
        detail: MPL.ifClause, when: atStatementStart, isStructureHelp: true, retrigger: "suggest"
    },
    {
        label: "if(){} else {}", filterText: "if", insertText: "if($1){\n\t$2\n}\nelse {\n\t$0\n}",
        detail: MPL.doubleSidedIfClause, when: atStatementStart, isStructureHelp: true, retrigger: "suggest"
    },
    {
        label: "else {}", filterText: "else", insertText: "else {\n\t$0\n}",
        detail: MPL.elseClause, when: e => atStatementStart(e) && e.context.afterClosingBrace, isStructureHelp: true
    },
    {
        label: "else if(){}", filterText: "else", insertText: "else if($1){\n\t$0\n}",
        detail: MPL.elseIfClause, when: e => atStatementStart(e) && e.context.afterClosingBrace, isStructureHelp: true,
        retrigger: "suggest"
    },
    {
        label: "try{...}catch(Exception e){...}", filterText: "try", insertText: "try {\n\t$1\n} catch (${2:Exception} e) {\n\t$0\n}",
        detail: MPL.tryCatch, when: atStatementStart, isStructureHelp: true
    },
    {
        label: "return", insertText: e => returnsVoid(e) ? "return;" : "return ",
        detail: MPL.returnStatement, when: inMethod, isKeyword: true
    },
    {
        label: "break", insertText: "break;", detail: MPL.breakStatement, isKeyword: true,
        when: e => atStatementStart(e) && (e.context.insideLoop || e.context.insideSwitch)
    },
    {
        label: "continue", insertText: "continue;", detail: MPL.continueStatement, isKeyword: true,
        when: e => atStatementStart(e) && e.context.insideLoop
    },
    {
        label: "case", insertText: "case $1:\n\t$0", detail: MPL.caseLabel, isKeyword: true,
        when: e => atStatementStart(e) && e.context.directlyInsideSwitch
    },
    {
        label: "default", insertText: "default:\n\t$0", detail: MPL.defaultLabel, isKeyword: true,
        when: e => atStatementStart(e) && e.context.directlyInsideSwitch
    },
    {
        label: "throw", insertText: "throw new ", detail: MPL.throwStatement, isKeyword: true, inConsole: true,
        when: atStatementStart, retrigger: "suggest"
    },
    { label: "var", insertText: "var ", detail: MPL.varKeyword, isKeyword: true, inConsole: true, when: atStatementStart },
    { label: "final", insertText: "final ", detail: MPL.finalKeyword, isKeyword: true, when: e => atStatementStart(e) || inClassBody(e) },
    {
        label: "print", insertText: "print($1);$0", detail: MPL.printStatement, inConsole: true,
        when: atStatementStart, retrigger: "parameterHints"
    },
    {
        label: "println", insertText: "println($1);$0", detail: MPL.printlnStatement, inConsole: true,
        when: atStatementStart, retrigger: "parameterHints"
    },

    // expressions
    {
        label: "new", insertText: "new ", detail: MPL.newKeyword, isKeyword: true, inConsole: true,
        when: atStatementOrExpression, retrigger: "suggest"
    },
    {
        label: "this", insertText: e => atStatementStart(e) ? "this." : "this", isKeyword: true, inConsole: true,
        detail: MPL.accessToFieldOrMethodOfThisClass, when: e => atStatementOrExpression(e) && !e.context.isStatic && !e.context.inMainProgram,
        retrigger: undefined
    },
    {
        label: "super", insertText: "super.", isKeyword: true,
        detail: MPL.useSuperToCallBaseClassMethod,
        when: e => atStatementOrExpression(e) && !e.context.isStatic && !e.context.inMainProgram && !e.context.classContext?.isMainClass,
        retrigger: "suggest"
    },
    { label: "true", insertText: "true", detail: MPL.booleanLiteral, isKeyword: true, inConsole: true, when: inExpression },
    { label: "false", insertText: "false", detail: MPL.booleanLiteral, isKeyword: true, inConsole: true, when: inExpression },
    { label: "null", insertText: "null", detail: MPL.nullLiteral, isKeyword: true, inConsole: true, when: inExpression },
    {
        label: "instanceof", insertText: "instanceof ", detail: MPL.instanceofOperator, isKeyword: true, inConsole: true,
        when: e => e.context.afterExpression && atStatementOrExpression(e), retrigger: "suggest"
    },

    // type declarations: at top level of a file (i.e. in main program)
    {
        label: e => "class" + (classIdentifierForNewFile(e) ? " " + classIdentifierForNewFile(e) : ""), filterText: "class",
        insertText: e => "class ${1:" + (classIdentifierForNewFile(e) ?? MPL.identifier()) + "} {\n\t$0\n}\n",
        detail: MPL.classDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "public class", filterText: "public class", insertText: () => "public class ${1:" + MPL.identifier() + "} {\n\t$0\n}\n",
        detail: MPL.classDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "abstract class", filterText: "abstract class", insertText: () => "abstract class ${1:" + MPL.identifier() + "} {\n\t$0\n}\n",
        detail: MPL.classDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "interface", insertText: () => "interface ${1:" + MPL.identifier() + "} {\n\t$0\n}\n",
        detail: MPL.interfaceDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "enum", insertText: () => "enum ${1:" + MPL.identifier() + "} {\n\t$0\n}\n",
        detail: MPL.enumDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "final class", filterText: "final class", insertText: () => "final class ${1:" + MPL.identifier() + "} {\n\t$0\n}\n",
        detail: MPL.classDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },
    {
        label: "record", insertText: () => "record ${1:" + MPL.identifier() + "}(${2:int x}) {\n\t$0\n}\n",
        detail: MPL.recordDefinition, when: e => atStatementStart(e) && e.context.inMainProgram
    },

    // class body
    ...["public", "protected", "private", "static", "abstract"].map(modifier => <SnippetDefinition>{
        label: modifier, insertText: modifier + " ", detail: () => modifier, isKeyword: true, when: inClassBody
    }),
    {
        label: "record", insertText: () => "record ${1:" + MPL.identifier() + "}(${2:int x}) {\n\t$0\n}",
        detail: MPL.recordDefinition, when: inClassBody
    },
    {
        label: "public void method(){}", filterText: "public",
        insertText: () => "public ${1:void} ${2:" + MPL.identifier() + "}(${3:" + MPL.parameter() + "}) {\n\t$0\n}\n",
        detail: MPL.methodDefinition, when: inClassBody
    }

    // assertions (assertEquals, fail, ...): JavaCompletionService.assertionItems
];

/**
 * Keywords and snippets for statements, expressions and declarations
 */
export class StatementSnippets {

    static items(context: IdentifierContext, request: CompletionRequest): monaco.languages.CompletionItem[] {
        let environment: SnippetEnvironment = {
            context, request,
            usedNames: VisibleVariables.names(context.symbolTable, context.classContext, request.position)
        };

        let items: monaco.languages.CompletionItem[] = [];
        for (let definition of snippetDefinitions) {
            if (definition.isStructureHelp && !request.settings.statementSnippets) continue;
            if (request.isConsole && !definition.inConsole) continue;
            if (!definition.when(environment)) continue;
            let label = typeof definition.label == "string" ? definition.label : definition.label(environment);
            items.push(createItem({
                label, filterText: definition.filterText,
                insertText: typeof definition.insertText == "string" ? definition.insertText : definition.insertText(environment),
                isSnippet: true,
                kind: definition.isKeyword ? monaco.languages.CompletionItemKind.Keyword : monaco.languages.CompletionItemKind.Snippet,
                detail: definition.detail(),
                retrigger: definition.retrigger,
                range: context.replaceRange,
                category: CompletionCategory.Keyword
            }));
        }

        if (request.settings.statementSnippets && !request.isConsole && atStatementStart(environment)) {
            items.push(...StatementSnippets.forEachItems(environment));
        }

        return items;
    }

    /**
     * for (String s : list) {} for each visible array or Iterable
     */
    private static forEachItems(e: SnippetEnvironment): monaco.languages.CompletionItem[] {
        let iterable = <JavaInterface>e.request.compiler.libraryModuleManager.typestore.getType("Iterable");
        let variables = [...VisibleVariables.localVariables(e.context.symbolTable, e.request.position),
        ...VisibleVariables.fields(e.context.classContext).filter(f => f.isStatic() || !e.context.isStatic)];

        let items: monaco.languages.CompletionItem[] = [];
        let seen: Set<string> = new Set();
        for (let variable of variables) {
            if (seen.has(variable.identifier)) continue;
            seen.add(variable.identifier);
            let elementType = StatementSnippets.elementType(variable.type, iterable);
            if (!elementType) continue;
            let elementTypeIdentifier = elementType.toString();
            let elementName = VisibleVariables.unusedName(StatementSnippets.elementVariableName(elementType), e.usedNames);
            items.push(createItem({
                label: `for(${elementTypeIdentifier} ${elementName} : ${variable.identifier}){}`,
                filterText: "for",
                insertText: `for(${elementTypeIdentifier} \${1:${elementName}} : ${variable.identifier}){\n\t$0\n}`,
                isSnippet: true,
                detail: MPL.forEachLoop(variable.identifier),
                range: e.context.replaceRange,
                category: CompletionCategory.Keyword
            }));
        }
        return items;
    }

    private static elementType(type: JavaType | undefined, iterable: JavaInterface | undefined): JavaType | undefined {
        if (!type) return undefined;
        if (type.kind == "array") return (<JavaArrayType>type).getElementType();
        if (!iterable || !(type instanceof NonPrimitiveType)) return undefined;
        return MemberTypes.elementTypeOfIterable(type, iterable);
    }

    /**
     * String -> string, Person -> person, int -> i, int[] -> intArray
     */
    private static elementVariableName(elementType: JavaType): string {
        if (elementType.kind == "array") {
            let identifier = (<JavaArrayType>elementType).elementType.identifier;
            return identifier.charAt(0).toLowerCase() + identifier.substring(1) + "Array";
        }
        let identifier = elementType.identifier;
        let name = identifier.charAt(0).toLowerCase() + identifier.substring(1);
        if (elementType.isPrimitive || elementType.kind == "typeVariable" || keywordList[name] != null) return name.charAt(0);
        return name;
    }
}
