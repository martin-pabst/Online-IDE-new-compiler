import '/assets/css/errormanager.css';
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import { MainBase } from "../MainBase.js";
import jQuery from 'jquery';
import { GUIFile } from "../../workspace/File.js";
import { Error } from "../../../compiler/common/Error.js";
import { MainEmbedded } from "../../embedded/MainEmbedded.js";
import type * as monaco from 'monaco-editor'
import { Range } from "../../../compiler/common/range/Range.js";
import { Tab, TabManager } from "../../../tools/TabManager.js";
import { ErrorManagerMessages } from "./language/GUILanguage.js";
import { UserLibraryMessages } from "../../userlibraries/language/UserLibraryMessages.js";

export class ErrorManager {

    oldDecorations: Map<monaco.editor.ITextModel, string[]> = new Map();
    $errorDiv: JQuery<HTMLElement>;

    tab: Tab;
    private errorGroupByFile = new WeakMap<GUIFile, HTMLElement>();

    constructor(private main: MainBase, tabManager: TabManager) {

        this.tab = new Tab('Errors', ErrorManagerMessages.errors(), ["jo_active", "jo_scrollable", "jo_errorsTab"])
        tabManager.addTab(this.tab);
        this.$errorDiv = jQuery(this.tab.bodyDiv);
    }

    showErrors(workspace: Workspace): Map<GUIFile, number> {

        let errorCountMap: Map<GUIFile, number> = new Map();

        this.$errorDiv.empty();
        // otherwise moveCurrentFileToTop would show the old errors of a file which has no errors any more
        this.errorGroupByFile = new WeakMap();

        let hasErrors = false;

        let files = workspace.getFiles().slice();
        let currentFile = workspace.getCurrentlyEditedFile();
        if (currentFile) {
            files.sort((a, b) => Number(b == currentFile) - Number(a == currentFile));
        }

        for (let file of files) {

            if (file.isHiddenFromUser()) {
                let errorCount = this.#showErrorsOfHiddenFile(file);
                errorCountMap.set(file, errorCount);
                if (errorCount > 0) hasErrors = true;
                continue;
            }

            let $errorList: JQuery<HTMLElement>[] = [];

            let errors = this.main.getCompiler().getSortedAndFilteredErrors(file);
            errorCountMap.set(file, errors.filter(error => error.level == "error").length);

            let selectedLevel = workspace.errorDisplayLevelByFile.get(file) ?? "error";
            for (let error of errors.filter(error => this.isVisible(error, selectedLevel))) {

                this.processError(error, file, $errorList);

            }

            if (errors.length > 0 && this.$errorDiv.length > 0) {
                hasErrors = true;
                let $group = jQuery('<section class="jo_error-file"></section>');
                this.errorGroupByFile.set(file, $group[0]);
                let $file = jQuery('<div class="jo_error-filename"></div>');
                $file.append(jQuery('<span class="jo_error-filenameText"></span>').text(file.name));
                for (let level of ["error", "warning", "info"] as Error["level"][]) {
                    let count = errors.filter(error => error.level == level).length;
                    let label = this.getLevelLabel(level);
                    let $button = jQuery(`<button type="button" class="jo_error-fileCount jo_error-filter-${level}"></button>`)
                        .text(String(count))
                        .attr("title", `${count} ${label}`)
                        .attr("aria-label", `${count} ${label}`)
                        .attr("aria-pressed", String(level == selectedLevel))
                        .toggleClass("jo_selected", level == selectedLevel)
                        .on("click", () => {
                            workspace.errorDisplayLevelByFile.set(file, level);
                            this.showErrors(workspace);
                        });
                    $file.append($button);
                }
                $group.append($file);
                for (let $error of $errorList) {
                    $group.append($error);
                }
                this.$errorDiv.append($group);
            }

        }

        // user libraries: one error per library (publishing requires error-free code, so errors are caused by later
        // changes of the compiler); a click shows the file
        let userLibraryManager = (<Main>this.main).userLibraryManager;
        if (userLibraryManager && this.$errorDiv.length > 0) {
            for (let { library, file, error } of userLibraryManager.getLibrariesWithErrors()) {
                hasErrors = true;
                let $group = jQuery('<section class="jo_error-file"></section>');
                let $message = jQuery('<div class="jo_error-line jo_error"></div>')
                    .text(UserLibraryMessages.libraryCantBeCompiled(library.name, library.version, error.message));
                $message.on("click", () => (<Main>this.main).showProgramPosition(file, error.range));
                $group.append($message);
                this.$errorDiv.append($group);
            }
        }

        if (!hasErrors && this.$errorDiv.length > 0) {
            this.$errorDiv.append(jQuery('<div class="jo_noErrorMessage"></div>').text(ErrorManagerMessages.noErrorsFound()));
        }

        return errorCountMap;

    }

    /**
     * A file hidden from the user may contain errors because of the user's program, e.g. if a method used by hidden tests
     * is missing. Only the messages are shown: no positions, no links, no warnings.
     * @returns number of errors
     */
    #showErrorsOfHiddenFile(file: GUIFile): number {
        let errors = this.main.getCompiler().getSortedAndFilteredErrors(file).filter(error => error.level == "error");
        if (errors.length == 0) return 0;

        let $group = jQuery('<section class="jo_error-file jo_error-hiddenFile"></section>');
        let $file = jQuery('<div class="jo_error-filename"></div>');
        $file.append(jQuery('<span class="jo_error-filenameText"></span>').text(file.name));
        $group.append($file);
        for (let error of errors) {
            let $div = jQuery('<div class="jo_error-line jo_error-error"></div>');
            $div.append(jQuery('<span class="jo_error-severity jo_error_category"></span>').text(ErrorManagerMessages.error()),
                jQuery('<div class="jo_error-text"></div>').text(error.message));
            $group.append($div);
        }
        this.$errorDiv.append($group);
        return errors.length;
    }

    moveCurrentFileToTop() {
        let file = this.main.getCurrentWorkspace()?.getCurrentlyEditedFile();
        let group = file ? this.errorGroupByFile.get(file) : undefined;
        if (group) this.$errorDiv.prepend(group);
    }

    processError(error: Error, f: GUIFile, $errorDivs: JQuery<HTMLElement>[]) {

        let $div = jQuery(`<div class="jo_error-line jo_error-${error.level}" role="button" tabindex="0"></div>`);
        let $lineColumn = jQuery('<span class="jo_error-position"></span>')
            .text(`[${error.range.startLineNumber}/${error.range.startColumn}]`);
        let category = jQuery('<span class="jo_error-severity"></span>');
        switch (error.level) {
            case "error":
                category.addClass("jo_error_category").text(ErrorManagerMessages.error());
                break;
            case "warning":
                category.addClass("jo_warning_category").text(ErrorManagerMessages.warning());
                break;
            case "info":
                category.addClass("jo_info_category").text(ErrorManagerMessages.info());
                break;
        }
        let $message = jQuery('<div class="jo_error-text"></div>').text(error.message);

        $div.append($lineColumn, category, $message);

        let selectError = () => {
            this.$errorDiv.find('.jo_error-line').removeClass('jo_active');
            $div.addClass('jo_active');
            this.showError(f, error);
        };
        $div.on("click", selectError);
        $div.on("keydown", event => {
            if (event.key != "Enter" && event.key != " ") return;
            event.preventDefault();
            selectError();
        });

        $errorDivs.push($div);
    }

    private getLevelLabel(level: Error["level"]): string {
        switch (level) {
            case "error": return ErrorManagerMessages.error();
            case "warning": return ErrorManagerMessages.warning();
            case "info": return ErrorManagerMessages.info();
        }
    }

    private isVisible(error: Error, minimumLevel: Error["level"]): boolean {
        const levels: Error["level"][] = ["info", "warning", "error"];
        return levels.indexOf(error.level) >= levels.indexOf(minimumLevel);
    }

    showError(f: GUIFile, error: Error) {

        if (this.main instanceof Main) {
            if (f != this.main.getCurrentWorkspace()?.getCurrentlyEditedFile()) {
                this.main.editor.dontDetectLastChange();
                this.main.projectExplorer.setFileActive(f);
            }
        }

        if (this.main instanceof MainEmbedded) {
            this.main.setFileActive(f);
        }

        this.main.getMainEditor().revealRangeInCenter(error.range);
        this.main.getMainEditor().setPosition(Range.getStartPosition(error.range));
        setTimeout(() => {
            this.main.getMainEditor().focus();
        }, 10);

        // let className: string = "";
        // switch (error.level) {
        //     case "error": className = "jo_revealError"; break;
        //     case "warning": className = "jo_revealWarning"; break;
        //     case "info": className = "jo_revealInfo"; break;
        // }


        // this.hideAllErrorDecorations();

        // let model = f.getMonacoModel();
        // let oldDecorations: string[] = this.oldDecorations.get(model) || [];

        // oldDecorations = model.deltaDecorations(oldDecorations, [
        //     {
        //         range: error.range,
        //         options: { className: className, isWholeLine: true },

        //     }
        // ]);

        // this.oldDecorations.set(model, oldDecorations);

    }

    hideAllErrorDecorations() {

        let files = this.main.getCurrentWorkspace()?.getFiles();

        for (let file of files) {
            let model = file.getMonacoModel();
            let oldDecorations: string[] = this.oldDecorations.get(model) || [];

            oldDecorations = model.deltaDecorations(oldDecorations, [
            ]);

            this.oldDecorations.delete(model);
        }

    }

    clearErrors() {
        this.$errorDiv.empty();
    }


}