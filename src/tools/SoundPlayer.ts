import { Howl } from 'howler';
import { SoundTools } from './SoundTools';
import { lm } from './language/LanguageManager';

/**
 * Sound file, ready to be played. Howler gets it as blob url.
 */
export class PlayableSound {

    readonly howl: any;
    /** resolves to true if the browser can decode the file */
    readonly whenLoaded: Promise<boolean>;
    #url: string;

    /**
     * @param format suffix of the file type: a blob url has none, without this option Howler doesn't load the file
     */
    constructor(public readonly blob: Blob, format: string) {
        this.#url = URL.createObjectURL(blob);
        let resolveLoaded: (loaded: boolean) => void;
        this.whenLoaded = new Promise(resolve => resolveLoaded = resolve);
        this.howl = new Howl({
            src: [this.#url], format: [format], preload: true,
            onload: () => resolveLoaded(true),
            onloaderror: () => resolveLoaded(false)
        });
    }

    /** in seconds, 0 as long as the file isn't loaded */
    get duration(): number {
        return this.howl.duration();
    }

    dispose() {
        this.howl.unload();
        URL.revokeObjectURL(this.#url);
    }
}

/**
 * Own sound of a workspace. It has a constant in class Sound even if the file couldn't be loaded.
 */
export type OwnSound = {
    identifier: string,
    /** undefined if the file couldn't be loaded */
    playable?: PlayableSound
}

/**
 * Plays the sounds of one IDE instance's programs: the built-in ones (SoundTools) and the own ones of the workspace.
 */
export class SoundPlayer {

    #ownSounds: Map<string, OwnSound> = new Map();

    /** sounds which are playing, by Howler's ids */
    #playing: Map<number, any> = new Map();

    /**
     * @param printMessage prints a line into the program's output
     */
    constructor(private printMessage: (text: string) => void) {
    }

    /**
     * Replaces the own sounds (another workspace is opened, sounds have been edited)
     */
    setOwnSounds(sounds: OwnSound[]) {
        this.stopAll();
        for (const sound of this.#ownSounds.values()) {
            if (!sounds.includes(sound)) sound.playable?.dispose();
        }
        this.#ownSounds = new Map(sounds.map(sound => [sound.identifier, sound]));
    }

    getOwnSounds(): OwnSound[] {
        return Array.from(this.#ownSounds.values());
    }

    getOwnSoundNames(): string[] {
        return Array.from(this.#ownSounds.keys());
    }

    /**
     * An own sound replaces the built-in one of the same name
     */
    play(name: string) {
        const ownSound = this.#ownSounds.get(name);
        if (!ownSound) {
            SoundTools.init();
            this.#start(SoundTools.soundMap.get(name)?.player);
        } else if (ownSound.playable) {
            this.#start(ownSound.playable.howl);
            ownSound.playable.whenLoaded.then(loaded => {
                if (!loaded) this.#printNotPlayable(name);
            });
        } else {
            this.#printNotPlayable(name);
        }
    }

    #start(howl: any) {
        if (!howl) return;
        const id = howl.play();
        if (typeof id != "number") return;
        this.#playing.set(id, howl);
        howl.once("end", () => this.#playing.delete(id), id);
    }

    #printNotPlayable(name: string) {
        this.printMessage(lm({
            "de": `Der Sound ${name} kann in diesem Browser nicht abgespielt werden.`,
            "en": `This browser can't play sound ${name}.`
        }));
    }

    stopAll() {
        for (const [id, howl] of this.#playing) howl.stop(id);
        this.#playing.clear();
    }
}
