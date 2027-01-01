import { Main } from "../../../client/main/Main";
import { GUIFile } from "../../../client/workspace/File";
import { Treeview, TreeviewContextMenuItem } from "../../../tools/components/treeview/Treeview";
import { TreeviewAccordion } from "../../../tools/components/treeview/TreeviewAccordion";
import { IMain } from "../IMain";
import { FileTypeManager } from "../module/FileTypeManager";
import { DebM } from "./DebuggerMessages";
import type { VisualDebugger } from "./visual/VisualDebugger";
import { VisualizableValue, visualizeMenuItems } from "./visual/VisualizableValue";
import type { Thread } from "../interpreter/Thread";

export type DebuggerType = "java" | "assembly" | "python" | "eos";

export abstract class Debugger {
    protected treeviewAccordion: TreeviewAccordion;

    protected fileTreeview: Treeview<GUIFile, number>;

    /**
     * visual debugger in the tab "Visualized" next to this view (java and python), see DebuggerTabs
     */
    visualDebugger?: VisualDebugger;

    #frameSelectionListeners: (() => void)[] = [];

    constructor(private debuggerDiv: HTMLDivElement, public main: IMain) {

        this.treeviewAccordion = new TreeviewAccordion(debuggerDiv, debuggerDiv.parentElement.parentElement);


    }

    /**
     * @param terminatedThread thread which has just ended: it isn't known to the scheduler any more, but its final state
     * shall be shown (assembly: registers and memory)
     */
    public abstract updateView(terminatedThread?: Thread): void;

    /**
     * listener is called when the user selects another frame in the call stack
     */
    public addFrameSelectionListener(listener: () => void) {
        this.#frameSelectionListeners.push(listener);
    }

    protected notifyFrameSelected() {
        this.#frameSelectionListeners.forEach(listener => listener());
    }

    /**
     * Context menu entries of a variable or watch expression which show its value in the visual debugger
     */
    protected visualizeMenuItems(value: VisualizableValue | undefined): TreeviewContextMenuItem<any, any>[] {
        return visualizeMenuItems(this.visualDebugger, value);
    }

    public remove(){
        this.treeviewAccordion.remove();
    }

    public hide() {
        this.debuggerDiv.style.display = "none";
        this.treeviewAccordion.hide();
        this.fileTreeview?.clear();
    }

    public show() {

        if (this.fileTreeview) {
            let currentWorkspace = this.main.getCurrentWorkspace();
            this.fileTreeview.clear();
            if (currentWorkspace) {
                let files = currentWorkspace.getFiles().slice();
                for (let file of files) {
                    if (currentWorkspace.isFileHidden(file)) continue;

                    this.fileTreeview.addNode(file.isFolder, file.name,
                        file.isFolder ? undefined : FileTypeManager.filenameToFileType(file.name, this.main.getCurrentProgrammingLanguage()).iconclass, file);

                }

                this.fileTreeview.sort();

            }

        }

        this.debuggerDiv.style.display = "block";
        this.treeviewAccordion.show();
    }

    protected initFileTreeview() {
        this.fileTreeview = new Treeview(this.treeviewAccordion, {
            captionLine: {
                enabled: true,
                text: DebM.files()
            },
            buttonAddElements: false,
            flexWeight: "1",
            withDeleteButtons: false,
            isDragAndDropSource: false,
            buttonAddFolders: false,
            withSelection: true,
            minHeight: 50,
            defaultIconClass: "img_file-java",
            comparator: (a, b) => {
                return a.name > b.name ? 1 : a.name < b.name ? -1 : 0;
            },
            keyExtractor: (file) => file.id,
            parentKeyExtractor: (file) => file.parent_folder_id,

            orderExtractor: (file) => file?.sorting_order || 0,
            orderSetter(file, order) {
                file.sorting_order = order;
            },
            orderBy: this.main.getSettings().getValue("explorer.fileOrder") as ("user-defined" | "comparator")
        });

        this.fileTreeview.nodeClickedCallback =
            (file: GUIFile) => {
                if (!file.isFolder) {
                    let editor = this.main.getMainEditor();

                    (<Main>this.main).projectExplorer.lastOpenFile?.saveViewState(editor);

                    editor.updateOptions({ readOnly: this.main.getCurrentWorkspace()?.readonly || file.isProtectedFromUser() });
                    editor.setModel(file.getMonacoModel());
                    file.restoreViewState(editor);
                }
            }

    }

}