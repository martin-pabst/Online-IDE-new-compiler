import { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode";
import { DebM } from "./DebuggerMessages";
import { ParameterizedClassType, IJavaClass, JavaClass } from "../../java/types/JavaClass";
import { BaseField, BaseSymbol, SymbolOnStackframe } from "../BaseSymbolTable";
import { BaseArrayType, BaseListType, BaseType } from "../BaseType";
import { SymbolTableSection } from "./SymbolTableSection";
import { ValueRenderer } from "./ValueRenderer.ts";
import { IPosition } from "../range/Position.ts";
import jQuery from 'jquery';
import { JavaField } from "../../java/types/JavaField.ts";
import { Interpreter } from "../interpreter/Interpreter.ts";
import type { JavaRuntime } from "../../java/runtime/JavaRuntime.ts";
import { StringClass } from "../../java/runtime/system/javalang/ObjectClassStringClass.ts";
import { min } from "moment";

export type RuntimeObject = {
    getType(): RuntimeObjectType & BaseType;
    [index: string]: any;
}

interface RuntimeObjectType {
    getOwnAndInheritedFields(): BaseField[];
    [index: string]: any;
}


export class DebuggerSymbolEntry {

    treeViewNode: TreeviewNode<DebuggerSymbolEntry, DebuggerSymbolEntry>;
    children: DebuggerSymbolEntry[] = [];
    oldValue?: any; // old value if value is primitive type
    oldLength?: number; // old length if value is array
    isLocalVariable: boolean = true;
    /** value shown by this entry */
    value?: any;

    static MAXCHILDREN: number = 30;
    static MAXARRAYSECTIONLENGTH: number = 100;

    static quickArrayOutputMaxLength = 100;

    constructor(protected symbolTableSection: SymbolTableSection,
        public readonly parent: DebuggerSymbolEntry | undefined, protected type: BaseType | undefined,
        public identifier: string
    ) {

        this.treeViewNode = new TreeviewNode(symbolTableSection.treeview,
            false, "", undefined,
            this, parent, true
        )

        if (identifier == "this") {
            this.treeViewNode.expandCollapseComponent.setState("expanded");
        }
    }

    /**
     * Java expressions which may lead to the value of this entry, the simplest one first (see JavaVisualizableValues)
     * @param parent expression of the parent entry
     */
    getExpressions(parent: string): string[] {
        return [];
    }

    render(value: any, changeValueFunction?: (newValue) => void) {

        this.value = value;

        if (value == null) {
            // a String variable/field/array element with value null may get a new value in the debugger, too.
            // Type String (class) holds String objects (local variables), type string (primitive) holds
            // js strings (fields, array elements).
            let typeIdentifier = this.type?.identifier;
            let setChangedValue = changeValueFunction && (typeIdentifier == "String" || typeIdentifier == "string") ?
                this.getStringChangeFunction(changeValueFunction, typeIdentifier == "String") : undefined;
            this.setCaption(" = ", "null", "jo_debugger_value", true, false, setChangedValue);
            this.removeChildren();
        } else if (Array.isArray(value)) {
            this.renderArray(value, DebuggerSymbolEntry.quickArrayOutputMaxLength);
        } else if (value instanceof StringClass) {
            // instanceof instead of comparing constructor.name: class names are mangled in production builds
            this.renderStringClass(value, changeValueFunction);
        } else if (typeof value == "object") {
            this.renderObject(<RuntimeObject>value);
        } else {
            this.renderPrimitiveValue(value, changeValueFunction);
        }

    }

    attachNodesToTreeview() {
        this.treeViewNode.attachAfterDetaching();
        this.children.forEach(c => c.attachNodesToTreeview());
    }


    removeChildren() {
        this.children.forEach(child => child.treeViewNode.destroy());
        this.children = [];
    }

    /**
     * @param setChangedValue if given, the value gets editable. It is called with the text the user entered and
     * returns the text to display for the new value, or undefined if the text is no valid value (then the old
     * value is displayed again and the variable keeps it).
     */
    setCaption(delimiter: string, value: string, valuecss: string, pulseIfValueChanged: boolean = true, valueIsClean: boolean = false,
        setChangedValue?: (newValue: string) => string | undefined
    ) {

        if (!valueIsClean) {
            value = value.replaceAll("<", "&lt;")
            value = value.replaceAll(">", "&gt;")
        }

        let cssClass = this.isLocalVariable ? "jo_debugger_localVariableIdentifier" : "jo_debugger_fieldIdentifier";

        try {
            if ((typeof this.oldValue !== 'undefined') && value != this.oldValue && pulseIfValueChanged) {
                valuecss += " jo_debugger_pulse";
            }
        } catch(ex){}

        this.oldValue = value;

        let quote: string = '';
        if (value && typeof value == "string" && value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
            quote = '"';
            value = value.substring(1, value.length - 1);
        }

        let caption = `<span class="${cssClass}">${this.identifier}</span>${delimiter}<span class="${valuecss}">${quote}<span class="jo_valueSpan">${value}</span>${quote}</span>`;
        this.treeViewNode.caption = caption;

        if (setChangedValue) {
            setTimeout(() => {
                
                let valueSpan = <HTMLSpanElement>this.treeViewNode.captionDiv.getElementsByClassName('jo_valueSpan')[0]
                
                jQuery(valueSpan).addClass('jo_valueSpanEditable');

                let oldValue: any = jQuery(valueSpan).text();
                
                let endEditing = function () {
                    jQuery(this).attr('contentEditable', "false");
                    let newValue = jQuery(this).text();
                    if(oldValue != newValue){
                        let displayedValue = setChangedValue(newValue);
                        if(typeof displayedValue == "undefined"){
                            jQuery(this).text(oldValue);    // invalid input
                        } else {
                            jQuery(this).text(displayedValue);
                            oldValue = displayedValue;
                        }
                    }
                };
    
                valueSpan.onfocus = function () {
                    window.setTimeout(function () {
                        var sel, range;
                        if (window.getSelection && document.createRange) {
                            range = document.createRange();
                            range.selectNodeContents(valueSpan);
                            sel = window.getSelection();
                            sel.removeAllRanges();
                            sel.addRange(range);
                        }
                    }, 1);
                };
    
                this.treeViewNode.onClickHandler = () => {
                    jQuery(valueSpan).attr('contentEditable', "true");
                    valueSpan.focus();
                }
    
                jQuery(valueSpan)
                    // .on('click', function (event) {
                    //     jQuery(this).attr('contentEditable', "true");
                    //     jQuery(this)[0].focus();
                    //     // document.execCommand('selectAll', false, null);
                    //     event.preventDefault();
                    // })
                    .on('blur', endEditing)
                    .on('keydown', function (event) {
                        switch (event.key) {
                            case "Enter":
                                endEditing.call(this);
                                event.preventDefault();
                                break;
                            case "Escape":
                                jQuery(this).attr('contentEditable', "false");
                                jQuery(this).text(oldValue);
                                break;
                        }
                    });
            }, 10);

        }

    }

    renderStringClass(value: StringClass, changeValueFunction?: (newValue) => void){
        let setChangedValue = changeValueFunction ? this.getStringChangeFunction(changeValueFunction, true) : undefined;
        this.setCaption(" = ", `"${value.value}"`, "jo_debugger_value", true, false, setChangedValue);
        this.removeChildren();
    }

    /**
     * Change function for strings: null sets the value to null, any other text (optionally enclosed
     * in quotes, so "null" gives the string null) to a new String object (asStringObject == true)
     * or to a js string.
     */
    getStringChangeFunction(changeValueFunction: (newValue) => void, asStringObject: boolean): (text: string) => string {
        return (text: string) => {
            let newValue: StringClass | string | null = null;
            if (text != "null") {
                if (text.startsWith('"')) text = text.substring(1);
                if (text.endsWith('"')) text = text.substring(0, text.length - 1);
                // Strings are immutable and the old object may be referenced elsewhere (other variables,
                // collections, ...), so replace it instead of changing it:
                newValue = asStringObject ? new StringClass(text) : text;
            }
            changeValueFunction(newValue);
            // render again right away, as only non-null values are shown in quotes:
            setTimeout(() => this.render(newValue, changeValueFunction));
            return text;
        }
    }

    renderPrimitiveValue(value: any, changeValueFunction?: (newValue) => void) {
        let setChangedValue: ((text: string) => string | undefined) | undefined;
        if (changeValueFunction) {
            if (typeof value == "string" && this.type?.identifier != "char" && this.type?.identifier != "Char") {
                setChangedValue = this.getStringChangeFunction(changeValueFunction, false);
            } else {
                setChangedValue = (newValue: string) => {
                    let parsed = this.parsePrimitiveValue(newValue, value);
                    if (!parsed) return undefined;
                    changeValueFunction(parsed.value);
                    return this.primitiveValueToString(parsed.value);
                };
            }
        }

        let caption = typeof value == "string" ? `"${value}"` : this.primitiveValueToString(value);
        this.setCaption(" = ", caption, "jo_debugger_value", true, false, setChangedValue);
        this.removeChildren();
    }

    private primitiveValueToString(value: any): string {
        if (typeof value == "boolean" && this.type?.booleanTexts) return this.type.booleanTexts[value ? "true" : "false"];
        return "" + value;
    }

    static integerRanges: { [typeIdentifier: string]: [number, number] } = {
        "byte": [-128, 127],
        "short": [-32768, 32767],
        "int": [-2147483648, 2147483647],
        "Integer": [-2147483648, 2147483647],   // EOS
        "long": [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]  // long values are js numbers
    }

    /**
     * Converts the text the user entered in the debugger into a value of the same type as currentValue,
     * respecting the declared type (int, char, float, ...) of the variable/field/array element.
     * Returns undefined if the text is no valid value of this type.
     */
    parsePrimitiveValue(text: string, currentValue: any): { value: any } | undefined {
        let typeIdentifier = this.type?.identifier;

        switch (typeof currentValue) {
            case "boolean":
                text = text.trim();
                if (text == "true" || text == this.type?.booleanTexts?.true) return { value: true };
                if (text == "false" || text == this.type?.booleanTexts?.false) return { value: false };
                return undefined;
            case "number":
                text = text.trim();
                let range = DebuggerSymbolEntry.integerRanges[typeIdentifier];
                if (range) {
                    if (typeIdentifier == "long") text = text.replace(/[lL]$/, "");
                    if (!/^[+-]?\d+$/.test(text)) return undefined;
                    let n = Number(text);
                    if (n < range[0] || n > range[1]) return undefined;
                    return { value: n == 0 ? 0 : n };    // no -0 in integer variables
                }
                text = text.replace(/[fFdD]$/, "");
                if (text == "") return undefined;   // Number("") is 0
                let d = Number(text);
                if (!Number.isFinite(d)) return undefined;
                return { value: typeIdentifier == "float" ? Math.fround(d) : d };
            case "string":
                // char (strings are handled by getStringChangeFunction): a string of length 1; accept a, 'a' and "a"
                if (text.length == 3 && (text[0] == "'" || text[0] == '"') && text[2] == text[0]) text = text[1];
                return text.length == 1 ? { value: text } : undefined;
        }
        return undefined;
    }


    renderObject(o: RuntimeObject) {
        let type = o.getType();

        if (type.identifier == "String") {
            this.setCaption(" = ", '"' + ("" + o.value) + '"', "jo_debugger_value");
            return;
        }

        if (["Double", "Boolean", "Integer", "Float", "Character"].indexOf(type.identifier) >= 0) {
            this.renderPrimitiveValue(o.value);
            return;
        }

        let typesDiffer: boolean = false;
        if (type != this.type) {
            typesDiffer = true;
            if (type instanceof JavaClass && this.type instanceof ParameterizedClassType && this.type.genericDeclaration == type) {
                typesDiffer = false;
            }
        }

        if (typesDiffer || !this.type) {
            this.type = type;
        }

        if (o["getElements"]) {
            this.renderList(<BaseListType><any>o);
            return;
        }

        let caption: string;
        if (o["_debugOutput"]) {
            caption = o["_debugOutput"]();
        } else {
            caption = ValueRenderer.renderValue(o, DebuggerSymbolEntry.quickArrayOutputMaxLength);
        }

        if (this.identifier == "this") {
            caption = '';
            let style = this.treeViewNode.getMainDiv().style;
            style.borderBottomStyle = "dashed";
            style.borderBottomColor = '#808080';
            style.borderBottomWidth = '1px';
        }

        this.treeViewNode.iconClass = "img_debugger-object";
        this.setCaption(": " + this.type.toString(), " " + caption, "jo_debugger_value");

        if (typesDiffer || this.children.length == 0) {
            this.removeChildren();
            let fields: BaseField[] = type.getOwnAndInheritedFields().filter(f => !f.hiddenWhenDebugging);
            this.treeViewNode.isFolder = fields.length > 0;

            this.treeViewNode.removeAllExpandListeners();
            this.treeViewNode.addExpandListener((state) => {
                if (state == "collapsed") return;
                for (let field of fields) {
                    let fde = new ObjectFieldDebuggerEntry(this.symbolTableSection, this, field);
                    this.children.push(fde);
                }
                this.children.forEach(c => (<ObjectFieldDebuggerEntry>c).fetchValueFromObjectAndRender(o));
            }, true)

            this.treeViewNode.expandCollapseComponent.setState(this.identifier == 'this' ? "expanded" : "collapsed");
        }

        this.children.forEach(c => (<ObjectFieldDebuggerEntry>c).fetchValueFromObjectAndRender(o));
    }

    renderList(value: BaseListType) {
        this.setCaption(": ", this.type!.toString() + "-" + DebM.object(), "jo_debugger_type");
        let elements = value.getElements();
        if (elements.length != this.oldLength) {
            this.removeChildren();
            this.oldLength = elements.length;
            for (let i = 0; i < elements.length; i++) {
                this.children.push(new ListElementDebuggerEntry(
                    this.symbolTableSection, this, i
                ))
            }
            this.treeViewNode.isFolder = elements.length > 0;
        }
        this.children.forEach(c => (<ListElementDebuggerEntry>c).fetchValueFromArrayAndRender(elements));
    }

    renderArray(a: any[], maxLength: number) {
        if (a == null || !this.type) return;

        this.treeViewNode.isFolder = a.length > 0;      // isFolder is a property -> a method gets called where the ExpandCollapseComponent is shown

        // on first opening:
        if (typeof this.oldLength == "undefined") this.treeViewNode.expandCollapseComponent.setState("collapsed");

        let elementtype = (<BaseArrayType><any>this.type).getElementType()
        this.setCaption(": " + elementtype.toString() + "[" + a.length + "] ",
            ValueRenderer.quickArrayOutput(a, DebuggerSymbolEntry.quickArrayOutputMaxLength, this.oldValue, "jo_debugger_pulse"),
            "jo_debugger_value", false, true);

        if (a.length < 10000) {
            this.oldValue = a.slice();
        }

        while ((this.children.length || 0) > a.length) {
            this.children.pop()!.treeViewNode.destroy();
        }

        if (a.length != this.oldLength || this.children.length == 0) {

            let addAndDisplayChildren = () => {

                if (a.length! > DebuggerSymbolEntry.MAXARRAYSECTIONLENGTH) {

                    let subintervalLength = this.getSubintervalLength(a.length);
                    for (let nextIndex = 0; nextIndex < a.length; nextIndex += subintervalLength) {
                        this.children.push(new ArraySectionDebuggerEntry(
                            this.symbolTableSection, this, nextIndex, Math.min(nextIndex + subintervalLength - 1, a.length - 1),
                            elementtype
                        ))
                    }

                } else {
                    for (let i = this.oldLength || 0; i < a.length; i++) {
                        this.children.push(new ArrayElementDebuggerEntry(
                            this.symbolTableSection, this, i,
                            elementtype
                        ))
                    }
                }


                this.oldLength = a.length;
                this.children.forEach(c => (<ArrayElementDebuggerEntry>c).fetchValueFromArrayAndRender(a));
            }

            if (this.treeViewNode.expandCollapseComponent.state == "expanded") {
                addAndDisplayChildren();
            } else {
                this.treeViewNode.removeAllExpandListeners();
                this.treeViewNode.addExpandListener((state) => {
                    addAndDisplayChildren();
                });
            }

        } else {
            this.children.forEach(c => (<ArrayElementDebuggerEntry>c).fetchValueFromArrayAndRender(a));
        }


    }

    getSubintervalLength(intervalLength: number) {
        let digits = Math.trunc(Math.log10(intervalLength));
        let minSubintervalLength = DebuggerSymbolEntry.MAXARRAYSECTIONLENGTH < 100 ? 10 : 100;
        return Math.max(Math.trunc(Math.pow(10, digits - 2)), minSubintervalLength);
    }

}


export class StackElementDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        private symbol: SymbolOnStackframe) {
        super(symbolTableSection, undefined, symbol.getType(), symbol.identifier);

        if (!(this.symbol instanceof SymbolOnStackframe)) {
            this.treeViewNode.getMainDiv().style.display = 'none';
        }
    }

    getExpressions(): string[] {
        return [this.identifier];
    }

    fetchValueFromStackAndRender(stack: any[], stackBase: number, position: IPosition) {

        if (!this.symbol.isDefinedAt(position, stack, stackBase)) {
            this.treeViewNode.getMainDiv().style.display = 'none';
        } else {
            this.treeViewNode.getMainDiv().style.display = '';
            let value = this.symbol.getValue(stack, stackBase);

            this.render(value, (newValue: any) => {
                this.symbol.setValue(stack, stackBase, newValue);
            });
        }



    }

}

/**
 * Variable declared at the outmost scope of the main program, i.e. a field of the main class. The object is taken from
 * the runtime and not from the stack, because the frame may belong to a lambda function inside the main program.
 */
export class MainProgramVariableDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        private field: JavaField) {
        super(symbolTableSection, undefined, field.getType(), field.identifier);

    }

    getExpressions(): string[] {
        // a parameter or local variable may have the same identifier
        return [this.identifier, `this.${this.identifier}`];
    }

    fetchValueAndRender(position: IPosition, interpreter: Interpreter) {

        let notYetDefined: boolean = true;
        let symbolRange = this.field.identifierRange;

        if (symbolRange.endLineNumber < position.lineNumber) {
            notYetDefined = false;
        } else if (symbolRange.endLineNumber == position.lineNumber && symbolRange.endColumn < position.column) {
            notYetDefined = false;
        }

        if (notYetDefined) {
            this.treeViewNode.getMainDiv().style.display = 'none';
        } else {
            this.treeViewNode.getMainDiv().style.display = '';

            let mainObject = (<JavaRuntime>interpreter.languageRuntime).getMainObject(this.field.classEnum.runtimeClass!);

            let value = mainObject[this.field.getInternalName()];

            this.render(value, (newValue: any) => {
                mainObject[this.field.getInternalName()] = newValue;
            });
        }



    }

}

export class ObjectFieldDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        parent: DebuggerSymbolEntry,
        private field: BaseField) {
        super(symbolTableSection, parent, field.getType(), field.identifier);
        this.isLocalVariable = false;
    }

    getExpressions(parent: string): string[] {
        let expressions = [`${parent}.${this.identifier}`];
        // the static type of the parent may be a base class (or Object), or the field is hidden by one of a subclass
        let declaringClass = (<JavaField>this.field).classEnum;
        if (declaringClass) {
            let qualifiedIdentifier = declaringClass.getBinaryName().replaceAll("$", ".");
            for (let identifier of new Set([declaringClass.identifier, qualifiedIdentifier])) {
                expressions.push(`((${identifier}) ${parent}).${this.identifier}`);
            }
        }
        return expressions;
    }

    fetchValueFromObjectAndRender(object: RuntimeObject) {
        let value: any;
        let identifier = this.field.getFieldIndentifier();
        if (this.field.isStatic()) {
            value = object.getType().runtimeClass[identifier];
            this.render(value, (newValue) => { object.getType().runtimeClass[identifier] = newValue });
        } else {
            value = object[identifier];
            this.render(value, (newValue) => { object[identifier] = newValue });
        }
    }

}

export class ArrayElementDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        parent: DebuggerSymbolEntry,
        private index: number,
        elementType: BaseType) {
        super(symbolTableSection, parent, elementType, parent.identifier + '[<span class="jo_debugger_index">' + index + '</span>]');
    }

    getExpressions(parent: string): string[] {
        return [`${parent}[${this.index}]`];
    }

    fetchValueFromArrayAndRender(a: any[]) {
        let value = a[this.index];
        this.render(value, (newValue) => {
            a[this.index] = newValue;
        });
    }

}

export class ArraySectionDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        parent: DebuggerSymbolEntry,
        private indexFrom: number,
        private indexTo: number,
        elementType: BaseType) {
        super(symbolTableSection, parent, elementType, parent.identifier);
        this.setCaption("", "[" + this.indexFrom + " ... " + this.indexTo + "]", "jo_debugger_index");
    }

    fetchValueFromArrayAndRender(a: any[]) {
        this.treeViewNode.isFolder = true;      // isFolder is a property -> a method gets called where the ExpandCollapseComponent is shown

        // on first rendering:
        if (typeof this.oldLength == "undefined") {
            this.treeViewNode.expandCollapseComponent.setState("collapsed");
            this.treeViewNode.removeAllExpandListeners();
            this.oldLength = this.indexTo - this.indexFrom + 1;

            this.treeViewNode.addExpandListener((state) => {
                if (this.oldLength! > DebuggerSymbolEntry.MAXARRAYSECTIONLENGTH) {

                    let subintervalLength = this.getSubintervalLength(this.oldLength!);
                    for (let nextIndex = this.indexFrom; nextIndex <= this.indexTo; nextIndex += subintervalLength) {
                        this.children.push(new ArraySectionDebuggerEntry(
                            this.symbolTableSection, this, nextIndex,
                            Math.min(nextIndex + subintervalLength - 1, this.indexTo),
                            this.type!
                        ))
                    }

                } else {
                    for (let i = this.indexFrom || 0; i <= this.indexTo; i++) {
                        this.children.push(new ArrayElementDebuggerEntry(
                            this.symbolTableSection, this, i,
                            this.type!
                        ))
                    }
                }

                this.children.forEach(c => (<ArrayElementDebuggerEntry>c).fetchValueFromArrayAndRender(a));
            }, true);

            this.children.forEach(c => (<ArrayElementDebuggerEntry>c).fetchValueFromArrayAndRender(a));
        }


        if (a.length != this.oldLength || this.children.length == 0) {

            let addAndDisplayChildren = () => {
            }

            if (this.treeViewNode.expandCollapseComponent.state == "expanded") {
                addAndDisplayChildren();
            } else {
            }

        }

        for(let child of this.children){
            (<ArraySectionDebuggerEntry | ArrayElementDebuggerEntry>child).fetchValueFromArrayAndRender(a);
        }


    }

}

export class ListElementDebuggerEntry extends DebuggerSymbolEntry {

    constructor(symbolTableSection: SymbolTableSection,
        parent: DebuggerSymbolEntry,
        private index: number) {
        super(symbolTableSection, parent, undefined, parent.identifier + '[<span class="jo_debugger_index">' + index + '</span>]');
    }

    getExpressions(parent: string): string[] {
        // getItem: class DynArray (niedersachsen). Queues, stacks, ... have no method for the i-th element.
        return [`${parent}.get(${this.index})`, `((List) ${parent}).get(${this.index})`, `${parent}.getItem(${this.index})`];
    }

    fetchValueFromArrayAndRender(a: any[]) {
        let value = a[this.index];
        this.render(value, (newValue: any) => {
            a[this.index] = newValue;
        });

    }

}