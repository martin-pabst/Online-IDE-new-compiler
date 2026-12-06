export type ReplValueChild = {
    /** "": the child has no name (e.g. element of a python set) */
    identifier: string,
    value: any,
    /**
     * > 0: placeholder for this number of further children the presenter doesn't return (identifier and value
     * are ignored then)
     */
    more?: number
}

/**
 * Shows values returned by a REPL in the console. The console doesn't know how values are represented
 * (Java: objects of the interpreter's runtime; other languages may hold references to objects living
 * elsewhere, e.g. in a web worker, whose children have to be requested asynchronously).
 */
export interface ReplValuePresenter {

    /**
     * Text shown for value in a console entry.
     * @param text string representation of value which the REPL computed already (e.g. by calling toString()), if any
     */
    render(value: any, text?: string): string;

    /**
     * true if the console entry of value can be expanded to show its children (elements, fields, ...)
     */
    hasChildren(value: any): boolean;

    getChildren(value: any): ReplValueChild[] | Promise<ReplValueChild[]>;

}
