import * as monaco from 'monaco-editor';
import { IRange } from "../../../common/range/Range";
import { JavaLocalVariable } from "../../codegenerator/JavaLocalVariable";
import { ColorHelper } from "../../lexer/ColorHelper";
import { JavaArrayType } from "../../types/JavaArrayType";
import { JavaField } from "../../types/JavaField";
import { JavaMethod } from "../../types/JavaMethod";
import { JavaParameter } from "../../types/JavaParameter";
import { JavaType } from "../../types/JavaType";
import { CompletionCategory, sortText } from "./CompletionRanking";

/**
 * Builds all completion items. Documentation is computed lazily (see resolveDocumentation), only for the item
 * which the user selects in the suggest widget.
 */

export type Retrigger = "suggest" | "parameterHints";

const retriggerCommands: Record<Retrigger, monaco.languages.Command> = {
    "suggest": { id: "editor.action.triggerSuggest", title: "" },
    "parameterHints": { id: "editor.action.triggerParameterHints", title: "" }
}

export type Documentation = string | (() => string | undefined) | undefined;

export type ItemOptions = {
    label: string,
    insertText: string,
    range: IRange,
    category: CompletionCategory,
    /** inheritance depth of members, see CompletionRanking */
    depth?: number,
    kind?: monaco.languages.CompletionItemKind,
    detail?: string,
    filterText?: string,
    isSnippet?: boolean,
    /** command executed after inserting the item: open suggest widget or parameter hints again */
    retrigger?: Retrigger,
    documentation?: Documentation
}

const lazyDocumentation: WeakMap<monaco.languages.CompletionItem, () => string | undefined> = new WeakMap();

export function createItem(o: ItemOptions): monaco.languages.CompletionItem {
    let item: monaco.languages.CompletionItem = {
        label: o.label,
        insertText: o.insertText,
        range: o.range,
        kind: o.kind ?? monaco.languages.CompletionItemKind.Snippet,
        sortText: sortText(o.category, o.label, o.depth)
    };
    if (o.detail) item.detail = o.detail;
    if (o.filterText) item.filterText = o.filterText;
    if (o.isSnippet) item.insertTextRules = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;
    if (o.retrigger) item.command = retriggerCommands[o.retrigger];
    if (typeof o.documentation == "string") {
        item.documentation = { value: o.documentation };
    } else if (o.documentation) {
        lazyDocumentation.set(item, o.documentation);
    }
    return item;
}

/**
 * Called by monaco (via JavaCompletionItemProvider.resolveCompletionItem) when the user selects an item.
 */
export function resolveDocumentation(item: monaco.languages.CompletionItem): monaco.languages.CompletionItem {
    let documentation = lazyDocumentation.get(item);
    if (documentation) {
        lazyDocumentation.delete(item);
        let value = documentation();
        if (value) item.documentation = { value: value };
    }
    return item;
}

/**
 * e.g. "substring(int beginIndex, int endIndex)" or "substring(beginIndex, endIndex)"
 */
export function methodLabel(method: JavaMethod, withTypes: boolean = true): string {
    return method.identifier + "(" + method.parameters.map(p => {
        if (p.isEllipsis) return (<JavaArrayType>p.type).getElementType().toString() + "... " + p.identifier;
        return (withTypes ? p.type.toString() + " " : "") + p.identifier;
    }).join(", ") + ")";
}

/**
 * e.g. "substring(${1:beginIndex}, ${2:endIndex})$0"; statements calling void methods end with ";".
 */
export function methodSnippet(method: JavaMethod, leftBracketAlreadyThere: boolean): string {
    if (leftBracketAlreadyThere) return method.identifier + "($0";
    let parameters = method.parameters.map((p, i) => "${" + (i + 1) + ":" + p.identifier + "}").join(", ");
    let isVoid = method.returnParameterType == null || method.returnParameterType.identifier == "void";
    return method.identifier + "(" + parameters + ")" + (isVoid ? ";$0" : "$0");
}

function arrayAccessSnippet(identifier: string, dimension: number): string {
    let snippet = identifier;
    for (let i = 0; i < dimension; i++) snippet += "[$" + (i + 1) + "]";
    return snippet + "$0";
}

function documentationOf(symbol: { documentation?: string | (() => string) }): Documentation {
    let documentation = symbol.documentation;
    if (documentation == null) return undefined;
    return typeof documentation == "string" ? documentation : () => documentation();
}

export function methodItem(method: JavaMethod, range: IRange, leftBracketAlreadyThere: boolean,
    category: CompletionCategory, depth: number = 0): monaco.languages.CompletionItem {
    return createItem({
        label: methodLabel(method),
        filterText: method.identifier,
        insertText: methodSnippet(method, leftBracketAlreadyThere),
        isSnippet: true,
        kind: monaco.languages.CompletionItemKind.Method,
        detail: method.returnParameterType ? method.returnParameterType.getDeclaration() : "void",
        documentation: documentationOf(method),
        retrigger: "parameterHints",
        range, category, depth
    });
}

/**
 * Item for super(...) inside a constructor
 */
export function superConstructorItem(constructor: JavaMethod, range: IRange, leftBracketAlreadyThere: boolean): monaco.languages.CompletionItem {
    return createItem({
        label: methodLabel(constructor).replace(constructor.identifier, "super"),
        filterText: "super",
        insertText: methodSnippet(constructor, leftBracketAlreadyThere).replace(constructor.identifier, "super"),
        isSnippet: true,
        kind: monaco.languages.CompletionItemKind.Method,
        documentation: documentationOf(constructor),
        retrigger: "parameterHints",
        range, category: CompletionCategory.Member
    });
}

/**
 * Item for a field or local variable; arrays get a second item with brackets (e.g. a[] for a[$1])
 */
export function variableItems(symbol: JavaField | JavaLocalVariable | JavaParameter, range: IRange, category: CompletionCategory,
    depth: number = 0): monaco.languages.CompletionItem[] {

    let field = symbol instanceof JavaField ? symbol : undefined;
    let isField = field != null;
    let type: JavaType | undefined = symbol.type;
    let isColorConstant = field != null && field.isStatic() && field.classEnum?.identifier == 'Color' && ColorHelper.predefinedColors[symbol.identifier] != null;

    let kind = isColorConstant ? monaco.languages.CompletionItemKind.Color :
        isField ? monaco.languages.CompletionItemKind.Field : monaco.languages.CompletionItemKind.Variable;

    let items = [createItem({
        label: symbol.identifier,
        insertText: symbol.identifier,
        kind: kind,
        detail: isColorConstant ? ColorHelper.intColorToHexRGB(ColorHelper.predefinedColors[symbol.identifier]) :
            (isField ? type?.toString() : symbol.getDeclaration()),
        documentation: documentationOf(symbol),
        range, category, depth
    })];

    if (type?.kind == "array") {
        let dimension = (<JavaArrayType>type).dimension;
        items.push(createItem({
            label: symbol.identifier + "[]".repeat(dimension),
            filterText: symbol.identifier,
            insertText: arrayAccessSnippet(symbol.identifier, dimension),
            isSnippet: true,
            kind: kind,
            detail: symbol.getDeclaration(),
            range, category, depth
        }));
    }

    return items;
}
