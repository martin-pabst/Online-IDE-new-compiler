import * as monaco from 'monaco-editor';
import { assetPathCompletions, assetPaths, builtinCompletions, builtinKindOf, enclosingCall, stringLiteralBeforeCursor } from "./AssetPathCompletion.ts";
import { IMain } from "../../common/IMain.ts";
import { BaseMonacoProvider } from "../../common/monacoproviders/BaseMonacoProvider.ts";
import { JavaCompiler } from "../JavaCompiler.ts";
import { JavaLanguage } from "../JavaLanguage.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaRepl } from "../parser/repl/JavaRepl.ts";
import { resolveDocumentation } from "./completion/CompletionItemFactory.ts";
import { CompletionRequest } from "./completion/CompletionRequest.ts";
import { JavaCompletionService } from "./completion/JavaCompletionService.ts";

/**
 * Adapter between monaco and JavaCompletionService: finds the module for the editor (program editor or console)
 * and builds the CompletionRequest.
 */
export class JavaCompletionItemProvider extends BaseMonacoProvider implements monaco.languages.CompletionItemProvider {

    /**
     * While typing an identifier, monaco's quickSuggestions open the suggest widget.
     * Space: after new and in class headers (see CursorContextAnalyzer)
     */
    // "/" for the next folder of an asset path inside a string
    public triggerCharacters: string[] = [' ', '.', '/', '@'];

    constructor(public language: JavaLanguage) {
        super(language);
        monaco.languages.registerCompletionItemProvider(language.monacoLanguageSelector, this);
    }

    async provideCompletionItems(model: monaco.editor.ITextModel, position: monaco.Position,
        context: monaco.languages.CompletionContext): Promise<monaco.languages.CompletionList | undefined> {

        let main = this.findMainForModel(model);
        if (!main) return undefined;

        // inside a string: the paths of pictures, sounds and maps the program may load
        let lineUntilCursor = model.getLineContent(position.lineNumber).substring(0, position.column - 1);
        let typedString = stringLiteralBeforeCursor(lineUntilCursor);
        if (typedString !== undefined) {
            let suggestions = assetPathCompletions(assetPaths(main), typedString, position)?.suggestions ?? [];
            // the argument of addCostume, addSound, ...: Scratch for Java's built-in costumes and sounds too
            if (main.getCurrentWorkspace()?.settings?.libraries?.includes("scratch")) {
                let codeBefore = model.getValueInRange({
                    startLineNumber: Math.max(1, position.lineNumber - 10), startColumn: 1,
                    endLineNumber: position.lineNumber, endColumn: position.column - typedString.length - 1
                });
                let kind = builtinKindOf(enclosingCall(codeBefore));
                if (kind) suggestions = suggestions.concat(builtinCompletions(kind, typedString, position));
            }
            return suggestions.length > 0 ? { suggestions, incomplete: false } : undefined;
        }

        let { module, isConsole } = await this.findModule(main, model);
        if (!module) return undefined;

        let request: CompletionRequest = {
            module, isConsole,
            compiler: <JavaCompiler>main.getCompiler(),
            textUntilCursor: model.getValueInRange({
                startLineNumber: 1, startColumn: 1, endLineNumber: position.lineNumber, endColumn: position.column
            }, monaco.editor.EndOfLinePreference.LF),
            textAfterCursor: model.getValueInRange({
                startLineNumber: position.lineNumber, startColumn: position.column, endLineNumber: position.lineNumber + 5, endColumn: 1
            }, monaco.editor.EndOfLinePreference.LF),
            position: { lineNumber: position.lineNumber, column: position.column },
            triggerCharacter: context.triggerKind == monaco.languages.CompletionTriggerKind.TriggerCharacter ? context.triggerCharacter : undefined,
            settings: {
                statementSnippets: main.getSettings().getValue("editor.contextSensitiveHelp.StructureStatements") === 'true',
                constructorSnippet: main.getSettings().getValue("editor.quickFix.generateConstructor") == "offer"
            }
        };

        let items = JavaCompletionService.complete(request);
        return items ? { suggestions: items } : undefined;
    }

    resolveCompletionItem(item: monaco.languages.CompletionItem): monaco.languages.CompletionItem {
        return resolveDocumentation(item);
    }

    private async findModule(main: IMain, model: monaco.editor.ITextModel): Promise<{ module?: JavaCompiledModule, isConsole: boolean }> {
        let onlineIDEConsole = main.getBottomDiv()?.console;
        if (onlineIDEConsole?.editor?.getModel() == model) {
            let text = model.getValue(monaco.editor.EndOfLinePreference.LF, false);
            return { module: (<JavaRepl>main.getRepl()).compileForCodeAssistance(text), isConsole: true };
        }

        let module = main.getCurrentWorkspace()?.getModuleForMonacoModel(model);
        if (module?.isMoreThanOneVersionAheadOfLastCompilation()) {
            await main.getCompiler().waitTillCompilationFinished();
            module = main.getCurrentWorkspace()?.getModuleForMonacoModel(model);
        }
        return { module: module instanceof JavaCompiledModule ? module : undefined, isConsole: false };
    }

}
