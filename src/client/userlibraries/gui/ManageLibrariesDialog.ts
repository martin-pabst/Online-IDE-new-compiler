import { FileProtectionMessages } from "../../main/gui/language/FileProtectionMessages.js";
import { openContextMenu } from "../../../tools/HtmlTools";
import { Treeview } from "../../../tools/components/treeview/Treeview";
import { h, clear } from "../../spritemanager/gui/Dom";
import type { Main } from "../../main/Main";
import type { Workspace } from "../../workspace/Workspace";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";
import { LibraryPublisher } from "../LibraryPublisher";
import { PublishedTo, type UserLibraryInfo } from "../UserLibraryData";
import { UserLibraryService } from "../UserLibraryService";
import { FullPageView } from "./FullPageView";

/**
 * "Manage libraries" (main menu): own libraries on the left (school admins can switch to all libraries of their
 * school to unpublish libraries of others), on the right: edit details, publish an update from the source workspace,
 * choose another workspace as source.
 */
export class ManageLibrariesDialog extends FullPageView {

    #listDiv: HTMLDivElement;
    #rightDiv: HTMLDivElement;
    #messageDiv: HTMLDivElement;
    #libraries: UserLibraryInfo[] = [];
    #selected?: UserLibraryInfo;
    #allOfSchool: boolean = false;
    #busy: boolean = false;

    constructor(main: Main) {
        super(main, "jo_ul_manageDialog");
        this.titleDiv.textContent = M.manageTitle();
        this.headingButtons.append(this.button(M.close(), "default", () => this.close()));

        this.#listDiv = h("div", { class: "jo_ul_list jo_repo_scrollable" });
        this.#rightDiv = h("div", { class: "jo_ul_manageRight jo_repo_scrollable" });
        this.#messageDiv = h("div", { class: "jo_ul_message", style: { display: "none" } });

        let left = h("div", { class: "jo_ul_manageLeft" });
        let user = main.user;
        if (user.is_admin || user.is_schooladmin) {
            let own = h("button", { type: "button", class: "jo_ul_filterButton checked", text: M.myLibraries() });
            let all = h("button", { type: "button", class: "jo_ul_filterButton", text: M.allLibrariesOfSchool() });
            let set = (allOfSchool: boolean) => {
                this.#allOfSchool = allOfSchool;
                own.classList.toggle("checked", !allOfSchool);
                all.classList.toggle("checked", allOfSchool);
                this.#load();
            };
            own.onclick = () => set(false);
            all.onclick = () => set(true);
            left.append(h("div", { class: "jo_ul_filterBar" }, own, all));
        } else {
            left.append(h("div", { class: "jo_repo_sectionHeading", text: M.myLibraries() }));
        }
        left.append(this.#listDiv);

        this.body.append(this.#messageDiv, h("div", { class: "jo_ul_manageBody" }, left, this.#rightDiv));
    }

    protected onOpen() {
        this.#load();
    }

    #showMessage(text: string, isError: boolean) {
        this.#messageDiv.textContent = text;
        this.#messageDiv.classList.toggle("jo_ul_error", isError);
        this.#messageDiv.style.display = text ? "" : "none";
    }

    async #load(selectId?: number) {
        this.#listDiv.textContent = M.loading();
        try {
            this.#libraries = await UserLibraryService.getLibraries(this.#allOfSchool ? { allOfSchool: true } : { onlyOwn: true });
            if (!this.#allOfSchool) this.main.userLibraryManager.setOwnLibraries(this.#libraries);
        } catch (e) {
            this.#showMessage(M.error((<Error>e).message), true);
            this.#libraries = [];
        }
        this.#selected = this.#libraries.find(l => l.id == (selectId ?? this.#selected?.id)) ?? this.#libraries[0];
        this.#renderList();
        this.#renderRight();
    }

    #renderList() {
        clear(this.#listDiv);
        if (this.#libraries.length == 0) {
            this.#listDiv.append(h("div", { class: "jo_ul_hint", text: M.noLibrariesYet() }));
            return;
        }
        for (let library of this.#libraries) {
            let meta = library.language + " · " + M.version() + " " + (library.latest_version ?? "") + " · " + M.publishedToCaption(library.published_to);
            if (this.#allOfSchool) meta = library.owner_name + " · " + meta;
            let deleteButton = h("div", { class: "img_delete jo_ul_itemButton", title: M.deleteLibrary() });
            let item = h("div", { class: "jo_ul_listItem" + (library === this.#selected ? " active" : "") },
                h("div", { class: "jo_ul_listInfo" },
                    h("div", { class: "jo_ul_listTitle", text: library.name }),
                    h("div", { class: "jo_ul_listMeta", text: meta })),
                deleteButton);
            item.onclick = () => {
                this.#selected = library;
                this.#showMessage("", false);
                this.#renderList();
                this.#renderRight();
            };
            deleteButton.onclick = (ev: MouseEvent) => {
                ev.stopPropagation();
                openContextMenu([
                    { caption: M.cancel(), callback: () => { } },
                    { caption: M.confirmDelete(), color: "#ff6060", callback: () => this.#delete(library) }
                ], ev.pageX + 2, ev.pageY + 2);
            };
            this.#listDiv.append(item);
        }
    }

    #renderRight() {
        clear(this.#rightDiv);
        let library = this.#selected;
        if (!library) return;
        let isOwner = library.owner_id == this.main.user.id;

        // ------------------------------------------------ details
        let nameInput = h("input", { type: "text", class: "createUpdateRepo-inputcolumn", value: library.name, maxLength: 100, disabled: !isOwner });
        let descriptionInput = h("textarea", { class: "createUpdateRepo-inputcolumn", rows: 4, maxLength: 5000, disabled: !isOwner });
        descriptionInput.value = library.description ?? "";
        let user = this.main.user;
        let isStudent = !(user.is_teacher || user.is_admin || user.is_schooladmin);
        let publishedTo = h("select", { class: "createUpdateRepo-inputcolumn", disabled: !isOwner },
            h("option", { value: String(PublishedTo.private), text: M.publishedToPrivate() }),
            h("option", { value: String(PublishedTo.class), text: isStudent ? M.publishedToClassStudent() : M.publishedToClassTeacher() }),
            isStudent ? null : h("option", { value: String(PublishedTo.school), text: M.publishedToSchool() }));
        publishedTo.value = String(library.published_to);

        let detailsCard = h("div", { class: "jo_repo_card" },
            h("div", { class: "jo_repo_cardTitle", text: M.editDetails() }),
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.libraryName() }), nameInput,
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.description() }), descriptionInput,
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.publishedTo() }), publishedTo,
            h("div", { class: "jo_ul_detailsLabel", text: M.author() }),
            h("div", { class: "jo_ul_detailsValue", text: library.author_name + (library.owner_name && library.owner_name != library.author_name ? " (" + M.importedBy(library.owner_name) + ")" : "") })
        );
        if (isOwner) {
            detailsCard.append(h("div", { class: "jo_ul_cardButtons" }, this.button(M.save(), "primary", () => this.#run(async () => {
                let info = await UserLibraryService.updateDetails({
                    libraryId: library.id, name: nameInput.value.trim(), description: descriptionInput.value,
                    publishedTo: Number.parseInt(publishedTo.value)
                });
                this.#showMessage(M.saved(), false);
                await this.#load(info.id);
            }))));
        }
        this.#rightDiv.append(detailsCard);

        if (!isOwner) return;

        // ------------------------------------------------ publish update
        let sourceWorkspace = this.main.workspaceList.find(w => w.id == library.based_on_workspace_id);
        let updateCard = h("div", { class: "jo_repo_card" },
            h("div", { class: "jo_repo_cardTitle", text: M.publishUpdate() }));
        if (sourceWorkspace) {
            updateCard.append(
                h("div", { class: "jo_ul_detailsValue", text: M.publishUpdateText(sourceWorkspace.name) }),
                h("div", { class: "jo_ul_detailsValue", text: M.lastPublishDate(FullPageView.formatDate(library.latest_published_at)) }),
                h("div", { class: "jo_ul_cardButtons" }, this.button(M.update(), "primary", () => this.#publishVersion(library, sourceWorkspace))));
        } else {
            updateCard.append(h("div", { class: "jo_ul_detailsValue", text: M.sourceWorkspaceDeleted() }));
        }
        if (library.versions && library.versions.length > 0) {
            updateCard.append(h("div", { class: "jo_ul_detailsLabel", text: M.usage() }));
            for (let v of library.versions) {
                updateCard.append(h("div", { class: "jo_ul_detailsValue", text: M.versionUsage(v.version, v.usage_count) }));
            }
        }
        this.#rightDiv.append(updateCard);

        // ------------------------------------------------ choose other workspace as source
        this.#rightDiv.append(h("div", { class: "jo_repo_card" },
            h("div", { class: "jo_repo_cardTitle", text: M.chooseOtherWorkspace() }),
            this.#createWorkspaceTreeview(library, sourceWorkspace)));
    }

    /**
     * The user's workspaces of the library's language as tree (with the folders they are in); the source workspace of
     * the library is selected. Clicking another workspace asks for confirmation before it becomes the source.
     */
    #createWorkspaceTreeview(library: UserLibraryInfo, sourceWorkspace?: Workspace): HTMLDivElement {
        let container = h("div", { class: "jo_ul_workspaceTree" });

        let all = this.main.workspaceList;
        let candidates = all.filter(w => !w.isFolder && LibraryPublisher.languageOf(w) == library.language && w.owner_id == this.main.user.id);

        // the candidates and all folders above them
        let shown = new Set<Workspace>(candidates);
        for (let w of candidates) {
            let parent = all.find(p => p.id == w.parent_folder_id);
            while (parent && !shown.has(parent)) {
                shown.add(parent);
                parent = all.find(p => p.id == parent!.parent_folder_id);
            }
        }

        let treeview = new Treeview<Workspace, number>(container, {
            captionLine: { enabled: false },
            withSelection: true,
            selectMultiple: false,
            withFolders: true,
            isDragAndDropSource: false,
            buttonAddElements: false,
            buttonAddFolders: false,
            buttonCollapseAll: false,
            buttonFilter: true,
            withDeleteButtons: false,
            minHeight: 100,
            readOnlyExtractor: () => true,
            keyExtractor: w => w.id,
            parentKeyExtractor: w => w.parent_folder_id,
            orderBy: "comparator",
            comparator: (a, b) => a.name.localeCompare(b.name)
        });

        for (let w of all) {
            if (shown.has(w)) treeview.addNode(w.isFolder, w.name, w.getIconClass(), w);
        }

        treeview.nodeClickedCallback = (w: Workspace) => {
            if (!w || w.isFolder || w === sourceWorkspace) return;
            // the selection stays at the current source until the user has confirmed
            if (sourceWorkspace) treeview.selectElement(sourceWorkspace, false, false);
            this.confirm(M.chooseOtherWorkspaceTitle(), M.confirmOtherWorkspace(w.name, library.name), M.yes(), M.cancel(),
                () => this.#publishVersion(library, w));
        };

        // only the folders above the source workspace are open
        treeview.collapseAllButRootnode();
        // (scrolling to the node works only after the container has been inserted into the page)
        if (sourceWorkspace && shown.has(sourceWorkspace)) setTimeout(() => treeview.selectElement(sourceWorkspace, false, true), 0);
        return container;
    }

    async #run(action: () => Promise<void>) {
        if (this.#busy) return;
        this.#busy = true;
        this.#showMessage("", false);
        try {
            await action();
        } catch (e) {
            this.#showMessage(M.error((<Error>e).message), true);
        }
        this.#busy = false;
    }

    /**
     * New version from the given workspace (the source workspace, or another one which becomes the source)
     */
    #publishVersion(library: UserLibraryInfo, workspace: Workspace) {
        if (workspace.hasHiddenFiles()) {
            this.#showMessage(FileProtectionMessages.cantPublishHiddenFiles(), true);
            return;
        }
        this.#run(async () => {
            this.#showMessage(M.compiling(), false);
            let publisher = new LibraryPublisher(this.main);
            await publisher.compile(workspace);
            let data = publisher.collect(workspace, library.python_package);
            if (data.errors.length > 0) {
                this.#showMessage(M.compileErrors() + " " + data.errors.slice(0, 5).join("; "), true);
                return;
            }
            if (data.files.length == 0) {
                this.#showMessage(M.noSourceFiles(), true);
                return;
            }
            let info = await UserLibraryService.publishVersion({
                libraryId: library.id, workspaceId: workspace.id, files: JSON.stringify(data.files),
                api: JSON.stringify(data.api), systemLibraries: data.systemLibraries
            });
            await this.#load(info.id);
            this.#showMessage(M.updated(info.latest_version ?? 0), false);
        });
    }

    #delete(library: UserLibraryInfo) {
        this.#run(async () => {
            await UserLibraryService.deleteLibrary(library.id);
            if (this.#selected === library) this.#selected = undefined;
            await this.#load();
        });
    }
}
