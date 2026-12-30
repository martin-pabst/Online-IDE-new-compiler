import { downloadFile } from "../../../tools/HtmlTools";
import { IconButtonComponent } from "../../../tools/components/IconButtonComponent";
import { PlayableSound } from "../../../tools/SoundPlayer";
import type { Main } from "../../main/Main";
import { Dialog } from "../../main/gui/Dialog";
import { clear, h } from "../../spritemanager/gui/Dom";
import type { Workspace } from "../../workspace/Workspace";
import { detectSoundMimeType, getSuffixOfSound } from "../SoundFileType";
import { getSoundIdentifierForFile, isValidSoundIdentifier, MAX_TOTAL_SOUND_SIZE } from "../SoundIdentifiers";
import { WorkspaceSounds } from "../WorkspaceSounds";
import { SoundManagerMessages as M } from "./SoundManagerMessages";
import '/assets/css/soundmanager.css';

type SoundEntry = {
    identifier: string,
    mimeType: string,
    /** undefined: new file which isn't uploaded yet */
    soundId?: number,
    /** undefined if it couldn't be loaded from the server */
    playable?: PlayableSound,
    isPlayable: boolean
}

/**
 * Dialog to add, rename and remove the own sounds of the current workspace. Nothing is sent to the server before "save".
 */
export class SoundManagerDialog {

    #dialog: Dialog = new Dialog();
    #workspace: Workspace;
    #readonly: boolean;

    #sounds: SoundEntry[] = [];
    #selected?: SoundEntry;
    #isPlaying: boolean = false;
    /** loading or saving */
    #busy: boolean = true;
    #isClosed: boolean = false;

    #list: HTMLDivElement;
    #details: HTMLDivElement;
    #size: HTMLSpanElement;
    #error: HTMLDivElement;
    #saveButton: HTMLButtonElement;
    #chooseButton: HTMLButtonElement;
    #playButton?: HTMLButtonElement;

    private constructor(private main: Main, workspace: Workspace) {
        this.#workspace = workspace;
        this.#readonly = workspace.repository_id != null && !workspace.has_write_permission_to_repository
            || workspace.readonly || workspace.owner_id != main.user.id;
    }

    static open(main: Main) {
        const workspace = main.getCurrentWorkspace();
        if (!workspace || workspace.isFolder) {
            alert(M.noWorkspaceSelected());
            return;
        }
        const dialog = new SoundManagerDialog(main, workspace);
        dialog.#initGUI();
        dialog.#load();
    }

    // ---------------- GUI ----------------------------------------------------------------------

    #initGUI() {
        const dialog = this.#dialog;
        dialog.initAndOpen();
        dialog.$dialog.addClass("jo_soundManager");
        dialog.$dialog.attr({ role: "dialog", "aria-modal": "true", "aria-labelledby": "jo_soundManagerCaption" });
        dialog.$dialog.on("keydown.soundManager", event => {
            if (event.key == "Escape" && !this.#busy) {
                event.preventDefault();
                event.stopPropagation();
                this.#close();
            }
        });

        const fileInput = h("input", { type: "file", multiple: true, accept: ".mp3,.ogg,.oga,.opus,.aac,.m4a,.m4b,.mp4,.webm,audio/*", style: { display: "none" } });
        fileInput.addEventListener("change", () => {
            const files = Array.from(fileInput.files ?? []);
            fileInput.value = "";
            this.#addFiles(files);
        });

        const dropArea = h("div", { class: "jo_sm_dropArea", text: M.dropFile() });
        this.#initDropArea(dropArea);

        const main = dialog.$dialogMain[0];
        main.append(
            h("header", { class: "jo_sm_header" },
                h("h1", { id: "jo_soundManagerCaption", class: "jo_sm_caption", text: M.caption() }),
                h("div", { class: "jo_sm_buttons" },
                    h("button", { type: "button", class: "jo_sm_button", text: this.#readonly ? M.close() : M.cancel(), onclick: () => this.#close() }),
                    this.#saveButton = h("button", { type: "button", class: "jo_sm_button jo_sm_button_primary", text: M.saveAndClose(), onclick: () => this.#save() })
                )
            ),
            h("div", { class: "jo_sm_description", text: M.description() }),
            this.#error = h("div", { class: "jo_sm_error", role: "alert" }),
            h("section", { class: "jo_sm_panel jo_sm_upload" },
                h("div", { class: "jo_sm_panelCaption", text: M.uploadSound() }),
                this.#chooseButton = h("button", { type: "button", class: "jo_sm_button", text: M.chooseFile(), onclick: () => fileInput.click() }),
                fileInput, dropArea
            ),
            h("div", { class: "jo_sm_columns" },
                h("section", { class: "jo_sm_panel" },
                    h("div", { class: "jo_sm_panelCaption" }, h("span", { text: M.sounds() }), this.#size = h("span", { class: "jo_sm_size" })),
                    this.#list = h("div", { class: "jo_sm_list jo_scrollable", role: "listbox", "aria-label": M.sounds() })
                ),
                h("section", { class: "jo_sm_panel" },
                    h("div", { class: "jo_sm_panelCaption", text: M.details() }),
                    this.#details = h("div", { class: "jo_sm_details jo_scrollable" })
                )
            )
        );
        dialog.$dialog.toggleClass("jo_sm_readonly", this.#readonly);
        this.#showError(this.#readonly ? M.readonly() : "");
        this.#render();
        this.#chooseButton.focus();
    }

    #initDropArea(dropArea: HTMLElement) {
        const setActive = (active: boolean) => dropArea.classList.toggle("jo_sm_dropActive", active);
        // the whole dialog: otherwise the browser would open a file which is dropped beside the area
        const root = this.#dialog.$dialog;
        root.on("dragover.soundManager drop.soundManager", event => event.preventDefault());
        dropArea.addEventListener("dragover", () => setActive(!this.#busy));
        dropArea.addEventListener("dragleave", () => setActive(false));
        dropArea.addEventListener("drop", event => {
            event.preventDefault();
            setActive(false);
            this.#addFiles(Array.from(event.dataTransfer?.files ?? []));
        });
    }

    #showError(text: string) {
        this.#error.textContent = text;
        this.#error.style.display = text ? "" : "none";
    }

    #setBusy(busy: boolean) {
        this.#busy = busy;
        this.#render();
    }

    #render() {
        this.#chooseButton.disabled = this.#busy;
        this.#renderList();
        this.#renderDetails();
        this.#onIdentifiersChanged();
    }

    #renderList() {
        clear(this.#list);
        if (this.#sounds.length == 0) {
            this.#list.append(h("div", { class: "jo_sm_hint", text: this.#busy ? M.loading() : M.noSounds() }));
        }
        for (const sound of this.#sounds) {
            const element = h("div", {
                class: "jo_sm_sound" + (sound == this.#selected ? " jo_active" : ""), role: "option", tabindex: 0,
                "aria-selected": "" + (sound == this.#selected),
                onclick: () => this.#select(sound),
                onkeydown: (event: KeyboardEvent) => {
                    if (event.key != "Enter" && event.key != " ") return;
                    event.preventDefault();
                    this.#select(sound);
                }
            },
                h("span", { class: "jo_sm_soundIdentifier", text: sound.identifier }),
                h("span", { class: "jo_sm_soundLength", text: sound.isPlayable ? formatDuration(sound.playable!.duration) : "" })
            );
            if (!this.#readonly) {
                const button = new IconButtonComponent(element, "img_delete", () => this.#remove(sound), M.remove(), false, "append");
                // (the button reacts to pointerup, the click would select the sound)
                button.divElement.addEventListener("click", event => event.stopPropagation());
            }
            this.#list.append(element);
        }
        this.#size.textContent = M.usedSize(formatSize(this.#getTotalSize()));
    }

    #renderDetails() {
        this.#stopPlaying();
        clear(this.#details);
        this.#playButton = undefined;
        const sound = this.#selected;
        if (!sound) {
            this.#details.append(h("div", { class: "jo_sm_hint", text: M.nothingSelected() }));
            return;
        }

        const problem = h("div", { class: "jo_sm_problem" });
        const usage = h("div", { class: "jo_sm_usage" });
        const input = h("input", { id: "jo_sm_identifier", class: "jo_sm_input", type: "text", value: sound.identifier, spellcheck: false, autocomplete: "off", readOnly: this.#readonly });
        const update = () => {
            const text = this.#getProblem(sound);
            problem.textContent = text ?? "";
            input.classList.toggle("jo_sm_invalid", !!text);
            usage.textContent = this.#getUsage(sound.identifier);
        };
        input.addEventListener("input", () => {
            sound.identifier = input.value.trim().normalize("NFC");
            this.#renderList();
            this.#onIdentifiersChanged();
            update();
        });
        update();

        this.#details.append(
            h("label", { class: "jo_sm_label", htmlFor: "jo_sm_identifier", text: M.identifier() }), input, problem,
            h("div", { class: "jo_sm_label", text: M.usage() }), usage,
            h("div", { class: "jo_sm_detailButtons" },
                this.#playButton = h("button", { type: "button", class: "jo_sm_button", text: M.play(), disabled: !sound.isPlayable, onclick: () => this.#togglePlaying() }),
                h("button", { type: "button", class: "jo_sm_button", text: M.download(), disabled: !sound.playable, onclick: () => this.#download() })
            )
        );
        if (!sound.isPlayable) {
            this.#details.append(h("div", { class: "jo_sm_problem", text: sound.playable ? M.notPlayable() : M.notLoaded() }));
        }
    }

    #getUsage(identifier: string): string {
        return this.main.getCurrentProgrammingLanguage().name == "Python"
            ? `Sound.play_sound(Sound.${identifier})` : `Sound.playSound(Sound.${identifier});`;
    }

    // ---------------- list of sounds -----------------------------------------------------------

    async #load() {
        await WorkspaceSounds.updateList(this.#workspace);
        const sounds = await Promise.all(this.#workspace.sounds.map(async (sound): Promise<SoundEntry> => {
            const blob = await WorkspaceSounds.fetchSound({ workspace_id: this.#workspace.id }, sound);
            const playable = blob && new PlayableSound(blob, getSuffixOfSound(sound.mime_type));
            return {
                identifier: sound.identifier, mimeType: sound.mime_type, soundId: sound.sound_id,
                playable: playable, isPlayable: playable ? await playable.whenLoaded : false
            };
        }));
        this.#sounds = sounds;
        if (this.#isClosed) {
            this.#disposeSounds();
            return;
        }
        this.#selected = sounds[0];
        this.#setBusy(false);
    }

    /**
     * Checks the files and adds them to the list
     */
    async #addFiles(files: File[]) {
        if (this.#busy || this.#readonly) return;
        this.#busy = true;
        for (const file of files) await this.#addFile(file);
        if (this.#isClosed) return;
        this.#setBusy(false);
    }

    async #addFile(file: File) {
        if (this.#getTotalSize() + file.size > MAX_TOTAL_SOUND_SIZE) {
            alert(M.tooBig());
            return;
        }
        let bytes: Uint8Array<ArrayBuffer>;
        try {
            bytes = new Uint8Array(await file.arrayBuffer());
        } catch (e) {   // e.g. a folder
            alert(M.wrongFormat(file.name));
            return;
        }
        const mimeType = detectSoundMimeType(bytes);
        if (!mimeType) {
            alert(M.wrongFormat(file.name));
            return;
        }
        const playable = new PlayableSound(new Blob([bytes], { type: mimeType }), getSuffixOfSound(mimeType));
        const isPlayable = await playable.whenLoaded;
        if (!isPlayable || this.#isClosed) {
            playable.dispose();
            if (!this.#isClosed) alert(M.notDecodable(file.name));
            return;
        }
        const identifier = getSoundIdentifierForFile(file.name, this.#sounds.map(sound => sound.identifier));
        this.#selected = { identifier, mimeType, playable, isPlayable };
        this.#sounds.push(this.#selected);
    }

    #select(sound: SoundEntry) {
        if (sound == this.#selected) return;
        this.#selected = sound;
        this.#render();
    }

    #remove(sound: SoundEntry) {
        if (this.#busy) return;
        const index = this.#sounds.indexOf(sound);
        this.#stopPlaying();
        this.#sounds.splice(index, 1);
        sound.playable?.dispose();
        if (sound == this.#selected) this.#selected = this.#sounds[Math.min(index, this.#sounds.length - 1)];
        this.#render();
    }

    #getTotalSize(): number {
        return this.#sounds.reduce((sum, sound) => sum + (sound.playable?.blob.size ?? 0), 0);
    }

    /**
     * @returns what's wrong with the identifier
     */
    #getProblem(sound: SoundEntry): string | undefined {
        if (!isValidSoundIdentifier(sound.identifier)) return M.invalidIdentifier();
        if (this.#sounds.some(other => other != sound && other.identifier == sound.identifier)) return M.identifierInUse();
        return undefined;
    }

    /**
     * Marks sounds with invalid identifiers, they can't be saved
     */
    #onIdentifiersChanged() {
        let hasProblems = false;
        this.#sounds.forEach((sound, index) => {
            const problem = this.#getProblem(sound);
            if (problem) hasProblems = true;
            this.#list.children[index].classList.toggle("jo_sm_invalid", !!problem);
        });
        this.#saveButton.disabled = this.#busy || hasProblems;
    }

    // ---------------- play and download --------------------------------------------------------

    #togglePlaying() {
        if (this.#isPlaying) {
            this.#stopPlaying();
            return;
        }
        const howl = this.#selected!.playable!.howl;
        this.#isPlaying = true;
        this.#playButton!.textContent = M.stop();
        const id = howl.play();
        howl.once("end", () => this.#stopPlaying(), id);
    }

    #stopPlaying() {
        if (!this.#isPlaying) return;
        this.#isPlaying = false;
        for (const sound of this.#sounds) {
            sound.playable?.howl.off("end");
            sound.playable?.howl.stop();
        }
        if (this.#playButton) this.#playButton.textContent = M.play();
    }

    #download() {
        const sound = this.#selected!;
        downloadFile(sound.playable!.blob, sound.identifier + "." + getSuffixOfSound(sound.mimeType), true);
    }

    // ---------------- save and close -----------------------------------------------------------

    async #save() {
        if (this.#busy || this.#readonly) return;
        this.#stopPlaying();
        this.#showError("");
        this.#setBusy(true);
        const workspace = this.#workspace;
        try {
            workspace.sounds = await WorkspaceSounds.save({ workspace_id: workspace.id }, this.#sounds.map(sound => ({
                identifier: sound.identifier, sound_id: sound.soundId,
                file: sound.soundId == null ? sound.playable!.blob : undefined
            })));
        } catch (e) {
            this.#setBusy(false);
            this.#showError(M.saveError((<Error>e).message));
            return;
        }
        this.#close();

        if (this.main.getCurrentWorkspace() != workspace) return;
        WorkspaceSounds.activate(workspace, this.main);
        const compiler = this.main.getCompiler();
        workspace.getFiles().forEach(file => compiler.setFileDirty(file));
        compiler.triggerCompile();
    }

    #close() {
        this.#stopPlaying();
        this.#isClosed = true;
        this.#disposeSounds();
        this.#dialog.$dialog.off(".soundManager");
        this.#dialog.$dialog.removeClass("jo_soundManager jo_sm_readonly");
        this.#dialog.$dialog.removeAttr("role aria-modal aria-labelledby");
        this.#dialog.close();
    }

    #disposeSounds() {
        this.#sounds.forEach(sound => sound.playable?.dispose());
        this.#sounds = [];
    }
}

/** e.g. 14s 302ms */
export function formatDuration(seconds: number): string {
    const milliseconds = Math.round(seconds * 1000);
    return `${Math.floor(milliseconds / 1000)}s ${milliseconds % 1000}ms`;
}

function formatSize(bytes: number): string {
    return bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + " kB" : (bytes / 1024 / 1024).toFixed(2) + " MB";
}
