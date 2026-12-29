import { ThreadState } from "../../common/interpreter/ThreadState";
import { getAllConstants } from "../types/EosConstants";
import type { EosTypeKind } from "../types/EosTypes";
import { EosRuntimeMessages } from "../language/EosRuntimeMessages";
import { libraryKey } from "../EosNames";
import { EosRuntimeException } from "./EosRuntimeException";
import type { EosThread } from "./EosThread";
import { Farbe } from "./figures/Farbe";
import { EosRuntime } from "./EosRuntime";

export type ParsedInput = { value: any } | { error: string };

/**
 * Converts what the user has entered. Lenient: decimal commas and "ja"/"nein" are accepted, too.
 */
export function parseInput(text: string, kind: EosTypeKind, createColor: (rgb: [number, number, number]) => Farbe): ParsedInput {
    const trimmed = text.trim();
    switch (kind) {
        case "Integer": {
            const value = Number(trimmed);
            if (!/^[+-]?\d+$/.test(trimmed)) return { error: EosRuntimeMessages.NoInteger(text) };
            if (Math.abs(value) > 2147483647) return { error: EosRuntimeMessages.NumberTooLargeForInteger(trimmed) };
            return { value: value + 0 };
        }
        case "Real": {
            const number = trimmed.replace(",", ".");
            if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(number)) return { error: EosRuntimeMessages.NoReal(text) };
            return { value: Number(number) };
        }
        case "Boolean":
            if (["wahr", "ja", "j", "true", "yes", "y"].includes(trimmed.toLowerCase())) return { value: true };
            if (["falsch", "nein", "n", "false", "no"].includes(trimmed.toLowerCase())) return { value: false };
            return { error: EosRuntimeMessages.NoBoolean() };
        case "Char":
            // (a space is a character, too)
            return [...text].length == 1 ? { value: text } : [...trimmed].length == 1 ? { value: trimmed } : { error: EosRuntimeMessages.NoChar() };
        case "object": {
            const colors = getAllConstants().filter(c => c.group == "color");
            const color = colors.find(c => c.key == libraryKey(trimmed));
            if (!color) return { error: EosRuntimeMessages.NoColor(colors.map(c => c.identifier).join(", ")) };
            return { value: createColor(<[number, number, number]>color.value) };
        }
        default:
            return { value: text };
    }
}

export function requestInput(thread: EosThread, question: string, kind: EosTypeKind) {
    const interpreter = thread.scheduler.interpreter;
    const inputManager = interpreter.inputManager;
    if (!inputManager) throw new EosRuntimeException(EosRuntimeMessages.InputNotPossible());

    const scene = EosRuntime.of(interpreter).scene;
    const token = thread.block(ThreadState.waiting);
    interpreter.showProgramPointer(undefined, "InputClass");

    inputManager.readInput(question, undefined, (text: string) => {
        const result = parseInput(text, kind, rgb => new Farbe(scene, ...rgb));
        return "error" in result ? { convertedValue: undefined, errorMessage: result.error } : { convertedValue: result.value, errorMessage: undefined };
    }, (value: any) => {
        interpreter.hideProgrampointerPosition("InputClass");
        thread.unblock(token, value);
    });
}
