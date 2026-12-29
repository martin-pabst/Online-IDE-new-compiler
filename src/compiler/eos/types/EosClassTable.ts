import { libraryKey } from "../EosNames";
import { EosLibraryDocs, setterDocumentation } from "../language/EosLibraryDocs";
import type { EosObject } from "../runtime/EosObject";
import { Dreieck } from "../runtime/figures/Dreieck";
import { Ellipse, Kreis } from "../runtime/figures/Ellipse";
import { Farbe } from "../runtime/figures/Farbe";
import { Fenster } from "../runtime/figures/Fenster";
import { Gruppe } from "../runtime/figures/Gruppe";
import { Linie } from "../runtime/figures/Linie";
import { Quadrat, Rechteck } from "../runtime/figures/Rechteck";
import { Textfeld } from "../runtime/figures/Textfeld";
import { Turtle } from "../runtime/figures/Turtle";
import { EosAttribute, EosClassType, EosLibraryMethod, EosTypes, type ConstantGroup, type EosParameterDescription, type EosType } from "./EosTypes";

/*
 * The class library: the only place where classes, attributes and methods are declared. Checker, code completion, hover,
 * signature help and debugger read this table. Names of javascript properties and methods: see replaceUmlauts.
 */

type ClassDeclaration = {
    name: string,
    base?: string,
    /** undefined: programs can't create objects */
    implementation?: new (...args: any[]) => EosObject,
    /**
     * e.g. "breite, höhe: Real". Each attribute also gets a method, e.g. breiteSetzen(breite: Real).
     * "randart: Integer lineStyle": constants of this group are offered
     * "breite: Measure": Integer or Real, depending on the settings (see setMeasureType)
     */
    attributes?: string[],
    /** e.g. "drehenUm(x, y: Real; winkel: Real)", "aufPunkt(): Boolean" */
    methods?: string[],
    /** inherited members which this class doesn't have */
    hidden?: string[]
};

/** Attributes and methods which only make sense for rectangles, groups and text fields */
const EDGES = ["links", "oben", "rechts", "unten", "breite", "höhe", "eckenSetzen", "linksObenSetzen", "rechtsUntenSetzen"];

const declarations: ClassDeclaration[] = [
    {
        name: "Farbe", implementation: Farbe,
        attributes: ["rot, grün, blau: Integer"],
        methods: ["setzeRGB(rot, grün, blau: Integer)"]
    },
    {
        name: "Figur",
        attributes: ["links, oben, rechts, unten, breite, höhe: Measure", "randfarbe: Farbe color", "randstärke: Integer",
            "randart: Integer lineStyle", "sichtbar: Boolean"],
        methods: ["verschieben(dx, dy: Real)", "verschiebenNach(links, oben: Real)", "drehen(winkel: Real)",
            "drehenUm(x, y, winkel: Real)", "strecken(faktor: Real)", "streckenAn(x, y, faktor: Real)",
            "eckenSetzen(links, oben, rechts, unten: Real)", "linksObenSetzen(links, oben: Real)",
            "rechtsUntenSetzen(rechts, unten: Real)"]
    },
    {
        name: "GefüllteFigur", base: "Figur",
        attributes: ["füllfarbe: Farbe color", "füllart: Integer fillStyle"]
    },
    { name: "Rechteck", base: "GefüllteFigur", implementation: Rechteck },
    {
        name: "Quadrat", base: "Rechteck", implementation: Quadrat,
        attributes: ["seitenlänge: Measure"],
        hidden: EDGES.filter(name => name != "linksObenSetzen")
    },
    {
        name: "Kreis", base: "GefüllteFigur", implementation: Kreis,
        attributes: ["radius, mitteX, mitteY: Measure"],
        methods: ["mittelpunktSetzen(x, y: Real)"],
        hidden: [...EDGES, "verschiebenNach"]
    },
    {
        name: "Ellipse", base: "GefüllteFigur", implementation: Ellipse,
        attributes: ["radiusX, radiusY, mitteX, mitteY: Measure"],
        methods: ["mittelpunktSetzen(x, y: Real)"],
        hidden: [...EDGES, "verschiebenNach"]
    },
    {
        name: "Dreieck", base: "GefüllteFigur", implementation: Dreieck,
        methods: ["eckenSetzen(x1, y1, x2, y2, x3, y3: Real)", "spiegleX()", "spiegleY()"],
        hidden: EDGES
    },
    {
        name: "Linie", base: "Figur", implementation: Linie,
        attributes: ["x1, y1, x2, y2: Measure", "farbe: Farbe color", "linienstärke: Integer", "linienart: Integer lineStyle"],
        methods: ["punkt1Setzen(x, y: Real)", "punkt2Setzen(x, y: Real)", "endpunkteSetzen(x1, y1, x2, y2: Real)"],
        hidden: [...EDGES, "randfarbe", "randstärke", "randart"]
    },
    {
        name: "Textfeld", base: "Rechteck", implementation: Textfeld,
        attributes: ["schriftgröße: Integer", "schriftfarbe: Farbe color", "schriftart: String",
            "ausrichtungHorizontal: Integer horizontalAlignment", "ausrichtungVertikal: Integer verticalAlignment",
            "groesseAutomatischAnpassen, durchsichtig: Boolean"],
        methods: ["zeileHinzufügen(text: String)", "zeilenLöschen()"]
    },
    {
        name: "Gruppe", base: "GefüllteFigur", implementation: Gruppe,
        methods: ["kopiere(figur: Figur)", "schlucke(figur: Figur)", "spiegleX()", "spiegleY()"],
        hidden: ["eckenSetzen"]
    },
    {
        name: "Turtle", base: "Figur", implementation: Turtle,
        attributes: ["farbe: Farbe color", "linienstärke: Integer", "x, y, kurs: Real", "turtleSichtbar: Boolean"],
        methods: ["vor(strecke: Real)", "zurück(strecke: Real)", "linksdrehen(winkel: Real)", "rechtsdrehen(winkel: Real)",
            "stiftAuf()", "stiftAb()", "setzeXY(x, y: Real)", "allesLöschen()", "aufPunkt(): Boolean", "vorPunkt(): Boolean"],
        hidden: [...EDGES, "verschiebenNach", "randfarbe", "randstärke"]
    },
    {
        name: "Fenster", implementation: Fenster,
        attributes: ["name: String", "hintergrundfarbe, gitterfarbe: Farbe color", "strichabstand, breite, höhe, links, oben: Integer"],
        methods: ["zeichne(figur: Figur)", "gitterein()", "gitteraus()", "verschiebe(dx, dy: Integer)"]
    }
];

const classes: Map<string, EosClassType> = new Map();

const simpleTypes: Map<string, EosType> = new Map([EosTypes.Integer, EosTypes.Real, EosTypes.Boolean, EosTypes.Char, EosTypes.String]
    .map(type => [libraryKey(type.identifier), type]));

function documentation(className: string | undefined, member: string): () => string {
    return EosLibraryDocs[libraryKey(className + "." + member)] ?? EosLibraryDocs[libraryKey(member)]
        ?? (() => { throw new Error("EosLibraryDocs: " + className + "." + member + " is missing."); });
}

/** e.g. "x, y: Real; art: Integer lineStyle" */
function parseVariables(text: string): EosParameterDescription[] {
    return text.split(";").filter(group => group.trim() != "").flatMap(group => {
        const [names, typeAndConstants] = group.split(":").map(s => s.trim());
        const [typeName, constants] = typeAndConstants.split(" ");
        const type = typeName == "Measure" ? EosTypes.measure : findType(typeName)!;
        return names.split(",").map(name => ({ identifier: name.trim(), type, constants: <ConstantGroup | undefined>constants }));
    });
}

export function declareMethod(text: string, owner?: EosClassType): EosLibraryMethod {
    const [, name, parameters, returnType] = /^(\S+?)\((.*)\)(?::\s*(\S+))?$/.exec(text)!;
    return new EosLibraryMethod(name, parseVariables(parameters), returnType ? findType(returnType)! : EosTypes.void, owner,
        () => documentation(owner?.identifier, name)());
}

for (const type of simpleTypes.values()) type.documentation = EosLibraryDocs[libraryKey(type.identifier)];

for (const declaration of declarations) {
    const type = new EosClassType(declaration.name, declaration.base ? classes.get(libraryKey(declaration.base)) : undefined,
        () => documentation(undefined, declaration.name)());
    classes.set(libraryKey(declaration.name), type);
    type.runtimeClass = declaration.implementation;
    if (declaration.implementation) (<any>declaration.implementation).type = type;

    // methods first: linksObenSetzen isn't the method of an attribute
    for (const text of declaration.methods ?? []) type.methods.push(declareMethod(text, type));

    for (const { identifier, type: attributeType, constants } of (declaration.attributes ?? []).flatMap(parseVariables)) {
        const description = () => documentation(declaration.name, identifier)();
        const attribute = new EosAttribute(identifier, attributeType, type, description, constants);
        type.attributes.push(attribute);

        const parameter: EosParameterDescription = { identifier, constants, get type() { return attribute.getType(); } };
        const setter = new EosLibraryMethod(identifier + "Setzen", [parameter],
            EosTypes.void, type, setterDocumentation(identifier, description));
        setter.attribute = attribute;
        type.methods.push(setter);
    }

    for (const name of declaration.hidden ?? []) {
        type.hiddenMembers.add(libraryKey(name));
        type.hiddenMembers.add(libraryKey(name + "Setzen"));
    }
}

export function findType(name: string): EosType | undefined {
    const key = libraryKey(name);
    return simpleTypes.get(key) ?? classes.get(key);
}

export function getAllTypes(): EosType[] {
    return [...simpleTypes.values(), ...classes.values()];
}

export const EosClasses = {
    Farbe: classes.get("farbe")!,
    Figur: classes.get("figur")!,
    Fenster: classes.get("fenster")!,
    GefuellteFigur: classes.get("gefuelltefigur")!
};
EosClasses.GefuellteFigur.isInternal = true;
