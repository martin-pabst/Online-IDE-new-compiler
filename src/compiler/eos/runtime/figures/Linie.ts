import { realToString } from "../EosMath";
import type { Painter } from "../graphics/Painter";
import type { Farbe } from "./Farbe";
import { Figur } from "./Figur";
import { boundsOf, distanceToSegment, type Bounds, type Point, type Transform } from "./Transform";

export class Linie extends Figur {

    #from: Point = { x: -10, y: 10 };
    #to: Point = { x: 10, y: -10 };

    getBounds(): Bounds {
        return boundsOf([this.#from, this.#to]);
    }

    transform(transform: Transform) {
        this.#from = transform.apply(this.#from);
        this.#to = transform.apply(this.#to);
        this.changed();
    }

    assign(other: Linie) {
        this.#from = other.#from;
        this.#to = other.#to;
        super.assign(other);
    }

    protected coversPoint(point: Point): boolean {
        return this.isOnBorder(distanceToSegment(point, this.#from, this.#to));
    }

    protected paintShape(painter: Painter) {
        painter.line(this.#from, this.#to, this.randfarbe, this.randart, this.randstaerke);
    }

    describe(): string {
        return `(${realToString(this.x1)}, ${realToString(this.y1)}) - (${realToString(this.x2)}, ${realToString(this.y2)})`;
    }

    // The attributes of the border have other names.

    get farbe(): Farbe { return this.randfarbe; }
    set farbe(value: Farbe) { this.randfarbe = value; }

    get linienstaerke(): number { return this.randstaerke; }
    set linienstaerke(value: number) { this.randstaerke = value; }

    get linienart(): number { return this.randart; }
    set linienart(value: number) { this.randart = value; }

    get x1(): number { return this.context.measure(this.#from.x); }
    set x1(value: number) { this.punkt1Setzen(value, this.#from.y); }

    get y1(): number { return this.context.measure(this.#from.y); }
    set y1(value: number) { this.punkt1Setzen(this.#from.x, value); }

    get x2(): number { return this.context.measure(this.#to.x); }
    set x2(value: number) { this.punkt2Setzen(value, this.#to.y); }

    get y2(): number { return this.context.measure(this.#to.y); }
    set y2(value: number) { this.punkt2Setzen(this.#to.x, value); }

    punkt1Setzen(x: number, y: number) {
        this.#from = { x, y };
        this.changed();
    }

    punkt2Setzen(x: number, y: number) {
        this.#to = { x, y };
        this.changed();
    }

    endpunkteSetzen(x1: number, y1: number, x2: number, y2: number) {
        this.#from = { x: x1, y: y1 };
        this.#to = { x: x2, y: y2 };
        this.changed();
    }
}
