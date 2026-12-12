/**
 * Side of an object where an arrow leaves it
 */
export type EdgeDirection = "top" | "right" | "bottom" | "left";

/** order in which unknown field names get directions */
const PREFERENCE: EdgeDirection[] = ["right", "bottom", "left", "top"];

/** arrows to elements of arrays, lists, sets and maps leave their container at the bottom */
export const CONTAINER_DIRECTION: EdgeDirection = "bottom";
/** arrows of pointers leave them at the bottom (pointers are placed above their objects) */
export const POINTER_DIRECTION: EdgeDirection = "bottom";

/** directions of common field names (lower case, english and german) */
const WELL_KNOWN: Record<EdgeDirection, string[]> = {
    right: ["next", "nxt", "succ", "successor", "nachfolger", "naechster", "nächster", "naechstes", "nächstes",
        "right", "rechts", "rechter", "rechtes", "rightchild", "rightnode", "rechternachfolger", "rechteskind", "rechterteilbaum"],
    left: ["prev", "previous", "pred", "predecessor", "vorgaenger", "vorgänger", "vorheriger", "vorheriges",
        "left", "links", "linker", "linkes", "leftchild", "leftnode", "linkernachfolger", "linkeskind", "linkerteilbaum"],
    top: ["parent", "father", "mother", "up", "owner", "eltern", "elternknoten", "vater", "mutter", "oben", "besitzer"],
    bottom: ["head", "first", "tail", "last", "root", "child", "down", "content", "contentobject", "data", "value", "item", "element",
        "kopf", "anfang", "erster", "erstes", "ende", "letzter", "letztes", "wurzel", "kind", "unten", "inhalt", "daten", "wert"]
};

/**
 * Directions of the arrows of fields: all fields with the same identifier get the same direction (whichever class
 * declares them), so all arrows of e.g. field "next" leave their objects at the same side. A field gets its direction
 * when the first arrow of a field with its identifier is drawn; it keeps it as long as this object exists.
 */
export class EdgeDirections {

    #fieldDirections: Map<string, EdgeDirection> = new Map();

    /**
     * Assigns directions to the given fields of one object which don't have one yet. Directions which other fields
     * of the same object already have are avoided as far as possible.
     */
    assign(fieldIdentifiers: string[]) {
        let unknown = fieldIdentifiers.filter(identifier => !this.#fieldDirections.has(identifier));
        if (unknown.length == 0) return;
        let used: Map<EdgeDirection, number> = new Map(PREFERENCE.map(d => [d, 0]));
        for (let identifier of fieldIdentifiers) {
            let direction = this.#fieldDirections.get(identifier);
            if (direction) used.set(direction, used.get(direction)! + 1);
        }
        let take = (identifier: string, direction: EdgeDirection) => {
            this.#fieldDirections.set(identifier, direction);
            used.set(direction, used.get(direction)! + 1);
        };

        // well known names first, so that the other fields avoid their directions
        let rest: string[] = [];
        for (let identifier of unknown) {
            let wellKnown = this.#wellKnownDirection(identifier);
            if (wellKnown) take(identifier, wellKnown);
            else rest.push(identifier);
        }
        for (let identifier of rest) {
            let leastUsed = PREFERENCE.reduce((best, d) => used.get(d)! < used.get(best)! ? d : best, PREFERENCE[0]);
            take(identifier, leastUsed);
        }
    }

    /** direction of a field; assign() has to be called for it before */
    get(fieldIdentifier: string): EdgeDirection {
        return this.#fieldDirections.get(fieldIdentifier) ?? PREFERENCE[0];
    }

    #wellKnownDirection(identifier: string): EdgeDirection | undefined {
        let name = identifier.toLowerCase().replace(/_/g, "");
        for (let direction of PREFERENCE) {
            if (WELL_KNOWN[direction].includes(name)) return direction;
        }
        return undefined;
    }

}
