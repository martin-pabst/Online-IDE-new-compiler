import { IMain } from "../IMain.ts";
import * as monaco from 'monaco-editor'
import { ProgrammingLanguage } from "../programminglanguage/ProgrammingLanguage.ts";
import { ExpressionEditorRegistry } from "../debugger/visual/ExpressionEditorRegistry.ts";


export class BaseMonacoProvider {

    constructor(public language: ProgrammingLanguage){

    }

    protected findMainForModel(model: monaco.editor.ITextModel){
        // expression editor of the visual debugger
        let expressionEditorContext = ExpressionEditorRegistry.get(model);
        if (expressionEditorContext) return expressionEditorContext.main;

        let editor = monaco.editor.getEditors().find(e => e.getModel() == model);
        for(let main of this.language.mains){
            if(main.getMainEditor() == editor || main.getReplEditor() == editor){
                return main;
            }
        }
    }



}