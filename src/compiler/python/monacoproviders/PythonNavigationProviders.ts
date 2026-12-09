import * as monaco from 'monaco-editor';
import type { LspDocumentHighlight, LspLocation, LspRange, LspTextEdit, LspWorkspaceEdit } from "../languageserver/LspTypes";
import { DocumentContext, PythonLspProvider } from "./PythonLspProvider";

/**
 * Converts locations reported by the language server into monaco locations. Locations outside of the
 * workspace (e.g. in typeshed stubs) are omitted.
 */
function toMonacoLocations(provider: PythonLspProvider & { convertRange(r: LspRange): monaco.IRange },
    context: DocumentContext, locations: LspLocation[] | LspLocation | null | undefined): monaco.languages.Location[] {
    if (!locations) return [];
    if (!Array.isArray(locations)) locations = [locations];
    const result: monaco.languages.Location[] = [];
    for (const location of locations) {
        const model = context.documents.getModel(location.uri);
        if (!model) continue;
        result.push({ uri: model.uri, range: provider.convertRange(location.range) });
    }
    return result;
}

export class PythonDefinitionProvider extends PythonLspProvider implements monaco.languages.DefinitionProvider {

    convertRange(r: LspRange) { return this.toRange(r); }

    async provideDefinition(model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken): Promise<monaco.languages.Definition | undefined> {
        const context = this.getDocumentContext(model);
        if (!context) return undefined;
        const locations = await context.server.request<LspLocation[] | LspLocation | null>("textDocument/definition", {
            textDocument: { uri: context.uri },
            position: this.toLspPosition(position)
        });
        if (token.isCancellationRequested) return undefined;
        return toMonacoLocations(this, context, locations);
    }
}

export class PythonReferenceProvider extends PythonLspProvider implements monaco.languages.ReferenceProvider {

    convertRange(r: LspRange) { return this.toRange(r); }

    async provideReferences(model: monaco.editor.ITextModel, position: monaco.Position, context: monaco.languages.ReferenceContext,
        token: monaco.CancellationToken): Promise<monaco.languages.Location[] | undefined> {
        const documentContext = this.getDocumentContext(model);
        if (!documentContext) return undefined;
        documentContext.documents.syncAll();
        const locations = await documentContext.server.request<LspLocation[] | null>("textDocument/references", {
            textDocument: { uri: documentContext.uri },
            position: this.toLspPosition(position),
            context: { includeDeclaration: context.includeDeclaration }
        });
        if (token.isCancellationRequested) return undefined;
        return toMonacoLocations(this, documentContext, locations);
    }
}

export class PythonDocumentHighlightProvider extends PythonLspProvider implements monaco.languages.DocumentHighlightProvider {

    async provideDocumentHighlights(model: monaco.editor.ITextModel, position: monaco.Position,
        token: monaco.CancellationToken): Promise<monaco.languages.DocumentHighlight[] | undefined> {
        const context = this.getDocumentContext(model);
        if (!context) return undefined;
        const highlights = await context.server.request<LspDocumentHighlight[] | null>("textDocument/documentHighlight", {
            textDocument: { uri: context.uri },
            position: this.toLspPosition(position)
        });
        if (!highlights || token.isCancellationRequested) return undefined;
        return highlights.map(h => ({
            range: this.toRange(h.range),
            kind: h.kind == 2 ? monaco.languages.DocumentHighlightKind.Read
                : h.kind == 3 ? monaco.languages.DocumentHighlightKind.Write : monaco.languages.DocumentHighlightKind.Text
        }));
    }
}

export class PythonRenameProvider extends PythonLspProvider implements monaco.languages.RenameProvider {

    async provideRenameEdits(model: monaco.editor.ITextModel, position: monaco.Position, newName: string,
        token: monaco.CancellationToken): Promise<monaco.languages.WorkspaceEdit & monaco.languages.Rejection | undefined> {
        const context = this.getDocumentContext(model);
        if (!context) return undefined;
        context.documents.syncAll();
        const edit = await context.server.request<LspWorkspaceEdit | null>("textDocument/rename", {
            textDocument: { uri: context.uri },
            position: this.toLspPosition(position),
            newName: newName
        });
        if (!edit || token.isCancellationRequested) return undefined;

        const edits: monaco.languages.IWorkspaceTextEdit[] = [];
        const addEdits = (uri: string, textEdits: LspTextEdit[]) => {
            const targetModel = context.documents.getModel(uri);
            if (!targetModel) return;
            for (const textEdit of textEdits) {
                edits.push({ resource: targetModel.uri, textEdit: { range: this.toRange(textEdit.range), text: textEdit.newText }, versionId: undefined });
            }
        };
        if (edit.changes) {
            for (const [uri, textEdits] of Object.entries(edit.changes)) addEdits(uri, textEdits);
        }
        for (const change of edit.documentChanges ?? []) {
            if ("textDocument" in change) addEdits(change.textDocument.uri, change.edits);
        }
        return { edits: edits };
    }

    async resolveRenameLocation(model: monaco.editor.ITextModel, position: monaco.Position,
        token: monaco.CancellationToken): Promise<monaco.languages.RenameLocation & monaco.languages.Rejection | undefined> {
        const context = this.getDocumentContext(model);
        if (!context) return undefined;
        const result = await context.server.request<{ range: LspRange, placeholder: string } | LspRange | null>("textDocument/prepareRename", {
            textDocument: { uri: context.uri },
            position: this.toLspPosition(position)
        });
        if (!result) {
            return { range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column), text: "", rejectReason: "-" };
        }
        if ("placeholder" in result) {
            return { range: this.toRange(result.range), text: result.placeholder };
        }
        const range = this.toRange(result);
        return { range: range, text: model.getValueInRange(range) };
    }
}
