import { RuntimeExceptionClass } from "../../system/javalang/RuntimeException";
import { ScratchShapeClass } from "./ScratchShapeClasses";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "../../system/javalang/ObjectClassStringClass";
import { desktopOnly, desktopOnlyValue } from "./ScratchUnsupported";
import { SRC } from "./ScratchLibraryComments";

/**
 * The parts of Scratch for Java that a browser cannot provide: GIF recording
 * and the file system.
 *
 * They are declared so that a program written against the desktop library still
 * compiles and runs here. Every method prints a one-time notice (see
 * ScratchUnsupported.ts) and then does nothing, so the rest of the program is
 * unaffected.
 */

const RECORDER_HINT = "Aufnahmen gibt es nur in der Desktop-Version. / Recording is desktop only.";

/** 7.0 keeps only GifRecorder; Recorder, FFmpegRecorder and FrameRecorder are gone. */
export class ScratchGifRecorderClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.recorder", signature: "class GifRecorder extends Object", comment: SRC.gifRecorderClassComment },
        { type: "method", signature: "GifRecorder(string path)", native: ScratchGifRecorderClass.prototype._c1, comment: SRC.gifRecorderConstructorComment },
        { type: "method", signature: "void start()", native: ScratchGifRecorderClass.prototype._start, comment: SRC.recorderStartComment },
        { type: "method", signature: "void stop()", native: ScratchGifRecorderClass.prototype._stop, comment: SRC.recorderStopComment },
        { type: "method", signature: "void snapshot()", native: ScratchGifRecorderClass.prototype._snapshot, comment: SRC.gifRecorderSnapshotComment },
    ];
    static type: NonPrimitiveType;

    _c1(_path: string) { desktopOnly("GifRecorder", RECORDER_HINT); return this; }
    _start() { desktopOnly("GifRecorder.start()", RECORDER_HINT); }
    _stop() { desktopOnly("GifRecorder.stop()", RECORDER_HINT); }
    _snapshot() { desktopOnly("GifRecorder.snapshot()", RECORDER_HINT); }
}

const HEADLESS_HINT = "Ein Spiel ohne Fenster läuft nur in der Desktop-Version (für Tests). / A game without a window runs on the desktop only (for tests).";

/**
 * org.openpatch.scratch.HeadlessGame: runs a game without a window, tick by tick, for tests.
 * A browser always has its window, so every method prints the notice and does nothing; the
 * getters answer as a game that never ran.
 */
export class ScratchHeadlessGameClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch", signature: "class HeadlessGame extends Object", comment: SRC.headlessGameClassComment },
        { type: "method", signature: "HeadlessGame(int width, int height)", native: ScratchHeadlessGameClass.prototype._c2, comment: SRC.headlessGameConstructorComment },
        { type: "method", signature: "Window getWindow()", native: ScratchHeadlessGameClass.prototype._getWindow, comment: SRC.headlessGameGetWindowComment },
        { type: "method", signature: "void setStage(Stage stage)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameSetStageComment },
        { type: "method", signature: "Stage getStage()", native: ScratchHeadlessGameClass.prototype._getNull, comment: SRC.headlessGameGetStageComment },
        { type: "method", signature: "long getTicks()", native: ScratchHeadlessGameClass.prototype._getTicks, comment: SRC.headlessGameGetTicksComment },
        { type: "method", signature: "boolean hasEnded()", native: ScratchHeadlessGameClass.prototype._hasEnded, comment: SRC.headlessGameHasEndedComment },
        { type: "method", signature: "void runTicks(int ticks)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameRunTicksComment },
        { type: "method", signature: "void runSeconds(double seconds)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameRunSecondsComment },
        { type: "method", signature: "boolean runUntil(BooleanSupplier condition, int maxTicks)", native: ScratchHeadlessGameClass.prototype._runUntil, comment: SRC.headlessGameRunUntilComment },
        { type: "method", signature: "void pressKey(KeyCode key)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGamePressKeyComment },
        { type: "method", signature: "void releaseKey(KeyCode key)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameReleaseKeyComment },
        { type: "method", signature: "void typeText(string text)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameTypeTextComment },
        { type: "method", signature: "void moveMouse(double x, double y)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameMoveMouseComment },
        { type: "method", signature: "void pressMouse(MouseCode button)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGamePressMouseComment },
        { type: "method", signature: "void releaseMouse(MouseCode button)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameReleaseMouseComment },
        { type: "method", signature: "void click(double x, double y)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameClickComment },
        { type: "method", signature: "void turnMouseWheel(double steps)", native: ScratchHeadlessGameClass.prototype._unsupported, comment: SRC.headlessGameTurnMouseWheelComment },
        { type: "method", signature: "Pixels getPixels()", native: ScratchHeadlessGameClass.prototype._getNull, comment: SRC.headlessGameGetPixelsComment },
    ];
    static type: NonPrimitiveType;

    _c2(_width: number, _height: number) { desktopOnly("HeadlessGame", HEADLESS_HINT); return this; }
    _getWindow(): any { return desktopOnlyValue("HeadlessGame.getWindow()", null, HEADLESS_HINT); }
    _getNull(): any { return desktopOnlyValue("HeadlessGame", null, HEADLESS_HINT); }
    _getTicks(): number { return desktopOnlyValue("HeadlessGame.getTicks()", 0, HEADLESS_HINT); }
    _hasEnded(): boolean { return desktopOnlyValue("HeadlessGame.hasEnded()", false, HEADLESS_HINT); }
    _runUntil(_condition: any, _maxTicks: number): boolean { return desktopOnlyValue("HeadlessGame.runUntil()", false, HEADLESS_HINT); }
    _unsupported() { desktopOnly("HeadlessGame", HEADLESS_HINT); }
}

const FILE_HINT = "Auf Dateien kann im Browser nicht zugegriffen werden. / Files are not accessible in the browser.";

/** org.openpatch.scratch.save.File (7.0 members; desktop only in the browser) */
export class ScratchFileClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.save", signature: "class File extends Object", comment: SRC.fileClassComment },
        { type: "method", signature: "File()", native: ScratchFileClass.prototype._c0, comment: SRC.fileConstructorComment },
        { type: "method", signature: "static void save(string path, Object value)", native: ScratchFileClass._save, comment: SRC.fileSaveComment },
        { type: "method", signature: "static Object load(string path, Class type)", native: ScratchFileClass._load, comment: SRC.fileLoadComment },
        { type: "method", signature: "static Object loadOrCreate(string path, Class type)", native: ScratchFileClass._loadOrCreate, comment: SRC.fileLoadOrCreateComment },
    ];
    static type: NonPrimitiveType;

    _c0() { desktopOnly("File", FILE_HINT); return this; }
    static _save(_path: string, _value: any) { desktopOnly("File.save()", FILE_HINT); }
    static _load(_path: string, _type: any): any { return desktopOnlyValue("File.load()", null, FILE_HINT); }
    static _loadOrCreate(_path: string, _type: any): any { return desktopOnlyValue("File.loadOrCreate()", null, FILE_HINT); }
}

/** One object out of a Tiled object layer. */
export class ScratchMapObjectClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.tiled", signature: "class MapObject extends Object", comment: SRC.mapObjectClassComment },
        // upstream's data classes are made by its TMX reader, and have the default constructor
        { type: "method", signature: "MapObject()", native: ScratchMapObjectClass.prototype._c0 },
        { type: "method", signature: "Shape getShape()", native: ScratchMapObjectClass.prototype._getShape },
        { type: "field", signature: "double height" },
        { type: "field", signature: "int id" },
        { type: "field", signature: "string name" },
        { type: "field", signature: "double rotation" },
        { type: "field", signature: "boolean visible" },
        { type: "field", signature: "double width" },
        { type: "field", signature: "string type" },
        { type: "field", signature: "double x" },
        { type: "field", signature: "double y" },
        { type: "method", signature: "int getPropertyInt(string name)", native: ScratchMapObjectClass.prototype._getPropertyInt, comment: SRC.mapObjectGetPropertyIntComment },
        { type: "method", signature: "string getProperty(string name)", native: ScratchMapObjectClass.prototype._getProperty, comment: SRC.mapObjectGetPropertyComment },
        { type: "method", signature: "float getPropertyFloat(string name)", native: ScratchMapObjectClass.prototype._getPropertyFloat, comment: SRC.mapObjectGetPropertyFloatComment },
        { type: "method", signature: "boolean getPropertyBoolean(string name)", native: ScratchMapObjectClass.prototype._getPropertyBoolean, comment: SRC.mapObjectGetPropertyBooleanComment },
        { type: "method", signature: "void setClassName(string name)", native: ScratchMapObjectClass.prototype._setClassName, comment: SRC.mapObjectSetClassNameComment },
        { type: "field", signature: "boolean ellipse" },
        { type: "field", signature: "boolean point" },
        { type: "field", signature: "Property[] properties" },
    ];
    static type: NonPrimitiveType;

    id = 0; name = ""; type = ""; x = 0; y = 0; width = 0; height = 0; rotation = 0; visible = true;
    customProperties = new Map<string, string>();
    shape = ScratchShapeClass.of([]);
    isPoint = false;
    isPolygon = false;
    _getProperty(name: string): string {
        const value = this.customProperties.get(name);
        if (value === undefined) throw new RuntimeExceptionClass(`Property '${name}' does not exist on map object '${this.name}'.`);
        return value;
    }
    _getPropertyInt(name: string): number {
        const value = this._getProperty(name);
        if (!/^[+-]?\d+$/.test(value) || Number(value) < -2147483648 || Number(value) > 2147483647) throw new RuntimeExceptionClass(`Not an integer: '${value}'`);
        return Number(value);
    }
    _getPropertyFloat(name: string): number {
        const value = this._getProperty(name), result = Number(value);
        if (Number.isNaN(result) && value !== "NaN") throw new RuntimeExceptionClass(`Not a number: '${value}'`);
        return Math.fround(result);
    }
    _getPropertyBoolean(name: string): boolean { return this._getProperty(name).toLowerCase() === "true"; }
    _getShape(): ScratchShapeClass { return ScratchShapeClass.of(this.shape.points.map(point => ({ ...point }))); }
    _setClassName(name: string) { (this as any).className = name; }
    _c0() { return this; }

}

/** A key/value pair attached to a Tiled object. */
export class ScratchPropertyClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.tiled", signature: "class Property extends Object", comment: SRC.propertyClassComment },
        { type: "method", signature: "Property()", native: ScratchPropertyClass.prototype._c0 },
        { type: "method", signature: "void setText(String text)", native: ScratchPropertyClass.prototype._setText, comment: SRC.propertySetTextComment },
        { type: "field", signature: "String name" },
        { type: "field", signature: "String type" },
        { type: "field", signature: "String value" },
        { type: "field", signature: "Property[] properties" },
    ];
    static type: NonPrimitiveType;
    _setText(text: string) { (this as any).text = text; }
    _c0() { return this; }
}

/** The image a Tiled tileset refers to. */
export class ScratchTilesetImageClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.tiled", signature: "class TilesetImage extends Object", comment: SRC.tilesetImageClassComment },
        { type: "field", signature: "String source" },
        { type: "field", signature: "int width" },
        { type: "field", signature: "int height" },
        { type: "method", signature: "TilesetImage()", native: ScratchTilesetImageClass.prototype._c0 },
    ];
    static type: NonPrimitiveType;
    _c0() { return this; }
}
