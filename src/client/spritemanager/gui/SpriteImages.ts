import * as UPNG from 'upng-js';
import { ImageFile } from '../ImageFile.js';

/**
 * Decoded image (RGBA, 4 bytes per pixel).
 */
export type RgbaImage = {
    width: number,
    height: number,
    image: Uint8Array,
    filename?: string
}

export type Rect = { x: number, y: number, w: number, h: number };

export type SplitMode = "single" | "count" | "size";

/**
 * How an image is cut into sprites.
 *  - single: whole image is one sprite
 *  - count:  grid with given number of rows and columns
 *  - size:   grid with given tile width and height
 * margin: distance between image border and the first/last tile, spacing: distance between tiles.
 */
export type SplitSettings = {
    mode: SplitMode,
    rows: number,
    columns: number,
    tileWidth: number,
    tileHeight: number,
    margin: number,
    spacing: number,
    skipEmpty: boolean
}

export function defaultSplitSettings(image: RgbaImage): SplitSettings {
    let tile = Math.max(1, Math.min(image.width, image.height));
    return {
        mode: "single", rows: 1, columns: 1, tileWidth: tile, tileHeight: tile,
        margin: 0, spacing: 0, skipEmpty: true
    };
}

/**
 * Cells of the grid in reading order (row by row). Cells are clipped to the image.
 */
export function computeCells(width: number, height: number, s: SplitSettings): Rect[] {
    if (s.mode == "single") return [{ x: 0, y: 0, w: width, h: height }];

    let innerWidth = width - 2 * s.margin;
    let innerHeight = height - 2 * s.margin;

    let columns: number, rows: number, tileWidth: number, tileHeight: number;

    if (s.mode == "count") {
        columns = Math.max(1, s.columns);
        rows = Math.max(1, s.rows);
        tileWidth = Math.trunc((innerWidth + s.spacing) / columns - s.spacing);
        tileHeight = Math.trunc((innerHeight + s.spacing) / rows - s.spacing);
    } else {
        tileWidth = Math.max(1, s.tileWidth);
        tileHeight = Math.max(1, s.tileHeight);
        columns = Math.floor((innerWidth + s.spacing) / (tileWidth + s.spacing));
        rows = Math.floor((innerHeight + s.spacing) / (tileHeight + s.spacing));
    }

    if (tileWidth < 1 || tileHeight < 1 || columns < 1 || rows < 1) return [];

    let cells: Rect[] = [];
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            let x = s.margin + column * (tileWidth + s.spacing);
            let y = s.margin + row * (tileHeight + s.spacing);
            if (x < 0 || y < 0 || x + tileWidth > width || y + tileHeight > height) continue;
            cells.push({ x: x, y: y, w: tileWidth, h: tileHeight });
        }
    }
    return cells;
}

export function cutImage(source: RgbaImage, r: Rect): Uint8Array {
    let result = new Uint8Array(r.w * r.h * 4);
    for (let y = 0; y < r.h; y++) {
        let start = ((r.y + y) * source.width + r.x) * 4;
        result.set(source.image.subarray(start, start + r.w * 4), y * r.w * 4);
    }
    return result;
}

export function isTransparent(source: RgbaImage, r: Rect): boolean {
    let data = source.image;
    for (let y = 0; y < r.h; y++) {
        let pos = ((r.y + y) * source.width + r.x) * 4 + 3;
        for (let x = 0; x < r.w; x++, pos += 4) {
            if (data[pos] != 0) return false;
        }
    }
    return true;
}

// ---------------------------------------------------------------- loading

export async function loadImageFiles(files: File[]): Promise<{ images: RgbaImage[], failed: string[] }> {
    let images: RgbaImage[] = [];
    let failed: string[] = [];
    for (let file of files) {
        try {
            images.push(await loadImageFile(file));
        } catch (e) {
            failed.push(file.name);
        }
    }
    return { images: images, failed: failed };
}

async function loadImageFile(file: File): Promise<RgbaImage> {
    if (file.type == "image/png" || file.name.toLowerCase().endsWith(".png")) {
        // UPNG gives the exact pixel values (a canvas would premultiply alpha and maybe convert colors)
        let sd = await new ImageFile().loadFile(file);
        return { width: sd.width, height: sd.height, image: sd.image, filename: file.name || "image.png" };
    }
    if (!file.type.startsWith("image/")) throw new Error("no image");

    let bitmap = await createImageBitmap(file);
    let canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    let ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    let data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return { width: canvas.width, height: canvas.height, image: new Uint8Array(data.buffer), filename: file.name || "image" };
}

/**
 * Image files of a drop or paste event.
 */
export function imageFilesOf(dataTransfer: DataTransfer | null): File[] {
    if (!dataTransfer) return [];
    let files: File[] = Array.from(dataTransfer.files ?? []);
    if (files.length == 0 && dataTransfer.items) {
        for (let item of Array.from(dataTransfer.items)) {
            if (item.kind == "file") {
                let f = item.getAsFile();
                if (f) files.push(f);
            }
        }
    }
    return files.filter(f => f.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name));
}

export function encodePng(image: Uint8Array, width: number, height: number): Uint8Array {
    let buffer = (image.byteOffset == 0 && image.byteLength == image.buffer.byteLength) ? image.buffer : image.slice().buffer;
    //@ts-ignore
    return new Uint8Array(UPNG.encode([buffer], width, height, 0));
}

// ---------------------------------------------------------------- drawing

const sourceCanvasCache: WeakMap<Uint8Array, HTMLCanvasElement> = new WeakMap();

/**
 * Canvas with the image in its natural size (cached per pixel array).
 */
export function sourceCanvas(img: RgbaImage): HTMLCanvasElement {
    let canvas = sourceCanvasCache.get(img.image);
    if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = Math.max(1, img.width);
        canvas.height = Math.max(1, img.height);
        if (img.width > 0 && img.height > 0) {
            let data = new Uint8ClampedArray(<ArrayBuffer>img.image.buffer, img.image.byteOffset, img.width * img.height * 4);
            canvas.getContext("2d").putImageData(new ImageData(data, img.width, img.height), 0, 0);
        }
        sourceCanvasCache.set(img.image, canvas);
    }
    return canvas;
}

/**
 * Scale factor to fit an image into a box; small images are enlarged up to maxUpscale (pixel art stays crisp).
 */
export function fitScale(width: number, height: number, boxWidth: number, boxHeight: number, maxUpscale: number): number {
    let scale = Math.min(boxWidth / Math.max(1, width), boxHeight / Math.max(1, height));
    if (scale > 1) scale = Math.min(maxUpscale, scale >= 2 ? Math.floor(scale) : 1);
    return scale;
}

/**
 * Draws the image into canvas, fitting it into a box of boxWidth x boxHeight css pixels.
 * Upscaled images are drawn without smoothing so that pixel art stays crisp.
 */
export function drawFitted(canvas: HTMLCanvasElement, img: RgbaImage, boxWidth: number, boxHeight: number, maxUpscale: number = 8): number {
    let scale = fitScale(img.width, img.height, boxWidth, boxHeight, maxUpscale);
    let cssWidth = Math.max(1, Math.round(img.width * scale));
    let cssHeight = Math.max(1, Math.round(img.height * scale));
    let dpr = window.devicePixelRatio || 1;

    canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    canvas.height = Math.max(1, Math.round(cssHeight * dpr));
    canvas.style.width = cssWidth + "px";
    canvas.style.height = cssHeight + "px";

    let ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sourceCanvas(img), 0, 0, canvas.width, canvas.height);
    return scale;
}

export function makeThumbnail(img: RgbaImage, boxWidth: number, boxHeight: number, maxUpscale: number = 8): HTMLCanvasElement {
    let canvas = document.createElement("canvas");
    drawFitted(canvas, img, boxWidth, boxHeight, maxUpscale);
    return canvas;
}
