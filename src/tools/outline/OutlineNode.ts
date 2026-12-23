/**
 * Language independent outline of a source code file: tree of declarations. Built by JavaOutlineBuilder and
 * PythonOutlineBuilder, shown by OutlineView.
 */

export type OutlineKind = "class" | "enum" | "interface" | "record" | "enumMember" | "method" | "property" | "constant";

/** Same as monaco's IRange: line and column numbers start with 1 */
export type OutlineRange = {
    startLineNumber: number,
    startColumn: number,
    endLineNumber: number,
    endColumn: number
};

export type OutlineNode = {
    kind: OutlineKind,
    /** identifier, e.g. "Graph" or "addNode" */
    name: string,
    /** shown behind the name in a weaker color, e.g. "(String name) : void" */
    detail?: string,
    /** the whole declaration (java: from the first modifier to the closing bracket or semicolon) */
    range: OutlineRange,
    /** the identifier */
    selectionRange: OutlineRange,
    children: OutlineNode[]
};

export type OutlineOptions = {
    /**
     * true: only nodes visible from other files: public (java) or without leading underscore (python) members
     * (members of interfaces are always public). Default: false
     */
    onlyPublic?: boolean
};

/** css class (assets/css/icons.css, files assets/icons/dark|light/symbol-*.svg) for each kind of node */
export const outlineIconClasses: { [kind in OutlineKind]: string } = {
    class: "img_symbol-class",
    enum: "img_symbol-enum",
    interface: "img_symbol-interface",
    record: "img_symbol-struct",
    enumMember: "img_symbol-enum-member",
    method: "img_symbol-method",
    property: "img_symbol-property",
    constant: "img_symbol-constant"
};
