import { ajax } from "../communication/AjaxHelper";
import { LogoutRequest } from "../communication/Data";
import { Login } from "./Login";

export class AutoLogout {

    logoutAfterMinutes: number = 25;
    counterInMinutes: number = this.logoutAfterMinutes;

    constructor(login?: Login) {
        let that = this;
        setInterval(() => {
            // No auto logout while a student's exam is running; after the exam the full time counts again.
            if (login?.isPruefungRunningForStudent()) {
                that.reset();
                return;
            }
            that.counterInMinutes--;
            // console.log("AutoLogout: " + that.counterInMinutes + " minutes left until logout.");
            if (that.counterInMinutes == 0) {
                if (login) {
                    login.logout();
                } else {
                    that.logout();
                }
            }
        }, 60 * 1000);

        document.body.addEventListener("keydown", () => {
            that.reset();
        });

        document.body.addEventListener("mousedown", () => {
            that.reset();
        })

    }

    reset() {
        this.counterInMinutes = this.logoutAfterMinutes;
    }


    logout() {
        let logoutRequest: LogoutRequest = {
            currentWorkspaceId: null
        }

        ajax('logout', logoutRequest, () => {
            window.location.href = 'index.html';
        });

    }

}