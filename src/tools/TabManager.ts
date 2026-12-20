import '/assets/css/tabs.css';

export class TabManager {

    headingsDiv: HTMLDivElement;
    bodiesDiv: HTMLDivElement;

    tabheadingRightDiv: HTMLDivElement;

    tabs: Tab[] = [];

    /**
     * Tab shown last by setActive. Not taken from the css class jo_active: makeTabs (HtmlTools) may move it to the
     * clicked heading before setActive runs, then onHide of the previous tab wouldn't be called.
     */
    #activeTab?: Tab;

    /** "..." button, shown if not all tab headings fit into the available width */
    overflowButton: HTMLDivElement;
    #overflowMenu?: HTMLDivElement;
    #closeMenuListener = (ev: Event) => {
        if (this.#overflowMenu && !this.#overflowMenu.contains(ev.target as Node) && !this.overflowButton.contains(ev.target as Node)) this.closeOverflowMenu();
    };
    #resizeObserver: ResizeObserver;
    #updateScheduled: boolean = false;


    constructor(private container: HTMLElement, public sharedBody: boolean = false) {
        this.container.classList.add('jo_tabs_container');

        this.headingsDiv = document.createElement('div');
        this.headingsDiv.classList.add('jo_tabheadings')
        this.container.appendChild(this.headingsDiv);

        this.bodiesDiv = document.createElement('div');
        this.bodiesDiv.classList.add('jo_tabs')
        this.container.appendChild(this.bodiesDiv);

        this.tabheadingRightDiv = document.createElement('div');
        this.tabheadingRightDiv.classList.add("jo_tabheading-right", "jo_noHeading");
        this.headingsDiv.appendChild(this.tabheadingRightDiv);

        this.overflowButton = document.createElement('div');
        this.overflowButton.classList.add('jo_tabheading', 'jo_tabheading-overflow', 'jo_noHeading');
        this.overflowButton.textContent = '\u22EF';
        this.overflowButton.style.display = 'none';
        this.overflowButton.onclick = (ev) => {
            ev.stopPropagation();
            if (this.#overflowMenu) this.closeOverflowMenu(); else this.openOverflowMenu();
        };
        this.headingsDiv.insertBefore(this.overflowButton, this.tabheadingRightDiv);

        if (typeof ResizeObserver !== 'undefined') {
            this.#resizeObserver = new ResizeObserver(() => this.scheduleOverflowUpdate());
            this.#resizeObserver.observe(this.headingsDiv);
            this.#resizeObserver.observe(this.tabheadingRightDiv);
        }
    }

    scheduleOverflowUpdate() {
        if (this.#updateScheduled) return;
        this.#updateScheduled = true;
        requestAnimationFrame(() => {
            this.#updateScheduled = false;
            this.updateOverflow();
        });
    }

    #isOverflowed(tab: Tab) {
        return tab.headingDiv.classList.contains('jo_tabheading-overflowed');
    }

    /**
     * Hides the headings which don't fit into the width of headingsDiv (the active tab always stays) and shows the
     * "..." button instead, which opens a menu with the hidden tabs.
     */
    updateOverflow() {
        this.#hideOverflowingHeadings();
        this.#markSeparators();
    }

    /**
     * The separator lines between headings (css: .jo_tabheading::after) are left out next to the active heading and
     * behind the last heading. Hidden headings may lie in between, so css sibling selectors don't suffice.
     */
    #markSeparators() {
        let shownTabs = this.tabs.filter(t => t.visible && t.headingDiv.style.display != 'none' && !this.#isOverflowed(t));
        for (let i = 0; i < shownTabs.length; i++) {
            let next = shownTabs[i + 1];
            let classes = shownTabs[i].headingDiv.classList;
            classes.toggle('jo_tabheading-first', i == 0);
            classes.toggle('jo_tabheading-last', !next);
            classes.toggle('jo_tabheading-beforeActive', next?.headingDiv.classList.contains('jo_active') ?? false);
        }
    }

    #hideOverflowingHeadings() {
        for (let tab of this.tabs) tab.headingDiv.classList.remove('jo_tabheading-overflowed');
        this.overflowButton.style.display = 'none';

        let headingsStyle = getComputedStyle(this.headingsDiv);
        // multi-line headings (embedded IDE) and scrolling headings need no menu
        if (headingsStyle.flexWrap != 'nowrap' || headingsStyle.overflowX != 'visible') {
            this.closeOverflowMenu();
            return;
        }

        let available = this.headingsDiv.clientWidth;
        if (available == 0) return; // hidden

        // the right div is positioned absolutely above the right end of the headings
        let rightWidth = this.tabheadingRightDiv.offsetWidth;
        if (rightWidth > 0) available -= rightWidth + 16;

        const widthOf = (el: HTMLElement) => {
            let st = getComputedStyle(el);
            return el.offsetWidth + (parseFloat(st.marginLeft) || 0) + (parseFloat(st.marginRight) || 0);
        };

        let visibleTabs = this.tabs.filter(t => t.visible && t.headingDiv.style.display != 'none');
        let total = 0;
        for (let t of visibleTabs) total += widthOf(t.headingDiv);
        if (total <= available) {
            this.closeOverflowMenu();
            return;
        }

        this.overflowButton.style.display = '';
        available -= widthOf(this.overflowButton);

        let shown = new Set<Tab>();
        if (this.#activeTab && visibleTabs.includes(this.#activeTab)) {
            shown.add(this.#activeTab);
            available -= widthOf(this.#activeTab.headingDiv);
        }
        for (let t of visibleTabs) {
            if (shown.has(t)) continue;
            let w = widthOf(t.headingDiv);
            if (w > available) break; // keep the order: everything behind the first hidden tab is hidden as well
            available -= w;
            shown.add(t);
        }
        for (let t of visibleTabs) {
            if (!shown.has(t)) t.headingDiv.classList.add('jo_tabheading-overflowed');
        }
        this.closeOverflowMenu();
    }

    openOverflowMenu() {
        this.closeOverflowMenu();
        let hidden = this.tabs.filter(t => t.visible && this.#isOverflowed(t));
        if (hidden.length == 0) return;

        let menu = document.createElement('div');
        menu.classList.add('jo_tab-overflow-menu');
        for (let tab of hidden) {
            let item = document.createElement('div');
            item.classList.add('jo_tab-overflow-item');
            item.textContent = tab.headingDiv.textContent;
            item.onclick = (ev) => {
                ev.stopPropagation();
                this.closeOverflowMenu();
                tab.show();
            };
            menu.appendChild(item);
        }
        this.container.appendChild(menu);
        let rect = this.overflowButton.getBoundingClientRect();
        menu.style.top = rect.bottom + 'px';
        let menuWidth = menu.offsetWidth;
        menu.style.left = Math.max(0, Math.min(rect.left, window.innerWidth - menuWidth - 4)) + 'px';
        this.#overflowMenu = menu;
        document.addEventListener('pointerdown', this.#closeMenuListener, true);
    }

    closeOverflowMenu() {
        if (!this.#overflowMenu) return;
        this.#overflowMenu.remove();
        this.#overflowMenu = undefined;
        document.removeEventListener('pointerdown', this.#closeMenuListener, true);
    }

    addTab(tab: Tab) {
        tab.tabManager = this;
        this.tabs.push(tab);
        this.headingsDiv.insertBefore(tab.headingDiv, this.overflowButton);
        if (!this.sharedBody) {
            this.bodiesDiv.appendChild(tab.bodyDiv);
        }
        this.scheduleOverflowUpdate();
    }

    insertIntoRightDiv(element: HTMLElement) {
        this.tabheadingRightDiv.appendChild(element);
    }

    insertIntoHeadingDiv(element: HTMLElement) {
        this.headingsDiv.insertBefore(element, this.overflowButton);
    }

    setActive(tab: Tab) {

        let previousTab = this.#activeTab;
        this.#activeTab = tab;
        for (let tab1 of this.tabs) {
            if (tab1 == tab) continue;
            if (tab1 == previousTab || tab1.headingDiv.classList.contains('jo_active')) {
                if (tab1.onHide) tab1.onHide();
            }
            tab1.headingDiv.classList.remove('jo_active');
            if (!this.sharedBody) tab1.bodyDiv.style.display = 'none';
        }

        tab.headingDiv.classList.add('jo_active');
        if (!this.sharedBody) tab.bodyDiv.style.display = 'flex'
        if (tab.onShow) tab.onShow();

        this.updateOverflow();
    }

    setTabVisible(tab: Tab, visibility: boolean) {
        if(tab.visible == visibility) return;
        
        tab.headingDiv.style.display = visibility ? 'block' : 'none';
        tab.bodyDiv.style.display = visibility ? '' : 'none';
        tab.visible = visibility;
        this.scheduleOverflowUpdate();
        if (!visibility && tab.isActive()) {
            let firstVisibleTab = this.tabs.find(t => t.visible);
            if (firstVisibleTab) this.setActive(firstVisibleTab);
        }
    }

    getTabByName(name: string) {
        return this.tabs.find(t => t.name == name);
    }

}

export class Tab {
    headingDiv: HTMLDivElement;
    bodyDiv: HTMLDivElement;
    tabManager: TabManager;

    visible: boolean = true;

    onShow: () => void;
    onHide: () => void;

    constructor(public name: string, caption: string, cssClasses: string[] = [], withoutBody: boolean = false) {
        this.headingDiv = document.createElement('div');
        this.headingDiv.classList.add('jo_tabheading');
        this.headingDiv.textContent = caption;

        // on pointerdown (like vsc), at the same time as makeTabs (HtmlTools) moves the css class jo_active, so
        // background and separator lines change together
        this.headingDiv.addEventListener('pointerdown', (ev: PointerEvent) => {
            if (ev.button != 0) return;
            this.show();
        });

        if (!withoutBody) {
            this.bodyDiv = document.createElement('div');
            this.bodyDiv.classList.add('jo_tab');
            for (let cssClass of cssClasses) this.bodyDiv.classList.add(cssClass);
        }

    }

    show() {
        this.tabManager.setActive(this);
    }

    isActive(): boolean {
        return this.headingDiv.classList.contains('jo_active');
    }

    setVisible(visibility: boolean) {
        this.tabManager.setTabVisible(this, visibility);
    }


}