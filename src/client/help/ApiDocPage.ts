import jQuery from 'jquery';
import * as monaco from 'monaco-editor'

import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/languages/features/json/json.worker?worker'
import cssWorker from 'monaco-editor/languages/features/css/css.worker?worker'
import htmlWorker from 'monaco-editor/languages/features/html/html.worker?worker'
import tsWorker from 'monaco-editor/languages/features/typescript/ts.worker?worker'

import "/assets/fonts/fonts.css";
import "/assets/css/icons.css";
import "/assets/css/apidoc.css";
import { HelpMessages } from './HelpMessages.js';

declare global {
    // Note the capital "W"
    interface Window { MonacoEnvironment?: monaco.Environment | undefined; }
}

/**
 * What the API references of all languages have in common: a searchable menu with groups of items on the left and the
 * documentation of the selected item on the right.
 */
export abstract class ApiDocPage<Item extends { identifier: string }> {

    typeItems = new Map<Item, JQuery<HTMLElement>>();
    selectedType?: Item;

    /**
     * @param monacoLanguageId language of the declarations
     */
    constructor(protected monacoLanguageId: string) {
    }

    /** Shows the documentation of the item. */
    abstract showAPIHelp(item: Item): void;

    initEditor() {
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

        monaco.editor.create(jQuery('#editordiv')[0], { language: this.monacoLanguageId });
    }

    // ----------------- menu -----------------------------------------------------------

    /**
     * @param target css selector of the group's div
     */
    addMenuItem(item: Item, iconClass: string, target: string) {
        let $menuItem = jQuery(
            `<button class="jo_menu-class" type="button" role="option">
                <span class="${iconClass} jo_menu_img"></span>
                <span class="api-typeName"></span>
            </button>`
        );
        $menuItem.find('.api-typeName').text(item.identifier);
        $menuItem.on('click', () => this.selectType(item));
        this.typeItems.set(item, $menuItem);
        jQuery(target).append($menuItem);
    }

    selectType(type: Item) {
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

    // ----------------- documentation --------------------------------------------------

    protected colorizeInto($element: JQuery<HTMLElement>, declaration: string) {
        monaco.editor.colorize(declaration, this.monacoLanguageId, {}).then((html) => { $element.append(jQuery(html)) });
    }

    /** Declaration and documentation of the selected item */
    protected showHeading(declaration: string, $documentation?: JQuery<HTMLElement>) {
        let $caption = jQuery('<div class="jo_type api_signature"></div>');
        let $mainHeading = jQuery('#main-heading').empty().append($caption);
        this.colorizeInto($caption, declaration);
        if ($documentation) $mainHeading.append($documentation);
        jQuery('#main-body').empty();
    }

    /**
     * @param cssClass jo_constructor-heading, jo_method-heading or jo_attribute-heading
     */
    protected addMemberHeading(caption: string, cssClass: string) {
        jQuery('#main-body').append(jQuery(`<div class="${cssClass}"></div>`).text(caption + ":"));
    }

    protected addNoMembersCard() {
        jQuery('#main-body').append(jQuery('<div class="api_memberCard"></div>')
            .append(jQuery('<div class="jo_method"></div>').text(HelpMessages.apiDocNone())));
    }

    /**
     * @param inheritedFrom class the member is inherited from
     */
    protected addMemberCard(declaration: string, inheritedFrom?: string, $documentation?: JQuery<HTMLElement>) {
        let $card = jQuery('<div class="api_memberCard"></div>');
        let $caption = jQuery('<div class="jo_method api_memberSignature"></div>');
        $card.append($caption);
        jQuery('#main-body').append($card);
        this.colorizeInto($caption, declaration);

        if (inheritedFrom) {
            $card.append(jQuery('<div class="api_inherited"></div>').text('(' + HelpMessages.apiDocInheritedFrom() + ' ' + inheritedFrom + ')'));
        }
        if ($documentation) $card.append($documentation);
    }
}

export function initMonacoEditor(): void {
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
