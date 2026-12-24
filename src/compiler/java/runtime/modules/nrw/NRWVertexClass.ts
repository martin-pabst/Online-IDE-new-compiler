import type { VisualDebuggerStructure } from "../../../debugger/visual/JavaDataFetcher.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass, StringClass } from "../../system/javalang/ObjectClassStringClass";
import { NRWLang } from "./NRWLang";

export class NRWVertexClass extends ObjectClass implements VisualDebuggerStructure {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "nrw", signature: "class Vertex", comment: NRWLang.vertexClassComment },

        { type: "method", signature: "Vertex(String pID)", native: NRWVertexClass.prototype._constructor1, comment: NRWLang.vertexConstructorComment },
        { type: "method", signature: "String getID()", native: NRWVertexClass.prototype._getID, comment: NRWLang.vertexGetIDComment },
        { type: "method", signature: "boolean isMarked()", native: NRWVertexClass.prototype._isMarked, comment: NRWLang.vertexIsMarkedComment },
        { type: "method", signature: "void setMark(boolean pMark)", native: NRWVertexClass.prototype._setMark, comment: NRWLang.vertexSetMarkComment },

        { type: "field", signature: "private String id", nativeIdentifier: "id" },
        { type: "field", signature: "private boolean mark", nativeIdentifier: "mark" },
    ]

    static type: NonPrimitiveType;

    id: string;
    mark: boolean;


    constructor() {
        super();
    }

    _visualDebuggerMarked() {
        return this.mark;
    }

    _visualDebuggerFields() {
        return [
            { name: "id", value: this.id, caption: true },
            { name: "mark", value: this.mark },
        ];
    }

    _constructor1(pID: StringClass){
        this.id = pID == null ? null : pID.value;
        this.mark = false;

        return this;
    }

    _getID(){
        return this.id == null ? null : new StringClass(this.id);
    }

    _isMarked(){
        return this.mark;
    }

    _setMark(pMark: boolean){
        this.mark = pMark;
    }


}
