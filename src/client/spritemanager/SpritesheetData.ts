import { MainBase } from "../main/MainBase.js";
import { Workspace } from "../workspace/Workspace.js";
import { PixiSpritesheetData } from "./PixiSpritesheetData.js";
import { ajaxAsync, fetchBinary } from "../communication/AjaxHelper.js";
import { JavaEnum } from "../../compiler/java/types/JavaEnum.js";
import * as UPNG from 'upng-js'
import JSZip from 'jszip'
import { SpritesheetDataMessages } from "./SpriteManagerLanguage.js";
import { GetSpritesheetIdForWorkspaceRequest, GetSpritesheetIdForWorkspaceResponse } from "../communication/Data.js";
import { JavaCompiler } from "../../compiler/java/JavaCompiler.js";


export class SpritesheetData {

    pixiSpritesheetData: PixiSpritesheetData;
    pngImageData: Uint8Array<ArrayBuffer>;
    pngFile: Uint8Array;
    zipFile: Uint8Array<ArrayBuffer>;

    async initializeSpritesheetForWorkspace(workspace: Workspace, main: MainBase, spritesheetURLOrBlob?: string | Uint8Array) {

        let spriteIdentifiers: Set<string> = new Set();

        let newSpritesheetLoaded: boolean = false;


        if (workspace.spritesheetId != null || typeof spritesheetURLOrBlob == "string") {
            try {
                if (workspace.spritesheetId != null) {
                    // other users may have changed the sprites of the repository
                    if (workspace.repository_id != null) await SpritesheetData.updateSpritesheetId(workspace);
                    await this.loadOfWorkspace(workspace);
                } else {
                    await this.loadFromURL(<string>spritesheetURLOrBlob);
                }
                newSpritesheetLoaded = true;
            } catch(e) {
                console.log("Fehler beim Laden des Spritesheets vom Server!");
                return;
            }
        }

        if(spritesheetURLOrBlob != null && (typeof spritesheetURLOrBlob != "string")){
            await this.unpackZip(spritesheetURLOrBlob);
            newSpritesheetLoaded = true;
        }
        
        if(newSpritesheetLoaded){
            if (this.pngImageData != null && this.pixiSpritesheetData != null) {
    
                let graphicsManager = main.getInterpreter().graphicsManager;
                graphicsManager.setUserData(this.pixiSpritesheetData, this.pngImageData);
    
                for (let identifier in this.pixiSpritesheetData.frames) {
                    let hashIndex = identifier.indexOf('#');
                    spriteIdentifiers.add(identifier.substring(0, hashIndex));
                }
            }
        }


        /**
         * See user-defined-spritesheets.md
         */

        if(main.getCompiler() instanceof JavaCompiler){ 
            let spriteLibraryEnum = <JavaEnum>main.getCompiler().getType("SpriteLibrary");
    
            /**
             * object klass is the same for each instance of the embedded ide on a given webpage
             */
            let klass = spriteLibraryEnum.runtimeClass;
            klass.removeUserSpritesheets(spriteLibraryEnum);
            spriteIdentifiers.forEach(identifier => klass.addEntry(identifier, spriteLibraryEnum));
        }

    }


    /**
     * Loads the spritesheet of a workspace. The server only sends it to users who may open the workspace. The browser
     * caches it; the url contains the hash, so it never gets an outdated one.
     */
    async loadOfWorkspace(workspace: Workspace, alertIfSpritesheetMissing: boolean = true): Promise<void> {
        if (workspace.spritesheetId == null) return;

        let result = await SpritesheetData.#fetch({ workspace_id: workspace.id, hash: workspace.spritesheetHash });
        if (result.status == 404) {
            // the sprites have been changed in another tab or by another user
            await SpritesheetData.updateSpritesheetId(workspace);
            if (workspace.spritesheetId == null) return;
            result = await SpritesheetData.#fetch({ workspace_id: workspace.id, hash: workspace.spritesheetHash });
        }
        await this.#unpackLoadedZip(result, alertIfSpritesheetMissing);
    }

    /**
     * Only for the owner of the repository
     */
    async loadOfRepository(repositoryId: number, hash: string, alertIfSpritesheetMissing: boolean = true): Promise<void> {
        await this.#unpackLoadedZip(await SpritesheetData.#fetch({ repository_id: repositoryId, hash: hash }), alertIfSpritesheetMissing);
    }

    /**
     * Embedded IDE: spritesheetURL of the configuration
     */
    async loadFromURL(url: string, alertIfSpritesheetMissing: boolean = true): Promise<void> {
        await this.#unpackLoadedZip(await fetchBinary(url), alertIfSpritesheetMissing);
    }

    static async updateSpritesheetId(workspace: Workspace): Promise<void> {
        let request: GetSpritesheetIdForWorkspaceRequest = { workspace_id: workspace.id };
        let response = await ajaxAsync('servlet/getSpritesheetIdForWorkspace', request) as GetSpritesheetIdForWorkspaceResponse;
        if (!response?.success) return;
        workspace.spritesheetId = response.spritesheet_id;
        workspace.spritesheetHash = response.spritesheet_hash;
    }

    static #fetch(parameters: { workspace_id?: number, repository_id?: number, hash: string | undefined }) {
        let searchParams = Object.entries(parameters).map(([key, value]) => [key, "" + (value ?? "")]);
        return fetchBinary("servlet/getSpritesheet?" + new URLSearchParams(searchParams), "application/zip");
    }

    async #unpackLoadedZip(result: { status: number, bytes?: Uint8Array<ArrayBuffer> }, alertIfSpritesheetMissing: boolean) {
        if (!result.bytes) {
            if (alertIfSpritesheetMissing) alert(SpritesheetDataMessages.couldntLoadSpritesheet() + result.status);
            throw new Error("Couldn't load spritesheet, http status " + result.status);
        }
        this.zipFile = result.bytes;
        await this.unpackZip(this.zipFile);
    }

    public unpackPngFile() {
        //@ts-ignore
        let img = UPNG.decode(this.pngFile.buffer);
        let rgba8 = UPNG.toRGBA8(img)[0];
        this.pngImageData = new Uint8Array(rgba8);
        this.pixiSpritesheetData.meta.size.w = img.width;
        this.pixiSpritesheetData.meta.size.h = img.height;
    }

    async unpackZip(zipData: File | Uint8Array) {


        if (zipData instanceof File) {

            zipData = await this.readFile(zipData);

        }

        await this.continueUnpackZip(zipData);

    }

    async readFile(file: File): Promise<Uint8Array> {
        return new Promise((resolve, reject) => {
            var fr = new FileReader();
            fr.onload = () => {
                let arrayBuffer = new Uint8Array(<ArrayBuffer>fr.result);
                resolve(arrayBuffer)
            };
            fr.onerror = reject;
            fr.readAsArrayBuffer(file);
        });
    }

    async continueUnpackZip(zipData: Uint8Array) {
        let pixiDataFile: any;
        let pngDataFile: any;

        let zip = await JSZip.loadAsync(zipData);
        zip.forEach(function (relativePath, zipEntry) {  // 2) print entries
            if ((<string>zipEntry.name).endsWith(".png")) pngDataFile = zipEntry;
            if ((<string>zipEntry.name).endsWith(".json")) pixiDataFile = zipEntry;
        })

        this.pngFile = await pngDataFile.async("uint8array");
        this.pixiSpritesheetData = JSON.parse(await pixiDataFile.async("text"));

        this.unpackPngFile();

    }

    async makeZip(filename: string = "spritesheet") {
        const zip = new JSZip();

        zip.file(filename + ".png", this.pngFile);
        zip.file(filename + ".json", JSON.stringify(this.pixiSpritesheetData), {
            compression: 'DEFLATE',
            compressionOptions: { level: 9 }
        })

        this.zipFile = <Uint8Array<ArrayBuffer>>await zip.generateAsync({ type: "uint8array" });
    }



}