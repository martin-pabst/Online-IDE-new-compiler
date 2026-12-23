import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../../common/interpreter/Thread.ts";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType.ts";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType.ts";
import { ObjectClass, ObjectClassOrNull } from "../javalang/ObjectClassStringClass.ts";
import { CollectionInterface } from "./CollectionInterface.ts";
import { collectionElements } from "../AsyncTools.ts";
import { ComparatorInterface } from "./ComparatorInterface.ts";

export class SetInterface extends CollectionInterface {
    static __javaDeclarations: LibraryDeclarations = [

        { type: "declaration", signature: "interface Set<E> extends Collection<E>", comment: JRC.setInterfaceComment },
        { type: "method", signature: "boolean contains(E element)", java: SetInterface.prototype._mj$contains$boolean$E, comment: JRC.setContainsComment },
        { type: "method", signature: "boolean containsAll(Collection c)", java: SetInterface.prototype._mj$containsAll$boolean$Collection, comment: JRC.setContainsAllComment },
        { type: "method", signature: "static <E> Set<E> of(E... elements)", java: SetInterface._mj$of$Set$E_I, comment: JRC.setOfComment },
        { type: "method", signature: "static <E> Set<E> copyOf(Collection<? extends E> coll)", java: SetInterface._mj$copyOf$Set$Collection, comment: JRC.setCopyOfComment },

    ]

    static type: NonPrimitiveType;

    /** implementations of Set.of and Set.copyOf, injected by SystemModule (ImmutableCollections imports HashSet) */
    static ofImplementation: (t: Thread, elements: any[], callback: (set: any) => void) => void;
    static copyOfImplementation: (t: Thread, elements: any[], callback: (set: any) => void) => void;

    /** java calling convention: the elements may have a hashCode() declared in java code */
    static _mj$of$Set$E_I(t: Thread, elements: any[]) {
        SetInterface.ofImplementation(t, elements, (set) => t.s.push(set));
    }

    static _mj$copyOf$Set$Collection(t: Thread, collection: any) {
        collectionElements(t, collection, (elements) => SetInterface.copyOfImplementation(t, elements, (set) => t.s.push(set)));
    }

    _mj$Contains$boolean$E(t: Thread, callback: CallbackFunction, element: ObjectClassOrNull) { }
    _mj$ContainsAll$boolean$Collection(t: Thread, callback: CallbackFunction, collection: CollectionInterface) { }

}