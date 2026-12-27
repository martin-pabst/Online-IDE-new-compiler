import '/assets/css/login.css';
import jQuery from 'jquery';
import { ajax } from "../communication/AjaxHelper.js";
import { getUserDisplayName, LoginRequest, LoginResponse, LogoutRequest, UserData, type Application } from "../communication/Data.js";
import { Main } from "./Main.js";
import { Helper } from "./gui/Helper.js";
import { SoundTools } from "../../tools/SoundTools.js";
import { UserMenu } from "./gui/UserMenu.js";
import { escapeHtml } from "../../tools/StringTools.js";
import { PruefungManagerForStudents } from './pruefung/PruefungManagerForStudents.js';
import { PushClientManager } from '../communication/pushclient/PushClientManager.js';
import { AutoLogout } from './AutoLogout.js';
import { SchedulerState } from "../../compiler/common/interpreter/SchedulerState.js";
import * as monaco from 'monaco-editor';
import * as PIXI from 'pixi.js';
import { LoginMessages } from './language/MainLanguage.js';
import { Settings } from '../settings/Settings.js';
import { ProgrammingLanguageData } from '../../compiler/common/programminglanguage/ProgrammingLanguageData.js';
import { Constants } from '../Constants.js';
import { SecureJSON } from '../../tools/SecureJSON.js';

export class Login {

    loggedInWithVidis: boolean = false;
    vidis_id_token: string = "";

    constructor(private main: Main) {
        new AutoLogout(this);
    }

    isPruefungRunningForStudent(): boolean {
        return this.main.pruefungManagerForStudents?.pruefung != null;
    }

    initGUI() {

        let that = this;
        jQuery('#login').css('display', 'flex');
        jQuery('#bitteWarten').css('display', 'none');

        let $loginSpinner = jQuery('#login-spinner>img');

        jQuery('#login-username').focus();

        jQuery('#login-username').on('keydown', (e) => {
            if (e.key == "Enter") {
                jQuery('#login-password').focus();
            }
        });

        jQuery('#login-password').on('keydown', (e) => {
            if (e.key == "Enter") {
                jQuery('#login-button').trigger('click');
            }
        });

        jQuery('#login-password').on('keydown', (e) => {
            if (e.key == "Tab") {
                e.preventDefault();
                jQuery('#login-button').focus();
                jQuery('#login-button').addClass('jo_active');
            }
            if (e.key == "Enter") {
                jQuery('#login-button').trigger('click');
            }
        });

        jQuery('#login-button').on('keydown', (e) => {
            if (e.key == "Tab") {
                e.preventDefault();
                jQuery('#login-username').focus();
                jQuery('#login-button').removeClass('jo_active');
            } else {
                jQuery('#login-button').trigger('click');
            }
        });


        jQuery('#jo_testuser-login-button').on('click', () => {
            jQuery('#login-username').val('Testuser');
            jQuery('#login-password').val('');
            jQuery('#login-button').trigger('click');

        })

        // Avoid double login when user does doubleclick:
        let loginHappened = false;
        jQuery('#login-button').on('click', () => {

            SoundTools.init();

            $loginSpinner.show();

            if (loginHappened) return;
            loginHappened = true;

            setTimeout(() => {
                loginHappened = false;
            }, 1000);

            this.sendLoginRequest(null);

        });

        jQuery('#buttonLogout').on('click', () => {
            that.logout();
        });


    }

    logout() {
        let isSilent = window.location.href.indexOf('silent') >= 0;
        if (!this.main.user || this.main.user.is_testuser) {
            window.location.assign("/" + (isSilent ? "?silent=true" : ""));
            return;
        }

        this.main.interpreter.eventManager.fire("resetRuntime");

        jQuery('#bitteWartenText').html(LoginMessages.pleaseWaitWhileSaving());
        jQuery('#bitteWarten').css('display', 'flex');

        // no periodic saving while logging out
        this.main.networkManager.stopTimer();

        PushClientManager.getInstance().close();
        
        this.saveAndSendLogoutRequest(isSilent);


    }

    /**
     * Every request that needs the session must be finished before the logout request is sent: the server
     * may process requests in any order, one that arrives after the logout fails with 401 and ajaxAsync
     * shows the alert "Nicht eingeloggt.".
     */
    private async saveAndSendLogoutRequest(isSilent: boolean) {
        if (this.main.workspacesOwnerId != this.main.user.id) {
            await this.main.teacherExplorer.onHomeButtonClicked();
        }

        await this.main.networkManager.sendUpdatesAsync();

        await this.main.pruefungManagerForStudents?.stopPruefung(false);

        this.main.rightDiv.classDiagram.clearAfterLogout();

        let logoutRequest: LogoutRequest = {
            currentWorkspaceId: this.main.currentWorkspace?.pruefung_id == null ? this.main.currentWorkspace?.id : null
        }

        ajax('logout', logoutRequest, () => {
            // The session is gone: without user, leaving the page (pagehide/unload handler in Main) sends no
            // sendUpdates beacon, which the server would reject with 401.
            this.main.user = null;

            if (this.loggedInWithVidis) {
                // window.location.assign("https://aai-test.vidis.schule/auth/realms/vidis/protocol/openid-connect/logout?ID_TOKEN_HINT=" + this.vidis_id_token + "&post_logout_redirect_uri=https%3A%2F%2Fonline-ide.de/vidisLogout");
                window.location.assign("https://aai.vidis.schule/auth/realms/vidis/protocol/openid-connect/logout?ID_TOKEN_HINT=" + this.vidis_id_token + "&post_logout_redirect_uri=https%3A%2F%2Fonline-ide.de/vidisLogout");

            } else {
                jQuery('#bitteWartenText').html(LoginMessages.done());
                window.location.assign("/" + (isSilent ? "?silent=true" : ""));
                // that.showLoginForm();
            }

        });
    }

    sendLoginRequest(singleUseToken: string | null) {
        let that = this;

        let servlet = "login";

        let loginRequest: LoginRequest = {
            username: <string>jQuery('#login-username').val(),
            password: <string>jQuery('#login-password').val(),
            application: Constants.Application,
            singleUseToken: singleUseToken
        }

        if (loginRequest.username == "") {
        }

        ajax(servlet, loginRequest, (response: LoginResponse) => {

            if (!response.success) {
                jQuery('#login-message').html(LoginMessages.wrongUsernameOrPassword());
                jQuery('#login-spinner>img').hide();
            } else {

                this.main.isProduction = response.isProduction;

                if (response.penaltyTimeInSeconds > 0) {
                    jQuery('#login-message').html(LoginMessages.penaltyTime(response.penaltyTimeInSeconds));
                    jQuery('#login-spinner>img').hide();
                    return;
                }

                this.vidis_id_token = response.vidis_id_token || "";

                // We don't do this anymore for security reasons - see AjaxHelper.ts
                // Alternatively we now set a long expiry interval for cookie.
                // credentials.username = loginRequest.username;
                // credentials.password = loginRequest.password;

                jQuery('#login').hide();
                jQuery('#main').css('visibility', 'visible');

                jQuery('#bitteWartenText').html(LoginMessages.pleaseWait());
                jQuery('#bitteWarten').css('display', 'flex');

                let user: UserData = response.user;
                user.is_testuser = response.isTestuser;

                this.main.guiState = SecureJSON.parse(user.gui_state) || {
                    helperHistory: null,
                    viewModes: null,
                    classDiagram: null,
                    language: 'de'
                };

                if (this.main.guiState.helperHistory == null) {
                    this.main.guiState.helperHistory = {
                        consoleHelperDone: false,
                        newFileHelperDone: false,
                        newWorkspaceHelperDone: false,
                        speedControlHelperDone: false,
                        homeButtonHelperDone: false,
                        stepButtonHelperDone: false,
                        repositoryButtonDone: false,
                        folderButtonDone: false
                    }
                }

                that.main.user = user;
                // students: settings of all their classes are merged; during an exam only the exam's class counts
                that.main.settings = new Settings(user,
                    user.settings, response.classSettingsList ?? response.classSettings, response.schoolSettings,
                    response.activePruefung?.klasse_id);

                that.main.languagemanager.setLanguage(this.main.guiState.language);

                this.main.startupAfterLogin();

                that.main.mainMenu.initGUI(user, "");

                that.main.bottomDiv.gradingManager?.initGUI();

                jQuery('#bitteWarten').hide();
                let $loginSpinner = jQuery('#login-spinner>img');
                $loginSpinner.hide();
                jQuery('#menupanel-username').html(escapeHtml(getUserDisplayName(user)));

                new UserMenu(that.main).init(user);

                if (user.is_teacher) {
                    that.main.initTeacherExplorer(response.classdata);
                }


                that.main.workspacesOwnerId = user.id;
                that.main.restoreWorkspaces(response.workspaces, true);

                that.main.networkManager.initializeTimer();

                // that.main.projectExplorer.fileTreeview.setFixed(!user.is_teacher);
                // that.main.projectExplorer.workspaceTreeview.setFixed(!user.is_teacher);

                that.main.rightDiv?.classDiagram?.clear();

                if (this.main.guiState.classDiagram != null) {
                    that.main.rightDiv?.classDiagram?.deserialize(this.main.guiState.classDiagram);
                }

                that.main.viewModeController.initViewMode();
                that.main.bottomDiv.hideHomeworkTab();

                that.main.networkManager.initializePushClientManager();

                this.main.pruefungManagerForStudents?.close();

                if (!user.is_teacher && !user.is_admin && !user.is_schooladmin) {
                    this.main.pruefungManagerForStudents = new PruefungManagerForStudents(this.main);
                    if (response.activePruefung != null) {

                        // let workspaceData = this.main.workspaceList.filter(w => w.pruefung_id == response.activePruefung.id)[0]?.getWorkspaceData(true);

                        this.main.pruefungManagerForStudents.startPruefung(response.activePruefung);
                    }
                }

                if (!PIXI.isWebGLSupported()) {
                    alert(LoginMessages.webGLNotSupported());
                }

                PushClientManager.subscribe("logoutDueToMultipleLogin", () => {
                    alert("Während einer laufenden Prüfung wurde ein zweiter Login mit dem gleichen Benutzer durchgeführt. Du wurdest ausgeloggt.");
                    location.reload();
                });
            }

        }, (errorMessage: string) => {
            jQuery('#login-message').html(LoginMessages.loginFailed() + errorMessage);
            jQuery('#login-spinner>img').hide();
        }
        );

    }

    loginWithVidisOrAutoLogin(singleUseToken: string, loggedInWithVidis: boolean) {
        this.loggedInWithVidis = loggedInWithVidis;
        jQuery('#login').hide();
        jQuery('#main').css('visibility', 'visible');

        jQuery('#bitteWartenText').html(LoginMessages.pleaseWait());
        jQuery('#bitteWarten').css('display', 'flex');
        this.sendLoginRequest(singleUseToken);
    }


    private showLoginForm() {
        jQuery('#login').show();
        jQuery('#main').css('visibility', 'hidden');
        jQuery('#bitteWarten').css('display', 'none');
        jQuery('#login-message').empty();
        this.main.interpreter.reset();
        this.main.getMainEditor().setModel(monaco.editor.createModel("", ProgrammingLanguageData.Java.monacoLanguageSelector));
        this.main.projectExplorer.fileTreeview.clear();
        this.main.projectExplorer.fileTreeview.setCaption('');
        this.main.projectExplorer.workspaceTreeview.clear();
        this.main.bottomDiv?.console?.clear();
        this.main.interpreter.printManager.clear();

        if (this.main.teacherExplorer != null) {
            this.main.teacherExplorer.removePanels();
            this.main.teacherExplorer = null;
        }

        this.main.currentWorkspace = null;
        this.main.user = null;

    }

}