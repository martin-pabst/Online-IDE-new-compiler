import { h } from './Dom.js';
import { SpriteManagerMessages as M } from './SpriteManagerMessages.js';

export type DialogButton<T> = {
    caption: string,
    value: T,
    kind?: "primary" | "danger" | "default"
}

/**
 * Modal dialog inside the sprite manager. Escape or a click on the backdrop closes it with closeValue.
 */
export class ModalDialog {

    backdrop: HTMLDivElement;
    dialog: HTMLDivElement;
    body: HTMLDivElement;
    buttonRow: HTMLDivElement;

    #onClose: () => void;
    #keyListener = (ev: KeyboardEvent) => {
        if (ev.key == "Escape") {
            ev.stopPropagation();
            ev.preventDefault();
            this.#onClose?.();
        }
    };

    constructor(parent: HTMLElement, title: string, cssClass: string = "") {
        this.backdrop = h("div", { class: "jo_spm_backdrop" });
        this.dialog = h("div", { class: "jo_spm_dialog " + cssClass, role: "dialog", "aria-modal": "true", tabindex: "-1" },
            h("div", { class: "jo_spm_dialogTitle", text: title }),
            this.body = h("div", { class: "jo_spm_dialogBody" }),
            this.buttonRow = h("div", { class: "jo_spm_dialogButtons" })
        );
        this.backdrop.append(this.dialog);
        this.backdrop.addEventListener("pointerdown", (ev) => {
            if (ev.target == this.backdrop) this.#onClose?.();
        });
        this.dialog.addEventListener("keydown", this.#keyListener);
        // keys typed into the dialog must not reach the sprite manager's shortcuts
        this.dialog.addEventListener("keydown", ev => ev.stopPropagation());
        parent.append(this.backdrop);
    }

    setOnClose(onClose: () => void) {
        this.#onClose = onClose;
    }

    addButton(caption: string, kind: "primary" | "danger" | "default", onClick: () => void): HTMLButtonElement {
        let button = h("button", { class: "jo_spm_button jo_spm_button_" + kind, text: caption, onclick: onClick });
        this.buttonRow.append(button);
        return button;
    }

    focus(element?: HTMLElement) {
        setTimeout(() => (element ?? this.dialog).focus(), 0);
    }

    close() {
        this.backdrop.remove();
    }
}

/**
 * Shows a message with buttons; resolves to the value of the pressed button (closeValue on Escape).
 */
export function choose<T>(parent: HTMLElement, title: string, message: string | Node, buttons: DialogButton<T>[], closeValue: T): Promise<T> {
    return new Promise(resolve => {
        let dialog = new ModalDialog(parent, title, "jo_spm_smallDialog");
        dialog.body.append(typeof message == "string" ? h("p", { text: message }) : message);
        let finish = (value: T) => { dialog.close(); resolve(value); };
        dialog.setOnClose(() => finish(closeValue));
        let focusButton: HTMLButtonElement;
        for (let b of buttons) {
            let button = dialog.addButton(b.caption, b.kind ?? "default", () => finish(b.value));
            if (b.kind == "primary" || !focusButton) focusButton = button;
        }
        dialog.focus(focusButton);
    });
}

/**
 * Asks for a text; validate returns an error message or null. Resolves to null if canceled.
 */
export function promptText(parent: HTMLElement, title: string, label: string, initialValue: string,
    okCaption: string, validate: (value: string) => string | null, hint?: string): Promise<string | null> {

    return new Promise(resolve => {
        let dialog = new ModalDialog(parent, title, "jo_spm_smallDialog");
        let input = h("input", { type: "text", class: "jo_spm_input jo_spm_wideInput", spellcheck: false, autocomplete: "off" });
        input.value = initialValue;
        let error = h("div", { class: "jo_spm_fieldError" });

        dialog.body.append(
            h("label", { class: "jo_spm_fieldLabel" }, label, input),
            error,
            hint ? h("div", { class: "jo_spm_hint", text: hint }) : null
        );

        let finish = (value: string | null) => { dialog.close(); resolve(value); };
        dialog.setOnClose(() => finish(null));

        dialog.addButton(M.cancel(), "default", () => finish(null));
        let okButton = dialog.addButton(okCaption, "primary", () => submit());

        let check = (): boolean => {
            let message = validate(input.value.trim());
            error.textContent = message ?? "";
            input.classList.toggle("jo_spm_invalid", message != null);
            okButton.disabled = message != null;
            return message == null;
        };

        let submit = () => {
            if (check()) finish(input.value.trim());
        };

        input.addEventListener("input", check);
        input.addEventListener("keydown", ev => {
            if (ev.key == "Enter") { ev.preventDefault(); submit(); }
        });
        check();
        dialog.focus(input);
        setTimeout(() => input.select(), 0);
    });
}
