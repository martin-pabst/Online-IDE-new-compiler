import { ClassData, UserData } from "../../communication/Data.js";
import { Workspace } from "../../workspace/Workspace.js";
import { Main } from "../Main.js";
import jQuery from "jquery";
import { DistributeToStudentsDialogMessages } from "./language/GUILanguage.js";

export class DistributeToStudentsDialog {

    $dialog: JQuery<HTMLElement>;
    $dialogMain: JQuery<HTMLElement>;
    studentCount: number = 0;

    constructor(private classes: ClassData[], private workspace: Workspace, private main: Main) {
        this.init();
    }

    private init() {
        this.$dialog = jQuery('#dialog');
        jQuery('#main').css('display', 'none');
        this.$dialog.addClass('jo_repo_view jo_dsDialog');

        let $heading = jQuery(
            `<div class="createUpdateRepo-mainHeading">
                <div class="jo_repo_titleBlock">
                    <div class="jo_repo_title"></div>
                    <div class="jo_repo_subtitle"></div>
                </div>
                <div class="jo_repo_button jo_repo_button_default" id="jo_ds_back_button"></div>
             </div>`);
        $heading.find('.jo_repo_title').text(DistributeToStudentsDialogMessages.distributeWorkspaceToIndividualStudents());
        $heading.find('.jo_repo_subtitle').text(DistributeToStudentsDialogMessages.workspace() + ": " + this.workspace.name);
        $heading.find('#jo_ds_back_button').text(DistributeToStudentsDialogMessages.cancel());

        let $body = jQuery(
            `<div class="jo_ds_body">
                <div class="jo_repo_card jo_ds_card">
                    <div class="jo_repo_sectionHeading">
                        <div class="jo_ds_sectionTitle"></div>
                        <div class="jo_repo_badge jo_ds_count">0</div>
                    </div>
                    <input class="jo_ds_filter" type="text">
                    <div class="jo_ds_hint"></div>
                    <div class="jo_ds_student_list jo_repo_scrollable"></div>
                </div>
             </div>`);
        $body.find('.jo_ds_sectionTitle').text(DistributeToStudentsDialogMessages.filterList());
        $body.find('.jo_ds_hint').text(DistributeToStudentsDialogMessages.selectMultiple());
        $body.find('.jo_ds_filter').attr('placeholder', DistributeToStudentsDialogMessages.filterList());

        let $actionBar = jQuery(
            `<div class="jo_repo_actionbar jo_ds_actionbar">
                <div class="jo_ds_selected_message"></div>
                <div class="jo_repo_button jo_repo_button_default" id="jo_ds_cancel_button"></div>
                <div class="jo_repo_button jo_repo_button_primary" id="jo_ds_distribute_button"></div>
             </div>`);
        $actionBar.find('#jo_ds_cancel_button').text(DistributeToStudentsDialogMessages.cancel());
        $actionBar.find('#jo_ds_distribute_button').text(DistributeToStudentsDialogMessages.distribute());
        $actionBar.find('.jo_ds_selected_message').text(`0 ${DistributeToStudentsDialogMessages.studentsSelected()}`);

        this.$dialog.append($heading, $body, $actionBar);

        let $studentList = jQuery('.jo_ds_student_list');
        let that = this;

        // a student may be member of several classes of the teacher: she/he is listed only once,
        // with the names of all these classes
        let studentMap: Map<number, UserData> = new Map();
        let classNamesMap: Map<number, string[]> = new Map();

        for (let klass of this.classes) {
            for (let student of klass.students) {
                if (!studentMap.has(student.id)) {
                    studentMap.set(student.id, student);
                    classNamesMap.set(student.id, []);
                }
                classNamesMap.get(student.id).push(klass.name);
            }
        }

        let students: UserData[] = Array.from(studentMap.values());
        let classLabel = (student: UserData) => classNamesMap.get(student.id).slice().sort((a, b) => a.localeCompare(b)).join(", ");

        students.sort((a, b) => {
            let labelA = classLabel(a);
            let labelB = classLabel(b);
            if (labelA != labelB) return labelA.localeCompare(labelB);
            if (a.familienname != b.familienname) return a.familienname.localeCompare(b.familienname);
            return a.rufname.localeCompare(b.rufname);
        })

        let lastClickedIndex: number = 0;
        let studentLines: JQuery<HTMLElement>[] = [];
        for (let student of students) {
            let $studentLine = jQuery('<div class="jo_ds_student_line">');
            let $studentClass = jQuery('<div class="jo_repo_badge jo_ds_student_class"></div>').text(classLabel(student));
            let $studentName = jQuery('<div class="jo_ds_student_name"></div>').text(`${student.rufname} ${student.familienname}`);
            $studentLine.append($studentClass, $studentName);
            $studentList.append($studentLine);
            studentLines.push($studentLine);
            $studentLine.on('mousedown', (event: JQuery.MouseDownEvent) => {
                
                let currentIndex = studentLines.indexOf($studentLine);

                if(event.ctrlKey || event.metaKey) {
                    $studentLine.toggleClass('jo_active');
                    lastClickedIndex = currentIndex;
                } else {
                    studentLines.forEach(line => line.removeClass('jo_active'));
                    $studentLine.addClass('jo_active');
                    if (event.shiftKey) {
                        let startIndex = Math.min(lastClickedIndex, currentIndex);
                        let endIndex = Math.max(lastClickedIndex, currentIndex);
    
    
                        for (let i = startIndex; i <= endIndex; i++) {
                            if(!studentLines[i].is(":visible")) continue;
                            studentLines[i].addClass('jo_active');
                        }
                    } else {
                        lastClickedIndex = currentIndex;
                    }
                }

                that.studentCount = studentLines.reduce((count, line) => count + (line.hasClass('jo_active') ? 1 : 0), 0);
                jQuery('.jo_ds_selected_message').text(`${that.studentCount} ${DistributeToStudentsDialogMessages.studentsSelected()}`);
            });
            $studentLine.data('student', student);
            $studentLine.data('classLabel', classLabel(student));
        }

        jQuery('.jo_ds_count').text(String(students.length));

        jQuery('.jo_ds_filter').on('input', () => {
            let filterText = <string>jQuery('.jo_ds_filter').val();

            if (filterText == null || filterText == "") {
                jQuery('.jo_ds_student_line').show();
            } else {
                let filterTextLowerCase = filterText.toLocaleLowerCase();
                jQuery('.jo_ds_student_line').each((index, element) => {
                    let $element = jQuery(element);
                    let label: string = $element.data('classLabel');
                    let student: UserData = $element.data('student');
                    let text = label + " " + student.rufname + " " + student.familienname;
                    if (text.toLocaleLowerCase().indexOf(filterTextLowerCase) >= 0) {
                        $element.show();
                    } else {
                        $element.hide();
                    }
                });

            }

        });


        this.$dialogMain = this.$dialog.find('.dialog-main');
        this.$dialog.css('visibility', 'visible');

        jQuery('#jo_ds_cancel_button, #jo_ds_back_button').on('click', () => { window.history.back(); });
        jQuery('#jo_ds_distribute_button').on('click', () => { that.distributeWorkspace(); });

        this.main.windowStateManager.registerOneTimeBackButtonListener(() => {
            that.close();
        });

        (<HTMLInputElement>jQuery('.jo_ds_filter')[0]).focus();

    }

    distributeWorkspace() {

        let student_ids: number[] = [];
        jQuery('.jo_ds_student_line').each((index, element) => {
            let $element = jQuery(element);
            if ($element.hasClass('jo_active')) {
                let student: UserData = $element.data('student');
                student_ids.push(student.id);
            }
        });

        window.history.back();

        this.main.networkManager.sendDistributeWorkspace(this.workspace, null, student_ids, (error: string) => {
            if (error == null) {
                let networkManager = this.main.networkManager;
                let dt = networkManager.updateFrequencyInSeconds;
                alert(DistributeToStudentsDialogMessages.workspaceDistributed(this.workspace.name, student_ids.length + "", dt + ""));
            } else {
                alert(error);
            }
        });

    }


    close() {
        this.$dialog.css('visibility', 'hidden');
        this.$dialog.removeClass('jo_repo_view jo_dsDialog');
        this.$dialog.empty();
        jQuery('#main').css('display', '');
    }


}