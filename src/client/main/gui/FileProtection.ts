import type { FileProtection } from "../../communication/Data.js";
import type { GUIFile } from "../../workspace/File.js";
import type { Workspace } from "../../workspace/Workspace.js";
import type { TreeviewNode } from "../../../tools/components/treeview/TreeviewNode.js";
import type { Main } from "../Main.js";
import { Helper } from "./Helper.js";
import { FileProtectionMessages } from "./language/FileProtectionMessages.js";

/**
 * Write- and read-protected files in the file treeview. Teachers change the protection with a click on the lock icon of
 * a file. It concerns students only: the protection of a file in a teacher's own workspace gets effective when the file
 * is copied to students (distribute workspace, exam).
 */
export class FileProtectionManager {

    /** requests are sent one after another, so that fast clicks reach the server in the right order */
    #requests: Promise<void> = Promise.resolve();
    #pendingRequests: number = 0;
    /** state of the files on the server, as long as there are pending requests */
    #stateOnServer: Map<GUIFile, FileProtection> = new Map();

    constructor(private main: Main) {
    }

    /** Shows the lock icon and determines whether the user may rename and delete the file (or folder). */
    renderNode(node: TreeviewNode<GUIFile, number>, file: GUIFile, workspace: Workspace | null | undefined) {
        let locked = !!workspace?.isFileLocked(file);
        node.deletable = !locked;
        node.renamable = !locked;

        if (file.isFolder) return;

        let isStudent = this.main.isStudent();
        let button = node.getIconButtonByTag("Protection");
        if (isStudent && !file.protection) {
            button?.setVisible(false);
            return;
        }

        if (!button) {
            button = node.addIconButton("img_lock-open", () => this.#onClick(node, file), "", true);
            button.tag = "Protection";
            button.divElement.classList.add("joe_fileProtection");
            button.divElement.classList.toggle("joe_fileProtection_passive", isStudent);
        }

        button.setVisible(true);
        // visible only while the mouse is over the file
        button.divElement.classList.toggle("joe_fileProtection_none", !file.protection);
        button.iconClass = FileProtectionManager.iconClass(file.protection);
        button.title = isStudent ? FileProtectionMessages.tooltipForStudent()
            : this.main.workspacesOwnerId == this.main.user.id ? FileProtectionMessages.tooltipOwnWorkspace(file.protection)
                : FileProtectionMessages.tooltipWorkspaceOfStudent(file.protection);
    }

    static iconClass(protection: FileProtection): string {
        switch (protection) {
            case "w": return "img_lock-write";
            case "r": return "img_lock-read-write";
            default: return "img_lock-open";
        }
    }

    hasPendingRequest(file: GUIFile): boolean {
        return this.#stateOnServer.has(file);
    }

    #onClick(node: TreeviewNode<GUIFile, number>, file: GUIFile) {
        // the server doesn't know the file yet
        if (this.main.isStudent() || file.id == null) return;

        if (!this.#stateOnServer.has(file)) this.#stateOnServer.set(file, file.protection);
        let protection: FileProtection = file.protection == null ? "w" : file.protection == "w" ? "r" : null;
        this.#setProtection(file, protection);

        let button = node.getIconButtonByTag("Protection");
        if (button) Helper.showHelperImmediately("fileProtectionHelper", this.main, button.divElement);

        this.#pendingRequests++;
        this.#requests = this.#requests.then(async () => {
            let response = await this.main.networkManager.sendSetFileProtection(file, protection, false);
            this.#pendingRequests--;
            if (response?.success) {
                this.#stateOnServer.set(file, protection);
            } else {
                alert(response?.message ?? FileProtectionMessages.couldNotChangeProtection());
            }
            if (this.#pendingRequests == 0) {
                for (let [changedFile, stateOnServer] of this.#stateOnServer) {
                    if (changedFile.protection != stateOnServer) this.#setProtection(changedFile, stateOnServer);
                }
                this.#stateOnServer.clear();
            }
        });
    }

    #setProtection(file: GUIFile, protection: FileProtection) {
        file.protection = protection;
        let node = this.main.projectExplorer.fileTreeview.findNodeByElement(file);
        if (node) this.renderNode(node, file, this.main.getCurrentWorkspace());
    }

    /** Sets the protection of all copies of the file in workspaces of the teacher's students. */
    async transferToCopies(file: GUIFile) {
        if (!confirm(FileProtectionMessages.confirmTransferToCopies(file.name, file.protection))) return;
        // the click that has set the protection may still be underway
        await this.#requests;
        let response = await this.main.networkManager.sendSetFileProtection(file, file.protection, true);
        if (response?.success) {
            alert(FileProtectionMessages.transferredToCopies(response.changed_copies));
        } else {
            alert(response?.message ?? FileProtectionMessages.couldNotChangeProtection());
        }
    }

    /** Tells the user why a file or folder can't be renamed, moved or deleted. */
    alertLocked(file: GUIFile) {
        alert(file.isFolder ? FileProtectionMessages.folderIsLocked() : FileProtectionMessages.fileIsLocked());
    }

}
