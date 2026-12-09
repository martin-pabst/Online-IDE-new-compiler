import type { Error } from "../../../../common/Error";
import type { IRange } from "../../../../common/range/Range";
import { lm } from "../../../../../tools/language/LanguageManager";
import type { ConstantValue } from "../../../codegenerator/Expr";
import { ReplaceTokenQuickfix } from "../../../monacoproviders/quickfix/ReplaceTokenQuickfix";
import type { JavaMethod } from "../../../types/JavaMethod";
import { closest, ScratchBuiltinAssets } from "./ScratchBuiltinAssets";

/**
 * Checks the pictures and sounds a Scratch program names while it is written,
 * as Scratch for Java Studio's AssetLinter does on the desktop:
 *
 *     addCostume / addBackdrop / addCostumes / addSound / addAnimation
 *
 * A string with a file ending is a path, which has to be a file of the
 * workspace or one the page offers next to it; without one it is the name of
 * a built-in costume or sound. Formats the desktop library cannot read (MP3
 * among them, which the browser plays) are flagged too, so that a project
 * moves to the desktop without surprises. A wrong name gets "did you mean"
 * and a quick fix that puts the right one in.
 *
 * Only string literals are checked: "assets/" + weapon + ".png" is known only
 * when the program runs.
 */

/** A call the code generator found, with what it can know of the arguments. */
export type ScratchAssetCall = {
    method: string,
    parameterCount: number,
    args: { value: ConstantValue | undefined, range: IRange }[]
};

const ASSET_METHODS = new Set(["addCostume", "addBackdrop", "addCostumes", "addSound", "addAnimation"]);
const ERROR_ID = "scratchAsset";

const FILE_ENDING = /\.(png|jpe?g|gif|bmp|webp|svg|avif|wav|aiff?|au|ogg|oga|mp3|flac|m4a|aac|opus)$/i;
const DESKTOP_IMAGES = ["png", "jpg", "jpeg", "gif"];
const DESKTOP_SOUNDS = ["wav", "aiff", "aif", "au", "ogg"];

type Kind = "image" | "sound";

const Messages = {
    notBuiltinImage: (name: string) => lm({
        de: `"${name}" ist kein eingebautes Kostüm.`,
        en: `"${name}" is not a built-in costume.` }),
    notBuiltinSound: (name: string) => lm({
        de: `"${name}" ist kein eingebauter Klang.`,
        en: `"${name}" is not a built-in sound.` }),
    fileNotFound: (path: string) => lm({
        de: `Die Datei "${path}" gibt es nicht.`,
        en: `There is no file "${path}".` }),
    wrongCase: (path: string, actual: string) => lm({
        de: `Die Datei heißt "${actual}", nicht "${path}". Auf dem Rechner kommt es auf Groß- und Kleinschreibung an.`,
        en: `The file is called "${actual}", not "${path}". On the desktop upper and lower case matter.` }),
    builtinWithEnding: (path: string, name: string) => lm({
        de: `Eine Datei "${path}" gibt es nicht. Das eingebaute Kostüm heißt "${name}", ohne ".png".`,
        en: `There is no file "${path}". The built-in costume is called "${name}", without ".png".` }),
    mp3: () => lm({
        de: `MP3 spielt nur der Browser ab, Scratch for Java auf dem Rechner nicht. Wandle den Klang in WAV oder OGG um.`,
        en: `Only the browser plays MP3, Scratch for Java on the desktop does not. Convert the sound to WAV or OGG.` }),
    notAnImage: (ending: string) => lm({
        de: `Eine .${ending}-Datei ist kein Bild. Bilder: PNG, JPG, GIF.`,
        en: `A .${ending} file is not a picture. Pictures: PNG, JPG, GIF.` }),
    notASound: (ending: string) => lm({
        de: `Eine .${ending}-Datei ist kein Klang. Klänge: WAV, OGG, AIFF, AU.`,
        en: `A .${ending} file is not a sound. Sounds: WAV, OGG, AIFF, AU.` }),
    desktopCannotRead: (ending: string) => lm({
        de: `.${ending} zeigt nur der Browser an, Scratch for Java auf dem Rechner nicht. Bilder: PNG, JPG, GIF.`,
        en: `Only the browser shows .${ending}, Scratch for Java on the desktop does not. Pictures: PNG, JPG, GIF.` }),
    animationFrames: (pattern: string, missing: string[]) => lm({
        de: `Das Muster "${pattern}" ergibt Kostüme, die es nicht gibt: ${missing.join(", ")}.`,
        en: `The pattern "${pattern}" names costumes that do not exist: ${missing.join(", ")}.` }),
    didYouMean: (names: string[]) => lm({
        de: ` Meintest du ${names.map(n => `"${n}"`).join(" oder ")}?`,
        en: ` Did you mean ${names.map(n => `"${n}"`).join(" or ")}?` }),
    replaceBy: (name: string) => lm({ de: `Durch "${name}" ersetzen`, en: `Replace by "${name}"` }),
};

/** Called by the code generator for every method call it has resolved. */
export function recordScratchAssetCall(calls: ScratchAssetCall[], method: JavaMethod | undefined,
    args: { value: ConstantValue | undefined, range: IRange }[]) {
    if (!method || !ASSET_METHODS.has(method.identifier)) return;
    const owner = method.classEnumInterface;
    // the library's Sprite and Stage, not a class of the program that happens to be called so
    if (!owner?.module?.isLibraryModule || !["Sprite", "Stage"].includes(owner.identifier)) return;
    calls.push({ method: method.identifier, parameterCount: method.parameters.length, args });
}

type CheckedModule = { scratchAssetCalls: ScratchAssetCall[], errors: Error[], quickfixes: { error?: Error }[] };

/**
 * Replaces the module's asset warnings by those for the files there are now.
 * `files` are the paths a program can load; undefined when they are not known
 * (a page that does not list the files next to it), and then paths are not
 * checked, only built-in names.
 */
export function checkScratchAssets(module: CheckedModule, files: string[] | undefined) {
    module.errors = module.errors.filter(error => error.id !== ERROR_ID);
    module.quickfixes = module.quickfixes.filter(quickfix => quickfix.error?.id !== ERROR_ID);
    if (module.scratchAssetCalls.length == 0) return;

    const checker = new Checker(module, files);
    for (const call of module.scratchAssetCalls) checker.check(call);
}

class Checker {

    private exact: Set<string> | undefined;
    private byLowerCase: Map<string, string> | undefined;

    constructor(private module: CheckedModule, private files: string[] | undefined) {
        if (files) {
            this.exact = new Set(files);
            this.byLowerCase = new Map(files.map(file => [file.toLowerCase(), file]));
        }
    }

    check(call: ScratchAssetCall) {
        const args = call.args;
        switch (call.method) {
            case "addCostume":
            case "addBackdrop":
                // addCostume(path), addCostume(name, path[, x, y, w, h]), addBackdrop(name, path[, stretch])
                this.checkArgument(args[args.length == 1 ? 0 : 1], "image");
                break;
            case "addSound":
                this.checkArgument(args[args.length == 1 ? 0 : 1], "sound");
                break;
            case "addCostumes":
                this.checkArgument(args[1], "image");
                break;
            case "addAnimation":
                if (call.parameterCount == 5) this.checkArgument(args[1], "image");     // a sprite sheet
                else this.checkAnimation(call);
                break;
        }
    }

    private checkArgument(arg: ScratchAssetCall["args"][number] | undefined, kind: Kind) {
        if (!arg || typeof arg.value !== "string" || arg.value == "") return;
        this.checkReference(arg.value, kind, arg.range);
    }

    /** addAnimation(name, "bunny1_walk%d", 2) or (name, pattern, from, to): every frame has to be there. */
    private checkAnimation(call: ScratchAssetCall) {
        const pattern = call.args[1];
        if (!pattern || typeof pattern.value !== "string") return;
        const numbers = call.args.slice(2).map(arg => arg.value);
        if (numbers.some(n => typeof n !== "number")) return;
        let from = 1, to = numbers[0] as number;
        if (call.parameterCount == 4) { from = numbers[0] as number; to = numbers[1] as number; }
        if (!/%(0\d+)?d/.test(pattern.value)) {
            this.checkReference(pattern.value, "image", pattern.range);
            return;
        }
        if (Math.abs(to - from) > 200) return;

        const frames: string[] = [];
        const step = to >= from ? 1 : -1;
        for (let i = 0; i <= Math.abs(to - from); i++) {
            const n = from + i * step;
            frames.push(pattern.value.replace(/%(0(\d+))?d/, (_m, _pad, width) => width ? String(n).padStart(parseInt(width), "0") : String(n)));
        }
        const missing = frames.filter(frame => !this.exists(frame, "image"));
        if (missing.length == 0) return;
        if (missing.length == 1 && frames.length == 1) {
            this.checkReference(missing[0], "image", pattern.range);
            return;
        }
        this.warn(pattern.range, Messages.animationFrames(pattern.value, missing.slice(0, 5)) + (missing.length > 5 ? " …" : ""));
    }

    private exists(reference: string, kind: Kind): boolean {
        if (FILE_ENDING.test(reference)) return !this.exact || this.exact.has(normalize(reference));
        return kind == "image" ? ScratchBuiltinAssets.hasImage(reference) : ScratchBuiltinAssets.hasSound(reference);
    }

    private checkReference(reference: string, kind: Kind, range: IRange) {
        const ending = FILE_ENDING.exec(reference)?.[1].toLowerCase();
        if (!ending) {
            this.checkBuiltin(reference, kind, range);
            return;
        }

        const isImageEnding = /^(png|jpe?g|gif|bmp|webp|svg|avif)$/.test(ending);
        if (kind == "sound" && isImageEnding) return this.warn(range, Messages.notASound(ending));
        if (kind == "image" && !isImageEnding) return this.warn(range, Messages.notAnImage(ending));

        const path = normalize(reference);
        if (this.exact && !this.exact.has(path)) {
            const sameButCase = this.byLowerCase!.get(path.toLowerCase());
            if (sameButCase) return this.warn(range, Messages.wrongCase(reference, sameButCase), [sameButCase]);

            const bare = reference.replace(/\.png$/i, "");
            if (kind == "image" && bare != reference && ScratchBuiltinAssets.hasImage(bare)) {
                return this.warn(range, Messages.builtinWithEnding(reference, bare), [bare]);
            }

            const suggestions = closest(path, this.files!, 2);
            return this.warn(range, Messages.fileNotFound(reference) + (suggestions.length ? Messages.didYouMean(suggestions) : ""), suggestions);
        }

        // it is there, but the desktop cannot read it
        if (ending == "mp3") return this.warn(range, Messages.mp3());
        if (kind == "image" && !DESKTOP_IMAGES.includes(ending)) return this.warn(range, Messages.desktopCannotRead(ending));
        if (kind == "sound" && !DESKTOP_SOUNDS.includes(ending)) return this.warn(range, Messages.desktopCannotRead(ending));
    }

    private checkBuiltin(name: string, kind: Kind, range: IRange) {
        if (kind == "image" ? ScratchBuiltinAssets.hasImage(name) : ScratchBuiltinAssets.hasSound(name)) return;

        // a file of the workspace or page without its ending, "assets/held"
        const withEnding = this.files?.filter(file => file.replace(FILE_ENDING, "") == normalize(name)) ?? [];
        const suggestions = withEnding.length > 0 ? withEnding.slice(0, 2) : ScratchBuiltinAssets.suggest(name, kind, 3);
        const message = kind == "image" ? Messages.notBuiltinImage(name) : Messages.notBuiltinSound(name);
        this.warn(range, message + (suggestions.length ? Messages.didYouMean(suggestions) : ""), suggestions);
    }

    private warn(range: IRange, message: string, replacements: string[] = []) {
        const error: Error = { range, message, id: ERROR_ID, level: "warning" };
        this.module.errors.push(error);
        for (const replacement of replacements) {
            this.module.quickfixes.push(new ReplaceTokenQuickfix(range, JSON.stringify(replacement), Messages.replaceBy(replacement), error));
        }
    }
}

function normalize(path: string): string {
    return path.replace(/^\.\//, "").replace(/^\/+/, "");
}
