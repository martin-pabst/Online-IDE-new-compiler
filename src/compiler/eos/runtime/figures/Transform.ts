export type Point = { x: number, y: number };

/** left <= right, bottom <= top (the y axis points upwards) */
export type Bounds = { left: number, top: number, right: number, bottom: number };

export const RADIANS_PER_DEGREE = Math.PI / 180;

/**
 * Translation, rotation, uniform scaling, reflection and their combinations. All movements of figures are such
 * transformations, so each class of figures implements only one method (Figur.transform).
 *
 * x' = a*x + c*y + e, y' = b*x + d*y + f
 */
export class Transform {

    private constructor(private a: number, private b: number, private c: number, private d: number,
        private e: number, private f: number, readonly isMirrored: boolean) {
    }

    static translation(dx: number, dy: number): Transform {
        return new Transform(1, 0, 0, 1, dx, dy, false);
    }

    /** counterclockwise */
    static rotation(center: Point, degrees: number): Transform {
        const cos = cosDegrees(degrees);
        const sin = sinDegrees(degrees);
        return Transform.#around(center, cos, sin, -sin, cos, false);
    }

    static scaling(center: Point, factor: number): Transform {
        return Transform.#around(center, factor, 0, 0, factor, false);
    }

    /** left and right are swapped */
    static mirrorX(axis: number): Transform {
        return Transform.#around({ x: axis, y: 0 }, -1, 0, 0, 1, true);
    }

    /** top and bottom are swapped */
    static mirrorY(axis: number): Transform {
        return Transform.#around({ x: 0, y: axis }, 1, 0, 0, -1, true);
    }

    static #around(p: Point, a: number, b: number, c: number, d: number, isMirrored: boolean): Transform {
        return new Transform(a, b, c, d, p.x - a * p.x - c * p.y, p.y - b * p.x - d * p.y, isMirrored);
    }

    apply(p: Point): Point {
        return { x: this.a * p.x + this.c * p.y + this.e, y: this.b * p.x + this.d * p.y + this.f };
    }

    /** All lengths are multiplied by this factor. */
    get factor(): number {
        return Math.hypot(this.a, this.b);
    }

    /** New direction (degrees) of something which has the given direction */
    applyToDirection(degrees: number): number {
        const x = cosDegrees(degrees);
        const y = sinDegrees(degrees);
        const angle = Math.atan2(this.b * x + this.d * y, this.a * x + this.c * y) / RADIANS_PER_DEGREE;
        // translations and reflections shouldn't change 30 to 30.000000000000004
        return Math.round(angle * 1e10) / 1e10;
    }
}

/** Exact for multiples of 90 degrees */
export function sinDegrees(degrees: number): number {
    return Math.round(Math.sin((degrees % 360) * RADIANS_PER_DEGREE) * 1e15) / 1e15;
}

export function cosDegrees(degrees: number): number {
    return Math.round(Math.cos((degrees % 360) * RADIANS_PER_DEGREE) * 1e15) / 1e15;
}

export function boundsOf(points: Point[]): Bounds {
    return {
        left: Math.min(...points.map(p => p.x)),
        right: Math.max(...points.map(p => p.x)),
        top: Math.max(...points.map(p => p.y)),
        bottom: Math.min(...points.map(p => p.y))
    };
}

export function centerOf(bounds: Bounds): Point {
    return { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
}

export function distanceToSegment(p: Point, from: Point, to: Point): number {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared == 0 ? 0 : Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.y - from.y) * dy) / lengthSquared));
    return Math.hypot(p.x - from.x - t * dx, p.y - from.y - t * dy);
}

/** Is p inside of the convex polygon? */
export function isInsideConvexPolygon(p: Point, points: Point[]): boolean {
    let sign = 0;
    for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
        if (cross == 0) continue;
        if (sign != 0 && Math.sign(cross) != sign) return false;
        sign = Math.sign(cross);
    }
    return sign != 0;
}
