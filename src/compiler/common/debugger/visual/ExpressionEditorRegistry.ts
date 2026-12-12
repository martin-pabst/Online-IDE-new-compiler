import type * as monaco from 'monaco-editor';
import type { IMain } from "../../IMain";

/**
 * Code assistance for an expression editor of the visual debugger
 */
export type ExpressionEditorContext = {
    main: IMain;
    /**
     * Compiles the editor's text in the context of the frame the visual debugger evaluates its expressions in, so that
     * code completion and signature help find up to date information (java: a JavaCompiledModule)
     */
    compileForCodeAssistance(text: string): any;
};

/**
 * Monaco models of the expression editors of the visual debugger (see ExpressionEditor). Monaco providers (e.g.
 * JavaCompletionItemProvider) look up models here which belong neither to a file nor to the console.
 */
export class ExpressionEditorRegistry {

    static #contexts: WeakMap<monaco.editor.ITextModel, ExpressionEditorContext> = new WeakMap();

    static register(model: monaco.editor.ITextModel, context: ExpressionEditorContext) {
        ExpressionEditorRegistry.#contexts.set(model, context);
    }

    static unregister(model: monaco.editor.ITextModel) {
        ExpressionEditorRegistry.#contexts.delete(model);
    }

    static get(model: monaco.editor.ITextModel): ExpressionEditorContext | undefined {
        return ExpressionEditorRegistry.#contexts.get(model);
    }
}
