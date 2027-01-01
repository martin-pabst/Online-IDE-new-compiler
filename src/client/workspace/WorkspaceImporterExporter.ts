import { base64ToBytes, bytesToBase64 } from "../../tools/Base64";
import { FileProtection, WorkspaceSettings } from "../communication/Data";
import { Main } from "../main/Main";
import { SpritesheetData } from "../spritemanager/SpritesheetData";
import { getSuffixOfSound } from "../sounds/SoundFileType";
import { type ExportedSound, WorkspaceSounds } from "../sounds/WorkspaceSounds";
import { SoundManagerMessages } from "../sounds/gui/SoundManagerMessages";
import { GUIFile } from "./File";
import { Workspace } from "./Workspace";
import { Treeview } from "../../tools/components/treeview/Treeview";
import { MainBase } from "../main/MainBase";
import { TreeviewNode } from "../../tools/components/treeview/TreeviewNode";
import { WorkspaceImportMessages } from "../main/gui/language/WorkspaceImportMessages";
import { NetworkManager } from "../communication/NetworkManager";
import { uploadSpritesheet } from "../spritemanager/gui/SpritesheetUploader";
import { FileProtectionMessages } from "../main/gui/language/FileProtectionMessages";
import { ProgressIndicator } from "../main/gui/ProgressIndicator";
import JSZip from "jszip";
import type { ExportedUserLibrary } from "../userlibraries/UserLibraryData.js";
import type { ClientUserLibraryManager } from "../userlibraries/ClientUserLibraryManager.js";
import type { UserLibrary } from "../userlibraries/UserLibrary.js";
import { UserLibraryService } from "../userlibraries/UserLibraryService.js";
import { UserLibraryMessages } from "../userlibraries/language/UserLibraryMessages.js";

export type ExportedWorkspace = {
    name: string;
    id: number;
    modules: ExportedFile[];
    settings: WorkspaceSettings;
    spritesheetBase64?: string;
    /** own sounds (optional, older export files don't have it) */
    sounds?: ExportedSound[];
    parent_folder_id?: number;
    isFolder?: boolean;
    isSelected?: boolean;
    /** user library versions the workspace uses (only Online-IDE; optional, older export files don't have it) */
    userLibraries?: ExportedUserLibrary[];
}

export type ExportedFile = {
    name: string;
    text: string;
    id: number;

    is_copy_of_id?: number,
    repository_file_version?: number,
    identical_to_repository_version: boolean,

    isFolder: boolean,
    parent_folder_id?: number,
    /** only if the file is protected; students can't import it */
    protection?: FileProtection
}


export class WorkspaceExporter {

    /**
     * Set by the Online-IDE (the embedded IDE has no user libraries): exported workspaces contain the library
     * versions they use
     */
    static userLibraryManager?: ClientUserLibraryManager;

    /** number of library versions which couldn't be loaded during the last exports (see exportWorkspace) */
    static missingLibraryVersions: number = 0;

    /** ids of the files which have been left out during the last exports because they are hidden from the user */
    static #hiddenFileIds: Set<number> = new Set();

    static #filesToExport(workspace: Workspace): GUIFile[] {
        for (let file of workspace.getFiles()) {
            if (file.isHiddenFromUser()) WorkspaceExporter.#hiddenFileIds.add(file.id);
        }
        return workspace.getFiles().filter(file => !workspace.isFileHidden(file));
    }

    static async exportAllWorkspaces(main: Main): Promise<ExportedWorkspace[]> {
        let exportedWorkspaces: ExportedWorkspace[] = [];
        for (let ws of main.projectExplorer.workspaceTreeview.rootNode.getOrderedNodeListRecursively().map(node => <Workspace>node.externalObject)) {
            let exportedWorkspace: ExportedWorkspace = await WorkspaceExporter.exportWorkspace(ws);
            exportedWorkspaces.push(exportedWorkspace);
        }
        return exportedWorkspaces;
    }

    static async exportAllWorkspacesToZipfile(main: Main): Promise<JSZip> {
        let zipfile = new JSZip();

        let workspaces = main.projectExplorer.workspaceTreeview.rootNode.getOrderedNodeListRecursively().map(node => <Workspace>node.externalObject);
        let workspaceToNameMap: Map<number, string> = this.getUniqueNames(workspaces);

        let folderStack: JSZip[] = [zipfile];
        let folderIdStack: number[] = [undefined];

        for (let ws of workspaces) {
            let name = workspaceToNameMap.get(ws.id);
            console.log("Exporting workspace: " + name + " (id: " + ws.id + ", parent_folder_id: " + ws.parent_folder_id + ")");
            while(ws.parent_folder_id != folderIdStack[folderIdStack.length - 1] && folderStack.length > 1) {
                folderStack.pop();
                folderIdStack.pop();
            }

            if (ws.isFolder) {
                let newFolder = folderStack[folderStack.length - 1].folder(name);
                folderStack.push(newFolder);
                folderIdStack.push(ws.id);
            } else {
                await WorkspaceExporter.exportWorkspaceIntoZipfile(ws, folderStack[folderStack.length - 1], workspaceToNameMap);
            }
        }

        let allWorkspacesJson = await WorkspaceExporter.exportAllWorkspaces(main);
        zipfile.file("all_workspaces.json", JSON.stringify(allWorkspacesJson, null, 2));

        return zipfile;
    }

    static getUniqueNames(workspacesOrFiles: (Workspace | GUIFile)[]): Map<number, string> {
        let folderToNameListMap: Map<number, string[]> = new Map();
        let workspaceToNameMap: Map<number, string> = new Map();

        for (let ws of workspacesOrFiles) {

            let folder_id = ws.parent_folder_id ?? -1;
            let nameList = folderToNameListMap.get(folder_id);
            if (nameList == null) {
                nameList = [];
                folderToNameListMap.set(folder_id, nameList);
            }

            let name = ws.name;
            let i = 1;
            while (nameList.includes(name)) {
                name = ws.name + " (" + i + ")";
                i++;
            }
            nameList.push(name);
            workspaceToNameMap.set(ws.id, name);

        }
        return workspaceToNameMap;
    }


    static async exportFolder(workspace: Workspace, workspaceTreeview: Treeview<Workspace, number>): Promise<ExportedWorkspace[]> {
        let node = workspaceTreeview.findNodeByElement(workspace);
        if (!node) return [];

        let workspacesToExport = node.getOrderedNodeListRecursively().map(node => node.externalObject);
        workspacesToExport.unshift(workspace);

        let exportedWorkspaces: ExportedWorkspace[] = [];
        for (let ws of workspacesToExport) {
            let exportedWorkspace: ExportedWorkspace = await WorkspaceExporter.exportWorkspace(ws);
            if (ws == workspace) exportedWorkspace.parent_folder_id = null;
            exportedWorkspaces.push(exportedWorkspace);
        }

        return exportedWorkspaces;

    }

    static async exportWorkspace(workspace: Workspace): Promise<ExportedWorkspace> {

        let spritesheetBase64: string = undefined;
        if (workspace.spritesheetId) {
            try {
                let sd: SpritesheetData = new SpritesheetData();
                await sd.loadOfWorkspace(workspace, false);
                if (sd.zipFile != null) spritesheetBase64 = bytesToBase64(sd.zipFile);
            } catch (ex) {
                console.log("Hier!");
            }
        }

        return {
            name: workspace.name,
            id: workspace.id,
            modules: WorkspaceExporter.#filesToExport(workspace).map(file => WorkspaceExporter.exportFile(file)),
            settings: workspace.settings,
            spritesheetBase64: spritesheetBase64,
            sounds: await WorkspaceSounds.exportSoundsOfWorkspace(workspace),
            parent_folder_id: workspace.parent_folder_id,
            isFolder: workspace.isFolder,
            userLibraries: await WorkspaceExporter.exportUserLibraries(workspace)
        }
    }

    /**
     * Tells the user if library versions or files couldn't be exported (call after an export)
     */
    static reportNotExported() {
        if (WorkspaceExporter.#hiddenFileIds.size > 0) {
            alert(FileProtectionMessages.hiddenFilesNotExported(WorkspaceExporter.#hiddenFileIds.size));
        }
        WorkspaceExporter.#hiddenFileIds.clear();

        if (WorkspaceExporter.missingLibraryVersions > 0) {
            alert(UserLibraryMessages.librariesNotExported(WorkspaceExporter.missingLibraryVersions));
        }
        WorkspaceExporter.missingLibraryVersions = 0;
    }

    /**
     * Each exported workspace contains the library versions it uses (with their files), so that it can be imported
     * into other schools and servers. Versions which can't be loaded are left out (missingLibraryVersions).
     */
    static async exportUserLibraries(workspace: Workspace): Promise<ExportedUserLibrary[] | undefined> {
        let manager = WorkspaceExporter.userLibraryManager;
        let ids = workspace.userLibraryVersionIds ?? [];
        if (!manager || ids.length == 0 || workspace.isFolder) return undefined;
        let libraries: UserLibrary[] = [];
        try {
            libraries = await manager.loadVersions(ids);
        } catch (e) {
            console.warn("Couldn't load user libraries for export: ", e);
        }
        WorkspaceExporter.missingLibraryVersions += ids.length - libraries.length;
        let result: ExportedUserLibrary[] = [];
        for (let library of libraries) {
            let api: string | undefined;
            try {
                api = await UserLibraryService.getApi(library.versionId);
            } catch (e) { }
            result.push({
                originUuid: library.info.origin_uuid,
                name: library.name,
                description: library.info.description ?? "",
                language: library.language,
                pythonPackage: library.pythonPackage,
                authorName: library.info.author_name,
                version: library.version,
                publishedAt: library.publishedAt,
                systemLibraries: library.systemLibraries,
                files: library.filesData,
                api
            });
        }
        return result;
    }

    static async exportWorkspaceIntoZipfile(workspace: Workspace, zipFile: JSZip, uniqueWorkspaceNames: Map<number, string>): Promise<void> {
        let name = uniqueWorkspaceNames.get(workspace.id);
        zipFile = zipFile.folder(name);
        if (workspace.spritesheetId) {
            try {
                let sd: SpritesheetData = new SpritesheetData();
                await sd.loadOfWorkspace(workspace, false);
                if (sd.zipFile != null) zipFile.file("spritesheet.zip", sd.zipFile);
            } catch (ex) {
            }
        }

        for (let sound of workspace.sounds) {
            let blob = await WorkspaceSounds.fetchSound(sound);
            if (blob) zipFile.folder("sounds").file(sound.identifier + "." + getSuffixOfSound(sound.mime_type), await blob.arrayBuffer());
        }

        let files = WorkspaceExporter.#filesToExport(workspace);
        let uniqueFileNames: Map<number, string> = WorkspaceExporter.getUniqueNames(files);
        let folderStack: JSZip[] = [zipFile];
        let folderIdStack: number[] = [undefined];

        for (let file of files) {
            let filename = uniqueFileNames.get(file.id);
            console.log("      Exporting file: " + filename + " (id: " + file.id + ", parent_folder_id: " + file.parent_folder_id + ")");
            while (file.parent_folder_id != folderIdStack[folderIdStack.length - 1] && folderStack.length > 1) {
                folderStack.pop();
                folderIdStack.pop();
            }
            if (file.isFolder) {
                folderStack.push(folderStack[folderStack.length - 1].folder(filename));
                folderIdStack.push(file.id);
            } else {
                folderStack[folderStack.length - 1].file(filename, file.getText());
            }
        }
    }


    private static exportFile(file: GUIFile): ExportedFile {
        return {
            name: file.name,
            text: file.getText(),
            id: file.id,
            identical_to_repository_version: file.identical_to_repository_version,
            is_copy_of_id: file.is_copy_of_id,
            repository_file_version: file.repository_file_version,
            isFolder: file.isFolder,
            parent_folder_id: file.parent_folder_id,
            protection: file.protection ?? undefined
        }
    }



}

export class WorkspaceImporter {

    /**
     * Subsequent code writes to server if networkManager != null.
     * Otherwise it assumes to be in embedded version.
     */
    networkManager: NetworkManager | null = null;

    constructor(private main: MainBase, private owner_id: number | null) {
        this.networkManager = (<Main>main).networkManager;
    }


    public async importWorkspaces(workspacesToImport: ExportedWorkspace[],
        targetFolderNode: TreeviewNode<Workspace, number>, progressIndicator?: ProgressIndicator) {

        while (!targetFolderNode.isFolder && !targetFolderNode.isRootNode) {
            targetFolderNode = targetFolderNode.getParent();
        }

        if (!confirm(WorkspaceImportMessages.confirmInput(workspacesToImport.length))) {
            return;
        }

        // delete parent_folder_ids if workspacesToImport doesn't contain folder:
        let folderIds: Set<number> = new Set(workspacesToImport.filter(w => w.isFolder).map(w => w.id));
        workspacesToImport.forEach(w => { if (!folderIds.has(w.parent_folder_id)) w.parent_folder_id = null })

        // order: parents first, children next
        let orderedWorkspacesToImport: ExportedWorkspace[] = [];
        let oldLength = -1;
        let idsDone: Set<number> = new Set();
        while (orderedWorkspacesToImport.length > oldLength) {
            oldLength = orderedWorkspacesToImport.length;
            for (let ws of workspacesToImport) {
                if (!idsDone.has(ws.id) && (ws.parent_folder_id == null || idsDone.has(ws.parent_folder_id))) {
                    orderedWorkspacesToImport.push(ws);
                    idsDone.add(ws.id);
                }
            }
        }

        if (progressIndicator) {
            progressIndicator.init(0, orderedWorkspacesToImport.length);
            progressIndicator.show();
        }

        let i = 0;

        let oldIdToNewFolderMap: Map<number, TreeviewNode<Workspace, number>> = new Map();
        let newNodes: TreeviewNode<Workspace, number>[] = []

        for (let wse of orderedWorkspacesToImport) {
            if (progressIndicator) {
                progressIndicator.set(i++);
            }

            let parentNode = wse.parent_folder_id == null ? targetFolderNode : oldIdToNewFolderMap.get(wse.parent_folder_id);
            let parent_folder_id = parentNode.isRootNode() ? null : parentNode.externalObject.id;

            let workspace = await this.importWorkspaceWithoutSpritesheet(wse, parent_folder_id);
            await this.importSpritesheet(wse, workspace);
            await this.importSounds(wse, workspace);
            await this.importUserLibraries(wse, workspace);

            if (workspace) {
                let newNode = parentNode.treeview.addNode(workspace.isFolder, workspace.name, workspace.getIconClass(), workspace);
                newNodes.push(newNode);
                if (workspace.isFolder) oldIdToNewFolderMap.set(wse.id, newNode);
            }

        }

        if (progressIndicator) progressIndicator.hide();

        newNodes.forEach(nn => nn.setCaptionColor('#00b000'));

    }

    /**
     * The server links the workspace to library versions: existing ones with the same origin and content, or copies
     * (see servlet importUserLibraries)
     */
    private async importUserLibraries(wse: ExportedWorkspace, ws: Workspace) {
        if (!this.networkManager || wse.isFolder || !ws || !wse.userLibraries || wse.userLibraries.length == 0) return;
        try {
            ws.userLibraryVersionIds = await UserLibraryService.importLibraries(ws.id, wse.userLibraries);
        } catch (e) {
            alert(UserLibraryMessages.librariesNotImported((<Error>e).message));
        }
    }

    private async importSpritesheet(wse: ExportedWorkspace, ws: Workspace) {
        if (this.networkManager && !wse.isFolder && wse.spritesheetBase64 && ws != null) {
            let zipFile = base64ToBytes(wse.spritesheetBase64);
            try {
                let spritesheet = await uploadSpritesheet(zipFile, ws.id, false);
                ws.spritesheetId = spritesheet.id;
                ws.spritesheetHash = spritesheet.hash;
            } catch (e) { }
        }
    }

    private async importSounds(wse: ExportedWorkspace, ws: Workspace) {
        if (!this.networkManager || wse.isFolder || !ws || !wse.sounds?.length) return;
        try {
            ws.sounds = await WorkspaceSounds.importSounds({ workspace_id: ws.id }, wse.sounds);
        } catch (e) {
            alert(SoundManagerMessages.soundsNotImported(ws.name, (<Error>e).message));
        }
    }

    private async importWorkspaceWithoutSpritesheet(wse: ExportedWorkspace, parent_folder_id: number = null): Promise<Workspace | null> {

        let ws: Workspace = new Workspace(wse.name, this.main, this.owner_id);
        ws.isFolder = wse.isFolder || false;
        ws.settings = wse.settings;
        ws.parent_folder_id = parent_folder_id;

        let success: boolean = true;
        if (this.networkManager) {
            success = await this.networkManager.sendCreateWorkspace(ws, this.owner_id);
        }

        if (success) {
            this.main.addWorkspace(ws);

            let oldIdToFileMap: Map<number, GUIFile> = new Map();
            let exportedFileToFileMap: Map<ExportedFile, GUIFile> = new Map();

            for (let exportedFile of wse.modules) {
                let file = await this.importFile(exportedFile, ws);
                if (file) {
                    ws.addFile(file);
                    oldIdToFileMap.set(exportedFile.id, file);
                    exportedFileToFileMap.set(exportedFile, file);
                }
            }

            for (let exportedFile of wse.modules) {
                let file = exportedFileToFileMap.get(exportedFile);
                if (file && exportedFile.parent_folder_id) {
                    let parentFile = oldIdToFileMap.get(exportedFile.parent_folder_id);
                    if (parentFile) {
                        file.parent_folder_id = parentFile.id;
                        file.setSaved(false);
                    }
                }
            }

            this.networkManager?.sendUpdatesAsync(true);

            return ws;
        }

        return null;
    }

    private async importFile(ef: ExportedFile, ws: Workspace): Promise<GUIFile> {
        let file = new GUIFile(this.main, ef.name);

        file.setText(ef.text);
        file.identical_to_repository_version = ef.identical_to_repository_version;
        file.is_copy_of_id = ef.is_copy_of_id;
        file.repository_file_version = ef.repository_file_version;
        file.isFolder = ef.isFolder || false;
        file.parent_folder_id = null;
        // the server ignores it if a student creates a file
        if (this.main instanceof Main && !this.main.isStudent()) file.protection = ef.protection ?? null;

        if (this.networkManager) {
            let success = await this.networkManager.sendCreateFile(file, ws, this.owner_id);
            if (!success) file = null;
        }

        return file;
    }

}