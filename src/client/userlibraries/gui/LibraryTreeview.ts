import { Treeview } from "../../../tools/components/treeview/Treeview";
import { FileTypeManager } from "../../../compiler/common/module/FileTypeManager";
import { JavaLibraryManager } from "../../../compiler/java/runtime/JavaLibraryManager";
import type { Main } from "../../main/Main";
import type { GUIFile } from "../../workspace/File";
import type { Workspace } from "../../workspace/Workspace";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";
import { UserLibrary } from "../UserLibrary";
import { UserLibrariesDialog } from "./UserLibrariesDialog";

type LibraryNodeKind = "folder" | "systemLibrary" | "userLibrary" | "libraryFolder" | "file" | "missing" | "info";

type LibraryNode = {
    key: string,
    parentKey?: string,
    kind: LibraryNodeKind,
    caption: string,
    library?: UserLibrary,
    /** system library id (kind systemLibrary, not for the standard library) */
    systemId?: string,
    /** version id of a user library (kinds userLibrary, missing) */
    versionId?: number,
    file?: GUIFile,
    order: number
}

/**
 * Libraries of the current workspace in the project explorer (toggle "Bibliotheken" above the file list).
 * Java: folder "Systembibliotheken" (standard library and the optional system libraries) and folder
 * "Benutzerbibliotheken"; Python: list of the user libraries. Below each user library its files, which open
 * read-only in the editor.
 */
export class LibraryTreeview {

    treeview: Treeview<LibraryNode, string>;
    #workspace?: Workspace;

    constructor(private main: Main, captionElement: HTMLElement) {
        // created outside of the accordion; ProjectExplorer swaps it in (TreeviewAccordion.replaceElement)
        let detachedDiv = document.createElement("div");
        this.treeview = new Treeview<LibraryNode, string>(detachedDiv, {
            captionLine: { enabled: true, element: captionElement },
            withSelection: true,
            selectMultiple: false,
            withFolders: true,
            isDragAndDropSource: false,
            buttonAddElements: false,
            buttonAddFolders: false,
            buttonFilter: true,
            buttonCollapseAll: true,
            withDeleteButtons: true,
            minHeight: 150,
            flexWeight: "1",
            keyExtractor: node => node.key,
            parentKeyExtractor: node => node.parentKey,
            readOnlyExtractor: () => this.#isReadOnly(),
            orderBy: "comparator",
            comparator: (a, b) => a.order - b.order
        });

        let openLibrariesDialog = () => {
            let workspace = this.main.getCurrentWorkspace();
            if (workspace) new UserLibrariesDialog(this.main, workspace).open();
        };
        let settingsButton = this.treeview.captionLineAddIconButton("img_add", "right", openLibrariesDialog, M.chooseLibrariesTooltip());
        settingsButton.setVisible(true);

        // added after the "+" button and therefore left of it (buttons are prepended)
        let helpButton = this.treeview.captionLineAddIconButton("img_help", "right",
            () => window.open("https://www.learnj.de/doku.php?id=ide:userlibraries:start", "_blank"),
            M.helpTooltip());
        helpButton.setVisible(true);

        // context menu of every entry
        this.treeview.deleteCallback = async (node: LibraryNode) => {
            await this.#remove(node);
            return false;   // render() rebuilds the tree
        };
        this.treeview.contextMenuProvider = () => [{ caption: M.chooseLibraries(), callback: openLibrariesDialog }];

        this.treeview.nodeClickedCallback = (node: LibraryNode) => {
            if (node?.kind == "file" && node.file) {
                this.main.projectExplorer.setFileActive(node.file);
            }
        };

        this.main.userLibraryManager.onChange(() => this.render());
    }

    render() {
        let workspace = this.main.getCurrentWorkspace();
        this.#workspace = workspace;
        this.treeview.clear();
        if (!workspace) {
            this.#add({ key: "info", kind: "info", caption: M.noWorkspace(), order: 0 });
            return;
        }

        let manager = this.main.userLibraryManager;
        let isJava = (workspace.settings?.language ?? "Java") == "Java";
        let order = 0;
        let userParent: string | undefined = undefined;

        if (isJava) {
            this.#add({ key: "system", kind: "folder", caption: M.systemLibraries(), order: order++ });
            this.#add({ key: "system/standard", parentKey: "system", kind: "systemLibrary", caption: M.standardLibrary(), order: order++ });
            let systemLibraries = workspace.getSystemLibraries(manager.currentLibraries.flatMap(l => l.systemLibraries));
            for (let id of systemLibraries) {
                let data = JavaLibraryManager.libraries.find(l => l.id == id);
                if (!data) continue;
                this.#add({ key: "system/" + id, parentKey: "system", kind: "systemLibrary", caption: data.identifier, systemId: id, order: order++ });
            }
            this.#add({ key: "user", kind: "folder", caption: M.userLibraries(), order: order++ });
            userParent = "user";
        }

        let libraries = manager.currentLibraries;
        if (libraries.length == 0 && manager.missingVersionIds.length == 0) {
            this.#add({ key: "user/none", parentKey: userParent, kind: "info", caption: M.noUserLibraries(), order: order++ });
        }

        for (let library of libraries) {
            let key = "lib" + library.versionId;
            let caption = M.versionCaption(library.name, library.version);
            if (library.isNewerVersionAvailable()) caption += " – " + M.newerVersionAvailable(library.info.latest_version!);
            this.#add({ key, parentKey: userParent, kind: "userLibrary", caption, library, versionId: library.versionId, order: order++ });

            for (let file of library.files) {
                this.#add({
                    key: key + "/" + file.id,
                    parentKey: file.parent_folder_id == null ? key : key + "/" + file.parent_folder_id,
                    kind: file.isFolder ? "libraryFolder" : "file",
                    caption: UserLibrary.displayName(file),
                    library, file, order: order++
                });
            }
        }

        for (let id of manager.missingVersionIds) {
            this.#add({ key: "missing" + id, parentKey: userParent, kind: "missing", caption: M.libraryNotAvailable(), versionId: id, order: order++ });
        }

        // library files are many: show them collapsed, except the libraries themselves
        for (let node of this.treeview.nodes) {
            let kind = node.externalObject?.kind;
            if (kind == "userLibrary" || kind == "libraryFolder") node.expandCollapseComponent?.setState("collapsed", true);
        }
    }

    #add(node: LibraryNode) {
        let isFolder = ["folder", "userLibrary", "libraryFolder"].indexOf(node.kind) >= 0;
        let iconClass: string | undefined = undefined;
        switch (node.kind) {
            case "file":
                iconClass = FileTypeManager.filenameToFileType(node.file!.name, this.main.getCurrentProgrammingLanguage()).iconclass;
                break;
            case "systemLibrary":
            case "userLibrary":
                iconClass = "img_library";
                break;
            case "missing":
                iconClass = "img_info-sign";
                break;
        }
        let treeNode = this.treeview.addNode(isFolder, node.caption, iconClass, node, node.parentKey);
        // only user libraries, optional system libraries and missing libraries can be removed from the workspace
        treeNode.deletable = node.kind == "userLibrary" || node.kind == "missing"
            || (node.kind == "systemLibrary" && node.systemId != null);
        // the two top level folders "Systembibliotheken" and "Benutzerbibliotheken"
        if (node.kind == "folder") treeNode.captionDiv.classList.add("jo_ul_treeSectionCaption");
    }

    #isReadOnly(): boolean {
        // students can't change the libraries of exam workspaces
        let user = this.main.user;
        let workspace = this.#workspace;
        let isStudent = !(user.is_teacher || user.is_admin || user.is_schooladmin);
        return !workspace || (isStudent && (workspace.pruefung_id != null || workspace.readonly));
    }

    async #remove(node: LibraryNode) {
        let workspace = this.#workspace;
        if (!workspace) return;
        try {
            if (node.kind == "systemLibrary") {
                workspace.settings.libraries = (workspace.settings.libraries ?? []).filter(id => id != node.systemId);
                workspace.saved = false;
                await this.main.networkManager.sendUpdatesAsync(true);
                if (this.main.getCurrentWorkspace() === workspace) {
                    this.main.userLibraryManager.activateForWorkspace(workspace);
                    this.main.getCompiler()?.triggerCompile();
                }
            } else {
                let versionId = node.versionId!;
                await this.main.userLibraryManager.setWorkspaceLibraries(workspace,
                    workspace.userLibraryVersionIds.filter(id => id != versionId));
            }
        } catch (e) {
            console.error(e);
        }
        this.render();
    }

    /**
     * Marks the node of a library file as selected (e.g. when the program pauses inside library code)
     */
    selectFile(file: GUIFile) {
        let node = this.treeview.nodes.find(n => n.externalObject?.file === file);
        if (!node) return;
        let parent = node.getParent();
        while (parent && !parent.isRootNode()) {
            parent.expandCollapseComponent?.setState("expanded", true);
            parent = parent.getParent();
        }
        this.treeview.selectElement(node.externalObject, false);
    }
}
