/**
 * The only place that decides the order of completion items.
 *
 * Monaco sorts the items by its fuzzy score first (which already prefers matching case and contiguous matches).
 * sortText only decides between items with equal score. Every item gets its sortText from its category and,
 * inside the category, from its depth (e.g. inheritance depth of a member: own members before inherited ones)
 * and its label.
 */
export enum CompletionCategory {
    ExpectedType = 0,       // after new: classes compatible with the type of the variable to assign to
    LocalVariable = 1,      // local variables and parameters
    Member = 2,             // fields and methods (of the current class or after a dot)
    ClassBodyGenerator = 3, // constructor, getters, setters, overriding/implementing methods
    Keyword = 4,            // keywords and statement snippets
    Type = 5,               // classes, interfaces, enums, packages, primitive types
    AnonymousClass = 6,     // after new: interfaces and abstract classes (except the expected type)
}

export function sortText(category: CompletionCategory, label: string, depth: number = 0): string {
    return String(category).padStart(2, "0") + String(Math.min(depth, 99)).padStart(2, "0") + label;
}
