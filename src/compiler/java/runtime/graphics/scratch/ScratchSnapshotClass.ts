import * as PIXI from "pixi.js";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "../../system/javalang/ObjectClassStringClass";
import { RuntimeExceptionClass } from "../../system/javalang/RuntimeException";
import { Layer, LayerEnum } from "./LayerEnum";
import { ScratchColorClass } from "./ScratchColorClass";
import { ScratchLayerName, ScratchLayers, scratchNamedCanvases } from "./ScratchLayers";
import { SRC } from "./ScratchLibraryComments";
import { ScratchPixelsClass } from "./ScratchPixels";
import { isScratchShaderFilter } from "./ScratchShaders";
import { activeScratchStage } from "./ScratchStages";

type SnapshotStage = {
    scratchLayers?: ScratchLayers;
    world: { width: number, height: number, app?: { renderer?: PIXI.Renderer } };
    _getColor?(): ScratchColorClass | undefined;
    penArea?(): { width: number, height: number };
};

/** What each world layer is made of here: its pen and stamp canvases, then its sprites. */
const CANVASES: Record<number, ScratchLayerName[]> = {
    [Layer.BACKGROUND]: ["pen", "backgroundStamps"],
    // the browser draws MAIN's pens with BACKGROUND's, into "pen"
    [Layer.MAIN]: [],
    [Layer.FOREGROUND]: ["foregroundStamps"],
};
const SPRITES: Record<number, ScratchLayerName> = {
    [Layer.BACKGROUND]: "backgroundSprites",
    [Layer.MAIN]: "sprites",
    [Layer.FOREGROUND]: "foregroundSprites",
};

/**
 * org.openpatch.scratch.Snapshot: a picture of a part of the stage's world - the backdrop,
 * the pen canvases and the sprites, without texts, shaders and the UI layer - as Pixels.
 * The area is in world coordinates, x and y its left and bottom edge, whatever the camera
 * shows; it is drawn into a texture of the asked size and read back.
 */
export class ScratchSnapshotClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch", signature: "class Snapshot extends Object", comment: SRC.snapshotClassComment },
        { type: "method", signature: "static Snapshot of(Stage stage)", native: ScratchSnapshotClass._of, comment: SRC.snapshotOfComment },
        { type: "method", signature: "Snapshot area(double x, double y, double width, double height)", native: ScratchSnapshotClass.prototype._area, comment: SRC.snapshotAreaComment },
        { type: "method", signature: "Snapshot size(int width, int height)", native: ScratchSnapshotClass.prototype._size, comment: SRC.snapshotSizeComment },
        { type: "method", signature: "Snapshot layers(Layer... layers)", native: ScratchSnapshotClass.prototype._layers, comment: SRC.snapshotLayersComment },
        { type: "method", signature: "Snapshot withoutSprites()", native: ScratchSnapshotClass.prototype._withoutSprites, comment: SRC.snapshotWithoutSpritesComment },
        { type: "method", signature: "Snapshot withoutBackdrop()", native: ScratchSnapshotClass.prototype._withoutBackdrop, comment: SRC.snapshotWithoutBackdropComment },
        { type: "method", signature: "Snapshot withoutCanvas(string name)", native: ScratchSnapshotClass.prototype._withoutCanvas, comment: SRC.snapshotWithoutCanvasComment },
        { type: "method", signature: "Snapshot onlyCanvas(string name)", native: ScratchSnapshotClass.prototype._onlyCanvas, comment: SRC.snapshotOnlyCanvasComment },
        { type: "method", signature: "Pixels take()", native: ScratchSnapshotClass.prototype._take, comment: SRC.snapshotTakeComment },
    ];
    static type: NonPrimitiveType;

    private stage!: SnapshotStage;
    private left = 0;
    private bottom = 0;
    private width = 1;
    private height = 1;
    private pixelWidth = 1;
    private pixelHeight = 1;
    private layerSet = new Set<Layer>([Layer.BACKGROUND, Layer.MAIN, Layer.FOREGROUND]);
    private without = new Set<string>();
    private backdrop = true;
    private sprites = true;
    private only: string | null = null;

    static _of(stage: SnapshotStage): ScratchSnapshotClass {
        if (!stage) throw new RuntimeExceptionClass("Snapshot.of braucht eine Bühne / needs a stage");
        const snapshot = new ScratchSnapshotClass();
        snapshot.stage = stage;
        const area = stage.penArea?.() ?? { width: stage.world.width, height: stage.world.height };
        snapshot._area(-area.width / 2, -area.height / 2, area.width, area.height);
        return snapshot;
    }

    _area(x: number, y: number, width: number, height: number): ScratchSnapshotClass {
        this.left = x;
        this.bottom = y;
        this.width = Math.max(1e-9, width);
        this.height = Math.max(1e-9, height);
        this.pixelWidth = Math.max(1, Math.round(width));
        this.pixelHeight = Math.max(1, Math.round(height));
        return this;
    }

    _size(width: number, height: number): ScratchSnapshotClass {
        this.pixelWidth = Math.max(1, Math.trunc(width));
        this.pixelHeight = Math.max(1, Math.trunc(height));
        return this;
    }

    /** the UI layer is not in the world, so it is never in a snapshot */
    _layers(layers: LayerEnum[] | null): ScratchSnapshotClass {
        this.layerSet.clear();
        for (const layer of layers ?? []) {
            if (layer && layer.ordinal !== Layer.UI) this.layerSet.add(layer.ordinal as Layer);
        }
        return this;
    }

    _withoutSprites(): ScratchSnapshotClass { this.sprites = false; return this; }
    _withoutBackdrop(): ScratchSnapshotClass { this.backdrop = false; return this; }
    _withoutCanvas(name: string): ScratchSnapshotClass { if (name) this.without.add(name); return this; }
    _onlyCanvas(name: string): ScratchSnapshotClass { this.only = name ?? null; return this; }

    _take(): ScratchPixelsClass {
        const stage = this.stage;
        const layers = stage?.scratchLayers;
        const renderer = stage?.world?.app?.renderer ?? activeScratchStage<SnapshotStage>()?.world?.app?.renderer;
        if (!layers || !renderer) {
            throw new RuntimeExceptionClass("Snapshot.take braucht eine Bühne in einem Fenster / needs a stage in a window");
        }
        const named = scratchNamedCanvases(stage);
        // what shows: everything of the camera's that this snapshot asks for
        const shown = new Set<PIXI.Container>();
        if (this.only !== null) {
            const canvas = named.find(c => c.name === this.only);
            if (canvas) shown.add(canvas.container);
        } else {
            if (this.backdrop) shown.add(layers.backdrop);
            for (const layer of this.layerSet) {
                for (const name of CANVASES[layer] ?? []) shown.add(layers[name]);
                if (layer === Layer.MAIN && !this.layerSet.has(Layer.BACKGROUND)) shown.add(layers.pen);
                for (const canvas of named) {
                    if (canvas.layer === layer && !this.without.has(canvas.name)) shown.add(canvas.container);
                }
                if (this.sprites) shown.add(layers[SPRITES[layer]]);
            }
        }
        const camera = layers.camera;
        const hidden: PIXI.Container[] = [];
        for (const child of camera.children) {
            // masks are drawn by what they mask
            if (!shown.has(child) && child.visible && !named.some(c => c.container.mask === child)
                && !Object.values(layers).some(l => l.mask === child)) {
                child.visible = false;
                hidden.push(child);
            }
        }
        // the shaders go, the effects (colour effect, ghost) stay, as Pixels.of
        const filtered: [PIXI.Container, PIXI.Filter[]][] = [];
        const unfilter = (c: PIXI.Container) => {
            const filters = c.filters as PIXI.Filter[] | null | undefined;
            if (filters && filters.some(isScratchShaderFilter)) {
                filtered.push([c, filters]);
                c.filters = filters.filter(f => !isScratchShaderFilter(f));
            }
            for (const child of c.children) unfilter(child);
        };
        unfilter(camera);
        const W = stage.world.width, H = stage.world.height;
        const target = PIXI.RenderTexture.create({ width: this.pixelWidth, height: this.pixelHeight, resolution: 1 });
        try {
            // camera space puts world (0, 0) at the middle of the stage, y down; the area's top
            // left corner goes to (0, 0) of the picture, its size to the picture's
            const transform = new PIXI.Matrix()
                .translate(-(W / 2 + this.left), -(H / 2 - (this.bottom + this.height)))
                .scale(this.pixelWidth / this.width, this.pixelHeight / this.height);
            const colour = stage._getColor?.();
            const background = colour ? colour._get() & 0xffffff : 0xffffff;
            renderer.render({
                container: camera,
                target,
                clear: true,
                // an array: the number 0 for black would be taken for "no colour"
                clearColor: this.backdrop && this.only === null
                    ? PIXI.Color.shared.setValue(background).toArray()
                    : [0, 0, 0, 0],
                transform,
            });
            const read = renderer.extract.pixels({ target });
            return ScratchPixelsClass.fromRgba(read.width, read.height, read.pixels);
        } finally {
            for (const c of hidden) c.visible = true;
            for (const [c, filters] of filtered) c.filters = filters;
            target.destroy(true);
        }
    }
}
