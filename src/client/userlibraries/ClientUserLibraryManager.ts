import type { Error } from "../../compiler/common/Error";
import { RequiredResources } from "../../compiler/common/interpreter/RequiredResources";
import type { Main } from "../main/Main";
import type { GUIFile } from "../workspace/File";
import type { Workspace } from "../workspace/Workspace";
import { UserLibrary } from "./UserLibrary";
import type { UserLibraryInfo } from "./UserLibraryData";
import { UserLibraryService } from "./UserLibraryService";

type ChangeListener = (libraries: UserLibrary[]) => void;

/**
 * Libraries of the current workspace in the Online-IDE:
 *  - cache of loaded library versions (versions are immutable, so the cache is valid for the whole session),
 *  - loading the versions a workspace uses when it is opened (missing versions with one request) and handing them
 *    to the compiler; starting a program waits for this (RequiredResources),
 *  - changing the libraries of a workspace.
 */
export class ClientUserLibraryManager {

    #cache: Map<number, UserLibrary> = new Map();
    #activeWorkspace?: Workspace;
    #listeners: ChangeListener[] = [];

    /** libraries of the current workspace which are loaded */
    currentLibraries: UserLibrary[] = [];

    /** version ids of the current workspace which couldn't be loaded (deleted or no permission) */
    missingVersionIds: number[] = [];

    constructor(private main: Main) { }

    onChange(listener: ChangeListener) {
        this.#listeners.push(listener);
    }

    #fireChange() {
        for (let listener of this.#listeners) listener(this.currentLibraries);
    }

    getCached(versionId: number): UserLibrary | undefined {
        return this.#cache.get(versionId);
    }

    /**
     * Loads the versions which aren't in the cache yet (one request). Versions which can't be loaded are left out.
     */
    async loadVersions(versionIds: number[]): Promise<UserLibrary[]> {
        let missing = versionIds.filter(id => !this.#cache.has(id));
        if (missing.length > 0) {
            let data = await UserLibraryService.getVersions(missing);
            for (let d of data) this.#cache.set(d.id, new UserLibrary(this.main, d));
        }
        return versionIds.map(id => this.#cache.get(id)).filter(l => l != null);
    }

    /**
     * Called when a workspace is opened (ProjectExplorer.setWorkspaceActive): sets the system libraries of the
     * workspace and of its user libraries and gives the user libraries to the compiler. If versions have to be
     * loaded from the server, this happens asynchronously; programs wait for it.
     * @returns resolves when the compiler knows the libraries (also if loading failed)
     */
    activateForWorkspace(workspace: Workspace | undefined): Promise<void> {
        this.#activeWorkspace = workspace;
        let compiler = this.main.getCompiler();
        if (!workspace) {
            this.currentLibraries = [];
            this.missingVersionIds = [];
            compiler?.setUserLibraries?.([]);
            this.#fireChange();
            return Promise.resolve();
        }

        let ids = workspace.userLibraryVersionIds ?? [];
        let cached = ids.map(id => this.#cache.get(id)).filter(l => l != null);

        // what is known now (everything, if all versions are cached)
        this.#apply(workspace, cached, []);

        if (cached.length == ids.length) return Promise.resolve();

        let loading = this.loadVersions(ids).then(libraries => {
            if (this.#activeWorkspace !== workspace) return;   // the user has switched to another workspace meanwhile
            let missing = ids.filter(id => !libraries.some(l => l.versionId == id));
            this.#apply(workspace, libraries, missing);
            this.main.getCompiler()?.triggerCompile();
        }, error => {
            console.error("Couldn't load user libraries: ", error);
            if (this.#activeWorkspace === workspace) {
                this.missingVersionIds = ids.filter(id => !this.#cache.has(id));
                this.#fireChange();
            }
        });

        RequiredResources.add(loading);
        return loading;
    }

    #apply(workspace: Workspace, libraries: UserLibrary[], missing: number[]) {
        let language = workspace.settings?.language ?? "Java";
        this.currentLibraries = libraries.filter(l => l.language == language);
        this.missingVersionIds = missing;

        let compiler = this.main.getCompiler();
        if (compiler) {
            let systemLibraries = this.currentLibraries.flatMap(l => l.systemLibraries);
            workspace.setLibraries(compiler, systemLibraries);
            compiler.setUserLibraries?.(this.currentLibraries.map(l => l.toCompilerUserLibrary()));
        }

        this.#fireChange();
    }

    /**
     * Sets the user library versions of the workspace (server and client)
     */
    async setWorkspaceLibraries(workspace: Workspace, versionIds: number[]): Promise<void> {
        let newIds = await UserLibraryService.setWorkspaceLibraries(workspace.id, versionIds);
        workspace.userLibraryVersionIds = newIds;
        await this.loadVersions(newIds);
        if (this.main.getCurrentWorkspace() === workspace) {
            this.activateForWorkspace(workspace);
            this.main.getCompiler()?.triggerCompile();
        }
    }

    // ----------------- own libraries (which workspace has been published as which library?) ---------------

    #ownLibraries?: UserLibraryInfo[];

    /**
     * Loads the user's own libraries from the server and remembers them (see getOwnLibraryOfWorkspace). Call it after
     * changes of the libraries (publish, update, delete).
     */
    async loadOwnLibraries(): Promise<UserLibraryInfo[]> {
        let libraries = await UserLibraryService.getLibraries({ onlyOwn: true });
        this.setOwnLibraries(libraries);
        return libraries;
    }

    /** the list of own libraries is known already (e.g. after loading it for another purpose) */
    setOwnLibraries(libraries: UserLibraryInfo[]) {
        this.#ownLibraries = libraries;
        (<any>this.main).projectExplorer?.updateLibraryIcons();
    }

    /**
     * The own library which has the workspace as source, if there is one. Synchronous, so that menus can use it: it
     * only knows what has been loaded so far (the first call without loaded libraries starts loading them in the
     * background).
     */
    getOwnLibraryOfWorkspace(workspace: Workspace): UserLibraryInfo | undefined {
        if (!this.#ownLibraries) {
            this.#ownLibraries = [];
            this.loadOwnLibraries().catch(e => { this.#ownLibraries = undefined; console.error("Couldn't load own libraries: ", e); });
            return undefined;
        }
        return this.#findLibraryOfWorkspace(this.#ownLibraries, workspace);
    }

    #findLibraryOfWorkspace(libraries: UserLibraryInfo[], workspace: Workspace): UserLibraryInfo | undefined {
        return libraries.find(l => !l.deleted && l.based_on_workspace_id == workspace.id && l.owner_id == this.main.user.id);
    }

    /**
     * Like getOwnLibraryOfWorkspace, but asks the server (the list is up to date afterwards)
     */
    async fetchOwnLibraryOfWorkspace(workspace: Workspace): Promise<UserLibraryInfo | undefined> {
        return this.#findLibraryOfWorkspace(await this.loadOwnLibraries(), workspace);
    }

    /**
     * Library of the given file, if it is a file of a user library
     */
    getLibraryOfFile(file: GUIFile | undefined): UserLibrary | undefined {
        return file?.userLibrary;
    }

    /**
     * Libraries of the current workspace which have compilation errors (possible only after changes of the compiler,
     * publishing requires error-free code), with their first error
     */
    getLibrariesWithErrors(): { library: UserLibrary, file: GUIFile, error: Error }[] {
        let result: { library: UserLibrary, file: GUIFile, error: Error }[] = [];
        let compiler = this.main.getCompiler();
        if (!compiler) return result;
        for (let library of this.currentLibraries) {
            for (let file of library.getSourceFiles()) {
                let error = compiler.findModuleByFile(file)?.errors.find(e => e.level == "error");
                if (error) {
                    result.push({ library, file, error });
                    break;
                }
            }
        }
        return result;
    }

    /**
     * All files of the libraries of the current workspace (for finding the module of a monaco model)
     */
    getCurrentLibraryFiles(): GUIFile[] {
        return this.currentLibraries.flatMap(l => l.getSourceFiles());
    }
}
