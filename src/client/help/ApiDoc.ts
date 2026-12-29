import '../../compiler/common/interpreter/Interpreter.js';
import jQuery from 'jquery';
import { JavaLanguage } from '../../compiler/java/JavaLanguage.js';
import { JavaLibraryModuleManager } from '../../compiler/java/module/libraries/JavaLibraryModuleManager.js';
import { TokenType } from '../../compiler/java/TokenType.js';
import { JavaClass } from '../../compiler/java/types/JavaClass.js';
import { JavaEnum } from '../../compiler/java/types/JavaEnum.js';
import { JavaInterface } from '../../compiler/java/types/JavaInterface.js';
import { JavaMethod } from '../../compiler/java/types/JavaMethod.js';
import { NonPrimitiveType } from '../../compiler/java/types/NonPrimitiveType.js';
import { extractLanguageFromGetRequest } from "../communication/AjaxHelper.js";
import { ApiDocPage, initMonacoEditor } from './ApiDocPage.js';
import { HelpMessages } from './HelpMessages.js';
import { downloadFile, setSelectItems } from '../../tools/HtmlTools.js';
import { JavaSyntaxAPIPrinter } from './JavaSyntaxAPIPrinter.js';
import { DatabaseModule } from '../libraries/java/database/DatabaseModule.js';
import { JavaLibraryManager } from '../../compiler/java/runtime/JavaLibraryManager.js';
import { LibraryData } from '../../compiler/common/programminglanguage/LibraryManager.js';
import { ProgrammingLanguageData } from '../../compiler/common/programminglanguage/ProgrammingLanguageData.js';


/**
 * API reference of the Java library (api_documentation.html). EOS: see EosApiDoc.
 */
export class ApiDoc extends ApiDocPage<NonPrimitiveType> {

    constructor() {
        super(ProgrammingLanguageData.Java.monacoLanguageSelector);
    }

    async start() {

        extractLanguageFromGetRequest();

        JavaLanguage.getInstance();
        this.initEditor();
        this.initStaticGUI();
        this.initLibraryChooser();
        this.initClassDocumentation("none");
    }

    initStaticGUI() {
        jQuery('#mainHeadingCaption').text(HelpMessages.apiDocMainHeading());
        jQuery('#api-subtitle').text(HelpMessages.apiDocSubtitle());
        jQuery('#libraryChooserCaption').text(HelpMessages.apiDocLibrary());
        jQuery('#api-searchCaption').text(HelpMessages.apiDocSearch());
        jQuery('#api-search').attr('placeholder', HelpMessages.apiDocSearchPlaceholder());
        jQuery('#classesHeading').text(HelpMessages.apiDocClasses());
        jQuery('#interfacesHeading').text(HelpMessages.apiDocInterfaces());
        jQuery('#enumsHeading').text(HelpMessages.apiDocEnums());
        jQuery('#api-emptySearch').text(HelpMessages.apiDocNoMatches());
        jQuery('#api-downloadButton').text(HelpMessages.apiDocDownloadForAIPrompt()).on('click', () => {
            downloadFile(this.getClassDocumentationForAI(), "Online-IDE API-Documentation.txt", false);
        });
        jQuery('#api-search').on('input', () => this.filterTypes());
        this.showEmptyState();
    }

    initLibraryChooser() {
        let $libraryChooserSelect = <JQuery<HTMLSelectElement>> jQuery('#libraryChooserSelect');
        $libraryChooserSelect.empty();
        let libraries = JavaLibraryManager.libraries.slice();
        libraries.unshift({
            identifier: HelpMessages.noAdditionalLibrary(),
            description: "",
            id: "none"
        } as LibraryData);

        setSelectItems($libraryChooserSelect, libraries.map(lib => {return {value: lib.id, object: lib, caption: lib.identifier}}));

        $libraryChooserSelect.on('change', (e) => {
            let selectedId = $libraryChooserSelect.val() as string;
            this.initClassDocumentation(selectedId);
        });

    }

    getClassDocumentationForAI(): string {
        let mm = new JavaLibraryModuleManager(new DatabaseModule());

        let typeList = mm.javaTypes
        .sort(
            (a, b) => a.identifier.localeCompare(b.identifier));
        
        let printer = new JavaSyntaxAPIPrinter();
        
        let s: string = "";

        for(let type of typeList){
            if(type instanceof JavaClass || type instanceof JavaEnum || type instanceof JavaInterface){
                s += printer.printClassEnumInterface(type);
            }
        }

        return s;
        
    }

    initClassDocumentation(selectedLibrary: string) {
        let libManager = new JavaLibraryManager();
        libManager.addLibraries(selectedLibrary);

        jQuery('#classes, #interfaces, #enums').empty();
        this.typeItems.clear();
        this.selectedType = undefined;

        let mm = new JavaLibraryModuleManager(...libManager.getAdditionalModules());

        let typeList = mm.javaTypes
        .sort(
            (a, b) => a.identifier.localeCompare(b.identifier));


        let concreteTypes = typeList.filter((type): type is NonPrimitiveType => type instanceof NonPrimitiveType);
        concreteTypes.forEach(type => {

            let img: string = "img_classdeclaration";
            let target = '#classes';
            if(type instanceof JavaEnum) {
                img = "img_enumdeclaration";
                target = '#enums';
            } else if(type instanceof JavaInterface) {
                img = "img_interfacedeclaration";
                target = '#interfaces';
            }

            this.addMenuItem(type, img, target);
        });

        jQuery('#classesCount').text(String(typeList.filter(t => t instanceof JavaClass).length));
        jQuery('#interfacesCount').text(String(typeList.filter(t => t instanceof JavaInterface).length));
        jQuery('#enumsCount').text(String(typeList.filter(t => t instanceof JavaEnum).length));
        this.filterTypes();
        let first = concreteTypes[0];
        if (first) this.selectType(first);
        else this.showEmptyState();

    }

    showEmptyState() {
        jQuery('#main-heading').empty().append(
            jQuery('<div class="jo_api_emptyTitle"></div>').text(HelpMessages.apiDocChooseType()),
            jQuery('<div class="jo_api_emptyHint"></div>').text(HelpMessages.apiDocChooseTypeHint())
        );
        jQuery('#main-body').empty();
    }

    showAPIHelp(type: NonPrimitiveType) {
        this.showHeading(type.getDeclaration(), this.documentationDiv(type.documentation));

        if(type instanceof JavaClass) this.showConstructors(type);
        this.showMethods(type);
        if(type instanceof JavaClass || type instanceof JavaEnum) this.showAttributes(type);
        
    }
    
    showConstructors(t: JavaClass){
        this.addMemberHeading(HelpMessages.apiDocConstructors(), 'jo_constructor-heading');
        let methods = t.getOwnMethods().filter((m) => m.isConstructor);

        methods.sort((a, b) => a.identifier.localeCompare(b.identifier));

        if(methods.length == 0) this.addNoMembersCard();
        for(let method of methods){
            this.addMemberCard(method.getDeclaration(), undefined, this.documentationDiv(method.documentation));
        }
    }

    showMethods(t: NonPrimitiveType){
        this.addMemberHeading(HelpMessages.apiDocMethods(), 'jo_method-heading');
        let methods: JavaMethod[];
        if(t instanceof JavaInterface){
            methods = t.getAllMethods().slice(0);
        } else {
            methods = t.getAllMethods().filter((m) => !m.isConstructor && m.visibility != TokenType.keywordPrivate);
        }

        methods.sort((a, b) => a.identifier.localeCompare(b.identifier));

        if(methods.length == 0) this.addNoMembersCard();
        for(let method of methods){
            let inheritedFrom = method.classEnumInterface && method.classEnumInterface != t ? method.classEnumInterface.identifier : undefined;
            this.addMemberCard(method.getDeclaration(t.identifier), inheritedFrom, this.documentationDiv(method.documentation));
        }
    }

    /** (The documentation of the java library may contain html.) */
    documentationDiv(documentation: string | (() => string) | undefined): JQuery<HTMLElement> | undefined {
        if(typeof documentation == "function") documentation = documentation();
        return documentation ? jQuery('<div class="jo_documentation"></div>').html(documentation) : undefined;
    }

    showAttributes(t: JavaClass | JavaEnum){
        this.addMemberHeading(HelpMessages.apiDocFields(), 'jo_attribute-heading');
        let attributes = t.getFields().filter(field => field.visibility != TokenType.keywordPrivate);

        attributes.sort((a, b) => a.identifier.localeCompare(b.identifier));

        if(attributes.length == 0) this.addNoMembersCard();
        for(let attribute of attributes){
            this.addMemberCard(attribute.getDeclaration(), undefined, this.documentationDiv(attribute.documentation));
        }
    }

}

window.onload = () => {
    initMonacoEditor();
    new ApiDoc().start();
}
