import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { EnumClass } from "../../system/javalang/EnumClass";
import { SRC } from "./ScratchLibraryComments";

/**
 * How a sprite visually reacts to a change of its direction,
 * mirroring org.openpatch.scratch.RotationStyle.
 *  - LEFT_RIGHT: only mirror horizontally (never rotate)
 *  - DONT:       never change the visual orientation
 *  - ALL_AROUND: rotate freely (default)
 *  - ALL_AROUND_UPRIGHT: rotate freely, but mirrored while pointing left so
 *    the costume's top stays up (things that aim, drawn pointing right)
 */
export enum RotationStyle { LEFT_RIGHT, DONT, ALL_AROUND, ALL_AROUND_UPRIGHT }

export class RotationStyleEnum extends EnumClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "org.openpatch.scratch", signature: "enum RotationStyle", comment: SRC.rotationStyleClassComment },
    ];

    static type: NonPrimitiveType;

    static values = [
        new RotationStyleEnum("LEFT_RIGHT", RotationStyle.LEFT_RIGHT),
        new RotationStyleEnum("DONT", RotationStyle.DONT),
        new RotationStyleEnum("ALL_AROUND", RotationStyle.ALL_AROUND),
        new RotationStyleEnum("ALL_AROUND_UPRIGHT", RotationStyle.ALL_AROUND_UPRIGHT),
    ];
}
