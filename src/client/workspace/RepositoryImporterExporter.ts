import { bytesToBase64 } from "../../tools/Base64";
import { ajaxAsync } from "../communication/AjaxHelper";
import { GetRepositoryRequest, GetRepositoryResponse, ImportRepositoryResponse } from "../communication/Data";
import { MainBase } from "../main/MainBase";
import { SoundManagerMessages } from "../sounds/gui/SoundManagerMessages";
import { type ExportedSound, WorkspaceSounds } from "../sounds/WorkspaceSounds";
import { SpritesheetData } from "../spritemanager/SpritesheetData";
import { Workspace } from "./Workspace";

export type ExportedRepository = {
    name: string,
    files: string,
    history: string,
    description: string,
    spritesheetBase64?: string;
    sounds?: ExportedSound[];
}


export class RepositoryExporter {

    static async exportRepository(repository_id: number, workspace_id?: number): Promise<ExportedRepository> {

        let getRepositoryRequest: GetRepositoryRequest = { repository_id: repository_id, workspace_id: workspace_id };
        let getRepositoryResponse = await ajaxAsync("/servlet/getRepository", getRepositoryRequest) as GetRepositoryResponse;
        if (!getRepositoryResponse.success) return;

        let repository = getRepositoryResponse.repository;

        let spritesheetBase64: string = undefined;
        if (repository.spritesheet_id) {
            try {
                let sd: SpritesheetData = new SpritesheetData();
                if (workspace_id != null) {
                    let workspace = new Workspace("", undefined, undefined);
                    workspace.id = workspace_id;
                    workspace.spritesheetId = repository.spritesheet_id;
                    workspace.spritesheetHash = getRepositoryResponse.spritesheet_hash;
                    await sd.loadOfWorkspace(workspace);
                } else {
                    await sd.loadOfRepository(repository_id, getRepositoryResponse.spritesheet_hash);
                }
                if(sd.zipFile != null) spritesheetBase64 = bytesToBase64(sd.zipFile);
            } catch (ex){
                console.log("Fehler beim Laden des Spritesheets.");
            }
        }

        return {
            name: repository.name,
            files: repository.files,
            history: repository.history,
            description: repository.description,
            spritesheetBase64: spritesheetBase64,
            sounds: await WorkspaceSounds.exportSounds(
                workspace_id != null ? { workspace_id: workspace_id } : { repository_id: repository_id }, getRepositoryResponse.sounds)
        }
    }

}

export class RepositoryImporter {


    constructor(private main: MainBase) {
    }


    public async importRepository(repositoryToImport: ExportedRepository) {
        // (the server stores the spritesheet; the sounds are uploaded afterwards)
        let { sounds, ...request } = repositoryToImport;
        let response = await ajaxAsync("/servlet/importRepository", request) as ImportRepositoryResponse;
        if (!response.success) throw new Error(response.message);

        if (sounds?.length > 0) {
            try {
                await WorkspaceSounds.importSounds({ repository_id: response.repository_id }, sounds);
            } catch (e) {
                alert(SoundManagerMessages.soundsNotImported(repositoryToImport.name, (<Error>e).message));
            }
        }
    }


}