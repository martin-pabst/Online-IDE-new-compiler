import * as monaco from 'monaco-editor';
import type { IMain } from "../../common/IMain";
import { ProgrammingLanguageData } from "../../common/programminglanguage/ProgrammingLanguageData";
import { Range, type IRange } from "../../common/range/Range";
import { EosModule } from "../EosModule";

/**
 * Highlights all usages of the symbol at the cursor's position and the method around it.
 */
export class EosSymbolMarker {

    #decorations?: monaco.editor.IEditorDecorationsCollection;

    constructor(private main: IMain) {
        main.getMainEditor()?.onDidChangeCursorPosition(event => this.#update(event.position));
    }

    #update(position: monaco.Position) {
        this.#decorations?.clear();
        this.#decorations = undefined;

        const editor = this.main.getMainEditor();
        const model = editor.getModel();
        if (model?.getLanguageId() != ProgrammingLanguageData.EOS.monacoLanguageSelector) return;
        const module = this.main.getCurrentWorkspace()?.getModuleForMonacoModel(model);
        if (!(module instanceof EosModule)) return;

        const decorations: monaco.editor.IModelDeltaDecoration[] = [];

        const symbol = module.findSymbolAtPosition(position)?.symbol;
        for (const { range } of symbol ? module.getUsagePositionsForSymbol(symbol) : []) {
            decorations.push({
                range, options: { inlineClassName: 'jo_revealSyntaxElement', overviewRuler: this.#ruler("editorIndentGuide.background", "editorIndentGuide.activeBackground") }
            });
        }

        const method: { range: IRange } | undefined = module.program?.methods.find(m => Range.containsPosition(m.range, position));
        if (method) {
            decorations.push({
                range: method.range, options: {
                    className: 'jo_highlightMethod', isWholeLine: true, zIndex: -100,
                    overviewRuler: this.#ruler('jo_highlightMethod', 'jo_highlightMethod'),
                    minimap: { color: { id: 'jo_highlightMethod' }, position: monaco.editor.MinimapPosition.Inline }
                }
            });
        }

        this.#decorations = editor.createDecorationsCollection(decorations);
    }

    #ruler(color: string, darkColor: string): monaco.editor.IModelDecorationOverviewRulerOptions {
        return { color: { id: color }, darkColor: { id: darkColor }, position: monaco.editor.OverviewRulerLane.Left };
    }
}
