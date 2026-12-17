import * as PIXI from 'pixi.js';
import spritesheetjson from '/assets/graphics/spritesheet.json.txt';
import spritesheetpng from '/assets/graphics/spritesheet.png';
import { RequiredResources } from "../../compiler/common/interpreter/RequiredResources";
import { PixiSpritesheetData } from "./PixiSpritesheetData";

/**
 * Loads the spritesheet of SpriteLibrary in the background and puts it into PIXI.Assets.cache.
 * Programs started meanwhile wait for it.
 */
export function loadSystemSpritesheet() {
    RequiredResources.add(load());
}

async function load() {
    const response = await fetch(spritesheetjson);
    const spritesheetData: PixiSpritesheetData = await response.json();

    const texture: PIXI.Texture = await PIXI.Assets.load(spritesheetpng);
    const source: PIXI.ImageSource = texture.source;
    source.minFilter = "nearest";
    source.magFilter = "nearest";

    spritesheetData.meta.size.w = texture.width;
    spritesheetData.meta.size.h = texture.height;
    const spritesheet = new PIXI.Spritesheet(texture, spritesheetData);
    await spritesheet.parse();
    PIXI.Assets.cache.set('spritesheet', spritesheet);
}
