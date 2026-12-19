import type { IMain } from "../../compiler/common/IMain";
import type { CompilerUserLibrary } from "../../compiler/common/module/CompilerUserLibrary";
import { GUIFile } from "../workspace/File";
import type { LibraryFileData, UserLibraryInfo, UserLibraryVersionData } from "./UserLibraryData";

/**
 * A user library version loaded into the client. Its files are read-only GUIFiles which are never part of
 * workspace.getFiles(); folders get synthetic negative ids so that the library treeview can show them.
 * Versions are immutable, so a loaded version stays valid for the whole session (see ClientUserLibraryManager).
 */
export class UserLibrary {

    readonly versionId: number;
    readonly version: number;
    readonly publishedAt: number;
    readonly systemLibraries: string[];
    readonly filesData: LibraryFileData[];
    /** metadata of the library as of the time of loading (name, latest version, ...) */
    info: UserLibraryInfo;

    /** files and folders (folders have isFolder = true) */
    readonly files: GUIFile[] = [];

    #compilerFiles?: CompilerUserLibrary;

    constructor(main: IMain, data: UserLibraryVersionData) {
        this.versionId = data.id;
        this.version = data.version;
        this.publishedAt = data.published_at;
        this.systemLibraries = data.system_libraries ?? [];
        this.info = data.library;
        try {
            this.filesData = JSON.parse(data.files) ?? [];
        } catch (e) {
            this.filesData = [];
        }
        this.#createFiles(main);
    }

    #createFiles(main: IMain) {
        let folderIds: Map<string, number> = new Map();
        let nextId = -this.versionId * 100000 - 1;

        let folderId = (folderPath: string): number | null => {
            if (folderPath == "") return null;
            let id = folderIds.get(folderPath);
            if (id != null) return id;
            let slash = folderPath.lastIndexOf("/");
            let parentId = folderId(slash < 0 ? "" : folderPath.substring(0, slash));
            let folder = new GUIFile(main, folderPath.substring(slash + 1));
            folder.isFolder = true;
            folder.id = nextId--;
            folder.parent_folder_id = parentId;
            folder.readOnly = true;
            folder.userLibrary = this;
            this.files.push(folder);
            folderIds.set(folderPath, folder.id);
            return folder.id;
        };

        let sorted = this.filesData.slice().sort((a, b) => a.path.localeCompare(b.path));
        for (let fd of sorted) {
            let path = fd.path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
            if (fd.isFolder) {
                folderId(path);
                continue;
            }
            let slash = path.lastIndexOf("/");
            let parentId = folderId(slash < 0 ? "" : path.substring(0, slash));
            // the name is the whole path: it's unique (monaco uri, compiler modules) and has the right suffix
            let file = new GUIFile(main, path, fd.text ?? "");
            file.id = nextId--;
            file.parent_folder_id = parentId;
            file.readOnly = true;
            file.userLibrary = this;
            this.files.push(file);
        }
    }

    get libraryId(): number {
        return this.info.id;
    }

    get name(): string {
        return this.info.name;
    }

    get language(): string {
        return this.info.language;
    }

    get pythonPackage(): string | undefined {
        return this.info.python_package;
    }

    /** source files (no folders) */
    getSourceFiles(): GUIFile[] {
        return this.files.filter(f => !f.isFolder);
    }

    /** last segment of the path of a file */
    static displayName(file: GUIFile): string {
        let slash = file.name.lastIndexOf("/");
        return slash < 0 ? file.name : file.name.substring(slash + 1);
    }

    isNewerVersionAvailable(): boolean {
        return this.info.latest_version_id != null && this.info.latest_version_id != this.versionId
            && (this.info.latest_version ?? 0) > this.version;
    }

    toCompilerUserLibrary(): CompilerUserLibrary {
        if (!this.#compilerFiles) {
            this.#compilerFiles = {
                versionId: this.versionId,
                name: this.name,
                version: this.version,
                files: this.getSourceFiles(),
                systemLibraries: this.systemLibraries,
                pythonPackage: this.pythonPackage
            };
        }
        return this.#compilerFiles;
    }
}
