import { describe, expect, it } from "vitest";
import { densityOf } from "../compiler/java/runtime/graphics/scratch/ScratchWorkspaceAssets";
import { getPenResolution, setPenResolution, setPixelArt } from "../compiler/java/runtime/graphics/scratch/ScratchPixelArt";

describe("Scratch picture density", () => {
    it("reads @Nx before the extension, as the desktop does", () => {
        expect(densityOf("hero.png")).toBe(1);
        expect(densityOf("hero@2x.png")).toBe(2);
        expect(densityOf("assets/chars/hero@4x.png")).toBe(4);
        expect(densityOf("hero@1.5x.jpg")).toBe(1.5);
        expect(densityOf("a@2x/hero.png")).toBe(1);
    });

    it("keeps the pen resolution between 1 and 4, and 1 in pixel art", () => {
        setPenResolution(2);
        expect(getPenResolution()).toBe(2);
        setPenResolution(9);
        expect(getPenResolution()).toBe(4);
        setPixelArt(true);
        expect(getPenResolution()).toBe(1);
        setPixelArt(false);
        setPenResolution(1);
    });
});
