/**
 * Test harness for JavaCompletionItemProvider: tests code completion without browser.
 *
 * complete(code) compiles the given Java code (with the cursor marked by §) exactly like the IDE does
 * while the user types, then calls JavaCompletionItemProvider.provideCompletionItems with a stub of IMain
 * and returns the suggestions. Usage see src/test/JavaCompletionItemProvider.test.ts and
 * documentation/claude-tasks/JavaCompletionItemProvider.md.
 */

// has to be imported before JavaCompiler, see CLAUDE.md
import "../compiler/common/interpreter/Interpreter";

import * as monaco from 'monaco-editor';
// monaco internals, used to insert snippets exactly like monaco's suggest controller
import { SnippetParser } from 'monaco-editor/editor/contrib/snippet/browser/snippetParser.js';
import { SnippetSession } from 'monaco-editor/editor/contrib/snippet/browser/snippetSession.js';
import { SettingDefaultValues, SettingKey, SettingsType } from "../client/settings/SettingsStore";
import type { IMain } from "../compiler/common/IMain";
import { ExpressionEditorRegistry } from "../compiler/common/debugger/visual/ExpressionEditorRegistry";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaLanguage } from "../compiler/java/JavaLanguage";
import { JavaCompiledModule } from "../compiler/java/module/JavaCompiledModule";
import { JavaCompletionItemProvider } from "../compiler/java/monacoproviders/JavaCompletionItemProvider";
import { JavaLibraryManager } from "../compiler/java/runtime/JavaLibraryManager";

export const CURSOR = "§";

export type CompletionOptions = {
    /**
     * Character typed right before completion was triggered. Default: the character left of the cursor
     * if it is one of the provider's trigger characters (that's what monaco does while typing),
     * otherwise completion is invoked explicitly (ctrl + space).
     * null: invoked explicitly regardless of character left of cursor
     */
    triggerCharacter?: string | null,
    settings?: Partial<SettingsType>,
    libraries?: string[],
    /**
     * file name (relevant for "class" snippet in nearly empty file)
     */
    fileName?: string,
    /**
     * Number of characters left of the cursor that the user typed after the last compilation.
     * The IDE compiles with a delay after each keystroke and the provider accepts a compilation that lags
     * one version behind, so in the IDE completion after typing "s." usually sees the compilation of "s".
     * Default: 0 (compilation is up to date)
     */
    notYetCompiled?: number,
    /**
     * Complete in the console (REPL) instead of the program editor
     */
    console?: boolean,
    /**
     * Complete in an expression field of the visual debugger (single expression, compiled like a console statement)
     */
    expressionEditor?: boolean
}

/**
 * Removes a leading empty line, trailing whitespace-only line and the common indentation of all
 * non-blank lines, so that test code may be written as indented template literal.
 */
export function dedent(text: string): string {
    let lines = text.replace(/\r\n/g, "\n").split("\n");
    if (lines.length > 1 && lines[0].trim() == "") lines.shift();
    if (lines.length > 1 && lines[lines.length - 1].trim() == "") lines.pop();
    let indentations = lines.filter(line => line.trim() != "").map(line => line.match(/^[ \t]*/)[0].length);
    let minIndentation = indentations.length > 0 ? Math.min(...indentations) : 0;
    return lines.map(line => line.substring(Math.min(minIndentation, line.match(/^[ \t]*/)[0].length))).join("\n");
}

/**
 * Compiles code like the IDE does (without main: no web worker, no error markers)
 */
export async function compile(code: string, libraries: string[] = [], fileName: string = "Test.java") {
    let file = new CompilerFile(fileName);
    file.setText(code);
    let compiler = new JavaCompiler();
    let libManager = new JavaLibraryManager();
    libManager.addLibraries(...libraries);
    libManager.addLibrariesToCompiler(compiler);
    compiler.setFiles([file]);
    await compiler.compileIfDirty();
    return { compiler, file, module: <JavaCompiledModule>compiler.findModuleByFile(file) };
}

/**
 * The IDE's editor indents with 3 spaces (see Editor.ts and File.ts), this matters when monaco inserts
 * multi-line snippets.
 */
export function createModelLikeIDE(code: string): monaco.editor.ITextModel {
    let model = monaco.editor.createModel(code);
    model.updateOptions({ tabSize: 3, insertSpaces: true });
    // a model without line break would get the platform's line separator
    model.setEOL(monaco.editor.EndOfLineSequence.LF);
    return model;
}

/**
 * Compiles code (cursor position marked with §, common indentation is removed by dedent) and returns
 * the completion items at cursor position.
 */
export async function complete(codeWithCursor: string, options: CompletionOptions = {}): Promise<CompletionResult> {
    codeWithCursor = dedent(codeWithCursor);
    let cursorIndex = codeWithCursor.indexOf(CURSOR);
    if (cursorIndex < 0 || codeWithCursor.indexOf(CURSOR, cursorIndex + 1) >= 0) {
        throw new Error(`Code has to contain exactly one cursor marker ${CURSOR}`);
    }
    let code = codeWithCursor.substring(0, cursorIndex) + codeWithCursor.substring(cursorIndex + 1);
    let linesBeforeCursor = codeWithCursor.substring(0, cursorIndex).split("\n");
    let position = new monaco.Position(linesBeforeCursor.length, linesBeforeCursor[linesBeforeCursor.length - 1].length + 1);

    let notYetCompiled = options.notYetCompiled ?? 0;
    let { compiler, module, file } = await compile(code.substring(0, cursorIndex - notYetCompiled) + code.substring(cursorIndex),
        options.libraries, options.fileName);
    if (notYetCompiled > 0) file.setText(code);

    let settings: SettingsType = Object.assign({}, SettingDefaultValues, options.settings);

    let main = <IMain><unknown>{
        getBottomDiv: () => undefined,
        getCurrentWorkspace: () => ({ getModuleForMonacoModel: () => module }),
        getCompiler: () => compiler,
        getSettings: () => ({ getValue: (key: SettingKey) => settings[key] })
    };

    let provider = getProvider();
    provider.main = main;

    let triggerCharacter = options.triggerCharacter;
    if (triggerCharacter === undefined) {
        let charLeftOfCursor = code.charAt(cursorIndex - 1);
        triggerCharacter = provider.triggerCharacters.indexOf(charLeftOfCursor) >= 0 ? charLeftOfCursor : null;
    }

    let context: monaco.languages.CompletionContext = triggerCharacter == null ?
        { triggerKind: monaco.languages.CompletionTriggerKind.Invoke } :
        { triggerKind: monaco.languages.CompletionTriggerKind.TriggerCharacter, triggerCharacter: triggerCharacter };

    let model = createModelLikeIDE(code);
    if (options.console) {
        // the provider recognizes the console by its model and takes the console's module from the repl
        main.getBottomDiv = () => <any>{ console: { editor: { getModel: () => model } } };
        main.getRepl = () => <any>{ compileForCodeAssistance: () => module, getCurrentModule: () => module };
    }
    if (options.expressionEditor) {
        ExpressionEditorRegistry.register(model, { main: main, compileForCodeAssistance: () => module });
    }
    try {
        let list = await provider.provideCompletionItems(model, position, context);
        return new CompletionResult(list?.suggestions, code, position);
    } finally {
        model.dispose();
    }
}

class TestableJavaCompletionItemProvider extends JavaCompletionItemProvider {
    main: IMain;

    protected findMainForModel(model: monaco.editor.ITextModel) {
        return this.main;
    }
}

let provider: TestableJavaCompletionItemProvider | undefined;

function getProvider(): TestableJavaCompletionItemProvider {
    // the constructor registers the provider at monaco, so create it only once per worker
    provider ??= new TestableJavaCompletionItemProvider(<JavaLanguage><unknown>{ monacoLanguageSelector: "completion-test", mains: [] });
    return provider;
}

export function labelOf(item: monaco.languages.CompletionItem): string {
    return typeof item.label == "string" ? item.label : item.label.label;
}

export class CompletionResult {

    /**
     * undefined if provider returned null/undefined (= no completion at all)
     */
    readonly items: monaco.languages.CompletionItem[] | undefined;

    constructor(items: monaco.languages.CompletionItem[] | undefined, private code: string, private position: monaco.IPosition) {
        this.items = items;
    }

    get labels(): string[] {
        return (this.items ?? []).map(labelOf);
    }

    /**
     * Approximation of monaco's filtering: items whose filterText (or label) starts with the text
     * between start of the item's range and the cursor (case-insensitive, leading whitespace ignored).
     */
    get visibleItems(): monaco.languages.CompletionItem[] {
        let line = this.code.split("\n")[this.position.lineNumber - 1];
        return (this.items ?? []).filter(item => {
            let range = item.range as monaco.IRange;
            let typed = range ? line.substring(Math.max(range.startColumn, 1) - 1, this.position.column - 1).trimStart() : "";
            return (item.filterText ?? labelOf(item)).toLowerCase().startsWith(typed.toLowerCase());
        });
    }

    get visibleLabels(): string[] {
        return this.visibleItems.map(labelOf);
    }

    /**
     * Item with given label, throws error if there is none or more than one.
     */
    item(label: string): monaco.languages.CompletionItem {
        let items = (this.items ?? []).filter(item => labelOf(item) == label);
        if (items.length != 1) throw new Error(`${items.length} completion items with label "${label}". ${this.summary()}`);
        return items[0];
    }

    /**
     * Documentation of the item with given label (the provider computes it lazily when monaco asks for it)
     */
    documentation(label: string): string | undefined {
        let item = getProvider().resolveCompletionItem(this.item(label));
        let documentation = item.documentation;
        return typeof documentation == "string" ? documentation : documentation?.value;
    }

    /**
     * Code after the user selected the item with given label. Inserts the item like monaco's suggest
     * controller does: replaces item.range, parses the snippet and adjusts its indentation to the
     * current line (with the IDE's indentation settings). Placeholders ${1:text} become text,
     * tab stops $1, $0 vanish.
     * Trailing whitespace is removed from all lines (monaco indents empty snippet lines), unless
     * keepTrailingWhitespace is true.
     */
    apply(label: string, keepTrailingWhitespace: boolean = false): string {
        let item = this.item(label);
        let model = createModelLikeIDE(this.code);
        try {
            let rules = item.insertTextRules ?? 0;
            let template = (rules & monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet) ?
                item.insertText : SnippetParser.escape(item.insertText);
            let snippet = new SnippetParser().parse(template, true, true);
            let range = model.validateRange(item.range as monaco.IRange);
            let adjustWhitespace = !(rules & monaco.languages.CompletionItemInsertTextRule.KeepWhitespace);
            SnippetSession.adjustWhitespace(model, range.getStartPosition(), adjustWhitespace, snippet);
            model.applyEdits([{ range: range, text: snippet.toString() }]);
            let code = model.getValue();
            return keepTrailingWhitespace ? code : code.replace(/[ \t]+$/gm, "");
        } finally {
            model.dispose();
        }
    }

    /**
     * Compact description for error messages and exploration
     */
    summary(visibleOnly: boolean = false, maxLabels: number = 30): string {
        if (!this.items) return "Provider returned no completion list.";
        let labels = visibleOnly ? this.visibleLabels : this.labels;
        return `${labels.length} ${visibleOnly ? "visible " : ""}items: ` + labels.slice(0, maxLabels).join(" | ") + (labels.length > maxLabels ? " | ..." : "");
    }
}

/**
 * Assertions with compact failure messages (only the missing/unexpected labels instead of hundreds of items).
 * visibleOnly: check against visibleLabels (approximation of monaco's filtering) instead of all labels
 */
export function expectCompletions(result: CompletionResult, expected: { contains?: string[], notContains?: string[], visibleOnly?: boolean }) {
    let labels = expected.visibleOnly ? result.visibleLabels : result.labels;
    let missing = (expected.contains ?? []).filter(label => labels.indexOf(label) < 0);
    let unexpected = (expected.notContains ?? []).filter(label => labels.indexOf(label) >= 0);
    let messages: string[] = [];
    if (missing.length > 0) messages.push("Missing: " + missing.join(" | "));
    if (unexpected.length > 0) messages.push("Unexpected: " + unexpected.join(" | "));
    if (messages.length > 0) {
        throw new Error(messages.join("\n") + "\n" + result.summary(expected.visibleOnly));
    }
}
