import type { VisualDebuggerConfiguration } from "../../compiler/common/debugger/visual/VisualDebuggerConfiguration.js"
import { SerializedClassDiagram } from "../main/gui/diagrams/classdiagram/ClassDiagram.js"

export type Application = 1 | 2;    // 1 == OnlineIDE, 2 == SQLIDE

export type BaseResponse = {
    success: boolean;
    message: string;
}

export type EnrolToClassRequest = {
    key: string;
}

export type EnrolToClassResponse = BaseResponse & {
    className?: string;
}

export type GuiState = {
    helperHistory: {
        newWorkspaceHelperDone: boolean,
        newFileHelperDone: boolean,
        speedControlHelperDone: boolean,
        consoleHelperDone: boolean,
        homeButtonHelperDone: boolean,
        stepButtonHelperDone: boolean,
        repositoryButtonDone: boolean,
        folderButtonDone: boolean,
        fileProtectionHelperDone?: boolean
    },
    //    theme: string,  // old!
    viewModes: ViewModes,
    classDiagram: SerializedClassDiagram,
    language: string
}

export type ViewModes = {
    presentation: ViewMode;
    monitor: ViewMode;
    viewModeChosen: "presentation" | "monitor"
}

export type ViewMode = {
    theme: string;
    fontSize: number;
    highContrast: boolean;
}


export type WorkspaceSettings = {
    language: string,
    libraries?: string[],
    assemblyArchitecture?: string,
    /** configuration of the visual debugger (tab "Visualized" of the debugger view) */
    visualDebugger?: VisualDebuggerConfiguration
}

/** protection of a file for students: "w" = write-protected, "r" = read-protected (hidden), null = not protected */
export type FileProtection = "w" | "r" | null;

export type FileData = {
    name: string,
    id: number,
    text: string,
    text_before_revision: string,
    submitted_date: string,
    student_edited_after_revision: boolean,
    version: number,
    workspace_id: number,
    forceUpdate: boolean,
    is_copy_of_id?: number,
    repository_file_version?: number,
    identical_to_repository_version: boolean,
    isFolder: boolean,
    parent_folder_id: number | null,
    sorting_order: number,
    /** changed with request setFileProtection only, sendUpdates ignores it */
    protection?: FileProtection
}

/** own sound of a workspace or repository */
export type SoundData = {
    sound_id: number,
    hash: string,
    mime_type: string,
    identifier: string
}

export type GetSoundsOfWorkspaceResponse = {
    success: boolean,
    message: string,
    sounds: SoundData[]
}

/**
 * Field "data" of the multipart request saveSounds
 */
export type SaveSoundsRequest = {
    workspace_id?: number,
    repository_id?: number,
    /** all sounds, either with sound_id (already contained) or with the name of the multipart field with the new file */
    sounds: { identifier: string, sound_id?: number, file?: string }[]
}

export type SaveSoundsResponse = GetSoundsOfWorkspaceResponse;

export type WorkspaceData = {
    name: string,
    isFolder: boolean,
    parent_folder_id: number | null,
    sorting_order: number,
    id: number,
    owner_id: number,
    files: FileData[],
    current_file_id: number,
    settings?: string,       // serialized WorkspaceSettings

    version: number,
    repository_id: number,    // id of repository-workspace
    has_write_permission_to_repository: boolean, // true if owner of this working copy has write permission to repository workspace

    pruefung_id: number,
    readonly: boolean,

    spritesheet_id: number,
    /** hash of the spritesheet file (sent by the server, ignored when sent back), see SpritesheetData */
    spritesheet_hash?: string,
    /** own sounds of the workspace (sent by the server, ignored when sent back: see WorkspaceSounds) */
    sounds?: SoundData[],
    /** user library versions the workspace uses (sent by the server, ignored when sent back: see setWorkspaceUserLibraries) */
    user_library_version_ids?: number[],
    grade?: string,
    points?: string,
    comment?: string

}

export type Workspaces = {
    workspaces: WorkspaceData[]
}


export type UserData = {
    id: number,
    klasse_ids?: number[],  // ids of all classes the user (a student) is member of, sorted
    klasse_id?: number,     // deprecated: first of klasse_ids (the server sends it one version long)
    schule_id: number,
    is_teacher: boolean,
    is_admin: boolean,
    is_schooladmin: boolean,
    locked: boolean,
    username: string,
    familienname: string,
    rufname: string,
    currentWorkspace_id?: number,
    sql_current_workspace_id?: number,

    gui_state?: string, // serialized GuiState
    sql_gui_state?: any,
    settings?: string, // serialized SettingValues 
    sql_settings?: any,

    password?: string,
    is_testuser?: boolean,

    vidis_sub?: string,
    vidis_klasse?: string,
    vidis_akronym?: string

}

export function getUserDisplayName(user: UserData, lastNameFirst: boolean = false): string {
    if (user.vidis_akronym) {
        if (user.username && user.username.length > 0) return user.username;
        return user.vidis_akronym;
    }
    if (user.familienname?.length > 0 && user.rufname?.length > 0) {
        if (lastNameFirst) return user.familienname + ", " + user.rufname;
        return user.rufname + " " + user.familienname;
    }
    return user.username;
}


export type GetUserDataRequest = {

}

export type GetUserDataResponse = {
    success: boolean,
    user: UserData,
    classdata: ClassData[], // null if !is_teacher
    schoolName: string,
    vidisSchoolId: string | null,
    schoolSettings: string, // serialized SettingValues
}

export type GetSchoolDataRequest = {
    school_id: number
}

export type GetSchoolDataResponse = {
    success: boolean,
    schoolData?: SchoolData[]
}

export type GetClassesDataRequest = {
    wholeSchool: boolean // if true, get all classes of school, else only classes of teacher
}

export type GetClassesDataResponse = {
    success: boolean,
    message: string,
    classDataList: ClassData[]
}

export type GetTeacherDataRequest = {
    school_id: number
}

export type GetTeacherDataResponse = {
    success: boolean,
    message: string,
    teacherData?: TeacherData[],
    classesWithoutTeacher: ClassData[]
}

export type ClassData = {
    id: number,
    lehrkraft_id: number,
    zweitlehrkraft_id: number,
    schule_id: number,
    name: string,
    aktiv: boolean,
    students: UserData[],
    text?: string
}

export type SchoolData = {
    id: number,
    name: string,
    text?: string, // only form w2ui...
    kuerzel: string,
    classes: ClassData[],
    usersWithoutClass: UserData[],
    userMinutesLastMonth: number,
    userMinutesLastYear: number,
    userMinutesOverall: number
}

export type TeacherData = {
    userData: UserData,
    classes: ClassData[]
}

export type LoginRequest = {
    username: string,
    password: string,
    application: Application,
    singleUseToken: string | undefined
}

export type LoginResponse = {
    success: boolean,
    user: UserData,
    classdata: ClassData[], // null if !is_teacher
    workspaces: Workspaces,
    isTestuser: boolean,
    activePruefung: Pruefung,
    classSettings: string, // deprecated (old clients): settings of the student's first class; serialized SettingValues
    classSettingsList?: {classId: number, className?: string, settings: string}[], // settings of all active classes of a student
    schoolSettings: string, // settings for school; serialized SettingValues
    vidis_id_token?: string,
    penaltyTimeInSeconds: number,
    isProduction: boolean
}

export type LogoutRequest = {
    currentWorkspaceId: number
}

export type LogoutResponse = {
    success: boolean
}

export type SendUpdatesRequest = {
    workspacesWithoutFiles: WorkspaceData[],
    files: FileData[],
    owner_id: number,
    userId: number,
    currentWorkspaceId: number,
    getModifiedWorkspaces: boolean,
    logout?: boolean,
    gui_state?: string
}

export type SendUpdatesResponse = {
    success: boolean,
    message: string,
    workspaces: Workspaces,
    activePruefung: Pruefung
}

export type UpdateGuiStateRequest = {
    gui_state: string,
    userId: number
}

export type UpdateGuiStateResponse = {
    success: boolean;

}


export type CreateOrDeleteFileOrWorkspaceRequest = {
    entity: "workspace" | "file",
    type: "create" | "delete",
    data?: WorkspaceData | FileData, // in case of create
    ids?: number[], // in case of delete
    owner_id?: number, // in case of create
    userId: number
}

export type MoveFileRequest = {
    file_id: number,
    destination_workspace_id: number
}

export type CRUDResponse = {
    success: boolean,
    message: string,
    id?: number, // in case of create
    error: string
}

export type CRUDUserRequest = {
    type: "create" | "update" | "delete",
    data?: UserData, // for create and update
    ids?: number[], // for delete
}

export type CRUDClassRequest = {
    type: "create" | "update" | "delete",
    data?: ClassData, // for create and update
    ids?: number[], // for delete
}

export type CRUDSchoolRequest = {
    type: "create" | "update" | "delete",
    data?: SchoolData, // for create and update
    id?: number, // for delete
}

export type BulkCreateUsersRequest = {
    onlyCheckUsernames: boolean,
    users: UserData[],
    schule_id: number
}

export type BulkCreateUsersResponse = {
    success: boolean,
    namesAlreadyUsed: string[],
    message: string
}

export type GetWorkspacesRequest = {
    ws_userId: number,
    userId: number
}

export type GetWorkspacesResponse = {
    success: boolean,
    message: string,
    workspaces: Workspaces
}

export type ChangeClassMembershipRequest = {
    class_id: number,
    student_ids: number[],
    action: "add" | "remove",
    from_class_id?: number
}

export type ChangeClassMembershipResponse = {
    success: boolean,
    message: string
}


/**
 * Copies Workspace and returns copy.
 */
export type DuplicateWorkspaceRequest = {
    workspace_id: number // Workspace to copy
}

export type DuplicateWorkspaceResponse = {
    workspace: WorkspaceData, // new Workspace (with copied files)
    success: boolean,
    message: string
}

/**
 * Creates Repository and links it with given workspace
 */
export type CreateRepositoryRequest = {
    workspace_id: number, // Workspace to copy
    publish_to: number // 0 == private, 1 == class, 2 == school
}

export type CreateRepositoryResponse = {
    message: string
}

export type DeleteRepositoryRequest = {
    repository_id: number
}

export type DeleteRepositoryResponse = { success: boolean, message?: string };


/**
 * Distributes given workspace to all students in given class
 */
export type DistributeWorkspaceRequest = {
    workspace_id: number, // Workspace to copy
    class_id: number,
    student_ids: number[]
}

export type DistributeWorkspaceResponse = {
    message: string
}

export type SetRepositorySecretRequest = {
    repository_id: number,
    newSecretRead: boolean,
    newSecretWrite: boolean
}

export type SetRepositorySecretResponse = {
    success: boolean,
    message: string,
    secret_read: string,
    secret_write: string
}

export type GetStatisticsRequest = {
    now: boolean
}

export type StatisticData = {
    users: number,
    memory: number,
    time: string,
    requestsPerMinute: number,
    userlist?: string[],
    webSocketSessionCount: number,
    webSocketClientCount: number,
    webSocketRequestPerSecond: number,
    performanceDataList: PerformanceData[]
}

export type PerformanceData = {
    url: string;
    sumTime: number;
    count: number;
}

export type CollectPerformanceDataRequest = {
    data: PerformanceData[]
}

export type GetStatisticsResponse = {
    success: boolean,
    statisticPeriodSeconds: number,
    data: StatisticData[]
}

export type RepositoryFileEntry = {
    id: number,
    version: number,
    filename: string,
    text: string,
    path?: string[]
}

export type RepositoryHistoryFileEntry = {
    id: number,
    version: number,
    type: "change" | "create" | "delete" | "intermediate",
    filename?: string, // if type == "create" || type == "intermediate" || type == "change" and filename has changed
    path?: string[], // if type == "create" || type == "intermediate" || type == "change" and path has changed
    content?: string, // if type == "create" || type == "intermediate"
}

export type RepositoryHistoryEntry = {
    timestamp: string,
    version: number,
    userId: number,
    username: string,
    name: string,
    comment: string,
    isIntermediateEntry: boolean, // true, if entry contains complete code of all files
    historyFiles: RepositoryHistoryFileEntry[]
}


export type Repository = {
    id: number,
    name: string,
    owner_id: number,
    schule_id: number,
    files: string,

    fileEntries?: RepositoryFileEntry[], // deserialized field files

    history: string,

    historyEntries?: RepositoryHistoryEntry[],

    version: number,
    published_to: number,
    description: string,

    secret_read?: string,
    secret_write?: string,

    spritesheet_id: number

}


export type GetRepositoryRequest = {
    repository_id: number,
    workspace_id: number
}

export type GetRepositoryResponse = {
    success: boolean,
    message: string,
    repository: Repository,
    spritesheet_hash?: string,
    sounds?: SoundData[]
}

export type ImportRepositoryResponse = {
    success: boolean,
    message: string,
    repository_id?: number
}

export type CommitFilesRequest = {
    repository_id: number,
    workspace_id: number,
    repositoryHistoryEntry: RepositoryHistoryEntry,
    files: RepositoryFileEntry[], // current state of workspace files
    repositoryVersionBeforeCommit: number,
    newlyVersionedFileIds: number[]
}

export type CommitFilesResponse = {
    success: boolean,
    message: string,
    repositoryOutOfSync: boolean,
    repository: Repository
};

export type RepositoryUser = {
    user_id: number,
    username: string,
    firstName: string,
    lastName: string,
    klasse: string,
    canWrite: boolean
}

export type GetRepositoryUserListRequest = {
    repository_id: number
}

export type GetRepositoryUserListResponse = {
    success: boolean,
    message: string,
    repositoryUserList: RepositoryUser[]
}

export type RepositoryInfo = {
    id: number,
    name: string,
    owner_id: number,
    owner_name: string,
    owner_username: string,
    schule_id: number,
    klasse_id: number,
    version: number,
    published_to: number,
    description: string,
    secret_read?: string,
    secret_write?: string
}

export type GetRepositoryListRequest = {
    onlyOwnRepositories: boolean
}

export type GetRepositoryListResponse = {
    success: boolean,
    message: string,
    repositories: RepositoryInfo[]
}

export type UpdateRepositoryRequest = {
    repository_id: number,
    owner_id: number,
    // published_to 0: none; 1: class; 2: school; 3: all
    published_to: number,
    description: string,
    name: string
}

export type UpdateRepositoryResponse = {
    success: boolean,
    message: string
}

export type AttachWorkspaceToRepositoryRequest = {
    createNewWorkspace: boolean,
    workspace_id?: number,
    repository_id: number,
    secret?: string
}

export type AttachWorkspaceToRepositoryResponse = { message?: string, new_workspace?: WorkspaceData };

export type RepositoryUserWriteAccessData = {
    user_id: number,
    has_write_access: boolean
}

export type UpdateRepositoryUserWriteAccessRequest = {
    repository_id: number,
    writeAccessList: RepositoryUserWriteAccessData[]
}

export type UpdateRepositoryUserWriteAccessResponse = { success: boolean, message: string }

export type GainRepositoryLockRequest = { repository_id: number }

export type GainRepositoryLockResponse = { success: boolean, message: string }

export type LeaseRepositoryLockRequest = { repository_id: number }

export type LeaseRepositoryLockResponse = { success: boolean, message: string }



// WebSocket

export type GetWebSocketTokenResponse = { success: boolean, token?: string }

export type WebSocketRequestConnect = {
    command: 1,
    token: string,
    nickname: string,
    sessionCode: string
}

export type WebSocketRequestSendToAll = {
    command: 2,
    data: string,
    dataType: string
}

export type WebSocketRequestSendToClient = {
    command: 3,
    recipient_id: number,
    data: string,
    dataType: string
}

export type WebSocketRequestDisconnect = {
    command: 4
}

export type WebSocketRequestKeepAlive = {
    command: 5
}

export type WebSocketRequestFindPairing = {
    command: 6,
    count: number,
    nicknames: string[]
}

export type WebSocketResponse = WebSocketResponseMessage | WebSocketResponseNewClient |
    WebSocketResponseOtherClientDisconnected | WebSocketResponseSynchro | WebSocketResponseKeepAlive |
    WebSocketResponsePairingFound;

export type WebSocketResponseNewClient = {
    command: 1,
    user_id: number,
    rufname: string,
    familienname: string,
    username: string,
    nickname: string
}

export type WebSocketResponseMessage = {
    command: 2,
    from_client_id: number,
    data: string,
    dataType: string
}

export type WebSocketResponseOtherClientDisconnected = {
    command: 3,
    disconnecting_client_id: number
}

export type WebSocketResponseSynchro = {
    command: 4,
    currentTimeMills: number,
    client_id: number
}

export type WebSocketResponseKeepAlive = {
    command: 5
}

export type PairingClient = {
    id: number,
    index: number
}

export type WebSocketResponsePairingFound = {
    command: 6,
    clients: PairingClient[]
}

export type GetMessagesRequest = {
    type: string;
}

export type Message = {
    text: string,
    type: string,
    done: boolean,
    time: number,
    user_id: number
}

export type GetMessagesResponse = {
    success: boolean;
    messages: Message[];
}

export type ImportSchoolsResponse = {
    success: boolean,
    messageType: string
}

/**
 * Database
 */

export type GetTemplateRequest = {
    databaseCode: string
}


export type DatabaseData = {
    id: number,
    name: string,
    based_on_template_id: number,
    templateDump: Uint8Array,
    statements: string[],
    description: string,
}

export type ObtainSqlTokenRequest = {
    code: string
}

export type ObtainSqlTokenResponse = {
    success: boolean,
    token: string,
    message: string
}

export type GetDatabaseRequest = {
    databaseCode: string
}

export type getDatabaseResponse = {
    success: boolean,
    database: DatabaseData,
    version: number,
    error: string
}

export type RegisterPushClientForDatabaseRequest = { databaseCode: string, registerOrUnregister: "register" | "unregister" }

export type RegisterPushClientForDatabaseResponse = { success: boolean, message: string }

export type DatabaseChangedPushMessage = {
    databaseId: number,
    firstNewStatementIndex?: number,
    newStatements?: string[],
    rollbackToVersion?: number
}


/**
 * Database WebSocket
 */

export type JAddStatementRequest = {
    databaseCode: string,
    version_before: number,
    statements: string[]
}

export type JAddStatementResponse = {
    success: boolean,
    statements_before: string[],
    new_version: number,
    message: string
}

export type JRollbackStatementRequest = {
    databaseCode: string,
    version: number
}

export type JRollbackStatementResponse = {
    success: boolean,
    message: string
}

/**
 * Messages from client to server
 */
export type JWebSocketMessageConnect = {
    command: number; // == 1
    token: string; // when "connect"
    databaseVersion: number; // when "getStatements" or "connect"
}

export type JWebSocketMessageGetStatements = {
    command: number;
    // 1 == "connect", 2 == "getStatements",
    databaseVersion: number; // when "getStatements" or "connect"
}

export type JWebSocketMessageExecuteStatement = {
    command: number;
    // 3 == "executeStatement"
    version_before: number; // when "executeStatement"
    statements: string[]; // when "executeStatement"
}

export type JWebSocketMessageDisconnect = {
    command: number;
    // 4 == "disconnect" 5 == "keepalive"
}

export type JWebSocketMessageKeepalive = {
    command: number;
    // 4 == "disconnect" 5 == "keepalive"
}


/**
 * Messages from server
 */
export type JMessageFromServer = SendingStatementsMessageFromServer | DisconnectMessageFromServer | KeepAliveMessageFromServer;

export type SendingStatementsMessageFromServer = {
    command: number; // == 2,
    firstNewStatementIndex: number,
    newStatements: string[]
}

export type DisconnectMessageFromServer = {
    command: number; // == 3
}

export type KeepAliveMessageFromServer = {
    command: number; // == 4
}


export type UploadSpriteResponse = {
    success: boolean,
    message: string,
    spriteFileId: number,
    spritesheet_hash: string
}

export type PruefungState = "preparing" | "running" | "correcting" | "opening";
export var PruefungCaptions: { [index: string]: string } = {
    "preparing": "Vorbereitung",
    "running": "Prüfung läuft",
    "correcting": "Korrektur",
    "opening": "Herausgabe"
}

export type PruefungStudentModeWithId = {
    student_id: number,
    mode: PruefungStudentMode
}

export type PruefungStudentGroupWithId = {
    student_id: number,
    group: string
}

export type Pruefung = {
    id: number,
    name: string,
    datum?: string,
    klasse_id: number,
    template_workspace_a_id: number,
    template_workspace_b_id: number,
    pruefungStudentGroups?: {studentGroups: PruefungStudentGroupWithId[]},
    pruefungStudentModes?: {studentModes: PruefungStudentModeWithId[]},
    state: PruefungState,
    application: Application,
    settings?: string // restrictions during the exam; serialized SettingValues
}

export type CRUDPruefungRequest = {
    pruefung?: Pruefung,
    requestType: "create" | "update" | "delete"
}

export type CRUDPruefungResponse = {
    success: boolean,
    newPruefungWithIds?: Pruefung,
    message: string
}



export type StudentPruefungStateInfo = {
    studentId: number,
    timestamp: number,
    state: string,
    running: boolean
}

export type GetPruefungStudentStatesRequest = {
    pruefungId: number
}

export type GetPruefungStudentStatesResponse = {
    success: boolean,
    pruefungState: string,
    pruefungStudentStates: StudentPruefungStateInfo[],
    message: string
}


// data class ReportPruefungStudentStateRequest(var pruefungId: Int, var clientState: String);
// data class ReportPruefungStudentStateResponse(var success: Boolean, var pruefungState: String, var message: String);

export type ReportPruefungStudentStateRequest = {
    pruefungId: number,
    running: Boolean
}

export type ReportPruefungStudentStateResponse = {
    success: boolean,
    pruefungState: string,
    message: string
}

export type KlassData = {
    id: number;
    text: string;
}

export type WorkspaceShortData = {
    id: number,
    parent_folder_id?: number,
    sorting_order: number,
    isFolder: boolean,
    name: string,
    text?: string,
    files: string[]
}

export type GetPruefungenForLehrkraftResponse = {
    success: boolean,
    message: string,
    pruefungen: Pruefung[];
    klassen: KlassData[];
    workspaces: WorkspaceShortData[];
}

export type UpdatePruefungSchuelerDataRequest = {
    schuelerId: number;
    pruefungId: number;
    grade: string;
    points: string;
    mode: PruefungStudentMode;
    group: string;
    attributesToUpdate: string;
}

export type GetGradeRequest = {
    schuelerId: number;
    pruefungId: number;
}

export type GradeData = {
    user_id: number;
    pruefung_id: number;
    grade: string;
    points: string;
    comment: string;
}

export type CreateOrUpdateGradeRequest = {
    schuelerId: number;
    pruefungId: number;
    grade: string;
    points: string;
    comment: string;
}

export type GetGradeResponse = {
    grade: GradeData;
    success: boolean;
    message: string;
}

export type GetSpritesheetIdForWorkspaceRequest = {
    workspace_id: number
}

export type GetSpritesheetIdForWorkspaceResponse = {
    success: boolean,
    message: string,
    spritesheet_id: number,
    spritesheet_hash?: string
}

export type GetSettingsRequest = {

}

export type GetSettingsResponse = {
    success: boolean,
    message: string,
    classSettings: {classId: number, className: string, settings: string}[] | null, // teacher: classes she/he teaches; student: her/his active classes
    schoolSettings: string | null // settings for school if user is schooladmin
}

export type UpdateSettingsDataRequest = {
    userId?: number,
    klasseId?: number,
    schuleId?: number,
    settings: string
}

export type UpdateSettingsDataResponse = {
    success: boolean,
    message: string
}

export type FileOrder = {
    fileId: number,
    order: number
}

export type SetFileProtectionRequest = {
    file_id: number,
    protection: FileProtection,
    /** true: additionally set the protection of the copies in workspaces of own students */
    apply_to_copies: boolean
}

export type SetFileProtectionResponse = {
    success: boolean,
    message?: string,
    changed_copies: number
}

export type UpdateFileOrderRequest = {
    fileOrderList: FileOrder[]
}

export type WorkspaceOrder = {
    workspaceId: number,
    order: number
}

export type UpdateWorkspaceOrderRequest = {
    workspaceOrderList: WorkspaceOrder[]
}

export type GetPruefungStudentModeRequest = {
    pruefung_id: number
}

export type PruefungStudentMode = "automatic" | "manualOn" | "manualOff";

export type PruefungTableStudentData = {
    id: number,
    name: string,
    username: string,
    grade: string,
    points: string,
    comment: string,
    mode: PruefungStudentMode | {id: PruefungStudentMode, text: string}
    group: string | {id: string, text: string},
}

export type GetPruefungStudentTableDataRequest = {
    pruefung_id: number
}

export type GetPruefungStudentTableDataResponse = {
    success: boolean,
    message: string,
    studentDataList: PruefungTableStudentData[]
}

export type SetPruefungStudentModeRequest = {
    pruefung_id: number,
    student_id: number,
    mode: PruefungStudentMode
}

export type GetSingleUseSessionTokenResponse = {
    success: boolean,
    singleUseSessionToken: string,
    message: string
}