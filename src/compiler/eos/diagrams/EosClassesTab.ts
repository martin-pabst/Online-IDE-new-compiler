import { DOM } from "../../../tools/DOM";
import { Tab } from "../../../tools/TabManager";
import type { IMain } from "../../common/IMain";
import { EosCompiler } from "../EosCompiler";
import { EosDiagramMessages } from "./EosDiagramMessages";
import { classDiagramOf, getVisibleClasses, makeDiagramTabBody, renderDiagram } from "./EosDiagrams";

/**
 * Right panel tab: the user chooses a class, which is shown as class diagram.
 */
export class EosClassesTab extends Tab {

    #select: HTMLSelectElement;
    #diagramDiv: HTMLDivElement;
    /** as JSON */
    #shownDiagram: string = "";

    constructor(private main: IMain) {
        super("EOS Classes", EosDiagramMessages.classes(), ["jo_eosDiagramTab"]);
        const { select, contentDiv } = makeDiagramTabBody(this.bodyDiv, EosDiagramMessages.class_());
        this.#select = select;
        this.#diagramDiv = DOM.makeDiv(contentDiv);

        for (const type of getVisibleClasses()) select.add(new Option(type.identifier));
        select.onchange = () => this.#showSelectedClass();
        this.onShow = () => {
            // The types of the attributes depend on the settings. (Registering a listener twice has no effect.)
            this.main.getCompiler()?.eventManager.on("compilationFinished", this.#updateIfActive);
            this.#showSelectedClass();
        };
    }

    #updateIfActive = () => {
        if (this.isActive()) this.#showSelectedClass();
    };

    #showSelectedClass() {
        const compiler = this.main.getCompiler();
        if (compiler instanceof EosCompiler) compiler.prepareClassTable();

        const type = getVisibleClasses().find(t => t.identifier == this.#select.value);
        if (!type) return;
        const diagram = classDiagramOf(type);
        const json = JSON.stringify(diagram);
        if (json == this.#shownDiagram) return;
        this.#shownDiagram = json;
        renderDiagram(this.#diagramDiv, diagram);
    }
}
