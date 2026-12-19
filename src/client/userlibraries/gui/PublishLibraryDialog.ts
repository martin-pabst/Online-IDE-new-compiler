import { h, clear } from "../../spritemanager/gui/Dom";
import type { Main } from "../../main/Main";
import type { Workspace } from "../../workspace/Workspace";
import { UserLibraryMessages as M } from "../language/UserLibraryMessages";
import { LibraryPublisher, type PublishData } from "../LibraryPublisher";
import { PublishedTo } from "../UserLibraryData";
import { UserLibraryService } from "../UserLibraryService";
import { FullPageView } from "./FullPageView";
import { LibraryApiRenderer } from "./LibraryApiRenderer";

/**
 * "Publish workspace ... as library": name, description, published to (students: private or class), for Python the
 * package folder. Shows the API which will be exported; refuses to publish while the workspace has errors.
 */
export class PublishLibraryDialog extends FullPageView {

    #nameInput: HTMLInputElement;
    #descriptionInput: HTMLTextAreaElement;
    #publishedToSelect: HTMLSelectElement;
    #packageSelect?: HTMLSelectElement;
    #statusDiv: HTMLDivElement;
    #apiDiv: HTMLDivElement;
    #publishButton: HTMLButtonElement;
    #cancelButton: HTMLButtonElement;

    #publisher: LibraryPublisher;
    #data?: PublishData;

    constructor(main: Main, private workspace: Workspace) {
        super(main, "jo_ul_publishDialog");
        this.#publisher = new LibraryPublisher(main);
        this.titleDiv.textContent = M.publishTitle(workspace.name);
        this.subtitleDiv.textContent = M.publishSubtitle();

        this.#nameInput = h("input", { type: "text", class: "createUpdateRepo-inputcolumn", value: workspace.name, maxLength: 100 });
        this.#descriptionInput = h("textarea", { class: "createUpdateRepo-inputcolumn", rows: 4, maxLength: 5000 });
        this.#publishedToSelect = h("select", { class: "createUpdateRepo-inputcolumn" });
        let user = main.user;
        let isStudent = !(user.is_teacher || user.is_admin || user.is_schooladmin);
        this.#publishedToSelect.append(
            h("option", { value: String(PublishedTo.private), text: M.publishedToPrivate() }),
            h("option", { value: String(PublishedTo.class), text: isStudent ? M.publishedToClassStudent() : M.publishedToClassTeacher() }),
            isStudent ? null : h("option", { value: String(PublishedTo.school), text: M.publishedToSchool() })
        );

        this.#statusDiv = h("div", { class: "jo_ul_status" });
        this.#apiDiv = h("div", { class: "jo_ul_apiContainer" });
        this.#publishButton = this.button(M.publish(), "primary", () => this.#publish());
        this.#publishButton.disabled = true;

        let card = h("div", { class: "jo_repo_card jo_ul_publishCard" },
            h("div", { class: "jo_repo_cardTitle", text: M.libraryDetails() }),
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.libraryName() }), this.#nameInput,
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.description() }), this.#descriptionInput,
            h("label", { class: "createUpdateRepo-settingsLabel", text: M.publishedTo() }), this.#publishedToSelect
        );

        if (LibraryPublisher.languageOf(workspace) == "Python") {
            this.#packageSelect = h("select", { class: "createUpdateRepo-inputcolumn", onchange: () => this.#update() });
            card.append(h("label", { class: "createUpdateRepo-settingsLabel", text: M.pythonPackage() }), this.#packageSelect);
        }

        this.body.append(
            h("div", { class: "jo_ul_publishContent jo_repo_scrollable" },
                card,
                h("div", { class: "jo_repo_card jo_ul_publishCard" },
                    h("div", { class: "jo_repo_cardTitle", text: M.exportedApi() }),
                    this.#statusDiv,
                    this.#apiDiv)
            ),
            h("div", { class: "jo_repo_actionbar" },
                this.#cancelButton = this.button(M.cancel(), "default", () => this.close()),
                this.#publishButton)
        );
    }

    protected async onOpen() {
        if (["Java", "Python"].indexOf(LibraryPublisher.languageOf(this.workspace)) < 0) {
            this.#setStatus(M.languageNotSupported(), true);
            return;
        }
        this.#setStatus(M.compiling(), false);
        try {
            await this.#publisher.compile(this.workspace);
        } catch (e) {
            this.#setStatus(M.error((<Error>e).message), true);
            return;
        }

        if (this.#packageSelect) {
            let folders = this.#publisher.pythonPackageFolders(this.workspace);
            for (let folder of folders) this.#packageSelect.append(h("option", { value: folder.name, text: folder.name }));
            if (folders.length == 0) {
                this.#setStatus(M.pythonNeedsFolder(), true);
                return;
            }
        }
        this.#update();
        setTimeout(() => { this.#nameInput.focus(); this.#nameInput.select(); }, 0);
    }

    #setStatus(text: string, isError: boolean, details: string[] = []) {
        clear(this.#statusDiv);
        this.#statusDiv.classList.toggle("jo_ul_error", isError);
        if (text) this.#statusDiv.append(h("div", { text }));
        if (details.length > 0) {
            let list = h("ul", { class: "jo_ul_errorList" });
            for (let d of details.slice(0, 20)) list.append(h("li", { text: d }));
            this.#statusDiv.append(list);
        }
    }

    #update() {
        let pythonPackage = this.#packageSelect?.value;
        if (pythonPackage) this.subtitleDiv.textContent = M.pythonPackageHint(pythonPackage);
        this.#data = this.#publisher.collect(this.workspace, pythonPackage);
        clear(this.#apiDiv);
        this.#publishButton.disabled = true;

        if (this.#data.errors.length > 0) {
            this.#setStatus(M.compileErrors(), true, this.#data.errors);
            return;
        }
        if (this.#data.files.length == 0) {
            this.#setStatus(M.noSourceFiles(), true);
            return;
        }
        this.#setStatus(this.#data.api.classes.length == 0 ? M.noExportedClasses() : "", false);
        LibraryApiRenderer.render(JSON.stringify(this.#data.api), this.#apiDiv);
        this.#publishButton.disabled = false;
    }

    async #publish() {
        let data = this.#data;
        if (!data) return;
        let name = this.#nameInput.value.trim();
        if (name == "") {
            this.#setStatus(M.libraryNameMissing(), true);
            return;
        }
        this.#publishButton.disabled = true;
        try {
            await UserLibraryService.publish({
                workspaceId: this.workspace.id,
                name,
                description: this.#descriptionInput.value,
                publishedTo: Number.parseInt(this.#publishedToSelect.value),
                language: LibraryPublisher.languageOf(this.workspace),
                pythonPackage: this.#packageSelect?.value,
                files: JSON.stringify(data.files),
                api: JSON.stringify(data.api),
                systemLibraries: data.systemLibraries
            });
            clear(this.#apiDiv);
            this.#setStatus(M.published(name), false);
            this.#publishButton.style.display = "none";
            this.#cancelButton.textContent = M.close();
        } catch (e) {
            this.#setStatus(M.error((<Error>e).message), true);
            this.#publishButton.disabled = false;
        }
    }
}
