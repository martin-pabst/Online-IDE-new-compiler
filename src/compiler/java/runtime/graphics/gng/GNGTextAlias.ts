import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { GNGText } from "./GNGText.ts";

/**
 * gng.Text, the name used by the books. Same as gng.GText (which stays for existing programs); while library gng is
 * active it hides graphics2d.Text.
 */
export class GNGTextAlias extends GNGText {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Text extends GText", comment: "Text-Klasse der Graphics'n'Games-Bibliothek (Cornelsen-Verlag)" },
        { type: "method", signature: "Text()", java: GNGTextAlias.prototype._cj$_constructor_$Text$, comment: "Instanziiert ein neues Text-Objekt." },
    ];

    static type: NonPrimitiveType;

    _cj$_constructor_$Text$(t: Thread, callback: CallbackFunction) {
        this._cj$_constructor_$GText$(t, callback);
    }
}
