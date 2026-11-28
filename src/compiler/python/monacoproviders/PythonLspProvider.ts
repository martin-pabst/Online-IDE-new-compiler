import * as monaco from 'monaco-editor';
import type { CompilerFile } from "../../common/module/CompilerFile";
import type { ProgrammingLanguage } from "../../common/programminglanguage/ProgrammingLanguage";
import type { IRange } from "../../common/range/Range";
import type { LspMarkupContent, LspPosition, LspRange } from "../languageserver/LspTypes";
import type { PythonDocuments } from "../languageserver/PythonDocuments";
import { PythonLanguageServer } from "../languageserver/PythonLanguageServer";
import type { PythonCompiler } from "../PythonCompiler";

export type DocumentContext = {
    server: PythonLanguageServer,
    documents: PythonDocuments,
    file: CompilerFile,
    uri: string
};

/**
 * Base class of the monaco providers for python: they translate monaco's requests into requests to the
 * language server (basedpyright).
 */
export class PythonLspProvider {

    constructor(protected language: ProgrammingLanguage) {
    }

    /**
     * Finds the IDE instance (and its documents) the model belongs to and sends pending changes of the model
     * to the language server.
     */
    protected getDocumentContext(model: monaco.editor.ITextModel): DocumentContext | undefined {
        const server = PythonLanguageServer.getInstanceIfStarted();
        if (!server) return undefined;
        for (const main of this.language.mains) {
            const documents = (<PythonCompiler>this.language.getCompiler(main))?.getDocuments();
            const file = documents?.findFileByModel(model);
            if (file) {
                documents.sync(file);
                const uri = documents.getUri(file);
                if (!uri) return undefined;
                return { server: server, documents: documents, file: file, uri: uri };
            }
        }
        return undefined;
    }

    protected toLspPosition(position: monaco.IPosition): LspPosition {
        return { line: position.lineNumber - 1, character: position.column - 1 };
    }

    protected toRange(range: LspRange): IRange {
        return {
            startLineNumber: range.start.line + 1,
            startColumn: range.start.character + 1,
            endLineNumber: range.end.line + 1,
            endColumn: range.end.character + 1
        };
    }

    protected toMarkdown(content: string | LspMarkupContent | undefined): monaco.IMarkdownString | undefined {
        if (content === undefined || content === null) return undefined;
        if (typeof content == "string") return { value: content };
        if (content.kind == "plaintext") return { value: content.value.replace(/[\\`*_{}\[\]()#+\-.!<>]/g, "\\$&") };
        return { value: content.value };
    }

    /**
     * monaco model for a location reported by the language server (only files of the workspace, not typeshed)
     */
    protected modelForUri(context: DocumentContext, uri: string): monaco.editor.ITextModel | undefined {
        return context.documents.getModel(uri);
    }
}
