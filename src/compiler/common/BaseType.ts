import { BaseField, BaseSymbol } from "./BaseSymbolTable";
import { Module } from "./module/Module";
import { IRange } from "./range/Range";

/**
 * encapsultes methods for debugger
 */
export abstract class BaseType extends BaseSymbol {

    constructor(identifier: string, identifierRange: IRange, module: Module) {
        super(identifier, identifierRange, module);
    }

    getType(): BaseType {
        return this;
    }

    abstract getCompletionItemDetail(): string;

    /**
     * Texts of the values true and false of this type, if the language doesn't call them true and false (for the debugger)
     */
    booleanTexts?: { true: string, false: string };

}

export interface BaseObjectType {
    getFields(): BaseField[];
}

export interface BaseArrayType {
    getElementType(): BaseType;
}

/**
 * getElements() is used by the debugger to show the elements of a list. Enhanced for loops
 * (for (... : collection)) over objects of runtime classes with a getElements() method also
 * iterate directly over the array returned by getElements(), unless the runtime class declares
 * a static property named by FOR_EACH_VIA_GET_ELEMENTS with value false. Then the enhanced for
 * loop uses iterator() if the class implements Iterable, and is a compile error otherwise.
 */
export interface BaseListType {
    getElements(): any[];
}

export const FOR_EACH_VIA_GET_ELEMENTS = "forEachViaGetElements";

/**
 * Runtime classes of collections whose structure must not change while an enhanced for loop iterates over them
 * via getElements() declare a static property with this name and value true: as in java, the loop throws a
 * ConcurrentModificationException when the number of elements has changed (unless the loop would end anyway because
 * the next index is the new size). Methods of such classes have to change the array which getElements() returns
 * instead of replacing it.
 */
export const CHECK_CONCURRENT_MODIFICATION = "checkConcurrentModification";
