import * as monaco from 'monaco-editor';
import type { IMain } from "../../common/IMain";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { BaseMonacoProvider } from "../../common/monacoproviders/BaseMonacoProvider";
import type { ProgrammingLanguage } from "../../common/programminglanguage/ProgrammingLanguage";
import { Range } from "../../common/range/Range";
import type { UsagePosition } from "../../common/UsagePosition";
import { EosCompiler } from "../EosCompiler";
import { EosModule } from "../EosModule";
import { EosEditorMessages, eosKeywordDocs } from "../language/EosEditorMessages";
import { EosLexer } from "../lexer/EosLexer";
import { EosRepl } from "../repl/EosRepl";
import { EosCompletionService, findCallAtPosition, type EosCompletionKind } from "./EosCompletionService";

/**
 * Finds the module which belongs to the text of an editor.
 */
abstract class EosProvider extends BaseMonacoProvider {

    /** The console's statement */
    protected isConsole(main: IMain, model: monaco.editor.ITextModel): boolean {
        return main.getReplEditor()?.getModel() == model;
    }

    /** Result of the last compilation */
    protected getModule(main: IMain | undefined, model: monaco.editor.ITextModel): EosModule | undefined {
        const module = main?.getCurrentWorkspace()?.getModuleForMonacoModel(model);
        return module instanceof EosModule ? module : undefined;
    }

    /** Parses and checks a text at once. */
    protected analyze(main: IMain, model: monaco.editor.ITextModel, text: string): EosModule | undefined {
        if (this.isConsole(main, model)) {
            const repl = main.getRepl();
            const module = repl instanceof EosRepl ? repl.compile(text)?.module : undefined;
            if (module) module.globals ??= repl instanceof EosRepl ? repl.getVisibleSymbolTable() : undefined;
            return module;
        }
        const compiler = main.getCompiler();
        return EosCompiler.analyze(text, compiler instanceof EosCompiler ? compiler.options : undefined);
    }

    protected findUsagePosition(model: monaco.editor.ITextModel, position: monaco.Position): { module: EosModule, usagePosition: UsagePosition } | undefined {
        const module = this.getModule(this.findMainForModel(model), model);
        const usagePosition = module?.findSymbolAtPosition(position);
        return module && usagePosition && { module, usagePosition };
    }
}

const code = (text: string) => "```\n" + text + "\n```";

export class EosCompletionItemProvider extends EosProvider implements monaco.languages.CompletionItemProvider {

    triggerCharacters: string[] = '.: abcdefghijklmnopqrstuvwxyzäöüß_ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split('');

    static #kinds: Record<EosCompletionKind, monaco.languages.CompletionItemKind> = {
        type: monaco.languages.CompletionItemKind.Class,
        variable: monaco.languages.CompletionItemKind.Variable,
        attribute: monaco.languages.CompletionItemKind.Field,
        method: monaco.languages.CompletionItemKind.Method,
        function: monaco.languages.CompletionItemKind.Function,
        constant: monaco.languages.CompletionItemKind.Constant,
        keyword: monaco.languages.CompletionItemKind.Keyword,
        snippet: monaco.languages.CompletionItemKind.Snippet
    };

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerCompletionItemProvider(language.monacoLanguageSelector, this);
    }

    provideCompletionItems(model: monaco.editor.ITextModel, position: monaco.Position, context: monaco.languages.CompletionContext): monaco.languages.CompletionList {
        const main = this.findMainForModel(model);
        if (!main) return { suggestions: [] };

        // After a space only where a name is most likely: "farbe := |", "k: |"
        const textBefore = model.getLineContent(position.lineNumber).substring(0, position.column - 1);
        if (context.triggerCharacter == " " && !/(:=|:|,|\() $/.test(textBefore)) return { suggestions: [] };

        const word = model.getWordUntilPosition(position);
        const range = new monaco.Range(position.lineNumber, position.column - /[\p{L}\p{N}_]*$/u.exec(word.word)![0].length, position.lineNumber, position.column);
        const items = EosCompletionService.complete(model.getValue(), model.getOffsetAt(position), text => this.analyze(main, model, text), this.isConsole(main, model));

        return {
            suggestions: items.map(item => ({
                label: item.label,
                kind: EosCompletionItemProvider.#kinds[item.kind],
                detail: item.detail,
                documentation: item.documentation ? { value: item.documentation } : undefined,
                insertText: item.insertText,
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                sortText: item.sortText,
                range,
                command: item.withParameters ? { id: "editor.action.triggerParameterHints", title: "" } : undefined
            }))
        };
    }
}

export class EosSignatureHelpProvider extends EosProvider implements monaco.languages.SignatureHelpProvider {

    signatureHelpTriggerCharacters = ['(', ',', ';'];
    signatureHelpRetriggerCharacters = [];

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerSignatureHelpProvider(language.monacoLanguageSelector, this);
    }

    provideSignatureHelp(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.SignatureHelpResult | undefined {
        const main = this.findMainForModel(model);
        const module = main && this.analyze(main, model, model.getValue());
        const call = module && findCallAtPosition(module, position);
        const target = call?.call.target;
        if (!target || target.parameters.length == 0) return undefined;

        const declaration = target.getDeclaration();
        let end = declaration.indexOf("(") + 1;
        const parameters = target.parameterText.split("; ").map(text => {
            const start = declaration.indexOf(text, end);
            end = start + text.length;
            return { label: <[number, number]>[start, end] };
        });

        return {
            value: {
                signatures: [{ label: declaration, documentation: target.getDocumentation(), parameters }],
                activeSignature: 0, activeParameter: call!.parameterIndex
            },
            dispose: () => { }
        };
    }
}

export class EosHoverProvider extends EosProvider implements monaco.languages.HoverProvider {

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerHoverProvider(language.monacoLanguageSelector, this);
    }

    provideHover(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Hover | undefined {
        const main = this.findMainForModel(model);
        const module = this.getModule(main, model);
        if (!main || !module) return undefined;

        // The message of the error is shown instead.
        if (module.errors.some(error => error.level == "error" && Range.containsPosition(error.range, position))) return undefined;

        const usagePosition = module.findSymbolAtPosition(position);
        if (!usagePosition) return this.#hoverOfKeyword(main, model, position);

        const compiler = main.getCompiler();
        if (compiler instanceof EosCompiler) compiler.prepareClassTable();
        const { symbol, range } = usagePosition;
        const documentation = symbol.getDocumentation();
        const contents = [{ value: code(symbol.getDeclaration()) + (documentation ? "\n" + documentation : "") }];
        const value = this.#getValue(main, model, range);
        if (value) contents.push({ value: code(value) });
        return { range, contents };
    }

    #hoverOfKeyword(main: IMain, model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Hover | undefined {
        if (!main.getSettings().getValue('editor.hoverVerbosity.showHelpOnKeywordsAndOperators')) return undefined;
        const token = EosLexer.tokenize(model.getValue()).tokens.find(t => Range.containsPosition(t.range, position));
        const documentation = token && eosKeywordDocs[token.type]?.();
        return documentation ? { range: token.range, contents: [{ value: documentation }] } : undefined;
    }

    /** Value of a variable or an attribute while the program is paused */
    #getValue(main: IMain, model: monaco.editor.ITextModel, range: { endLineNumber: number, endColumn: number }): string | undefined {
        const repl = main.getRepl();
        if (main.getInterpreter().state != SchedulerState.paused || !(repl instanceof EosRepl)) return undefined;

        const line = model.getLineContent(range.endLineNumber);
        if (/^\s*\(/.test(line.substring(range.endColumn - 1))) return undefined;       // don't call methods
        const term = /[\p{L}_][\p{L}\p{N}_]*(\.[\p{L}_][\p{L}\p{N}_]*)*$/u.exec(line.substring(0, range.endColumn - 1))?.[0];
        const value = term && repl.executeSynchronously(term);
        return value ? `${term} = ${repl.returnValueToConsoleText(value) ?? "---"}` : undefined;
    }
}

export class EosDefinitionProvider extends EosProvider implements monaco.languages.DefinitionProvider {

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerDefinitionProvider(language.monacoLanguageSelector, this);
    }

    provideDefinition(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Definition | undefined {
        const symbol = this.findUsagePosition(model, position)?.usagePosition.symbol;
        if (!symbol || symbol.module.isLibraryModule) return undefined;
        return { range: symbol.identifierRange, uri: model.uri };
    }
}

export class EosReferenceProvider extends EosProvider implements monaco.languages.ReferenceProvider {

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerReferenceProvider(language.monacoLanguageSelector, this);
    }

    provideReferences(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Location[] {
        const found = this.findUsagePosition(model, position);
        return found ? found.module.getUsagePositionsForSymbol(found.usagePosition.symbol).map(up => ({ range: up.range, uri: model.uri })) : [];
    }
}

export class EosRenameProvider extends EosProvider implements monaco.languages.RenameProvider {

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerRenameProvider(language.monacoLanguageSelector, this);
    }

    resolveRenameLocation(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.RenameLocation & monaco.languages.Rejection {
        const usagePosition = this.findUsagePosition(model, position)?.usagePosition;
        if (!usagePosition || usagePosition.symbol.module.isLibraryModule) {
            return { range: Range.fromPositions(position), text: "", rejectReason: EosEditorMessages.cantRename() };
        }
        return { range: usagePosition.range, text: usagePosition.symbol.identifier };
    }

    provideRenameEdits(model: monaco.editor.ITextModel, position: monaco.Position, newName: string): monaco.languages.WorkspaceEdit & monaco.languages.Rejection {
        const { tokens } = EosLexer.tokenize(newName);
        if (tokens.length != 2 || tokens[0].type != "identifier") return { edits: [], rejectReason: EosEditorMessages.invalidName(newName) };

        const found = this.findUsagePosition(model, position);
        if (!found || found.usagePosition.symbol.module.isLibraryModule) return { edits: [], rejectReason: EosEditorMessages.cantRename() };

        return {
            edits: found.module.getUsagePositionsForSymbol(found.usagePosition.symbol).map(up => ({
                resource: model.uri, versionId: model.getVersionId(), textEdit: { range: up.range, text: tokens[0].text }
            }))
        };
    }
}
