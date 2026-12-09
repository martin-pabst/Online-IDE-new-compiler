import * as monaco from 'monaco-editor';
import type { LspCompletionItem, LspCompletionList } from "../languageserver/LspTypes";
import { PythonLanguageServer } from "../languageserver/PythonLanguageServer";
import { PythonLspProvider } from "./PythonLspProvider";

type PythonCompletionItem = monaco.languages.CompletionItem & { lspItem: LspCompletionItem, uri: string };

/**
 * LSP CompletionItemKind (1-based) -> monaco CompletionItemKind
 */
const KIND_MAP: monaco.languages.CompletionItemKind[] = [
    monaco.languages.CompletionItemKind.Text,           // 0: (unused)
    monaco.languages.CompletionItemKind.Text,
    monaco.languages.CompletionItemKind.Method,
    monaco.languages.CompletionItemKind.Function,
    monaco.languages.CompletionItemKind.Constructor,
    monaco.languages.CompletionItemKind.Field,
    monaco.languages.CompletionItemKind.Variable,
    monaco.languages.CompletionItemKind.Class,
    monaco.languages.CompletionItemKind.Interface,
    monaco.languages.CompletionItemKind.Module,
    monaco.languages.CompletionItemKind.Property,
    monaco.languages.CompletionItemKind.Unit,
    monaco.languages.CompletionItemKind.Value,
    monaco.languages.CompletionItemKind.Enum,
    monaco.languages.CompletionItemKind.Keyword,
    monaco.languages.CompletionItemKind.Snippet,
    monaco.languages.CompletionItemKind.Color,
    monaco.languages.CompletionItemKind.File,
    monaco.languages.CompletionItemKind.Reference,
    monaco.languages.CompletionItemKind.Folder,
    monaco.languages.CompletionItemKind.EnumMember,
    monaco.languages.CompletionItemKind.Constant,
    monaco.languages.CompletionItemKind.Struct,
    monaco.languages.CompletionItemKind.Event,
    monaco.languages.CompletionItemKind.Operator,
    monaco.languages.CompletionItemKind.TypeParameter,
];

export class PythonCompletionItemProvider extends PythonLspProvider implements monaco.languages.CompletionItemProvider {

    triggerCharacters = ["."];

    async provideCompletionItems(model: monaco.editor.ITextModel, position: monaco.Position,
        context: monaco.languages.CompletionContext, token: monaco.CancellationToken): Promise<monaco.languages.CompletionList | undefined> {

        const documentContext = this.getDocumentContext(model);
        if (!documentContext) return undefined;

        const result = await documentContext.server.request<LspCompletionList | LspCompletionItem[]>("textDocument/completion", {
            textDocument: { uri: documentContext.uri },
            position: this.toLspPosition(position),
            context: {
                triggerKind: context.triggerKind == monaco.languages.CompletionTriggerKind.TriggerCharacter ? 2 : 1,
                triggerCharacter: context.triggerCharacter
            }
        });
        if (!result || token.isCancellationRequested) return undefined;

        const items = Array.isArray(result) ? result : result.items;
        const word = model.getWordUntilPosition(position);
        const defaultRange = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);

        const suggestions: PythonCompletionItem[] = items.map(item => {
            let insertText = item.insertText ?? item.label;
            let range: monaco.IRange | monaco.languages.CompletionItemRanges = defaultRange;
            if (item.textEdit) {
                insertText = item.textEdit.newText;
                if ("range" in item.textEdit) {
                    range = this.toRange(item.textEdit.range);
                } else {
                    range = { insert: this.toRange(item.textEdit.insert), replace: this.toRange(item.textEdit.replace) };
                }
            }
            return {
                label: item.label,
                kind: KIND_MAP[item.kind ?? 1] ?? monaco.languages.CompletionItemKind.Text,
                tags: item.tags?.includes(1) ? [monaco.languages.CompletionItemTag.Deprecated] : undefined,
                detail: item.detail,
                documentation: this.toMarkdown(item.documentation),
                sortText: item.sortText,
                filterText: item.filterText,
                insertText: insertText,
                insertTextRules: item.insertTextFormat == 2 ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
                range: range,
                commitCharacters: item.commitCharacters,
                additionalTextEdits: item.additionalTextEdits?.map(edit => ({ range: this.toRange(edit.range), text: edit.newText })),
                lspItem: item,
                uri: documentContext.uri
            };
        });

        return {
            suggestions: suggestions,
            incomplete: !Array.isArray(result) && result.isIncomplete
        };
    }

    async resolveCompletionItem(item: monaco.languages.CompletionItem, token: monaco.CancellationToken): Promise<monaco.languages.CompletionItem> {
        const pythonItem = <PythonCompletionItem>item;
        if (!pythonItem.lspItem || (pythonItem.documentation && pythonItem.detail)) return item;

        const server = PythonLanguageServer.getInstanceIfStarted();
        const resolved = await server?.request<LspCompletionItem>("completionItem/resolve", pythonItem.lspItem);
        if (!resolved || token.isCancellationRequested) return item;
        item.detail = resolved.detail ?? item.detail;
        item.documentation = this.toMarkdown(resolved.documentation) ?? item.documentation;
        return item;
    }
}
