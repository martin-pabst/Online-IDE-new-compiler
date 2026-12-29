import '../../compiler/common/interpreter/Interpreter.js';
import jQuery from 'jquery';
import { ProgrammingLanguageData } from '../../compiler/common/programminglanguage/ProgrammingLanguageData.js';
import { getVisibleClasses } from '../../compiler/eos/diagrams/EosDiagrams.js';
import { EosLanguage } from '../../compiler/eos/EosLanguage.js';
import { getAllTypes } from '../../compiler/eos/types/EosClassTable.js';
import { getAllFunctions, getConstantsOfGroup } from '../../compiler/eos/types/EosConstants.js';
import { EosClassType, setMeasureType, type ConstantGroup, type EosAttribute, type EosLibraryMethod } from '../../compiler/eos/types/EosTypes.js';
import { downloadFile } from '../../tools/HtmlTools.js';
import { extractLanguageFromGetRequest, fetchGetParameterValue } from "../communication/AjaxHelper.js";
import { ApiDocPage, initMonacoEditor } from './ApiDocPage.js';
import { HelpMessages } from './HelpMessages.js';

type EosApiItem = { identifier: string, show: () => void };

const constantGroups: [ConstantGroup, () => string][] = [
    ["color", HelpMessages.eosApiDocColors],
    ["lineStyle", HelpMessages.eosApiDocLineStyles],
    ["fillStyle", HelpMessages.eosApiDocFillStyles],
    ["horizontalAlignment", HelpMessages.eosApiDocHorizontalAlignments],
    ["verticalAlignment", HelpMessages.eosApiDocVerticalAlignments]
];

const byIdentifier = (a: { identifier: string }, b: { identifier: string }) => a.identifier.localeCompare(b.identifier, "de");

/**
 * API reference of EOS (eos_api_documentation.html). Everything comes from the tables of the compiler (EosClassTable,
 * EosConstants, EosLibraryDocs).
 */
export class EosApiDoc extends ApiDocPage<EosApiItem> {

    constructor() {
        super(ProgrammingLanguageData.EOS.monacoLanguageSelector);
    }

    start() {
        extractLanguageFromGetRequest();
        setMeasureType(fetchGetParameterValue("attributeType") == "Integer" ? "Integer" : "Real");     // see MainMenu
        EosLanguage.getInstance();      // registers the language at monaco
        this.initEditor();
        this.initStaticGUI();
        this.initMenu();
    }

    initStaticGUI() {
        document.title = HelpMessages.eosApiDocMainHeading();
        jQuery('#mainHeadingCaption').text(HelpMessages.eosApiDocMainHeading());
        jQuery('#api-subtitle').text(HelpMessages.eosApiDocSubtitle());
        jQuery('#api-searchCaption').text(HelpMessages.eosApiDocSearch());
        jQuery('#api-search').attr('placeholder', HelpMessages.eosApiDocSearchPlaceholder()).on('input', () => this.filterTypes());
        jQuery('#api-emptySearch').text(HelpMessages.eosApiDocNoMatches());
        jQuery('#classesHeading').text(HelpMessages.apiDocClasses());
        jQuery('#functionsHeading').text(HelpMessages.eosApiDocFunctions());
        jQuery('#constantsHeading').text(HelpMessages.eosApiDocConstants());
        jQuery('#simpleTypesHeading').text(HelpMessages.eosApiDocSimpleTypes());
        jQuery('#api-downloadButton').text(HelpMessages.apiDocDownloadForAIPrompt()).on('click', () => {
            downloadFile(this.getDocumentationForAI(), "EOS API-Documentation.txt", false);
        });
    }

    initMenu() {
        for (const type of getVisibleClasses()) {
            this.addMenuItem({ identifier: type.identifier, show: () => this.#showClass(type) }, "img_classdeclaration", "#classes");
        }
        for (const f of getAllFunctions().toSorted(byIdentifier)) {
            this.addMenuItem({ identifier: f.identifier, show: () => this.showHeading(f.signature, this.#documentationDiv(f.getDocumentation())) },
                "img_methoddeclaration", "#functions");
        }
        for (const [group, caption] of constantGroups) {
            this.addMenuItem({ identifier: caption(), show: () => this.#showConstants(group, caption()) }, "img_field", "#constants");
        }
        for (const type of getAllTypes().filter(t => !(t instanceof EosClassType))) {
            this.addMenuItem({ identifier: type.identifier, show: () => this.showHeading(type.identifier, this.#documentationDiv(type.getDocumentation())) },
                "img_field", "#simpleTypes");
        }
        this.filterTypes();
        this.selectType(this.typeItems.keys().next().value!);
    }

    showAPIHelp(item: EosApiItem) {
        item.show();
    }

    #documentationDiv(...texts: (string | undefined)[]): JQuery<HTMLElement> {
        return jQuery('<div class="jo_documentation"></div>')
            .append(texts.filter(text => text).map(text => jQuery('<div></div>').text(text!)));
    }

    #showClass(type: EosClassType) {
        this.showHeading(type.identifier, this.#documentationDiv(
            type.getDocumentation(),
            type.baseClass && HelpMessages.eosApiDocBaseClass(type.baseClass.displayName),
            type.isAbstract ? HelpMessages.eosApiDocAbstractClass() : undefined
        ));

        this.#addMembers(type, HelpMessages.apiDocFields(), 'jo_attribute-heading', type.getAllAttributes());
        this.#addMembers(type, HelpMessages.apiDocMethods(), 'jo_method-heading', type.getAllMethods());
    }

    #addMembers(type: EosClassType, caption: string, cssClass: string, members: (EosAttribute | EosLibraryMethod)[]) {
        this.addMemberHeading(caption, cssClass);
        if (members.length == 0) this.addNoMembersCard();
        for (const member of members.toSorted(byIdentifier)) {
            const owner = member.owner!.displayName;
            this.addMemberCard(member.signature, owner == type.identifier ? undefined : owner, this.#documentationDiv(member.getDocumentation()));
        }
    }

    #showConstants(group: ConstantGroup, caption: string) {
        this.showHeading(caption);
        this.addMemberHeading(HelpMessages.eosApiDocValues(), 'jo_attribute-heading');
        for (const constant of getConstantsOfGroup(group)) {
            const $documentation = Array.isArray(constant.value)
                ? jQuery('<div class="jo_documentation"></div>').append(
                    jQuery('<span class="api_colorSample"></span>').css("background-color", `rgb(${constant.value})`),
                    document.createTextNode(`rot: ${constant.value[0]}, grün: ${constant.value[1]}, blau: ${constant.value[2]}`))
                : undefined;
            this.addMemberCard(constant.getDeclaration(), undefined, $documentation);
        }
    }

    getDocumentationForAI(): string {
        const line = (declaration: string, documentation: string | undefined, indentation: string = "") =>
            indentation + declaration + (documentation ? "   // " + documentation : "") + "\n";

        let s = "";
        for (const type of getVisibleClasses()) {
            s += line(type.identifier + (type.baseClass ? ` (${HelpMessages.eosApiDocBaseClass(type.baseClass.displayName)})` : ""), type.getDocumentation());
            for (const member of [...type.getAllAttributes(), ...type.getAllMethods()]) {
                s += line(member.signature, member.getDocumentation(), "   ");
            }
            s += "\n";
        }

        s += HelpMessages.eosApiDocFunctions() + "\n";
        for (const f of getAllFunctions()) s += line(f.signature, f.getDocumentation(), "   ");

        s += "\n" + HelpMessages.eosApiDocConstants() + "\n";
        for (const [group, caption] of constantGroups) {
            s += `   ${caption()}: ${getConstantsOfGroup(group).map(c => c.identifier).join(", ")}\n`;
        }

        s += "\n" + HelpMessages.eosApiDocSimpleTypes() + "\n";
        for (const type of getAllTypes().filter(t => !(t instanceof EosClassType))) s += line(type.identifier, type.getDocumentation(), "   ");
        return s;
    }
}

window.onload = () => {
    initMonacoEditor();
    new EosApiDoc().start();
};
