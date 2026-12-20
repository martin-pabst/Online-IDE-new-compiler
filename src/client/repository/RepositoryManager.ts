import { Main } from "../main/Main.js";
import { ImportRepositoryGUI } from "../main/gui/ImportRepositoryGUI.js";
import { h } from "../spritemanager/gui/Dom.js";
import { RepositoryManagerMessages as M } from "./language/RepositoryMessages.js";
import { RepositoryCheckoutManager } from "./update/RepositoryCheckoutManager.js";
import { RepositorySettingsManager } from "./update/RepositorySettingsManager.js";

type RepositoryManagerMode = "own" | "connect" | "import";

export class RepositoryManager {
    #root: HTMLDivElement;
    #navigation: HTMLDivElement;
    #mode: RepositoryManagerMode = "own";
    #importGui: ImportRepositoryGUI;

    constructor(
        private main: Main,
        private settingsManager: RepositorySettingsManager,
        private checkoutManager: RepositoryCheckoutManager
    ) {
    }

    initGUI() {
        this.#root = <HTMLDivElement>document.getElementById("repositoryManager-div");
        this.#root.classList.add("jo_repo_manager");
        this.#navigation = h("div", {
            class: "jo_repo_managerNavigation jo_repo_scrollable",
            role: "tablist",
            "aria-label": M.caption()
        });

        let header = h("header", { class: "jo_repo_managerHeader" },
            h("div", { class: "jo_repo_managerTitleBlock" },
                h("div", { class: "jo_repo_title", text: M.caption() }),
                h("div", { class: "jo_repo_subtitle", text: M.subtitle() })
            ),
            h("button", {
                class: "jo_repo_button jo_repo_button_default",
                text: M.back(),
                onclick: () => this.#exit()
            })
        );

        let sidebar = h("aside", { class: "jo_repo_managerSidebar" },
            h("div", { class: "jo_repo_sectionHeading" },
                h("span", { text: M.caption() })
            ),
            this.#navigation
        );
        let content = h("main", { class: "jo_repo_managerContent" },
            document.getElementById("updateRepo-div"),
            document.getElementById("checkoutRepo-div"),
            document.getElementById("importRepo-div")
        );

        this.#root.append(header, h("div", { class: "jo_repo_managerBody" }, sidebar, content));
        this.#renderNavigation();
    }

    show() {
        this.#root.style.visibility = "visible";
        document.getElementById("main")?.style.setProperty("visibility", "hidden");
        this.#switchMode("own");
        this.main.windowStateManager.registerOneTimeBackButtonListener(() => this.#close());
        this.#root.focus();
    }

    #renderNavigation() {
        this.#navigation.append(
            this.#navigationItem("own", M.own(), M.ownDescription()),
            this.#navigationItem("connect", M.connect(), M.connectDescription()),
            this.#navigationItem("import", M.import(), M.importDescription())
        );
    }

    #navigationItem(mode: RepositoryManagerMode, title: string, description: string): HTMLButtonElement {
        let item = h("button", {
            class: "jo_repo_managerNavItem" + (this.#mode == mode ? " jo_repo_selected" : ""),
            role: "tab",
            "aria-selected": String(this.#mode == mode),
            onclick: () => this.#switchMode(mode)
        },
            h("span", { class: "jo_repo_managerNavText" },
                h("span", { class: "jo_repo_managerNavTitle", text: title }),
                h("span", { class: "jo_repo_managerNavDescription", text: description })
            )
        );
        item.dataset.mode = mode;
        return item;
    }

    #switchMode(mode: RepositoryManagerMode) {
        this.#mode = mode;
        this.settingsManager.hide(false);
        this.checkoutManager.hide(false);
        document.getElementById("importRepo-div")?.style.setProperty("visibility", "hidden");

        this.#navigation.querySelectorAll<HTMLElement>(".jo_repo_managerNavItem").forEach(item => {
            let selected = item.dataset.mode == mode;
            item.classList.toggle("jo_repo_selected", selected);
            item.setAttribute("aria-selected", String(selected));
        });

        if (mode == "own") this.settingsManager.showEmbedded();
        else if (mode == "connect") this.checkoutManager.showEmbedded();
        else {
            this.#importGui = new ImportRepositoryGUI(this.main, "#importRepo-div", () => this.#exit());
            this.#importGui.show();
        }
    }

    #exit() {
        window.history.back();
    }

    #close() {
        this.settingsManager.hide(false);
        this.checkoutManager.hide(false);
        this.#root.style.visibility = "hidden";
        document.getElementById("importRepo-div")?.style.setProperty("visibility", "hidden");
        document.getElementById("main")?.style.setProperty("visibility", "visible");
    }
}
