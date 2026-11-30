/**
 * Converts browser keyboard events into SDL's key codes (pygame.K_...) and scancodes (pygame.KSCAN_...).
 *
 * Scancodes denote the physical key (USB HID usage ids, like KeyboardEvent.code). Key codes depend on the
 * keyboard layout: for keys producing a character it's the character's code point without shift (pygame.K_a == 97,
 * also when shift is pressed), for other keys the scancode | 2^30 (pygame.K_UP), with some ASCII exceptions
 * (pygame.K_RETURN == 13).
 */

const SCANCODE_MASK = 1 << 30;

const SCANCODES: Record<string, number> = {
    Enter: 40, Escape: 41, Backspace: 42, Tab: 43, Space: 44, Minus: 45, Equal: 46, BracketLeft: 47, BracketRight: 48,
    Backslash: 49, Semicolon: 51, Quote: 52, Backquote: 53, Comma: 54, Period: 55, Slash: 56, CapsLock: 57,
    PrintScreen: 70, ScrollLock: 71, Pause: 72, Insert: 73, Home: 74, PageUp: 75, Delete: 76, End: 77, PageDown: 78,
    ArrowRight: 79, ArrowLeft: 80, ArrowDown: 81, ArrowUp: 82, NumLock: 83, NumpadDivide: 84, NumpadMultiply: 85,
    NumpadSubtract: 86, NumpadAdd: 87, NumpadEnter: 88, Numpad0: 98, NumpadDecimal: 99, IntlBackslash: 100,
    ContextMenu: 101, NumpadEqual: 103, ControlLeft: 224, ShiftLeft: 225, AltLeft: 226, MetaLeft: 227,
    ControlRight: 228, ShiftRight: 229, AltRight: 230, MetaRight: 231, OSLeft: 227, OSRight: 231
};
for (let i = 0; i < 26; i++) SCANCODES["Key" + String.fromCharCode(65 + i)] = 4 + i;
for (let i = 1; i <= 9; i++) SCANCODES["Digit" + i] = 29 + i;
SCANCODES["Digit0"] = 39;
for (let i = 1; i <= 12; i++) SCANCODES["F" + i] = 57 + i;
for (let i = 13; i <= 24; i++) SCANCODES["F" + i] = 91 + i;
for (let i = 1; i <= 9; i++) SCANCODES["Numpad" + i] = 88 + i;

/** keys whose key code is an ASCII control character */
const ASCII_KEYCODES: Record<string, number> = { Enter: 13, Escape: 27, Backspace: 8, Tab: 9, Delete: 127 };

/** character of a key without shift on a US keyboard (used if shift changed the character, e.g. "!" -> "1") */
const US_CHARACTERS: Record<string, string> = {
    Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'",
    Backquote: "`", Comma: ",", Period: ".", Slash: "/", IntlBackslash: "<", Space: " "
};

/** text of keys which don't produce a printable character (event.unicode in pygame) */
const CONTROL_TEXT: Record<string, string> = { Enter: "\r", NumpadEnter: "\r", Tab: "\t", Backspace: "\b", Escape: "\x1b", Delete: "\x7f" };

export type PygameKey = {
    keycode: number,
    scancode: number,
    /** code point of the text the key produces (pygame's event.unicode), 0: none */
    unicode: number
};

function singleCharacter(key: string): string | undefined {
    const characters = Array.from(key);
    return characters.length == 1 ? characters[0] : undefined;
}

function unshiftedCharacter(code: string): string | undefined {
    if (/^Key[A-Z]$/.test(code)) return code.charAt(3).toLowerCase();
    if (/^Digit[0-9]$/.test(code)) return code.charAt(5);
    return US_CHARACTERS[code];
}

export function toPygameKey(event: KeyboardEvent): PygameKey {
    const code = event.code ?? "";
    const scancode = SCANCODES[code] ?? 0;
    const character = event.key ? singleCharacter(event.key) : undefined;
    const altGraph = event.getModifierState?.("AltGraph") ?? false;

    let keycode: number;
    if (ASCII_KEYCODES[code] !== undefined) {
        keycode = ASCII_KEYCODES[code];
    } else if (code.startsWith("Numpad") && scancode > 0) {
        // keypad keys have key codes of their own (pygame.K_KP0, pygame.K_KP_ENTER, ...)
        keycode = scancode | SCANCODE_MASK;
    } else if (character !== undefined && character.codePointAt(0)! >= 32) {
        let base = character.toLowerCase();
        const isLetter = base != character.toUpperCase();
        if ((event.shiftKey && !isLetter) || altGraph) {
            // shift/AltGr changed the character: take the key's character without them
            base = unshiftedCharacter(code) ?? base;
        }
        keycode = base.codePointAt(0)!;
    } else if (scancode > 0) {
        keycode = scancode | SCANCODE_MASK;
    } else {
        keycode = 0;   // pygame.K_UNKNOWN
    }

    let text = CONTROL_TEXT[code] ?? "";
    if (character !== undefined && character.codePointAt(0)! >= 32 && !(event.ctrlKey && !event.altKey) && !event.metaKey) {
        text = character;
    }

    return { keycode: keycode, scancode: scancode, unicode: text ? text.codePointAt(0)! : 0 };
}
