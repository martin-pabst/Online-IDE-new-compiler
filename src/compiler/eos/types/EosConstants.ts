import { libraryKey } from "../EosNames";
import { Farbe } from "../runtime/figures/Farbe";
import { FillStyle, HorizontalAlignment, LineStyle, VerticalAlignment } from "../runtime/figures/Styles";
import { declareMethod, EosClasses } from "./EosClassTable";
import { EosConstant, EosTypes, type EosLibraryMethod } from "./EosTypes";

const constants: EosConstant[] = [];

function color(name: string, red: number, green: number, blue: number) {
    constants.push(new EosConstant(name, EosClasses.Farbe, [red, green, blue], "color"));
    Farbe.names.set(`rgb(${red}, ${green}, ${blue})`, name);
}

color("schwarz", 0, 0, 0);
color("weiß", 255, 255, 255);
color("rot", 255, 0, 0);
color("grün", 0, 128, 0);
color("blau", 0, 0, 255);
color("gelb", 255, 255, 0);
color("grau", 0x80, 0x80, 0x80);
color("braun", 0x80, 0x80, 0);
color("hellgrau", 0xC0, 0xC0, 0xC0);
color("hellblau", 0xA6, 0xCA, 0xF0);
color("hellgrün", 0, 255, 0);

const integer = (name: string, value: number, group: EosConstant["group"]) => constants.push(new EosConstant(name, EosTypes.Integer, value, group));

integer("durchgezogen", LineStyle.solid, "lineStyle");
integer("gestrichelt", LineStyle.dashed, "lineStyle");
integer("gepunktelt", LineStyle.dotted, "lineStyle");
integer("gestrichpunktelt", LineStyle.dashDotted, "lineStyle");
integer("unsichtbar", LineStyle.invisible, "lineStyle");

integer("ausgemalt", FillStyle.solid, "fillStyle");
integer("schraffiert", FillStyle.hatched, "fillStyle");
integer("kariert", FillStyle.checked, "fillStyle");
integer("durchsichtig", FillStyle.transparent, "fillStyle");

integer("zentriert", HorizontalAlignment.center, "horizontalAlignment");
integer("linksbündig", HorizontalAlignment.left, "horizontalAlignment");
integer("rechtsbündig", HorizontalAlignment.right, "horizontalAlignment");
integer("obenbündig", VerticalAlignment.top, "verticalAlignment");
integer("untenbündig", VerticalAlignment.bottom, "verticalAlignment");

const constantMap: Map<string, EosConstant> = new Map(constants.map(c => [c.key, c]));

export function findConstant(name: string): EosConstant | undefined {
    return constantMap.get(libraryKey(name));
}

export function getAllConstants(): EosConstant[] {
    return constants;
}

/** zentriert fits both alignments. */
export function getConstantsOfGroup(group: EosConstant["group"]): EosConstant[] {
    return constants.filter(c => c.group == group || group == "verticalAlignment" && c.identifier == "zentriert");
}

/**
 * Functions with fixed types. (Method name of EosThread: name of the function. The special cases ausgabe and eingabe are
 * compiled by EosChecker and EosCodeGenerator; their declarations here are for code completion and hover.)
 */
const functions: EosLibraryMethod[] = [
    declareMethod("sin(winkel: Real): Real"),
    declareMethod("cos(winkel: Real): Real"),
    declareMethod("tan(winkel: Real): Real"),
    declareMethod("arctan(wert: Real): Real"),
    declareMethod("round(zahl: Real): Integer"),
    declareMethod("trunc(zahl: Real): Integer"),
    declareMethod("zufall(von, bis: Integer): Integer"),
    declareMethod("ausgabe(text: String)"),
    declareMethod("eingabe(frage: String): String")
];

const functionMap: Map<string, EosLibraryMethod> = new Map(functions.map(f => [f.key, f]));

export function findFunction(name: string): EosLibraryMethod | undefined {
    return functionMap.get(libraryKey(name));
}

export function getAllFunctions(): EosLibraryMethod[] {
    return functions;
}
