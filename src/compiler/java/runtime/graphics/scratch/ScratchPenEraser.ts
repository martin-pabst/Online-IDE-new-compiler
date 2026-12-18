import * as PIXI from "pixi.js";
import { ScratchTiledStamp } from "./ScratchTiledRendering";

/**
 * Pen.setErasing(true) (7.3): an erasing pen takes paint away from its layer's
 * canvas - pen marks and stamps - so the backdrop and the layers below show
 * through again. Upstream keeps a layer's canvas as pixels and erases from
 * them in program order; marks drawn later cover the erased place again.
 *
 * Here every pen draws vector graphics of its own and stamps are sprites, so
 * an erase cannot simply be drawn on top: it would wipe the backdrop too, and
 * later strokes in an older Graphics would sit below it. So an erase bakes
 * what the layer holds into one texture, takes the stroke out of that texture
 * with the "erase" blend, and puts the texture back as the layer's bottom
 * child. Everything drawn afterwards lands on top of it, as upstream's pixels.
 *
 * A stroke that does not touch anything on the layer changes nothing and bakes
 * nothing. Tiled map layers shown on the stage belong to their map and stay as
 * they are.
 */

/** The label of a layer's baked picture, which owns its texture. */
export const BAKED_PEN_LAYER = "scratch-baked-pen-layer";

/** The largest side of a baked picture, in device pixels. */
const MAX_SIDE = 4096;

/**
 * Takes `stroke` out of `layers` (one canvas of the pen's, back to front; they
 * share a coordinate space). `stroke` draws the eraser's shape: its alpha is
 * how much of the opacity under it goes.
 */
export function eraseFromLayers(renderer: PIXI.Renderer | undefined, layers: (PIXI.Container | undefined)[],
    stroke: (g: PIXI.Graphics) => void): void {
    const live = layers.filter((l): l is PIXI.Container => !!l && !l.destroyed);
    if (!renderer || live.length === 0) return;
    const eraser = new PIXI.Graphics();
    try {
        stroke(eraser);
        const touched = eraser.getLocalBounds();
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const layer of live) {
            for (const child of bakeable(layer)) {
                const b = child.getBounds();
                const local = layer.toLocal({ x: b.minX, y: b.minY }), far = layer.toLocal({ x: b.maxX, y: b.maxY });
                if (!(far.x > local.x && far.y > local.y)) continue;
                minX = Math.min(minX, local.x); minY = Math.min(minY, local.y);
                maxX = Math.max(maxX, far.x); maxY = Math.max(maxY, far.y);
            }
        }
        // nothing on the layer, or nothing where the eraser goes
        if (!(maxX > minX && maxY > minY)) return;
        if (touched.maxX <= minX || touched.minX >= maxX || touched.maxY <= minY || touched.minY >= maxY) return;

        const x0 = Math.floor(minX), y0 = Math.floor(minY);
        const width = Math.max(1, Math.ceil(maxX) - x0), height = Math.max(1, Math.ceil(maxY) - y0);
        const resolution = Math.max(0.25, Math.min(renderer.resolution || 1, MAX_SIDE / Math.max(width, height)));
        const target = PIXI.RenderTexture.create({ width, height, resolution });
        const shift = new PIXI.Matrix().translate(-x0, -y0);

        let first = true;
        for (const layer of live) {
            const kept = layer.children.filter(c => c instanceof ScratchTiledStamp && c.visible);
            for (const c of kept) c.visible = false;
            const visible = layer.visible;
            layer.visible = true;
            try {
                // the layers sit untransformed in the camera container: their space is the stroke's
                renderer.render({ container: layer, target, clear: first, clearColor: [0, 0, 0, 0], transform: shift });
            } finally {
                layer.visible = visible;
                for (const c of kept) c.visible = true;
            }
            first = false;
        }
        eraser.blendMode = "erase";
        renderer.render({ container: eraser, target, clear: false, transform: shift });

        for (const layer of live) {
            for (const child of bakeable(layer)) {
                layer.removeChild(child);
                destroyPenLayerChild(child);
            }
        }
        const baked = new PIXI.Sprite(target);
        baked.label = BAKED_PEN_LAYER;
        baked.position.set(x0, y0);
        live[0].addChildAt(baked, 0);
    } finally {
        eraser.destroy();
    }
}

/** What an erase takes in: everything but a Tiled map's layers. */
function bakeable(layer: PIXI.Container): PIXI.Container[] {
    return layer.children.filter(c => !(c instanceof ScratchTiledStamp));
}

/** Destroys a child of a pen or stamp layer; a baked picture takes its texture along. */
export function destroyPenLayerChild(child: PIXI.Container): void {
    if (child.label === BAKED_PEN_LAYER) child.destroy({ children: true, texture: true, textureSource: true });
    else child.destroy({ children: true });
}

/** Removes the baked pictures of a layer: what eraseAll does to them. */
export function clearBakedPenLayer(layer: PIXI.Container | undefined): void {
    for (const child of layer?.children.slice() ?? []) {
        if (child.label === BAKED_PEN_LAYER) {
            layer!.removeChild(child);
            destroyPenLayerChild(child);
        }
    }
}

/** Empties a named canvas (Stage.eraseCanvas): its marks, stamps and baked pictures go. */
export function clearNamedCanvas(container: PIXI.Container | undefined): void {
    if (!container || container.destroyed) return;
    for (const child of container.removeChildren()) destroyPenLayerChild(child);
}
