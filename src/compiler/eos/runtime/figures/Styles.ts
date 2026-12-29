/*
 * Values of the EOS constants (as in the original, where they came from Windows)
 */

export const LineStyle = { solid: 0, dashed: 1, dotted: 2, dashDotted: 3, invisible: 5 } as const;

export const FillStyle = { solid: 0, transparent: 1, hatched: 5, checked: 6 } as const;

export const HorizontalAlignment = { center: 0, left: 1, right: 2 } as const;

export const VerticalAlignment = { center: 0, top: 1, bottom: 2 } as const;

/** Lengths of dashes and gaps, undefined: solid line */
export function lineDash(lineStyle: number, lineWidth: number): number[] | undefined {
    const unit = Math.max(1, lineWidth);
    switch (lineStyle) {
        case LineStyle.dashed: return [6 * unit, 3 * unit];
        case LineStyle.dotted: return [1.5 * unit, 2 * unit];
        case LineStyle.dashDotted: return [6 * unit, 2.5 * unit, 1.5 * unit, 2.5 * unit];
        default: return undefined;
    }
}
