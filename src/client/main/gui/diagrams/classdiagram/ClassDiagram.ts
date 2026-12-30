import jQuery from 'jquery';
import { downloadFile, openContextMenu } from "../../../../../tools/HtmlTools.js";
import { Workspace } from "../../../../workspace/Workspace.js";
import { MainBase } from "../../../MainBase.js";
import { Diagram, DiagramUnitCm } from "../Diagram.js";
import { ClassBox, SerializedClassBox } from "./ClassBox.js";
import { DiagramArrow } from "./DiagramArrow.js";
import { RoutingInput, RoutingOutput } from "./Router.js";
import type { ClassDiagramClass } from '../../../../../compiler/common/classdiagram/ClassDiagramProvider.js';
import { LayoutEdge, LayoutNode, placeBoxes } from './ClassDiagramLayout.js';
import type { Main } from '../../../Main.js';
import RouterWorker from './RouterWorker?worker';

import "/assets/css/diagram.css";
import { ajaxAsync, csrfToken } from '../../../../communication/AjaxHelper.js';
import { ClassDiagramMessages } from './ClassDiagramMessages.js';


/** Arrow from source to dest: subclass to superclass or interface, part to whole. */
type ClassRelation = { source: ClassBox, dest: ClassBox, arrowType: string };

type ClassBoxes = {
    active: ClassBox[],
    inactive: ClassBox[],
    displaySystemClasses: boolean,
    parametersWithTypes: boolean,
    allArrowsBlack: boolean,
    /**
     * True as soon as the ClassDiagramProvider has returned the workspace's classes in this session: then the
     * inactive boxes are boxes of deleted classes, which aren't stored any more.
     */
    classesKnown?: boolean
};

export type SerializedClassDiagram = {
    classBoxes: SerializedClassBox[],
    displaySystemClasses: boolean,
    parametersWithTypes: boolean
}

/**
 * Class diagram of the current workspace (tab in the right div). This is the language-agnostic part; the classes
 * come from the ClassDiagramProvider of the current programming language. Each workspace has its own boxes:
 * active ones (of existing classes) and inactive ones (of classes that don't exist any more, or of a stored
 * diagram whose classes haven't been compiled yet), so that a class keeps its box and position.
 */
export class ClassDiagram extends Diagram {

    classBoxesRepository: { [workspaceId: number]: ClassBoxes } = {};

    arrows: DiagramArrow[] = [];

    currentWorkspaceId: number = null;
    currentWorkspace: Workspace;
    currentClassBoxes: ClassBoxes;

    version: number = 0;

    straightArrowSectionAfterRectangle = 2;
    distanceFromRectangles = 2;
    slotDistance = 2;

    /** distance between automatically placed class boxes */
    boxGapCm = 1.6;

    dirty: boolean = false;
    routingWorker: Worker;

    /**
     * Counts the calls of drawDiagram, so that results of outdated calls are discarded
     */
    drawDiagramCounter: number = 0;

    /**
     * Colors of the arrows. The theme's variables (ThemeManager) give lighter colors in dark theme; the fallbacks
     * are the colors of the light theme, which are also used in the downloaded png.
     */
    basecolors: string[] = ["#0075dc", "#993f00", "#005c31", "#ff5005", "#2bce48", "#0000ff",
        "#ffa405", "#ffa8bb", "#740aff", "#990000", "#ff0000"]
        .map((color, index) => `var(--classdiagram-arrow-${index}, ${color})`);

    /** black in light theme, white in dark theme */
    blackcolors: string[] = ["var(--classdiagram-foreground, #000000)"];

    colors: string[] = this.basecolors;

    constructor(private $htmlElement: JQuery<HTMLElement>, main: MainBase) {
        super($htmlElement, main);

        let that = this;

        if (!main.isEmbedded()) {
            let serializedClassDiagram = (<Main>main).guiState?.classDiagram;
            if (serializedClassDiagram) {
                this.deserialize(serializedClassDiagram);
            }
        }

        this.$menuButton.on('click', (ev) => {
            ev.preventDefault();
            let displaysSystemClasses = that.currentClassBoxes.displaySystemClasses == true;
            let parametersWithTypes = that.currentClassBoxes.parametersWithTypes == true;
            let allArrowsBlack = that.currentClassBoxes.allArrowsBlack || false;
            openContextMenu([
                {
                    caption: ClassDiagramMessages.arrangeAutomatically(),
                    callback: () => {
                        that.arrangeAutomatically();
                    }
                },
                {
                    caption: displaysSystemClasses ? ClassDiagramMessages.hideSystemClasses() : ClassDiagramMessages.showSystemClasses(),
                    callback: () => {
                        that.currentClassBoxes.displaySystemClasses = !displaysSystemClasses;
                        that.drawDiagram(that.currentWorkspace, false);
                    }
                },
                {
                    caption: parametersWithTypes ? ClassDiagramMessages.hideParameters() : ClassDiagramMessages.showParameters(),
                    callback: () => {
                        that.currentClassBoxes.parametersWithTypes = !parametersWithTypes;
                        that.drawDiagram(that.currentWorkspace, false);
                    }
                },
                {
                    caption: allArrowsBlack ? ClassDiagramMessages.connectionsColored() : ClassDiagramMessages.connectionsBlack(),
                    callback: () => {
                        that.currentClassBoxes.allArrowsBlack = !allArrowsBlack;
                        if (that.currentClassBoxes.allArrowsBlack) {
                            that.colors = that.blackcolors;
                        } else {
                            that.colors = that.basecolors;
                        }
                        that.drawDiagram(that.currentWorkspace, false);
                    }
                },
                {
                    caption: ClassDiagramMessages.downloadAsPng(),
                    callback: async () => {
                        let factor = 5;

                        this.currentClassBoxes.active.forEach(cb => cb.$dropdownTriangle.hide());

                        this.svgElement.style.transformOrigin = "top left";
                        this.svgElement.style.transform = "scale(" + (factor * 100) + "%)";
                        var serializer = new XMLSerializer();
                        var head = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg title="graph" version="1.1" xmlns="http://www.w3.org/2000/svg">';
                        var source = head + serializer.serializeToString(this.svgElement) + "</svg>";

                        this.currentClassBoxes.active.forEach(cb => cb.$dropdownTriangle.hide());

                        this.svgElement.style.transformOrigin = "";
                        this.svgElement.style.transform = "";

                        await ajaxAsync('servlet/svgPost', { svg: source });
                        var image = new Image();
                        let that = this;
                        image.onload = function () {
                            let canvas = document.createElement("canvas");
                            let rect = that.svgElement.parentElement.getBoundingClientRect();
                            let width = rect.width / that.zoomfactor * factor;
                            let height = rect.height / that.zoomfactor * factor;

                            let marginPx = that.marginCm / 2.54 * 72 * factor;
                            canvas.width = width - marginPx;
                            canvas.height = height - marginPx;
                            let context = canvas.getContext("2d");
                            switch (main.getSettings().getValue("classDiagram.background")) {
                                case "transparent":
                                    context.clearRect(0, 0, width, height);
                                    break;
                                case "white":
                                    context.fillStyle = "#ffffff";
                                    context.fillRect(0, 0, width, height);
                                    break;
                            }

                            context.drawImage(image, -marginPx, -marginPx, width , height );

                            //Create blob and save if with FileSaver.js
                            canvas.toBlob((blob) => {
                                downloadFile(blob, ClassDiagramMessages.classDiagram() + ".png", true);
                            });
                            canvas.remove();
                        };
                        image.src = "servlet/svgGet?csrfToken=" + csrfToken;

                    }
                },
            ], ev.pageX + 2, ev.pageY + 2);
            ev.stopPropagation();
        });
    }

    setVisible(visible: boolean) {
        this.$htmlElement.css('display', visible ? '' : 'none');
    }


    duplicateSerializedClassDiagram(oldWorkspaceId: number, newWorkspaceId: number) {
        let classBoxesSrc: ClassBoxes = this.classBoxesRepository[oldWorkspaceId];
        if (!classBoxesSrc) return;

        let classBoxesDest: ClassBoxes = {
            inactive: (classBoxesSrc.classesKnown ? classBoxesSrc.active : classBoxesSrc.active.concat(classBoxesSrc.inactive))
                .map(cb => cb.copy()),
            active: [],
            displaySystemClasses: classBoxesSrc.displaySystemClasses,
            parametersWithTypes: classBoxesSrc.parametersWithTypes,
            allArrowsBlack: classBoxesSrc.allArrowsBlack
        };

        this.classBoxesRepository[newWorkspaceId] = classBoxesDest;
        this.dirty = true;

    }

    clearAfterLogout() {
        this.drawDiagramCounter++;
        this.classBoxesRepository = {};
        this.arrows.forEach((arrow) => { arrow.remove(); });
        jQuery(this.svgElement).find(':not(.centerRectangle)').remove();
    }

    serialize(): SerializedClassDiagram {

        if (this.currentClassBoxes == null) return;

        let scd: SerializedClassDiagram = {
            classBoxes: [],
            displaySystemClasses: this.currentClassBoxes.displaySystemClasses,
            parametersWithTypes: this.currentClassBoxes.parametersWithTypes
        }

        for (let workspaceId in this.classBoxesRepository) {
            let classBoxes = this.classBoxesRepository[workspaceId];
            // Inactive boxes belong to deleted classes, except in workspaces whose classes haven't been known
            // in this session yet: there all boxes are inactive (stored diagram) and have to be kept.
            let boxesToKeep = classBoxes.classesKnown ? classBoxes.active : classBoxes.active.concat(classBoxes.inactive);
            for (let cb of boxesToKeep) {
                let cbs = cb.serialize();
                cbs.workspaceId = Number.parseInt(workspaceId);
                scd.classBoxes.push(cbs);
            }
        }

        return scd;

    }

    deserialize(serializedClassDiagram: SerializedClassDiagram) {

        // older versions showed boxes of Java's system classes Class and Object
        serializedClassDiagram.classBoxes = serializedClassDiagram.classBoxes.filter(cb => !(cb.isSystemClass && ["Class", "Object"].indexOf(cb.className) >= 0));

        for (let cb of serializedClassDiagram.classBoxes) {
            let classBoxes: ClassBoxes = this.classBoxesRepository[cb.workspaceId];
            if (classBoxes == null) {
                classBoxes = {
                    active: [],
                    inactive: [],
                    displaySystemClasses: false,
                    parametersWithTypes: false,
                    allArrowsBlack: false
                }
                this.classBoxesRepository[cb.workspaceId] = classBoxes;
            }
            classBoxes.inactive.push(ClassBox.deserialize(this, cb));
            classBoxes.displaySystemClasses = serializedClassDiagram.displaySystemClasses;
            classBoxes.parametersWithTypes = serializedClassDiagram.parametersWithTypes;
        }
    }


    adjustClassDiagramSize() {
        let classBoxes = this.classBoxesRepository[this.currentWorkspaceId];
        this.adjustSizeAndElements(classBoxes.active);
    }

    getClassBoxes(workspace: Workspace): ClassBoxes {
        let cb: ClassBoxes = this.classBoxesRepository[workspace.id];
        if (cb == null) {
            cb = {
                active: [],
                inactive: [],
                displaySystemClasses: false,
                parametersWithTypes: false,
                allArrowsBlack: false
            }
            this.classBoxesRepository[workspace.id] = cb;
        }
        return cb;
    }

    switchToWorkspace(workspace: Workspace): ClassBoxes {
        let cbs1 = this.getClassBoxes(workspace);

        if (this.currentWorkspaceId != workspace.id) {
            if (this.currentWorkspaceId != null) {
                let cbs = this.classBoxesRepository[this.currentWorkspaceId];
                if (cbs != null) {
                    for (let cb of cbs.active) {
                        cb.detach();
                    }
                    for (let cb of cbs.inactive) {
                        cb.detach();
                    }
                }
            }

            for (let cb of cbs1.active) {
                this.svgElement.appendChild(cb.$element[0]);
            }
            for (let cb of cbs1.inactive) {
                if (cb.$element != null) {
                    this.svgElement.appendChild(cb.$element[0]);
                }
            }

            this.adjustSizeAndElements(cbs1.active);
        }

        this.currentWorkspaceId = workspace.id;

        return cbs1;

    }

    /**
     * Shows the classes of the workspace, which the current programming language's ClassDiagramProvider returns.
     * Classes that had a box before keep it (see findBoxes); new classes get one and are placed
     * automatically, but only if the diagram is visible.
     * @param onlyUpdateIdentifiers true if the diagram isn't visible: boxes are assigned to the classes, but
     * neither the size of the diagram nor the arrows are updated.
     */
    async drawDiagram(workspace: Workspace, onlyUpdateIdentifiers: boolean) {

        if (workspace == null) return;
        this.currentWorkspace = workspace;
        let classBoxes = this.currentClassBoxes = this.switchToWorkspace(workspace);

        let drawDiagramCounter = ++this.drawDiagramCounter;

        let provider = this.main.getCurrentProgrammingLanguage()?.getClassDiagramProvider(this.main);
        if (provider == null) return;

        let classes: ClassDiagramClass[] | undefined;
        try {
            classes = await provider.getClasses(workspace, { withSystemClasses: classBoxes.displaySystemClasses });
        } catch (e) {
            console.error("Error while collecting the classes of the class diagram", e);
            return;
        }

        // classes undefined: workspace isn't compiled yet
        if (classes == null || drawDiagramCounter != this.drawDiagramCounter) return;

        classBoxes.classesKnown = true;

        let newClassBoxes: ClassBox[] = [];
        let newClassesToDraw: ClassDiagramClass[] = [];

        let boxes = this.findBoxes(classes, classBoxes);
        classes.forEach((diagramClass, i) => {
            let found = boxes[i];
            if (found == null) {
                newClassesToDraw.push(diagramClass);
                return;
            }
            found.box.attachToClass(diagramClass);
            if (found.wasInactive) {
                found.box.show();
                found.box.active = true;
                this.dirty = true;
            }
            newClassBoxes.push(found.box);
        });

        // The size of a class box can't be measured while the diagram is hidden (getBBox() returns 0), so new
        // classes get their boxes when it is shown (RightDiv: classDiagramTab.onShow redraws it).
        if (newClassesToDraw.length > 0 && this.$htmlElement.is(':visible')) {
            this.dirty = true;
            this.placeNewClassBoxes(newClassBoxes, newClassesToDraw);
            this.adjustSizeAndElements(newClassBoxes);
        }

        for (let cb of classBoxes.active) {
            cb.hide();
            cb.active = false;
            classBoxes.inactive.push(cb);
        }

        classBoxes.active = newClassBoxes;

        if (!onlyUpdateIdentifiers) {
            this.adjustClassDiagramSize();
            this.updateArrows();
        }

    }

    updateArrows() {
        this.$htmlElement.find('.jo_classdiagram-spinner').hide();

        // return;

        let colorIndex = 0;

        let routingInput = this.drawArrows();

        this.version++;
        routingInput.version = this.version;

        if (this.routingWorker != null) {
            this.routingWorker.terminate();
        }

        this.routingWorker = new RouterWorker();   // this is a webworker!
        let that = this;
        this.routingWorker.onmessage = function (e) {
            // when worker finished:
            let ro: RoutingOutput = e.data;
            if (ro.version == that.version) {
                that.$htmlElement.find('.jo_classdiagram-spinner').hide();

                that.arrows.forEach((arrow) => { arrow.remove(); });

                let arrowIdentifierToColorMap: { [identifier: string]: string } = {};

                let arrowsWithoutColor: number = ro.arrows.length + 1;
                let arrowsWithoutColorLast: number;
                do {
                    arrowsWithoutColorLast = arrowsWithoutColor;
                    arrowsWithoutColor = 0;
                    ro.arrows.forEach((arrow) => {
                        if (arrow.color == null) {
                            arrowsWithoutColor++;
                            if (arrow.endsOnArrowWithIdentifier == null) {
                                arrow.color = that.colors[colorIndex];
                                arrowIdentifierToColorMap[arrow.identifier] = arrow.color;
                                colorIndex++;
                                if (colorIndex > that.colors.length - 1) colorIndex = 0;
                            } else {
                                // color of the arrow it ends on (known in a later pass if that one ends on another arrow)
                                arrow.color = arrowIdentifierToColorMap[arrow.endsOnArrowWithIdentifier];
                                if (arrow.color != null) arrowIdentifierToColorMap[arrow.identifier] = arrow.color;
                            }
                        }
                    });
                } while (arrowsWithoutColor < arrowsWithoutColorLast);

                ro.arrows.forEach((arrow) => {
                    if (arrow.color == null) {
                        arrow.color = "#ff0000";
                    }
                });

                ro.arrows.forEach((arrow) => {
                    let da: DiagramArrow = new DiagramArrow(that.svgElement, arrow, arrow.color);
                    da.render(that.main.getSettings().getValue("classDiagram.drawCompositionDiamond") == "yes");
                    that.arrows.push(da);
                });


            }
        }

        this.routingWorker.postMessage(routingInput); // start worker!
        this.$htmlElement.find('.jo_classdiagram-spinner').show();

    }

    drawArrows(): RoutingInput {

        let routingInput: RoutingInput = {
            rectangles: [],
            arrows: [],
            xMax: Math.ceil(this.widthCm / DiagramUnitCm),
            yMax: Math.ceil(this.heightCm / DiagramUnitCm),
            straightArrowSectionAfterRectangle: this.straightArrowSectionAfterRectangle,
            distanceFromRectangles: this.distanceFromRectangles,
            slotDistance: this.slotDistance
        }

        let classBoxes = this.classBoxesRepository[this.currentWorkspaceId];

        classBoxes.active.forEach((cb) => {
            routingInput.rectangles.push(cb.getRoutingRectangle());
        });

        for (let relation of this.getRelations(classBoxes.active)) {
            routingInput.arrows.push({
                arrowType: relation.arrowType,
                sourceRectangleIndex: classBoxes.active.indexOf(relation.source),
                destRectangleIndex: classBoxes.active.indexOf(relation.dest),
                destinationIdentifier: relation.dest.className,
                identifier: relation.source.className + "(" + relation.arrowType + ")" + relation.dest.className
            });
        }

        return routingInput;

    }

    /**
     * Arrows between the given class boxes: from subclass to superclass or interface, from part to whole
     * (composition), see ClassDiagramRelation. Each one only once.
     */
    getRelations(classBoxes: ClassBox[]): ClassRelation[] {
        let relations: ClassRelation[] = [];
        let add = (source: ClassBox, dest: ClassBox, arrowType: string) => {
            if (source == null || dest == null) return;
            if (relations.some(r => r.source == source && r.dest == dest && r.arrowType == arrowType)) return;
            relations.push({ source, dest, arrowType });
        };

        for (let cb of classBoxes) {
            for (let relation of cb.diagramClass?.relations ?? []) {
                let target = this.findClassbox(relation.target, classBoxes);
                if (relation.type == "composition") {
                    add(target, cb, relation.type);
                } else {
                    add(cb, target, relation.type);
                }
            }
        }
        return relations;
    }

    /**
     * Creates the boxes of new classes and places them (see ClassDiagramLayout). Existing boxes keep their
     * position.
     */
    placeNewClassBoxes(classBoxes: ClassBox[], newClasses: ClassDiagramClass[]) {
        let newBoxes: ClassBox[] = newClasses.map(diagramClass => new ClassBox(this, 0, 0, diagramClass));
        this.layoutBoxes(classBoxes.concat(newBoxes), newBoxes);
        classBoxes.push(...newBoxes);
    }

    /**
     * Places all boxes of the current workspace's classes anew (menu item "Automatisch anordnen"), as if they
     * were new boxes, so that they fit into the visible area as well as possible (see ClassDiagramLayout).
     */
    arrangeAutomatically() {
        let classBoxes = this.currentClassBoxes;
        if (classBoxes == null || classBoxes.active.length == 0) return;

        this.layoutBoxes(classBoxes.active, classBoxes.active);
        this.dirty = true;
        this.adjustClassDiagramSize();
        this.$scrollpane[0].scrollTo(0, 0);
        this.updateArrows();
    }

    /**
     * Moves the boxesToPlace (a subset of allBoxes) to positions computed by ClassDiagramLayout; the other boxes
     * keep their position.
     */
    private layoutBoxes(allBoxes: ClassBox[], boxesToPlace: ClassBox[]) {
        let nodes: LayoutNode[] = allBoxes.map(cb => ({
            left: cb.leftCm, top: cb.topCm, width: cb.widthCm, height: cb.heightCm, placed: !boxesToPlace.includes(cb)
        }));
        let edges: LayoutEdge[] = this.getRelations(allBoxes).map(r => ({
            source: allBoxes.indexOf(r.source), dest: allBoxes.indexOf(r.dest), type: r.arrowType
        }));
        let visibleSize = this.getVisibleSizeCm();
        placeBoxes(nodes, edges, {
            margin: this.marginCm, gapX: this.boxGapCm, gapY: this.boxGapCm, raster: DiagramUnitCm,
            visibleWidth: visibleSize.width, visibleHeight: visibleSize.height
        });

        boxesToPlace.forEach(cb => {
            let node = nodes[allBoxes.indexOf(cb)];
            cb.moveTo(node.left, node.top, true);
        });
    }

    findClassbox(diagramClass: ClassDiagramClass, classBoxes: ClassBox[]): ClassBox {

        for (let cb of classBoxes) {
            if (cb.diagramClass == diagramClass) return cb;
        }

        return null;

    }

    /**
     * Finds the existing box of each class and removes it from classBoxes.active/inactive: first the boxes of
     * classes with the same name, then, for the remaining classes, a remaining box of a class in the same file
     * with the same signature (renamed class, see ClassBox.hasSignatureAndFileOf). Active boxes are preferred to
     * inactive ones (classes deleted before, or boxes of the stored diagram). Undefined for classes without box.
     */
    findBoxes(classes: ClassDiagramClass[], classBoxes: ClassBoxes): ({ box: ClassBox, wasInactive: boolean } | undefined)[] {
        let result: ({ box: ClassBox, wasInactive: boolean } | undefined)[] = classes.map(() => undefined);

        let matchers: ((box: ClassBox, diagramClass: ClassDiagramClass) => boolean)[] = [
            (box, diagramClass) => box.className == diagramClass.identifier,
            (box, diagramClass) => box.hasSignatureAndFileOf(diagramClass)
        ];

        for (let matches of matchers) {
            classes.forEach((diagramClass, i) => {
                if (result[i] != null) return;
                for (let list of [classBoxes.active, classBoxes.inactive]) {
                    let index = list.findIndex(box => matches(box, diagramClass));
                    if (index >= 0) {
                        result[i] = { box: list.splice(index, 1)[0], wasInactive: list == classBoxes.inactive };
                        return;
                    }
                }
            });
        }

        return result;
    }

    clear() {

        let cb = this.classBoxesRepository[this.currentWorkspaceId];
        if (cb != null) {
            for (let c of cb.active) {
                c.detach();
            }
        }

    }

}