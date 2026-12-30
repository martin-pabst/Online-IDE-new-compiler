import { formerSpriteLibraryNames, SpriteLibrary } from '../../../compiler/java/runtime/graphics/SpriteLibrary.js';
import { SpriteData } from '../ImageFile.js';
import { SpriteManagerMessages as M } from './SpriteManagerMessages.js';

/**
 * One sprite of the workspace's spritesheet. Sprites are identified by (library, index) in programs
 * (new Sprite(x, y, SpriteLibrary.<library>, <index>)); id only identifies them inside the sprite manager
 * (selection, undo).
 *
 * Entries are treated as immutable values: every change creates a new entry object, so snapshots for
 * undo/redo can share them. The pixel data (image) is never modified.
 */
export type SpriteEntry = {
    readonly id: number,
    readonly library: string,
    readonly index: number,
    readonly width: number,
    readonly height: number,
    readonly image: Uint8Array,       // RGBA, width * height * 4 bytes
    readonly filename?: string
}

export type NewSprite = Omit<SpriteEntry, "id">;

export type ModelProblem = {
    library: string,
    spriteIds: number[],
    message: string
}

type ModelState = {
    sprites: SpriteEntry[],
    libraries: string[],      // all libraries, also empty ones
    stateId: number
}

type HistoryEntry = { state: ModelState, label: string };

const MAX_UNDO_STEPS = 100;

const reservedWords = new Set<string>([
    // Java
    "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue",
    "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if",
    "implements", "import", "instanceof", "int", "interface", "long", "native", "new", "package", "private",
    "protected", "public", "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
    "throw", "throws", "transient", "try", "void", "volatile", "while", "true", "false", "null", "var", "record",
    "yield",
    // Python
    "None", "True", "False", "and", "as", "async", "await", "def", "del", "elif", "except", "from", "global",
    "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "with"
]);

let systemLibraryNames: Set<string>;

export function getSystemLibraryNames(): Set<string> {
    if (!systemLibraryNames) {
        systemLibraryNames = new Set([...SpriteLibrary.map(sle => <string>sle.name), ...Object.keys(formerSpriteLibraryNames)]);
    }
    return systemLibraryNames;
}

/**
 * Library names become enum constants in Java (SpriteLibrary.<name>) and attributes in Python, so they
 * have to be identifiers in both languages.
 */
export function checkLibraryNameSyntax(name: string): string | null {
    if (name == null || name.length == 0) return M.nameEmpty();
    if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) return M.nameNoIdentifier(name);
    if (reservedWords.has(name)) return M.nameReservedWord(name);
    if (getSystemLibraryNames().has(name)) return M.nameUsedBySystem(name);
    return null;
}

/**
 * Derives a library name from a file name: "ship-1.png" -> "Ship_1"
 */
export function libraryNameFromFilename(filename: string): string {
    let name = filename.replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N}_]+/gu, "_").replace(/^_+|_+$/g, "");
    if (name.length == 0) name = "Sprites";
    if (/^\p{N}/u.test(name)) name = "S_" + name;
    name = name.charAt(0).toUpperCase() + name.substring(1);
    if (checkLibraryNameSyntax(name) != null) name = "My" + name;
    return name;
}

export function compareLibraryNames(a: string, b: string) {
    return a.localeCompare(b, undefined, { sensitivity: "base" }) || a.localeCompare(b);
}

/**
 * Sprites of the sprite manager with undo/redo.
 * Every change goes through #change(...), which records the previous state for undo and notifies listeners.
 */
export class SpriteManagerModel {

    #state: ModelState = { sprites: [], libraries: [], stateId: 0 };
    #savedStateId: number = 0;
    #nextId: number = 1;
    #nextStateId: number = 1;

    #undoStack: HistoryEntry[] = [];
    #redoStack: HistoryEntry[] = [];

    #listeners: (() => void)[] = [];

    onChange(listener: () => void) {
        this.#listeners.push(listener);
    }

    #notify() {
        this.#listeners.forEach(l => l());
    }

    /**
     * Replaces everything; clears undo history and marks the model as unchanged.
     */
    load(spriteDataList: SpriteData[]) {
        this.#state = { sprites: [], libraries: [], stateId: this.#nextStateId++ };
        this.#state.sprites = spriteDataList.map(sd => this.#createEntry({
            library: sd.series ?? "",
            index: sd.index ?? 0,
            width: sd.width,
            height: sd.height,
            image: sd.image,
            filename: sd.filename
        }));
        this.#state.libraries = this.#librariesOf(this.#state.sprites);
        this.#savedStateId = this.#state.stateId;
        this.#undoStack = [];
        this.#redoStack = [];
        this.#notify();
    }

    #createEntry(sprite: NewSprite): SpriteEntry {
        return { ...sprite, id: this.#nextId++ };
    }

    #librariesOf(sprites: SpriteEntry[], libraries: string[] = []): string[] {
        let set = new Set<string>(libraries);
        sprites.forEach(s => set.add(s.library));
        return Array.from(set).sort(compareLibraryNames);
    }

    /**
     * Runs mutator on a copy of the current state and makes the result the new state.
     */
    #change(label: string, mutator: (state: ModelState) => void) {
        let newState: ModelState = {
            sprites: this.#state.sprites.slice(),
            libraries: this.#state.libraries.slice(),
            stateId: this.#nextStateId++
        };
        mutator(newState);
        newState.libraries = this.#librariesOf(newState.sprites, newState.libraries);

        this.#undoStack.push({ state: this.#state, label: label });
        if (this.#undoStack.length > MAX_UNDO_STEPS) this.#undoStack.shift();
        this.#redoStack = [];
        this.#state = newState;
        this.#notify();
    }

    // ---------------------------------------------------------------- undo/redo

    canUndo(): boolean { return this.#undoStack.length > 0; }
    canRedo(): boolean { return this.#redoStack.length > 0; }
    undoLabel(): string | undefined { return this.#undoStack[this.#undoStack.length - 1]?.label; }
    redoLabel(): string | undefined { return this.#redoStack[this.#redoStack.length - 1]?.label; }

    undo(): string | undefined {
        let entry = this.#undoStack.pop();
        if (!entry) return undefined;
        this.#redoStack.push({ state: this.#state, label: entry.label });
        this.#state = entry.state;
        this.#notify();
        return entry.label;
    }

    redo(): string | undefined {
        let entry = this.#redoStack.pop();
        if (!entry) return undefined;
        this.#undoStack.push({ state: this.#state, label: entry.label });
        this.#state = entry.state;
        this.#notify();
        return entry.label;
    }

    isDirty(): boolean {
        return this.#state.stateId != this.#savedStateId;
    }

    // ---------------------------------------------------------------- queries

    getLibraries(): string[] {
        return this.#state.libraries;
    }

    hasLibrary(name: string): boolean {
        return this.#state.libraries.indexOf(name) >= 0;
    }

    getAllSprites(): SpriteEntry[] {
        return this.#state.sprites;
    }

    getSprite(id: number): SpriteEntry | undefined {
        return this.#state.sprites.find(s => s.id == id);
    }

    /**
     * Sprites of a library, sorted by index.
     */
    getSprites(library: string): SpriteEntry[] {
        return this.#state.sprites.filter(s => s.library == library).sort((a, b) => a.index - b.index || a.id - b.id);
    }

    nextFreeIndex(library: string): number {
        let max = -1;
        for (let s of this.#state.sprites) {
            if (s.library == library && s.index > max) max = s.index;
        }
        return max + 1;
    }

    findSprite(library: string, index: number): SpriteEntry | undefined {
        return this.#state.sprites.find(s => s.library == library && s.index == index);
    }

    /**
     * Returns an error message if name can't be used as (new) name of a library.
     */
    checkNewLibraryName(name: string, oldName?: string): string | null {
        let error = checkLibraryNameSyntax(name);
        if (error) return error;
        if (name != oldName && this.hasLibrary(name)) return M.nameAlreadyExists(name);
        return null;
    }

    /**
     * Problems that prevent saving. Most can't arise through the sprite manager's operations,
     * but spritesheets saved by older versions or imported from zip files may contain them.
     */
    getProblems(): ModelProblem[] {
        let problems: ModelProblem[] = [];

        for (let library of this.#state.libraries) {
            let sprites = this.getSprites(library);
            let nameError = checkLibraryNameSyntax(library);
            if (nameError && sprites.length > 0) {
                problems.push({ library: library, spriteIds: [], message: nameError });
            }

            let byIndex = new Map<number, number[]>();
            for (let s of sprites) {
                let list = byIndex.get(s.index);
                if (!list) byIndex.set(s.index, list = []);
                list.push(s.id);
            }
            byIndex.forEach((ids, index) => {
                if (ids.length > 1) problems.push({ library: library, spriteIds: ids, message: M.duplicateIndex(library, index) });
            });
        }

        return problems;
    }

    // ---------------------------------------------------------------- changes

    addLibrary(name: string) {
        this.#change(M.undoNewLibrary(name), state => { state.libraries.push(name); });
    }

    renameLibrary(oldName: string, newName: string) {
        if (oldName == newName) return;
        this.#change(M.undoRenameLibrary(oldName, newName), state => {
            state.libraries = state.libraries.map(l => l == oldName ? newName : l);
            state.sprites = state.sprites.map(s => s.library == oldName ? { ...s, library: newName } : s);
        });
    }

    deleteLibrary(name: string) {
        this.#change(M.undoDeleteLibrary(name), state => {
            state.libraries = state.libraries.filter(l => l != name);
            state.sprites = state.sprites.filter(s => s.library != name);
        });
    }

    /**
     * Adds sprites. A sprite that already exists with the same library and index is replaced if replaceExisting is
     * true; otherwise the new sprite gets the next free index.
     * Returns the ids of the new sprites.
     */
    addSprites(newSprites: NewSprite[], replaceExisting: boolean, label: string = M.undoAddSprites(newSprites.length)): number[] {
        let ids: number[] = [];
        this.#change(label, state => {
            for (let ns of newSprites) {
                let existing = state.sprites.findIndex(s => s.library == ns.library && s.index == ns.index);
                let entry = this.#createEntry(ns);
                if (existing >= 0) {
                    if (replaceExisting) {
                        state.sprites.splice(existing, 1);
                    } else {
                        entry = { ...entry, index: SpriteManagerModel.#nextFreeIndexIn(state, ns.library) };
                    }
                }
                state.sprites.push(entry);
                ids.push(entry.id);
            }
        });
        return ids;
    }

    /**
     * Replaces all sprites (import of a whole spritesheet).
     */
    replaceAll(newSprites: NewSprite[], label: string) {
        this.#change(label, state => {
            state.sprites = newSprites.map(ns => this.#createEntry(ns));
            state.libraries = [];
        });
    }

    deleteSprites(ids: number[]) {
        let idSet = new Set(ids);
        this.#change(M.undoDeleteSprites(ids.length), state => {
            state.sprites = state.sprites.filter(s => !idSet.has(s.id));
        });
    }

    /**
     * Gives the sprite a new index. If another sprite of the library has this index already, both sprites swap
     * their indices. Returns the other sprite in that case.
     */
    setIndex(id: number, newIndex: number): SpriteEntry | undefined {
        let sprite = this.getSprite(id);
        if (!sprite || sprite.index == newIndex) return undefined;
        let other = this.findSprite(sprite.library, newIndex);
        let label = other ? M.undoSwapIndices(sprite.index, newIndex) : M.undoChangeIndex(sprite.index, newIndex);
        this.#change(label, state => {
            state.sprites = state.sprites.map(s => {
                if (s.id == sprite.id) return { ...s, index: newIndex };
                if (other && s.id == other.id) return { ...s, index: sprite.index };
                return s;
            });
        });
        return other;
    }

    /**
     * Moves sprites to another library. They keep their indices if these are free in the target library,
     * otherwise they get the next free ones.
     */
    moveSprites(ids: number[], targetLibrary: string) {
        let idSet = new Set(ids);
        this.#change(M.undoMoveSprites(ids.length, targetLibrary), state => {
            let moving = state.sprites.filter(s => idSet.has(s.id) && s.library != targetLibrary)
                .sort((a, b) => a.index - b.index);
            let movingIds = new Set(moving.map(s => s.id));
            state.sprites = state.sprites.filter(s => !movingIds.has(s.id));

            let used = new Set(state.sprites.filter(s => s.library == targetLibrary).map(s => s.index));
            let toPlaceLater: SpriteEntry[] = [];
            for (let s of moving) {
                if (used.has(s.index)) {
                    toPlaceLater.push(s);
                } else {
                    used.add(s.index);
                    state.sprites.push({ ...s, library: targetLibrary });
                }
            }
            let next = used.size == 0 ? 0 : Math.max(...used) + 1;
            for (let s of toPlaceLater) {
                state.sprites.push({ ...s, library: targetLibrary, index: next++ });
            }
        });
    }

    /**
     * Gives the sprites of a library the indices 0, 1, 2, ... keeping their order.
     */
    renumber(library: string) {
        let sprites = this.getSprites(library);
        if (sprites.every((s, i) => s.index == i)) return;
        let newIndex = new Map<number, number>();
        sprites.forEach((s, i) => newIndex.set(s.id, i));
        this.#change(M.undoRenumber(library), state => {
            state.sprites = state.sprites.map(s => newIndex.has(s.id) ? { ...s, index: newIndex.get(s.id) } : s);
        });
    }

    /**
     * Fresh SpriteData objects for EditableSpritesheet (its packer modifies them).
     */
    toSpriteDataList(): SpriteData[] {
        return this.#state.sprites.map(s => ({
            image: s.image,
            width: s.width,
            height: s.height,
            series: s.library,
            index: s.index,
            filename: s.filename ?? ""
        }));
    }

    markSaved() {
        this.#savedStateId = this.#state.stateId;
        this.#notify();
    }

    static #nextFreeIndexIn(state: ModelState, library: string): number {
        let max = -1;
        for (let s of state.sprites) {
            if (s.library == library && s.index > max) max = s.index;
        }
        return max + 1;
    }

}
