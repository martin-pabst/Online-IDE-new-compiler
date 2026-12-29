import { centerOf, type Bounds, type Point, type Transform } from "./Transform";

function isSame(a: Bounds, b: Bounds): boolean {
    return a.left == b.left && a.right == b.right && a.top == b.top && a.bottom == b.bottom;
}

/**
 * Center of figures which consist of parts. The center of the smallest rectangle around them isn't a fixed point of the
 * figure: it changes with each rotation, so a group which is turned again and again would wobble. Therefore the center is
 * moved along with the figure until the figure changes in another way.
 */
export class PivotTracker {

    #pivot?: Point;
    #bounds?: Bounds;

    get(bounds: Bounds): Point {
        if (!this.#pivot || !this.#bounds || !isSame(bounds, this.#bounds)) {
            this.#pivot = centerOf(bounds);
            this.#bounds = bounds;
        }
        return this.#pivot;
    }

    beforeTransform(bounds: Bounds, transform: Transform) {
        this.#pivot = transform.apply(this.get(bounds));
    }

    afterTransform(bounds: Bounds) {
        this.#bounds = bounds;
    }

    clone(): PivotTracker {
        const copy = new PivotTracker();
        copy.#pivot = this.#pivot;
        copy.#bounds = this.#bounds;
        return copy;
    }
}
