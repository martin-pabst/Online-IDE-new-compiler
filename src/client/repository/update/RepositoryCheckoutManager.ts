import jQuery from 'jquery';
import { getSelectedObject, makeDiv, setSelectItems } from "../../../tools/HtmlTools.js";
import { ajax } from "../../communication/AjaxHelper.js";
import { AttachWorkspaceToRepositoryRequest, AttachWorkspaceToRepositoryResponse, GetRepositoryListRequest, GetRepositoryListResponse, RepositoryInfo } from "../../communication/Data.js";
import { Main } from "../../main/Main.js";
import { Workspace } from "../../workspace/Workspace.js";
import { RepocheckoutManagerMessages } from '../language/RepositoryMessages.js';


export class RepositoryCheckoutManager {

    guiReady: boolean = false;

    $mainHeading: JQuery<HTMLDivElement>;

    $repoListDiv: JQuery<HTMLElement>;
    $repoCount: JQuery<HTMLElement>;

    $exitButton: JQuery<HTMLElement>;
    $checkoutButton: JQuery<HTMLElement>;

    $workspaceDropdown: JQuery<HTMLSelectElement>;
    $filterButtonDiv: JQuery<HTMLElement>;
    $filterInput: JQuery<HTMLInputElement>;

    filterbuttonOptions = [RepocheckoutManagerMessages.all(), RepocheckoutManagerMessages.private(), 
        RepocheckoutManagerMessages.accessableForClass(), RepocheckoutManagerMessages.accessableForSchool()];

    workspace: Workspace;

    repositories: RepositoryInfo[] = [];
    $codeInput: JQuery<HTMLElement>;

    constructor(public main: Main) {
    }

    initGUI() {
        this.guiReady = true;
        let that = this;
        let $checkoutDiv = jQuery('#checkoutRepo-div');
        $checkoutDiv.addClass('jo_repo_view');

        $checkoutDiv.append(this.$mainHeading = makeDiv('checkoutRepo-mainHeading', "createUpdateRepo-mainHeading", ""));
        let $headingBlock = makeDiv("", "jo_repo_titleBlock");
        $headingBlock.append(makeDiv("", "jo_repo_title", RepocheckoutManagerMessages.caption()));
        $headingBlock.append(makeDiv("", "jo_repo_subtitle", RepocheckoutManagerMessages.subtitle()));
        this.$mainHeading.append($headingBlock);
        this.$mainHeading.append(this.$exitButton = makeDiv("", "jo_repo_button jo_repo_button_default", RepocheckoutManagerMessages.backToCoding()));
        this.$exitButton.on("click", () => { that.exitButtonClicked() })


        let $divBelow = makeDiv("checkoutRepo-divBelow", "jo_repo_checkoutBody");
        $checkoutDiv.append($divBelow);

        let $controls = makeDiv("", "jo_repo_checkoutControls");
        $divBelow.append($controls);

        let $targetCard = makeDiv("", "jo_repo_card jo_repo_checkoutCard");
        $controls.append($targetCard);
        $targetCard.append(makeDiv("", "jo_repo_cardTitle", RepocheckoutManagerMessages.target()));

        let $chooseWorkspaceDiv = makeDiv("", "checkoutRepo-chooseDiv");
        $targetCard.append($chooseWorkspaceDiv);
        $chooseWorkspaceDiv.append(makeDiv("", "checkoutRepo-minorHeading", RepocheckoutManagerMessages.connectThisWorkspaceToRepository()));
        this.$workspaceDropdown = jQuery('<select></select>');
        $chooseWorkspaceDiv.append(this.$workspaceDropdown);

        let $codeDiv = makeDiv("", "checkoutRepo-chooseDiv");
        $targetCard.append($codeDiv);
        $codeDiv.append(makeDiv("", "checkoutRepo-minorHeading", RepocheckoutManagerMessages.inputRepositoryCode()));
        this.$codeInput = jQuery('<input type="text"></input>');
        $codeDiv.append(this.$codeInput);

        this.$codeInput.on("input", (e) => {
            let text = that.$codeInput.val();
            if(text == ''){
                this.$repoListDiv.show();
            } else {
                this.$repoListDiv.hide();
            }
        });

        let $targetActions = makeDiv("", "jo_repo_checkoutTargetActions");
        $targetCard.append($targetActions);
        $targetActions.append(this.$checkoutButton = makeDiv("", "jo_repo_button jo_repo_button_primary", RepocheckoutManagerMessages.checkout()));
        this.$checkoutButton.on("click", () => { that.checkoutButtonClicked() })

        let $filterCard = makeDiv("", "jo_repo_card jo_repo_checkoutCard");
        $controls.append($filterCard);
        $filterCard.append(makeDiv("", "jo_repo_cardTitle", RepocheckoutManagerMessages.filters()));

        let $publishedToFilterDiv = makeDiv("", "checkoutRepo-chooseDiv checkoutRepo-filterDiv");
        $filterCard.append($publishedToFilterDiv);
        $publishedToFilterDiv.append(makeDiv("", "checkoutRepo-minorHeading", RepocheckoutManagerMessages.showTheseRepositories()));
        this.$filterButtonDiv = jQuery('<fieldset></fieldset>');
        $publishedToFilterDiv.append(this.$filterButtonDiv);

        this.filterbuttonOptions.forEach((value, index) => {
            let $radioButton = jQuery(`<input type="radio" id="b${index}" name="publishedFilter" value="${index}" ${index == 0 ? "checked" : ""}>`);
            $radioButton.data('value', index);
            $radioButton.on("change", (e) => {
                that.showRepositories();
            })
            this.$filterButtonDiv.append($radioButton);
            this.$filterButtonDiv.append(jQuery(`<label for="b${index}">${value}</label>`));
        })

        let $inputFilterDiv = makeDiv("", "checkoutRepo-chooseDiv");
        $filterCard.append($inputFilterDiv);
        $inputFilterDiv.append(makeDiv("", "checkoutRepo-minorHeading", RepocheckoutManagerMessages.filterSearch()));
        this.$filterInput = jQuery('<input type="text"></input>');
        $inputFilterDiv.append(this.$filterInput);

        this.$filterInput.on("input", (e) => {
            that.showRepositories();
        });

        let $repositoriesCard = makeDiv("", "jo_repo_card jo_repo_repositoryCard");
        $divBelow.append($repositoriesCard);
        let $listHeading = makeDiv("", "jo_repo_sectionHeading");
        $listHeading.append(makeDiv("", "", RepocheckoutManagerMessages.repositories()));
        $listHeading.append(this.$repoCount = makeDiv("", "jo_repo_badge", "0"));
        $repositoriesCard.append($listHeading);
        this.$repoListDiv = makeDiv('checkoutRepo-repoListDiv', 'jo_scrollable jo_repo_scrollable');
        $repositoriesCard.append(this.$repoListDiv);

    }

    show(workspace: Workspace) {
        this.open(workspace, true);
    }

    showEmbedded(workspace: Workspace = null) {
        this.open(workspace, false);
    }

    private open(workspace: Workspace, standalone: boolean) {

        if (!this.guiReady) {
            this.initGUI();
        }

        let $checkoutDiv = jQuery('#checkoutRepo-div');
        $checkoutDiv.css('visibility', 'visible');
        if (standalone) jQuery('#main').css('visibility', 'hidden');

        let user = this.main.user;

        let grlq: GetRepositoryListRequest = {
            onlyOwnRepositories: false
        }

        this.$repoListDiv.empty();
        let that = this;
        ajax('getRepositoryList', grlq, (response: GetRepositoryListResponse) => {

            this.repositories = response.repositories;

            this.showRepositories();

        });

        // Init Workspace-Dropdown
        this.$workspaceDropdown.empty();
        setSelectItems(this.$workspaceDropdown, [{
            caption: RepocheckoutManagerMessages.createNewWorkspace(),
            object: null,
            value: -1
        }].concat(this.main.workspaceList.filter(ws => ws.repository_id == null && !ws.isFolder && ws.mayUseRepository()).map(ws => {
            return {
                caption: ws.name,
                object: ws,
                value: ws.id
            }
        }))
        , -1);

        if (standalone) {
            this.main.windowStateManager.registerOneTimeBackButtonListener(() => that.hide());
        }

    }


    showRepositories(){

        let that = this;

        this.$repoListDiv.find('.checkoutRepo-repoListItem').remove();

        let published_to = this.$filterButtonDiv.find('input:checked').data('value') - 1;

        let filteredRepositories: RepositoryInfo[] = published_to < 0 ? this.repositories :
            this.repositories.filter(repoInfo => repoInfo.published_to == published_to);

        let filterSearch: string = <string>this.$filterInput.val();
        filterSearch = filterSearch.toLocaleLowerCase();

        if(filterSearch != ""){
            filteredRepositories = filteredRepositories.filter(
                repInfo => [repInfo.owner_username , repInfo.owner_name , repInfo.name , repInfo.description].join(" ").toLocaleLowerCase().indexOf(filterSearch) >= 0
            )
        }

        filteredRepositories.forEach(repInfo => {
            let $div = makeDiv('', 'checkoutRepo-repoListItem jo_repo_repositoryItem');
            let $divLeft = makeDiv('', 'checkoutRepo-repoListItemLeft');
            $div.append($divLeft);

            $divLeft.append(makeDiv('', 'checkoutRepo-repoListName', repInfo.name));
            $divLeft.append(makeDiv('', 'checkoutRepo-repoListOwner', repInfo.owner_name + " (" + repInfo.owner_username + ")"));

            let $divRight = makeDiv('', 'checkoutRepo-repoListItemRight', repInfo.description);
            $div.append($divRight);
            $div.append(makeDiv('', 'jo_repo_badge jo_repo_visibility', this.filterbuttonOptions[repInfo.published_to + 1] ?? ""));

            this.$repoListDiv.append($div);
            $div.data('repoInfo', repInfo);
            $div.on("click", () => {
                that.selectRepository($div, repInfo);
            })
        });

        this.$repoCount.text(String(filteredRepositories.length));
        if (filteredRepositories.length == 0) {
            this.$repoListDiv.append(makeDiv("", "jo_repo_emptyState", RepocheckoutManagerMessages.noRepositories()));
        }
        this.selectFirstRepository();

    }

    selectRepository($repoDiv: JQuery<HTMLDivElement>, repInfo: RepositoryInfo) {
        this.$repoListDiv.find('.checkoutRepo-repoListItem').removeClass('active');
        if($repoDiv != null){
            $repoDiv.addClass('active');
        }
    }

    selectFirstRepository(){
        this.$repoListDiv.find('.checkoutRepo-repoListItem').removeClass('active');
        this.$repoListDiv.find('.checkoutRepo-repoListItem').first().addClass('active');
    }

    hide(restoreMain: boolean = true) {
        let $synchroDiv = jQuery('#checkoutRepo-div');
        $synchroDiv.css('visibility', 'hidden');
        if (restoreMain) jQuery('#main').css('visibility', 'visible');
    }

    checkoutButtonClicked() {
        
        let repositoryId: number = -1;
        let secret: string = null;

        let combinedSecret = <string>this.$codeInput.val();
        if(combinedSecret != ""){
            let tIndex = combinedSecret.indexOf('T');
            if(tIndex < 0){
                alert(RepocheckoutManagerMessages.codeMustContainT());
                return;
            }
            let number = Number.parseInt(combinedSecret.substring(0, tIndex));
            if(number >= 0){
                repositoryId = number;
                secret = combinedSecret.substring(tIndex + 1);
            } else {
                alert (RepocheckoutManagerMessages.digitPriorToTInsideCode());
                return;
            }
        } else {
            let selectedItem = this.$repoListDiv.find('.active').first();
            let repoData: RepositoryInfo = <any>selectedItem.data('repoInfo');
            if (repoData == null) {
                alert(RepocheckoutManagerMessages.chooseRepository());
                return;
            }
            repositoryId = repoData.id;
        }
        
        let workspace: Workspace = getSelectedObject(this.$workspaceDropdown);
        
        let request: AttachWorkspaceToRepositoryRequest = {
            repository_id: repositoryId,
            createNewWorkspace: workspace == null,
            workspace_id: workspace == null ? null : workspace.id,
            secret: secret
        }
        
        let that = this;
        ajax('attachWorkspaceToRepository', request, (response: AttachWorkspaceToRepositoryResponse) => {

            if(response.message != null){
                alert(response.message);
                return;
            }

            if(workspace == null && response.new_workspace != null){

                let newWorkspace = that.main.networkManager.createNewWorkspaceFromWorkspaceData(response.new_workspace);
                that.main.projectExplorer.workspaceTreeview.sort();
                setTimeout(() => {
                    that.main.projectExplorer.setWorkspaceActive(newWorkspace, true);
                }, 400);

                alert(RepocheckoutManagerMessages.newWorkspaceCreateSuccessfully(response.new_workspace.name));

            } else {

                workspace.repository_id = repositoryId;
                let explorer = that.main.projectExplorer;
                explorer.workspaceTreeview.setIconClassForElement(workspace, workspace.getIconClass());
                alert(RepocheckoutManagerMessages.workspaceSuccessfullyConnectedToRepository(workspace.name));

            }

            window.history.back();

        });

        // let updateRepositoryRequest: UpdateRepositoryRequest = {
        //     owner_id: owner.user_id,
        //     description: <string>this.$repoDescription.val(),
        //     published_to: published_to,
        //     repository_id: repoData.id
        // };

        // ajax("updateRepository", updateRepositoryRequest, (response: UpdateRepositoryResponse) => {

        //     //TODO: update user write access..


        // });



    }


    exitButtonClicked() {
        window.history.back();
    }


}