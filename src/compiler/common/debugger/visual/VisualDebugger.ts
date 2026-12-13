import { DOM } from "../../../../tools/DOM";
import { copyTextToClipboard } from "../../../../tools/HtmlTools";
import { IconButtonComponent } from "../../../../tools/components/IconButtonComponent";
import type { Error } from "../../Error";
import type { IMain } from "../../IMain";
import { ArrayExtractor, ArrayVisualizationData } from "./array/ArrayExtractor";
import { ArrayRenderer } from "./array/ArrayRenderer";
import type { DataFetcher } from "./DataFetcher";
import { ExpressionEditor } from "./ExpressionEditor";
import type { ExpressionEditorContext } from "./ExpressionEditorRegistry";
import { ObjectGraphData, ObjectGraphExtractor } from "./graph/ObjectGraphExtractor";
import { ObjectGraphRenderer } from "./graph/ObjectGraphRenderer";
import {
    ArrayWithIndicesConfiguration, cloneConfiguration, configurationsEqual, emptyConfiguration,
    ObjectGraphWithPointersConfiguration, VisualDebuggerConfiguration, VisualizerType
} from "./VisualDebuggerConfiguration";
import { VDM } from "./VisualDebuggerMessages";
import '/assets/css/visualdebugger.css';

/**
 * What the visual debugger needs from a programming language
 */
export interface VisualDebuggerLanguageSupport {
    /** language of the expression editors */
    monacoLanguageId: string;
    fetcher: DataFetcher;
    /** source code calling visualDebugger(...) with the configuration (button "copy") */
    toSource(configuration: VisualDebuggerConfiguration): string;
    /** errors of an expression for markers in the expression editor; undefined: can't be checked now */
    checkExpression?(expression: string): Error[] | undefined;
    /** code completion in the expression editor */
    codeAssistance?(): ExpressionEditorContext | undefined;
}

export type DatasourceRole = "array" | "index" | "index1" | "index2" | "temporary" | "startObject" | "pointer";

type DatasourceLine = {
    expression: string;
    role: DatasourceRole;
    caption?: string;
    color?: string;
    /** key of the datasource in the configuration (see #buildConfiguration) */
    key?: string;
    optionsOpen?: boolean;
    editor?: ExpressionEditor;
};

type WideOptions = {
    caption?: string;
    defaultColor?: string;
    captionFieldIdentifier?: string;
    maxDepth?: number;
};

const ROLES: Record<VisualizerType, DatasourceRole[]> = {
    "array": ["index", "index1", "index2", "temporary"],
    "objects": ["startObject", "pointer"]
};

function roleCaption(role: DatasourceRole): string {
    switch (role) {
        case "array": return VDM.roleArray();
        case "index": return VDM.roleIndex();
        case "index1": return VDM.roleFirstIndex();
        case "index2": return VDM.roleSecondIndex();
        case "temporary": return VDM.roleTemporary();
        case "startObject": return VDM.roleStartObject();
        case "pointer": return VDM.rolePointer();
    }
}

function roleHasCaption(role: DatasourceRole) {
    return role == "temporary" || role == "startObject" || role == "pointer";
}

function roleHasColor(role: DatasourceRole) {
    return role == "startObject" || role == "pointer";
}

/** css color -> #rrggbb for <input type="color"> */
function toHexColor(color: string | undefined, fallback: string): string {
    if (!color) return fallback;
    if (/^#[0-9a-f]{6}$/i.test(color)) return color;
    try {
        let context = document.createElement("canvas").getContext("2d");
        if (!context) return fallback;
        context.fillStyle = fallback;
        context.fillStyle = color;
        let result = context.fillStyle;
        return /^#[0-9a-f]{6}$/i.test(result) ? result : fallback;
    } catch (e) {
        return fallback;
    }
}

/**
 * Visual debugger (tab "Visualized" of the debugger view, see visual_debugger.md): a configuration (visualizer type,
 * datasources with roles and options) and a main panel which shows the visualization. The data is fetched by the
 * language's DataFetcher, extracted by the visualizer's DataExtractor and rendered by its renderer
 * - after each pause and step (Interpreter.updateDebugger), with less than 20 steps/s after each step (java),
 * - when another frame is selected in the call stack of the "Symbolic" tab,
 * - when the configuration changes.
 */
export class VisualDebugger {

    #type: VisualizerType = "array";
    #lines: DatasourceLine[] = [];
    #options: WideOptions = {};

    #headerDiv: HTMLDivElement;
    #typeSelect: HTMLSelectElement;
    #typeOptionsDiv: HTMLDivElement;
    #typeOptionsOpen: boolean = false;
    #linesDiv: HTMLDivElement;
    #panel: HTMLDivElement;
    #placeholder: HTMLDivElement;

    #arrayExtractor = new ArrayExtractor();
    #graphExtractor = new ObjectGraphExtractor();
    #arrayRenderer?: ArrayRenderer;
    #graphRenderer?: ObjectGraphRenderer;

    // updates
    #updating: boolean = false;
    #updatePending: boolean = false;
    #dirty: boolean = false;
    #generation: number = 0;

    // visualDebugger(...) of the program
    #shownInIDE: boolean = false;
    #editedSinceStart: boolean = false;
    #lastProgramConfiguration?: VisualDebuggerConfiguration;

    constructor(private main: IMain, private container: HTMLElement, private support: VisualDebuggerLanguageSupport,
        private language: string, private isVisible: () => boolean, private activateTab: () => void) {

        container.classList.add("jo_visualDebugger");

        // One css grid with the columns "label/role" | "type/expression" | settings button | delete button, so that
        // these components of the header and of all datasource lines line up. Header and lines have
        // display: contents, the option panels, the separator and the add button's line span all columns.
        let configurationDiv = DOM.makeDiv(container, "jo_vd_configuration");

        this.#headerDiv = DOM.makeDiv(configurationDiv, "jo_vd_header");
        let label = DOM.makeSpan(this.#headerDiv, "jo_vd_headerLabel");
        label.textContent = VDM.visualizer();
        this.#typeSelect = <HTMLSelectElement>DOM.makeElement(this.#headerDiv, "select", "jo_vd_select", "jo_vd_typeSelect");
        for (let [value, caption] of [["array", VDM.arrayWithIndices()], ["objects", VDM.objectGraph()]]) {
            let option = document.createElement("option");
            option.value = value;
            option.textContent = caption;
            this.#typeSelect.appendChild(option);
        }
        this.#typeSelect.addEventListener("change", () => this.#changeType(<VisualizerType>this.#typeSelect.value));

        let optionsButton = DOM.makeDiv(this.#headerDiv, "img_gear", "jo_button", "jo_active", "jo_vd_optionsButton");
        optionsButton.title = VDM.settings();
        optionsButton.addEventListener("click", () => {
            this.#typeOptionsOpen = !this.#typeOptionsOpen;
            this.#renderTypeOptions();
        });

        let copyButton = new IconButtonComponent(this.#headerDiv, "img_copy", () => {
            copyTextToClipboard(this.support.toSource(this.getConfiguration()));
            copyButton.divElement.classList.add("jo_vd_copied");
            copyButton.title = VDM.copied();
            setTimeout(() => {
                copyButton.divElement.classList.remove("jo_vd_copied");
                copyButton.title = VDM.copyDefinition();
            }, 1200);
        }, VDM.copyDefinition(), false, "append");
        copyButton.divElement.classList.add("jo_vd_copyButton");

        this.#typeOptionsDiv = DOM.makeDiv(configurationDiv, "jo_vd_typeOptions");
        DOM.makeDiv(configurationDiv, "jo_vd_separator");
        this.#linesDiv = DOM.makeDiv(configurationDiv, "jo_vd_lines");

        let addDiv = DOM.makeDiv(configurationDiv, "jo_vd_addLine");
        let addButton = DOM.makeDiv(addDiv, "jo_vd_addButton");
        addButton.textContent = "+";
        addButton.title = VDM.addDatasource();
        addButton.addEventListener("click", () => this.#addLine());

        this.#panel = DOM.makeDiv(container, "jo_vd_panel", "jo_scrollable");
        this.#placeholder = DOM.makeDiv(this.#panel, "jo_vd_message", "jo_vd_placeholderMessage");
        this.#placeholder.textContent = VDM.noData();

        this.#loadFromWorkspace();
    }

    // ----------------------------- configuration ---------------------------------------

    /**
     * Current configuration (normalized: unset options are omitted)
     */
    getConfiguration(): VisualDebuggerConfiguration {
        return this.#buildConfiguration();
    }

    #buildConfiguration(): VisualDebuggerConfiguration {
        if (this.#type == "array") {
            let configuration: ArrayWithIndicesConfiguration = { type: "array", expression: "", indices: [], temporaryValues: [] };
            if (this.#options.caption) configuration.caption = this.#options.caption;
            this.#lines.forEach((line, i) => {
                if (i == 0) {
                    configuration.expression = line.expression;
                    line.key = "array";
                    return;
                }
                switch (line.role) {
                    case "temporary":
                        line.key = "temp" + configuration.temporaryValues.length;
                        configuration.temporaryValues.push(line.caption ? { expression: line.expression, caption: line.caption } : { expression: line.expression });
                        break;
                    default:
                        line.key = "index" + configuration.indices.length;
                        configuration.indices.push(line.role == "index2" ? { expression: line.expression, dimension: 2 }
                            : line.role == "index1" ? { expression: line.expression, dimension: 1 } : { expression: line.expression });
                }
            });
            return configuration;
        }

        let configuration: ObjectGraphWithPointersConfiguration = { type: "objects", startObjects: [], pointers: [] };
        if (this.#options.defaultColor) configuration.defaultColor = this.#options.defaultColor;
        if (this.#options.captionFieldIdentifier) configuration.captionFieldIdentifier = this.#options.captionFieldIdentifier;
        if (this.#options.maxDepth !== undefined) configuration.maxDepth = this.#options.maxDepth;
        for (let line of this.#lines) {
            let datasource: any = { expression: line.expression };
            if (line.color) datasource.color = line.color;
            if (line.caption) datasource.caption = line.caption;
            if (line.role == "pointer") {
                line.key = "pointer" + configuration.pointers.length;
                configuration.pointers.push(datasource);
            } else {
                line.key = "start" + configuration.startObjects.length;
                configuration.startObjects.push(datasource);
            }
        }
        return configuration;
    }

    #applyConfiguration(configuration: VisualDebuggerConfiguration) {
        this.#type = configuration.type;
        this.#lines = [];
        if (configuration.type == "array") {
            this.#options = { caption: configuration.caption };
            this.#lines.push({ expression: configuration.expression, role: "array" });
            for (let index of configuration.indices) {
                this.#lines.push({ expression: index.expression, role: index.dimension == 2 ? "index2" : index.dimension == 1 ? "index1" : "index" });
            }
            for (let tv of configuration.temporaryValues) {
                this.#lines.push({ expression: tv.expression, role: "temporary", caption: tv.caption });
            }
        } else {
            this.#options = {
                defaultColor: configuration.defaultColor,
                captionFieldIdentifier: configuration.captionFieldIdentifier,
                maxDepth: configuration.maxDepth
            };
            for (let s of configuration.startObjects) this.#lines.push({ expression: s.expression, role: "startObject", caption: s.caption, color: s.color });
            for (let p of configuration.pointers) this.#lines.push({ expression: p.expression, role: "pointer", caption: p.caption, color: p.color });
            if (this.#lines.length == 0) this.#lines.push({ expression: "", role: "startObject" });
        }
        this.#typeSelect.value = this.#type;
        this.#renderTypeOptions();
        this.#renderLines();
        this.#buildConfiguration();
        this.#storeInSession();
    }

    /**
     * The configuration is stored in the settings of the current workspace (saved with the workspace)
     */
    #storeInSession() {
        let workspace = this.main.getCurrentWorkspace();
        if (!workspace || workspace != this.#workspace) return;
        let configuration = cloneConfiguration(this.#buildConfiguration());
        let stored = workspace.settings.visualDebugger;
        if (stored ? configurationsEqual(stored, configuration) : configurationsEqual(emptyConfiguration("array"), configuration)) return;
        workspace.settings.visualDebugger = configuration;
        workspace.saved = false;
    }

    #workspace?: object;

    #loadFromWorkspace() {
        let workspace = this.main.getCurrentWorkspace();
        this.#workspace = workspace;
        let stored = workspace?.settings?.visualDebugger;
        this.#applyConfiguration(stored ? cloneConfiguration(stored) : emptyConfiguration("array"));
    }

    /**
     * Another workspace has become the current one: show its configuration (or an empty one)
     */
    onWorkspaceChanged() {
        if (this.main.getCurrentWorkspace() == this.#workspace) return;
        this.#clearRenderers();
        this.support.fetcher.releaseReferences();
        this.#lastProgramConfiguration = undefined;
        this.#editedSinceStart = false;
        this.#loadFromWorkspace();
        this.#dirty = true;
    }

    /**
     * The user changed the configuration
     */
    #onConfigurationEdited() {
        this.#editedSinceStart = true;
        this.#storeInSession();
        this.#buildConfiguration();
        this.support.fetcher.releaseReferences();
        this.scheduleUpdate();
    }

    #changeType(type: VisualizerType) {
        if (type == this.#type) return;
        let expressions = this.#lines.map(l => l.expression).filter(e => e.trim() != "");
        this.#type = type;
        this.#options = {};
        if (type == "array") {
            this.#lines = [{ expression: expressions[0] ?? "", role: "array" }];
            expressions.slice(1).forEach(e => this.#lines.push({ expression: e, role: "index" }));
        } else {
            this.#lines = expressions.map(e => ({ expression: e, role: "startObject" }));
            if (this.#lines.length == 0) this.#lines.push({ expression: "", role: "startObject" });
        }
        this.#clearRenderers();
        this.#renderTypeOptions();
        this.#renderLines();
        this.#onConfigurationEdited();
    }

    #addLine() {
        let role: DatasourceRole = this.#type == "array" ? (this.#lines.length == 0 ? "array" : "index") : "pointer";
        if (this.#type == "objects" && !this.#lines.some(l => l.role == "startObject")) role = "startObject";
        let line: DatasourceLine = { expression: "", role: role };
        this.#lines.push(line);
        this.#renderLines();
        this.#buildConfiguration();
        this.#storeInSession();
        line.editor?.startEditing();
    }

    // ----------------------------- GUI -------------------------------------------------

    #renderTypeOptions() {
        let div = this.#typeOptionsDiv;
        DOM.clear(div);
        div.style.display = this.#typeOptionsOpen ? "" : "none";
        if (!this.#typeOptionsOpen) return;

        if (this.#type == "array") {
            this.#textOption(div, VDM.caption(), this.#options.caption, VDM.captionTooltip(), (value) => this.#options.caption = value);
        } else {
            this.#colorOption(div, VDM.defaultColor(), this.#options.defaultColor, "#8ecae6", (value) => this.#options.defaultColor = value);
            this.#textOption(div, VDM.captionFieldIdentifier(), this.#options.captionFieldIdentifier, VDM.captionTooltip(), (value) => this.#options.captionFieldIdentifier = value);
            let row = DOM.makeDiv(div, "jo_vd_optionRow");
            let label = DOM.makeSpan(row, "jo_vd_optionLabel");
            label.textContent = VDM.maxDepth();
            let input = <HTMLInputElement>DOM.makeElement(row, "input", "jo_vd_input", "jo_vd_numberInput");
            input.type = "number";
            input.min = "0";
            input.placeholder = VDM.unlimited();
            input.value = this.#options.maxDepth === undefined ? "" : "" + this.#options.maxDepth;
            input.addEventListener("change", () => {
                let value = parseInt(input.value);
                this.#options.maxDepth = Number.isFinite(value) && value >= 0 ? value : undefined;
                if (this.#options.maxDepth === undefined) input.value = "";
                this.#onConfigurationEdited();
            });
        }
    }

    #textOption(parent: HTMLElement, caption: string, value: string | undefined, tooltip: string, setter: (value: string | undefined) => void) {
        let row = DOM.makeDiv(parent, "jo_vd_optionRow");
        let label = DOM.makeSpan(row, "jo_vd_optionLabel");
        label.textContent = caption;
        let input = <HTMLInputElement>DOM.makeElement(row, "input", "jo_vd_input");
        input.type = "text";
        input.value = value ?? "";
        input.title = tooltip;
        input.spellcheck = false;
        input.addEventListener("change", () => {
            let text = input.value.trim();
            setter(text == "" ? undefined : text);
            this.#onConfigurationEdited();
        });
        input.addEventListener("keydown", (event) => {
            if (event.key == "Enter") input.blur();
        });
    }

    #colorOption(parent: HTMLElement, caption: string, value: string | undefined, fallback: string, setter: (value: string | undefined) => void) {
        let row = DOM.makeDiv(parent, "jo_vd_optionRow");
        let label = DOM.makeSpan(row, "jo_vd_optionLabel");
        label.textContent = caption;
        let checkbox = <HTMLInputElement>DOM.makeElement(row, "input", "jo_vd_checkbox");
        checkbox.type = "checkbox";
        checkbox.checked = value !== undefined;
        checkbox.title = VDM.useColor();
        let picker = <HTMLInputElement>DOM.makeElement(row, "input", "jo_vd_colorInput");
        picker.type = "color";
        picker.value = toHexColor(value, fallback);
        picker.disabled = value === undefined;
        checkbox.addEventListener("change", () => {
            picker.disabled = !checkbox.checked;
            setter(checkbox.checked ? picker.value : undefined);
            this.#onConfigurationEdited();
        });
        picker.addEventListener("change", () => {
            setter(picker.value);
            this.#onConfigurationEdited();
        });
    }

    #renderLines() {
        DOM.clear(this.#linesDiv);
        this.#lines.forEach((line, index) => this.#renderLine(line, index));
    }

    #renderLine(line: DatasourceLine, index: number) {
        let lineDiv = DOM.makeDiv(this.#linesDiv, "jo_vd_line");
        let select = <HTMLSelectElement>DOM.makeElement(lineDiv, "select", "jo_vd_select", "jo_vd_roleSelect");
        let roles: DatasourceRole[] = this.#type == "array" && index == 0 ? ["array"] : ROLES[this.#type];
        for (let role of roles) {
            let option = document.createElement("option");
            option.value = role;
            option.textContent = roleCaption(role);
            select.appendChild(option);
        }
        select.value = line.role;
        // the first datasource of the array visualizer is always the array
        select.disabled = this.#type == "array" && index == 0;
        select.addEventListener("change", () => {
            line.role = <DatasourceRole>select.value;
            if (!roleHasCaption(line.role)) line.caption = undefined;
            if (!roleHasColor(line.role)) line.color = undefined;
            this.#renderLines();
            this.#onConfigurationEdited();
        });

        line.editor = new ExpressionEditor(lineDiv, line.expression, {
            monacoLanguageId: this.support.monacoLanguageId,
            codeAssistance: this.support.codeAssistance ? () => this.support.codeAssistance!() : undefined,
            check: this.support.checkExpression ? (text) => this.support.checkExpression!(text) : undefined,
            onCommit: (text) => {
                line.expression = text;
                this.#onConfigurationEdited();
            }
        });

        let hasOptions = roleHasCaption(line.role) || roleHasColor(line.role);
        let optionsButton = DOM.makeDiv(lineDiv, "img_gear", "jo_button", "jo_active", "jo_vd_optionsButton");
        optionsButton.title = VDM.settings();
        optionsButton.style.visibility = hasOptions ? "" : "hidden";

        let deleteButton = DOM.makeDiv(lineDiv, "img_delete", "jo_button", "jo_active", "jo_vd_deleteButton");
        deleteButton.title = VDM.deleteDatasource();
        deleteButton.style.visibility = index == 0 ? "hidden" : "";
        deleteButton.addEventListener("click", () => {
            this.#lines.splice(this.#lines.indexOf(line), 1);
            this.#renderLines();
            this.#onConfigurationEdited();
        });

        let optionsDiv = DOM.makeDiv(this.#linesDiv, "jo_vd_lineOptions");
        let renderOptions = () => {
            DOM.clear(optionsDiv);
            optionsDiv.style.display = line.optionsOpen && hasOptions ? "" : "none";
            if (!line.optionsOpen || !hasOptions) return;
            if (roleHasCaption(line.role)) {
                this.#textOption(optionsDiv, VDM.caption(), line.caption, VDM.captionTooltip(), (value) => line.caption = value);
            }
            if (roleHasColor(line.role)) {
                this.#colorOption(optionsDiv, VDM.color(), line.color, line.role == "pointer" ? "#fff176" : "#8ecae6", (value) => line.color = value);
            }
        };
        optionsButton.addEventListener("click", () => {
            line.optionsOpen = !line.optionsOpen;
            renderOptions();
        });
        renderOptions();
    }

    #showErrors(errors: Record<string, string>) {
        for (let line of this.#lines) {
            line.editor?.setError(line.key ? errors[line.key] : undefined);
        }
    }

    #clearRenderers() {
        this.#arrayRenderer?.destroy();
        this.#arrayRenderer = undefined;
        this.#graphRenderer?.destroy();
        this.#graphRenderer = undefined;
        this.#placeholder.style.display = "";
    }

    // ----------------------------- updates ---------------------------------------------

    /**
     * Called by the interpreter after the debugger view has been updated (pause, step, slow speed)
     */
    onDebuggerViewUpdated() {
        this.#dirty = false;
        this.scheduleUpdate();
    }

    /**
     * The tab "Visualized" has been shown, or the debugger view got a size (it was hidden as a whole)
     */
    onTabShown() {
        // not right away: the tab may be activated by visualDebugger(...) in the middle of a step
        setTimeout(() => {
            if (this.#dirty) this.scheduleUpdate();
        }, 0);
    }

    scheduleUpdate() {
        if (!this.isVisible()) {
            this.#dirty = true;
            return;
        }
        if (this.#updating) {
            this.#updatePending = true;
            return;
        }
        this.#dirty = false;
        this.#update().finally(() => {
            this.#updating = false;
            if (this.#updatePending) {
                this.#updatePending = false;
                this.scheduleUpdate();
            }
        });
    }

    async #update() {
        this.#updating = true;
        let generation = ++this.#generation;
        let configuration = this.#buildConfiguration();
        let type = configuration.type;
        let extractor = type == "array" ? this.#arrayExtractor : this.#graphExtractor;
        let request = extractor.request(<any>configuration);

        let fetched = await this.support.fetcher.fetch(request);
        if (!fetched || generation != this.#generation || type != this.#type) return;

        this.#placeholder.style.display = "none";
        if (type == "array") {
            let data: ArrayVisualizationData = this.#arrayExtractor.extract(<ArrayWithIndicesConfiguration>configuration, fetched);
            if (!this.#arrayRenderer) this.#arrayRenderer = new ArrayRenderer(this.#panel);
            this.#arrayRenderer.render(data);
            this.#showErrors(data.errors);
        } else {
            let data: ObjectGraphData = this.#graphExtractor.extract(<ObjectGraphWithPointersConfiguration>configuration, fetched);
            if (!this.#graphRenderer) this.#graphRenderer = new ObjectGraphRenderer(this.#panel);
            this.#graphRenderer.render(data);
            this.#showErrors(data.errors);
        }
    }

    // ----------------------------- program runs ----------------------------------------

    /**
     * The debugger view is shown: a program starts. The panel is empty until the first rendering.
     */
    onProgramStart() {
        this.#shownInIDE = true;
        this.#editedSinceStart = false;
        this.#lastProgramConfiguration = undefined;
        this.support.fetcher.releaseReferences();
        this.#arrayRenderer?.clear();
        this.#graphRenderer?.clear();
        this.#placeholder.style.display = "";
        this.#showErrors({});
    }

    /**
     * The debugger view is hidden: the program has ended. The last rendering stays until the next start.
     */
    onProgramEnd() {
        this.#shownInIDE = false;
        this.support.fetcher.releaseReferences();
    }

    /**
     * visualDebugger(...) has been called by the program (the configuration has been checked already). It replaces the
     * current configuration if it differs from the one of the GUI (if the user edited it since the program started)
     * or from the one of the program's last call.
     * @param configurationJson normalized configuration
     */
    configureFromProgram(configurationJson: string) {
        if (!this.#shownInIDE) return;
        let configuration: VisualDebuggerConfiguration = JSON.parse(configurationJson);
        let reference = this.#editedSinceStart || !this.#lastProgramConfiguration ? this.#buildConfiguration() : this.#lastProgramConfiguration;
        this.#lastProgramConfiguration = configuration;
        if (configurationsEqual(configuration, reference)) return;

        this.#clearRenderers();
        this.support.fetcher.releaseReferences();
        this.#applyConfiguration(configuration);
        this.activateTab();
        // java calls this in the middle of a step: the expressions are evaluated at the next pause or step
        this.#dirty = true;
    }

    destroy() {
        this.#clearRenderers();
    }
}
