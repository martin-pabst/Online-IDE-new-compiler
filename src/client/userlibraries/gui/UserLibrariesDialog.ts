import { JavaLibraryManager } from "../../../compiler/java/runtime/JavaLibraryManager";
import { h, clear } from "../../spritemanager/gui/Dom";
import type { Main } from "../../main/Main";
import type { Workspace } from "../../workspace/Workspace";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";
import type { UserLibrary } from "../UserLibrary";
import { PublishedTo, type UserLibraryInfo } from "../UserLibraryData";
import { UserLibraryService } from "../UserLibraryService";
import { FullPageView } from "./FullPageView";
import { LibraryApiRenderer } from "./LibraryApiRenderer";

type Filter = "system" | "school" | "class" | "private";

/** entry of one of the two lists */
type Entry = {
    kind: "standard" | "system" | "user",
    /** system library id (gng, nrw, niedersachsen) */
    systemId?: string,
    /** user library used by the workspace */
    used?: UserLibrary,
    /** library offered (list of available libraries) or library info of a used library */
    info?: UserLibraryInfo,
    caption: string,
    category: Filter
}

/**
 * Modal window "Libraries for workspace ...": libraries used by the workspace (left), available libraries with
 * filters (middle) and details of the selected library (right). Java workspaces also choose their system libraries
 * here.
 */
export class UserLibrariesDialog extends FullPageView {

    #usedList: HTMLDivElement;
    #availableList: HTMLDivElement;
    #detailsDiv: HTMLDivElement;
    #filterInput: HTMLInputElement;
    #filterButtons: Map<Filter, HTMLButtonElement> = new Map();
    #activeFilters: Set<Filter> = new Set(["system", "school", "class", "private"]);
    #messageDiv: HTMLDivElement;

    #available: UserLibraryInfo[] = [];
    #selected?: Entry;
    #busy: boolean = false;

    constructor(main: Main, private workspace: Workspace) {
        super(main, "jo_ul_librariesDialog");
        this.titleDiv.textContent = M.dialogTitle(workspace.name);
        this.subtitleDiv.textContent = M.dialogSubtitle();
        this.headingButtons.append(this.button(M.close(), "default", () => this.close()));

        this.#usedList = h("div", { class: "jo_ul_list jo_repo_scrollable" });
        this.#availableList = h("div", { class: "jo_ul_list jo_repo_scrollable" });
        this.#detailsDiv = h("div", { class: "jo_ul_details jo_repo_scrollable" });
        this.#filterInput = h("input", { type: "text", class: "jo_ul_filterInput", placeholder: M.filterPlaceholder(), oninput: () => this.#renderAvailable() });
        this.#messageDiv = h("div", { class: "jo_ul_message", style: { display: "none" } });

        let filterBar = h("div", { class: "jo_ul_filterBar" }, h("span", { class: "jo_ul_filterLabel", text: M.publishedFor() }));
        let filters: [Filter, string][] = [["system", M.filterSystem()], ["school", M.filterSchool()], ["class", M.filterClass()], ["private", M.filterPrivate()]];
        for (let [filter, caption] of filters) {
            if (filter == "system" && !this.#isJava()) continue;
            let button = h("button", {
                type: "button", class: "jo_ul_filterButton checked", text: caption,
                onclick: () => {
                    if (this.#activeFilters.has(filter)) this.#activeFilters.delete(filter); else this.#activeFilters.add(filter);
                    button.classList.toggle("checked", this.#activeFilters.has(filter));
                    this.#renderAvailable();
                }
            });
            this.#filterButtons.set(filter, button);
            filterBar.append(button);
        }

        this.body.append(
            this.#messageDiv,
            h("div", { class: "jo_ul_columns" },
                h("div", { class: "jo_ul_column jo_repo_card" },
                    h("div", { class: "jo_repo_cardTitle", text: M.usedLibraries() }),
                    this.#usedList),
                h("div", { class: "jo_ul_column jo_repo_card" },
                    h("div", { class: "jo_repo_cardTitle", text: M.availableLibraries() }),
                    filterBar, this.#filterInput,
                    this.#availableList),
                h("div", { class: "jo_ul_column jo_ul_detailsColumn jo_repo_card" },
                    h("div", { class: "jo_repo_cardTitle", text: M.details() }),
                    this.#detailsDiv)
            )
        );
    }

    #isJava(): boolean {
        return (this.workspace.settings?.language ?? "Java") == "Java";
    }

    #isReadOnly(): boolean {
        // students can't change the libraries of exam workspaces
        let user = this.main.user;
        let isStudent = !(user.is_teacher || user.is_admin || user.is_schooladmin);
        return isStudent && (this.workspace.pruefung_id != null || this.workspace.readonly);
    }

    protected async onOpen() {
        if (this.#isReadOnly()) this.#showMessage(M.noChangesDuringExam(), false);
        this.#renderUsed();
        this.#availableList.textContent = M.loading();
        try {
            await this.main.userLibraryManager.loadVersions(this.workspace.userLibraryVersionIds);
            this.#renderUsed();
            this.#available = await UserLibraryService.getLibraries({ language: this.workspace.settings?.language ?? "Java" });
        } catch (e) {
            this.#showMessage(M.error((<Error>e).message), true);
        }
        this.#renderAvailable();
    }

    #showMessage(text: string, isError: boolean) {
        this.#messageDiv.textContent = text;
        this.#messageDiv.classList.toggle("jo_ul_error", isError);
        this.#messageDiv.style.display = text ? "" : "none";
    }

    #usedUserLibraries(): UserLibrary[] {
        let manager = this.main.userLibraryManager;
        return this.workspace.userLibraryVersionIds.map(id => manager.getCached(id)).filter(l => l != null);
    }

    #usedEntries(): Entry[] {
        let entries: Entry[] = [];
        if (this.#isJava()) {
            entries.push({ kind: "standard", caption: M.standardLibrary(), category: "system" });
            for (let id of this.workspace.settings.libraries ?? []) {
                let data = JavaLibraryManager.libraries.find(l => l.id == id);
                if (data) entries.push({ kind: "system", systemId: id, caption: data.identifier, category: "system" });
            }
        }
        for (let library of this.#usedUserLibraries()) {
            entries.push({ kind: "user", used: library, info: library.info, caption: M.versionCaption(library.name, library.version), category: "private" });
        }
        return entries;
    }

    #availableEntries(): Entry[] {
        let entries: Entry[] = [];
        if (this.#isJava()) {
            for (let data of JavaLibraryManager.libraries) {
                if ((this.workspace.settings.libraries ?? []).indexOf(data.id) >= 0) continue;
                entries.push({ kind: "system", systemId: data.id, caption: data.identifier, category: "system" });
            }
        }
        let usedLibraryIds = new Set(this.#usedUserLibraries().map(l => l.libraryId));
        for (let info of this.#available) {
            if (info.deleted || usedLibraryIds.has(info.id)) continue;
            if (info.based_on_workspace_id == this.workspace.id) continue;   // the workspace's own library
            let category: Filter = info.published_to == PublishedTo.school ? "school" : info.published_to == PublishedTo.class ? "class" : "private";
            entries.push({ kind: "user", info, caption: info.name, category });
        }
        return entries;
    }

    #renderUsed() {
        clear(this.#usedList);
        let entries = this.#usedEntries();
        for (let entry of entries) {
            let item = this.#listItem(entry);
            if (entry.kind == "user" && entry.used?.isNewerVersionAvailable() && !this.#isReadOnly()) {
                let latest = entry.used.info.latest_version!;
                item.append(h("button", {
                    type: "button", class: "jo_repo_button jo_repo_button_default jo_ul_smallButton", text: M.updateToVersion(latest),
                    onclick: (ev: MouseEvent) => { ev.stopPropagation(); this.#updateToLatest(entry.used!) }
                }));
            }
            if (entry.kind != "standard" && !this.#isReadOnly()) {
                item.append(h("div", {
                    class: "img_delete jo_ul_itemButton", title: M.removeLibrary(),
                    onclick: (ev: MouseEvent) => { ev.stopPropagation(); this.#remove(entry) }
                }));
            } else if (entry.kind == "standard") {
                item.title = M.standardLibraryCantBeRemoved();
            }
            this.#usedList.append(item);
        }
        if (entries.length == 0) this.#usedList.append(h("div", { class: "jo_ul_hint", text: M.noEntries() }));
    }

    #renderAvailable() {
        clear(this.#availableList);
        let filterText = this.#filterInput.value.trim().toLowerCase();
        let entries = this.#availableEntries().filter(e => this.#activeFilters.has(e.category))
            .filter(e => filterText == "" || e.caption.toLowerCase().indexOf(filterText) >= 0
                || (e.info?.description ?? "").toLowerCase().indexOf(filterText) >= 0
                || (e.info?.author_name ?? "").toLowerCase().indexOf(filterText) >= 0);
        for (let entry of entries) {
            let item = this.#listItem(entry);
            if (!this.#isReadOnly()) {
                item.append(h("div", {
                    class: "jo_ul_addButton", text: "+", title: M.addLibrary(),
                    onclick: (ev: MouseEvent) => { ev.stopPropagation(); this.#add(entry) }
                }));
            }
            this.#availableList.append(item);
        }
        if (entries.length == 0) this.#availableList.append(h("div", { class: "jo_ul_hint", text: M.noEntries() }));
    }

    #listItem(entry: Entry): HTMLDivElement {
        let meta = entry.kind == "user" && entry.info
            ? entry.info.author_name + " · " + M.publishedToCaption(entry.info.published_to)
            : M.systemLibraries();
        let item = h("div", { class: "jo_ul_listItem" + (this.#isSelected(entry) ? " active" : "") },
            h("div", { class: "jo_ul_listInfo" },
                h("div", { class: "jo_ul_listTitle", text: entry.caption }),
                h("div", { class: "jo_ul_listMeta", text: meta })
            )
        );
        item.addEventListener("click", () => {
            this.#selected = entry;
            this.#renderUsed();
            this.#renderAvailable();
            this.#renderDetails(entry);
        });
        return item;
    }

    #isSelected(entry: Entry): boolean {
        let s = this.#selected;
        if (!s) return false;
        if (s.kind != entry.kind) return false;
        if (s.kind == "standard") return true;
        if (s.kind == "system") return s.systemId == entry.systemId;
        return s.info?.id == entry.info?.id && s.used?.versionId == entry.used?.versionId;
    }

    async #renderDetails(entry: Entry) {
        clear(this.#detailsDiv);
        let row = (label: string, value: string | HTMLElement) => {
            this.#detailsDiv.append(h("div", { class: "jo_ul_detailsLabel", text: label }),
                typeof value == "string" ? h("div", { class: "jo_ul_detailsValue", text: value }) : value);
        };

        if (entry.kind == "standard") {
            row(M.name(), M.standardLibrary());
            row(M.description(), M.systemLibraryDescription("standard"));
            return;
        }
        if (entry.kind == "system") {
            let data = JavaLibraryManager.libraries.find(l => l.id == entry.systemId);
            row(M.name(), data?.identifier ?? entry.systemId!);
            row(M.description(), data?.description ?? "");
            return;
        }

        let info = entry.info!;
        row(M.name(), info.name);
        if (entry.used) {
            let version = String(entry.used.version);
            if (entry.used.isNewerVersionAvailable()) version += " (" + M.newerVersionAvailable(info.latest_version!) + ")";
            row(M.version(), version);
            row(M.lastPublished(), FullPageView.formatDate(entry.used.publishedAt));
        } else {
            row(M.version(), String(info.latest_version ?? ""));
            row(M.lastPublished(), FullPageView.formatDate(info.latest_published_at));
        }
        let author = info.author_name;
        if (info.owner_name && info.owner_name != info.author_name) author += " (" + M.importedBy(info.owner_name) + ")";
        row(M.author(), author);
        row(M.publishedTo(), M.publishedToCaption(info.published_to));
        row(M.description(), info.description || "–");

        let apiDiv = h("div", { class: "jo_ul_apiContainer", text: M.loading() });
        row(M.api(), apiDiv);
        let versionId = entry.used?.versionId ?? info.latest_version_id;
        if (versionId == null) {
            apiDiv.textContent = M.noApi();
            return;
        }
        try {
            let api = await UserLibraryService.getApi(versionId);
            if (this.#selected !== entry) return;
            await LibraryApiRenderer.render(api, apiDiv);
        } catch (e) {
            apiDiv.textContent = M.error((<Error>e).message);
        }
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
        this.#renderUsed();
        this.#renderAvailable();
        this.main.projectExplorer.libraryTreeview?.render();
    }

    #add(entry: Entry) {
        this.#run(async () => {
            if (entry.kind == "system") {
                await this.#setSystemLibraries([...(this.workspace.settings.libraries ?? []), entry.systemId!]);
            } else if (entry.kind == "user" && entry.info?.latest_version_id != null) {
                let collision = this.#pythonPackageCollision(entry.info);
                if (collision) throw new Error(collision);
                await this.main.userLibraryManager.setWorkspaceLibraries(this.workspace,
                    [...this.workspace.userLibraryVersionIds, entry.info.latest_version_id]);
            }
        });
    }

    /**
     * Python: the package of a library must not be the package of another library of the workspace or a top level
     * module/folder of the workspace
     */
    #pythonPackageCollision(info: UserLibraryInfo): string | undefined {
        let pkg = info.python_package;
        if (this.#isJava() || !pkg) return undefined;
        if (this.#usedUserLibraries().some(l => l.pythonPackage == pkg)) return M.pythonPackageCollision(pkg);
        let topLevel = this.workspace.getFiles().filter(f => f.parent_folder_id == null).map(f => f.name);
        if (topLevel.some(name => name == pkg || name == pkg + ".py")) return M.pythonPackageCollision(pkg);
        return undefined;
    }

    #remove(entry: Entry) {
        this.#run(async () => {
            if (entry.kind == "system") {
                await this.#setSystemLibraries((this.workspace.settings.libraries ?? []).filter(id => id != entry.systemId));
            } else if (entry.kind == "user" && entry.used) {
                await this.main.userLibraryManager.setWorkspaceLibraries(this.workspace,
                    this.workspace.userLibraryVersionIds.filter(id => id != entry.used!.versionId));
            }
            if (this.#selected && this.#isSelected(entry)) {
                this.#selected = undefined;
                clear(this.#detailsDiv);
            }
        });
    }

    #updateToLatest(library: UserLibrary) {
        this.#run(async () => {
            let latest = library.info.latest_version_id!;
            await this.main.userLibraryManager.setWorkspaceLibraries(this.workspace,
                this.workspace.userLibraryVersionIds.map(id => id == library.versionId ? latest : id));
        });
    }

    /**
     * System libraries are stored in the workspace's settings
     */
    async #setSystemLibraries(libraries: string[]) {
        this.workspace.settings.libraries = libraries;
        this.workspace.saved = false;
        await this.main.networkManager.sendUpdatesAsync(true);
        if (this.main.getCurrentWorkspace() === this.workspace) {
            this.main.userLibraryManager.activateForWorkspace(this.workspace);
            this.main.getCompiler()?.triggerCompile();
        }
    }
}
