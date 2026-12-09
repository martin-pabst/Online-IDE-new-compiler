import * as monaco from 'monaco-editor'
import { BaseMonacoProvider } from '../../common/monacoproviders/BaseMonacoProvider';
import { ByAssemblyLanguage } from '../byassembly/ByAssemblyLanguage';
import { AssemblyLexer, AssemblyToken } from '../AssemblyLexer';
import { AssemblyTokenType } from '../AssemblyTokenType';
import type { IMain } from '../../common/IMain';

type LineInfo = {
    lineNumber: number;
    labelIdentifierAtLineBegin?: AssemblyToken;
    hasWordInstruction: boolean;
    labelColon?: AssemblyToken;
    tokenAfterColon?: AssemblyToken;
    parameters?: AssemblyToken[];
    commasBetweenParameters?: AssemblyToken[];
    maxIdentifierLengthInsideDirective?: number;
}

export class AssemblyFormatter extends BaseMonacoProvider
    implements monaco.languages.DocumentFormattingEditProvider,
    monaco.languages.OnTypeFormattingEditProvider {

    autoFormatTriggerCharacters: string[] = ['\n'];

    displayName?: string = "Assembly-Autoformat";

    tokens: AssemblyToken[];
    currentTokenIndex: number;
    currentToken: AssemblyToken;

    constructor(language: ByAssemblyLanguage) {
        super(language);

        monaco.languages.registerDocumentFormattingEditProvider(language.monacoLanguageSelector, this);
        monaco.languages.registerOnTypeFormattingEditProvider(language.monacoLanguageSelector, this);
    }

    configureEditor(main: IMain) {
        let editor = main.getMainEditor();
        editor.onKeyDown(event => {
            if (event.keyCode != monaco.KeyCode.Tab || event.ctrlKey || event.shiftKey ||
                event.altKey || event.metaKey) return;

            let model = editor.getModel();
            let selection = editor.getSelection();
            if (!model || model.getLanguageId() != this.language.monacoLanguageSelector ||
                !selection?.isEmpty() || selection.startColumn != 1) return;

            let settings = main.getSettings();
            if (settings.getValue("programmingLanguages.ByAssembly.autoIndentation") !== true) return;

            event.preventDefault();
            event.stopPropagation();

            let lineNumber = selection.startLineNumber;
            let line = model.getLineContent(lineNumber);
            let leadingWhitespaceLength = line.match(/^[ \t]*/)?.[0].length ?? 0;
            let indentLevel = this.getCommonIndentLevelFromText(
                model.getValue(monaco.editor.EndOfLinePreference.LF),
                settings.getValue("programmingLanguages.ByAssembly.maximumAutoIndentation")
            );
            let indentation = ' '.repeat(Math.max(0, indentLevel - 1));

            editor.executeEdits("assembly-auto-indentation", [{
                range: new monaco.Range(lineNumber, 1, lineNumber, leadingWhitespaceLength + 1),
                text: indentation,
                forceMoveMarkers: true
            }]);
            editor.setPosition({ lineNumber, column: indentLevel });
        });
    }

    provideOnTypeFormattingEdits(model: monaco.editor.ITextModel, position: monaco.Position, ch: string, options: monaco.languages.FormattingOptions, token: monaco.CancellationToken): monaco.languages.ProviderResult<monaco.languages.TextEdit[]> {
        let main = this.findMainForModel(model);
        if (!main || main.getSettings().getValue("programmingLanguages.ByAssembly.autoIndentation") !== true) {
            return [];
        }

        let edits: monaco.languages.TextEdit[] = this.format(model);

        return Promise.resolve(
            edits
        );

    }

    provideDocumentFormattingEdits(model: monaco.editor.ITextModel, options: monaco.languages.FormattingOptions, token: monaco.CancellationToken):
        monaco.languages.ProviderResult<monaco.languages.TextEdit[]> {

        let edits: monaco.languages.TextEdit[] = this.format(model);

        return Promise.resolve(
            edits
        );

    }

    format(model: monaco.editor.ITextModel): monaco.languages.TextEdit[] {

        let main = this.findMainForModel(model);
        if (!main) return [];

        return this.getFormattingEdits(
            model,
            main.getSettings().getValue("programmingLanguages.ByAssembly.maximumAutoIndentation")
        );
    }

    getFormattingEdits(model: monaco.editor.ITextModel, maximum?: string | number | boolean): monaco.languages.TextEdit[] {
        let edits: monaco.languages.TextEdit[] = [];

        let text = model.getValue(monaco.editor.EndOfLinePreference.LF);
        let tokenized = new AssemblyLexer().tokenize(text, new Set(), false);

        let lineInfos = this.generateLineInfos(tokenized.tokens);

        let commonIndentLevel = this.getCommonIndentLevel(lineInfos, maximum);

        for (let lineInfo of lineInfos) {
            let columnOffset = 0;
            if (lineInfo.labelIdentifierAtLineBegin) {
                let labelStartColumn = lineInfo.labelIdentifierAtLineBegin.range.startColumn;
                if(lineInfo.maxIdentifierLengthInsideDirective) {
                    let expectedLabelStartColumn = commonIndentLevel + 3;
                    let delta = expectedLabelStartColumn - labelStartColumn;
                    if (delta != 0) {
                        columnOffset += this.insertOrDeleteSpaces(model, edits, lineInfo.lineNumber, labelStartColumn, delta);
                    }
                } else {
                    let delta = 1 - labelStartColumn;
                    if (delta != 0) {
                        columnOffset += this.insertOrDeleteSpaces(model, edits, lineInfo.lineNumber, labelStartColumn, delta);
                    }
                }
            }

            if(lineInfo.maxIdentifierLengthInsideDirective && lineInfo.labelColon){
                let expectedColonColumn = 
                commonIndentLevel + 3 + lineInfo.maxIdentifierLengthInsideDirective;
                let delta = expectedColonColumn - (lineInfo.labelColon.range.startColumn + columnOffset);
                if(delta != 0) {
                    columnOffset += this.insertOrDeleteSpaces(model, edits, lineInfo.lineNumber, lineInfo.labelColon.range.startColumn, delta);
                }
            }

            if (lineInfo.tokenAfterColon) {
                let instructionStartColumn = lineInfo.tokenAfterColon.range.startColumn;
                if(lineInfo.maxIdentifierLengthInsideDirective) {
                    let expectedInstructionStartColumn = commonIndentLevel + 3 + lineInfo.maxIdentifierLengthInsideDirective + 3;
                    let delta = expectedInstructionStartColumn - (instructionStartColumn + columnOffset);
                    if (delta != 0) {
                        columnOffset += this.insertOrDeleteSpaces(model, edits, lineInfo.lineNumber, instructionStartColumn, delta);
                    }
                } else {
                    let minimumStartColumn = lineInfo.labelColon
                        ? lineInfo.labelColon.range.endColumn + columnOffset + 1
                        : 1;
                    let indentLevel = Math.max(commonIndentLevel, minimumStartColumn);
                    let delta = indentLevel - (instructionStartColumn + columnOffset);
                    if (delta != 0) {
                        columnOffset += this.insertOrDeleteSpaces(model, edits, lineInfo.lineNumber,
                            instructionStartColumn, delta);
                    }
                } 
            }
        }

        return edits;

    }

    getCommonIndentLevel(lineInfos: LineInfo[], maximum?: string | number | boolean): number {
        let maxIndentLevel = -1;
        let leftMostInstructionColumn = Number.MAX_SAFE_INTEGER;

        for (let lineInfo of lineInfos) {
            if(lineInfo.maxIdentifierLengthInsideDirective) continue;
            if (lineInfo.labelIdentifierAtLineBegin) {
                let il = (lineInfo.labelIdentifierAtLineBegin.range.endColumn - lineInfo.labelIdentifierAtLineBegin.range.startColumn) + 2; // add colon and one space
                if (il > maxIndentLevel) maxIndentLevel = il;
            } else if (lineInfo.tokenAfterColon) {
                let il = lineInfo.tokenAfterColon.range.startColumn;
                if (il < leftMostInstructionColumn) leftMostInstructionColumn = il;
            }
        }

        let indentLevel = maxIndentLevel != -1 ? maxIndentLevel + 1 : leftMostInstructionColumn;
        if (indentLevel == Number.MAX_SAFE_INTEGER) indentLevel = 3;
        if (typeof maximum === "number") indentLevel = Math.min(indentLevel, maximum);
        return indentLevel;
    }

    getCommonIndentLevelFromText(text: string, maximum?: string | number | boolean): number {
        let tokens = new AssemblyLexer().tokenize(text, new Set(), false).tokens;
        return this.getCommonIndentLevel(this.generateLineInfos(tokens), maximum);
    }

    insertOrDeleteSpaces(model: monaco.editor.ITextModel, edits: monaco.languages.TextEdit[],
        lineNumber: number, columnActual: number, delta: number) {
        if (delta == 0) return 0;   // nothing to do
        if (delta > 0) {
            edits.push({
                range: {
                    startLineNumber: lineNumber,
                    startColumn: columnActual,
                    endLineNumber: lineNumber,
                    endColumn: columnActual
                },
                text: ' '.repeat(delta)
            });
        } else {
            edits.push({
                range: {
                    startLineNumber: lineNumber,
                    startColumn: columnActual + delta,  // N.B.: delta is negative
                    endLineNumber: lineNumber,
                    endColumn: columnActual
                },
                text: ''
            });
        }

        return delta;
    }



    generateLineInfos(tokens: AssemblyToken[]): LineInfo[] {
        this.tokens = tokens;
        if (this.tokens.length == 0) return [];

        this.currentTokenIndex = 0;
        this.currentToken = this.tokens[0];

        let lineInfos = [];
        let currentLineInfo: LineInfo;

        let isInsideDirective = false;
        let maxLengthOfFieldIdentifierInsideDirective = 0;
        let lineInfosInsideDirective: LineInfo[] = [];

        let openCurlyBrackets: number = 0;

        while (!this.lastTokenReached()) {
            while (this.currentToken.type == AssemblyTokenType.whitespace || this.currentToken.type == AssemblyTokenType.lineBreak) {
                this.next();
            }

            switch (this.currentToken.type) {
                case AssemblyTokenType.comment:
                    this.readTillEndOfLineOrLeftCurlyBracket();
                    continue;
                case AssemblyTokenType.dot:
                    currentLineInfo = { lineNumber: this.currentToken.range.startLineNumber, tokenAfterColon: this.currentToken, hasWordInstruction: false };
                    lineInfos.push(currentLineInfo);
                    this.readTillEndOfLineOrLeftCurlyBracket();
                    continue;
                case AssemblyTokenType.identifier:
                case AssemblyTokenType.number:
                    if (isInsideDirective) {
                        currentLineInfo = { lineNumber: this.currentToken.range.startLineNumber, tokenAfterColon: this.currentToken, hasWordInstruction: false };
                        lineInfosInsideDirective.push(currentLineInfo);
                        lineInfos.push(currentLineInfo);
                        let lineNumber = currentLineInfo.lineNumber;

                        let fieldIdentifierLength = this.currentToken.value?.toString().length ?? 0;
                        if (fieldIdentifierLength > maxLengthOfFieldIdentifierInsideDirective) maxLengthOfFieldIdentifierInsideDirective = fieldIdentifierLength;

                        this.next();
                        this.skipWhitespaceWhileOnLine(lineNumber);
                        if (this.currentToken.range.endLineNumber != lineNumber) {
                            continue;
                        }

                        //@ts-ignore
                        if (this.currentToken.type == AssemblyTokenType.colon) {
                            currentLineInfo.labelIdentifierAtLineBegin = currentLineInfo.tokenAfterColon;
                            currentLineInfo.labelColon = this.currentToken;
                            this.next();
                            this.skipWhitespaceWhileOnLine(lineNumber);
                            if (this.currentToken.range.endLineNumber != lineNumber) {
                                continue;
                            }
                            currentLineInfo.tokenAfterColon = this.currentToken;
                        }
                        this.readTillEndOfLineOrRightCurlyBracket();

                    } else {
                        currentLineInfo = { lineNumber: this.currentToken.range.startLineNumber, tokenAfterColon: this.currentToken, hasWordInstruction: false };
                        lineInfos.push(currentLineInfo);
                        let lineNumber = currentLineInfo.lineNumber;
                        this.next();
                        this.skipWhitespaceWhileOnLine(lineNumber);
                        if (this.currentToken.range.endLineNumber != lineNumber) {
                            continue;
                        }
                        //@ts-ignore
                        if (this.currentToken.type == AssemblyTokenType.colon) {
                            currentLineInfo.labelIdentifierAtLineBegin = currentLineInfo.tokenAfterColon;
                            currentLineInfo.labelColon = this.currentToken;
                            this.next();
                            this.skipWhitespaceWhileOnLine(lineNumber);
                            currentLineInfo.tokenAfterColon = this.currentToken;
                            if(this.currentToken.text?.toLocaleLowerCase() == 'word'){
                                currentLineInfo.hasWordInstruction = true;
                            }
                        }
                        // We are now at the instruction identifier.
                        this.readTillEndOfLineOrLeftCurlyBracket();
                    }
                    continue;

                case AssemblyTokenType.leftCurlyBracket:
                    openCurlyBrackets++;
                    isInsideDirective = true;
                    maxLengthOfFieldIdentifierInsideDirective = 0;
                    this.next();
                    this.readTillEndOfLineOrRightCurlyBracket();
                    //@ts-ignore
                    if (this.currentToken.type == AssemblyTokenType.rightCurlyBracket) {
                        openCurlyBrackets--;
                        if (openCurlyBrackets == 0) {
                            isInsideDirective = false;
                            for (let lineInfo of lineInfosInsideDirective) {
                                lineInfo.maxIdentifierLengthInsideDirective = maxLengthOfFieldIdentifierInsideDirective;
                            }
                            lineInfosInsideDirective = [];
                        }
                    }
                    continue;
                case AssemblyTokenType.rightCurlyBracket:
                    if (openCurlyBrackets > 0) {
                        openCurlyBrackets--;
                        if (openCurlyBrackets == 0) {
                            isInsideDirective = false;
                            for (let lineInfo of lineInfosInsideDirective) {
                                lineInfo.maxIdentifierLengthInsideDirective = maxLengthOfFieldIdentifierInsideDirective;
                            }
                            lineInfosInsideDirective = [];
                        }
                    }
                    this.next();
                    this.readTillEndOfLineOrLeftCurlyBracket();
                    continue;
                default:
                    this.readTillEndOfLineOrLeftCurlyBracket();
                    continue;
            }

        }

        for (let lineInfo of lineInfosInsideDirective) {
            lineInfo.maxIdentifierLengthInsideDirective = maxLengthOfFieldIdentifierInsideDirective;
        }

        return lineInfos;
    }

    skipWhitespaceWhileOnLine(lineNumber: number) {
        while (this.currentToken.type == AssemblyTokenType.whitespace &&
            this.currentToken.range.endLineNumber == lineNumber) {
            this.next();
        }
    }

    readTillEndOfLineOrLeftCurlyBracket() {
        let lineNumber = this.currentToken.range.endLineNumber;
        do {
            this.next();
        } while (!this.lastTokenReached() && this.currentToken.range.startLineNumber == lineNumber && this.currentToken.type != AssemblyTokenType.leftCurlyBracket);
    }

    readTillEndOfLineOrRightCurlyBracket() {
        let lineNumber = this.currentToken.range.endLineNumber;
        do {
            this.next();
        } while (!this.lastTokenReached() && this.currentToken.range.startLineNumber == lineNumber && this.currentToken.type != AssemblyTokenType.rightCurlyBracket);
    }

    next() {
        if (this.currentTokenIndex < this.tokens.length - 1) {
            this.currentTokenIndex++;
            this.currentToken = this.tokens[this.currentTokenIndex];
        }
    }

    lastTokenReached(): boolean {
        return this.currentTokenIndex >= this.tokens.length - 1;
    }

}