import { IPosition } from "../../../common/range/Position";
import { IRange } from "../../../common/range/Range";
import { JavaSymbolTable } from "../../codegenerator/JavaSymbolTable";
import { JavaCompiler } from "../../JavaCompiler";
import { Token } from "../../lexer/Token";
import { JavaCompiledModule } from "../../module/JavaCompiledModule";
import { JavaMethod } from "../../types/JavaMethod";
import { JavaType } from "../../types/JavaType";

/**
 * Everything JavaCompletionService needs: no IMain, no monaco editor.
 */
export type CompletionRequest = {
    /**
     * Last compiled version of the module. While the user types, it may lag one keystroke behind the text.
     */
    module: JavaCompiledModule,
    compiler: JavaCompiler,
    /**
     * Text from the beginning of the file up to the cursor ("\n" as line separator)
     */
    textUntilCursor: string,
    /**
     * Text from the cursor to the end of the line and some lines below
     */
    textAfterCursor: string,
    position: IPosition,
    /**
     * undefined if completion was invoked explicitly (ctrl + space)
     */
    triggerCharacter?: string,
    isConsole: boolean,
    /**
     * The text is a single expression, not statements (expression fields of the visual debugger): no statement
     * snippets, no "this." at statement start
     */
    expressionOnly?: boolean,
    settings: CompletionSettings
}

export type CompletionSettings = {
    /**
     * Offer snippets for while, for, if, ... (setting editor.contextSensitiveHelp.StructureStatements)
     */
    statementSnippets: boolean,
    /**
     * Offer constructor snippet (setting editor.quickFix.generateConstructor)
     */
    constructorSnippet: boolean
}

/**
 * Where an identifier is being typed:
 *  - statement: at the beginning of a statement (method body, main program)
 *  - expression: inside an expression (method body, main program, field initializer)
 *  - classBody: at the beginning of a member declaration in a class body
 *  - topLevel: outside of any class and without main program information (e.g. empty file)
 */
export type Place = "statement" | "expression" | "classBody" | "topLevel";

export type AnnotationTarget = "type" | "method" | "field" | "unknown";

/**
 * Information about the cursor position that all contexts share
 */
export type CursorInfo = {
    /**
     * Identifier characters left of the cursor
     */
    prefix: string,
    /**
     * Range to replace: prefix, identifier characters right of the cursor and a following "("
     */
    replaceRange: IRange,
    leftBracketAlreadyThere: boolean,
    /**
     * Characters right of the cursor up to the end of the line
     */
    restOfLine: string,
    symbolTable?: JavaSymbolTable,
    classContext?: JavaSymbolTable["classContext"],
    methodContext?: JavaMethod
}

/**
 * Result of CursorContextAnalyzer: what kind of code the user is typing at the cursor position.
 */
export type CursorContext = CursorInfo & (
    { kind: "none" }                                // in comment, string literal, char literal, text block
    | { kind: "member", receiverType: JavaType }    // a.b§, also with the dot at the beginning of the line
    | { kind: "afterNew", expectedType?: JavaType }
    | {
        kind: "classHeader", typeKind: "class" | "interface" | "enum" | "record",
        /**
         * keywords: offer extends/implements/{}; superclass/interfaces: offer types; bound: inside type parameters;
         * componentType: type of a record component (record Point(int x, §)
         */
        expect: "keywords" | "superclass" | "interfaces" | "bound" | "boundType" | "componentType",
        hasExtends: boolean, hasImplements: boolean
    }
    | { kind: "annotation", target: AnnotationTarget }
    | {
        kind: "identifier", place: Place,
        isStatic: boolean,
        inFieldInitializer: boolean,
        /** previous token ends an expression (identifier, ")", literal, ...): instanceof may follow */
        afterExpression: boolean,
        /** previous token is "}": else may follow */
        afterClosingBrace: boolean,
        insideLoop: boolean,
        insideSwitch: boolean,
        /** innermost enclosing block is the body of a switch statement */
        directlyInsideSwitch: boolean,
        inMainProgram: boolean,
        /** tokens of the current declaration on the current line left of the prefix (e.g. modifiers and type) */
        declarationTokensBeforePrefix: Token[]
    }
);

export type ContextOfKind<K extends CursorContext["kind"]> = Extract<CursorContext, { kind: K }>;
