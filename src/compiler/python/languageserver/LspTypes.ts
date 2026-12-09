/**
 * The parts of the language server protocol used by the python monaco providers.
 * See https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/
 */

export type LspPosition = { line: number, character: number };   // both 0-based

export type LspRange = { start: LspPosition, end: LspPosition };

export type LspLocation = { uri: string, range: LspRange };

export type LspTextEdit = { range: LspRange, newText: string };

export type LspMarkupContent = { kind: "markdown" | "plaintext", value: string };

export type LspDiagnostic = {
    range: LspRange,
    severity?: 1 | 2 | 3 | 4,   // error, warning, information, hint
    code?: string | number,
    source?: string,
    message: string,
    tags?: number[]             // 1: unnecessary, 2: deprecated
};

export type LspCompletionItem = {
    label: string,
    kind?: number,
    tags?: number[],
    detail?: string,
    documentation?: string | LspMarkupContent,
    sortText?: string,
    filterText?: string,
    insertText?: string,
    insertTextFormat?: 1 | 2,   // plain text, snippet
    textEdit?: LspTextEdit | { newText: string, insert: LspRange, replace: LspRange },
    additionalTextEdits?: LspTextEdit[],
    commitCharacters?: string[],
    data?: any
};

export type LspCompletionList = { isIncomplete: boolean, items: LspCompletionItem[] };

export type LspHover = { contents: LspMarkupContent | string | (string | { language: string, value: string })[], range?: LspRange };

export type LspParameterInformation = { label: string | [number, number], documentation?: string | LspMarkupContent };

export type LspSignatureInformation = {
    label: string,
    documentation?: string | LspMarkupContent,
    parameters?: LspParameterInformation[],
    activeParameter?: number
};

export type LspSignatureHelp = { signatures: LspSignatureInformation[], activeSignature?: number, activeParameter?: number };

export type LspDocumentHighlight = { range: LspRange, kind?: 1 | 2 | 3 };

export type LspWorkspaceEdit = {
    changes?: { [uri: string]: LspTextEdit[] },
    documentChanges?: ({ textDocument: { uri: string, version: number | null }, edits: LspTextEdit[] } | { kind: string })[]
};
