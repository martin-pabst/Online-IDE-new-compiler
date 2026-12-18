import { CallbackParameter } from "../../../../common/interpreter/CallbackParameter";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ArrayListClass } from "../../system/collections/ArrayListClass";
import { ObjectClass } from "../../system/javalang/ObjectClassStringClass";
import { LayerEnum } from "./LayerEnum";
import { SRC } from "./ScratchLibraryComments";
import type { ScratchSpriteClass } from "./ScratchSpriteClass";
import type { ScratchTextClass } from "./ScratchTextClass";

/** What a group needs from a stage: adding and removing its members, as Stage.add/remove. */
type GroupStage = {
    _mj$add$void$Sprite(t: Thread, callback: CallbackParameter, sprite: ScratchSpriteClass): void;
    _mj$add$void$Text(t: Thread, callback: CallbackParameter, text: ScratchTextClass): void;
    _mj$remove$void$Sprite(t: Thread, callback: CallbackParameter, sprite: ScratchSpriteClass): void;
    _removeText(text: ScratchTextClass): void;
};

/** Runs the steps one after the other, each calling the next when it is done, then `callback`. */
function chain(steps: ((next: () => void) => void)[], callback: CallbackParameter) {
    let index = 0;
    const next = () => {
        const step = steps[index++];
        if (step) step(next);
        else callback?.();
    };
    next();
}

/**
 * org.openpatch.scratch.Group: sprites, texts and other groups that move, show, hide and
 * change layer together - a panel with its labels, a ship of several parts. Adding the
 * group to a stage adds everything in it; what is added later goes onto that stage too.
 * Each member keeps its own position, the group moves them all by the same amount.
 */
export class ScratchGroupClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch", signature: "class Group extends Object", comment: SRC.groupClassComment },
        { type: "method", signature: "Group()", native: ScratchGroupClass.prototype._c0, comment: SRC.groupConstructorComment },
        { type: "method", signature: "Group(double x, double y)", native: ScratchGroupClass.prototype._c2, comment: SRC.groupConstructor2Comment },
        { type: "method", signature: "void add(Sprite sprite)", java: ScratchGroupClass.prototype._mj$add$void$Sprite, comment: SRC.groupAddComment },
        { type: "method", signature: "void add(Sprite sprite, double dx, double dy)", java: ScratchGroupClass.prototype._mj$add$void$Sprite$double$double, comment: SRC.groupAdd2Comment },
        { type: "method", signature: "void add(Text text)", java: ScratchGroupClass.prototype._mj$add$void$Text, comment: SRC.groupAdd3Comment },
        { type: "method", signature: "void add(Text text, double dx, double dy)", java: ScratchGroupClass.prototype._mj$add$void$Text$double$double, comment: SRC.groupAdd4Comment },
        { type: "method", signature: "void add(Group group)", java: ScratchGroupClass.prototype._mj$add$void$Group, comment: SRC.groupAdd5Comment },
        { type: "method", signature: "void remove(Sprite sprite)", java: ScratchGroupClass.prototype._mj$remove$void$Sprite, comment: SRC.groupRemoveComment },
        { type: "method", signature: "void remove(Text text)", native: ScratchGroupClass.prototype._removeText, comment: SRC.groupRemove2Comment },
        { type: "method", signature: "void remove()", java: ScratchGroupClass.prototype._mj$remove$void$, comment: SRC.groupRemove3Comment },
        { type: "method", signature: "Stage getStage()", native: ScratchGroupClass.prototype._getStage, comment: SRC.groupGetStageComment },
        { type: "method", signature: "java.util.List<Sprite> getSprites()", java: ScratchGroupClass.prototype._mj$getSprites$List$, comment: SRC.groupGetSpritesComment },
        { type: "method", signature: "java.util.List<Text> getTexts()", java: ScratchGroupClass.prototype._mj$getTexts$List$, comment: SRC.groupGetTextsComment },
        { type: "method", signature: "void setPosition(double x, double y)", native: ScratchGroupClass.prototype._setPosition, comment: SRC.groupSetPositionComment },
        { type: "method", signature: "void changePosition(double dx, double dy)", native: ScratchGroupClass.prototype._changePosition, comment: SRC.groupChangePositionComment },
        { type: "method", signature: "void setX(double x)", native: ScratchGroupClass.prototype._setX, comment: SRC.groupSetXComment },
        { type: "method", signature: "void setY(double y)", native: ScratchGroupClass.prototype._setY, comment: SRC.groupSetYComment },
        { type: "method", signature: "double getX()", native: ScratchGroupClass.prototype._getX, comment: SRC.groupGetXComment },
        { type: "method", signature: "double getY()", native: ScratchGroupClass.prototype._getY, comment: SRC.groupGetYComment },
        { type: "method", signature: "void show()", native: ScratchGroupClass.prototype._show, comment: SRC.groupShowComment },
        { type: "method", signature: "void hide()", native: ScratchGroupClass.prototype._hide, comment: SRC.groupHideComment },
        { type: "method", signature: "boolean isVisible()", native: ScratchGroupClass.prototype._isVisible, comment: SRC.groupIsVisibleComment },
        { type: "method", signature: "void setLayer(Layer layer)", native: ScratchGroupClass.prototype._setLayer, comment: SRC.groupSetLayerComment },
        { type: "method", signature: "void goToFrontLayer()", native: ScratchGroupClass.prototype._goToFrontLayer, comment: SRC.groupGoToFrontLayerComment },
        { type: "method", signature: "boolean contains(double x, double y)", native: ScratchGroupClass.prototype._contains, comment: SRC.groupContainsComment },
    ];
    static type: NonPrimitiveType;

    private sprites: ScratchSpriteClass[] = [];
    private texts: ScratchTextClass[] = [];
    private groups: ScratchGroupClass[] = [];
    stage?: GroupStage;
    private gx = 0;
    private gy = 0;
    private visible = true;

    _c0() { return this; }
    _c2(x: number, y: number) { this.gx = x; this.gy = y; return this; }

    _mj$add$void$Sprite(t: Thread, callback: CallbackParameter, sprite: ScratchSpriteClass) {
        if (!sprite || this.sprites.includes(sprite)) { callback?.(); return; }
        this.sprites.push(sprite);
        const done = () => { if (!this.visible) sprite._hide(); callback?.(); };
        if (this.stage) this.stage._mj$add$void$Sprite(t, done, sprite);
        else done();
    }
    _mj$add$void$Sprite$double$double(t: Thread, callback: CallbackParameter, sprite: ScratchSpriteClass, dx: number, dy: number) {
        sprite?._setPosition(this.gx + dx, this.gy + dy);
        this._mj$add$void$Sprite(t, callback, sprite);
    }
    _mj$add$void$Text(t: Thread, callback: CallbackParameter, text: ScratchTextClass) {
        if (!text || this.texts.includes(text)) { callback?.(); return; }
        this.texts.push(text);
        const done = () => { if (!this.visible) text._hide(); callback?.(); };
        if (this.stage) this.stage._mj$add$void$Text(t, done, text);
        else done();
    }
    _mj$add$void$Text$double$double(t: Thread, callback: CallbackParameter, text: ScratchTextClass, dx: number, dy: number) {
        text?._setPosition(this.gx + dx, this.gy + dy);
        this._mj$add$void$Text(t, callback, text);
    }
    _mj$add$void$Group(t: Thread, callback: CallbackParameter, group: ScratchGroupClass) {
        if (!group || group === this || this.groups.includes(group)) { callback?.(); return; }
        this.groups.push(group);
        const done = () => { if (!this.visible) group._hide(); callback?.(); };
        if (this.stage) ScratchGroupClass.addTo(t, done, this.stage, group);
        else done();
    }

    _mj$remove$void$Sprite(t: Thread, callback: CallbackParameter, sprite: ScratchSpriteClass) {
        const index = this.sprites.indexOf(sprite);
        if (index < 0) { callback?.(); return; }
        this.sprites.splice(index, 1);
        sprite._mj$remove$void$(t, callback);
    }
    _removeText(text: ScratchTextClass) {
        const index = this.texts.indexOf(text);
        if (index < 0) return;
        this.texts.splice(index, 1);
        text._remove();
    }
    _mj$remove$void$(t: Thread, callback: CallbackParameter) {
        if (this.stage) ScratchGroupClass.removeFrom(t, callback, this.stage, this);
        else callback?.();
    }

    /** Stage.add(Group): everything in it goes onto the stage, off the one it was on before. */
    static addTo(t: Thread, callback: CallbackParameter, stage: GroupStage, group: ScratchGroupClass) {
        if (!group || group.stage === stage) { callback?.(); return; }
        const old = group.stage;
        chain([
            next => old ? ScratchGroupClass.removeFrom(t, next, old, group) : next(),
            next => group.setStage(t, next, stage),
        ], callback);
    }

    /** Stage.remove(Group): everything in it leaves the stage. */
    static removeFrom(t: Thread, callback: CallbackParameter, stage: GroupStage, group: ScratchGroupClass) {
        if (group?.stage === stage) group.setStage(t, callback, undefined);
        else callback?.();
    }

    private setStage(t: Thread, callback: CallbackParameter, stage: GroupStage | undefined) {
        const old = this.stage;
        this.stage = stage;
        chain([
            ...this.sprites.map(s => (next: () => void) =>
                stage ? stage._mj$add$void$Sprite(t, next, s) : old ? old._mj$remove$void$Sprite(t, next, s) : next()),
            ...this.texts.map(text => (next: () => void) => {
                if (stage) stage._mj$add$void$Text(t, next, text);
                else { old?._removeText(text); next(); }
            }),
            ...this.groups.map(g => (next: () => void) => g.setStage(t, next, stage)),
        ], callback);
    }

    _getStage(): GroupStage | null { return this.stage ?? null; }
    _mj$getSprites$List$(t: Thread, callback: CallbackParameter) {
        t.s.push(new ArrayListClass([...this.sprites]));
        callback?.();
    }
    _mj$getTexts$List$(t: Thread, callback: CallbackParameter) {
        t.s.push(new ArrayListClass([...this.texts]));
        callback?.();
    }

    _setPosition(x: number, y: number) { this._changePosition(x - this.gx, y - this.gy); }
    _changePosition(dx: number, dy: number) {
        this.gx += dx;
        this.gy += dy;
        for (const s of this.sprites) s._setPosition(s._getX() + dx, s._getY() + dy);
        for (const text of this.texts) text._setPosition(text._getX() + dx, text._getY() + dy);
        for (const g of this.groups) g._changePosition(dx, dy);
    }
    _setX(x: number) { this._setPosition(x, this.gy); }
    _setY(y: number) { this._setPosition(this.gx, y); }
    _getX(): number { return this.gx; }
    _getY(): number { return this.gy; }

    _show() {
        this.visible = true;
        this.sprites.forEach(s => s._show());
        this.texts.forEach(text => text._show());
        this.groups.forEach(g => g._show());
    }
    _hide() {
        this.visible = false;
        this.sprites.forEach(s => s._hide());
        this.texts.forEach(text => text._hide());
        this.groups.forEach(g => g._hide());
    }
    _isVisible(): boolean { return this.visible; }

    _setLayer(layer: LayerEnum) {
        this.sprites.forEach(s => s._setLayer(layer));
        this.texts.forEach(text => text._setLayer(layer));
        this.groups.forEach(g => g._setLayer(layer));
    }
    _goToFrontLayer() {
        this.sprites.forEach(s => s._goToFrontLayer());
        this.texts.forEach(text => text._goToFrontLayer());
        this.groups.forEach(g => g._goToFrontLayer());
    }

    /** Whether the point is on a shown member's hitbox, in stage coordinates (a button's panel and its parts). */
    _contains(x: number, y: number): boolean {
        for (const s of this.sprites) {
            if (s._isVisibleScratch() && s.stage && s._getHitboxShape()?._contains(x, y)) return true;
        }
        return this.groups.some(g => g._contains(x, y));
    }
}
