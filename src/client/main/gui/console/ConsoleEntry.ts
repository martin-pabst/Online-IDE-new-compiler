import jQuery from 'jquery';
import * as monaco from 'monaco-editor'
import type { Repl } from '../../../../compiler/common/repl/Repl';
import { ConsoleMessages } from '../language/GUILanguage';


export class ConsoleEntry {

    caption: string|JQuery<HTMLElement>; // only used for root elements, e.g. "Local variables"
    // if caption is set then value == null and parent == null

    parent: ConsoleEntry;
    children: ConsoleEntry[];

    canOpen: boolean;
    isOpen: boolean = false;

    identifier: string;

    /**
     * Value returned by the repl, shown with repl.valuePresenter. If value is undefined and valueAsString
     * is set, valueAsString is shown as is (e.g. error messages).
     */
    value: any;

    $consoleEntry: JQuery<HTMLElement>;

    /**
     * @param repl the repl which executed the command or returned the value
     */
    constructor(private repl: Repl, private isCommand: boolean, caption: string|JQuery<HTMLElement>, value: any, private valueAsString: string,
         identifier: string, parent: ConsoleEntry,
        private withBottomBorder: boolean, private color: string = null ) {
        this.caption = caption;
        this.parent = parent;
        if (parent != null) {
            parent.children.push(this);
        }
        this.value = value;

        this.identifier = identifier;

        this.render();
    }

    getLevel(): number {
        return this.parent == null ? 0 : this.parent.getLevel() + 1;
    }

    getIndent(): number {
        // return this.getLevel() * 15;
        return this.getLevel() == 0 ? 0 : 15;
    }

    render() {

        this.$consoleEntry = jQuery('<div></div>');
        this.$consoleEntry.addClass("jo_consoleEntry");
        this.$consoleEntry.toggleClass("jo_command", this.isCommand);
        this.$consoleEntry.css('margin-left', '' + this.getIndent() + 'px');

        if(this.withBottomBorder){
            this.$consoleEntry.addClass('jo_withBorder');
        }

        let $ceFirstLine = jQuery('<div class="jo_ceFirstline"></div>');

        this.$consoleEntry.append($ceFirstLine);


        if (!this.isCommand && this.value !== undefined && this.repl.valuePresenter.hasChildren(this.value)) {
            this.canOpen = true;
            this.$consoleEntry.addClass('jo_canOpen');
            this.$consoleEntry.append(jQuery('<div class="jo_ceChildContainer"></div>'));

            this.$consoleEntry.find('.jo_ceFirstline').on('mousedown', (event) => {
                if (this.value != null) {
                    if (this.children == null) {
                        this.onFirstOpening();
                    }
                    this.$consoleEntry.toggleClass('jo_expanded');
                    this.isOpen = !this.isOpen;
                } else {
                    this.children = null;
                }

                event.stopPropagation();

            });

        } else {
            if(this.caption == null && this.getLevel() == 0){
                this.$consoleEntry.addClass('jo_cannotOpen');
            }
        }

        this.renderValue();

    }

    async onFirstOpening() {

        this.children = [];
        let $childcontainer = this.$consoleEntry.find('.jo_ceChildContainer');

        let childrenList = await this.repl.valuePresenter.getChildren(this.value);

        // children the presenter didn't return (placeholders) and children which aren't shown
        let more = 0;
        childrenList = childrenList.filter(child => {
            more += child.more ?? 0;
            return !child.more;
        });
        more += Math.max(0, childrenList.length - 100);

        for(let i = 0; i < Math.min(childrenList.length, 100); i++){
            let iv = childrenList[i];
            let de = new ConsoleEntry(this.repl, false, null, iv.value, undefined, iv.identifier ? iv.identifier + " =" : null, this, false, 'var(--console-fieldidentifier)');
            $childcontainer.append(de.$consoleEntry);
        }

        if(more > 0){
            let de = new ConsoleEntry(this.repl, false, null, undefined, ConsoleMessages.moreElements(more), null, this, false, 'var(--console-fieldidentifier)');
            $childcontainer.append(de.$consoleEntry);
        }

    }

    renderValue() {

        let $firstLine = this.$consoleEntry.find('.jo_ceFirstline');

        if (this.isCommand) {
            if(this.caption != null){
                if(typeof this.caption == "string" ){
                    monaco.editor.colorize(this.caption, this.repl.monacoLanguageId, { tabSize: 3 }).then((html) => {
                        $firstLine.append(jQuery(html));
                    });
                    // $firstLine.append(jQuery('<span class="jo_ceCaption">' + this.caption + "</span>"));
                } else {
                    let span = jQuery('<span class="jo_ceCaption"></span>');
                    span.append(this.caption);
                    $firstLine.append(span);
                }
            } else {
                $firstLine.append(jQuery('<span class="jo_ceNoValue"></span>').text(ConsoleMessages.noValueReturned()));
            }
            return;
        } else {

            if(this.identifier != null){
                let $identifier = jQuery('<span class="jo_ceIdentifier">' + this.identifier + "&nbsp;</span>");
                if(this.color != null){
                    $identifier.css('color', this.color);
                }
                $firstLine.append($identifier);
            }
            let $span = jQuery('<span class="jo_ceValue"></span>')
            let v: string = this.value === undefined && this.valueAsString != null ?
                this.valueAsString : this.repl.valuePresenter.render(this.value, this.valueAsString);

            $span.text(v.substring(0, 100) + (v.length > 100 ? "..." : ""));
            $firstLine.append($span);
        }    }

    detachValue() {
        this.value = undefined;
        this.$consoleEntry.removeClass('jo_canOpen');
        if(this.getLevel() == 0 && this.caption == null){
            this.$consoleEntry.addClass('jo_cannotOpen');
        }
    }

}
