import { setLanguageId } from "../../tools/language/LanguageManager";
import { keyNames, shortcutSections, ShortcutsMessages, type Shortcut } from "./language/ShortcutsMessages";

/**
 * Page shortcuts.html: keyboard shortcuts of the IDE, in the language given by the url parameter lang
 * (de, en, fr; the main menu passes the IDE's language).
 */
class ShortcutsPage {
    readonly supportedLanguages = ["de", "en", "fr"];

    search = document.getElementById("sc-search") as HTMLInputElement;
    main = document.getElementById("sc-main")!;
    sections: HTMLElement[] = [];
    menuLinks = new Map<HTMLElement, HTMLAnchorElement>();

    start() {
        const language = this.determineLanguage();
        setLanguageId(language);
        document.documentElement.lang = language;

        this.initStaticTexts();
        this.renderSections();

        this.search.addEventListener("input", () => this.filter());
        this.search.addEventListener("keydown", (e) => {
            if (e.key == "Escape") {
                this.search.value = "";
                this.filter();
            }
        });
        this.main.addEventListener("scroll", () => this.highlightCurrentSection(), { passive: true });
        this.filter();
        this.search.focus();
    }

    determineLanguage(): string {
        const fromUrl = new URLSearchParams(window.location.search).get("lang");
        const fromBrowser = navigator.language?.substring(0, 2);
        return [fromUrl, fromBrowser].find(l => l != null && this.supportedLanguages.includes(l)) ?? "de";
    }

    initStaticTexts() {
        document.title = ShortcutsMessages.pageTitle();
        document.getElementById("sc-heading")!.textContent = ShortcutsMessages.heading();
        document.getElementById("sc-searchCaption")!.textContent = ShortcutsMessages.search();
        this.search.placeholder = ShortcutsMessages.searchPlaceholder();
        document.getElementById("sc-menuHeading")!.textContent = ShortcutsMessages.topics();
        document.getElementById("sc-emptySearch")!.textContent = ShortcutsMessages.emptySearch();

        const subtitle = document.getElementById("sc-subtitle")!;
        subtitle.append(ShortcutsMessages.subtitle() + " ");
        const [beforeCmd, betweenKeys, afterCtrl] = ShortcutsMessages.macHint().split(/§1|§2/);
        subtitle.append(beforeCmd, this.kbd(keyNames.Cmd()), betweenKeys, this.kbd(keyNames.Ctrl()), afterCtrl ?? "");
    }

    renderSections() {
        const menu = document.getElementById("sc-menu")!;
        const emptySearch = document.getElementById("sc-emptySearch")!;

        for (const sectionData of shortcutSections) {
            const section = this.element("section", "sc-section");
            section.id = sectionData.id;
            section.append(this.element("h2", undefined, sectionData.heading()));

            for (const shortcut of sectionData.shortcuts) {
                const row = this.element("div", "sc-row");
                row.append(this.renderKeys(shortcut), this.element("div", "sc-text", shortcut.text()));
                section.append(row);
            }
            this.main.insertBefore(section, emptySearch);
            this.sections.push(section);

            const link = document.createElement("a");
            link.href = "#" + sectionData.id;
            link.append((sectionData.menuCaption ?? sectionData.heading)(), this.element("span", "sc-count"));
            menu.append(link);
            this.menuLinks.set(section, link);
        }
    }

    /** see Shortcut.keys for the syntax */
    renderKeys(shortcut: Shortcut): HTMLElement {
        const keysDiv = this.element("div", "sc-keys");
        const keys = typeof shortcut.keys == "string" ? shortcut.keys : shortcut.keys();

        keys.split(" | ").forEach((combination, i) => {
            if (i > 0) keysDiv.append(this.element("span", "sc-or", ShortcutsMessages.or()));
            combination.split(" / ").forEach((variant, j) => {
                if (j > 0) keysDiv.append(this.element("span", "sc-or", "/"));
                variant.split("+").forEach((key, k) => {
                    if (k > 0) keysDiv.append("+");
                    keysDiv.append(this.kbd(keyNames[key]?.() ?? key));
                });
            });
        });

        return keysDiv;
    }

    filter() {
        const words = this.search.value.toLowerCase().split(/\s+/).filter(w => w.length > 0);
        let total = 0;
        for (const section of this.sections) {
            let visible = 0;
            for (const row of section.querySelectorAll<HTMLElement>(".sc-row")) {
                const text = row.textContent!.toLowerCase();
                const matches = words.every(w => text.includes(w));
                row.hidden = !matches;
                if (matches) visible++;
            }
            section.hidden = visible == 0;
            const link = this.menuLinks.get(section)!;
            link.classList.toggle("sc-disabled", visible == 0);
            link.querySelector(".sc-count")!.textContent = String(visible);
            total += visible;
        }
        document.getElementById("sc-emptySearch")!.style.display = total == 0 ? "block" : "none";
        this.highlightCurrentSection();
    }

    highlightCurrentSection() {
        const top = this.main.getBoundingClientRect().top + 40;
        const visibleSections = this.sections.filter(s => !s.hidden);
        let current = visibleSections[0];
        for (const section of visibleSections) {
            if (section.getBoundingClientRect().top <= top) current = section;
        }
        // at the end of the page the last sections can't scroll up to the top
        if (this.main.scrollTop + this.main.clientHeight >= this.main.scrollHeight - 2) {
            current = visibleSections[visibleSections.length - 1];
        }
        for (const [section, link] of this.menuLinks) link.classList.toggle("sc-selected", section == current);
    }

    kbd(text: string): HTMLElement {
        return this.element("kbd", undefined, text);
    }

    element(tag: string, cssClass?: string, text?: string): HTMLElement {
        const element = document.createElement(tag);
        if (cssClass) element.className = cssClass;
        if (text != null) element.textContent = text;
        return element;
    }
}

new ShortcutsPage().start();
