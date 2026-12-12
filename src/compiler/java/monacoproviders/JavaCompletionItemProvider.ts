import * as monaco from 'monaco-editor';
import { IMain } from "../../common/IMain.ts";
import { BaseMonacoProvider } from "../../common/monacoproviders/BaseMonacoProvider.ts";
import { JavaCompiler } from "../JavaCompiler.ts";
import { JavaLanguage } from "../JavaLanguage.ts";
import { JavaCompiledModule } from "../module/JavaCompiledModule";
import { JavaRepl } from "../parser/repl/JavaRepl.ts";
import { resolveDocumentation } from "./completion/CompletionItemFactory.ts";
import { CompletionRequest } from "./completion/CompletionRequest.ts";
import { ExpressionEditorRegistry } from "../../common/debugger/visual/ExpressionEditorRegistry.ts";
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
    public triggerCharacters: string[] = [' ', '.', '@'];

    constructor(public language: JavaLanguage) {
        super(language);
        monaco.languages.registerCompletionItemProvider(language.monacoLanguageSelector, this);
    }

    async provideCompletionItems(model: monaco.editor.ITextModel, position: monaco.Position,
        context: monaco.languages.CompletionContext): Promise<monaco.languages.CompletionList | undefined> {

        let main = this.findMainForModel(model);
        if (!main) return undefined;

        let { module, isConsole, expressionOnly } = await this.findModule(main, model);
        if (!module) return undefined;

        let request: CompletionRequest = {
            module, isConsole, expressionOnly,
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

    private async findModule(main: IMain, model: monaco.editor.ITextModel): Promise<{ module?: JavaCompiledModule, isConsole: boolean, expressionOnly?: boolean }> {
        // expression editor of the visual debugger: compiled like a console statement
        let expressionEditorContext = ExpressionEditorRegistry.get(model);
        if (expressionEditorContext) {
            let text = model.getValue(monaco.editor.EndOfLinePreference.LF, false);
            return { module: expressionEditorContext.compileForCodeAssistance(text), isConsole: true, expressionOnly: true };
        }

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
