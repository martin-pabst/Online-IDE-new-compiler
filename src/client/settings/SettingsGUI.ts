import { Tab, TabManager } from "../../tools/TabManager.ts";
import { ajaxAsync } from "../communication/AjaxHelper.ts";
import { GetSettingsResponse, UpdateSettingsDataRequest, UpdateSettingsDataResponse, UpdateGuiStateRequest } from "../communication/Data.ts";
import { Dialog } from "../main/gui/Dialog.ts";
import { Main } from "../main/Main.ts";
import { SettingsMessages } from "./SettingsMessages.ts";
import { AllSettingsMetadata, GroupOfSettingMetadata, SettingMetadata, SettingValues } from "./SettingsMetadata.ts";
import jQuery from 'jquery';
import '/assets/css/settings.css';
import { getSelectedObject, SelectItem, setSelectItems } from "../../tools/HtmlTools.ts";
import { Treeview } from "../../tools/components/treeview/Treeview.ts";
import { SettingPrecedence, SettingPrecedenceValues, SettingsScope, SettingValue } from "./SettingsStore.ts";
import { SecureJSON } from "../../tools/SecureJSON.ts";
import { highlightTextOccurrences, htmlContainsText, removeTextHighlighting, textContainsIgnoringCase } from "../../tools/TextHighlighter.ts";

type ClassSettings = { classId: number, className: string, settings: SettingValues };

export class SettingsGUI {

    userSettings: SettingValues | null; // settings for user 
    ownClassSettings?: SettingValues | null;
    classSettings?: ClassSettings[] | null; // settings for classes if user is teacher
    schoolSettings?: SettingValues | null; // settings for school if user is schooladmin

    currentScope: SettingsScope = "user"; // current scope of settings, can be user, class or school
    currentSettingsGroup: GroupOfSettingMetadata | null = null; // current settings group in the explorer
    currentSettings: SettingValues | null = null; // current settings for the selected scope
    currentClassId: number | null = null; // current class id if scope is class
    private scopeBeforeSchooladminPage?: SettingsScope; // set while a page for schooladmins only is shown

    $settingsLeftMenuDiv: JQuery<HTMLDivElement>; // left menu for settings tabs
    $settingsMainDiv: JQuery<HTMLDivElement>; // main div for settings content

    settingsExplorer: Treeview<GroupOfSettingMetadata, GroupOfSettingMetadata>;
    tabManager: TabManager;
    schoolSettingsTab: Tab;
    classSettingsTab: Tab;
    userSettingsTab: Tab;

    constructor(private main: Main) {
        this.userSettings = main.settings.values.user || {};
        this.ownClassSettings = main.settings.values.class || {};
        this.schoolSettings = main.settings.values.school || {};
    }

    async open() {
        await this.getSettingsFromServer();

        let dialog = new Dialog();
        dialog.initAndOpen();
        dialog.$dialog.addClass('jo_settingsWindow');

        this.main.windowStateManager.registerOneTimeBackButtonListener(() => {
            dialog.$dialog.removeClass('jo_settingsWindow');
            dialog.close();
        });

        let $header = jQuery('<header class="jo_settingsHeader"></header>');
        let $titleBlock = jQuery('<div class="jo_settingsTitleBlock"></div>');
        $titleBlock.append(jQuery('<div class="jo_settingsTitle"></div>').text(SettingsMessages.SettingsHeading()));
        $titleBlock.append(jQuery('<div class="jo_settingsSubtitle"></div>').text(SettingsMessages.SettingsDescription()));
        $header.append($titleBlock);
        $header.append(
            jQuery('<button class="jo_settingsBackButton"></button>')
                .text(SettingsMessages.BackToCoding())
                .on('click', () => window.history.back())
        );
        dialog.addDiv($header);

        let $scopeArea = jQuery('<div class="jo_settingsScopeArea"></div>');
        $scopeArea.append(jQuery('<div class="jo_settingsSectionTitle"></div>').text(SettingsMessages.Scope()));
        let $tabDiv = jQuery('<div class="jo_settingsScopeTabs"></div>');
        $scopeArea.append($tabDiv);
        dialog.addDiv($scopeArea);

        let $tabBody = jQuery('<div class="jo_settingsTabBody"></div>');
        dialog.addDiv($tabBody);

        let $settingsSidebar = jQuery('<aside class="jo_settingsSidebar"></aside>');
        $settingsSidebar.append(jQuery('<div class="jo_settingsSectionTitle"></div>').text(SettingsMessages.Categories()));
        this.$settingsLeftMenuDiv = jQuery('<div class="jo_settingsLeftMenu jo_scrollable"></div>');
        $settingsSidebar.append(this.$settingsLeftMenuDiv);
        $tabBody.append($settingsSidebar);

        this.$settingsMainDiv = jQuery('<div class="jo_settingsMain jo_scrollable"></div>');
        $tabBody.append(this.$settingsMainDiv);

        this.tabManager = new TabManager($tabDiv[0], true);

        this.userSettingsTab = new Tab('User Settings',SettingsMessages.UserSettingsTabHeading(), []);
        this.userSettingsTab.onShow = () => { this.showSettingsData("user"); };
        this.tabManager.addTab(this.userSettingsTab);
        this.tabManager.setActive(this.userSettingsTab);

        if (this.main.user.is_teacher && this.classSettings && this.classSettings.length > 0) {
            this.classSettingsTab = new Tab('Class Settings', SettingsMessages.ClassSettingsTabHeading(), []);
            this.classSettingsTab.onShow = () => {
                this.showSettingsData("class");
            };
            this.tabManager.addTab(this.classSettingsTab);

            let $selectElement: JQuery<HTMLSelectElement> = jQuery('<select class="jo_settingsSelect"></select>');
            this.classSettingsTab.headingDiv.append($selectElement[0]);

            setSelectItems($selectElement, this.classSettings.map(cs => ({
                value: cs.classId,
                object: cs,
                caption: cs.className
            })).sort((a, b) => a.caption.localeCompare(b.caption)));

            this.currentClassId = this.classSettings[0].classId;

            $selectElement.on('change', () => {
                let cs: ClassSettings = getSelectedObject($selectElement);
                this.currentClassId = cs.classId;
                if (this.currentScope == 'class') {
                    this.showSettingsData();
                }
            })

        }

        if (this.main.user.is_schooladmin && this.schoolSettings) {
            this.schoolSettingsTab = new Tab('School Settings', SettingsMessages.SchoolSettingsTabHeading(), []);
            this.schoolSettingsTab.onShow = () => { this.showSettingsData("school"); };
            this.tabManager.addTab(this.schoolSettingsTab);
        }

        this.initSettingsExplorer();

        // on touch devices focusing the filter would open the on-screen keyboard
        if (!window.matchMedia('(pointer: coarse)').matches) this.settingsExplorer.openFilter();
    }

    async getSettingsFromServer() {
        let response = await ajaxAsync("/servlet/getSettings", {}) as GetSettingsResponse;
        if (response.success) {
            this.classSettings = response.classSettings.map(cs => ({
                classId: cs.classId,
                className: cs.className,
                settings: SecureJSON.parse(cs.settings) ?? {}  // null as long as nothing has been set for the class
            }));
        }
    }

    showSettingsData(scope?: SettingsScope) {
        if (scope) this.currentScope = scope;
        this.$settingsMainDiv.empty();

        if (!this.currentSettingsGroup) return;

        let $groupHeader = jQuery('<div class="jo_settingsGroupHeader"></div>');
        let $groupText = jQuery('<div class="jo_settingsGroupText"></div>');
        $groupText.append(jQuery('<div class="jo_settingsGroupCaption"></div>').text(this.currentSettingsGroup.name()));
        if (this.currentSettingsGroup.description) {
            $groupText.append(jQuery('<div class="jo_settingsGroupDescription"></div>').text(this.currentSettingsGroup.description()));
        }
        $groupHeader.append($groupText);
        if (this.currentSettingsGroup.image) {
            $groupHeader.append(jQuery(`<img class="jo_settingsGroupImage" src="${this.currentSettingsGroup.image}">`));
        }
        this.$settingsMainDiv.append($groupHeader);

        for (let setting of this.currentSettingsGroup.settings) {
            if (setting.settingType === 'caption') {
                this.$settingsMainDiv.append(
                    jQuery('<div class="jo_settingsCaption"></div>').text(setting.identifier)
                );
                continue;
            }
            if (setting.settingType !== 'setting') continue;

            let $settingDiv = jQuery(`<div class="jo_settingDiv"></div>`);
            this.$settingsMainDiv.append($settingDiv);
            this.renderSetting(setting, $settingDiv);
        }

        this.highlightFilterText();
    }

    renderSetting(setting: SettingMetadata, $settingDiv: JQuery<HTMLElement>) {
        if (setting.image) {
            $settingDiv.append(jQuery('<div class="jo_settingClearBoth"></div>'));
            let $img = jQuery(`<img class="jo_settingImage" src="${setting.image}"${setting.imageWidth ? ' style="width: ' + setting.imageWidth + ';"' : ''}>`);
            $settingDiv.append($img);
        }
        $settingDiv.append(jQuery(`<div class="jo_settingCaption">${setting.name()}</div>`));
        if (setting.description) $settingDiv.append(jQuery(`<div class="jo_settingDescription">${setting.description()}</div>`));

        let key = setting.key;
        let currentSettingValue = this.getCurrentSettingValues()[key];
        let defaultSettingValue = this.getDefaultSettingValue(key, !(this.main.user.is_teacher || this.main.user.is_schooladmin));
        let isDisabled = defaultSettingValue.isForced;

        switch (setting.type) {
            case 'boolean':
                let optionCaptions: string[] = [SettingsMessages.OptionTrue(), SettingsMessages.OptionFalse()];
                if (setting.optionTexts) optionCaptions = setting.optionTexts.map(t => t());
                optionCaptions.push(SettingsMessages.OptionDefault() + ": " + (defaultSettingValue.value ? optionCaptions[0] : optionCaptions[1]));
                let optionValues: SettingValue[] = [true, false, undefined]
                this.appendSelectElement($settingDiv, optionCaptions, optionValues, currentSettingValue,
                    async (selectedValue, $savingMessage) => {
                        await this.storeAndSave(setting, setting.key, selectedValue, $savingMessage);
                    }, isDisabled)
                break;
            case 'string':
                this.appendInputElement($settingDiv, <string>currentSettingValue, <string>defaultSettingValue.value,
                    async (selectedValue, $savingMessage) => {
                        await this.storeAndSave(setting, setting.key, selectedValue, $savingMessage)
                    }, isDisabled)
                break;
            case 'enumeration':
                let optionCaptions1: string[] = setting.optionTexts.map(t => t());
                let defaultSettingIndex = setting.optionValues.indexOf(defaultSettingValue.value);
                if(defaultSettingIndex == -1) defaultSettingIndex =  0;
                optionCaptions1.push(SettingsMessages.OptionDefault() + ": " + optionCaptions1[defaultSettingIndex]);
                let optionValues1: SettingValue[] = setting.optionValues.slice();
                optionValues1.push(undefined);

                this.appendSelectElement($settingDiv, optionCaptions1, optionValues1, currentSettingValue,
                    async (selectedValue, $savingMessage) => {
                        await this.storeAndSave(setting, setting.key, selectedValue, $savingMessage);
                    }, isDisabled)
                break;
            case 'checkboxlist':
                this.appendCheckboxList($settingDiv, setting.optionTexts.map(t => t()), <string[]>setting.optionValues,
                    <string[] | undefined>currentSettingValue, <string[]>defaultSettingValue.value ?? [],
                    async (selectedValue, $savingMessage) => {
                        await this.storeAndSave(setting, setting.key, selectedValue, $savingMessage);
                    }, isDisabled)
                break;
        }

        if(setting.image){
            $settingDiv.append(jQuery('<div class="jo_settingClearBoth"></div>'));
        }

        if(isDisabled){
            let $disabledMessage = jQuery(`<div class="jo_settingDisabledMessage">${SettingsMessages.SettingDisabledByHigherPrecedence()}</div>`);
            $settingDiv.append($disabledMessage);
        }

    }

    async storeAndSave(setting: SettingMetadata, key: string, selectedValue: SettingValue, $savingMessage: JQuery<HTMLDivElement>) {
        let oldValue = this.getCurrentSettingValues()[key];
        if (oldValue !== selectedValue) {
            this.getCurrentSettingValues()[key] = selectedValue;

            // If the setting has an action, execute it
            if (setting.action) {
                setting.action(this.main, selectedValue);
            }

            let request: UpdateSettingsDataRequest = {
                userId: this.currentScope == 'user' ? this.main.user.id : undefined,
                klasseId: this.currentScope == 'class' ? this.currentClassId : undefined,
                schuleId: this.currentScope == 'school' ? this.main.user.schule_id : undefined,
                settings:  SecureJSON.stringify(this.getCurrentSettingValues())
            }

            $savingMessage.text(SettingsMessages.Saving() + '...');
            $savingMessage.css('color', 'var(--loginMessageColor)');
            $savingMessage.show();
            let response: UpdateSettingsDataResponse = await ajaxAsync('/servlet/updateSettings', request);
            if(response.success){
                $savingMessage.text(`-> ${SettingsMessages.Saved()} ✓`);
                $savingMessage.css('color', 'var(--loginButtonBackground)')
            }
        }
    }

    wrapWithSavingMessageAndAppendToParent($element: JQuery<HTMLElement>, $parent: JQuery<HTMLElement>): JQuery<HTMLDivElement> {
        let $wrapper = jQuery(`<div class='jo_settingsWrapper'></div>`);
        $wrapper.append($element);
        let $savingMessage: JQuery<HTMLDivElement> = jQuery(`<div class='jo_settingsSavingMessage'></div>`);
        $wrapper.append($savingMessage);
        $savingMessage.hide();
        $parent.append($wrapper);

        $element.on('click', () => {
            $savingMessage.text('');
        })

        return $savingMessage;

    }

    appendInputElement($parent: JQuery<HTMLElement>, currentValue: string, defaultValue: string,
        onChangedCallback: (selectedValue: SettingValue, $savingMessage: JQuery<HTMLDivElement>) => Promise<void>,
        isDisabled: boolean = false
    ) {
        let disabledString = isDisabled ? " disabled" : "";
        let $inputElement: JQuery<HTMLInputElement> = jQuery(`<input type='text' placeholder='default: ${defaultValue}' class='jo_settingsInput' ${disabledString}>`);
        if (typeof currentValue !== 'undefined') $inputElement.val(currentValue);
        let $savingMessage = this.wrapWithSavingMessageAndAppendToParent($inputElement, $parent);
        $inputElement.on('focusout', async () => {
            let value = $inputElement.val();
            if (value == '') value = undefined; // default-value!
            await onChangedCallback(<string>value, $savingMessage);
        })

        $inputElement.on('change', () => {
            $savingMessage.hide();
        })
    }

    appendSelectElement($parent: JQuery<HTMLElement>,
        optionCaptions: string[],
        optionValues: SettingValue[],
        selectedValue: SettingValue,   // undefined -> defaultCaption 
        onChangedCallback: (selectedValue: SettingValue, $savingMessage: JQuery<HTMLDivElement>) => Promise<void>,
        isDisabled: boolean = false
    ) {

        let disabledString = isDisabled ?  " disabled" : "";

        let $selectElement: JQuery<HTMLSelectElement> = jQuery(`<select class="jo_settingsSelect"${disabledString}></select>`);

        let $savingMessage = this.wrapWithSavingMessageAndAppendToParent($selectElement, $parent);

        let selectItems: SelectItem[] = [];
        for (let i = 0; i < optionValues.length; i++) {
            selectItems.push({
                value: "" + optionValues[i],
                caption: optionCaptions[i],
                object: optionValues[i]
            })
        }

        setSelectItems($selectElement, selectItems)

        let selectedIndex: number = selectItems.findIndex(item => item.object === selectedValue);
        $selectElement[0].selectedIndex = selectedIndex;

        $selectElement.on('change',
            async () => {
                await onChangedCallback(getSelectedObject($selectElement), $savingMessage);
            }
        );

    }


    /**
     * One checkbox per option below a checkbox "default". As long as "default" is checked, the setting has no value of
     * its own (undefined) and the options show the default; changing an option unchecks "default".
     */
    appendCheckboxList($parent: JQuery<HTMLElement>,
        optionCaptions: string[],
        optionValues: string[],
        checkedValues: string[] | undefined,   // undefined -> default
        defaultValues: string[],
        onChangedCallback: (checkedValues: string[] | undefined, $savingMessage: JQuery<HTMLDivElement>) => Promise<void>,
        isDisabled: boolean = false
    ) {
        let $list: JQuery<HTMLElement> = jQuery('<div class="jo_settingsCheckboxList"></div>');

        let addCheckbox = (caption: string): HTMLInputElement => {
            let $checkbox: JQuery<HTMLInputElement> = jQuery('<input type="checkbox">');
            $checkbox.prop('disabled', isDisabled);
            $list.append(jQuery('<label></label>').append($checkbox, jQuery('<span></span>').text(caption)));
            return $checkbox[0];
        }

        let defaultCaptions = optionCaptions.filter((_, i) => defaultValues.includes(optionValues[i]));
        let defaultCheckbox = addCheckbox(SettingsMessages.OptionDefault() + ": "
            + (defaultCaptions.join(", ") || SettingsMessages.CheckboxListNothingChecked()));
        defaultCheckbox.parentElement.classList.add('jo_settingsCheckboxList_default');
        let optionCheckboxes = optionCaptions.map(addCheckbox);

        let showValues = (values: string[] | undefined) => {
            defaultCheckbox.checked = values === undefined;
            optionCheckboxes.forEach((cb, i) => cb.checked = (values ?? defaultValues).includes(optionValues[i]));
        }
        showValues(checkedValues);

        let $savingMessage = this.wrapWithSavingMessageAndAppendToParent($list, $parent);

        $list.on('change', async (event) => {
            let useDefault = event.target === defaultCheckbox && defaultCheckbox.checked;
            let values = useDefault ? undefined : optionValues.filter((_, i) => optionCheckboxes[i].checked);
            showValues(values);
            await onChangedCallback(values, $savingMessage);
        });
    }

    getDefaultSettingValue(key: string, userIsStudent: boolean):{value: SettingValue, isForced: boolean} {
        let value: SettingValue = undefined;
        let settingsPrecedence: SettingPrecedence = SettingPrecedenceValues[key] || 'userClassSchoolDefault';

        let isForced: boolean = false;

        if (this.currentScope == 'user' && this.ownClassSettings) {
            value = this.ownClassSettings[key];
            if(typeof value != 'undefined' && settingsPrecedence === 'classSchoolUserDefault') isForced = true;
        }
        if (typeof value == 'undefined' && this.currentScope != 'school') {
            value = this.schoolSettings[key];
            if(typeof value != 'undefined' && settingsPrecedence === 'classSchoolUserDefault') isForced = true;
        }

        if (typeof value == 'undefined') {
            value = this.main.settings.values.default[key];
        }

        return { value: value, isForced: isForced && userIsStudent };
    }

    getCurrentSettingValues(): SettingValues {
        switch (this.currentScope) {
            case 'user': return this.userSettings;
            case 'class': if (!(this.main.user.is_schooladmin || this.main.user.is_admin || this.main.user.is_teacher)) return this.ownClassSettings;
                return this.classSettings.find(cs => cs.classId == this.currentClassId)?.settings || {};
            case 'school': return this.schoolSettings;
        }
        return {};
    }

    /** true: the detail page of the group contains filterText. Dropdown entries don't count. */
    settingsPageContains(group: GroupOfSettingMetadata, filterText: string): boolean {
        let texts: string[] = [group.name(), group.description?.()];   // rendered as text
        let htmlTexts: string[] = [];

        for (let setting of group.settings) {
            if (setting.settingType === 'caption') texts.push(setting.identifier());
            if (setting.settingType !== 'setting') continue;
            htmlTexts.push(setting.name(), setting.description?.());
            if (setting.type === 'checkboxlist') texts.push(...setting.optionTexts.map(t => t()));
        }

        return texts.some(text => text && textContainsIgnoringCase(text, filterText))
            || htmlTexts.some(html => html && htmlContainsText(html, filterText));
    }

    /** marks the text of the settings explorer's filter in the detail page */
    highlightFilterText() {
        let mainDiv = this.$settingsMainDiv[0];
        removeTextHighlighting(mainDiv, 'jo_settingsFilterMatch');
        let filterText = this.settingsExplorer?.getFilterText();
        if (filterText) highlightTextOccurrences(mainDiv, filterText, 'jo_settingsFilterMatch');
    }

    /** scrolls the detail page to the first marked text, if none of the marked texts is visible */
    scrollToFilterMatch() {
        let mainDiv = this.$settingsMainDiv[0];

        let scroll = () => {
            let matches = Array.from(mainDiv.querySelectorAll('.jo_settingsFilterMatch'));
            if (matches.length == 0) return;
            let viewport = mainDiv.getBoundingClientRect();
            let isVisible = (rect: DOMRect) => rect.top >= viewport.top && rect.bottom <= viewport.bottom;
            if (matches.some(match => isVisible(match.getBoundingClientRect()))) return;
            let first = matches[0].getBoundingClientRect();
            mainDiv.scrollTop += first.top - viewport.top - (viewport.height - first.height) / 2;
        }

        scroll();
        // images which aren't loaded yet move the texts
        mainDiv.querySelectorAll('img').forEach(img => {
            if (!img.complete) img.addEventListener('load', scroll, { once: true });
        });
    }

    initSettingsExplorer() {
        this.settingsExplorer = new Treeview(this.$settingsLeftMenuDiv[0], {
            withSelection: true,
            selectMultiple: false,
            captionLine: {
                enabled: true,
                text: ""
            },
            filterAlwaysVisible: true,
            buttonAddElements: false,
            buttonAddFolders: false,
            withFolders: true,
            withDeleteButtons: false,
            isDragAndDropSource: false,
            orderBy: "comparator"
        })

        for (let settingsGroup of AllSettingsMetadata.filter(sg => sg.settingType === 'group')) {

            if(settingsGroup.isSchooladminOnly && !this.main.user.is_schooladmin) continue; // Skip schooladmin-only groups for non-schooladmin users

            this.addSettingsToExplorer(settingsGroup);
        }

        this.settingsExplorer.filterMatchCallback = (filterText, group) => this.settingsPageContains(group, filterText);
        this.settingsExplorer.filterChangedCallback = () => {
            this.highlightFilterText();
            this.scrollToFilterMatch();
        };

        this.settingsExplorer.nodeClickedCallback = (element: GroupOfSettingMetadata) => {
            if (element != this.currentSettingsGroup) this.$settingsMainDiv.scrollTop(0);
            this.currentSettingsGroup = element;
            if(element.isSchooladminOnly){
                this.scopeBeforeSchooladminPage ??= this.currentScope;
                this.tabManager.setActive(this.schoolSettingsTab);
                this.classSettingsTab?.setVisible(false);
                this.userSettingsTab.setVisible(false);
            } else {
                this.classSettingsTab?.setVisible(this.main.user.is_teacher);
                this.userSettingsTab.setVisible(true);
                this.returnToScopeBeforeSchooladminPage();
            }
            this.showSettingsData();
        }

        let firstSettingsGroup = this.findFirstSettingsGroup(
            AllSettingsMetadata.filter(group => !group.isSchooladminOnly || this.main.user.is_schooladmin)
        );
        if (firstSettingsGroup) {
            this.settingsExplorer.selectElement(firstSettingsGroup, true);
        }
    }

    private returnToScopeBeforeSchooladminPage() {
        if (!this.scopeBeforeSchooladminPage) return;
        let tabs: Record<string, Tab | undefined> = { user: this.userSettingsTab, class: this.classSettingsTab, school: this.schoolSettingsTab };
        let tab = tabs[this.scopeBeforeSchooladminPage];
        this.scopeBeforeSchooladminPage = undefined;
        if (tab) this.tabManager.setActive(tab);
    }

    findFirstSettingsGroup(groups: GroupOfSettingMetadata[]): GroupOfSettingMetadata | null {
        for (let group of groups) {
            if (group.settings.some(setting => setting.settingType !== 'group')) return group;
            let childGroups = group.settings.filter(
                (setting): setting is GroupOfSettingMetadata => setting.settingType === 'group'
            );
            let child = this.findFirstSettingsGroup(childGroups);
            if (child != null) return child;
        }
        return null;
    }

    addSettingsToExplorer(settingsGroup: GroupOfSettingMetadata, parent: GroupOfSettingMetadata | null = null) {


        this.settingsExplorer.addNode(settingsGroup.settings.find(s => s.settingType === 'group') != null,
            settingsGroup.name(), undefined, settingsGroup, parent);

        settingsGroup.settings.filter(s => s.settingType === 'group').forEach(childGroup => {
            this.addSettingsToExplorer(childGroup, settingsGroup);
        });

    }


}