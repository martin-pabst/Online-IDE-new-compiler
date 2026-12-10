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
import { extractCsrfTokenFromGetRequest, extractLanguageFromGetRequest } from "../communication/AjaxHelper.js";
import { HelpMessages } from './HelpMessages.js';
import * as monaco from 'monaco-editor'

import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/languages/features/json/json.worker?worker'
import cssWorker from 'monaco-editor/languages/features/css/css.worker?worker'
import htmlWorker from 'monaco-editor/languages/features/html/html.worker?worker'
import tsWorker from 'monaco-editor/languages/features/typescript/ts.worker?worker'


import "/assets/fonts/fonts.css";
import "/assets/css/icons.css";
import "/assets/css/apidoc.css";
import { downloadFile, setSelectItems } from '../../tools/HtmlTools.js';
import { JavaSyntaxAPIPrinter } from './JavaSyntaxAPIPrinter.js';
import { DatabaseModule } from '../libraries/java/database/DatabaseModule.js';
import { JavaLibraryManager } from '../../compiler/java/runtime/JavaLibraryManager.js';
import { LibraryData } from '../../compiler/common/programminglanguage/LibraryManager.js';
import { ProgrammingLanguageData } from '../../compiler/common/programminglanguage/ProgrammingLanguageData.js';


declare global {
    // Note the capital "W"
    interface Window { MonacoEnvironment?: monaco.Environment | undefined; }
}


export class ApiDoc {
    typeItems = new Map<NonPrimitiveType, JQuery<HTMLElement>>();
    selectedType?: NonPrimitiveType;

    async start() {

        extractLanguageFromGetRequest();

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

    initEditor(){

        JavaLanguage.getInstance();

        monaco.editor.defineTheme('myCustomThemeDark', {
            base: 'vs-dark', // can also be vs-dark or hc-black
            inherit: true, // can also be false to completely replace the builtin rules
            rules: [
                { token: 'method', foreground: 'dcdcaa', fontStyle: 'italic' },
                { token: 'print', foreground: 'dcdcaa', fontStyle: 'italic bold' },
                { token: 'class', foreground: '3DC9B0' },
                { token: 'number', foreground: 'b5cea8' },
                { token: 'type', foreground: '499cd6' },
                { token: 'identifier', foreground: '9cdcfe' },
                { token: 'statement', foreground: 'bb96c0', fontStyle: 'bold' },
                { token: 'keyword', foreground: '68bed4', fontStyle: 'bold' },
                // { token: 'comment.js', foreground: '008800', fontStyle: 'bold italic underline' },
            ],
            colors: {
                "editor.background": "#1e1e1e"
            }
        });

        monaco.editor.setTheme('myCustomThemeDark');

        monaco.editor.create(jQuery('#editordiv')[0], {
            language: ProgrammingLanguageData.Java.monacoLanguageSelector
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

            let $menuItem = jQuery(
                `<button class="jo_menu-class" type="button" role="option">
                    <span class="${img} jo_menu_img"></span>
                    <span class="api-typeName"></span>
                </button>`
            );
            $menuItem.find('.api-typeName').text(type.identifier);
            $menuItem.on('click', () => this.selectType(type));
            this.typeItems.set(type, $menuItem);
            jQuery(target).append($menuItem);
        });

        jQuery('#classesCount').text(String(typeList.filter(t => t instanceof JavaClass).length));
        jQuery('#interfacesCount').text(String(typeList.filter(t => t instanceof JavaInterface).length));
        jQuery('#enumsCount').text(String(typeList.filter(t => t instanceof JavaEnum).length));
        this.filterTypes();
        let first = concreteTypes[0];
        if (first) this.selectType(first);
        else this.showEmptyState();

    }

    selectType(type: NonPrimitiveType) {
        this.selectedType = type;
        for (let [itemType, item] of this.typeItems) {
            let selected = itemType == type;
            item.toggleClass('jo_api_selected', selected).attr('aria-selected', String(selected));
        }
        this.showAPIHelp(type);
    }

    filterTypes() {
        let search = (<string>jQuery('#api-search').val()).trim().toLocaleLowerCase();
        let visibleCount = 0;
        let visibleGroupCounts = new Map<HTMLElement, number>();
        for (let [type, item] of this.typeItems) {
            let visible = search.length == 0 || type.identifier.toLocaleLowerCase().includes(search);
            item.toggle(visible);
            if (visible) {
                visibleCount++;
                let group = item.closest('.api-typeGroup').get(0);
                if (group) visibleGroupCounts.set(group, (visibleGroupCounts.get(group) ?? 0) + 1);
            }
        }
        for (let group of jQuery('.api-typeGroup')) {
            let visible = visibleGroupCounts.get(group) ?? 0;
            jQuery(group).toggle(visible > 0);
            jQuery(group).find('.api-count').text(String(visible));
        }
        jQuery('#api-emptySearch').toggle(visibleCount == 0);
    }

    showEmptyState() {
        jQuery('#main-heading').empty().append(
            jQuery('<div class="jo_api_emptyTitle"></div>').text(HelpMessages.apiDocChooseType()),
            jQuery('<div class="jo_api_emptyHint"></div>').text(HelpMessages.apiDocChooseTypeHint())
        );
        jQuery('#main-body').empty();
    }

    showAPIHelp(type: NonPrimitiveType) {
        let $mainHeading = jQuery('#main-heading');
        let $mainBody = jQuery('#main-body');
        $mainHeading.empty();
        $mainBody.empty();
        
        let $caption = jQuery('<div class="jo_type api_signature"></div>');
        $mainHeading.append($caption);
        monaco.editor.colorize(type.getDeclaration(), ProgrammingLanguageData.Java.monacoLanguageSelector, {}).then(
            (html) => {$caption.append(jQuery(html))}
        );
        
        if(type.documentation){
            $mainHeading.append(jQuery('<div class="jo_documentation">' + this.docToString(type.documentation) + '</div>'));
        }
        
        
        if(type instanceof JavaClass) this.showConstructors(type);
        this.showMethods(type);
        if(type instanceof JavaClass || type instanceof JavaEnum) this.showAttributes(type);
        
    }
    
    showConstructors(t: JavaClass){
        let $mainBody = jQuery('#main-body');
        $mainBody.append(jQuery('<div class="jo_constructor-heading">' + HelpMessages.apiDocConstructors() + ':</div>'));
        let methods = t.getOwnMethods().filter((m) => m.isConstructor);

        methods.sort((a, b) => a.identifier.localeCompare(b.identifier));

        if(methods.length == 0){
            $mainBody.append(this.memberCard(jQuery(`<div class="jo_method">${HelpMessages.apiDocNone()}</div>`)));
        } else {
            for(let method of methods){
                let $card = jQuery('<div class="api_memberCard"></div>');
                let $caption = jQuery('<div class="jo_method api_memberSignature"></div>');
                $card.append($caption);
                $mainBody.append($card);
                monaco.editor.colorize(method.getDeclaration(), ProgrammingLanguageData.Java.monacoLanguageSelector, {}).then(
                    (html) => {$caption.append(jQuery(html))}
                );

                if(method.documentation != null && method.documentation != ""){
                    $card.append(jQuery('<div class="jo_documentation"></div>').html(this.docToString(method.documentation)));
                }
            }
        }
    }

    showMethods(t: NonPrimitiveType){
        let $mainBody = jQuery('#main-body');
        $mainBody.append(jQuery('<div class="jo_method-heading">' + HelpMessages.apiDocMethods() + ':</div>'));
        let methods: JavaMethod[];
        if(t instanceof JavaInterface){
            methods = t.getAllMethods().slice(0);
        } else {
            methods = t.getAllMethods().filter((m) => !m.isConstructor && m.visibility != TokenType.keywordPrivate);
        }

        methods.sort((a, b) => a.identifier.localeCompare(b.identifier));
        methods = methods.slice();

        if(methods.length == 0){
            $mainBody.append(this.memberCard(jQuery(`<div class="jo_method">${HelpMessages.apiDocNone()}</div>`)));
        } else {
            for(let method of methods){
                let $card = jQuery('<div class="api_memberCard"></div>');
                let $caption = jQuery('<div class="jo_method api_memberSignature"></div>');
                $card.append($caption);
                $mainBody.append($card);
                monaco.editor.colorize(method.getDeclaration(t.identifier), ProgrammingLanguageData.Java.monacoLanguageSelector, {}).then(
                    (html) => {$caption.append(jQuery(html))}
                );

                if(method.classEnumInterface && method.classEnumInterface != t){
                    $card.append(jQuery('<div class="api_inherited"></div>').text('(' + HelpMessages.apiDocInheritedFrom() + ' ' + method.classEnumInterface.identifier + ')'));
                }

                if(method.documentation != null && method.documentation != ""){
                    $card.append(jQuery('<div class="jo_documentation"></div>').html(this.docToString(method.documentation)));
                }
            }
        }
    }

    docToString(documentation: string | (() => string) | undefined): string {
        if(!documentation) return "";
        if(typeof documentation == "string") return documentation;
        return documentation();
    }

    showAttributes(t: JavaClass | JavaEnum){
        let $mainBody = jQuery('#main-body');
        $mainBody.append(jQuery('<div class="jo_attribute-heading">' + HelpMessages.apiDocFields() + ':</div>'));
        let attributes = t.getFields().filter(field => field.visibility != TokenType.keywordPrivate);

        attributes.sort((a, b) => a.identifier.localeCompare(b.identifier));

        if(attributes.length == 0){
            $mainBody.append(this.memberCard(jQuery(`<div class="jo_method">${HelpMessages.apiDocNone()}</div>`)));
        } else {
            for(let attribute of attributes){
                let $card = jQuery('<div class="api_memberCard"></div>');
                let $caption = jQuery('<div class="jo_method api_memberSignature"></div>');
                $card.append($caption);
                $mainBody.append($card);
                monaco.editor.colorize(attribute.getDeclaration(), ProgrammingLanguageData.Java.monacoLanguageSelector, {}).then(
                    (html) => {$caption.append(jQuery(html))}
                );

                if(attribute.documentation != null && attribute.documentation != ""){
                    $card.append(jQuery('<div class="jo_documentation"></div>').html(this.docToString(attribute.documentation)));
                }
            }
        }
    }

    memberCard($content: JQuery<HTMLElement>): JQuery<HTMLElement> {
        return jQuery('<div class="api_memberCard"></div>').append($content);
    }

}

function initMonacoEditor(): void {
    // see https://github.com/microsoft/monaco-editor/blob/main/docs/integrate-esm.md#using-vite
    // https://dev.to/lawrencecchen/monaco-editor-svelte-kit-572
    // https://github.com/microsoft/monaco-editor/issues/4045

    self.MonacoEnvironment = {
        getWorker: (_workerId, label) => {
            switch (label) {
                case 'json':
                    return new jsonWorker()
                case 'css':
                case 'scss':
                case 'less':
                    return new cssWorker()
                case 'html':
                case 'handlebars':
                case 'razor':
                    return new htmlWorker()
                case 'typescript':
                case 'javascript':
                    return new tsWorker()
                default:
                    return new editorWorker()
            }
        }
    };

}

window.onload = () => {
    initMonacoEditor();
    new ApiDoc().start();
}


