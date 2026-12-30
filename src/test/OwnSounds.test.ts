/**
 * Own sounds of workspaces: file types, identifiers, constants in Java and Python. (Playing needs a browser.)
 */
import { Interpreter } from "../compiler/common/interpreter/Interpreter";   // has to be imported before JavaCompiler (import cycle)
import { describe, expect, test, vi } from "vitest";
import { detectSoundMimeType } from "../client/sounds/SoundFileType";
import { getSoundIdentifierForFile, isValidSoundIdentifier } from "../client/sounds/SoundIdentifiers";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import type { JavaClass } from "../compiler/java/types/JavaClass";
import { PythonCompiler } from "../compiler/python/PythonCompiler";
import { getSystemStub, setOwnSoundsOfSystemStub } from "../compiler/python/languageserver/SystemStub";
import { SoundTools } from "../tools/SoundTools";
import { getHost } from "./PythonTestHarness";
import { StoreOutputPrintManager } from "./StoreOutputPrintManager";

/** same cases as in SoundTypeTest.java of the server */
describe("type of sound files", () => {
    const detect = (latin1: string) => detectSoundMimeType(Uint8Array.from(latin1, c => c.charCodeAt(0)));
    const mp3 = "\xff\xfb\x90\x44....", aac = "\xff\xf1\x50\x80....";

    test("accepted types", () => {
        expect(detect("OggS\0\x02............\x01vorbis...")).toBe("audio/ogg");
        expect(detect("OggS\0\x02............OpusHead...")).toBe("audio/ogg; codecs=opus");
        expect(detect("\0\0\0\x20ftypM4A ....")).toBe("audio/mp4");
        expect(detect("\x1a\x45\xdf\xa3....\x42\x82\x84webm....")).toBe("audio/webm");
        expect(detect(mp3)).toBe("audio/mpeg");
        expect(detect(aac)).toBe("audio/aac");
        expect(detect("\xff\xf9\x50\x80....")).toBe("audio/aac");
    });

    test("ID3 tags are skipped", () => {
        const tag = "ID3\x04\0\0\0\0\x01\x02" + "x".repeat(130);
        expect(detect(tag + mp3)).toBe("audio/mpeg");
        expect(detect(tag + aac)).toBe("audio/aac");
        expect(detect(tag + "\0\0\0" + mp3)).toBe("audio/mpeg");
        expect(detect(tag)).toBeUndefined();
        expect(detect("ID3\x04\0\0\x7f\x7f\x7f\x7f")).toBeUndefined();
    });

    test("other files", () => {
        for (const content of ["", "O", "OggS", "OggS.....\x7fFLAC", "RIFF....WAVEfmt ", "\x89PNG\r\n", "<html>", "\xff\xd8\xff\xe0..JFIF",
            "\x1a\x45\xdf\xa3....matroska", "\xff\xfd\x90\x44 layer II", "\xff\xff\xff\xff"]) {
            expect(detect(content), content).toBeUndefined();
        }
    });
});

describe("identifiers of sounds", () => {
    test("valid and invalid ones", () => {
        for (const valid of ["bell", "_1", "türe", "laser_shoot", "x".repeat(30)]) expect(isValidSoundIdentifier(valid), valid).toBe(true);
        for (const invalid of ["", "1a", "a b", "a-b", "a$b", "class", "None", "play_sound", "stopAllSounds", "x".repeat(31)]) {
            expect(isValidSoundIdentifier(invalid), invalid).toBe(false);
        }
    });

    test("default identifier for a file", () => {
        const identifier = (filename: string, ...used: string[]) => getSoundIdentifierForFile(filename, used);
        expect(identifier("bell.mp3")).toBe("bell");
        expect(identifier("my bell-1.2.mp3")).toBe("mybell12");
        expect(identifier("Glo\u0308ckchen.ogg")).toBe("Glöckchen");
        expect(identifier("(!).mp3")).toBe("sound");
        expect(identifier(".mp3")).toBe("sound");
        expect(identifier("8bit.mp3")).toBe("_8bit");
        expect(identifier("class.mp3")).toBe("class_");
        expect(identifier("stop_all_sounds.mp3")).toBe("stop_all_sounds_");
        expect(identifier("_.mp3")).toBe("__");
        expect(identifier("bell.mp3", "bell")).toBe("bell_2");
        expect(identifier("bell.mp3", "bell", "bell_2")).toBe("bell_3");
        expect(identifier("Bell.mp3", "bell")).toBe("Bell");
        expect(identifier("x".repeat(40) + ".mp3")).toBe("x".repeat(30));
        expect(identifier("x".repeat(40) + ".mp3", "x".repeat(30))).toBe("x".repeat(28) + "_2");
    });
});

describe("own sounds in Java", () => {
    async function run(compiler: JavaCompiler, program: string): Promise<{ output: string, errors: string[], played: string[], stopped: number }> {
        const file = new CompilerFile("Main.java");
        file.setText(program);
        compiler.setFiles([file]);
        const executable = await compiler.compileIfDirty();
        const errors = compiler.findModuleByFile(file)!.errors.filter(e => e.level == "error").map(e => e.id ?? e.message);
        const printManager = new StoreOutputPrintManager();
        const interpreter = new Interpreter({ printManager });
        const play = vi.spyOn(interpreter.soundPlayer, "play").mockImplementation(() => { });
        const stopAll = vi.spyOn(interpreter.soundPlayer, "stopAll");
        if (errors.length == 0) {
            interpreter.setExecutable(executable);
            interpreter.runMainProgramSynchronously();
        }
        return { output: printManager.output, errors, played: play.mock.calls.map(call => call[0]), stopped: stopAll.mock.calls.length };
    }

    const soundFields = (compiler: JavaCompiler) => (<JavaClass>compiler.getType("Sound")).fields;

    test("constants, playSound and stopAllSounds", async () => {
        const compiler = new JavaCompiler();
        // "length", "name": can't be static members of javascript classes
        compiler.setOwnSounds(["glocke", "length", "name"]);
        const result = await run(compiler, "Sound.playSound(Sound.glocke);\nSound.playSound(Sound.length);\nSound.playSound(Sound.short_bell);\nprintln(Sound.name);\nSound.stopAllSounds();");
        expect(result.errors).toEqual([]);
        expect(result.played).toEqual(["glocke", "length", "short_bell"]);
        expect(result.output.trim()).toBe("name");
        expect(result.stopped).toBeGreaterThan(0);
    });

    test("sounds of the previous workspace are removed, replaced built-in ones come back", async () => {
        const compiler = new JavaCompiler();
        const builtIn = soundFields(compiler).slice();
        compiler.setOwnSounds(["glocke", "short_bell"]);
        const replaced = soundFields(compiler).filter(field => field.identifier == "short_bell");
        expect(replaced.length).toBe(1);
        expect(builtIn).not.toContain(replaced[0]);

        compiler.setOwnSounds([]);
        expect(soundFields(compiler)).toEqual(builtIn);
        expect((await run(compiler, "Sound.playSound(Sound.glocke);")).errors.length).toBe(1);
    });

    test("other libraries: the constants are kept", () => {
        const compiler = new JavaCompiler();
        compiler.setOwnSounds(["glocke"]);
        const before = compiler.getType("Sound");
        compiler.setLibraries(["gng"]);
        expect(compiler.getType("Sound")).not.toBe(before);
        expect(soundFields(compiler).some(field => field.identifier == "glocke")).toBe(true);
    });
});

describe("own sounds in Python", () => {
    test("constants, play_sound and stop_all_sounds", async () => {
        const host = await getHost();
        async function run(ownSounds: string[], program: string): Promise<{ type: string, message: any }[]> {
            const file = new CompilerFile("main.py");
            file.setText(program);
            const compiler = new PythonCompiler();
            compiler.setFiles([file]);
            const interpreter = new Interpreter({ printManager: new StoreOutputPrintManager() });
            interpreter.soundPlayer.setOwnSounds(ownSounds.map(identifier => ({ identifier })));
            const messages: { type: string, message: any }[] = [];
            const listener = (message: any) => { messages.push({ type: message.type, message }); };
            host.addListener(listener);
            try {
                interpreter.setExecutable(compiler.compileIfDirty());
                interpreter.runMainProgramSynchronously();
            } finally {
                host.removeListener(listener);
            }
            return messages;
        }
        const error = (messages: { type: string, message: any }[]) => messages.find(m => m.type == "done")!.message.error;

        let messages = await run(["glocke", "short_bell"], "from system import *\nassert Sound.glocke == 'glocke'\nassert 'glocke' in dir(Sound)\nassert dir(Sound).count('short_bell') == 1\nSound.play_sound(Sound.glocke)\nSound.stop_all_sounds()");
        expect(error(messages)).toBeNull();
        expect(messages.filter(m => m.type == "playSound").map(m => m.message.sound)).toEqual(["glocke"]);
        expect(messages.some(m => m.type == "stopAllSounds")).toBe(true);

        // the module stays loaded, the next workspace has other sounds
        messages = await run([], "from system import *\nSound.play_sound(Sound.short_bell)\nSound.glocke");
        expect(error(messages).type).toBe("AttributeError");
        expect(error(messages).line).toBe(3);
    }, 30_000);

    test("stub for the language server", () => {
        const count = (name: string) => getSystemStub().split(`    ${name}: ClassVar[str]\n`).length - 1;
        const ide = {};
        expect(setOwnSoundsOfSystemStub(ide, ["glocke", "short_bell"])).toBe(true);
        expect(setOwnSoundsOfSystemStub(ide, ["glocke", "short_bell"])).toBe(false);
        expect([count("glocke"), count("short_bell"), count("shoot")]).toEqual([1, 1, 1]);
        expect(setOwnSoundsOfSystemStub(ide, [])).toBe(true);
        expect([count("glocke"), count("short_bell")]).toEqual([0, 1]);
        expect(SoundTools.sounds.length).toBeGreaterThan(0);
    });
});
