import { ProgrammingLanguage } from "../../../compiler/common/programminglanguage/ProgrammingLanguage.js";
import { ProgrammingLanguageManager } from "../../../compiler/common/programminglanguage/ProgrammingLanguageManager.js";
import { getSelectedObject, setSelectItems } from "../../../tools/HtmlTools.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import { Dialog } from "./Dialog.js";
import { WorkspaceSettingsDialogMessages } from "./language/GUILanguage.js";
import jQuery from 'jquery';
import '/assets/css/workspace-settings.css';


export class WorkspaceSettingsDialog {

    $languageSpecificDiv: JQuery<HTMLDivElement>;
    dialog: Dialog;
    selectedLanguage: ProgrammingLanguage;

    resolveWhenClosing: () => void;

    constructor(private workspace: Workspace, private main: Main) {

    }

    open(): Promise<void> {
        let dialog = new Dialog();
        this.dialog = dialog;
        dialog.initAndOpen();
        dialog.$dialog.addClass("jo_workspaceSettingsDialog");
        dialog.$dialog.attr({
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "jo_workspaceSettingsHeading"
        });
        dialog.$dialogMain.attr("role", "document");

        let $header = jQuery('<header class="jo_workspaceSettingsHeader"></header>');
        let $titleBlock = jQuery('<div class="jo_workspaceSettingsTitleBlock"></div>');
        $titleBlock.append(
            jQuery('<h1 id="jo_workspaceSettingsHeading" class="jo_workspaceSettingsTitle"></h1>')
                .text(WorkspaceSettingsDialogMessages.workspaceSettingsHeading()),
            jQuery('<div class="jo_workspaceSettingsSubtitle"></div>')
                .text(WorkspaceSettingsDialogMessages.workspaceSettingsDescription(this.workspace.name))
        );
        $header.append($titleBlock);
        dialog.addDiv($header);

        let $body = jQuery('<div class="jo_workspaceSettingsBody"></div>');
        let $languageSection = jQuery('<section class="jo_workspaceSettingsSection"></section>');
        $languageSection.append(
            jQuery('<div class="jo_workspaceSettingsSectionTitle"></div>')
                .text(WorkspaceSettingsDialogMessages.programmingLanguage())
        );

        let $selectElement: JQuery<HTMLSelectElement> =
            jQuery('<select class="jo_settingsSelect jo_workspaceSettingsSelect"></select>');
        this.selectedLanguage = ProgrammingLanguageManager.getInstance()
            .getLanguageByName(this.workspace.settings.language);

        setSelectItems($selectElement, ProgrammingLanguageManager.getInstance()
            .getLanguagesSelection(this.main, true).map(
                l => ({ value: l.name, caption: l.getTranslatedName(), object: l })
            ), this.selectedLanguage.name);

        $languageSection.append($selectElement);
        $body.append($languageSection);

        let $specificSection =
            jQuery('<section class="jo_workspaceSettingsSection jo_workspaceSettingsSpecific"></section>');
        this.$languageSpecificDiv = jQuery('<div class="jo_workspaceSettingsSpecificBody" aria-live="polite"></div>');
        $specificSection.append(this.$languageSpecificDiv);
        $body.append($specificSection);
        dialog.addDiv($body);

        $selectElement.on("change", () => {
            this.selectedLanguage = <ProgrammingLanguage>getSelectedObject($selectElement);
            this.setupLanguageSpecificDiv();
        });

        this.setupLanguageSpecificDiv();

        let $actions = jQuery('<div class="jo_workspaceSettingsActions"></div>');
        let $cancelButton = jQuery(
            '<button type="button" class="jo_workspaceSettingsButton jo_workspaceSettingsButtonDefault"></button>'
        ).text(WorkspaceSettingsDialogMessages.cancel());
        let $okButton = jQuery(
            '<button type="button" class="jo_workspaceSettingsButton jo_workspaceSettingsButtonPrimary"></button>'
        ).text(WorkspaceSettingsDialogMessages.OK());
        $cancelButton.on("click", () => this.close());
        $okButton.on("click", () => this.applySettings());
        $actions.append($cancelButton, $okButton);
        dialog.addDiv($actions);

        dialog.$dialog.on("click.workspaceSettings", event => {
            if (event.target == dialog.$dialog[0]) this.close();
        });
        dialog.$dialog.on("keydown.workspaceSettings", event => {
            if (event.key == "Escape") {
                event.preventDefault();
                event.stopPropagation();
                this.close();
            }
        });
        window.setTimeout(() => $selectElement[0].focus(), 0);

        return new Promise<void>((resolve) => {
            this.resolveWhenClosing = resolve;
        });

    }

    applySettings() {
        let languageChanged = this.selectedLanguage != this.main.getCurrentProgrammingLanguage();
        let workspaceSettingsChanged =
            this.selectedLanguage.retrieveWorkspaceSettings(this.main, this.$languageSpecificDiv[0], this.workspace);

        if (languageChanged) {
            this.workspace.settings.language = this.selectedLanguage.name;
            this.main.switchProgrammingLanguage(this.selectedLanguage.name);
            if (!this.main.isEmbedded()) {
                (<Main>this.main).projectExplorer.setWorkspaceActive(this.workspace);
            }
        }

        if (languageChanged || workspaceSettingsChanged) {
            this.workspace.saved = false;
            this.main.networkManager.sendUpdatesAsync(true);
        }

        this.close();
    }

    close() {
        this.dialog.$dialog.off(".workspaceSettings");
        this.dialog.$dialog.removeClass("jo_workspaceSettingsDialog");
        this.dialog.$dialog.removeAttr("role aria-modal aria-labelledby");
        this.dialog.close();
        if (this.resolveWhenClosing) {
            this.resolveWhenClosing();
            this.resolveWhenClosing = undefined;
        }
    }

    setupLanguageSpecificDiv() {
        this.$languageSpecificDiv.empty();
        this.selectedLanguage.setupWorkspaceSettings(
            this.dialog, this.main, this.$languageSpecificDiv[0], this.workspace
        );
    }
}