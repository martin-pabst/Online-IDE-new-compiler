import { h } from "../../spritemanager/gui/Dom";
import type { Main } from "../../main/Main";
import '/assets/css/updatecreate-repo.css';
import '/assets/css/userlibraries.css';

/**
 * Full page view in the style of the repository views (they hide #main while they are open). The browser's back
 * button closes it (WindowStateManager.registerOneTimeBackButtonListener), as do the views' own buttons.
 */
export abstract class FullPageView {

    protected root: HTMLDivElement;
    protected titleDiv: HTMLDivElement;
    protected subtitleDiv: HTMLDivElement;
    protected headingButtons: HTMLDivElement;
    protected body: HTMLDivElement;

    #isOpen: boolean = false;

    constructor(protected main: Main, cssClass: string) {
        this.titleDiv = h("div", { class: "jo_repo_title" });
        this.subtitleDiv = h("div", { class: "jo_repo_subtitle" });
        this.headingButtons = h("div", { class: "jo_ul_headingButtons" });
        this.body = h("div", { class: "jo_ul_body" });
        this.root = h("div", { class: "jo_repo_view jo_ul_view " + cssClass },
            h("div", { class: "createUpdateRepo-mainHeading" },
                h("div", { class: "jo_repo_titleBlock" }, this.titleDiv, this.subtitleDiv),
                this.headingButtons
            ),
            this.body
        );
    }

    open() {
        if (this.#isOpen) return;
        this.#isOpen = true;
        document.body.appendChild(this.root);
        let mainDiv = document.getElementById("main");
        if (mainDiv) mainDiv.style.visibility = "hidden";
        this.main.windowStateManager.registerOneTimeBackButtonListener(() => this.#onClosed());
        this.onOpen();
    }

    /** closes the view (via the browser history, like the repository views) */
    close() {
        if (this.#isOpen) window.history.back();
    }

    #onClosed() {
        if (!this.#isOpen) return;
        this.#isOpen = false;
        this.root.remove();
        let mainDiv = document.getElementById("main");
        if (mainDiv) mainDiv.style.visibility = "visible";
        this.onClose();
    }

    protected abstract onOpen(): void;

    protected onClose(): void { }

    protected button(text: string, kind: "default" | "primary" | "danger", onclick: () => void): HTMLButtonElement {
        return h("button", { type: "button", class: "jo_repo_button jo_repo_button_" + kind, text, onclick });
    }

    /**
     * Modal question in the style of the workspace settings dialog, shown over the view. Escape, a click next to the
     * dialog and the cancel button close it without calling onConfirm.
     */
    protected confirm(title: string, text: string, confirmCaption: string, cancelCaption: string, onConfirm: () => void) {
        let backdrop: HTMLDivElement;
        let onKeydown = (ev: KeyboardEvent) => {
            if (ev.key != "Escape") return;
            ev.preventDefault();
            ev.stopPropagation();
            closeModal();
        };
        let closeModal = () => {
            document.removeEventListener("keydown", onKeydown, true);
            backdrop.remove();
        };
        let confirmButton = this.button(confirmCaption, "primary", () => { closeModal(); onConfirm(); });
        backdrop = h("div", { class: "jo_ul_modalBackdrop", role: "dialog", "aria-modal": "true" },
            h("div", { class: "jo_ul_modal" },
                h("div", { class: "jo_ul_modalHeader", text: title }),
                h("div", { class: "jo_ul_modalText", text }),
                h("div", { class: "jo_ul_modalActions" },
                    this.button(cancelCaption, "default", closeModal),
                    confirmButton)));
        backdrop.addEventListener("click", ev => { if (ev.target === backdrop) closeModal(); });
        document.addEventListener("keydown", onKeydown, true);
        this.root.append(backdrop);
        confirmButton.focus();
    }

    protected static formatDate(epochMs: number | undefined): string {
        if (!epochMs) return "";
        return new Date(epochMs).toLocaleString();
    }
}
