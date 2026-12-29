import { DOM } from "../../../tools/DOM";
import { Tab } from "../../../tools/TabManager";
import type { IMain } from "../../common/IMain";
import { SchedulerState } from "../../common/interpreter/SchedulerState";
import { nameKey } from "../EosNames";
import { EosDiagramMessages } from "./EosDiagramMessages";
import { makeDiagramTabBody, objectDiagramOf, renderDiagram } from "./EosDiagrams";
import { getVisibleObjectVariables } from "./EosVisibleVariables";

/**
 * Right panel tab: the user chooses a variable, whose object is shown as object diagram. It follows the program if this is
 * paused or slow (see Interpreter.isSlow).
 */
export class EosObjectsTab extends Tab {

    #select: HTMLSelectElement;
    #hintDiv: HTMLDivElement;
    #diagramDiv: HTMLDivElement;

    /** Chosen variable. It stays chosen while it isn't visible, e.g. because the program is in another method. */
    #chosenName: string | undefined;

    /** options and diagram which are shown at the moment, as JSON: they are only built anew if they have changed */
    #shownOptions: string = "";
    #shownDiagram: string = "";

    #updateTimer?: ReturnType<typeof setTimeout>;

    constructor(private main: IMain) {
        super("EOS Objects", EosDiagramMessages.objects(), ["jo_eosDiagramTab"]);
        const { select, contentDiv } = makeDiagramTabBody(this.bodyDiv, EosDiagramMessages.variable());
        this.#select = select;
        this.#hintDiv = DOM.makeDiv(contentDiv, "jo_eosDiagramTab_hint");
        this.#diagramDiv = DOM.makeDiv(contentDiv);

        select.onchange = () => {
            this.#chosenName = select.value;
            this.update();
        };
        this.onShow = () => {
            this.#listenToInterpreter();
            this.update();
        };
    }

    /** (The interpreter doesn't exist yet when the tab is created. Registering a listener twice has no effect.) */
    #listenToInterpreter() {
        const eventManager = this.main.getInterpreter().eventManager;
        eventManager.on("slowStepsExecuted", this.#updateIfActive);
        eventManager.on("stateChanged", this.#updateSoon);
        eventManager.on("speedChanged", this.#updateHint);
    }

    #updateIfActive = () => {
        if (this.isActive()) this.update();
    };

    /** Program or console may still be doing something when they report the change of the state. */
    #updateSoon = () => {
        clearTimeout(this.#updateTimer);
        this.#updateTimer = setTimeout(this.#updateIfActive);
    };

    #runsTooFast(): boolean {
        const interpreter = this.main.getInterpreter();
        return interpreter.state == SchedulerState.running && !interpreter.isSlow();
    }

    #updateHint = () => {
        const hasVariables = this.#select.options.length > 1;
        this.#hintDiv.textContent = this.#runsTooFast() ? EosDiagramMessages.runsTooFast()
            : hasVariables ? "" : EosDiagramMessages.noObjects();
    };

    update() {
        const variables = getVisibleObjectVariables(this.main.getInterpreter(), this.main.getRepl());
        const chosenKey = this.#chosenName === undefined ? undefined : nameKey(this.#chosenName);
        const chosen = variables.find(v => nameKey(v.variable.identifier) == chosenKey);

        this.#showOptions(variables.map(v => v.variable.identifier), chosen?.variable.identifier);
        this.#updateHint();

        const diagram = chosen && objectDiagramOf(chosen.variable, chosen.value);
        const json = JSON.stringify(diagram) ?? "";
        if (json == this.#shownDiagram) return;
        this.#shownDiagram = json;
        if (diagram) {
            renderDiagram(this.#diagramDiv, diagram);
        } else {
            DOM.clear(this.#diagramDiv);
        }
    }

    /**
     * The first option stands for "nothing chosen" or for the chosen variable which isn't visible.
     * (An open dropdown field is closed by the browser when its options change, so they mustn't change with each step.)
     */
    #showOptions(names: string[], chosenName: string | undefined) {
        const firstOption = chosenName !== undefined || this.#chosenName === undefined
            ? EosDiagramMessages.chooseVariable() : EosDiagramMessages.notVisible(this.#chosenName);

        const json = JSON.stringify([firstOption, names]);
        if (json != this.#shownOptions) {
            this.#shownOptions = json;
            this.#select.replaceChildren();
            const option = new Option(firstOption, "");
            option.disabled = true;
            this.#select.add(option);
            for (const name of names) this.#select.add(new Option(name, name));
        }
        this.#select.value = chosenName ?? "";
    }
}
