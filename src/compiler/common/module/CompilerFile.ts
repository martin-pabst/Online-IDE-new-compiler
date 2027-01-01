import { FileTypeManager } from "./FileTypeManager";
import * as monaco from 'monaco-editor'

export type FileContentChangedListener = (changedfile: CompilerFile) => void;

export type FileStateToSave = { localVersion: number, unsavedChangesCounter: number };

export class CompilerFile {

    /**
     * filename == "" for test files
     */
    public name: string;

    
    private fileContentChangedListeners: FileContentChangedListener[] = [];
    
    private editorState: monaco.editor.ICodeEditorViewState | null = null;
    
    /*
    * monaco editor counts LanguageChangedListeners and issues ugly warnings in console if more than
    * 200, 300, ... are created. Unfortunately it creates one each time a monaco.editor.ITextModel is created.
    * To keep monaco.editor.ITextModel instance count low we instantiate it only when needed and dispose of it
    * when switching to another workspace. Meanwhile we store file text here:
    */
   private __textWhenMonacoModelAbsent: string = "";
   private lastSavedVersion: number = 0;
   protected localVersion: number = this.lastSavedVersion;
   // increased by setSaved(false): changes of data other than the text (name, submitted_date, ...)
   private unsavedChangesCounter: number = 0;


    constructor(name?: string) {
        this.name = name || "";
    }

    /**
     * true: the current user must not see the text of this file (read-protected file of a student's workspace, see
     * GUIFile). It is part of the program, but the GUI shows neither its text nor positions inside of it.
     */
    isHiddenFromUser(): boolean {
        return false;
    }

    /** true: the current user must not change this file (write- or read-protected file of a student's workspace) */
    isProtectedFromUser(): boolean {
        return false;
    }

    getText() {
        return this.__textWhenMonacoModelAbsent;
    }

    setText(text: string) {
        this.__textWhenMonacoModelAbsent = text;

        this.notifyListeners();
    }


    getLocalVersion(): number {
        return this.localVersion;
    }

    isSaved(): boolean {
        return this.lastSavedVersion == this.getLocalVersion();
    }

    setSaved(isSaved: boolean) {
        if (isSaved) {
            this.lastSavedVersion = this.getLocalVersion();
        } else {
            this.lastSavedVersion = -1;
            this.unsavedChangesCounter++;
        }
    }

    /**
     * Describes the state of the file when its data is sent to the server. After the server has answered,
     * pass it to setSavedIfUnchangedSince: changes made while the request was underway are not in the
     * request, so the file must stay unsaved then.
     */
    getStateToSave(): FileStateToSave {
        return { localVersion: this.getLocalVersion(), unsavedChangesCounter: this.unsavedChangesCounter };
    }

    /**
     * Marks the file as saved if neither its text (local version) nor other data (setSaved(false)) has changed
     * since getStateToSave was called.
     */
    setSavedIfUnchangedSince(state: FileStateToSave) {
        if (this.getLocalVersion() == state.localVersion && this.unsavedChangesCounter == state.unsavedChangesCounter) {
            this.setSaved(true);
        }
    }

    onFileContentChanged(listener: FileContentChangedListener) {
        this.fileContentChangedListeners.push(listener);
    }

    protected notifyListeners() {
        for (let listener of this.fileContentChangedListeners) {
            listener(this);
        }
    }

    saveViewState(editor: monaco.editor.IStandaloneCodeEditor) {
        this.editorState = editor.saveViewState();
    }

    restoreViewState(editor: monaco.editor.IStandaloneCodeEditor) {
        if (this.editorState) {
            try {
                editor.restoreViewState(this.editorState)
            } catch (e) {

            }
        };
        this.editorState = null;
    }



}