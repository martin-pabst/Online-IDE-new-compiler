import { IMain } from "../IMain";
import { IPosition } from "../range/Position";
import { Range } from "../range/Range";
import * as monaco from 'monaco-editor'


export class EditorOpenerProvider implements monaco.editor.ICodeEditorOpener {

    constructor(private main: IMain) {
        monaco.editor.registerEditorOpener(this);
    }

    openCodeEditor(source: monaco.editor.ICodeEditor, resource: monaco.Uri, selectionOrPosition?: monaco.IRange | monaco.IPosition): boolean | Promise<boolean> {
        let editor = this.main.getMainEditor();


        let file = this.main.getCurrentWorkspace()?.getFiles().find(file => file.getMonacoModel()?.uri == resource);
        if (file?.isHiddenFromUser()) return true;     // true: monaco must not open it either
        let model = file?.getMonacoModel();

        // file of a user library (e.g. go to definition of a library class): shown read-only (ProjectExplorer)
        if (!model) {
            let libraryFiles: any[] = (<any>this.main).userLibraryManager?.getCurrentLibraryFiles() ?? [];
            let libraryFile = libraryFiles.find(f => f.hasMonacoModel() && f.getMonacoModel()?.uri == resource);
            if (libraryFile) {
                //@ts-ignore
                let position = selectionOrPosition?.startLineNumber ? Range.getStartPosition(<monaco.IRange>selectionOrPosition) : <IPosition>selectionOrPosition;
                this.main.showProgramPosition(libraryFile, position);
                return true;
            }
        }

        if (model) {
            editor.setModel(model);
            if(!selectionOrPosition) return false;

            //@ts-ignore
            let position = selectionOrPosition.startLineNumber ? Range.getStartPosition(<monaco.IRange>selectionOrPosition) : <IPosition>selectionOrPosition;

            editor.setPosition(<IPosition>position);
            editor.revealLineInCenterIfOutsideViewport((<IPosition>position).lineNumber);
            return true;
        }

        return false;

    }

}