import { ajaxAsync } from "../communication/AjaxHelper";
import type { ExportedUserLibrary, UserLibraryInfo, UserLibraryVersionData } from "./UserLibraryData";

/**
 * Requests to the servlets for user libraries. Each method throws an Error with the server's message if the request
 * fails.
 */
export class UserLibraryService {

    static async #post<T>(servlet: string, data: any): Promise<T> {
        let response: any = await ajaxAsync("/servlet/" + servlet, data);
        if (!response || response.success !== true) {
            throw new Error(response?.message ?? "Request " + servlet + " failed.");
        }
        return response as T;
    }

    /**
     * @param onlyOwn own libraries with their versions (manage libraries)
     * @param allOfSchool school admins: all libraries of their school
     */
    static async getLibraries(options: { onlyOwn?: boolean, allOfSchool?: boolean, language?: string }): Promise<UserLibraryInfo[]> {
        return (await this.#post<{ libraries: UserLibraryInfo[] }>("getUserLibraries", options)).libraries;
    }

    /**
     * Versions the user may not read (or which don't exist any more) are left out.
     */
    static async getVersions(versionIds: number[]): Promise<UserLibraryVersionData[]> {
        if (versionIds.length == 0) return [];
        return (await this.#post<{ versions: UserLibraryVersionData[] }>("getUserLibraryVersions", { versionIds })).versions;
    }

    static async getApi(versionId: number): Promise<string> {
        return (await this.#post<{ api: string }>("getUserLibraryApi", { versionId })).api;
    }

    static async setWorkspaceLibraries(workspaceId: number, versionIds: number[]): Promise<number[]> {
        return (await this.#post<{ versionIds: number[] }>("setWorkspaceUserLibraries", { workspaceId, versionIds })).versionIds;
    }

    static async publish(data: {
        workspaceId: number, name: string, description: string, publishedTo: number, language: string,
        pythonPackage?: string, files: string, api: string, systemLibraries: string[]
    }): Promise<UserLibraryInfo> {
        return (await this.#post<{ library: UserLibraryInfo }>("publishUserLibrary", data)).library;
    }

    static async publishVersion(data: { libraryId: number, workspaceId: number, files: string, api: string, systemLibraries: string[] }): Promise<UserLibraryInfo> {
        return (await this.#post<{ library: UserLibraryInfo }>("publishUserLibraryVersion", data)).library;
    }

    static async updateDetails(data: { libraryId: number, name: string, description: string, publishedTo: number }): Promise<UserLibraryInfo> {
        return (await this.#post<{ library: UserLibraryInfo }>("updateUserLibraryDetails", data)).library;
    }

    static async deleteLibrary(libraryId: number): Promise<void> {
        await this.#post<{}>("deleteUserLibrary", { libraryId });
    }

    /**
     * Import of workspaces: links the given library versions to the workspace (reused, added as version or copied,
     * see the servlet). Returns the version ids the workspace uses afterwards.
     */
    static async importLibraries(workspaceId: number, libraries: ExportedUserLibrary[]): Promise<number[]> {
        return (await this.#post<{ versionIds: number[] }>("importUserLibraries", { workspaceId, libraries })).versionIds;
    }
}
