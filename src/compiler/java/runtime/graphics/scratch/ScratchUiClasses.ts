import * as PIXI from "pixi.js";
import type { CallbackParameter } from "../../../../common/interpreter/CallbackParameter";
import { Thread } from "../../../../common/interpreter/Thread";
import { ThreadState } from "../../../../common/interpreter/ThreadState";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { IllegalArgumentExceptionClass } from "../../system/javalang/IllegalArgumentException";
import { StringClass } from "../../system/javalang/ObjectClassStringClass";
import { actionPressed } from "./ScratchActionsState";
import { ScratchColorClass } from "./ScratchColorClass";
import { ScratchDrawingClass, ScratchDrawingSpriteClass } from "./ScratchDrawingClasses";
import { SCRATCH_FONT_FAMILY } from "./ScratchFont";
import { SRC } from "./ScratchLibraryComments";
import { LayerEnum } from "./LayerEnum";
import { setUiFocusHook, UiMouseEvent } from "./ScratchUiHook";
import { ScratchCostumes } from "./ScratchCostumes";
import { ScratchWorkspaceAssets } from "./ScratchWorkspaceAssets";
import { KeyCodeEnum } from "./KeyCodeEnum";
import { getScratchClipboard } from "./ScratchClipboard";

/**
 * The ui extension, mirroring org.openpatch.scratch.ui: Button, Toggle, Slider
 * and Choice are DrawingSprites on the UI layer, drawn here (panel and label)
 * rather than by an interpreted draw hook. The focus logic (ScratchUiFocus
 * below) runs once per batch, right after the actions, as the desktop's
 * UiExtension runs in beforeTick. Learner code — whenPressed, whenChanged —
 * runs on interpreter threads of its own, as event handlers do.
 */

type Rgba = { r: number, g: number, b: number, a: number };

function rgba(c: ScratchColorClass): Rgba {
    return { r: c.r, g: c.g, b: c.b, a: c.a ?? 255 };
}

function mix(a: Rgba, b: Rgba, t: number): Rgba {
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a };
}

function hex(c: Rgba): number {
    return (Math.round(c.r) & 0xff) << 16 | (Math.round(c.g) & 0xff) << 8 | (Math.round(c.b) & 0xff);
}

/** A filled rectangle with rounded corners centred on (x, y), in the drawing's y-down space. */
function rounded(content: PIXI.Container, x: number, y: number, width: number, height: number, radius: number, c: Rgba) {
    const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
    content.addChild(new PIXI.Graphics().roundRect(x - width / 2, -y - height / 2, width, height, r)
        .fill({ color: hex(c), alpha: c.a / 255 }));
}

/** What every widget has: a rounded panel with a label, and the focus. */
export class ScratchWidgetClass extends ScratchDrawingSpriteClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "abstract class Widget extends DrawingSprite", comment: SRC.widgetClassComment },
        { type: "method", signature: "void setLabel(string text)", native: ScratchWidgetClass.prototype._setLabel, comment: SRC.widgetSetLabelComment },
        { type: "method", signature: "string getLabel()", native: ScratchWidgetClass.prototype._getLabel, comment: SRC.widgetGetLabelComment },
        { type: "method", signature: "void setBackgroundColor(Color color)", native: ScratchWidgetClass.prototype._setBackgroundColor, comment: SRC.widgetSetBackgroundColorComment },
        { type: "method", signature: "void setFocusColor(Color color)", native: ScratchWidgetClass.prototype._setFocusColor, comment: SRC.widgetSetFocusColorComment },
        { type: "method", signature: "void setTextColor(Color color)", native: ScratchWidgetClass.prototype._setTextColorWidget, comment: SRC.widgetSetTextColorComment },
        { type: "method", signature: "void focus()", native: ScratchWidgetClass.prototype._focus, comment: SRC.widgetFocusComment },
        { type: "method", signature: "boolean isFocused()", native: ScratchWidgetClass.prototype._isFocused, comment: SRC.widgetIsFocusedComment },
        { type: "method", signature: "void setEnabled(boolean enabled)", native: ScratchWidgetClass.prototype._setEnabled, comment: SRC.widgetSetEnabledComment },
        { type: "method", signature: "boolean isEnabled()", native: ScratchWidgetClass.prototype._isEnabled, comment: SRC.widgetIsEnabledComment },
        { type: "method", signature: "void setPanel(string image, double inset)", native: ScratchWidgetClass.prototype._setPanel, comment: SRC.widgetSetPanelComment },
        { type: "method", signature: "void setPanel(string image, string focusedImage, double inset)", native: ScratchWidgetClass.prototype._setPanel2, comment: SRC.widgetSetPanel2Comment },
        { type: "method", signature: "void setFont(string path)", native: ScratchWidgetClass.prototype._setFontWidget, comment: SRC.widgetSetFontComment },
        { type: "method", signature: "void setTextSize(double size)", native: ScratchWidgetClass.prototype._setTextSizeWidget, comment: SRC.widgetSetTextSizeComment },
    ];
    static type: NonPrimitiveType;

    label = "";
    enabled = true;
    background: Rgba = { r: 32, g: 36, b: 52, a: 230 };
    focusColor: Rgba = { r: 255, g: 196, b: 64, a: 255 };
    textColor: Rgba = { r: 255, g: 255, b: 255, a: 255 };
    /** The nine-slice pictures of the panel (setPanel), or none: a rounded colour panel. */
    panel?: string;
    focusedPanel?: string;
    panelInset = 0;
    font?: string;
    textSize = 14;

    /** Called from each widget's constructor once DrawingSprite's has run. */
    initWidget(text: string, width: number, height: number) {
        this.label = text ?? "";
        this._setLayer(LayerEnum.values.find(l => l.name === "UI")!);
        this._setWidth(width);
        this._setHeight(height);
    }

    _setLabel(text: string) { this.label = text ?? ""; }
    _getLabel(): string { return this.label; }
    _setBackgroundColor(c: ScratchColorClass) { if (c) this.background = rgba(c); }
    _setFocusColor(c: ScratchColorClass) { if (c) this.focusColor = rgba(c); }
    _setTextColorWidget(c: ScratchColorClass) { if (c) this.textColor = rgba(c); }
    _focus() { focusOf(this.stage).focused = this; }
    _isFocused(): boolean { return !!this.stage && focusOf(this.stage).focused === this; }
    _setPanel(image: string, inset: number) { this._setPanel2(image, image, inset); }
    _setPanel2(image: string, focusedImage: string, inset: number) {
        if (!image) { this.panel = this.focusedPanel = undefined; return; }
        this.panel = image;
        this.focusedPanel = focusedImage || image;
        this.panelInset = Math.max(0, inset);
        // drawn once loaded; a colour panel until then
        for (const path of new Set([this.panel, this.focusedPanel])) {
            ScratchCostumes.loadTexture(path).catch(e => console.warn(`Scratch: could not load panel '${path}'`, e));
        }
    }
    _setFontWidget(path: string) { this.font = path || undefined; }
    _setTextSizeWidget(size: number) { if (size > 0) this.textSize = size; }
    textStyle(): PIXI.TextStyleOptions {
        const family = this.font ? (ScratchWorkspaceAssets.getFontFamily(this.font) ?? this.font) : SCRATCH_FONT_FAMILY;
        return { fontFamily: family, fontSize: this.textSize, fill: hex(this.textColor) };
    }
    _setEnabled(enabled: boolean) { this.enabled = enabled; }
    _isEnabled(): boolean { return this.enabled; }

    // what subclasses do; `t` runs learner code
    accept(_run: LearnerRunner) { }
    step(_direction: number, _run: LearnerRunner): boolean { return false; }
    pressAt(_x: number, run: LearnerRunner) { this.accept(run); }
    dragTo(_x: number, _run: LearnerRunner) { }
    /** The mouse button that pressed this widget went up (upstream's Widget.released). */
    released(_run: LearnerRunner) { }
    /** Whether the keys belong to this widget now: the arrows and accept do not move the focus. */
    holdsKeyboard(): boolean { return false; }
    /** The mouse pressed somewhere else while this widget had the focus. */
    pressedElsewhere(_run: LearnerRunner) { }
    /** The label's colour, and how visible it is. */
    labelColor(): Rgba { return this.textColor; }
    labelText(): string { return this.label; }
    labelOffset(): number { return 0; }
    labelLeft(): boolean { return false; }
    drawContent(_content: PIXI.Container, _w: number, _h: number, _accent: Rgba) { }

    contains(x: number, y: number): boolean {
        return Math.abs(x - this._getX()) <= this._getSpriteWidth() / 2
            && Math.abs(y - this._getY()) <= this._getSpriteHeight() / 2;
    }

    _mj$draw$void$Drawing(_t: Thread, callback: CallbackParameter, drawing: ScratchDrawingClass): void {
        const content = drawing.content;
        const w = this._getSpriteWidth(), h = this._getSpriteHeight();
        const focus = this.stage ? focusOf(this.stage) : undefined;
        const focused = focus?.focused === this;
        if (focused && focus!.visible) {
            rounded(content, 0, 0, w + 8, h + 8, Math.min(12, (h + 8) / 2), this.focusColor);
        }
        const image = this.panel && ScratchCostumes.getTexture(focused ? this.focusedPanel! : this.panel);
        if (image) {
            const edge = Math.max(0, Math.min(this.panelInset, image.width / 2, image.height / 2, w / 2, h / 2));
            const nine = new PIXI.NineSliceSprite({ texture: image, leftWidth: edge, rightWidth: edge, topHeight: edge, bottomHeight: edge });
            nine.width = w;
            nine.height = h;
            nine.position.set(-w / 2, -h / 2);
            content.addChild(nine);
            // the same picture when focused gets lighter; a disabled one fades
            if (!this.enabled) rounded(content, 0, 0, w, h, Math.min(8, h / 2), { r: 255, g: 255, b: 255, a: 110 });
            else if (focused && this.focusedPanel === this.panel) rounded(content, 0, 0, w, h, Math.min(8, h / 2), { r: 255, g: 255, b: 255, a: 50 });
        } else {
            let panel = focused ? mix(this.background, this.focusColor, 0.3) : this.background;
            if (!this.enabled) panel = { ...panel, a: panel.a * 0.5 };
            rounded(content, 0, 0, w, h, Math.min(8, h / 2), panel);
        }
        this.drawContent(content, w, h, this.focusColor);
        const color = this.labelColor();
        const text = new PIXI.Text({ text: this.labelText(), style: { ...this.textStyle(), fill: hex(color) } });
        text.alpha = this.enabled ? color.a / 255 : 0.5;
        text.anchor.set(this.labelLeft() ? 0 : 0.5, 0.5);
        text.position.set(this.labelOffset(), 0);
        content.addChild(text);
        callback?.();
    }
}

/** Runs a learner method on an interpreter thread of its own. */
export type LearnerRunner = (name: string, call: (t: Thread) => void) => void;

export class ScratchButtonClass extends ScratchWidgetClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "class Button extends Widget", comment: SRC.buttonClassComment },
        { type: "method", signature: "Button(string text)", java: ScratchButtonClass.prototype._cj$_constructor_$Button$string, comment: SRC.buttonConstructorComment },
        { type: "method", signature: "void whenPressed()", java: ScratchButtonClass.prototype._mj$whenPressed$void$, comment: SRC.buttonWhenPressedComment },
    ];
    static type: NonPrimitiveType;

    _cj$_constructor_$Button$string(t: Thread, callback: CallbackParameter, text: string) {
        this._cj$_constructor_$DrawingSprite$(t, () => { this.initWidget(text, 200, 40); callback?.(); });
    }
    _mj$whenPressed$void$(_t: Thread, callback: CallbackParameter) { callback?.(); }
    accept(run: LearnerRunner) { run("scratch whenPressed", t => this._mj$whenPressed$void$(t, undefined)); }
}

export class ScratchToggleClass extends ScratchWidgetClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "class Toggle extends Widget", comment: SRC.toggleClassComment },
        { type: "method", signature: "Toggle(string text, boolean on)", java: ScratchToggleClass.prototype._cj$_constructor_$Toggle$string$boolean, comment: SRC.toggleConstructorComment },
        { type: "method", signature: "void whenChanged(boolean on)", java: ScratchToggleClass.prototype._mj$whenChanged$void$boolean, comment: SRC.toggleWhenChangedComment },
        { type: "method", signature: "boolean isOn()", native: ScratchToggleClass.prototype._isOn, comment: SRC.toggleIsOnComment },
        { type: "method", signature: "void setOn(boolean on)", native: ScratchToggleClass.prototype._setOn, comment: SRC.toggleSetOnComment },
    ];
    static type: NonPrimitiveType;
    on = false;

    _cj$_constructor_$Toggle$string$boolean(t: Thread, callback: CallbackParameter, text: string, on: boolean) {
        this._cj$_constructor_$DrawingSprite$(t, () => { this.initWidget(text, 300, 40); this.on = on; callback?.(); });
    }
    _mj$whenChanged$void$boolean(_t: Thread, callback: CallbackParameter, _on: boolean) { callback?.(); }
    _isOn(): boolean { return this.on; }
    _setOn(on: boolean) { this.on = on; }
    accept(run: LearnerRunner) {
        this.on = !this.on;
        const on = this.on;
        run("scratch whenChanged", t => this._mj$whenChanged$void$boolean(t, undefined, on));
    }
    drawContent(content: PIXI.Container, w: number, h: number, accent: Rgba) {
        const box = h * 0.55, x = w / 2 - box / 2 - 12;
        rounded(content, x, 0, box, box, 4, { r: 255, g: 255, b: 255, a: 220 });
        if (this.on) rounded(content, x, 0, box * 0.6, box * 0.6, 3, accent);
    }
}

export class ScratchSliderClass extends ScratchWidgetClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "class Slider extends Widget", comment: SRC.sliderClassComment },
        { type: "method", signature: "Slider(string text, double min, double max, double value)", java: ScratchSliderClass.prototype._cj$_constructor_$Slider$string$double$double$double, comment: SRC.sliderConstructorComment },
        { type: "method", signature: "void whenChanged(double value)", java: ScratchSliderClass.prototype._mj$whenChanged$void$double, comment: SRC.sliderWhenChangedComment },
        { type: "method", signature: "double getValue()", native: ScratchSliderClass.prototype._getValue, comment: SRC.sliderGetValueComment },
        { type: "method", signature: "void setValue(double value)", native: ScratchSliderClass.prototype._setValue, comment: SRC.sliderSetValueComment },
        { type: "method", signature: "void setStep(double step)", native: ScratchSliderClass.prototype._setStep, comment: SRC.sliderSetStepComment },
        { type: "method", signature: "double getStep()", native: ScratchSliderClass.prototype._getStep, comment: SRC.sliderGetStepComment },
        { type: "method", signature: "void whenChangeFinished(double value)", java: ScratchSliderClass.prototype._mj$whenChangeFinished$void$double, comment: SRC.sliderWhenChangeFinishedComment },
    ];
    static type: NonPrimitiveType;
    min = 0; max = 100; value = 0; stepSize = 5;

    _cj$_constructor_$Slider$string$double$double$double(t: Thread, callback: CallbackParameter, text: string, min: number, max: number, value: number) {
        this._cj$_constructor_$DrawingSprite$(t, () => {
            this.initWidget(text, 300, 40);
            this.min = Math.min(min, max); this.max = Math.max(min, max);
            this.stepSize = (this.max - this.min) / 20;
            this.value = this.clamp(value);
            callback?.();
        });
    }
    _mj$whenChanged$void$double(_t: Thread, callback: CallbackParameter, _value: number) { callback?.(); }
    _mj$whenChangeFinished$void$double(_t: Thread, callback: CallbackParameter, _value: number) { callback?.(); }
    /** The player is done changing the value: after a keyboard step, or when the mouse lets go. */
    private finished(run: LearnerRunner) {
        const value = this.value;
        run("scratch whenChangeFinished", t => this._mj$whenChangeFinished$void$double(t, undefined, value));
    }
    released(run: LearnerRunner) { this.finished(run); }
    _getValue(): number { return this.value; }
    _setValue(value: number) { this.value = this.clamp(value); }
    _setStep(step: number) { this.stepSize = Math.max(0, step); }
    _getStep(): number { return this.stepSize; }
    private clamp(v: number) { return Math.max(this.min, Math.min(this.max, v)); }
    private change(to: number, run: LearnerRunner) {
        let snapped = this.stepSize > 0 ? this.min + Math.round((to - this.min) / this.stepSize) * this.stepSize : to;
        snapped = this.clamp(snapped);
        if (snapped !== this.value) {
            this.value = snapped;
            run("scratch whenChanged", t => this._mj$whenChanged$void$double(t, undefined, snapped));
        }
    }
    accept(_run: LearnerRunner) { }
    step(direction: number, run: LearnerRunner): boolean {
        this.change(this.value + direction * (this.stepSize > 0 ? this.stepSize : (this.max - this.min) / 20), run);
        this.finished(run);
        return true;
    }
    private barLeft() { return this._getX() + 4; }
    private barRight() { return this._getX() + this._getSpriteWidth() / 2 - 16; }
    pressAt(x: number, run: LearnerRunner) { if (x >= this.barLeft() - 8) this.dragTo(x, run); }
    dragTo(x: number, run: LearnerRunner) {
        const t = (x - this.barLeft()) / (this.barRight() - this.barLeft());
        this.change(this.min + Math.max(0, Math.min(1, t)) * (this.max - this.min), run);
    }
    labelText(): string {
        const shown = Math.round(this.value * 100) / 100;
        return this.label + ": " + (Number.isInteger(shown) ? String(shown) : String(shown));
    }
    labelOffset(): number { return -this._getSpriteWidth() / 2 + 14; }
    labelLeft(): boolean { return true; }
    drawContent(content: PIXI.Container, w: number, _h: number, accent: Rgba) {
        const left = 4, right = w / 2 - 16, track = 6;
        const t = this.max > this.min ? (this.value - this.min) / (this.max - this.min) : 0;
        const knob = left + t * (right - left);
        rounded(content, (left + right) / 2, 0, right - left, track, track / 2, { r: 255, g: 255, b: 255, a: 90 });
        if (knob > left) rounded(content, (left + knob) / 2, 0, knob - left, track, track / 2, accent);
        rounded(content, knob, 0, 16, 16, 8, { r: 255, g: 255, b: 255, a: 255 });
    }
}

export class ScratchChoiceClass extends ScratchWidgetClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "class Choice extends Widget", comment: SRC.choiceClassComment },
        { type: "method", signature: "Choice(string text, string... options)", java: ScratchChoiceClass.prototype._cj$_constructor_$Choice$string$string_I, comment: SRC.choiceConstructorComment },
        { type: "method", signature: "void whenChanged(String option)", java: ScratchChoiceClass.prototype._mj$whenChanged$void$String, comment: SRC.choiceWhenChangedComment },
        { type: "method", signature: "string getSelected()", native: ScratchChoiceClass.prototype._getSelected, comment: SRC.choiceGetSelectedComment },
        { type: "method", signature: "int getIndex()", native: ScratchChoiceClass.prototype._getIndex, comment: SRC.choiceGetIndexComment },
        { type: "method", signature: "void setSelected(string option)", native: ScratchChoiceClass.prototype._setSelected, comment: SRC.choiceSetSelectedComment },
    ];
    static type: NonPrimitiveType;
    options: string[] = [];
    index = 0;

    _cj$_constructor_$Choice$string$string_I(t: Thread, callback: CallbackParameter, text: string, options: (string | StringClass)[]) {
        const list = (options ?? []).map(o => o instanceof StringClass ? o.value : String(o));
        if (list.length === 0) {
            throw new IllegalArgumentExceptionClass('A Choice needs at least one option, e.g. new Choice("Level", "Easy", "Hard").');
        }
        this._cj$_constructor_$DrawingSprite$(t, () => { this.initWidget(text, 300, 40); this.options = list; callback?.(); });
    }
    _mj$whenChanged$void$String(_t: Thread, callback: CallbackParameter, _option: StringClass) { callback?.(); }
    _getSelected(): string { return this.options[this.index]; }
    _getIndex(): number { return this.index; }
    _setSelected(option: string) { const i = this.options.indexOf(option); if (i >= 0) this.index = i; }
    accept(run: LearnerRunner) { this.step(1, run); }
    step(direction: number, run: LearnerRunner): boolean {
        if (this.options.length > 1) {
            this.index = ((this.index + direction) % this.options.length + this.options.length) % this.options.length;
            const option = new StringClass(this.options[this.index]);
            run("scratch whenChanged", t => this._mj$whenChanged$void$String(t, undefined, option));
        }
        return true;
    }
    labelText(): string { return this.label + ":  < " + this.options[this.index] + " >"; }
}

/** Upstream's TextField.PADDING: the space between the panel's left edge and the words. */
const FIELD_PADDING = 14;

/**
 * org.openpatch.scratch.ui.TextField: one line the player types into. Clicking it or
 * accepting it starts the typing; Enter submits, Escape gives back what was there, a
 * click elsewhere submits. While it is typed into, it holds the keyboard.
 */
export class ScratchTextFieldClass extends ScratchWidgetClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch.ui", signature: "class TextField extends Widget", comment: SRC.textFieldClassComment },
        { type: "method", signature: "TextField(string placeholder)", java: ScratchTextFieldClass.prototype._cj$_constructor_$TextField$string, comment: SRC.textFieldConstructorComment },
        { type: "method", signature: "void whenChanged(String text)", java: ScratchTextFieldClass.prototype._mj$whenChanged$void$String, comment: SRC.textFieldWhenChangedComment },
        { type: "method", signature: "void whenSubmitted(String text)", java: ScratchTextFieldClass.prototype._mj$whenSubmitted$void$String, comment: SRC.textFieldWhenSubmittedComment },
        { type: "method", signature: "string getValue()", native: ScratchTextFieldClass.prototype._getValue, comment: SRC.textFieldGetValueComment },
        { type: "method", signature: "void setValue(string text)", native: ScratchTextFieldClass.prototype._setValue, comment: SRC.textFieldSetValueComment },
        { type: "method", signature: "void setMaxLength(int maxLength)", native: ScratchTextFieldClass.prototype._setMaxLength, comment: SRC.textFieldSetMaxLengthComment },
        { type: "method", signature: "int getMaxLength()", native: ScratchTextFieldClass.prototype._getMaxLength, comment: SRC.textFieldGetMaxLengthComment },
        { type: "method", signature: "boolean isEditing()", native: ScratchTextFieldClass.prototype._isEditing, comment: SRC.textFieldIsEditingComment },
        { type: "method", signature: "void startEditing()", native: ScratchTextFieldClass.prototype._startEditing, comment: SRC.textFieldStartEditingComment },
        { type: "method", signature: "void stopEditing()", native: ScratchTextFieldClass.prototype._stopEditing, comment: SRC.textFieldStopEditingComment },
    ];
    static type: NonPrimitiveType;
    value = "";
    private before = "";
    private maxLength = 100;
    private editing = false;
    private blink = 0;
    /** Runs learner code; set by the focus each batch, so typing can call whenChanged. */
    private runner?: LearnerRunner;

    _cj$_constructor_$TextField$string(t: Thread, callback: CallbackParameter, placeholder: string) {
        this._cj$_constructor_$DrawingSprite$(t, () => { this.initWidget(placeholder, 300, 40); callback?.(); });
    }
    _mj$whenChanged$void$String(_t: Thread, callback: CallbackParameter, _text: StringClass) { callback?.(); }
    _mj$whenSubmitted$void$String(_t: Thread, callback: CallbackParameter, _text: StringClass) { callback?.(); }

    _getValue(): string { return this.value; }
    _setValue(text: string) { this.value = this.cut(text ?? ""); }
    _setMaxLength(maxLength: number) { this.maxLength = Math.max(0, maxLength); this.value = this.cut(this.value); }
    _getMaxLength(): number { return this.maxLength; }
    _isEditing(): boolean { return this.editing; }

    private run(): LearnerRunner {
        const interpreter = (this.world as any)?.interpreter;
        return this.runner ?? (interpreter ? interpreterRunner(interpreter) : () => { });
    }
    private changed() {
        const text = new StringClass(this.value);
        this.run()("scratch whenChanged", t => this._mj$whenChanged$void$String(t, undefined, text));
    }

    _startEditing() {
        if (this.editing || !this.enabled) return;
        this.editing = true;
        this.before = this.value;
        this.blink = 0;
        this._focus();
    }
    _stopEditing() {
        if (!this.editing) return;
        this.editing = false;
        const text = new StringClass(this.value);
        this.run()("scratch whenSubmitted", t => this._mj$whenSubmitted$void$String(t, undefined, text));
    }

    /** One line, at most maxLength characters (code points, as upstream). */
    private cut(text: string): string {
        const line = [...text.replace(/\r/g, "").replace(/\n/g, " ")];
        return line.length <= this.maxLength ? line.join("") : line.slice(0, this.maxLength).join("");
    }
    private type(text: string) {
        const next = this.cut(this.value + text);
        if (next !== this.value) {
            this.value = next;
            this.blink = 0;
            this.changed();
        }
    }

    _mj$whenCharacterTyped$void$String(t: Thread, callback: CallbackParameter, character: StringClass) {
        if (this.editing && this._isVisibleScratch() && this.enabled) this.type(character?.value ?? "");
        callback?.();
    }

    _mj$whenKeyPressed$void$KeyCode(t: Thread, callback: CallbackParameter, key: KeyCodeEnum) {
        if (this.editing && key) {
            switch (key.name) {
                case "ENTER": this._stopEditing(); break;
                case "ESCAPE":
                    this.editing = false;
                    if (this.value !== this.before) { this.value = this.before; this.changed(); }
                    break;
                case "BACKSPACE":
                    if (this.value) {
                        this.value = [...this.value].slice(0, -1).join("");
                        this.blink = 0;
                        this.changed();
                    }
                    break;
                case "V": {
                    const ctrl = KeyCodeEnum.values.find(k => k.name === "CTRL");
                    if (ctrl && this._isKeyPressed(ctrl)) {
                        const pasted = getScratchClipboard();
                        if (pasted) this.type(pasted.split(/\r?\n/)[0]);
                    }
                    break;
                }
            }
        }
        callback?.();
    }

    accept(run: LearnerRunner) { this.runner = run; this._startEditing(); }
    pressAt(_x: number, run: LearnerRunner) { this.accept(run); }
    holdsKeyboard(): boolean { return this.editing; }
    pressedElsewhere(run: LearnerRunner) { this.runner = run; this._stopEditing(); }

    labelText(): string {
        this.blink++;
        if (!this.editing && !this.value) return this.label;
        const caret = this.editing && this.blink % 60 < 30 ? "|" : "";
        // the end of the text, as much as fits: what is typed stays in view
        const room = this._getSpriteWidth() - 2 * FIELD_PADDING;
        const style = new PIXI.TextStyle(this.textStyle());
        let shown = [...this.value];
        while (shown.length > 0 && PIXI.CanvasTextMetrics.measureText(shown.join("") + "|", style).width > room) shown = shown.slice(1);
        return shown.join("") + caret;
    }
    labelOffset(): number { return -this._getSpriteWidth() / 2 + FIELD_PADDING; }
    labelLeft(): boolean { return true; }
    /** the placeholder, faded */
    labelColor(): Rgba { return !this.editing && !this.value ? { r: 255, g: 255, b: 255, a: 120 } : this.textColor; }
    drawContent(content: PIXI.Container, w: number, h: number, accent: Rgba) {
        // a line under the text while it is typed into
        if (this.editing) rounded(content, 0, -h / 2 + 6, w - 2 * FIELD_PADDING, 2, 0, accent);
    }
}

// ---- the focus, as the desktop's Focus ----

export const REPEAT_AFTER = 24;
export const REPEAT_EVERY = 6;
const DIRECTIONS = ["ui_up", "ui_down", "ui_left", "ui_right"];
const VECTORS = [[0, 1], [0, -1], [-1, 0], [1, 0]];


class UiFocus {
    focused?: ScratchWidgetClass;
    visible = false;
    dragging?: ScratchWidgetClass;
    held = [0, 0, 0, 0];
    acceptHeld = false;
}

const focuses = new WeakMap<object, UiFocus>();

export function focusOf(stage: object): UiFocus {
    let focus = focuses.get(stage);
    if (!focus) { focus = new UiFocus(); focuses.set(stage, focus); }
    return focus;
}

function widgetsOf(stage: any): ScratchWidgetClass[] {
    return ((stage?.sprites ?? []) as any[]).filter(s => s instanceof ScratchWidgetClass && s.stage === stage
        && s._isVisibleScratch() && s.enabled);
}

function at(widgets: ScratchWidgetClass[], x: number, y: number): ScratchWidgetClass | undefined {
    let hit: ScratchWidgetClass | undefined;
    for (const w of widgets) if (w.contains(x, y)) hit = w;
    return hit;
}

function first(widgets: ScratchWidgetClass[]): ScratchWidgetClass | undefined {
    let best: ScratchWidgetClass | undefined;
    for (const w of widgets) {
        if (!best || w._getY() > best._getY() + 1 || Math.abs(w._getY() - best._getY()) <= 1 && w._getX() < best._getX()) best = w;
    }
    return best;
}

function nearest(widgets: ScratchWidgetClass[], from: ScratchWidgetClass, dx: number, dy: number): ScratchWidgetClass | undefined {
    let best: ScratchWidgetClass | undefined, bestScore = Infinity;
    let wrap: ScratchWidgetClass | undefined, wrapScore = Infinity;
    for (const w of widgets) {
        if (w === from) continue;
        const ax = w._getX() - from._getX(), ay = w._getY() - from._getY();
        const ahead = ax * dx + ay * dy, side = Math.abs(ax * dy - ay * dx);
        const score = ahead + 2 * side;
        if (ahead > 1 && score < bestScore) { bestScore = score; best = w; }
        else if (ahead < -1 && score < wrapScore) { wrapScore = score; wrap = w; }
    }
    return best ?? wrap;
}

/** One batch on the stage on screen: the mouse, then the ui actions. */
export function updateUiFocus(stage: object, mice: UiMouseEvent[], run: LearnerRunner) {
    const focus = focusOf(stage);
    const usable = widgetsOf(stage);
    if (focus.focused && !usable.includes(focus.focused)) focus.focused = undefined;
    if (focus.dragging && !usable.includes(focus.dragging)) focus.dragging = undefined;

    for (const event of mice) {
        const under = at(usable, event.x, event.y);
        if (event.kind === "move") {
            if (focus.dragging) focus.dragging.dragTo(event.x, run);
            // hovering does not take the focus from a widget the player types into
            else if (under && !focus.focused?.holdsKeyboard()) { focus.focused = under; focus.visible = false; }
        } else if (event.kind === "press") {
            if (focus.focused && focus.focused !== under) focus.focused.pressedElsewhere(run);
            if (under) {
                focus.focused = under;
                focus.visible = false;
                focus.dragging = under instanceof ScratchSliderClass ? under : undefined;
                under.pressAt(event.x, run);
            }
        } else {
            focus.dragging?.released(run);
            focus.dragging = undefined;
        }
    }

    if (focus.focused?.holdsKeyboard()) {
        // the keys type: held arrows and accept do not fire when the typing ends
        focus.held.fill(1);
        focus.acceptHeld = true;
        return;
    }

    DIRECTIONS.forEach((action, d) => {
        if (!actionPressed(action)) { focus.held[d] = 0; return; }
        const ticks = ++focus.held[d];
        const fires = ticks === 1 || ticks > REPEAT_AFTER && (ticks - REPEAT_AFTER) % REPEAT_EVERY === 0;
        if (!fires || usable.length === 0) return;
        focus.visible = true;
        if (!focus.focused) { focus.focused = first(usable); return; }
        const [dx, dy] = VECTORS[d];
        if (dx !== 0 && focus.focused.step(dx, run)) return;
        const next = nearest(usable, focus.focused, dx, dy);
        if (next) focus.focused = next;
    });

    const accept = actionPressed("ui_accept");
    if (accept && !focus.acceptHeld && usable.length > 0) {
        focus.visible = true;
        if (!focus.focused) focus.focused = first(usable);
        else focus.focused.accept(run);
    }
    focus.acceptHeld = accept;
}

/** A learner runner on the interpreter's scheduler: each call gets a thread, as event handlers do. */
export function interpreterRunner(interpreter: any): LearnerRunner {
    return (name, call) => {
        const t = interpreter.scheduler.createThread(name);
        call(t);
        t.state = ThreadState.running;
    };
}

setUiFocusHook((stage, mice, interpreter) => updateUiFocus(stage, mice, interpreterRunner(interpreter)));
