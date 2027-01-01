import { JavaCompiler } from "../../compiler/java/JavaCompiler";
import { PythonLanguageServer } from "../../compiler/python/languageserver/PythonLanguageServer";
import { RequiredResources } from "../../compiler/common/interpreter/RequiredResources";
import { base64ToBytes, bytesToBase64 } from "../../tools/Base64";
import { type OwnSound, PlayableSound } from "../../tools/SoundPlayer";
import { ajaxAsync, uploadFormData } from "../communication/AjaxHelper";
import type { GetSoundsOfWorkspaceResponse, SaveSoundsRequest, SaveSoundsResponse, SoundData } from "../communication/Data";
import { fetchFileByHash } from "../communication/HashFiles";
import type { MainBase } from "../main/MainBase";
import type { Workspace } from "../workspace/Workspace";
import { getSuffixOfSound } from "./SoundFileType";

/** sound in an export file of a workspace or repository */
export type ExportedSound = {
    identifier: string,
    mime_type: string,
    base64: string
}

/** the server checks whether the user may change the sounds of this workspace or repository */
export type SoundOwner = { workspace_id: number } | { repository_id: number };

/** new sound (file) or sound which the workspace or repository already contains (sound_id) */
export type SoundToSave = { identifier: string, sound_id?: number, file?: Blob };

/**
 * Own sounds of a workspace: loading, saving, export, constants in the programming languages.
 */
export class WorkspaceSounds {

    /**
     * The sounds may have been changed by other users (repository) or in another tab since the workspace was loaded.
     */
    static async updateList(workspace: Workspace): Promise<void> {
        const response = await ajaxAsync("servlet/getSoundsOfWorkspace", { workspace_id: workspace.id }) as GetSoundsOfWorkspaceResponse;
        if (response?.success) workspace.sounds = response.sounds ?? [];
    }

    /**
     * Adds the constants of the workspace's sounds and begins to load the files: starting a program waits for them. The
     * program has to be compiled afterwards.
     */
    static activate(workspace: Workspace, main: MainBase) {
        const exported = workspace.soundsFromFile;
        this.#activate(main, exported
            ? exported.map(sound => ({ ...sound, load: async () => toBlob(sound) }))
            : workspace.sounds.map(sound => ({ ...sound, load: () => this.fetchSound(sound) })));
    }

    static #activate(main: MainBase, sounds: { identifier: string, mime_type: string, load: () => Promise<Blob | undefined> }[]) {
        const player = main.getInterpreter().soundPlayer;
        const ownSounds: OwnSound[] = sounds.map(sound => ({ identifier: sound.identifier }));
        player.setOwnSounds(ownSounds);

        const names = player.getOwnSoundNames();
        const compiler = main.getCompiler();
        if (compiler instanceof JavaCompiler) compiler.setOwnSounds(names);
        PythonLanguageServer.setOwnSounds(player, names);

        if (sounds.length == 0) return;
        RequiredResources.add(Promise.all(sounds.map(async (sound, index) => {
            const blob = await sound.load();
            // (meanwhile another workspace may have been opened)
            if (!blob || !player.getOwnSounds().includes(ownSounds[index])) return;
            const playable = new PlayableSound(blob, getSuffixOfSound(sound.mime_type));
            ownSounds[index].playable = playable;
            await playable.whenLoaded;
        })));
    }

    /**
     * @returns undefined if the sound couldn't be loaded
     */
    static async fetchSound(sound: SoundData): Promise<Blob | undefined> {
        const result = await fetchFileByHash("sounds", sound.hash);
        return result.bytes && new Blob([result.bytes], { type: sound.mime_type });
    }

    /**
     * Sets all sounds of the workspace (and of its repository) or of the repository.
     * @returns the sounds as they are stored now
     * @throws Error with the server's message
     */
    static async save(owner: SoundOwner, sounds: SoundToSave[]): Promise<SoundData[]> {
        const formData = new FormData();
        const request: SaveSoundsRequest = {
            ...owner,
            sounds: sounds.map((sound, index) => sound.file
                ? { identifier: sound.identifier, file: "file" + index }
                : { identifier: sound.identifier, sound_id: sound.sound_id })
        };
        formData.append("data", JSON.stringify(request));
        sounds.forEach((sound, index) => {
            if (sound.file) formData.append("file" + index, sound.file, "file" + index);
        });
        const response = await uploadFormData("servlet/saveSounds", formData) as SaveSoundsResponse;
        if (!response.success) throw new Error(response.message);
        return response.sounds;
    }

    // ---------------- export and import ------------------------------------------------------------

    static async exportSoundsOfWorkspace(workspace: Workspace): Promise<ExportedSound[] | undefined> {
        if (workspace.soundsFromFile) return workspace.soundsFromFile;
        return this.exportSounds(workspace.sounds);
    }

    /**
     * Sounds which can't be loaded are left out
     * @returns undefined if there are no sounds
     */
    static async exportSounds(sounds: SoundData[] | undefined): Promise<ExportedSound[] | undefined> {
        const result: ExportedSound[] = [];
        for (const sound of sounds ?? []) {
            const blob = await this.fetchSound(sound);
            if (blob) {
                result.push({
                    identifier: sound.identifier, mime_type: sound.mime_type,
                    base64: bytesToBase64(new Uint8Array(await blob.arrayBuffer()))
                });
            } else {
                console.warn("Couldn't load sound for export: " + sound.identifier);
            }
        }
        return result.length > 0 ? result : undefined;
    }

    /**
     * @throws Error with the server's message
     */
    static async importSounds(owner: SoundOwner, sounds: ExportedSound[]): Promise<SoundData[]> {
        return this.save(owner, sounds.map(sound => ({ identifier: sound.identifier, file: toBlob(sound) })));
    }
}

function toBlob(sound: ExportedSound): Blob {
    return new Blob([base64ToBytes(sound.base64)], { type: sound.mime_type });
}
