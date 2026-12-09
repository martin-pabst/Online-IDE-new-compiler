import { MainEmbedded } from "./MainEmbedded.js";
import { openContextMenu, makeEditable } from "../../tools/HtmlTools.js";
import { JOScript } from "./EmbeddedStarter.js";
import jQuery from "jquery";
import { FileTypeManager } from "../../compiler/common/module/FileTypeManager.js";
import { GUIFile } from "../workspace/File.js";
import { Workspace } from "../workspace/Workspace.js";
import { EmbeddedMessages } from "./EmbeddedMessages.js";
import markdownit from 'markdown-it';
import * as monaco from 'monaco-editor'
import { Treeview } from "../../tools/components/treeview/Treeview.js";
import { ProgrammingLanguageData } from "../../compiler/common/programminglanguage/ProgrammingLanguageData.js";
import { isAssetFile, readBrowserFileAsDataUrl } from "../workspace/AssetFile.js";
import { TreeviewNode } from "../../tools/components/treeview/TreeviewNode.js";

/**
 * A file or folder next to the page that the page offers to programs (see
 * MainEmbedded's `assetFiles`). It is not part of the workspace - not compiled,
 * saved or editable - and is only downloaded when it is opened.
 */
export class LinkedFile {
    constructor(public path: string, public name: string, public isFolder: boolean, public parentPath?: string) { }
}

type ExplorerEntry = GUIFile | LinkedFile;

function isLinked(entry: ExplorerEntry | null | undefined): entry is LinkedFile {
    return entry instanceof LinkedFile;
}

const LINKED_IMAGE = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i;
const LINKED_AUDIO = /\.(wav|mp3|ogg|opus|flac|m4a|aac)$/i;

export class EmbeddedFileExplorer {

    public treeview: Treeview<ExplorerEntry, number | string>;

    /** Markdown hints may not be renamed, but they may be deleted. */
    private renameProtected: WeakSet<GUIFile> = new WeakSet();

    constructor(private $fileListDiv: JQuery<HTMLElement>, private main: MainEmbedded) {

        this.treeview = new Treeview(<HTMLDivElement>$fileListDiv[0], {
            captionLine: {
                enabled: true,
                text: "Dateien"
            },
            withSelection: true,
            selectMultiple: false,
            buttonAddElements: true,
            buttonAddElementsCaption: "Dateien hinzufügen",
            buttonAddFolders: false,
            // folders first, as a file manager lists them
            comparator: ((a, b) => (+!!b.isFolder - +!!a.isFolder) || a.name.localeCompare(b.name)),
            keyExtractor: (entry) => isLinked(entry) ? "linked:" + entry.path : entry.id,
            parentKeyExtractor: (entry) => isLinked(entry)
                ? (entry.parentPath ? "linked:" + entry.parentPath : undefined)
                : entry.parent_folder_id,
            // read when the node is built, so a linked file gets no delete button
            readOnlyExtractor: (entry) => isLinked(entry) || this.renameProtected.has(entry),
            withDeleteButtons: true,
            confirmDelete: true,
            orderBy: "comparator",
            scrollToSelectedElement: false
        });

        this.treeview.newNodeCallback = async (name, node) => {
            let file = this.main.addFile({ text: "", title: name });

            let fileType = FileTypeManager.filenameToFileType(file.name, this.main.getCurrentProgrammingLanguage());
            node.iconClass = fileType.iconclass;
            node.readOnly = fileType.suffix == ".md";
            node.externalObject = file;

            this.treeview.selectNodeAndSetFocus(node, true);
            return file;
        }

        this.treeview.renameCallback = async (file, newName, node): Promise<{ correctedName: string; success: boolean; }> => {
            if (isLinked(file)) return { correctedName: file.name, success: false };
            if(file.readOnly) {
                alert("Diese Datei ist schreibgeschützt und kann nicht umbenannt werden.");
                return { correctedName: file.name, success: false };
            }
            newName = newName.substring(0, 30);
            file.name = newName;
            file.setSaved(false);
            main.saveScripts();
            let fileType = FileTypeManager.filenameToFileType(newName, this.main.getCurrentProgrammingLanguage());
            if (!isAssetFile(file)) monaco.editor.setModelLanguage(file.getMonacoModel(), fileType.language);

            return { correctedName: newName, success: true };
        }

        this.treeview.deleteCallback = async (file, node) => {
            if (isLinked(file)) return false;
            if(file.readOnly) {
                alert("Diese Datei ist schreibgeschützt und kann nicht gelöscht werden.");
                return false;
            }
            let files = this.getFiles().filter(other => other != file);
            this.main.removeFile(file);
            if (node?.hasFocus) {
                if (files.length > 0) {
                    this.selectFile(files[0], true);
                } else {
                    this.selectFirstFileIfPresent();
                }
            }
            this.getFiles().forEach(other => other.setSaved(false));
            this.main.showResetButton();
            return true;
        }

        this.treeview.nodeClickedCallback = (entry) => {
            if (isLinked(entry)) this.showLinkedFile(entry);
            else this.selectFile(entry, false);
        }

        this.treeview.captionLineAddIconButton(
            "img_image-upload", "right", () => this.uploadAssets(), EmbeddedMessages.UploadAsset()
        );

    }

    selectFirstFileIfPresent() {
        const firstFile = this.treeview.nodes.find(node => node.externalObject && !isLinked(node.externalObject) && !node.externalObject.isFolder);
        if (firstFile) {
            this.treeview.selectNodeAndSetFocus(firstFile, true);
        } else {
            let editor = this.main.getMainEditor();
            let model = monaco.editor.createModel("Keine Datei vorhanden.", "plaintext");
            editor.setModel(model);
            // editor.setValue("Keine Datei vorhanden.");
            editor.updateOptions({ readOnly: true });
        }
    }

    getUniqueFilename(): string {
        let newFileName = EmbeddedMessages.NewFileName();

        let suffix = "." + (this.main.getCurrentProgrammingLanguage()?.fileEndingWithOutDot ?? "java");
        let i = 0;
        let name: string = newFileName + " " + i + suffix;
        while (this.treeview.nodes.some(node => node.caption == (name = newFileName + " " + i + suffix))) {
            i++;
        }

        return name;

    }

    removeAllFiles() {
        this.treeview.clear();
        this.main.getMainEditor().setModel(null);
        this.addLinkedFiles();
    }

    /**
     * Shows the files the page offers in their folders. Only the top level is
     * built now; a folder fills in when it is first opened, so a thousand
     * pictures do not cost a thousand nodes before anybody looks at them.
     */
    private addLinkedFiles() {
        const paths = this.main.getAssetFiles();
        if (paths.length == 0) return;

        const children = new Map<string, LinkedFile[]>();
        const seen = new Set<string>();
        for (const path of paths) {
            const parts = path.split("/");
            for (let i = 0; i < parts.length; i++) {
                const entryPath = parts.slice(0, i + 1).join("/");
                if (seen.has(entryPath)) continue;
                seen.add(entryPath);
                const parentPath = i > 0 ? parts.slice(0, i).join("/") : "";
                const entry = new LinkedFile(entryPath, parts[i], i < parts.length - 1, parentPath || undefined);
                if (!children.has(parentPath)) children.set(parentPath, []);
                children.get(parentPath)!.push(entry);
            }
        }
        this.addLinkedEntries(children.get("") ?? [], children);
    }

    private addLinkedEntries(entries: LinkedFile[], children: Map<string, LinkedFile[]>) {
        for (const entry of entries) {
            const iconClass = entry.isFolder ? undefined
                : FileTypeManager.filenameToFileType(entry.name, this.main.getCurrentProgrammingLanguage()).iconclass;
            const node: TreeviewNode<ExplorerEntry, number | string> = this.treeview.addNode(entry.isFolder, entry.name, iconClass, entry);
            node.setTooltip(EmbeddedMessages.LinkedFileTooltip(entry.path));
            if (!entry.isFolder) this.addCopyPathButton(node, () => entry.path);
            if (entry.isFolder) {
                node.collapse();
                node.addExpandListener(() => this.addLinkedEntries(children.get(entry.path) ?? [], children), true);
            }
        }
    }

    /**
     * A button that copies the path a program loads the file by, so that it
     * need not be typed: `addCostume("held", "assets/actor/held.png")`.
     */
    private addCopyPathButton(node: TreeviewNode<ExplorerEntry, number | string>, path: () => string) {
        node.addIconButton("img_copy", () => this.copyPath(path()).then(copied => {
            if (!copied) return;
            node.setRightPartOfCaptionErrors(EmbeddedMessages.PathCopied());
            setTimeout(() => node.setRightPartOfCaptionErrors(""), 1500);
        }), EmbeddedMessages.CopyPath());
    }

    /** The clipboard is not always allowed (an iframe without permission, plain http). */
    private copyPath(path: string): Promise<boolean> {
        return navigator.clipboard?.writeText(path).then(() => true, () => false) ?? Promise.resolve(false);
    }

    /** The path under a preview, with a button to copy it. */
    private previewPath(path: string): JQuery<HTMLElement> {
        const $line = jQuery('<div class="joe_assetPreviewPath"></div>');
        const $button = jQuery('<button type="button" class="joe_assetPreviewCopy"></button>').text(EmbeddedMessages.CopyPathButton());
        $button.on('click', async () => {
            if (await this.copyPath(path)) {
                $button.text(EmbeddedMessages.PathCopied());
                setTimeout(() => $button.text(EmbeddedMessages.CopyPathButton()), 1500);
            } else {
                // select it, so that it can be copied by hand
                const range = document.createRange();
                range.selectNodeContents($text[0]);
                window.getSelection()?.removeAllRanges();
                window.getSelection()?.addRange(range);
            }
        });
        const $text = jQuery('<span></span>').text(path);
        return $line.append($button, $text);
    }

    /** Shows a file the page offers: a picture or a sound right here, anything else as a link. */
    private showLinkedFile(entry: LinkedFile) {
        if (entry.isFolder) return;
        const url = this.main.assetFileUrl(entry.path);
        this.main.$monacoDiv.hide();
        const preview = this.main.$hintDiv.addClass("joe_assetPreview").show().empty();
        if (LINKED_IMAGE.test(entry.name)) preview.append(jQuery('<img alt="">').attr('src', url).attr('alt', entry.path));
        else if (LINKED_AUDIO.test(entry.name)) preview.append(jQuery('<audio controls></audio>').attr('src', url));
        else preview.append(jQuery('<a target="_blank" rel="noopener"></a>').text(entry.path).attr('href', url));
        preview.append(this.previewPath(entry.path));
    }


    addFile(file: GUIFile) {

        let fileType = FileTypeManager.filenameToFileType(file.name, this.main.getCurrentProgrammingLanguage());
        let iconclass = fileType.iconclass;
        const node = this.treeview.addNode(file.isFolder, file.name, iconclass, file);
        if (!file.isFolder && !/\.(java|md)$/i.test(file.name)) this.addCopyPathButton(node, () => this.workspacePath(file));
        // after the node is built, so that it keeps its delete button
        if (fileType.suffix == ".md") this.renameProtected.add(file);

    }

    /** The path a program loads a workspace file by. */
    private workspacePath(file: GUIFile): string {
        const workspace = this.main.getCurrentWorkspace();
        return workspace ? [...workspace.getPath(file), file.name].join("/") : file.name;
    }

    removeFile(file: GUIFile, focusFirstFileSubsequently: boolean = true) {
        this.treeview.removeElementAndItsFolderContents(file);
        this.selectFirstFileIfPresent();
        this.getFiles().forEach(other => other.setSaved(false));
    }

    selectFile(file: GUIFile, focusEditorSubsequently: boolean = true) {

        if (!file) return;

        if (isAssetFile(file)) {
            this.main.$monacoDiv.hide();
            const preview = this.main.$hintDiv.addClass("joe_assetPreview").show().empty();
            const url = file.getText();
            if (url.startsWith('data:image/')) preview.append(jQuery('<img alt="">').attr('src', url).attr('alt', file.name));
            else if (url.startsWith('data:audio/')) preview.append(jQuery('<audio controls></audio>').attr('src', url));
            else preview.append(jQuery('<a></a>').text(file.name).attr('href', url).attr('download', file.name));
            preview.append(this.previewPath(this.workspacePath(file)));
            return;
        }

        this.main.$hintDiv.removeClass("joe_assetPreview");

        let type = FileTypeManager.filenameToFileType(file.name, this.main.getCurrentProgrammingLanguage());

        switch (type.suffix) {
            case ".md":
                this.main.$monacoDiv.hide();
                this.main.$hintDiv.show();

                let syntaxMap: { [code: string]: string } = {};
                let code: string[] = [];

                //@ts-ignore
                let md1 = markdownit({
                    highlight: function (str, lang) {
                        code.push(str);
                        return "";
                    }
                });

                md1.renderer.rules.code_inline = function (tokens, idx, options, env, self) {
                    var token = tokens[idx];
                    code.push(token.content);
                    // pass token to default renderer.
                    return ""; //md1.renderer.rules.code_block(tokens, idx, options, env, self);
                };

                md1.render(file.getText());

                this.colorize(code, syntaxMap, () => {
                    //@ts-ignore
                    let md2 = markdownit({
                        highlight: function (str, lang) {
                            return syntaxMap[str];
                        }
                    });

                    md2.renderer.rules.code_inline = function (tokens, idx, options, env, self) {
                        var token = tokens[idx];
                        // pass token to default renderer.
                        return syntaxMap[token.content].replace("<br/>", "");
                    };


                    let html = md2.render(file.getText());
                    this.main.$hintDiv.html(html);
                });
                break;

            default:
                this.main.$hintDiv.hide();
                this.main.$monacoDiv.show();
                this.main.setFileActive(file);
                if (focusEditorSubsequently) {
                    setTimeout(() => {
                        this.main.getMainEditor().focus();
                    }, 100);
                }
                this.main.interpreter.onFileSelected();
                if (this.main.currentWorkspace.settings.language == ProgrammingLanguageData.ByAssembly.name && focusEditorSubsequently) {
                    this.main.getCompiler().forceRecompilation();
                }

                break;
        }
    }

    private async uploadAssets() {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*,.tmx,.tsx";
        input.multiple = true;
        input.onchange = async () => {
            const workspace = this.main.getCurrentWorkspace();
            for (const browserFile of Array.from(input.files ?? [])) {
                if (workspace.getFiles().some(file => file.name === browserFile.name)) {
                    alert(EmbeddedMessages.AssetAlreadyExists(browserFile.name));
                    continue;
                }

                const file = this.main.addFile({
                    title: browserFile.name,
                    text: await readBrowserFileAsDataUrl(browserFile)
                });
                file.setSaved(false);
                this.addFile(file);
                this.main.saveScripts();
                this.main.showResetButton();
                this.treeview.selectElement(file, true);
            }
        };
        input.click();
    }

    colorize(code: string[], codeMap: { [code: string]: string }, callback: () => void) {
        let that = this;
        if (code.length > 0) {
            let uncoloredtext = code.pop();
            monaco.editor.colorize(uncoloredtext, 'myJava', { tabSize: 3 }).then((text) => {
                codeMap[uncoloredtext] = text;
                that.colorize(code, codeMap, callback);
            }
            );
        } else {
            callback();
        }

    }


    /** The workspace's files the list shows, without the ones the page offers. */
    getFiles(): GUIFile[] {
        return this.treeview.nodes.filter(node => !node.isRootNode() && node.externalObject && !isLinked(node.externalObject))
            .map(node => node.externalObject as GUIFile);
    }

    markFilesAsStartable(files: GUIFile[], active: boolean) {
        for (let node of this.treeview.nodes.filter(node1 => !node1.isRootNode() && !isLinked(node1.externalObject))) {
            let startButton = node.getIconButtonByTag("Start");
            let file = node.externalObject as GUIFile;
            if (!startButton) startButton = node.addIconButton("img_start", () => {
                this.main.onStartFileClicked(file);
            }, "Starte das in dieser Datei enthaltene Hauptprogramm", true);
            startButton.tag = "Start";
            startButton.setVisible(files.indexOf(file) >= 0);
            startButton.setActive(active);
        }
    }

    renderErrorCount(currentWorkspace: Workspace, errorCountMap: Map<GUIFile, number>) {
        if (errorCountMap == null) return;
        for (let f of currentWorkspace.getFiles()) {
            let errorCount: number = errorCountMap.get(f);
            let errorCountS: string = ((errorCount == null || errorCount == 0) ? "" : "(" + errorCount + ")");

            let node = this.treeview.findNodeByElement(f);
            node?.setRightPartOfCaptionErrors(errorCountS);
        }
    }

    markAsSelectedButDontInvokeCallback(file: GUIFile) {
        let node = this.treeview.findNodeByElement(file);
        if (node) {
            this.treeview.unselectAllNodes(true);
            node.setSelected(true)
            node.setFocus(true);
        }
    }

}
