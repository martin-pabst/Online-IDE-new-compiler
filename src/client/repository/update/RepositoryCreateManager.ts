import jQuery from 'jquery';
import { getSelectedObject, makeDiv, SelectItem, setSelectItems } from "../../../tools/HtmlTools.js";
import { Main } from "../../main/Main.js";
import { FileProtectionMessages } from "../../main/gui/language/FileProtectionMessages.js";
import { Workspace } from "../../workspace/Workspace.js";
import { RepositoryCreateManagerMessages } from '../language/RepositoryMessages.js';

export class RepositoryCreateManager {

    guiReady: boolean = false;

    $mainHeading: JQuery<HTMLDivElement>;
    $mainHeadingSubtitle: JQuery<HTMLDivElement>;
    $settingsDiv: JQuery<HTMLElement>;

    $repoName: JQuery<HTMLInputElement>;
    $repoDescription: JQuery<HTMLTextAreaElement>;
    $repoPublishedTo: JQuery<HTMLSelectElement>;

    $cancelButton: JQuery<HTMLElement>;
    $createButton: JQuery<HTMLElement>;


    publishedToItems: SelectItem[] = [];

    workspace: Workspace;

    constructor(public main: Main) {
    }

    /** repositories don't store the protection of files */
    $protectionWarning: JQuery<HTMLElement>;

    initGUI() {
        this.guiReady = true;
        let that = this;
        let $updateDiv = jQuery('#createRepo-div');
        $updateDiv.addClass('jo_repo_view');

        this.$mainHeading = makeDiv('', "createUpdateRepo-mainHeading");
        let $titleBlock = makeDiv("", "jo_repo_titleBlock");
        $titleBlock.append(makeDiv("", "jo_repo_title", RepositoryCreateManagerMessages.createRepository()));
        $titleBlock.append(this.$mainHeadingSubtitle = makeDiv("", "jo_repo_subtitle"));
        this.$mainHeading.append($titleBlock);
        $updateDiv.append(this.$mainHeading);

        let $content = makeDiv("createRepo-content", "jo_repo_createContent jo_repo_scrollable");
        $updateDiv.append($content);

        this.$settingsDiv = makeDiv('', "createUpdateRepo-settingsDiv jo_repo_card jo_repo_createCard");
        $content.append(this.$settingsDiv);
        this.$settingsDiv.append(makeDiv('', 'jo_repo_cardTitle',
            RepositoryCreateManagerMessages.repositoryDetails()));

        let $nameLabel = jQuery('<label class="createUpdateRepo-settingsLabel" for="createRepo-name"></label>')
            .text(RepositoryCreateManagerMessages.nameOfRepository());
        this.$repoName = jQuery('<input id="createRepo-name" type="text" class="createUpdateRepo-inputcolumn">');
        this.$settingsDiv.append($nameLabel, this.$repoName);

        let $descriptionLabel =
            jQuery('<label class="createUpdateRepo-settingsLabel" for="createRepo-description"></label>')
                .text(RepositoryCreateManagerMessages.description());
        this.$repoDescription =
            jQuery('<textarea id="createRepo-description" class="createUpdateRepo-inputcolumn" rows="4"></textarea>');
        this.$settingsDiv.append($descriptionLabel, this.$repoDescription);

        let $publishedToLabel =
            jQuery('<label class="createUpdateRepo-settingsLabel" for="createRepo-publishedTo"></label>')
                .text(RepositoryCreateManagerMessages.publishedFor());
        this.$repoPublishedTo =
            jQuery('<select id="createRepo-publishedTo" class="createUpdateRepo-inputcolumn"></select>');
        this.$settingsDiv.append($publishedToLabel, this.$repoPublishedTo);

        this.$protectionWarning = jQuery('<div class="jo_repo_protectionWarning"></div>')
            .text(FileProtectionMessages.repositoryLosesProtection());
        this.$settingsDiv.append(this.$protectionWarning);

        let $buttonDiv = makeDiv("createRepo-buttonDiv", "jo_repo_actionbar");
        this.$cancelButton = jQuery(
            '<button type="button" class="jo_repo_button jo_repo_button_default"></button>'
        ).text(RepositoryCreateManagerMessages.cancel());
        this.$createButton = jQuery(
            '<button type="button" class="jo_repo_button jo_repo_button_primary"></button>'
        ).text(RepositoryCreateManagerMessages.create());

        this.$createButton.on("click", () => { that.createButtonClicked() });
        this.$cancelButton.on("click", () => { that.cancelButtonClicked() });
        $buttonDiv.append(this.$cancelButton, this.$createButton);

        $updateDiv.append($buttonDiv);
    }

    show(workspace: Workspace) {

        this.workspace = workspace;

        if (!this.guiReady) {
            this.initGUI();
        }

        let user = this.main.user;
        let isStudent = !(user.is_admin || user.is_schooladmin || user.is_teacher);

        this.publishedToItems =
            [
                { value: "0", object: 0, caption: RepositoryCreateManagerMessages.privateRepository() },
                { value: "1", object: 1, caption: isStudent ? RepositoryCreateManagerMessages.publishedToClassStudents() : RepositoryCreateManagerMessages.publishedToClasses() },
                { value: "2", object: 2, caption: RepositoryCreateManagerMessages.publishedToSchool() },
            ];
        setSelectItems(this.$repoPublishedTo, this.publishedToItems, "0");


        let $synchroDiv = jQuery('#createRepo-div');
        $synchroDiv.css('visibility', 'visible');
        let $mainDiv = jQuery('#main');
        $mainDiv.css('visibility', 'hidden');


        this.initCreateMode(workspace);

        let that = this;
        this.main.windowStateManager.registerOneTimeBackButtonListener(() => {
            that.hide();
        });

        window.setTimeout(() => {
            this.$repoName[0].focus();
            this.$repoName[0].select();
        }, 0);
    }

    initCreateMode(workspace: Workspace) {
        this.$mainHeadingSubtitle.text(
            RepositoryCreateManagerMessages.createRepositoryAndConnectToWorkspace(workspace.name)
        );
        this.$createButton.show();
        this.$protectionWarning.toggle(workspace.getFiles().some(file => file.protection != null));
        this.$repoName.val(workspace.name);
        this.$repoDescription.val("");
    }

    hide() {
        let $synchroDiv = jQuery('#createRepo-div');
        $synchroDiv.css('visibility', 'hidden');
        let $mainDiv = jQuery('#main');
        $mainDiv.css('visibility', 'visible');
    }

    createButtonClicked() {

        let publishedTo: number = getSelectedObject(this.$repoPublishedTo);
        let repoName: string = <string>this.$repoName.val();
        let repoDescription: string = <string>this.$repoDescription.val();

        this.main.networkManager.sendCreateRepository(this.workspace, publishedTo, repoName, repoDescription, (error: string, repository_id?: number) => {
            if (error == null) {
                let projectExplorer = this.main.projectExplorer;
                let node = projectExplorer.workspaceTreeview.findNodeByElement(this.workspace);
                if(node){
                    node.iconClass = this.workspace.getIconClass();
                    this.workspace.renderSynchronizeButton(node);
                }
                projectExplorer.showRepositoryButtonIfNeeded(this.workspace);
                window.history.back(); // close modal window
            } else {
                alert(error);
            }
        });


    }

    cancelButtonClicked() {
        window.history.back(); // close modal window
    }



}