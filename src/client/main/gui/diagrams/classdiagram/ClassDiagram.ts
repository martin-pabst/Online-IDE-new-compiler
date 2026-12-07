import jQuery from 'jquery';
import { downloadFile, openContextMenu } from "../../../../../tools/HtmlTools.js";
import { Workspace } from "../../../../workspace/Workspace.js";
import { MainBase } from "../../../MainBase.js";
import { Diagram, DiagramUnitCm } from "../Diagram.js";
import { ClassBox, SerializedClassBox } from "./ClassBox.js";
import { DiagramArrow } from "./DiagramArrow.js";
import { RoutingInput, RoutingOutput } from "./Router.js";
import { IJavaClass, JavaClass } from '../../../../../compiler/java/types/JavaClass.js';
import { IJavaInterface, JavaInterface } from '../../../../../compiler/java/types/JavaInterface.js';
import { JavaCompiledModule } from '../../../../../compiler/java/module/JavaCompiledModule.js';
import { ClassDiagramHelper } from './ClassDiagramHelper.js';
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
    allArrowsBlack: boolean
};

export type SerializedClassDiagram = {
    classBoxes: SerializedClassBox[],
    displaySystemClasses: boolean,
    parametersWithTypes: boolean
}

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

    basecolors: string[] = ["#0075dc", "#993f00", "#005c31", "#ff5005", "#2bce48",
        "#0000ff", "#ffa405", '#ffa8bb', '#740aff', '#990000', '#ff0000'];

    blackcolors: string[] = ["#000000"];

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
                        that.currentClassBoxes.active.forEach((cb) => { cb.hashedSignature = -1 });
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
            inactive: classBoxesSrc.active.map(cb => cb.copy()).concat(classBoxesSrc.inactive.map(cb => cb.copy())),
            active: [],
            displaySystemClasses: classBoxesSrc.displaySystemClasses,
            parametersWithTypes: classBoxesSrc.parametersWithTypes,
            allArrowsBlack: classBoxesSrc.allArrowsBlack
        };

        this.classBoxesRepository[newWorkspaceId] = classBoxesDest;
        this.dirty = true;

    }

    clearAfterLogout() {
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
            let classBox = this.classBoxesRepository[workspaceId];
            for (let cb of classBox.active) {
                let cbs = cb.serialize();
                cbs.workspaceId = Number.parseInt(workspaceId);
                scd.classBoxes.push(cbs);
            }
        }

        return scd;

    }

    deserialize(serializedClassDiagram: SerializedClassDiagram) {

        serializedClassDiagram.classBoxes = serializedClassDiagram.classBoxes.filter(cb => ["Class", "Object"].indexOf(cb.className) === -1);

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

    drawDiagram(workspace: Workspace, onlyUpdateIdentifiers: boolean) {

        if (workspace == null) return;
        this.currentWorkspace = workspace;
        this.currentClassBoxes = this.switchToWorkspace(workspace);

        let newClassBoxes: ClassBox[] = [];

        let anyTypelistThere: boolean = false;
        let newClassesToDraw: (JavaClass | JavaInterface)[] = [];
        let usedSystemClasses: Set<JavaClass | JavaInterface> = new Set();
        let classDiagramHelper = new ClassDiagramHelper();

        for (let file of workspace.getFiles()) {
            let module = <JavaCompiledModule>this.main.getCompiler().findModuleByFile(file);
            if (!module) continue;

            let typeList = module.types;
            if (typeList == null) continue;
            anyTypelistThere = true;



            typeList.filter((type) => {
                return (type instanceof JavaClass ||
                    type instanceof JavaInterface) && !type.isMainClass
            }).forEach((klass: JavaClass | JavaInterface) => {
                let cb: ClassBox = this.findAndEnableClass(klass, this.currentClassBoxes, newClassesToDraw);
                if (cb != null) newClassBoxes.push(cb);
                if (klass instanceof JavaClass) {
                    classDiagramHelper.registerUsedSystemClasses(klass, usedSystemClasses);
                }
            });
        }

        // recursively register system classes that are used by other system classes
        let inspectedUsedSystemClasses: Set<JavaClass | JavaInterface>;
        inspectedUsedSystemClasses = new Set();

        while (inspectedUsedSystemClasses.size < usedSystemClasses.size) {
            let typesToInspect = usedSystemClasses.difference(inspectedUsedSystemClasses);
            inspectedUsedSystemClasses = new Set(usedSystemClasses);

            for (let usc of typesToInspect) {
                if (usc instanceof JavaClass) {
                    classDiagramHelper.registerUsedSystemClasses(usc, usedSystemClasses);
                }
            }
        }

        if (this.currentClassBoxes.displaySystemClasses) {
            for (let usc of usedSystemClasses) {
                let cb: ClassBox = this.findAndEnableClass(usc, this.currentClassBoxes, newClassesToDraw);
                if (cb != null) newClassBoxes.push(cb);
            }
        }

        // The size of a class box can't be measured while the diagram is hidden (getBBox() returns 0), so new
        // classes get their boxes when it is shown (RightDiv: classDiagramTab.onShow redraws it).
        if (newClassesToDraw.length > 0 && this.$htmlElement.is(':visible')) {
            this.dirty = true;
            this.placeNewClassBoxes(newClassBoxes, newClassesToDraw);
            this.adjustSizeAndElements(newClassBoxes);
        }

        if (!anyTypelistThere) return;

        for (let cb of this.currentClassBoxes.active) {
            cb.hide();
            cb.active = false;
            this.currentClassBoxes.inactive.push(cb);
        }

        this.currentClassBoxes.active = newClassBoxes;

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
     * (composition). Each one only once (fields of types B and B[] lead to the same composition arrow).
     */
    getRelations(classBoxes: ClassBox[]): ClassRelation[] {
        let relations: ClassRelation[] = [];
        let add = (source: ClassBox, dest: ClassBox, arrowType: string) => {
            if (source == null || dest == null) return;
            if (relations.some(r => r.source == source && r.dest == dest && r.arrowType == arrowType)) return;
            relations.push({ source, dest, arrowType });
        };

        let classDiagramHelper = new ClassDiagramHelper();
        for (let cb of classBoxes) {
            if (!(cb.klass instanceof JavaClass)) continue;
            if (cb.klass.getExtends() != null) {
                add(cb, this.findClassbox(classDiagramHelper.getTypeWithoutGenerics(cb.klass.getExtends()), classBoxes), "inheritance");
            }
            for (let intf of cb.klass.getImplements()) {
                add(cb, this.findClassbox(classDiagramHelper.getTypeWithoutGenerics(intf), classBoxes), "realization");
            }
            for (let cd of classDiagramHelper.getCompositeData(cb.klass)) {
                add(this.findClassbox(cd.klass, classBoxes), cb, "composition");
            }
        }
        return relations;
    }

    /**
     * Creates the boxes of new classes and places them (see ClassDiagramLayout). Existing boxes keep their
     * position.
     */
    placeNewClassBoxes(classBoxes: ClassBox[], newClasses: (JavaClass | JavaInterface)[]) {
        let newBoxes: ClassBox[] = [];
        for (let klass of newClasses) {
            if (!(klass instanceof IJavaClass) && !(klass instanceof IJavaInterface)) continue;
            let cb = new ClassBox(this, 0, 0, klass);
            cb.renderLines();
            newBoxes.push(cb);
        }

        let allBoxes = classBoxes.concat(newBoxes);
        let nodes: LayoutNode[] = allBoxes.map(cb => ({
            left: cb.leftCm, top: cb.topCm, width: cb.widthCm, height: cb.heightCm, placed: !newBoxes.includes(cb)
        }));
        let edges: LayoutEdge[] = this.getRelations(allBoxes).map(r => ({
            source: allBoxes.indexOf(r.source), dest: allBoxes.indexOf(r.dest), type: r.arrowType
        }));
        placeBoxes(nodes, edges, { margin: this.marginCm, gapX: this.boxGapCm, gapY: this.boxGapCm, raster: DiagramUnitCm });

        newBoxes.forEach((cb, i) => {
            let node = nodes[allBoxes.indexOf(cb)];
            cb.moveTo(node.left, node.top, true);
        });
        classBoxes.push(...newBoxes);
    }

    findClassbox(klass: IJavaClass | IJavaInterface, classBoxes: ClassBox[]): ClassBox {

        for (let cb of classBoxes) {
            if (cb.klass == klass) return cb;
        }

        return null;

    }

    findAndEnableClass(klass: JavaClass | JavaInterface, classBoxes: ClassBoxes, newClassesToDraw: (JavaClass | JavaInterface)[]): ClassBox {
        let i = 0;
        while (i < classBoxes.active.length) {
            let k = classBoxes.active[i];
            if (k.className == klass.identifier || k.hasSignatureAndFileOf(klass)) {
                k.attachToClass(klass);
                classBoxes.active.splice(i, 1);
                return k;
            }
            i++;
        }

        i = 0;
        while (i < classBoxes.inactive.length) {
            let k = classBoxes.inactive[i];
            if (k.className == klass.identifier || k.hasSignatureAndFileOf(klass)) {
                classBoxes.inactive.splice(i, 1);
                k.klass = klass;
                k.renderLines();
                k.show();
                k.active = true;
                this.dirty = true;
                return k;
            }
            i++;
        }

        newClassesToDraw.push(klass);

        return null;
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