import * as monaco from 'monaco-editor';
import { BaseMonacoProvider } from "../../common/monacoproviders/BaseMonacoProvider";
import type { ProgrammingLanguage } from "../../common/programminglanguage/ProgrammingLanguage";
import { formatEosProgram } from "./EosIndentation";

export class EosFormatter extends BaseMonacoProvider implements monaco.languages.DocumentFormattingEditProvider {

    constructor(language: ProgrammingLanguage) {
        super(language);
        monaco.languages.registerDocumentFormattingEditProvider(language.monacoLanguageSelector, this);
    }

    provideDocumentFormattingEdits(model: monaco.editor.ITextModel, options: monaco.languages.FormattingOptions): monaco.languages.TextEdit[] {
        const lines = model.getLinesContent();
        const formatted = formatEosProgram(lines, options.tabSize);
        return lines.flatMap((line, i) => line == formatted[i] ? [] : [{ range: new monaco.Range(i + 1, 1, i + 1, line.length + 1), text: formatted[i] }]);
    }
}
