/**
 * org.openpatch.scratch's clipboard (Window/Stage.setClipboard, getClipboard).
 *
 * A page may only read the system clipboard when the player pastes into it,
 * so, as the desktop library's own browser build does (s4j.js), the game gets
 * the text pasted into the page last (Ctrl+V or Cmd+V), or what it copied
 * itself. Copying reaches the system clipboard where the browser allows it:
 * right after a click or key press, which a game's "Copy" button has.
 */
let text = "";
const pasteListeners = new Set<(pasted: string) => void>();

if (typeof document !== "undefined") {
    document.addEventListener("paste", (e: ClipboardEvent) => {
        const pasted = e.clipboardData?.getData("text/plain") ?? "";
        if (!pasted) return;
        text = pasted;
        for (const listener of [...pasteListeners]) listener(pasted);
    }, true);
}

export function setScratchClipboard(value: string | null | undefined) {
    text = value ?? "";
    try {
        navigator?.clipboard?.writeText(text).catch(() => { /* no user gesture: the game still has it */ });
    } catch (_e) {
        // no clipboard API (an insecure page): the game still has the text
    }
}

/** The clipboard's text, "" when there is none. */
export function getScratchClipboard(): string {
    return text;
}

/** Hears every paste into the page; returns what takes the listener away again. */
export function onScratchPaste(listener: (pasted: string) => void): () => void {
    pasteListeners.add(listener);
    return () => { pasteListeners.delete(listener); };
}
