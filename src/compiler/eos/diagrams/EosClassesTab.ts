import { DOM } from "../../../tools/DOM";
import { Tab } from "../../../tools/TabManager";
import { EosDiagramMessages } from "./EosDiagramMessages";
import { classDiagramOf, getVisibleClasses, makeDiagramTabBody, renderDiagram } from "./EosDiagrams";

/**
 * Right panel tab: the user chooses a class, which is shown as class diagram.
 */
export class EosClassesTab extends Tab {

    #select: HTMLSelectElement;
    #diagramDiv: HTMLDivElement;

    constructor() {
        super("EOS Classes", EosDiagramMessages.classes(), ["jo_eosDiagramTab"]);
        const { select, contentDiv } = makeDiagramTabBody(this.bodyDiv, EosDiagramMessages.class_());
        this.#select = select;
        this.#diagramDiv = DOM.makeDiv(contentDiv);

        for (const type of getVisibleClasses()) select.add(new Option(type.identifier));
        select.onchange = () => this.#showSelectedClass();
        this.onShow = () => this.#showSelectedClass();
    }

    #showSelectedClass() {
        const type = getVisibleClasses().find(t => t.identifier == this.#select.value);
        if (type) renderDiagram(this.#diagramDiv, classDiagramOf(type));
    }
}
