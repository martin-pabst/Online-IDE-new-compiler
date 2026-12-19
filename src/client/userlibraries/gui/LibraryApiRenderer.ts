import * as monaco from 'monaco-editor';
import { h } from "../../spritemanager/gui/Dom";
import type { LibraryApiSummary } from "../UserLibraryData";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";

/**
 * Shows the API summary of a library (public classes with their public/protected members and documentation) as
 * source code, colored by monaco.
 */
export class LibraryApiRenderer {

    static toSourceCode(api: LibraryApiSummary): string {
        let python = api.language == "Python";
        let lines: string[] = [];
        let comment = (text: string | undefined, indent: string) => {
            if (!text || text.trim() == "") return;
            let docLines = text.trim().split("\n");
            if (python) {
                lines.push(indent + '"""' + docLines.join("\n" + indent) + '"""');
            } else {
                lines.push(indent + "/**");
                for (let l of docLines) lines.push(indent + " * " + l.trimEnd());
                lines.push(indent + " */");
            }
        };

        for (let c of api.classes) {
            if (python && c.declaration.startsWith("module ")) {
                lines.push("# " + c.name);
                for (let m of c.members) {
                    lines.push(m.declaration + ": ...");
                    comment(m.documentation, "    ");
                }
            } else if (python) {
                lines.push(c.declaration + ":");
                comment(c.documentation, "    ");
                for (let m of c.members) {
                    lines.push("    " + m.declaration + ": ...");
                    comment(m.documentation, "        ");
                }
                if (c.members.length == 0 && !c.documentation) lines.push("    ...");
            } else {
                comment(c.documentation, "");
                lines.push(c.declaration + " {");
                for (let m of c.members) {
                    comment(m.documentation, "    ");
                    lines.push("    " + m.declaration + ";");
                }
                lines.push("}");
            }
            lines.push("");
        }
        return lines.join("\n");
    }

    /**
     * Renders the api (json string of LibraryApiSummary) into parent
     */
    static async render(apiJson: string | undefined, parent: HTMLElement) {
        parent.innerHTML = "";
        let api: LibraryApiSummary | undefined;
        try {
            api = apiJson ? JSON.parse(apiJson) : undefined;
        } catch (e) {
            api = undefined;
        }
        if (!api || !api.classes || api.classes.length == 0) {
            parent.append(h("div", { class: "jo_ul_hint", text: M.noApi() }));
            return;
        }
        let code = LibraryApiRenderer.toSourceCode(api);
        let pre = h("pre", { class: "jo_ul_api" });
        parent.append(pre);
        try {
            pre.innerHTML = await monaco.editor.colorize(code, api.language == "Python" ? "python" : "myJava", { tabSize: 4 });
        } catch (e) {
            pre.textContent = code;
        }
    }
}
