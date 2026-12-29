import { ajaxAsync } from "../../communication/AjaxHelper.js";
import { Pruefung, ReportPruefungStudentStateRequest, ReportPruefungStudentStateResponse, WorkspaceData } from "../../communication/Data.js";
import { PushClientManager } from "../../communication/pushclient/PushClientManager.js";
import { Main } from "../Main.js";
import jQuery from "jquery";
import { PruefungManagerForStudentsMessages } from "./PruefungManagerForStudentsMessages.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Constants } from "../../Constants.js";

type MessagePruefungStart = { pruefung: Pruefung }
type MessagePruefungStop = { pruefung: Pruefung }

export class PruefungManagerForStudents {

    pruefung: Pruefung;
    $pruefungLaeuft: JQuery<HTMLDivElement>;

    timer: any;

    constructor(private main: Main) {
        jQuery('#pruefunglaeuft').remove();
        this.$pruefungLaeuft = jQuery(`<div id="pruefunglaeuft"> <span class="img_test-state-running"></span> ${PruefungManagerForStudentsMessages.pruefungLaeuft()}</div>`);
        jQuery('.jo_projectexplorer').prepend(this.$pruefungLaeuft);

        PushClientManager.subscribe("startPruefung", async (message: MessagePruefungStart) => {
            if (message.pruefung.application != Constants.Application) {
                return;
            }
            this.startPruefung(message.pruefung);
        })
        PushClientManager.subscribe("stopPruefung", (message: MessagePruefungStop) => {
            if (message.pruefung.application != Constants.Application) {
                return;
            }
            this.stopPruefung(true);
        })
    }

    close() {
        if (this.pruefung != null) {
            PushClientManager.unsubscribe("startPruefung");
            PushClientManager.unsubscribe("stopPruefung");
            if (this.timer != null) clearInterval(this.timer);
            this.main.networkManager.sendUpdatesAsync(true, false, false).then(() => {
                let projectExplorer = this.main.projectExplorer;
                projectExplorer.workspaceTreeview.setVisible(true);
                projectExplorer.fetchAndRenderOwnWorkspaces();
            })
            this.pruefung = null;
            this.removeRestrictions();

        }

    }

    async startPruefung(pruefung: Pruefung) {

        if (this.pruefung != null) {
            if (this.pruefung.id == pruefung.id) return;
            // another exam of one of the student's classes counts now: leave the current one
            await this.stopPruefung(true);
        }


        let wss: Workspace[] = [];

        if (wss.length == 0) {
            await this.main.networkManager.sendUpdatesAsync(true, false, false);

            wss = this.main.workspaceList.filter(ws => ws.pruefung_id == pruefung.id);
            if (wss.length == 0) {
                console.log("Workspace for Puefung not found, retrying...");
                return;
                // await new Promise(resolve => setTimeout(resolve, 2000)); // wait 2 seconds before retrying
            }
        }

        if (this.pruefung != null) {
            return;
        }


        this.pruefung = pruefung;

        let pruefungWorkspace = wss[0];
        this.main.workspaceList = [pruefungWorkspace];
        this.main.currentWorkspace = pruefungWorkspace;
        let projectExplorer = this.main.projectExplorer;
        projectExplorer.workspaceTreeview.clear();
        projectExplorer.fileTreeview.clear();
        projectExplorer.workspaceTreeview.setVisible(false);
        projectExplorer.fileTreeview.addElementsButton.setVisible(true);
        projectExplorer.fileTreeview.addFolderButton.setVisible(true);

        this.main.bottomDiv.errorManager.clearErrors();
        this.main.bottomDiv.console.clear();

        this.main.getCurrentProgrammingLanguage()?.beforeWorkspaceChange(this.main);
        this.main.getTestRunner()?.clear();
        this.main.disassembler.clear();

        projectExplorer.setWorkspaceActive(pruefungWorkspace);
        pruefungWorkspace.saved = false;

        this.main.getInterpreter().resetRuntime();

        // during the exam only the settings of the exam's class count (a student may be member of several classes)
        this.main.getSettings()?.setPruefungKlasseId?.(pruefung.klasse_id);
        // restrictions of this exam, configured in the teacher backend
        this.main.getSettings()?.setPruefungSettings(pruefung.settings);

        this.main.rightDiv.setClassDiagramAllowed(this.main.getSettings()?.getValue("pruefung.showClassDiagram") != "no");

        // this.pruefung = pruefung;

        jQuery('#pruefunglaeuft').css('display', 'block');
        if (this.timer != null) {
            clearInterval(this.timer);
            this.timer = null;
        }

        let sendPruefungState = () => {
            let request: ReportPruefungStudentStateRequest = { pruefungId: this.pruefung.id, running: true }
            ajaxAsync('/servlet/reportPruefungState', request).then(
                (response: ReportPruefungStudentStateResponse) => {
                    // Network errors or error responses carry no pruefungState and must not end the exam mode.
                    if (response?.pruefungState != null && response.pruefungState != "running") {
                        this.stopPruefung(true);
                    }
                }
            )
        }

        sendPruefungState();
        this.timer = setInterval(sendPruefungState, 5000)


    }

    private removeRestrictions() {
        this.main.getSettings()?.setPruefungKlasseId?.(null);
        this.main.getSettings()?.setPruefungSettings(null);
        this.main.rightDiv.setClassDiagramAllowed(true);
    }

    /**
     * Resolves only after the requests to the server are finished: logout sends its request afterwards,
     * a request that reaches the server after the logout request fails with 401 (alert "Nicht eingeloggt.").
     * @param renderWorkspaces set to false if user has logged out
     * @returns
     */
    async stopPruefung(renderWorkspaces: boolean) {
        if (this.timer != null) clearInterval(this.timer);
        this.timer = null;

        if (this.pruefung == null) {
            return;
        }

        console.log("Stopping pruefung...");

        // this is not done reliably by fetchAndRenderOwnWorkspaces later on, so we call it explicitly here to make sure all changes are sent to the server before we potentially switch to other workspaces
        let workspaceSaved = this.main.networkManager.savePruefungWorkspace(this.main.currentWorkspace);

        this.main.getInterpreter().resetRuntime();

        let request: ReportPruefungStudentStateRequest = { pruefungId: this.pruefung.id, running: false }
        let stateReported = ajaxAsync('/servlet/reportPruefungState', request);

        this.pruefung = null;

        this.removeRestrictions();

        this.main.projectExplorer.workspaceTreeview.setVisible(true);
        jQuery('#pruefunglaeuft').css('display', 'none');

        await Promise.all([workspaceSaved, stateReported]);

        if (renderWorkspaces) {
            this.main.workspaceList = [];
            this.main.projectExplorer.renderWorkspaces(this.main.workspaceList);
            await this.main.projectExplorer.fetchAndRenderOwnWorkspaces();
        }


    }



}