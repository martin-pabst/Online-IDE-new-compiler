import jQuery from 'jquery';
import { hash } from "../../../../../tools/StringTools.js";
import { Diagram } from "../Diagram.js";
import { Alignment, DiagramElement, HorizontalLine, TextLine } from "../DiagramElement.js";
import type { ClassDiagram } from "./ClassDiagram.js";
import type { ClassDiagramClass, ClassDiagramMethod, ClassDiagramParameter, ClassDiagramSourcePosition, ClassDiagramTypeConvention, ClassDiagramVisibility } from '../../../../../compiler/common/classdiagram/ClassDiagramProvider.js';

export type SerializedClassBox = {
    className: string,
    filename: string,
    hashedSignature: number,
    withMethods: boolean,
    withAttributes: boolean,
    leftCm: number,
    topCm: number,
    isSystemClass: boolean,
    workspaceId?: number
}

/**
 * Box of a class in the class diagram (UML notation). It shows a ClassDiagramClass, which comes from the
 * ClassDiagramProvider of the current programming language, so it's independent of the language.
 */
export class ClassBox extends DiagramElement {

    className: string;
    diagramClass: ClassDiagramClass;
    filename: string;
    hashedSignature: number;
    active: boolean = true;
    withMethods: boolean = true;
    withFields: boolean = true;

    /**
     * Content of the lines when the box has been rendered last (see getContentKey)
     */
    renderedContent: string;

    inDebounce: any;

    isSystemClass: boolean;

    $dropdownTriangle: JQuery<Element>;

    constructor(public diagram: Diagram, leftCm: number, topCm: number, diagramClass: ClassDiagramClass) {
        super(diagram.svgElement);

        if (diagramClass != null) {
            this.isSystemClass = diagramClass.isSystemClass;
            this.withFields = false;
            this.withMethods = false;
            this.attachToClass(diagramClass);
        }

        this.moveTo(leftCm, topCm, true);

    }

    copy(): ClassBox {
        let cb1 = new ClassBox(this.diagram, this.leftCm, this.topCm, null);
        cb1.className = this.className;
        cb1.filename = this.filename;
        cb1.hashedSignature = this.hashedSignature;
        cb1.active = false;
        cb1.withMethods = this.withMethods;
        cb1.withFields = this.withFields;

        cb1.isSystemClass = this.isSystemClass;
        return cb1;
    }

    serialize(): SerializedClassBox {
        return {
            className: this.className,
            filename: this.filename,
            hashedSignature: this.hashedSignature,
            withAttributes: this.withFields,
            withMethods: this.withMethods,
            isSystemClass: this.isSystemClass,
            leftCm: this.leftCm,
            topCm: this.topCm
        }
    }

    static deserialize(diagram: Diagram, scb: SerializedClassBox): ClassBox {

        let cb = new ClassBox(diagram, scb.leftCm, scb.topCm, null);
        cb.hashedSignature = scb.hashedSignature;
        cb.className = scb.className;
        cb.filename = scb.filename;
        cb.withFields = scb.withAttributes;
        cb.withMethods = scb.withMethods;
        cb.isSystemClass = scb.isSystemClass;

        return cb;

    }

    /**
     * Shows the given class (usually a newer version of the class shown so far) in this box. The box is only
     * rendered anew if its content changes.
     */
    attachToClass(diagramClass: ClassDiagramClass) {

        this.diagramClass = diagramClass;
        this.isSystemClass = diagramClass.isSystemClass;

        let lines = this.buildLines();
        if (this.getContentKey(lines) != this.renderedContent || this.widthCm < 0.7) {
            this.renderLines(lines);
        } else {
            this.addMouseEvents();
        }

        this.className = diagramClass.identifier;
        this.filename = diagramClass.fileName;
        this.hashedSignature = hash(ClassBox.getSignatureText(diagramClass));
    }

    showPosition(position: ClassDiagramSourcePosition | undefined) {
        if (position == null) return;
        this.diagram.main.showProgramPosition(position.file, position.range);
    }

    /**
     * Setting classDiagram.typeConvention; "languageDependent" means the convention of the current language's
     * ClassDiagramProvider (Java: "String name", Python: "name: str")
     */
    private getTypeConvention(): ClassDiagramTypeConvention {
        let main = this.diagram.main;
        let setting = main.getSettings().getValue("classDiagram.typeConvention");
        if (setting == "languageDependent") {
            return main.getCurrentProgrammingLanguage()?.getClassDiagramProvider(main)?.typeConvention ?? "java";
        }
        return setting == "pascal" ? "pascal" : "java";
    }

    /**
     * Lines of the box: heading, then fields and methods if they are shown (withFields, withMethods)
     */
    private buildLines(): (TextLine | HorizontalLine)[] {

        let c = this.diagramClass;
        let pascalConvention = this.getTypeConvention() == "pascal";

        let lines: (TextLine | HorizontalLine)[] = [];

        // Click handlers look up the position when they are called: a box isn't rendered anew if only the
        // positions have changed (then its lines belong to the fields and methods with the same index).
        lines.push({
            type: "text",
            text: (c.stereotype ? "<<" + c.stereotype + ">> " : "") + c.identifier,
            tooltip: c.tooltip,
            alignment: Alignment.center,
            bold: true,
            italics: c.isAbstract,
            onClick: c.position == null ? undefined : () => { this.showPosition(this.diagramClass.position) }
        });

        if (c.fields != null && this.withFields) {
            lines.push({
                type: "line",
                thicknessCm: 0.05
            });

            c.fields.forEach((field, index) => {
                lines.push({
                    type: "text",
                    text: ClassBox.getVisibilitySymbol(field.visibility) +
                        ClassBox.withType(field.identifier, field.type, pascalConvention),
                    tooltip: field.tooltip,
                    alignment: Alignment.left,
                    onClick: field.position == null ? undefined : () => { this.showPosition(this.diagramClass.fields?.[index]?.position) }
                });
            });
        }

        if (this.withMethods) {
            lines.push({
                type: "line",
                thicknessCm: 0.05
            });

            c.methods.forEach((m, index) => {
                lines.push({
                    type: "text",
                    text: this.getMethodText(m, pascalConvention),
                    tooltip: m.tooltip,
                    alignment: Alignment.left,
                    italics: m.isAbstract,
                    onClick: m.position == null ? undefined : () => { this.showPosition(this.diagramClass.methods[index]?.position) }
                });
            });
        }

        return lines;
    }

    private getMethodText(m: ClassDiagramMethod, pascalConvention: boolean): string {
        let visibility = ClassBox.getVisibilitySymbol(m.visibility);

        let parametersWithTypes = (<ClassDiagram>this.diagram).currentClassBoxes.parametersWithTypes;
        if (!parametersWithTypes) return visibility + m.identifier + "()";

        let returnType: string = m.returnType ?? "";
        if (m.returnsNothing && this.diagram.main.getSettings().getValue("classDiagram.omitVoidReturnType") == "omit") {
            returnType = "";
        }

        let parameters = "(" + m.parameters.map(p => ClassBox.withType(p.identifier, p.type, pascalConvention)).join(", ") + ")";

        if (pascalConvention) {
            return visibility + m.identifier + parameters + (returnType == "" ? "" : " : " + returnType);
        }

        return visibility + (returnType == "" ? "" : returnType + " ") + m.identifier + parameters;
    }

    /**
     * Java convention: "type identifier", pascal convention: "identifier: type"
     */
    private static withType(identifier: string, type: string | undefined, pascalConvention: boolean): string {
        if (type == null) return identifier;
        return pascalConvention ? identifier + ": " + type : type + " " + identifier;
    }

    static getVisibilitySymbol(visibility: ClassDiagramVisibility | undefined): string {
        switch (visibility) {
            case "private": return "-";
            case "protected": return "#";
            case "public": return "+";
            case "package": return "~";
        }
        return "";
    }

    /**
     * Everything the rendered box shows, so that attachToClass can tell if it has to be rendered anew
     */
    private getContentKey(lines: (TextLine | HorizontalLine)[]): string {
        return JSON.stringify([this.isSystemClass, lines.map(line => line.type == "text" ?
            [line.text, line.tooltip ?? "", line.alignment ?? Alignment.left, !!line.bold, !!line.italics, line.onClick != null] :
            [line.thicknessCm])]);
    }

    renderLines(lines?: (TextLine | HorizontalLine)[]) {

        if (this.diagramClass == null) return;
        lines ??= this.buildLines();

        this.clear();

        this.renderedContent = this.getContentKey(lines);
        for (let line of lines) {
            this.addTextLine(line);
        }

        this.backgroundColor = this.isSystemClass ? "var(--classdiagram-systemclass-background, #aaaaaa)" : "var(--classdiagram-background, #ffffff)";
        this.render();

        this.$dropdownTriangle = this.createElement("path", this.$element[0], {
            d: this.getTrianglePath(),
            class: "dropdown-triangle",
            style: "transform: " + "translate(" + (this.widthCm - 0.35) + "cm,0.05cm)", // + (<TextLine>this.lines[0]).textHeightCm + "cm)"
        })

        this.addMouseEvents();
    }

    getTrianglePath() {
        if (this.withMethods) {
            return "M 0 8 L 11 8 L 5.5 2 L 0 8";
        } else {
            return "M 0 2 L 11 2 L 5.5 8 L 0 2";
        }
        // if (this.withMethods) {
        //     return "M 3 6 L 11 6 L 7 2 L 3 6";
        // } else {
        //     return "M 3 2 L 11 2 L 7 6 L 3 2";
        // }
    }

    detach() {
        this.$element?.off('mousedown.diagramElement');
        jQuery(document).off('mouseup.diagramElement');
        jQuery(document).off('mousemove.diagramElement');
        super.detach();
    }

    addMouseEvents() {
        let that = this;

        if (this.$dropdownTriangle != null) {
            this.$dropdownTriangle.off("mouseup.dropdowntriangle");
            this.$dropdownTriangle.off("mousedown.dropdowntriangle");
        }

        this.$dropdownTriangle.on("mousedown.dropdowntriangle", (e) => {
            e.stopPropagation();
        });
        this.$dropdownTriangle.on("mouseup.dropdowntriangle", (e) => {
            e.stopPropagation();
            this.withMethods = !this.withMethods;
            this.withFields = !this.withFields;
            this.$dropdownTriangle.attr("d", this.getTrianglePath());
            this.renderLines();
            (<ClassDiagram><any>this.diagram).adjustClassDiagramSize();
            (<ClassDiagram><any>this.diagram).updateArrows();
        });

        this.$element.on('mousedown.diagramElement', (event: JQuery.MouseDownEvent) => {

            event.stopPropagation();
            event.stopImmediatePropagation();

            if (event.button != 0) return;

            let x = event.screenX;
            let y = event.screenY;

            that.$element.find('rect').addClass('dragging');

            jQuery(document).off('mouseup.diagramElement');
            jQuery(document).off('mousemove.diagramElement');

            jQuery(document).on('mousemove.diagramElement', (event: JQuery.MouseMoveEvent) => {
                let cmPerPixel = 1 / 96 * 2.36 / this.diagram.zoomfactor;
                let dx = (event.screenX - x) * cmPerPixel;
                let dy = (event.screenY - y) * cmPerPixel;

                x = event.screenX;
                y = event.screenY;

                that.move(dx, dy, true);


                clearTimeout(that.inDebounce);
                that.inDebounce = setTimeout(() => {
                    let classDiagram = <ClassDiagram><any>that.diagram;
                    classDiagram.updateArrows();
                }, 200);
            });

            jQuery(document).on('mouseup.diagramElement', () => {
                that.move(0, 0, true, true);
                let classDiagram = <ClassDiagram><any>that.diagram;
                classDiagram.adjustClassDiagramSize();
                classDiagram.updateArrows();
                that.$element.find('rect').removeClass('dragging');
                jQuery(document).off('mouseup.diagramElement');
                jQuery(document).off('mousemove.diagramElement');
                classDiagram.dirty = true;
            });


        })
    }

    /**
     * Fields and methods (without constructors) of the class, independent of what the box shows. A box whose
     * class can't be found by name any more stays with a class in the same file that has the same signature
     * (the class has been renamed). Empty if the class has no fields and methods.
     */
    static getSignatureText(diagramClass: ClassDiagramClass): string {

        let s: string = "";
        let withType = (identifier: string, type: string | undefined) => (type ?? "") + " " + identifier;

        for (let f of diagramClass.fields ?? []) {
            s += ClassBox.getVisibilitySymbol(f.visibility) + withType(f.identifier, f.type) + ";";
        }

        for (let m of diagramClass.methods) {
            if (m.isConstructor) continue;
            s += ClassBox.getVisibilitySymbol(m.visibility) + withType(m.identifier, m.returnType) + "(" +
                m.parameters.map((p: ClassDiagramParameter) => withType(p.identifier, p.type)).join(", ") + ");";
        }

        return s;

    }

    /**
     * True if the class is in the same file as the class shown last and has the same, non-empty signature. Classes
     * without fields and methods can't be told apart, so they never match.
     */
    hasSignatureAndFileOf(diagramClass: ClassDiagramClass) {
        let signature = ClassBox.getSignatureText(diagramClass);
        return signature != "" && diagramClass.fileName == this.filename &&
            hash(signature) == this.hashedSignature;
    }

}
