import type { CompilerFile } from "../module/CompilerFile";
import type { CompilerWorkspace } from "../module/CompilerWorkspace";
import type { IRange } from "../range/Range";

/**
 * Language-specific part of the class diagram: tells which classes a workspace has, what their boxes show and
 * how they are related. The language-agnostic part is the GUI (client/main/gui/diagrams/classdiagram/ClassDiagram,
 * ClassBox): it keeps one box per class, renders the boxes (UML notation, settings classDiagram.*), places new
 * boxes, routes the arrows, stores the layout and lets the user move boxes, show/hide members and system classes.
 *
 * A programming language registers one ClassDiagramProvider per IDE instance via
 * ProgrammingLanguage.registerClassDiagramProvider; the class diagram tab is only shown for languages that have
 * one.
 */
export interface ClassDiagramProvider {

    /**
     * How the boxes show types if setting classDiagram.typeConvention is "languageDependent": the convention of
     * the language (Java: "String name", Python: "name: str"). Undefined: "java".
     */
    readonly typeConvention?: ClassDiagramTypeConvention;

    /**
     * Returns the classes of the workspace (and with options.withSystemClasses also the system classes, i.e.
     * library classes, which they use directly or indirectly), in the order in which they get their boxes.
     * Resolves to undefined if the classes aren't known yet (e.g. the workspace hasn't been compiled yet); the
     * diagram then stays as it is.
     *
     * Called after each compilation and after each change of the diagram's options. A result that arrives after
     * the next call has started is discarded.
     */
    getClasses(workspace: CompilerWorkspace, options: { withSystemClasses: boolean }): Promise<ClassDiagramClass[] | undefined>;

}

/**
 * java: "String name", "int add(int a, int b)"; pascal: "name: String", "add(a: int, b: int): int"
 */
export type ClassDiagramTypeConvention = "java" | "pascal";

/**
 * Position of a declaration in a file. A click on its line in a class box shows it in the editor.
 */
export type ClassDiagramSourcePosition = {
    file: CompilerFile,
    range: IRange
}

/**
 * UML visibility: + public, # protected, - private, ~ package
 */
export type ClassDiagramVisibility = "public" | "protected" | "private" | "package";

/**
 * A class (or interface, ...) shown as box in the class diagram. The objects one call of
 * ClassDiagramProvider.getClasses returns refer to each other (relations).
 */
export type ClassDiagramClass = {
    /**
     * Name in the box's heading. A box stays with a class of this name, even if the class changes.
     */
    identifier: string,

    /**
     * Name of the file which declares the class. A box of a class that has been renamed stays with it if the
     * file and the members (see ClassBox.getSignature) are the same.
     */
    fileName: string,

    /**
     * Shown in front of the identifier, e.g. "interface" becomes "<<interface>> Name". Undefined: none.
     */
    stereotype?: string,

    /**
     * Heading in italics (UML notation of abstract classes and interfaces)
     */
    isAbstract: boolean,

    /**
     * Library class: gray box. Only returned if getClasses is called with withSystemClasses.
     */
    isSystemClass: boolean,

    /**
     * Tooltip of the heading, e.g. the declaration
     */
    tooltip?: string,

    /**
     * A click on the heading shows this position. Undefined: heading isn't clickable.
     */
    position?: ClassDiagramSourcePosition,

    /**
     * Undefined if the box has no compartment for fields (Java: interfaces)
     */
    fields?: ClassDiagramField[],

    methods: ClassDiagramMethod[],

    /**
     * Relations this class declares (see ClassDiagramRelation), in the order their arrows get routed. Arrows are
     * only drawn between classes that have a box.
     */
    relations: ClassDiagramRelation[]
}

export type ClassDiagramField = {
    identifier: string,

    /**
     * Undefined if unknown (e.g. no type hint): then only the identifier is shown.
     */
    type?: string,

    /**
     * Undefined: no visibility symbol is shown.
     */
    visibility?: ClassDiagramVisibility,

    tooltip?: string,
    position?: ClassDiagramSourcePosition
}

export type ClassDiagramMethod = {
    identifier: string,
    visibility?: ClassDiagramVisibility,
    isConstructor: boolean,

    /**
     * Shown in italics
     */
    isAbstract: boolean,

    parameters: ClassDiagramParameter[],

    /**
     * Undefined: no return type is shown (constructors, unknown type).
     */
    returnType?: string,

    /**
     * The method returns no value (Java: void, Python: None). Then its return type is omitted if setting
     * classDiagram.omitVoidReturnType says so.
     */
    returnsNothing?: boolean,

    tooltip?: string,
    position?: ClassDiagramSourcePosition
}

export type ClassDiagramParameter = {
    identifier: string,

    /**
     * Undefined if unknown: then only the identifier is shown.
     */
    type?: string
}

/**
 * Arrow types; see ArrowHead.arrows for their look.
 */
export type ClassDiagramRelationType = "inheritance" | "realization" | "composition";

/**
 * Relation declared by a class, seen from that class:
 *  - inheritance: target is its superclass,
 *  - realization: target is an interface it implements,
 *    (both: arrow from the class to the target)
 *  - composition: target is the type of one of its fields (the part): arrow from the target to the class (the
 *    whole), with a diamond at the class.
 */
export type ClassDiagramRelation = {
    type: ClassDiagramRelationType,
    target: ClassDiagramClass
}
