import { Main } from "../Main.js";
import { Dialog } from "./Dialog.js";
import jQuery from "jquery";
import { WorkspaceImportMessages } from "./language/WorkspaceImportMessages.js";
import '/assets/css/workspaceimport.css';
import { RepositoryImportMessages } from "./language/RepositoryImportMessages.js";
import { ExportedRepository, RepositoryImporter } from "../../workspace/RepositoryImporterExporter.js";

export class ImportRepositoryGUI {

    dialog: Dialog;
    files: FileList

    $newNameInput: JQuery<HTMLInputElement>;

    constructor(private main: Main, private rootSelector: string = '#dialog', private onExit?: () => void) {
        this.dialog = new Dialog(rootSelector, onExit == null);

    }

    show() {
        this.dialog.initAndOpen();
        this.dialog.$dialog.addClass("jo_repositoryImport");
        if (this.onExit == null) {
            this.main.windowStateManager.registerOneTimeBackButtonListener(() => this.close());
        }

        this.dialog.heading(RepositoryImportMessages.importRepository());
        this.dialog.description(RepositoryImportMessages.importRepositorySubtitle()).addClass("jo_repo_importSubtitle");

        let $fileStep = jQuery('<section class="jo_repo_importStep"></section>');
        let $fileStepHeading = jQuery('<div class="jo_repo_importStepHeading"></div>');
        $fileStepHeading.append(jQuery('<span class="jo_repo_importStepNumber">1</span>'));
        $fileStepHeading.append(jQuery('<span class="jo_repo_importStepTitle"></span>').text(RepositoryImportMessages.chooseFile()));
        $fileStep.append($fileStepHeading);
        $fileStep.append(jQuery('<p class="jo_repo_importDescription"></p>').text(RepositoryImportMessages.importRepositoryDescription().replace(/^1\.?\s*/, "")));
        this.dialog.addDiv($fileStep);

        let $fileInputButton = jQuery('<input type="file" id="repository-import-file" name="file" accept=".json,application/json" />');
        let $filePicker = jQuery(`<label class="jo_repo_importPicker" for="repository-import-file"><span class="jo_repo_importUploadIcon">↑</span><span>${RepositoryImportMessages.chooseFile()}</span></label>`);
        $fileStep.append($fileInputButton, $filePicker);

        let $dropZone = jQuery(`<div class="jo_workspaceimport_dropzone"><div>${WorkspaceImportMessages.dragFilesHere()}</div><div class="jo_workspaceimport_dropzone_inner"></div></div>`);
        $fileStep.append($dropZone);
        let $dropZoneInner = $dropZone.find('.jo_workspaceimport_dropzone_inner');
        $dropZoneInner.text(RepositoryImportMessages.fileNotChosen());

        $fileInputButton.on('change', (event) => {
            let input = <HTMLInputElement>event.target;
            if (input.files != null) this.setFiles(input.files, $dropZoneInner);
        });

        let $renameStep = jQuery('<section class="jo_repo_importStep"></section>');
        let $renameStepHeading = jQuery('<div class="jo_repo_importStepHeading"></div>');
        $renameStepHeading.append(jQuery('<span class="jo_repo_importStepNumber">2</span>'));
        $renameStepHeading.append(jQuery('<span class="jo_repo_importStepTitle"></span>').text(RepositoryImportMessages.newName()));
        $renameStep.append($renameStepHeading);
        $renameStep.append(jQuery('<p class="jo_repo_importDescription"></p>').text(RepositoryImportMessages.renameDescription().replace(/^2\.?\s*/, "")));
        this.dialog.addDiv($renameStep);

        this.$newNameInput = this.dialog.input('text', RepositoryImportMessages.newName());
        $renameStep.append(this.$newNameInput);

        $dropZone.on('dragover', (evt) => {
            evt.stopPropagation();
            evt.preventDefault();
            evt.originalEvent.dataTransfer.dropEffect = 'copy';
            $dropZone.addClass("jo_repo_dragActive");
        })
        $dropZone.on('dragleave', () => $dropZone.removeClass("jo_repo_dragActive"));
        $dropZone.on('drop', (evt) => {
            evt.stopPropagation();
            evt.preventDefault();
            $dropZone.removeClass("jo_repo_dragActive");

            this.setFiles(evt.originalEvent.dataTransfer.files, $dropZoneInner);
        })

        
        this.dialog.buttons([
            {
                caption: RepositoryImportMessages.import(),
                color: "#18a000ff",
                callback: () => {
                    this.importFiles();
                }
            }
        ])
        let $hint = jQuery('<aside class="jo_repo_importHint"><span class="jo_repo_importHintIcon">i</span><div></div></aside>');
        $hint.children().last().html(RepositoryImportMessages.exportTipp());
        this.dialog.addDiv($hint);
    }

    setFiles(files: FileList, $status: JQuery<HTMLElement>) {
        this.files = files;
        if (files.length == 0) {
            $status.text(RepositoryImportMessages.fileNotChosen());
            return;
        }
        $status.text(files.length + ' ' + RepositoryImportMessages.filesSelected() + ': ' + Array.from(files).map(file => file.name).join(", "));
    }

    exit() {
        if (this.onExit != null) this.onExit();
        else window.history.back();
    }

    close() {
        this.dialog.$dialog.removeClass("jo_repositoryImport");
        this.dialog.close();
    }
    
    async importFiles() {
        if (!this.files || this.files.length === 0) {
            alert(RepositoryImportMessages.noFilesSelected());
            return;
        }

        let file = this.files[0];
        var reader = new FileReader();
        reader.onload = async (event) => {
            let text: string = <string>event.target.result;
            if (!text.startsWith("{")) {
                alert(RepositoryImportMessages.wrongFileFormat(file.name));
                return;
            }

            let er: ExportedRepository;
            try {
                er = JSON.parse(text);
            } catch (e) {
                alert(RepositoryImportMessages.wrongFileFormat(file.name));
                return;
            }

            let newName = this.$newNameInput.val()?.toString()?.trim();
            if (newName && newName.length > 0) {
                er.name = newName;
            }

            var importer = new RepositoryImporter(this.main)
            try {
                await importer.importRepository(er);
            } catch (e) {
                alert(RepositoryImportMessages.importFailed(file.name, (<Error>e).message));
                return;
            }
            alert(RepositoryImportMessages.importSuccessfully(file.name))
            this.exit();
        };

        reader.readAsText(file);


    }
}