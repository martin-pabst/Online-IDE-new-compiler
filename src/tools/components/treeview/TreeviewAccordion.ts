import { DOM } from '../../DOM.ts';
import { AccordionElementInterface } from './AccordionElementInterface.ts';
import { TreeviewSplitter } from './TreeviewSplitter.ts';
import '/assets/css/icons.css';
import '/assets/css/treeview.css';

export class TreeviewAccordion {

    ElementList: AccordionElementInterface[] = [];
    splitterList: TreeviewSplitter[] = [];

    debounceTimer: any;

    private _mainDiv: HTMLDivElement;
    public get mainDiv(): HTMLDivElement {
        return this._mainDiv;
    }
    public set mainDiv(value: HTMLDivElement) {
        this._mainDiv = value;
    }

    constructor(public parentHtmlELement: HTMLElement, private outerElementWithCorrectSize?: HTMLElement) {
        this.outerElementWithCorrectSize = outerElementWithCorrectSize || parentHtmlELement;
        this._mainDiv = DOM.makeDiv(parentHtmlELement, 'jo_treeviewAccordion_mainDiv');
        
        // window.addEventListener('resize', () => { this.onResize(false) });

        const resizeObserver = new ResizeObserver(() => {

            clearTimeout(this.debounceTimer);
            this.debounceTimer = setTimeout(() => {
                this.onResize(false);
            }, 200);


        });
        resizeObserver.observe(document.body);



    }

    remove(){
        this._mainDiv.remove();
    }

    hide(){
        this._mainDiv.style.display = "none";
    }

    show(){
        this._mainDiv.style.display = "";
        this.onResize(true);
    }

    onResize(initial: boolean) {
        let overallHeight = this.outerElementWithCorrectSize.getBoundingClientRect().height - (this.ElementList.length * 1.0);

        let fixedHeight: number = 0;
        let variableHeight: number = 0;
        for (let tv of this.ElementList) {
            if (!tv.isCollapsed()) {
                variableHeight += tv.getTargetVariableHeight();
            }
            fixedHeight += tv.getFixedHeight();
        }

        let factor = variableHeight == 0 ? 0 : (overallHeight - fixedHeight) / variableHeight;

        for (let tv of this.ElementList) {
            tv.getOuterDiv().style.flexBasis = "";
            tv.getOuterDiv().style.flexGrow = "";
        }

        for (let tv of this.ElementList) {

            let height = (tv.isCollapsed() ? 0 : tv.getTargetVariableHeight()) * factor + tv.getFixedHeight();
            tv.getOuterDiv().style.height = height + "px";
            if (initial && !tv.isCollapsed()) tv._lastExpandedHeight = height;
        }
    }

    /**
     * Shows newElement instead of oldElement at the same place and with the same size (e.g. to switch between the
     * files and the libraries of a workspace). newElement has to be created outside of the accordion (with a
     * detached div as parent); oldElement stays usable and can be swapped back in later.
     */
    replaceElement(oldElement: AccordionElementInterface, newElement: AccordionElementInterface & { attachToAccordion?: (a: TreeviewAccordion) => void }) {
        let index = this.ElementList.indexOf(oldElement);
        if (index < 0 || oldElement === newElement) return;

        let oldDiv = oldElement.getOuterDiv();
        let newDiv = newElement.getOuterDiv();
        newDiv.style.height = oldDiv.style.height;
        newDiv.style.flexGrow = oldDiv.style.flexGrow;
        newDiv.style.flexBasis = oldDiv.style.flexBasis;
        newDiv.style.flex = oldDiv.style.flex;
        oldDiv.replaceWith(newDiv);

        // the splitter above an element lies inside of the element's div
        if (index > 0) {
            let splitter = this.splitterList[index - 1];
            if (splitter && splitter.div.parentElement === oldDiv) newDiv.appendChild(splitter.div);
        }

        this.ElementList[index] = newElement;
        newElement.attachToAccordion?.(this);
    }

    addTreeview(treeview: AccordionElementInterface) {
        this.ElementList.push(treeview);
        if (this.ElementList.length > 1) {
            this.splitterList.push(new TreeviewSplitter(this, this.ElementList.length - 1));
        }
        let dummyElements = this._mainDiv.getElementsByClassName('jo_treeview_dummy');
        for (let i = 0; i < dummyElements.length; i++) {
            dummyElements[i].remove();
        }
        DOM.makeDiv(this._mainDiv, 'jo_treeview_dummy');
    }

}

