import { fetchBinary } from "./AjaxHelper";

/**
 * Loads a spritesheet or an own sound of a workspace. The file name is the hash of the content, so the browser may cache the
 * file forever. (Server: HashFileStore.java)
 * @returns bytes: undefined if the file couldn't be loaded; status: http status, 0 if the server isn't reachable
 */
export async function fetchFileByHash(folder: "sprites" | "sounds", hash: string | undefined): Promise<{ status: number, bytes?: Uint8Array<ArrayBuffer> }> {
    return hash ? fetchBinary(getPathOfHashFile(folder, hash)) : { status: 404 };
}

export function getPathOfHashFile(folder: "sprites" | "sounds", hash: string): string {
    return folder + "/" + hash.substring(0, 2) + "/" + hash.substring(2) + (folder == "sprites" ? ".zip" : "");
}
