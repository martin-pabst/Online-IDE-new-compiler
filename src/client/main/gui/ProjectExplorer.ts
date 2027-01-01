import jQuery from 'jquery';
import { downloadFile } from "../../../tools/HtmlTools.js";
import { dateToString } from "../../../tools/StringTools.js";
import { ajaxAsync } from '../../communication/AjaxHelper.js';
import { ClassData, DuplicateWorkspaceResponse, FileData, GetWorkspacesRequest, GetWorkspacesResponse, Pruefung, UserData } from "../../communication/Data.js";
import { WorkspaceSounds } from "../../sounds/WorkspaceSounds.js";
import { SpritesheetData } from "../../spritemanager/SpritesheetData.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import { DistributeToStudentsDialog } from "./DistributeToStudentsDialog.js";
import { FileTypeManager } from '../../../compiler/common/module/FileTypeManager.js';
import { Helper } from "./Helper.js";
import { FileProtectionManager } from "./FileProtection.js";
import { FileProtectionMessages } from "./language/FileProtectionMessages.js";
import { TeacherExplorer } from './TeacherExplorer.js';
import { WorkspaceSettingsDialog } from "./WorkspaceSettingsDialog.js";
import { GUIFile } from '../../workspace/File.js';
import { WorkspaceExporter } from '../../workspace/WorkspaceImporterExporter.js';
import { SchedulerState } from "../../../compiler/common/interpreter/SchedulerState.js";
import { GuiMessages } from './language/GuiMessages.js';
import { ProjectExplorerMessages } from './language/GUILanguage.js';
import { TreeviewAccordion } from '../../../tools/components/treeview/TreeviewAccordion.js';
import { DragKind, Treeview, TreeviewContextMenuItem } from '../../../tools/components/treeview/Treeview.js';
import { IconButtonComponent } from '../../../tools/components/IconButtonComponent.js';
import { TreeviewNode } from '../../../tools/components/treeview/TreeviewNode.js';
import * as monaco from 'monaco-editor'

import '/assets/css/icons.css';
import '/assets/css/projectexplorer.css';
import { RepositoryExporter } from '../../workspace/RepositoryImporterExporter.js';
import { ProgrammingLanguageManager } from '../../../compiler/common/programminglanguage/ProgrammingLanguageManager.js';
import { ProgrammingLanguage } from '../../../compiler/common/programminglanguage/ProgrammingLanguage.js';
import { ProgrammingLanguageData } from '../../../compiler/common/programminglanguage/ProgrammingLanguageData.js';
import { ByArchitecture } from '../../../compiler/assembly/byassembly/ByArchitecture.js';
import { JavaSystemLibraries } from '../../../compiler/java/runtime/JavaSystemLibraries.js';
import { AccordionMessages } from '../../../tools/components/treeview/AccordionMessages.js';
import { LibraryTreeview } from "../../userlibraries/gui/LibraryTreeview.js";
import { PublishLibraryDialog } from "../../userlibraries/gui/PublishLibraryDialog.js";
import { UserLibraryMessages } from "../../userlibraries/language/UserLibraryMessages.js";
import { UserLibrary } from "../../userlibraries/UserLibrary.js";
import { GUIToggleButton } from "../../../tools/components/GUIToggleButton.js";


export class ProjectExplorer {

    accordion: TreeviewAccordion;
    fileTreeview: Treeview<GUIFile, number>;
    workspaceTreeview: Treeview<Workspace, number>;

    synchronizedButton: IconButtonComponent;

    /** shown instead of the file treeview when toggle "Bibliotheken" is checked */
    libraryTreeview: LibraryTreeview;
    #showingLibraries: boolean = false;
    #viewToggles: { files: GUIToggleButton, libraries: GUIToggleButton, container: HTMLElement }[] = [];
    #libraryFileBanner?: HTMLDivElement;

    fileProtectionManager: FileProtectionManager;

    constructor(private main: Main, private $projectexplorerDiv: JQuery<HTMLElement>) {
        this.fileProtectionManager = new FileProtectionManager(main);
    }

    initGUI() {

        this.accordion = new TreeviewAccordion(this.$projectexplorerDiv[0]);

        this.initFilelistPanel();

        this.initWorkspacelistPanel();

        this.libraryTreeview = new LibraryTreeview(this.main, this.#createViewToggle());

        if (!this.main.user.is_teacher) {
            this.accordion.onResize(true);
        }

        this.workspaceTreeview.addDragDropSource({ treeview: this.workspaceTreeview, dropInsertKind: "asElement", defaultDragKind: "move" })
        this.workspaceTreeview.addDragDropSource({ treeview: this.fileTreeview, dropInsertKind: "intoElement", defaultDragKind: "copy", dragKindWithShift: "move" });
        this.fileTreeview.addDragDropSource({ treeview: this.fileTreeview, dropInsertKind: "asElement", defaultDragKind: "move" })

    }

    initFilelistPanel() {

        this.fileTreeview = new Treeview(this.accordion, {
            captionLine: {
                enabled: true,
                // toggle files/libraries instead of the workspace's name
                element: this.#createViewToggle()
            },
            withSelection: true,
            selectMultiple: true,
            selectWholeFolders: true,
            withFolders: true,
            isDragAndDropSource: true,
            buttonAddElements: true,
            buttonAddFolders: true,
            buttonFilter: true,
            withDeleteButtons: true,
            confirmDelete: true,
            defaultIconClass: () => FileTypeManager.iconClassOfNewFile(this.main.getCurrentProgrammingLanguage()),
            buttonAddElementsCaption: ProjectExplorerMessages.newFile(),
            comparator: (a, b) => {
                return a.name > b.name ? 1 : a.name < b.name ? -1 : 0;
            },
            contextMenu: {
                messageNewNode: ProjectExplorerMessages.newFile(),
                messageRename: AccordionMessages.rename()
            },
            minHeight: 150,
            flexWeight: "1",
            keyExtractor: (file) => file.id,
            parentKeyExtractor: (file) => file.parent_folder_id,

            orderExtractor: (file) => file?.sorting_order || 0,
            orderSetter(file, order) {
                file.sorting_order = order;
            },
            orderBy: this.main.settings.getValue("explorer.fileOrder") as ("user-defined" | "comparator")
        })

        this.fileTreeview.newNodeCallback = async (name: string, node: TreeviewNode<GUIFile, number>) => {

            if (this.main.currentWorkspace == null) {
                if (this.fileTreeview.getCurrentlySelectedNodes().length > 0 && this.fileTreeview.getCurrentlySelectedNodes()[0].isFolder) {
                    alert(ProjectExplorerMessages.firstChooseWorkspaceBecauseFolderIsSelected());
                } else {
                    alert(ProjectExplorerMessages.firstChooseWorkspace());
                }
                return null;
            }

            let file = new GUIFile(this.main, name);
            file.isFolder = node.isFolder;
            let parentNode = node.getParent();
            if (!parentNode.isRootNode()) {
                file.parent_folder_id = parentNode.externalObject.id;
            }

            if (!node.isFolder) FileTypeManager.applyToNode(node, name, this.main.getCurrentProgrammingLanguage());

            this.main.getCurrentWorkspace().addFile(file);

            if (!file.isFolder) this.setFileActive(file);


            let success = this.main.user.is_testuser || await this.main.networkManager.sendCreateFile(file, this.main.currentWorkspace, this.main.workspacesOwnerId);
            if (!success) {
                this.fileTreeview.removeNodeAndItsFolderContents(node);
                this.setFileActive(null);
                return null;
            }

            this.fileProtectionManager.renderNode(node, file, this.main.getCurrentWorkspace());
            return file;
        }

        this.fileTreeview.renameCallback = async (file, newName, node) => {

            if (this.main.getCurrentWorkspace()?.isFileLocked(file)) {
                this.fileProtectionManager.alertLocked(file);
                return { correctedName: file.name, success: false };
            }

            if (newName.length > 80) {
                alert(GuiMessages.FilenameHasBeenTruncated(80));
                newName = newName.substring(0, 80);
            }

            file.name = newName;
            file.setSaved(false);
            if (!file.isFolder) {
                let fileType = file.isFolder ? undefined : FileTypeManager.filenameToFileType(newName, this.main.getCurrentProgrammingLanguage());
                FileTypeManager.applyToNode(node, newName, this.main.getCurrentProgrammingLanguage());
                monaco.editor.setModelLanguage(file.getMonacoModel(), fileType.language);
                this.main.editor?.updateInactiveFileNotice();
            }

            if (this.main.user.is_testuser) return { correctedName: newName, success: true };

            let resp: boolean = await this.main.networkManager.sendUpdatesAsync(true);

            return { correctedName: newName, success: resp }
        }

        this.fileTreeview.deleteCallback = async (file, node) => {

            if (this.main.getCurrentWorkspace()?.isFileLocked(file)) {
                this.fileProtectionManager.alertLocked(file);
                return false;
            }

            let filesToDelete: GUIFile[] = [file];
            if (file.isFolder) {
                filesToDelete = filesToDelete.concat(file.getFolderContentsRecursively(this.fileTreeview.getAllExternalObjects()));
                if (filesToDelete.length > 1) {
                    if (!confirm(ProjectExplorerMessages.confirmDeleteFileFolderRecursively(filesToDelete.length)))
                        return false;
                }
            }


            let success = this.main.user.is_testuser || await this.main.networkManager.sendDeleteWorkspaceOrFileAsync("file", filesToDelete.map(f => f.id));

            if (success) {
                for (let f of filesToDelete) {
                    this.main.getCurrentWorkspace().removeFile(f);
                }

                this.main.getCompiler()?.triggerCompile();

                if (node.hasFocus) {
                    this.setFileActive(this.main.getCurrentWorkspace().getFirstVisibleFile() ?? null);
                }
            }

            return success;

        }

        this.fileTreeview.contextMenuProvider = (file, node) => {
            let cmiList: TreeviewContextMenuItem<GUIFile, number>[] = [];

            cmiList.push(
                {
                    caption: ProjectExplorerMessages.duplicate(),
                    callback: async (file, treeviewNode) => {

                        let oldFile: GUIFile = file;
                        let newFile: GUIFile = new GUIFile(this.main, oldFile.name + " - " + ProjectExplorerMessages.copy(), oldFile.getText());
                        newFile.remote_version = oldFile.remote_version;
                        // students get an unprotected copy
                        if (!this.main.isStudent()) newFile.protection = oldFile.protection;

                        let workspace = this.main.getCurrentWorkspace();
                        workspace.addFile(newFile);

                        let success = await this.main.networkManager.sendCreateFile(newFile, workspace, this.main.workspacesOwnerId);

                        if (success) {
                            let newNode = this.fileTreeview.addNode(false, newFile.name, undefined,
                                newFile, treeviewNode.parentKey);
                            FileTypeManager.applyToNode(newNode, newFile.name, this.main.getCurrentProgrammingLanguage());
                            this.fileProtectionManager.renderNode(newNode, newFile, workspace);
                            this.setFileActive(newFile);
                            newNode.renameNode();
                        }
                    }
                },
                {
                    caption: ProjectExplorerMessages.exportAsFile(),
                    callback: async (file, treeviewNode) => {

                        downloadFile(file.getText(), file.name);

                    }
                },
            );


            if (!this.main.isStudent()) {
                if (!file.isFolder && this.main.workspacesOwnerId == this.main.user.id) {
                    cmiList.push({
                        caption: FileProtectionMessages.transferToCopies(),
                        callback: () => { this.fileProtectionManager.transferToCopies(file) }
                    });
                }
            } else if (!file.isProtectedFromUser()) {

                if (file.submitted_date == null) {
                    cmiList.push({
                        caption: ProjectExplorerMessages.markAsAssignment(),
                        callback: (file1, treeviewNode) => {
                            file.submitted_date = dateToString(new Date());
                            file.setSaved(false);
                            this.main.networkManager.sendUpdatesAsync(true);
                            this.renderHomeworkButton(file);
                        }
                    });
                } else {
                    cmiList.push({
                        caption: ProjectExplorerMessages.removeAssignmentLabel(),
                        callback: (file1, treevewNode) => {
                            file.submitted_date = null;
                            file.setSaved(false);
                            this.main.networkManager.sendUpdatesAsync(true);
                            this.renderHomeworkButton(file);
                        }
                    });
                }

            }

            return cmiList;

        }


        this.fileTreeview.nodeClickedCallback =
            (file: GUIFile) => {
                if (!file.isFolder) {
                    this.setFileActive(file, false);
                    this.main.getBottomDiv()?.errorManager?.moveCurrentFileToTop();
                    if (this.main.currentWorkspace.settings?.language == ProgrammingLanguageData.ByAssembly.name) {
                        this.main.getCompiler().forceRecompilation();
                    }
                }
            }


        this.fileTreeview.dropEventCallback =
            async (sourceTreeview, destinationNode, destinationChildIndex, dragKind) => {
                if (sourceTreeview != this.fileTreeview || !destinationNode.isFolder) return;
                let sourceNodes = sourceTreeview.getCurrentlySelectedNodes();
                switch (dragKind) {
                    case "move":
                        let new_parent_folder_id = destinationNode.ownKey;
                        sourceNodes = this.fileTreeview.reduceNodesToMove(sourceNodes);
                        let lockedFile = sourceNodes.map(node => node.externalObject).find(file =>
                            (file.parent_folder_id ?? null) != new_parent_folder_id && this.main.getCurrentWorkspace()?.isFileLocked(file));
                        if (lockedFile) {
                            this.fileProtectionManager.alertLocked(lockedFile);
                            return;
                        }
                        for (let node of sourceNodes) {
                            let file = node.externalObject;
                            // students may change the order of protected files, which is sent separately
                            if (this.main.getCurrentWorkspace()?.isFileLocked(file)) continue;
                            file.parent_folder_id = new_parent_folder_id;
                            file.setSaved(false);
                        }
                        if (await this.main.networkManager.sendUpdatesAsync(true)) {
                            destinationNode.insertNodes(destinationChildIndex, sourceNodes);
                            destinationNode.reorder();
                        }
                        break;
                    case "copy":
                        // Not yet implemented!
                        break;
                }

            }

        this.fileTreeview.orderChangedCallback = async (nodesWithNewOrder) => {
            // we don't await response to increase gui responsiveness
            // damage due to failed request would be low
            this.main.networkManager.sendUpdateFileOrder(nodesWithNewOrder.map(node => node.externalObject));
            return true;
        }


        this.synchronizedButton = this.fileTreeview.captionLineAddIconButton("img_open-change", "right",
            () => {
                this.main.getCurrentWorkspace().synchronizeWithRepository();
            },
            ProjectExplorerMessages.synchronizeWorkspaceWithRepository()
        )

        this.synchronizedButton.setVisible(false);

    }

    renderHomeworkButton(file: GUIFile) {

        let node = this.fileTreeview.findNodeByElement(file);
        if (!node) return;

        let homeworkButton = node.getIconButtonByTag("Homework");
        if (!homeworkButton) {
            homeworkButton = node.addIconButton("img_homework", undefined, "", true);
            homeworkButton.tag = "Homework";
        }

        let klass: string = null;
        let title: string = "";
        if (file.submitted_date != null) {
            klass = "img_homework";
            title = ProjectExplorerMessages.labeledAsAssignment() + ": " + file.submitted_date
            if (file.text_before_revision) {
                klass = "img_homework-corrected";
                title = ProjectExplorerMessages.assignmentIsCorrected();
            }
        }

        if (klass) {
            homeworkButton.iconClass = klass;
            homeworkButton.title = title;
            homeworkButton.setVisible(true);
        } else {
            homeworkButton.setVisible(false);
        }

    }


    /**
     * Initializes the workspace treeview in the project explorer.
     */
    initWorkspacelistPanel() {

        let addElementsOptions = () => {
            let programmingLanguageSelection = ProgrammingLanguageManager.getInstance().getLanguagesSelection(this.main, false);
            return programmingLanguageSelection.length > 1 ? programmingLanguageSelection.map(lang => {
                return { object: lang, caption: lang.getTranslatedName(), iconClass: lang.getWorkspaceCssClass(false) };
            }) : [];
        };

        this.workspaceTreeview = new Treeview(this.accordion, {
            captionLine: {
                enabled: true,
                text: ProjectExplorerMessages.WORKSPACES()
            },
            withSelection: true,
            withFolders: true,
            selectMultiple: true,
            isDragAndDropSource: true,
            withDeleteButtons: true,
            confirmDelete: true,
            buttonAddElements: true,
            buttonAddElementsCaption: ProjectExplorerMessages.newWorkspace() + "...",
            addElementsOptions: addElementsOptions,
            buttonAddFolders: true,
            buttonFilter: true,
            minHeight: 150,
            flexWeight: "1",
            // without chosen language the new workspace is a Java workspace, see newNodeCallback
            defaultIconClass: (language?: ProgrammingLanguage) => language?.getWorkspaceCssClass(false)
                ?? ProgrammingLanguageData.Java.workspaceCssClass(false),
            comparator: (a, b) => {
                return a.name > b.name ? 1 : a.name < b.name ? -1 : 0;
            },
            keyExtractor: workspace => workspace.id,
            parentKeyExtractor: workspace => workspace.parent_folder_id,
            readOnlyExtractor: (workspace) => workspace.readonly || workspace.pruefung_id != null,

            orderBy: this.main.settings.getValue("explorer.workspaceOrder") as ("user-defined" | "comparator"),
            orderExtractor: workspace => workspace.sorting_order,
            orderSetter: (workspace, order) => workspace.sorting_order = order
        })

        this.workspaceTreeview.newNodeCallback = async (name, node, language: ProgrammingLanguage) => {
            let owner_id: number = this.main.user.id;
            if (this.main.workspacesOwnerId != null) {
                owner_id = this.main.workspacesOwnerId;
            }

            let w: Workspace = new Workspace(name, this.main, owner_id);
            w.isFolder = node.isFolder;
            w.parent_folder_id = node.getParent().externalObject?.id ?? null;
            if (language) {
                w.settings.language = language.name;
                if (language.name == ProgrammingLanguageData.ByAssembly.name) {
                    let defaultArchitecture = <string>this.main.getSettings().getValue("programmingLanguages.ByAssembly.defaultArchitecture");
                    w.settings.assemblyArchitecture = defaultArchitecture ?? ByArchitecture.getArchitectures()[0].identifier;
                }
            } else {
                w.settings.language = "Java";
            }
            if (!w.isFolder && w.settings.language == ProgrammingLanguageData.Java.name) {
                let defaultLibraries = <string[]>this.main.getSettings().getValue("compiler.defaultLibraries") ?? [];
                w.settings.libraries = JavaSystemLibraries.map(library => library.id).filter(id => defaultLibraries.includes(id));
            }
            this.main.workspaceList.push(w);
            if (!node.isFolder) node.iconClass = w.getIconClass();

            let success = this.main.user.is_testuser || await this.main.networkManager.sendCreateWorkspace(w, this.main.workspacesOwnerId);
            if (success) {
                if (!node.isFolder) {
                    this.fileTreeview.addElementsButton.setVisible(true);
                    this.fileTreeview.addFolderButton.setVisible(true);
                    this.setWorkspaceActive(w);
                    w.renderSynchronizeButton(node);
                }
                return w;
            }

            return undefined;

        }

        this.workspaceTreeview.renameCallback = async (workspace, newName, node) => {
            newName = newName.substring(0, 80);
            workspace.name = newName;
            workspace.saved = false;

            if (this.main.user.is_testuser) return { correctedName: newName, success: true };

            let success = await this.main.networkManager.sendUpdatesAsync();
            return { correctedName: newName, success: success }
        }

        this.workspaceTreeview.deleteCallback = async (workspace) => {

            let workspacesToDelete: Workspace[] = [workspace];
            if (workspace.isFolder) {
                workspacesToDelete = workspacesToDelete.concat(workspace.getFolderContentsRecursively(this.workspaceTreeview.getAllExternalObjects()));
                if (workspacesToDelete.length > 1) {
                    if (!confirm(ProjectExplorerMessages.confirmDeleteWorkspaceFolderRecursively(workspacesToDelete.length)))
                        return false;
                }
            }

            let success = this.main.user.is_testuser || await this.main.networkManager
                .sendDeleteWorkspaceOrFileAsync("workspace", workspacesToDelete.map(w => w.id));
            if (success) {
                for (let ws of workspacesToDelete) {
                    this.main.removeWorkspace(ws);
                }

                if (this.main.workspaceList.indexOf(this.main.currentWorkspace) < 0) {
                    this.setWorkspaceActive(null);
                }

            }
            return success;
        }

        this.workspaceTreeview.nodeClickedCallback = async (workspace) => {
            if (workspace != null && !workspace.isFolder) {
                // TODO: necessary?
                // this.main.networkManager.sendUpdatesAsync();
                this.setWorkspaceActive(workspace, false, false);
                this.fileTreeview.addElementsButton.setVisible(true);
                this.fileTreeview.addFolderButton.setVisible(true);
            }
        }

        this.workspaceTreeview.dropEventCallback = (sourceTreeview, destinationNode, destinationChildIndex, dragKind) => {
            if (sourceTreeview == this.workspaceTreeview) {
                this.moveOrCopyWorkspaces(this.workspaceTreeview.getOrderedListOfCurrentlySelectedNodes(), destinationNode, destinationChildIndex, dragKind);
            } else if (sourceTreeview == this.fileTreeview) {
                this.moveOrCopyFilesToOtherWorkspaces(this.fileTreeview.getOrderedListOfCurrentlySelectedNodes(), destinationNode, dragKind);
            }
        }

        this.workspaceTreeview.contextMenuProvider =
            (workspace, node) => {

                let mousePointer = window.PointerEvent ? "pointer" : "mouse";

                let cmiList: TreeviewContextMenuItem<Workspace, number>[] = [];

                if (workspace.readonly) return cmiList;

                cmiList.push(
                    {
                        caption: ProjectExplorerMessages.newWorkspace() + "...",
                        callback: () => {
                            // folder: new workspace becomes its first child; workspace: new workspace is placed below it
                            this.workspaceTreeview.addNewNode(false, node);
                        }
                    });

                if (node.isFolder) {
                    cmiList.push(
                        // {
                        //     caption: ProjectExplorerMessages.importWorkspace() + "...",
                        //     callback: () => {
                        //         new ImportWorkspaceGUI(<Main>this.main).show();
                        //     }
                        // },
                        {
                            caption: ProjectExplorerMessages.exportFolder(),
                            callback: async () => {
                                let name: string = workspace.name.replace(/\//g, "_");
                                downloadFile(await WorkspaceExporter.exportFolder(workspace, this.workspaceTreeview), name + ".json");
                                WorkspaceExporter.reportNotExported();
                            }
                        }
                    );
                } else {
                    cmiList.push(
                        {
                            caption: ProjectExplorerMessages.duplicate(),
                            callback: async () => {
                                await this.main.networkManager.sendUpdatesAsync();
                                let response: DuplicateWorkspaceResponse = await this.main.networkManager.sendDuplicateWorkspace(workspace);

                                if (response.message == null && response.workspace != null) {
                                    let newWorkspace: Workspace = Workspace.restoreFromData(response.workspace, this.main);

                                    this.main.rightDiv.classDiagram.duplicateSerializedClassDiagram(workspace.id, newWorkspace.id);

                                    this.main.workspaceList.push(newWorkspace);

                                    let newNode = this.workspaceTreeview.addNode(false, newWorkspace.name, node.iconClass, newWorkspace, node.getParent()?.ownKey ?? null);
                                    await this.workspaceTreeview.moveNodeBelow(newNode, node);

                                } else if (response.message != null) {
                                    alert(response.message);
                                }
                            }
                        },
                        {
                            caption: ProjectExplorerMessages.exportToFile(),
                            callback: async () => {
                                let name: string = workspace.name.replace(/\//g, "_");
                                downloadFile(await WorkspaceExporter.exportWorkspace(workspace), name + ".json");
                                WorkspaceExporter.reportNotExported();
                            }
                        }
                    );

                    if (this.main.user.is_teacher && this.main.teacherExplorer.classPanel.size(true) > 0) {
                        cmiList.push({ caption: '-', callback: () => { } });

                        cmiList.push(
                            {
                                caption: ProjectExplorerMessages.distributeToClass() + "...",
                                callback: () => { },
                                subMenu: this.main.teacherExplorer.classPanel.nodes
                                    .filter(node => !node.isRootNode()).map((classNode) => {
                                        let classData = <ClassData>classNode.externalObject;
                                        return {
                                            caption: classData.name,
                                            callback: () => {

                                                this.main.networkManager.sendDistributeWorkspace(workspace, classData, null, (error: string) => {
                                                    if (error == null) {
                                                        let networkManager = this.main.networkManager;
                                                        let dt = networkManager.updateFrequencyInSeconds * networkManager.forcedUpdateEvery;
                                                        alert(ProjectExplorerMessages.workspaceDistributed(workspace.name, classData.name));
                                                    } else {
                                                        alert(error);
                                                    }
                                                });

                                            }
                                        }
                                    })
                            },
                            {
                                caption: ProjectExplorerMessages.distributeToStudents(),
                                callback: () => {
                                    let classes: ClassData[] = <any>this.main.teacherExplorer.classPanel.getAllExternalObjects();
                                    new DistributeToStudentsDialog(classes, workspace, this.main);
                                }
                            }
                        );
                    }

                    if (this.main.repositoryOn && this.main.workspacesOwnerId == this.main.user.id
                        && (workspace.mayUseRepository() || workspace.repository_id != null)) {
                        cmiList.push({ caption: '-', callback: () => { } });
                        if (workspace.repository_id == null) {
                            cmiList.push({
                                caption: ProjectExplorerMessages.createRepository(),
                                callback: () => {
                                    this.main.repositoryCreateManager.show(workspace);
                                }
                            });
                        } else {
                            if (workspace.mayUseRepository()) {
                                cmiList.push({
                                    caption: ProjectExplorerMessages.synchronizeWorkspaceWithRepository(),
                                    callback: () => {
                                        workspace.synchronizeWithRepository();
                                    }
                                });
                            }
                            cmiList.push(
                                {
                                    caption: ProjectExplorerMessages.exportRepository(),
                                    callback: async () => {
                                        let name: string = "Repository " + workspace.name.replace(/\//g, "_");
                                        downloadFile(await RepositoryExporter.exportRepository(workspace.repository_id, workspace.id), name + ".json")
                                    }
                                },
                                {
                                    caption: ProjectExplorerMessages.detachFromRepository(),
                                    color: "#ff8080",
                                    callback: async () => {
                                        workspace.repository_id = null;
                                        workspace.saved = false;
                                        await this.main.networkManager.sendUpdatesAsync(true);
                                        node.iconClass = workspace.getIconClass();
                                        workspace.renderSynchronizeButton(node);
                                    }
                                });
                        }
                    }

                    if (this.main.workspacesOwnerId == this.main.user.id) {
                        cmiList.push({ caption: '-', callback: () => { } });
                        cmiList.push({
                            // (the dialog itself asks the server whether the workspace has been published already)
                            caption: this.main.userLibraryManager.getOwnLibraryOfWorkspace(workspace)
                                ? UserLibraryMessages.updateLibrary() : UserLibraryMessages.publishAsLibrary(),
                            callback: () => {
                                if (workspace.hasHiddenFiles()) {
                                    alert(FileProtectionMessages.cantPublishHiddenFiles());
                                    return;
                                }
                                new PublishLibraryDialog(this.main, workspace).open();
                            }
                        });
                    }

                    cmiList.push({ caption: '-', callback: () => { } });

                    cmiList.push({
                        caption: ProjectExplorerMessages.settings() + "...",
                        callback: async (ws, node) => {
                            await new WorkspaceSettingsDialog(workspace, this.main).open();
                            node.iconClass = workspace.getIconClass();
                        }
                    })

                }

                return cmiList;
            }

        this.workspaceTreeview.orderChangedCallback = async (nodesWithNewOrder) => {
            // we don't await response to increase gui responsiveness
            // damage due tu failed request would be low.
            this.main.networkManager.sendUpdateWorkspaceOrder(nodesWithNewOrder.map(node => node.externalObject));
            return true;
        }

    }

    async moveOrCopyFilesToOtherWorkspaces(filesToMoveOrCopy: TreeviewNode<GUIFile, number>[], destinationWorkspaceNode: TreeviewNode<Workspace, number>, dragKind: DragKind) {
        if (destinationWorkspaceNode.isFolder) {
            alert(GuiMessages.cantMoveFilesToWorkspaceFolder());
            return;
        }

        let destinationWorkspace = destinationWorkspaceNode.externalObject;
        let sourceWorkspace = this.main.getCurrentWorkspace();

        if (sourceWorkspace == destinationWorkspace) return;

        switch (dragKind) {
            case "move":
                let lockedNode = filesToMoveOrCopy.find(node => sourceWorkspace.isFileLocked(node.externalObject));
                if (lockedNode) {
                    this.fileProtectionManager.alertLocked(lockedNode.externalObject);
                    return;
                }

                let fileIds = filesToMoveOrCopy.map(node => node.externalObject.id);

                for (let fileNode of filesToMoveOrCopy) {
                    let file = fileNode.externalObject;

                    if (fileIds.indexOf(file.parent_folder_id) < 0) {
                        file.parent_folder_id = null;
                    }

                    file.sorting_order = 10000;

                    let success = this.main.user.is_testuser || await this.main.networkManager.moveFile(file.id, destinationWorkspace.id);
                    if (success) {
                        sourceWorkspace.removeFile(file);
                        destinationWorkspace.addFile(file);
                        this.fileTreeview.removeNodeAndItsFolderContents(fileNode);
                    }
                }
                break;
            case "copy":
                // filesToMoveOrCopy are already ordered "parents first"
                let oldIdToNewIdMap: Map<number, number> = new Map();

                for (let fileNode of filesToMoveOrCopy) {
                    let file = fileNode.externalObject;
                    let oldFileId = file.id;

                    let newParentId = oldIdToNewIdMap.get(file.parent_folder_id) || null;
                    let newFile = new GUIFile(this.main, file.name, file.getText());
                    newFile.parent_folder_id = newParentId;
                    newFile.isFolder = file.isFolder;
                    newFile.sorting_order = 10000;
                    if (!this.main.isStudent()) newFile.protection = file.protection;

                    let success = this.main.user.is_testuser || await this.main.networkManager.sendCreateFile(newFile, destinationWorkspace, destinationWorkspace.owner_id);
                    if (success) destinationWorkspace.addFile(newFile);

                    oldIdToNewIdMap.set(oldFileId, newFile.id);
                }
                break;
        }

    }

    // this.workspaceTreeview.moveNodesCallback = async (movedWorkspaces: Workspace[],
    //     destinationFolder: Workspace, position: {
    //         order: number,
    //         elementBefore: Workspace, elementAfter: Workspace
    //     },
    //     dragKind: DragKind): Promise<boolean> => {
    //     for (let ws of movedWorkspaces) {
    //         ws.parent_folder_id = destinationFolder?.id ?? null;
    //         ws.saved = false;
    //     }
    //     return await this.main.networkManager.sendUpdatesAsync(true);
    // }

    async moveOrCopyWorkspaces(nodesToCopyOrMove: TreeviewNode<Workspace, number>[], destinationFolderNode: TreeviewNode<Workspace, number>, destinationChildIndex: number, dragKind: DragKind) {
        switch (dragKind) {
            case "move":
                let new_parent_folder_id = destinationFolderNode.ownKey;
                nodesToCopyOrMove = this.workspaceTreeview.reduceNodesToMove(nodesToCopyOrMove);
                for (let node of nodesToCopyOrMove) {
                    let ws = node.externalObject;
                    if (ws) ws.parent_folder_id = new_parent_folder_id;
                    ws.saved = false;
                }

                if (this.main.user.is_testuser || await this.main.networkManager.sendUpdatesAsync(true)) {
                    destinationFolderNode.insertNodes(destinationChildIndex, nodesToCopyOrMove);
                    destinationFolderNode.reorder();
                }
                break;
            case "copy":
                // Not yet implemented!
                break;
        }

    }



    renderFiles(workspace: Workspace) {

        let name = workspace == null ? ProjectExplorerMessages.noWorkspace() : workspace.name;

        this.fileTreeview.setCaption(name);
        this.fileTreeview.clear();

        if (workspace != null) {
            let files: GUIFile[] = workspace.getFiles().slice();

            // Todo: necessary?
            // files.sort((a, b) => { return a.name > b.name ? 1 : a.name < b.name ? -1 : 0 });

            for (let file of files) {

                this.addFileNode(file);
            }

            this.fileTreeview.sort();
        }
    }

    /** Adds a file of the current workspace to the file treeview, unless it is hidden from the user. */
    addFileNode(file: GUIFile) {
        let workspace = this.main.getCurrentWorkspace();
        if (workspace?.isFileHidden(file)) return;

        let fileNode = this.fileTreeview.addNode(file.isFolder, file.name, undefined, file);
        if (!file.isFolder) FileTypeManager.applyToNode(fileNode, file.name, this.main.getCurrentProgrammingLanguage());

        this.renderHomeworkButton(file);
        this.fileProtectionManager.renderNode(fileNode, file, workspace);
    }

    /** The protection of files of the current workspace has been changed by somebody else: for students by the teacher. */
    onProtectionChanged(files: GUIFile[]) {
        let workspace = this.main.getCurrentWorkspace();
        if (!workspace) return;

        if (!this.main.isStudent()) {
            for (let file of files) {
                let node = this.fileTreeview.findNodeByElement(file);
                if (node) this.fileProtectionManager.renderNode(node, file, workspace);
            }
            return;
        }

        this.renderFiles(workspace);

        // a file of a user library may be open
        let openFile = workspace.getCurrentlyEditedFile();
        if (openFile) {
            if (openFile.isHiddenFromUser()) {
                this.setFileActive(workspace.getFirstVisibleFile() ?? null);
            } else {
                this.main.getMainEditor().updateOptions({ readOnly: this.#isReadOnly(openFile) });
                this.fileTreeview.selectElement(openFile, false, false);
            }
        } else if (!this.main.getMainEditor().getModel() || !this.lastOpenFile?.userLibrary) {
            let file = workspace.getFirstVisibleFile();
            if (file) this.setFileActive(file);
        }

        // errors, outline and class diagram show other files now
        for (let file of files) {
            this.main.getCompiler()?.setFileDirty(file);
        }
        this.main.getCompiler()?.triggerCompile();
    }

    #isReadOnly(file: GUIFile): boolean {
        return !!this.main.getCurrentWorkspace()?.readonly && !this.main.user.is_teacher || file.isProtectedFromUser();
    }

    /** shows the library icon in front of workspaces which are the source of an own library */
    updateLibraryIcons() {
        for (let node of this.workspaceTreeview.nodes) {
            if (!node.isRootNode()) this.#updateLibraryIcon(node);
        }
    }

    #updateLibraryIcon(node: TreeviewNode<Workspace, number>) {
        let ws = node.externalObject;
        let library = ws && !ws.isFolder && this.main.workspacesOwnerId == this.main.user?.id
            ? this.main.userLibraryManager?.getOwnLibraryOfWorkspace(ws) : undefined;
        node.secondIconClass = library ? "img_library" : undefined;
        if (library) node.secondIconTooltip = library.name;
    }

    renderWorkspaces(workspaceList: Workspace[]) {

        this.fileTreeview.clear();
        this.workspaceTreeview.clear();

        for (let ws of workspaceList) {
            let node = this.workspaceTreeview.addNode(ws.isFolder, ws.name, ws.getIconClass(), ws)

            if (ws.name == '_Prüfungen' && ws.readonly) {
                node.renderCaptionAsHtml = true;
                node.caption = '<span class="jo_explorer_pruefungCaption">Prüfungen</span>'
                node.readOnly = true;
            }

            if (ws.pruefung_id) {
                node.readOnly = true;
            }

            ws.renderSynchronizeButton(node);
            this.#updateLibraryIcon(node);
        }

        this.workspaceTreeview.sort();
        this.workspaceTreeview.collapseAllButRootnode();
    }

    renderErrorCount(workspace: Workspace, errorCountMap: Map<GUIFile, number>) {
        if (errorCountMap == null) return;
        for (let f of workspace.getFiles()) {
            let errorCount: number = errorCountMap.get(f);
            let errorCountS: string = ((errorCount == null || errorCount == 0) ? "" : "(" + errorCount + ")");
            this.fileTreeview.findNodeByElement(f)?.setRightPartOfCaptionErrors(errorCountS);
        }
    }

    showRepositoryButtonIfNeeded(w: Workspace) {
        if (w.repository_id != null && w.owner_id == this.main.user.id && w.mayUseRepository()) {
            this.synchronizedButton.setVisible(true);

            if (!this.main.guiState.helperHistory?.repositoryButtonDone) {

                Helper.showHelper("repositoryButton", this.main, jQuery(this.synchronizedButton.parent));

            }
        } else {
            this.synchronizedButton.setVisible(false);
        }
    }

    setWorkspaceActive(w: Workspace, scrollIntoView: boolean = false, selectElement: boolean = true) {

        /*
        * monaco editor counts LanguageChangedListeners and issues ugly warnings in console if more than
        * 200, 300, ... are created. Unfortunately it creates one each time a monaco.editor.ITextModel is created.
        * To keep monaco.editor.ITextModel instance count low we instantiate it only when needed and dispose of it
        * when switching to another workspace.
        */
        this.main.editor.editor.setModel(null); // detach current model from editor
        this.main.getCurrentWorkspace()?.disposeMonacoModels();

        if (this.main.interpreter.state == SchedulerState.running) {
            this.main.interpreter.stop(false);
        }

        this.main.interpreter.soundPlayer.setOwnSounds([]);     // also stops the sounds which are playing

        this.main.currentWorkspace = w;
        this.#adaptViewToggles(w);

        if (w == null) {
            this.fileTreeview.addElementsButton.setVisible(false);
            this.fileTreeview.addFolderButton.setVisible(false);
            this.main.getMainEditor().setModel(null);
            this.fileTreeview.setCaption(ProjectExplorerMessages.selectWorkspace());
            this.synchronizedButton.setVisible(false);
            this.setFileActive(null);
            this.renderFiles(w);
            return;
        }

        // the files of the workspace are shown: the upper treeview has to be the file treeview, not the library treeview
        this.showLibraries(false);

        this.main.switchProgrammingLanguage(w.settings.language);
        this.main.debugger?.visualDebugger?.onWorkspaceChanged();
        this.renderFiles(w);

        if (selectElement) this.workspaceTreeview.selectElement(w, false, scrollIntoView);

        w.createMonacoModels();

        // system libraries and user libraries of the workspace (user libraries may have to be loaded first)
        let librariesLoaded = this.main.userLibraryManager.activateForWorkspace(w);

        let files = w.getFiles();

        if (w.currentlyOpenFile != null && !w.currentlyOpenFile.isFolder && !w.currentlyOpenFile.isHiddenFromUser()) {
            this.setFileActive(w.currentlyOpenFile, true);
        } else {
            this.setFileActive(w.getFirstVisibleFile() ?? null);
        }

        if (files.length == 0 && !this.main.guiState.helperHistory?.newFileHelperDone) {

            Helper.showHelper("newFileHelper", this.main, jQuery(this.fileTreeview.addElementsButton.parent));

        }

        this.showRepositoryButtonIfNeeded(w);

        let spritesheet = new SpritesheetData();
        // compile after the user libraries are loaded: otherwise their classes would be reported as missing for a moment
        let soundListLoaded = w.repository_id != null || w.sounds.length > 0 ? WorkspaceSounds.updateList(w) : undefined;
        Promise.all([spritesheet.initializeSpritesheetForWorkspace(w, this.main), librariesLoaded, soundListLoaded]).then(() => {
            if (this.main.getCurrentWorkspace() !== w) return;
            WorkspaceSounds.activate(w, this.main);
            for (let file of files) {
                this.main.getCompiler().setFileDirty(file);
            }
            this.main.bottomDiv.gradingManager?.setValues(w.pruefung_id);
            this.main.getCompiler().setFiles(files);
            this.main.getCompiler().triggerCompile();
        });


        if (this.main.getSettings().getValue("output.clearOutputAfterWorkspaceChange") == "yes") {
            this.main.getInterpreter()?.printManager?.clear();
        }

    }

    lastOpenFile: GUIFile = null;
    dontScrollIntoViewOnNextSetActive: boolean = false;
    /**
     * Toggle buttons "Dateien"/"Bibliotheken" in the caption of the file treeview and of the library treeview
     */
    #createViewToggle(): HTMLElement {
        let $container = jQuery('<div class="joe_explorerViewToggle"></div>');
        let files = new GUIToggleButton(UserLibraryMessages.files(), $container, !this.#showingLibraries);
        let libraries = new GUIToggleButton(UserLibraryMessages.libraries(), $container, this.#showingLibraries);
        files.linkTo(libraries);
        files.onChange(checked => { if (checked) this.showLibraries(false) });
        libraries.onChange(checked => { if (checked) this.showLibraries(true) });
        // shown instead of the buttons if there are no libraries
        $container.append(jQuery('<span class="joe_explorerFilesCaption"></span>').text(UserLibraryMessages.files()));
        this.#viewToggles.push({ files, libraries, container: $container[0] });
        return $container[0];
    }

    /**
     * Languages without libraries don't need the buttons "Dateien"/"Bibliotheken".
     */
    #adaptViewToggles(workspace: Workspace | null) {
        let language = workspace && ProgrammingLanguageManager.getInstance().getLanguageByName(workspace.settings.language);
        for (let toggle of this.#viewToggles) {
            toggle.container.classList.toggle("joe_withoutLibraries", !!language && !language.hasLibraries());
        }
    }

    /**
     * Shows the library treeview (true) or the file treeview (false) at the place of the file treeview
     */
    showLibraries(showLibraries: boolean) {
        if (showLibraries == this.#showingLibraries) return;
        this.#showingLibraries = showLibraries;
        for (let toggle of this.#viewToggles) {
            if (toggle.libraries.checked != showLibraries) toggle.libraries.checked = showLibraries;
            if (toggle.files.checked == showLibraries) toggle.files.checked = !showLibraries;
        }
        if (showLibraries) {
            this.libraryTreeview.render();
            this.accordion.replaceElement(this.fileTreeview, this.libraryTreeview.treeview);
        } else {
            this.accordion.replaceElement(this.libraryTreeview.treeview, this.fileTreeview);
        }
    }

    /**
     * Files of user libraries are shown read-only and aren't selected in the file treeview
     */
    #showLibraryFile(file: GUIFile) {
        let editor = this.main.getMainEditor();
        this.lastOpenFile?.saveViewState(editor);
        editor.updateOptions({ readOnly: true });
        this.dontScrollIntoViewOnNextSetActive = true;
        editor.setModel(file.getMonacoModel());
        file.restoreViewState(editor);
        this.lastOpenFile = file;
        this.libraryTreeview?.selectFile(file);
        let library = file.userLibrary!;
        this.#setLibraryFileBanner(UserLibraryMessages.readOnlyFileCaption(UserLibrary.displayName(file), library.name, library.version));
    }

    #setLibraryFileBanner(text: string | undefined) {
        if (!text) {
            this.#libraryFileBanner?.remove();
            return;
        }
        if (!this.#libraryFileBanner) {
            this.#libraryFileBanner = document.createElement("div");
            this.#libraryFileBanner.className = "jo_ul_editorBanner";
        }
        this.#libraryFileBanner.textContent = text;
        let container = this.main.getMainEditor().getContainerDomNode();
        if (this.#libraryFileBanner.parentElement !== container) container.appendChild(this.#libraryFileBanner);
    }

    setFileActive(file: GUIFile, scrollIntoView: boolean = true) {

        if (file?.isFolder || file?.isHiddenFromUser()) return;

        if (file?.userLibrary) {
            this.#showLibraryFile(file);
            return;
        }
        this.#setLibraryFileBanner(undefined);

        this.main.bottomDiv.homeworkManager.hideRevision();

        let editor = this.main.getMainEditor();

        this.lastOpenFile?.saveViewState(editor);

        if (file == null) {
            editor.setModel(monaco.editor.createModel(ProjectExplorerMessages.noFile(), "text"));
            editor.updateOptions({ readOnly: true });
            this.fileTreeview.setCaption(ProjectExplorerMessages.noFileYet());
        } else {
            // caption may still read "no file" (e.g. after adding the first file to an empty workspace)
            let workspace = this.main.getCurrentWorkspace();
            if (workspace) this.fileTreeview.setCaption(workspace.name);

            editor.updateOptions({ readOnly: this.#isReadOnly(file) });
            this.dontScrollIntoViewOnNextSetActive = true;
            editor.setModel(file.getMonacoModel());
            if ([SchedulerState.running, SchedulerState.paused].indexOf(this.main.getInterpreter().state) < 0) {
                setTimeout(() => {
                    editor.focus();
                }, 100);
            }

            this.fileTreeview.selectElement(file, false, scrollIntoView);
            file.restoreViewState(editor);
            this.lastOpenFile = file;

            if (file.text_before_revision != null) {
                this.main.bottomDiv.homeworkManager.showHomeWorkRevisionButton();
            } else {
                this.main.bottomDiv.homeworkManager.hideHomeworkRevisionButton();
            }

            this.main.getInterpreter().onFileSelected();

        }

    }

    setActiveAfterExternalModelSet(f: GUIFile) {   // MP Aug. 24: Ändern zu file: File!
        if (f.isHiddenFromUser()) {
            this.setFileActive(this.main.getCurrentWorkspace().getFirstVisibleFile() ?? null);
            return;
        }
        // e.g. after "go to definition" the model has been set without setFileActive
        this.main.getMainEditor().updateOptions({ readOnly: this.#isReadOnly(f) });

        if(this.dontScrollIntoViewOnNextSetActive){
            this.dontScrollIntoViewOnNextSetActive = false;
        } else {
            this.fileTreeview.selectElement(f, false);
        }

        this.lastOpenFile = f;

        this.main.editor.dontPushNextCursorMove++;
        f.restoreViewState(this.main.getMainEditor());
        this.main.editor.dontPushNextCursorMove--;

        this.setCurrentlyEditedFile(f);

        this.main.getDisassembler()?.disassemble();
        this.main.getInterpreter().showProgramPointer();

        setTimeout(() => {
            if (!this.main.getMainEditor().getOptions().get(monaco.editor.EditorOption.readOnly)) {
                this.main.getMainEditor().focus();
            }
        }, 300);

    }

    private setCurrentlyEditedFile(f: GUIFile) {
        if (f == null) return;
        let ws = this.main.currentWorkspace;
        if (ws.currentlyOpenFile != f) {
            ws.currentlyOpenFile = f;
            ws.saved = false;
        }
    }

    setExplorerColor(color: string, usersFullName?: string) {
        let caption: string;

        if (color == null) {
            color = "transparent";
            caption = ProjectExplorerMessages.myWorkspaces();
        } else {
            caption = usersFullName;
        }

        this.fileTreeview.getNodeDiv().style.backgroundColor = color;
        this.workspaceTreeview.getNodeDiv().style.backgroundColor = color;

        this.workspaceTreeview.setCaption(caption);
    }

    getNewFile(fileData: FileData): GUIFile {
        return GUIFile.restoreFromData(this.main, fileData);
    }

    async fetchAndRenderOwnWorkspaces() {
        await this.fetchAndRenderWorkspaces(this.main.user);
    }

    async fetchAndRenderWorkspaces(ae: UserData, teacherExplorer?: TeacherExplorer, pruefung: Pruefung = null) {


        await this.main.networkManager.sendUpdatesAsync();

        let request: GetWorkspacesRequest = {
            ws_userId: ae.id,
            userId: this.main.user.id
        }

        let response = await ajaxAsync("/servlet/getWorkspaces", request) as GetWorkspacesResponse;

        if (response.success == true) {

            if (this.main.workspacesOwnerId == this.main.user.id && teacherExplorer != null) {
                teacherExplorer.ownWorkspaces = this.main.workspaceList.slice();
                teacherExplorer.currentOwnWorkspace = this.main.currentWorkspace;
            }

            let isTeacherAndInPruefungMode = teacherExplorer?.classPanelMode == "tests";

            if (ae.id != this.main.user.id) {

                if (isTeacherAndInPruefungMode) {
                    response.workspaces.workspaces = response.workspaces.workspaces.filter(w => w.pruefung_id == pruefung.id);
                }

            }

            this.main.workspacesOwnerId = ae.id;
            this.main.restoreWorkspaces(response.workspaces, false);

            // the context menu of workspaces needs to know which workspaces have been published as libraries
            if (ae.id == this.main.user.id) {
                this.main.userLibraryManager.loadOwnLibraries().catch(e => console.error("Couldn't load own libraries: ", e));
            }

            if (ae.id != this.main.user.id) {
                this.main.projectExplorer.setExplorerColor("rgba(255, 0, 0, 0.2", ae.familienname + ", " + ae.rufname);
                this.main.teacherExplorer.homeButton.setVisible(true);
                Helper.showHelper("homeButtonHelperNew", this.main, this.main.teacherExplorer.homeButton.divElement);
                this.main.networkManager.updateFrequencyInSeconds = this.main.networkManager.teacherUpdateFrequencyInSeconds;
                this.main.networkManager.secondsTillNextUpdate = this.main.networkManager.teacherUpdateFrequencyInSeconds;

                if (!isTeacherAndInPruefungMode) {
                    this.main.bottomDiv.homeworkManager.attachToWorkspaces(this.main.workspaceList);
                    this.main.bottomDiv.showHomeworkTab();
                }
            }

            if (pruefung != null) {
                this.workspaceTreeview.addElementsButton.setVisible(false);
                this.workspaceTreeview.addFolderButton.setVisible(false);
            } else {
                this.workspaceTreeview.addElementsButton.setVisible(true);
                this.workspaceTreeview.addFolderButton.setVisible(true);
            }
        }



    }

    markFilesAsStartable(files: GUIFile[], active: boolean) {
        for (let node of this.fileTreeview.nodes.filter(node1 => !node1.isRootNode())) {
            let startButton = node.getIconButtonByTag("Start");
            let file = node.externalObject;
            if (!startButton) startButton = node.addIconButton("img_start", () => {
                this.main.getInterpreter().startWhenCompiled(file);
            }, GuiMessages.startMainProgram(), true);
            startButton.tag = "Start";
            startButton.setVisible(files.indexOf(file) >= 0);
            startButton.setActive(active);
        }
    }

    show() {
        this.$projectexplorerDiv.css('display', '');
    }

    hide() {
        this.$projectexplorerDiv.css('display', 'none');
    }
}