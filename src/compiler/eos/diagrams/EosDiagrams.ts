import { DOM } from "../../../tools/DOM";
import type { EosVariable } from "../checker/EosSymbols";
import { realToString } from "../runtime/EosMath";
import { EosObject } from "../runtime/EosObject";
import { getAllTypes } from "../types/EosClassTable";
import { EosClassType } from "../types/EosTypes";
import '/assets/css/eos.css';

type DiagramLine = { text: string, tooltip?: string };

/**
 * Content of a class diagram or object diagram: a heading and sections below it, separated by lines
 */
export type EosDiagram = {
    kind: "class" | "object",
    heading: DiagramLine & { italic?: boolean },
    sections: DiagramLine[][]
};

/** Classes which are shown to the user, in alphabetical order */
export function getVisibleClasses(): EosClassType[] {
    return getAllTypes().filter(type => type instanceof EosClassType && !type.isInternal)
        .sort((a, b) => a.identifier.localeCompare(b.identifier, "de")) as EosClassType[];
}

/** All attributes and methods, inherited ones too: the diagram shows a single class without its base class. */
export function classDiagramOf(type: EosClassType): EosDiagram {
    return {
        kind: "class",
        heading: { text: type.identifier, tooltip: type.getDocumentation(), italic: type.isAbstract },
        sections: [
            type.getAllAttributes().map(a => ({ text: a.signature, tooltip: a.getDocumentation() })),
            type.getAllMethods().map(m => ({ text: m.signature, tooltip: m.getDocumentation() }))
        ]
    };
}

export function objectDiagramOf(variable: EosVariable, object: EosObject): EosDiagram {
    const type = object.getType();
    return {
        kind: "object",
        heading: { text: `${variable.identifier}: ${type}` },
        sections: [
            type.getAllAttributes().map(a => ({
                text: `${a.identifier} = ${valueToText((<any>object)[a.propertyName])}`, tooltip: a.getDocumentation()
            }))
        ]
    };
}

function valueToText(value: any): string {
    switch (typeof value) {
        case "string": return `"${value}"`;
        case "number": return realToString(value);
        case "boolean": return value ? "wahr" : "falsch";
        default: return value instanceof EosObject ? value.describe() : String(value);
    }
}

/** Replaces the content of parent. */
export function renderDiagram(parent: HTMLElement, diagram: EosDiagram) {
    DOM.clear(parent);
    const box = DOM.makeDiv(parent, "jo_eosDiagram", "jo_eosDiagram_" + diagram.kind);

    const addLine = (section: HTMLElement, { text, tooltip }: DiagramLine) => {
        const line = DOM.makeDiv(section, "jo_eosDiagram_line");
        line.textContent = text;
        if (tooltip) line.title = tooltip;
        return line;
    };

    const heading = addLine(box, diagram.heading);
    heading.classList.add("jo_eosDiagram_heading");
    if (diagram.heading.italic) heading.classList.add("jo_eosDiagram_abstract");

    for (const lines of diagram.sections) {
        const section = DOM.makeDiv(box, "jo_eosDiagram_section");
        lines.forEach(line => addLine(section, line));
    }
}

/** Dropdown field with scrollable content below it */
export function makeDiagramTabBody(bodyDiv: HTMLElement, caption: string): { select: HTMLSelectElement, contentDiv: HTMLDivElement } {
    const label = <HTMLLabelElement>DOM.makeElement(bodyDiv, "label", "jo_eosDiagramTab_header");
    DOM.makeSpan(label).textContent = caption;
    const select = <HTMLSelectElement>DOM.makeElement(label, "select", "jo_settingsSelect");
    return { select, contentDiv: DOM.makeDiv(bodyDiv, "jo_eosDiagramTab_content", "jo_scrollable") };
}
