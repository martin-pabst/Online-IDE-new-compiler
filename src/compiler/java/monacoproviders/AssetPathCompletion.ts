import * as monaco from 'monaco-editor';
import type { IMain } from "../../common/IMain.ts";
import { lm } from "../../../tools/language/LanguageManager.ts";
import { ScratchBuiltinAssets } from "../runtime/graphics/scratch/ScratchBuiltinAssets.ts";

/**
 * What has been typed of the string literal the cursor is in, or undefined if
 * it is in none. Read from the line itself rather than from the compiled
 * tokens: a string that was opened a moment ago has not been compiled yet.
 */
export function stringLiteralBeforeCursor(lineUntilCursor: string): string | undefined {
    let start = -1;
    for (let i = 0; i < lineUntilCursor.length; i++) {
        const c = lineUntilCursor[i];
        if (start >= 0) {
            if (c == "\\") i++;
            else if (c == '"') start = -1;
        } else if (c == '"') {
            start = i + 1;
        } else if (c == "'") {
            // a char literal, '"' among them
            const end = lineUntilCursor.indexOf("'", i + (lineUntilCursor[i + 1] == "\\" ? 3 : 2));
            if (end < 0) return undefined;
            i = end;
        } else if (c == "/" && lineUntilCursor[i + 1] == "/") {
            return undefined;
        }
    }
    return start >= 0 ? lineUntilCursor.substring(start) : undefined;
}

/**
 * The call and argument the cursor is in, from the code before the string the
 * cursor is in: `addCostume("held", ` gives addCostume, argument 1. Strings and
 * char literals on the way are skipped, so their commas and brackets do not count.
 */
export function enclosingCall(codeBefore: string): { method: string, argument: number } | undefined {
    const stack: { method: string, argument: number }[] = [];
    for (let i = 0; i < codeBefore.length; i++) {
        const c = codeBefore[i];
        if (c == '"' || c == "'") {
            for (i++; i < codeBefore.length && codeBefore[i] != c && codeBefore[i] != "\n"; i++) {
                if (codeBefore[i] == "\\") i++;
            }
        } else if (c == "/" && codeBefore[i + 1] == "/") {
            const end = codeBefore.indexOf("\n", i);
            if (end < 0) break;
            i = end;
        } else if (c == "(") {
            stack.push({ method: /([\w$]+)\s*$/.exec(codeBefore.substring(Math.max(0, i - 60), i))?.[1] ?? "", argument: 0 });
        } else if (c == ")") {
            stack.pop();
        } else if (c == "," && stack.length > 0) {
            stack[stack.length - 1].argument++;
        } else if ((c == ";" || c == "{" || c == "}") ) {
            stack.length = 0;
        }
    }
    return stack[stack.length - 1];
}

/** Whether a call's argument names a built-in costume or sound, as Scratch for Java reads it. */
export function builtinKindOf(call: { method: string, argument: number } | undefined): "image" | "sound" | undefined {
    if (!call) return undefined;
    switch (call.method) {
        case "addCostume": case "addBackdrop": return call.argument <= 1 ? "image" : undefined;
        case "addCostumes": case "addAnimation": return call.argument == 1 ? "image" : undefined;
        case "addSound": return call.argument <= 1 ? "sound" : undefined;
    }
    return undefined;
}

/** The built-in costumes or sounds, for a string that has no folder in it yet. */
export function builtinCompletions(kind: "image" | "sound", typed: string, position: monaco.Position): monaco.languages.CompletionItem[] {
    if (typed.includes("/")) return [];
    const range: monaco.IRange = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: position.column - typed.length, endColumn: position.column
    };
    const assets = kind == "image" ? ScratchBuiltinAssets.images() : ScratchBuiltinAssets.sounds();
    const detail = kind == "image"
        ? (group: string) => lm({ de: `eingebautes Kostüm (${group})`, en: `built-in costume (${group})` })
        : (group: string) => lm({ de: `eingebauter Klang (${group})`, en: `built-in sound (${group})` });
    return assets.map(asset => ({
        label: asset.name,
        kind: kind == "image" ? monaco.languages.CompletionItemKind.Color : monaco.languages.CompletionItemKind.Event,
        detail: detail(asset.group),
        insertText: asset.name,
        // after the files of the project, which are its own
        sortText: "2" + asset.name.toLowerCase(),
        range
    }));
}

/**
 * The paths a program may load: files of the workspace that are no source code
 * (pictures, sounds, maps), and the files the page offers next to it.
 */
export function assetPaths(main: IMain): string[] {
    const paths = new Set<string>(main.getAssetFiles?.() ?? []);
    const workspace = main.getCurrentWorkspace?.();
    for (const file of workspace?.getFiles?.() ?? []) {
        if (file.isFolder || /\.(java|md)$/i.test(file.name)) continue;
        paths.add([...workspace.getPath(file), file.name].join("/"));
    }
    return [...paths];
}

/**
 * Completes a path inside a string one folder at a time, as a file dialog
 * does: after "assets/actor/" come the folders and files in assets/actor.
 * Choosing a folder opens the list for what is inside it.
 */
export function assetPathCompletions(paths: string[], typed: string, position: monaco.Position): monaco.languages.CompletionList | undefined {
    const slash = typed.lastIndexOf("/");
    const folder = typed.substring(0, slash + 1);
    const lowerFolder = folder.toLowerCase();

    const entries = new Map<string, boolean>();     // name -> is a folder
    for (const path of paths) {
        if (!path.toLowerCase().startsWith(lowerFolder) || path.length == folder.length) continue;
        const rest = path.substring(folder.length);
        const next = rest.indexOf("/");
        if (next < 0) entries.set(rest, entries.get(rest) ?? false);
        else entries.set(rest.substring(0, next), true);
    }
    if (entries.size == 0) return undefined;

    const range: monaco.IRange = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: position.column - (typed.length - slash - 1), endColumn: position.column
    };
    const suggestions: monaco.languages.CompletionItem[] = [...entries].map(([name, isFolder]) => ({
        label: isFolder ? name + "/" : name,
        kind: isFolder ? monaco.languages.CompletionItemKind.Folder : monaco.languages.CompletionItemKind.File,
        detail: folder + name + (isFolder ? "/" : ""),
        insertText: isFolder ? name + "/" : name,
        // folders first, then files, each alphabetically
        sortText: (isFolder ? "0" : "1") + name.toLowerCase(),
        range,
        command: isFolder ? { id: "editor.action.triggerSuggest", title: "" } : undefined
    }));
    return { suggestions, incomplete: false };
}
