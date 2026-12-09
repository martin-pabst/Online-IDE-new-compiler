import { GUIFile } from "../../../client/workspace/File";
import type { CompilerFile } from "../../common/module/CompilerFile";
import type { LspDiagnostic } from "./LspTypes";
import { PythonLanguageServer } from "./PythonLanguageServer";
import type * as monaco from 'monaco-editor';

type OpenDocument = { file: CompilerFile, path: string, uri: string, version: number, text: string };

/**
 * Keeps the python files of one IDE instance (PythonCompiler) open in the language server. Each instance gets
 * its own folder (file:///ide1/, file:///ide2/, ...), so that embedded IDEs on the same page don't interfere.
 */
export class PythonDocuments {

    static #nextInstance = 1;

    readonly rootUri: string;

    #documents: Map<CompilerFile, OpenDocument> = new Map();
    #uriToDocument: Map<string, OpenDocument> = new Map();

    constructor(private onDiagnostics: (file: CompilerFile, diagnostics: LspDiagnostic[]) => void) {
        this.rootUri = `file:///ide${PythonDocuments.#nextInstance++}/`;
    }

    get server(): PythonLanguageServer {
        return PythonLanguageServer.getInstance();
    }

    #toUri(path: string): string {
        return this.rootUri + path.split("/").map(segment => encodeURIComponent(segment)).join("/");
    }

    static #normalize(uri: string): string {
        try {
            return decodeURIComponent(uri);
        } catch (e) {
            return uri;
        }
    }

    /**
     * Opens the given files (and closes all others)
     */
    setFiles(files: { file: CompilerFile, path: string }[]) {
        const server = this.server;
        const wanted = new Map(files.map(f => [f.file, f.path]));

        for (const document of Array.from(this.#documents.values())) {
            if (wanted.get(document.file) !== document.path) {
                server.closeDocument(document.uri);
                this.#documents.delete(document.file);
                this.#uriToDocument.delete(PythonDocuments.#normalize(document.uri));
            }
        }

        for (const { file, path } of files) {
            if (this.#documents.has(file)) {
                this.sync(file);
                continue;
            }
            const document: OpenDocument = { file: file, path: path, uri: this.#toUri(path), version: 1, text: file.getText() };
            this.#documents.set(file, document);
            this.#uriToDocument.set(PythonDocuments.#normalize(document.uri), document);
            server.openDocument(document.uri, document.text, document.version, (diagnostics) => this.onDiagnostics(file, diagnostics));
        }
    }

    closeAll() {
        this.setFiles([]);
    }

    /**
     * Sends the file's current text to the language server if it changed
     */
    sync(file: CompilerFile) {
        const document = this.#documents.get(file);
        if (!document) return;
        const text = file.getText();
        if (text == document.text) return;
        document.text = text;
        document.version++;
        this.server.changeDocument(document.uri, text, document.version);
    }

    syncAll() {
        for (const file of this.#documents.keys()) this.sync(file);
    }

    getUri(file: CompilerFile): string | undefined {
        return this.#documents.get(file)?.uri;
    }

    getFile(uri: string): CompilerFile | undefined {
        return this.#uriToDocument.get(PythonDocuments.#normalize(uri))?.file;
    }

    findFileByModel(model: monaco.editor.ITextModel): CompilerFile | undefined {
        for (const file of this.#documents.keys()) {
            if (file instanceof GUIFile && file.hasMonacoModel() && file.getMonacoModel() == model) return file;
        }
        return undefined;
    }

    getModel(uri: string): monaco.editor.ITextModel | undefined {
        const file = this.getFile(uri);
        if (file instanceof GUIFile) return file.getMonacoModel();
        return undefined;
    }
}
