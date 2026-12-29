/**
 * A student may be member of several classes: their settings are merged, the most restrictive value wins
 * (see ClassSettingsMerger). During an exam only the settings of the exam's class count.
 */
import { describe, expect, test } from "vitest";
import { ClassSettingsMerger } from "../client/settings/ClassSettingsMerger";
import { Settings } from "../client/settings/Settings";
import { SettingPrecedenceValues } from "../client/settings/SettingsStore";

const order: Record<string, any[]> = {
    "editor.hoverVerbosity.showMethodDeclaration": ['none', 'declarations', 'declarationsAndComments'],
    "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": [false, true],
};
const lookup = (key: string) => order[key];

const cs = (classId: number, values: object) => ({ classId, settings: JSON.stringify(values) });

describe("ClassSettingsMerger", () => {

    test("a key set in only one class keeps its value", () => {
        let merged = ClassSettingsMerger.merge([cs(1, { "editor.hoverVerbosity.showMethodDeclaration": "declarations" }), cs(2, {})], lookup);
        expect(merged["editor.hoverVerbosity.showMethodDeclaration"]).toBe("declarations");
    });

    test("the most restrictive value wins, independent of the order of the classes", () => {
        let a = cs(1, { "editor.hoverVerbosity.showMethodDeclaration": "declarationsAndComments", "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": true });
        let b = cs(2, { "editor.hoverVerbosity.showMethodDeclaration": "none", "editor.hoverVerbosity.showHelpOnKeywordsAndOperators": false });
        for (let list of [[a, b], [b, a]]) {
            let merged = ClassSettingsMerger.merge(list, lookup);
            expect(merged["editor.hoverVerbosity.showMethodDeclaration"]).toBe("none");
            expect(merged["editor.hoverVerbosity.showHelpOnKeywordsAndOperators"]).toBe(false);
        }
    });

    test("without restrictiveness the class with the smallest id wins", () => {
        let merged = ClassSettingsMerger.merge([cs(7, { "editor.stickyScroll": "on" }), cs(3, { "editor.stickyScroll": "off" })], lookup);
        expect(merged["editor.stickyScroll"]).toBe("off");
    });

    test("during an exam only the settings of the exam's class count", () => {
        let merged = ClassSettingsMerger.merge([
            cs(1, { "editor.hoverVerbosity.showMethodDeclaration": "none" }),
            cs(2, { "editor.hoverVerbosity.showMethodDeclaration": "declarationsAndComments", "editor.stickyScroll": "on" })
        ], lookup, 2);
        expect(merged).toEqual({ "editor.hoverVerbosity.showMethodDeclaration": "declarationsAndComments", "editor.stickyScroll": "on" });
    });

    test("no classes, empty or broken settings", () => {
        expect(ClassSettingsMerger.merge(undefined, lookup)).toEqual({});
        expect(ClassSettingsMerger.merge([{ classId: 1, settings: null }, { classId: 2, settings: "{broken" }], lookup)).toEqual({});
    });

    test("every binding setting (classSchoolUserDefault) has a restrictiveness containing its option values", () => {
        for (let key of Object.keys(SettingPrecedenceValues)) {
            if (SettingPrecedenceValues[key] != 'classSchoolUserDefault') continue;
            let metadata = Settings.findSettingMetadata(key);
            expect(metadata, key).toBeDefined();
            expect(metadata.restrictiveness, key).toBeDefined();
            let values = metadata.type == 'boolean' ? [true, false] : metadata.optionValues;
            for (let value of values ?? []) {
                expect(metadata.restrictiveness, key).toContain(value);
            }
        }
    });

    test("Settings merges the classes of a student and switches to the exam's class", () => {
        let settings = new Settings(<any>{ is_teacher: false, is_schooladmin: false }, undefined, [
            cs(1, { "editor.quickFix.getterAndSetter": "offer" }),
            cs(2, { "editor.quickFix.getterAndSetter": "dontOffer" })
        ], undefined);
        expect(settings.getValue("editor.quickFix.getterAndSetter")).toBe("dontOffer");
        settings.setPruefungKlasseId(1);
        expect(settings.getValue("editor.quickFix.getterAndSetter")).toBe("offer");
        settings.setPruefungKlasseId(null);
        expect(settings.getValue("editor.quickFix.getterAndSetter")).toBe("dontOffer");
    });

    test("restrictions of an exam take precedence over all scopes", () => {
        const diagram = "pruefung.showClassDiagram";
        const help = "editor.contextSensitiveHelp.StructureStatements";
        let settings = new Settings(<any>{}, JSON.stringify({ [help]: "true" }),
            [cs(1, { [help]: "true", [diagram]: "no" })], JSON.stringify({ [help]: "true" }));
        settings.setPruefungKlasseId(1);
        settings.setPruefungSettings(JSON.stringify({ [help]: "false" }));
        expect(settings.getValue(help)).toBe("false");
        // the exam doesn't restrict the diagram, but the class does
        expect(settings.getValue(diagram)).toBe("no");
        for (let none of [null, undefined, "", "{}"]) {
            settings.setPruefungSettings(none);
            expect(settings.getValue(help)).toBe("true");
        }
    });

    test("checkboxlist: an empty list is a value of its own and overrides classes and school", () => {
        const key = "compiler.defaultLibraries";
        const teacher = <any>{ is_teacher: true };
        const school = JSON.stringify({ [key]: ["nrw"] });
        expect(new Settings(teacher, undefined, undefined, undefined).getValue(key)).toEqual([]);
        expect(new Settings(teacher, undefined, undefined, school).getValue(key)).toEqual(["nrw"]);
        expect(new Settings(teacher, JSON.stringify({ [key]: [] }), undefined, school).getValue(key)).toEqual([]);
        const student = new Settings(<any>{}, undefined, [cs(1, {}), cs(2, { [key]: ["gng", "nrw"] })], school);
        expect(student.getValue(key)).toEqual(["gng", "nrw"]);
    });
});
