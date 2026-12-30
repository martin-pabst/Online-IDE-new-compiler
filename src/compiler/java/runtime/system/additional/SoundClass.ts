import { SoundTools } from "../../../../../tools/SoundTools";
import { JRC } from "../../../language/JavaRuntimeLibraryComments";
import { LibraryDeclarations, LibraryClassOrMethodOrAttributeDeclaration } from "../../../module/libraries/DeclareType";
import { TokenType } from "../../../TokenType";
import { EmptyRange } from "../../../../common/range/Range";
import type { Thread } from "../../../../common/interpreter/Thread";
import type { JavaClass } from "../../../types/JavaClass";
import { JavaField } from "../../../types/JavaField";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass } from "../javalang/ObjectClassStringClass";

export class SoundClass extends ObjectClass {
    //@ts-ignore
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Sound extends Object", comment: JRC.SoundClassComment },
        { type: "method", signature: "static void playSound(string sound)", java: SoundClass._mj$playSound$void$string, comment: JRC.SoundPlaySoundComment},
        { type: "method", signature: "static void stopAllSounds()", java: SoundClass._mj$stopAllSounds$void$, comment: JRC.SoundStopAllSoundsComment},
        { type: "method", signature: "static double getVolume()", native: SoundClass.getVolume, comment: JRC.SoundGetVolumeComment},
    ].concat(<any>SoundClass.addConstants());

    static type: NonPrimitiveType;


    static addConstants():LibraryClassOrMethodOrAttributeDeclaration[] {
        let constants: LibraryClassOrMethodOrAttributeDeclaration[] = [];
        for(let sound of SoundTools.sounds){
            constants.push({
                type: "field", signature: "static string " + sound.name, constantValue: sound.name, comment: sound.description
            });
        }
        return constants;
    }

    /**
     * Constants for the own sounds of the workspace. An own sound replaces the constant of the built-in sound with the
     * same name. The values are the names (as for built-in sounds), so it doesn't matter that all IDE instances of
     * a page share this class: the interpreter's SoundPlayer knows which sound belongs to a name.
     * @param type class Sound of the compiler; its constants for the previous own sounds are removed
     */
    static setOwnSounds(type: JavaClass, names: string[]) {
        // built-in constants which had been replaced come back
        const builtInFields = this.#builtInFields.get(type) ?? type.fields;
        this.#builtInFields.set(type, builtInFields);
        type.fields = builtInFields.filter(field => !names.includes(field.identifier));

        const stringType = builtInFields.find(field => field.identifier == SoundTools.sounds[0].name)!.type;
        for (const name of names) {
            const field = new JavaField(name, EmptyRange.instance, type.module, stringType, TokenType.keywordPublic);
            field._isStatic = true;
            field._isFinal = true;
            field.classEnum = type;
            field.documentation = JRC.SoundOwnSoundComment;
            // (prefix: names like "length" can't be set as static member of a javascript class)
            field.internalName = "$s_" + name;
            type.runtimeClass![field.internalName] = name;
            type.fields.push(field);
        }
    }

    /** fields of class Sound without own sounds */
    static #builtInFields: WeakMap<JavaClass, JavaField[]> = new WeakMap();

    static _mj$playSound$void$string(t: Thread, sound: string) {
        t.scheduler.interpreter.soundPlayer.play(sound);
    }

    static _mj$stopAllSounds$void$(t: Thread) {
        t.scheduler.interpreter.soundPlayer.stopAll();
    }

    static getVolume(){
        if(!SoundTools.volumeDetectionRunning) SoundTools.startDetectingVolume();
        return SoundTools.getVolume();
    }

}