import * as monaco from 'monaco-editor';
import { h } from "../../spritemanager/gui/Dom";
import { buildJavaOutline } from "../../../tools/outline/JavaOutlineBuilder";
import { buildPythonOutline } from "../../../tools/outline/PythonOutlineBuilder";
import type { OutlineNode } from "../../../tools/outline/OutlineNode";
import { OutlineView } from "../../../tools/outline/OutlineView";
import { wrapJavadoc } from "./JavadocWrapper";
import type { LibraryApiClass, LibraryApiSummary } from "../UserLibraryData";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";

/** source code of an api summary and the text to show for the declarations in it */
export type ApiStub = {
    code: string,
    /** line number (1 based) of a declaration in code -> declaration with its documentation (classes: without members) */
    snippets: Map<number, string>
};

/**
 * Shows the API summary of a library (public classes with their public/protected members and documentation):
 *  - render: all of it as source code, colored by monaco,
 *  - renderOutline: outline of the classes and members (left) and the declaration of the selected node (right).
 *    The outline is built by parsing the generated source code (see buildStub) with the compiler's java parser
 *    or the python scanner.
 */
export class LibraryApiRenderer {

    static toSourceCode(api: LibraryApiSummary): string {
        return LibraryApiRenderer.buildStub(api).code;
    }

    static buildStub(api: LibraryApiSummary): ApiStub {
        let python = api.language == "Python";
        let lines: string[] = [];
        let snippets = new Map<number, string>();

        let commentLines = (text: string | undefined, indent: string): string[] => {
            if (!text || text.trim() == "") return [];
            let docLines = text.trim().split("\n");
            if (python) return [indent + '"""' + docLines.join("\n" + indent) + '"""'];
            return [indent + "/**", ...docLines.map(l => indent + " * " + l.trimEnd()), indent + " */"];
        };

        /** adds the declaration line (after its comment) and remembers the snippet of that line */
        let addDeclaration = (declarationLine: string, doc: string | undefined, indent: string, snippet: string[]) => {
            if (!python) lines.push(...commentLines(doc, indent));
            snippets.set(lines.length + 1, snippet.join("\n"));
            lines.push(indent + declarationLine);
            if (python) lines.push(...commentLines(doc, indent + "    "));
        };

        let javaClass = (c: LibraryApiClass, indent: string) => {
            // top level types: the package declaration comes first, followed by an empty line
            let packageName = indent == "" ? LibraryApiRenderer.#packageOf(c) : undefined;
            let packageLines = packageName ? ["package " + packageName + ";", ""] : [];
            let values = c.enumValues ?? [];
            // the code panel shows the enum values comma separated, followed by an ellipsis for the rest
            let snippetBody = values.length > 0
                ? [" {", "    " + values.join(", ") + ";", "    ...", "}"]
                : [" { ... }"];
            addDeclaration(c.declaration + " {", c.documentation, indent,
                [...packageLines, ...commentLines(c.documentation, ""), c.declaration + snippetBody[0], ...snippetBody.slice(1)]);

            let inner = indent + "    ";
            values.forEach((v, i) => lines.push(inner + v + (i == values.length - 1 ? ";" : ",")));

            for (let m of c.members) {
                addDeclaration(m.declaration + ";", m.documentation, inner, [...commentLines(m.documentation, ""), m.declaration + ";"]);
            }
            for (let nested of c.classes ?? []) javaClass(nested, inner);
            lines.push(indent + "}");
        };

        for (let c of api.classes) {
            if (python && c.declaration.startsWith("module ")) {
                lines.push("# " + c.name);
                for (let m of c.members) {
                    addDeclaration(m.declaration + ": ...", m.documentation, "", [m.declaration + ": ...", ...commentLines(m.documentation, "    ")]);
                }
            } else if (python) {
                addDeclaration(c.declaration + ":", c.documentation, "", [c.declaration + ":", ...commentLines(c.documentation, "    ")]);
                for (let m of c.members) {
                    addDeclaration(m.declaration + ": ...", m.documentation, "    ",
                        [m.declaration + ": ...", ...commentLines(m.documentation, "    ")]);
                }
                if (c.members.length == 0 && !c.documentation) lines.push("    ...");
            } else {
                javaClass(c, "");
            }
            lines.push("");
        }
        return { code: lines.join("\n"), snippets };
    }

    /**
     * Renders the api (json string of LibraryApiSummary) into parent
     */
    static async render(apiJson: string | undefined, parent: HTMLElement) {
        parent.innerHTML = "";
        let api = LibraryApiRenderer.#parse(apiJson);
        if (!api) {
            parent.append(h("div", { class: "jo_ul_hint", text: M.noApi() }));
            return;
        }
        let code = LibraryApiRenderer.toSourceCode(api);
        let pre = h("pre", { class: "jo_ul_api" });
        parent.append(pre);
        pre.innerHTML = await LibraryApiRenderer.#colorize(code, api);
    }

    /**
     * Renders the api as outline (left column) and declaration of the selected node (right column) into parent,
     * which has to be a two-column grid (css .jo_ul_apiPanel).
     * @returns false if there is no api
     */
    static async renderOutline(apiJson: string | LibraryApiSummary | undefined, parent: HTMLElement): Promise<boolean> {
        parent.innerHTML = "";
        let api = LibraryApiRenderer.#parse(apiJson);
        if (!api) {
            parent.append(h("div", { class: "jo_ul_hint", text: M.noApi() }));
            return false;
        }

        let stub = LibraryApiRenderer.buildStub(api);
        let outlineNodes: OutlineNode[] = api.language == "Python" ? buildPythonOutline(stub.code) : buildJavaOutline(stub.code);

        let outlineDiv = h("div", { class: "jo_ul_outlineColumn jo_repo_scrollable" });
        let declarationDiv = h("div", { class: "jo_ul_declarationColumn jo_repo_scrollable" });
        parent.append(outlineDiv, declarationDiv);

        let view = new OutlineView(outlineDiv, M.api());
        let language = api.language == "Python" ? "python" : "myJava";

        /** number of characters of the (monospaced) code font which fit into a line of pre */
        let measureColumns = (pre: HTMLElement): number => {
            let probe = h("span", { text: "0".repeat(20), style: { position: "absolute", visibility: "hidden" } });
            pre.append(probe);
            let charWidth = probe.getBoundingClientRect().width / 20;
            probe.remove();
            let style = getComputedStyle(pre);
            let innerWidth = pre.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            return charWidth > 0 ? Math.floor(innerWidth / charWidth) : 0;
        };

        let shown: OutlineNode | undefined;
        let shownWidth = 0;
        let showDeclaration = async (node: OutlineNode) => {
            shown = node;
            let text = node.kind == "enumMember" ? node.name
                : stub.snippets.get(node.selectionRange.startLineNumber) ?? node.name;
            let pre = h("pre", { class: "jo_ul_api" });
            pre.textContent = text;
            declarationDiv.replaceChildren(pre);
            shownWidth = declarationDiv.clientWidth;
            // javadoc: wrapped at words with " * " at the beginning of each line (not for python docstrings)
            if (api.language != "Python") {
                text = wrapJavadoc(text, measureColumns(pre));
                pre.textContent = text;
            }
            try {
                let html = await monaco.editor.colorize(text, language, { tabSize: 4 });
                if (shown === node) pre.innerHTML = html;
            } catch (e) {
            }
        };
        view.onSelect = showDeclaration;
        // wrap again if the column changes its width
        new ResizeObserver(() => {
            if (shown && declarationDiv.clientWidth > 0 && declarationDiv.clientWidth != shownWidth) showDeclaration(shown);
        }).observe(declarationDiv);
        // small libraries show their members at once, big ones (standard library) only their classes
        let expandDepth = outlineNodes.length > 15 ? 0 : 1;
        view.setNodes(outlineNodes, expandDepth);
        if (outlineNodes.length > 0) {
            view.select(outlineNodes[0]);
            // selecting expands the node: keep it collapsed in big libraries
            if (expandDepth == 0) view.getTreeviewNode(outlineNodes[0])?.collapse();
        }
        return true;
    }

    /** package of a top level java type: stored, or (older summaries) the qualified name without the identifier */
    static #packageOf(c: LibraryApiClass): string | undefined {
        if (c.package != null) return c.package != "" ? c.package : undefined;
        let lastDot = c.name.lastIndexOf(".");
        return lastDot > 0 ? c.name.substring(0, lastDot) : undefined;
    }

    static #parse(apiJson: string | LibraryApiSummary | undefined): LibraryApiSummary | undefined {
        try {
            let api: LibraryApiSummary | undefined = typeof apiJson == "string" ? JSON.parse(apiJson) : apiJson;
            return api && api.classes && api.classes.length > 0 ? api : undefined;
        } catch (e) {
            return undefined;
        }
    }

    static async #colorize(code: string, api: LibraryApiSummary): Promise<string> {
        try {
            return await monaco.editor.colorize(code, api.language == "Python" ? "python" : "myJava", { tabSize: 4 });
        } catch (e) {
            return code.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        }
    }
}
