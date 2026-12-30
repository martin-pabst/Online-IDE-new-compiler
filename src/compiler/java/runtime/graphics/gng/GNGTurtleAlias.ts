import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { GNGTurtle } from "./GNGTurtle.ts";

/**
 * gng.Turtle, the name used by the books. Same as gng.GTurtle (which stays for existing programs); while library gng
 * is active it hides graphics2d.Turtle.
 */
export class GNGTurtleAlias extends GNGTurtle {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Turtle extends GTurtle", comment: "Turtle-Klasse der Graphics'n'Games-Bibliothek (Cornelsen-Verlag)" },
        { type: "method", signature: "Turtle()", java: GNGTurtleAlias.prototype._cj$_constructor_$Turtle$, comment: "Instanziiert ein neues Turtle-Objekt." },
    ];

    static type: NonPrimitiveType;

    _cj$_constructor_$Turtle$(t: Thread, callback: CallableFunction) {
        this._cj$_constructor_$GTurtle$(t, callback);
    }
}
