import * as monaco from 'monaco-editor';
import type { Dialog } from "../../client/main/gui/Dialog";
import type { Workspace } from "../../client/workspace/Workspace";
import type { DebuggerType } from "../common/debugger/Debugger";
import type { IMain } from "../common/IMain";
import type { ErrorMarker } from "../common/monacoproviders/ErrorMarker";
import type { Compiler } from "../common/Compiler";
import type { LibraryData, LibraryManager } from "../common/programminglanguage/LibraryManager";
import { ProgrammingLanguage } from "../common/programminglanguage/ProgrammingLanguage";
import { ProgrammingLanguageData } from "../common/programminglanguage/ProgrammingLanguageData";
import { EosCompiler } from "./EosCompiler";
import {
    EosCompletionItemProvider, EosDefinitionProvider, EosHoverProvider, EosReferenceProvider, EosRenameProvider, EosSignatureHelpProvider
} from "./monacoproviders/EosEditorProviders";
import { EosFormatter } from "./monacoproviders/EosFormatter";
import { EosSymbolMarker } from "./monacoproviders/EosSymbolMarker";
import { EosRepl } from "./repl/EosRepl";
import { getAllTypes } from "./types/EosClassTable";
import { getAllConstants, getAllFunctions } from "./types/EosConstants";

/** There are no libraries to choose. */
class EosLibraryManager implements LibraryManager {
    addLibrariesToCompiler(compiler: Compiler): void { }
    addLibraries(...libraryIds: string[]): void { }
    getLibrariesData(): LibraryData[] { return []; }
}

/**
 * EOS (Einfache objektorientierte Sprache), a language with German keywords for beginners: they draw geometric figures.
 * See documentation/claude-tasks/done/eos/eos.md.
 */
export class EosLanguage extends ProgrammingLanguage {

    static #instance: EosLanguage;

    #libraryManager: LibraryManager = new EosLibraryManager();

    private constructor() {
        const { name, fileEndingWithOutDot, monacoLanguageSelector } = ProgrammingLanguageData.EOS;
        super(name, fileEndingWithOutDot, monacoLanguageSelector);
        this.#registerLanguageAtMonacoEditor();

        new EosCompletionItemProvider(this);
        new EosSignatureHelpProvider(this);
        new EosHoverProvider(this);
        new EosDefinitionProvider(this);
        new EosReferenceProvider(this);
        new EosRenameProvider(this);
        new EosFormatter(this);
    }

    static getInstance(): EosLanguage {
        return EosLanguage.#instance ??= new EosLanguage();
    }

    registerMain(main: IMain, errorMarker: ErrorMarker) {
        const compiler = new EosCompiler(main, errorMarker);
        this.registerCompiler(main, compiler);
        this.registerRepl(main, new EosRepl(main, compiler));
        this.registerSettings(main, main.getSettings());
        new EosSymbolMarker(main);
    }

    #registerLanguageAtMonacoEditor() {
        monaco.languages.register({ id: this.monacoLanguageSelector, extensions: ['.eos'] });

        monaco.languages.setLanguageConfiguration(this.monacoLanguageSelector, {
            wordPattern: /-?\d+(\.\d+)?|[\p{L}_][\p{L}\p{N}_]*/gu,
            comments: { lineComment: '//', blockComment: ['{', '}'] },
            brackets: [['(', ')']],
            autoClosingPairs: [
                { open: '(', close: ')' },
                { open: '{', close: '}', notIn: ['string', 'comment'] },
                { open: "'", close: "'", notIn: ['string', 'comment'] },
                { open: '"', close: '"', notIn: ['string', 'comment'] }
            ],
            surroundingPairs: [{ open: '(', close: ')' }, { open: '{', close: '}' }, { open: "'", close: "'" }, { open: '"', close: '"' }],
            indentationRules: {
                // (lines which also contain the end of their block don't count)
                increaseIndentPattern: /^\s*(wiederhole|wenn|für|fuer|solange|methode|sonst)(?![\p{L}\p{N}_])(?!.*(\*(wiederhole|wenn|für|fuer|solange)|ende\s*$))/iu,
                decreaseIndentPattern: /^\s*(\*(wiederhole|wenn|für|fuer|solange)|ende|sonst)(?![\p{L}\p{N}_])/iu
            }
        });

        // Names with umlauts are recognized without umlauts, too.
        const names = (identifiers: string[]) => [...new Set(identifiers.flatMap(name => {
            const lowerCase = name.toLowerCase();
            return [lowerCase, lowerCase.replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss")];
        }))];

        monaco.languages.setMonarchTokensProvider(this.monacoLanguageSelector, {
            ignoreCase: true,
            unicode: true,

            controlKeywords: names(["wiederhole", "immer", "mal", "solange", "tue", "bis", "wenn", "dann", "sonst", "für", "return"]),
            keywords: ["methode", "ende", "var", "nicht", "und", "oder", "wahr", "falsch"],
            types: names(getAllTypes().map(t => t.identifier)),
            constants: names(getAllConstants().map(c => c.identifier)),
            functions: names(getAllFunctions().map(f => f.identifier)),

            tokenizer: {
                root: [
                    [/\*(wiederhole|wenn|für|fuer|solange)(?![\p{L}\p{N}_])/u, 'keyword.control'],
                    // members
                    [/(\.)([\p{L}_][\p{L}\p{N}_]*)(?=\s*\()/u, ['delimiter', 'method']],
                    [/(\.)([\p{L}_][\p{L}\p{N}_]*)/u, ['delimiter', 'identifier']],
                    [/[\p{L}_][\p{L}\p{N}_]*(?=\s*\()/u, {
                        cases: { '@controlKeywords': 'keyword.control', '@keywords': 'keyword', '@default': 'method' }
                    }],
                    [/[\p{L}_][\p{L}\p{N}_]*/u, {
                        cases: {
                            '@controlKeywords': 'keyword.control', '@keywords': 'keyword', '@types': 'type', '@constants': 'number',
                            '@default': 'identifier'
                        }
                    }],
                    [/\s+/, 'white'],
                    [/\/\/.*$/, 'comment'],
                    [/\{/, 'comment', '@comment'],
                    [/\d+(\.\d+)?(e[+-]?\d+)?/, 'number'],
                    [/'[^']*'|"[^"]*"/, 'string'],
                    [/'[^']*$|"[^"]*$/, 'string.invalid'],
                    [/[()]/, '@brackets'],
                    [/:=|<>|<=|>=|[=<>+\-*\/]/, 'operator'],
                    [/[;:,.]/, 'delimiter']
                ],
                comment: [
                    [/[^}]+/, 'comment'],
                    [/\}/, 'comment', '@pop']
                ]
            }
        });
    }

    async enable(main: IMain) {
        const bottomDiv = main.getBottomDiv();
        bottomDiv?.jUnitTab?.setVisible(false);
        bottomDiv?.disassemblerTab?.setVisible(false);
        main.getRightDiv()?.memoryTab?.setVisible(false);
        main.getRightDiv()?.setEosTabsVisible(true);
        main.getInterpreter().showTriangleAtProgramPointer = true;

        setTimeout(() => {
            const actionManager = main.getActionManager();
            for (const action of ["interpreter.stepInto", "interpreter.stepOut", "interpreter.restart"]) actionManager.setVisible(action, true);
            actionManager.setVisible("interpreter.startTests", false);
        }, 800);
    }

    disable(main: IMain) {
        main.getRightDiv()?.setEosTabsVisible(false);
    }

    beforeWorkspaceChange(main: IMain) {
    }

    getLibraryManager(): LibraryManager {
        return this.#libraryManager;
    }

    hasLibraries(): boolean {
        return false;
    }

    getDebuggerType(): DebuggerType {
        return "eos";
    }

    setupWorkspaceSettings(dialog: Dialog, main: IMain, languageSpecificDiv: HTMLDivElement, workspace: Workspace) {
    }

    retrieveWorkspaceSettings(main: IMain, languageSpecificDiv: HTMLDivElement, workspace: Workspace): boolean {
        return false;
    }
}
