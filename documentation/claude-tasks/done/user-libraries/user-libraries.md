# user-libraries
The goal of this task is to enable users to write their own class libraries in Java or Python and to make them available for use by other users. 

**Important:** Each of the subtasks below has to be implemented in a way that the online-ide stays backward compatible to all programs written by users so far.

## Definitions
  * The existing java libary classes that are implemented in typescript (e.g. [ArrayList](/src/compiler/java/runtime/system/collections/ArrayListClass.ts)) are called **system classes** further on. 
  * Java: A library is a set of files which contain public and non-public classes (java). Each class inside a library belongs to a package.
    * public classes are visible from outside the library if the first line of the file contains a package declaration. Otherwise they are only visible within all files of the library.
    * classes without visibility modifier `public` are visible within all files of the library, but not outside the library
  * Python: A library is a python-wheel. It's package is defined by it's folder path.

## rough plan
### system libraries:
  * only java: [Group system classes into packages](#only-java-move-existing-system-classes-into-system-packages). All packages except gng, niedersachsen and nrw are grouped into one library called **standard library**.
  * Java: If a workspace uses a system library, then all of the library's classes are inserted into the global namespace. They are therefore reachable without package prefix.
  * Java: For each workspace, workspace.settings.libaries contains the identifiers of the system libraries whose packages are used by the workspace, like it's done already.
  * Python: system packages are imported by import statement in python programs.
### user libraries:
  * Users can publish their workspaces as libraries.
  * Field `published_to` (see below) is similar to repositories:
    * private (value 0)
    * class (value 1)
    * school (value 2)
  * Teachers can publish to private (that is: only for themselves), class (that is: for all students in all of their classes) or to school (that is: all users in their school).
  * Students can publish to private and school
  * If a workspace is published as library, then a copy of this workspace's files is stored inside a record in table `userlibrary`.
    * this record stores the id of the workspace it's files came from together with a snapshot of the files
    * if a workspace is published as library again, then the snapshot of the files is updated. The timestamp of the library is updated



## Technical Details:  
### only Java: move existing system classes into system packages:
The system classes should get grouped into packages (called system packages further on):
    * Classes that exist in the java standard libary are grouped into packages accordingly, e.g. `ArrayList` into java.util and so on. 
    * Classes in folder [graphics](/src/compiler/java/runtime/graphics/) are grouped into package `graphics2d`
    * Classes in folder [3d](/src/compiler/java/runtime/graphics/3d/) are grouped into package `graphics3d`
    * Classes in folder [gui](/src/compiler/java/runtime/graphics/gui/) are grouped into package `gui`
    * Classes in folder [processing](/src/compiler/java/runtime/graphics/processing/) are grouped into package `processing`
    * Classes in folder [robot](/src/compiler/java/runtime/graphics/robot/) are grouped into package `robot`
    * Classes in folder [network](/src/compiler/java/runtime/network/) are grouped into package `network`
    * Classes in folder [mqtt](/src/compiler/java/runtime/network/mqtt/) are grouped into package `mqtt`
    * Classes in folder [additional](/src/compiler/java/runtime/unittests/system/additional/) are grouped into package `system`
    * Classes in folder [unittests](/src/compiler/java/runtime/unittests/) are grouped into package `org.junit.jupiter.api`
    * Classes in folder [gng](/src/compiler/java/runtime/graphics/gng/) are grouped into package `gng`
    * Classes in folder [niedersachsen](/src/compiler/java/runtime/modules/niedersachsen/) are grouped into package `niedersachsen`
    * Classes in folder [nrw](/src/compiler/java/runtime/modules/nrw/) are grouped into package `nrw`
  * Later on, all of these packages except gng, niedersachsen and nrw should be imported by default to achieve backward compatibility.
  * Additional packages are stored in [WorkspaceSettings.libraries](/src/client/communication/Data.ts)

If i forgot existing system classes, please suggest package names and add them to the list above.
 
### server side: 
  * add table `userlibrary` to database:
    ```sql
       CREATE TABLE `userlibrary` (
                               `id` bigint(20) NOT NULL AUTO_INCREMENT,
                               `name` varchar(100) NOT NULL,
                               `files` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,  -- contains list of files and folders (id, name, text, isFolder, parent_folder_id) encoded in json
                               `owner_id` bigint(20) DEFAULT NULL,
                               `schule_id` bigint(20) NOT NULL,
                               `based_on_workspace_id` bigint(20) DEFAULT NULL,
                               `published_to` int(11) NOT NULL,
                               `description` varchar(5000) NOT NULL,
                               `timestamp` varchar(20) NOT NULL, -- format '10.11.2026, 17:15:20',
                               `deleted` tinyint(1) DEFAULT 0,  -- 1 if library no longer gets published and may get deleted if no workspace uses it anymore
                               PRIMARY KEY (`id`)
                              ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    ```
  * add table `userlibrary_workspace` to database:
    ```sql
       CREATE TABLE `userlibrary_workspace` (
                               `id` bigint(20) NOT NULL AUTO_INCREMENT,
                               `userlibrary_id` bigint(20) NOT NULL,
                               `workspace_id` bigint(20) NOT NULL
                               PRIMARY KEY (`id`)
                              ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    ```
  * add ORM class `UserLibrary` for table `userlibrary`
  * add ORM class for `userlibrary_workspace`:
  ```java
      @TableAnnotation(identifier = "userlibrary_workspace")
      public class UserLibraryWorkspace extends DBObject {

        public static ObjectStore<Workspace> objectStore;
        public static Type type = new TypeToken<Workspace>() {
        }.getType();

        @ColumnAnnotation(nullable = false, referencesOneToMany = UserLibrary.class)
        Long userlibrary_id;

        @ColumnAnnotation(nullable = false, referencesOneToMany = Workspace.class)
        Long workspace_id;
      }
   ```
  * add servlet to set library-ids for a given workspace:
    * check if user has permission to edit the workspace
    * compare against existing libraries for this workspace and get list of libraries to remove from workspace and list of libraries to add to workspace.
    * check if user has permission to use the libraries
    * delete/add libraries
  * add servlet to retrieve libraries from server:
    * servlet is sent a list of library-ids
    * servlet does only check if user belongs to same school as libraries. It doesn't check if user has permission to access the libraries.
    * servlet serves library-objects
  * when Workspace object is sent to client then the list of library-ids for this workspace should get serialized
  * don't evaluate library ids if workspace is sent to sendUpdates servlet
  * Repositories: If a user checks out a workspace from a repository, he has to add libraries manually. Perhaps we try to automate this later on.
  * add servlets to 
    * publish workspace as library or update existing library
    * delete library (this sets deleted = 1; deletes record only if no workspace uses this library)
    * return a list of library-infos (all fields except files) for available user-libraries
    * return a library


### new client side data structures:
  * Add user_library_ids field to [WorkspaceData](/src/client/communication/Data.ts)
    ```typescript
    export type WorkspaceData = {
        user_library_ids: number[]
    }
    ```
 * Create type `UserLibraryData` based on server side table `userlibrary` (only for client-server-communication)
 * Create class `UserLibrary`. Difference from `UserLibraryData` is field files:
    ```typescript
    export class UserLibrary = {
        ...
        files: GUIFile[]
    }
    ```

### handling of user-libraries by the client
  * The client has a library cache with a list of user-libraries loaded during the current session
  * When the user opens a workspace, 
    * the client fetches the libraries from the cache,
    * loads those from the server that the cache didn't have and
    * compiles the library-classes.
  * The library files are not shown in the file list.
  * When compiling the user's java files, all use-library classes are in the global namespace. They shadow system-library classes with the same name. These system-library classes can then only be reached with package prefix.
  * All library methods are executed fullspeed.
  * If a user enters a library method with "step into" or if the program is paused when executing a library method, then the file is shown in the editor, but read-only.
  * In python, user-library wheels are added as python-files before each compilation.

### client-side GUI
  * The caption of the file explorer doesn't display the workspace identifier any more, but two toggle-buttons "Files" and "Libraries" (german: "Dateien" and "Bibliotheken"), like the buttons "Klassen" and "Prüfungen" in the teacher explorer. Default is "Dateien"
  * When "Files" is selected, the file-treeview is shown as it is now 
  * When "Libraries" is selected, a library-treeview is shown
    * There's no "add folders" button and no add-Button
    * The caption-line of the treeview has a settings-button on the right side. It leads to a modal window where the user can add/remove user libraries (see below)
    * In java, there's one folder "system libraries" and one folder "user libraries" which contain entries for system libraries/user libraries
    * In python only user-libraries are displayed, therefore we need no folder structure.
  * Perhaps its best to add a method to the Treeview-Accordion which allows to switch a whole treeview-component to achieve the switching from library-treeview to file-treeview.

#### Modal window to add/remove user libraries
  * Style like "Manage repositories" window
  * Caption: "Libraries for Workspace <Workspace identifier>"
  * Three columns:
    * List of libraries used by the workspace ("Verwendete Bibliotheken"). Each entry has a rubbish-bin icon on the right side to remove it.
    * List of available libraries. On top of this list: 
      * Section "Veröffentlicht für:" with toggle buttons "System", "Schule", "Klasse", "User". The state of this toggle button filters the list.
      * Additional Input field to filter the list.
      * Each entry has a green plus-button on the right side to add it to the list of libraries used by the workspace.
      * List of available libraries doesn't show libraries which are already in the list of libraries used by the workspace.
      * library with deleted == true are not shown
    * Details-Panel
      * If the User selects an entry in each of the two library-lists, 
        * it is highlighted in blue (same background-color and border color as selected elements in treeview component)
        * all other entries in both list are unselected
        * the details of the selected library are shown in the Details-Panel:
          * Name
          * timestamp of last publication
          * Author ( = username of the owner of the workspace that is linked to the library via `based_on_workspace_id`)
          * description
          * List of all public classes together with their public methods (with javadoc) in sourcecode-format
#### functionality "publish as workspace"
  * add "publish as workspace" to the workspace context menu.
  * if the user clicks it, open a modal window (style like "create repository") with
    * caption "Publish workspace <name> als library"
    * input field to enter library name (default: workspace name)
    * textarea to input library description
    * dropdown-field to choose "published to" (like in "create repository")
    * Buttons "OK" and "Cancel"

#### functionality "manage libraries"
  * like "manage repositories"
    * has left and right panel
    * left panel displays list of libraries whose `based_on_workspace_id` points to a workspace owned by the user
    * each entry has a rubbish-bin icon on the right side to delete the library (not the workspace)
      * if it is clicked, a context menu opens with items "Abbrechen" and (red:) "Ich bin mir sicher: löschen!"
    * 
    * right panel has three panels (vertical):
      * Panel "Edit details"
        * input field to enter library name (default: workspace name)
        * textarea to input library description
        * dropdown-field to choose "published to" (like in "create repository")
        * Buttons "Save"
      * Panel "Publish update" (only active if based_on_workspace_id is not null )
        * short description: "Hier können Sie den Inhalt des Workspaces <Workspace-identifier> in die Bibliothek kopieren und sie damit updaten."
        * label "Last publish date: <last publish date>"
        * Button "Update"
      * Panel "Choose other Workspace as source for library"
        * Treeview with the user's workspaces; the workspace that is linked to the library via "based_on_workspace_id" is selected.
        * If the user selects another one, show dialog "Do you really want to choose workspace <workspace-name> as source for library <library-name>? The libraries files will be overridden by the workspace's files." and options "Yes"/"Cancel". If "Yes" is chosen, then link the new workspace to the library and update the library with the workspace's files.



## Review (2026-12-19)
Review of the concept above against the code of both repositories (client: this repo, server: `Online-IDE-Server`), followed by a Q&A with the author. Section "Decisions" records the answers; where it differs from the concept above, the decisions apply. The other sections give reasons and implementation notes. Points marked **(recommendation)** weren't decided in the Q&A.

### Decisions
| Topic | Decision |
|---|---|
| Exported Java classes | Every `public` top-level class of a library is exported and usable by its simple name. A package declaration is optional; it only gives the class a qualified name (`mylib.Graph`) for disambiguation. Classes without `public` are internal to the library. (Replaces "visible from outside only if the first line contains a package declaration".) |
| Own classes vs. library classes | Precedence: classes of the own workspace > exported classes of user libraries > system classes. Shadowed classes stay reachable by their qualified name. The `java.lang` types the compiler uses implicitly can't be shadowed (see below). The compiler gives no warning or info about shadowing. |
| Two user libraries export the same simple name | Using the simple name is a compile error ("ambiguous", naming both qualified names); the qualified names work. |
| Runtime names of system classes | Like real Java: `getClass().getName()` returns `java.util.ArrayList`, exceptions print as `java.lang.ArithmeticException: / by zero`. This deliberately changes the output of existing programs (see "Real Java runtime names"). |
| Versions | Every publication creates a new, immutable version. A workspace uses (pins) one specific version of each library; the user decides when to switch to a newer one. So exams and graded workspaces can't be broken by updates. |
| Tables | Split: `userlibrary` (metadata) + `userlibrary_version` (snapshots); `userlibrary_workspace` links workspaces to versions. |
| Storage of a workspace's libraries | Only in table `userlibrary_workspace` (as in the concept). Every path that copies workspaces must copy the links (list below). |
| Dependencies | A library may depend on system libraries only (gng, nrw, niedersachsen). Publishing stores the language and the system libraries of the source workspace; they are activated automatically in workspaces that use the library. No dependencies between user libraries in v1. |
| Publishing scope | Teachers: private, class, school. Students: private, class (classmates and their teachers, like repositories). |
| Owner deleted | Libraries are kept while workspaces use them: `owner_id` becomes null, `deleted` = 1, the stored author name stays visible. The records are removed once unused. |
| Moderation | Besides the owner, school admins can unpublish (`deleted` = 1) any library of their school. |
| Access check when downloading | A version is served if the user may use the library (owner, or `published_to` includes him) or if it is linked to a workspace the user may read (own workspace, a student's workspace for his teacher, exam workspaces). |
| Content of a library | Source files only (Java: `.java`, Python: Python files). No data files, no spritesheet in v1. |
| Compile errors | Publishing and updating are refused while the workspace has compile errors; the dialog lists them. |
| Main programs and tests in library files | Ignored in workspaces that use the library: not startable, statements never run, `@Test` methods not in the test runner. The author can keep demo programs and tests in the library's workspace. |
| Step into | Library code is stepped over like system code unless a setting allows entering it. If the program pauses inside library code (pause button, exception), the library file is shown read-only. |
| Library treeview | Below a user library entry its files (with folders) are shown; they open read-only in the editor. |
| Python | Each Python library has a package name chosen when publishing; users write `from mylib import Graph`. The library's files are written into Pyodide's file system below this package (no wheels). |
| Embedded IDE | No user libraries in v1. |

### Errors and gaps in the concept text
- Path of the `additional` classes: it is [system/additional](/src/compiler/java/runtime/system/additional/), not `unittests/system/additional`.
- The Niedersachsen classes already are in package `nds` (`NiedersachsenModule.getStandardImports` returns `nds.*`), and existing programs may contain `nds.Queue` or `import nds.*;`. Keep `nds` (optionally add `niedersachsen` as a second name) instead of renaming it.
- Packages already exist for `robot`, `mqtt`, `nrw` and `nds` (field `package` of the class declaration, `DeclareType.ts`). Only `robot.*` is imported by default today (`SystemModule.getStandardImports`); `mqtt` classes need `import mqtt.*;`. Importing all standard packages by default puts `MqttClient` etc. into the global namespace, which is harmless with the shadowing rule.
- `UserLibraryWorkspace` snippet: `objectStore` and `type` are declared with `Workspace` instead of `UserLibraryWorkspace`.
- SQL of `userlibrary_workspace`: comma missing before `PRIMARY KEY`.
- Table `userlibrary` lacks the programming language (a Java workspace must not use a Python library) and the system libraries the library needs.
- `files` must be a lazily fetched column (`@ColumnAnnotation(lazyFetching = true)`, like the content of `Repository`): the server loads every table into RAM at startup.
- `timestamp varchar(20)` in the format `'10.11.2026, 17:15:20'` can't be sorted or compared. Store epoch milliseconds (`bigint`) and format them on the client.
- "Author = username of the owner of the workspace `based_on_workspace_id` points to": that workspace may be deleted while the library lives on. Use `owner_id`, and store the author's name in the library for the case that the owner is deleted.
- "Manage libraries", left panel: list the libraries with `owner_id` = user, not via `based_on_workspace_id` (same reason).
- The context menu entry is called "publish as workspace"; it should be "publish as library" ("Als Bibliothek veröffentlichen"). The dialog caption "Publish workspace <name> als library" mixes languages.
- Filter button "User" in the library modal: call it "Privat"/"Private" (that's what it filters).
- Students' publishing scope changed (see decisions): private and class.
- Servlet "set library-ids for a given workspace": with versions it sets version ids.
- Python: "a library is a python-wheel" and "user-library wheels are added as python-files" contradict each other; replaced by the package decision.

### Server
#### Tables
```sql
CREATE TABLE `userlibrary` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` varchar(5000) NOT NULL DEFAULT '',
  `language` varchar(30) NOT NULL,              -- value of WorkspaceSettings.language
  `python_package` varchar(100) DEFAULT NULL,   -- only for python libraries
  `owner_id` bigint(20) DEFAULT NULL,           -- null after the owner's account was deleted
  `author_name` varchar(200) NOT NULL,          -- shown as author (also when owner_id is null; differs from the owner for imported copies)
  `origin_uuid` char(36) NOT NULL,              -- identity across schools and servers; imported copies keep it, so NOT unique (see "Export and import")
  `schule_id` bigint(20) NOT NULL,
  `based_on_workspace_id` bigint(20) DEFAULT NULL,
  `published_to` int(11) NOT NULL,              -- 0 private, 1 class, 2 school
  `deleted` tinyint(1) NOT NULL DEFAULT 0,      -- 1: no longer offered; removed when no workspace uses it
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `userlibrary_version` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userlibrary_id` bigint(20) NOT NULL,
  `version` int(11) NOT NULL,                   -- 1, 2, 3, ... per library
  `files` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,  -- json; lazy fetching
  `api` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,    -- json; lazy fetching; see "API summary"
  `files_hash` char(64) NOT NULL,               -- SHA-256 of the content, computed by the server (see "Export and import")
  `system_libraries` varchar(500) NOT NULL DEFAULT '[]',                          -- json, e.g. ["gng"]
  `published_at` bigint(20) NOT NULL,           -- epoch milliseconds
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `userlibrary_workspace` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `userlibrary_version_id` bigint(20) NOT NULL,
  `workspace_id` bigint(20) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
```
Each table needs a model class, a DAO, the ObjectStore registration in `DBModelManager.buildModel` and an entry in `schema online-ide.sql` (server CLAUDE.md, "Adding a table"). Declare the FK columns with `referencesOneToMany`, so that `getObjectsRelatedTo` finds the versions of a library and the links of a workspace or version.

Rules:
- Versions are immutable. A workspace links at most one version of each library (checked by the servlet).
- A workspace can't use a library whose `based_on_workspace_id` is the workspace itself (its classes would exist twice).
- Clean-up: a version is deleted when it isn't the latest version of its library and no workspace links it. A library with `deleted` = 1 is deleted (with all its versions) when none of its versions is linked. Run this whenever links disappear (servlet, deletion of workspaces, deletion of users) and additionally in `OnlineIDEDatabaseCleanup` at startup as a safety net.
- **(recommendation)** Limit the size of a version (e.g. 1 MB of source) and possibly the number of libraries per user.

#### Visibility (`published_to`)
One helper, used by the library list and by the access check, based on the repository logic in `GetRepositoryListController`:
- 0 private: owner only.
- 1 class: `user.isTeacherOf(owner) || owner.isTeacherOf(user) || user.hasSameClassAs(owner)`. For a teacher's library these are the students of his classes, for a student's library his classmates and their teachers.
- 2 school: same `schule_id` (only teachers may choose it).

`published_to` is checked only when a version is added to a workspace. Later changes (e.g. back to private) don't remove the library from workspaces that use it; they still load it because of the rule "linked to a workspace the user may read".

#### Servlets
| Servlet | Checks and behaviour |
|---|---|
| `getUserLibraries` | Metadata of the libraries visible to the user with `deleted` = 0, plus number and date of the latest version. Option `onlyOwn` for "manage libraries"; there, school admins can get all libraries of their school. |
| `getUserLibraryVersions(versionIds)` | Files of the versions; access rule from the decisions. |
| `getUserLibraryApi(versionId)` | API summary for the details panel (could also be part of `getUserLibraries` if it stays small). |
| `setWorkspaceUserLibraries(workspaceId, versionIds)` | User may edit the workspace (owner, not read-only, not during an exam); diff with the existing links; for each added version: library visible to the user, not deleted, same language as the workspace, at most one version per library, not the workspace's own library. |
| `publishUserLibrary(workspaceId, name, description, publishedTo, pythonPackage, files, api, systemLibraries)` | Creates the library and version 1. Students may not choose 2. |
| `publishUserLibraryVersion(libraryId, workspaceId, files, api, systemLibraries)` | Owner only. Creates a new version. If `workspaceId` differs from `based_on_workspace_id` ("choose other workspace as source"), `based_on_workspace_id` is updated. Workspaces keep their versions. |
| `updateUserLibraryDetails(libraryId, name, description, publishedTo)` | Owner only. |
| `deleteUserLibrary(libraryId)` | Owner, or school admin of the library's school; sets `deleted` = 1, then clean-up. Log admin actions with `adminLoggerInfo`. |

**(recommendation)** The client sends the files with the publish requests: it has just compiled them, so it knows which files are source files and that they compile, and it generates the API summary. The server checks that the user owns `workspaceId`. Before publishing, the client flushes pending file updates, so the library equals the stored workspace.

`GetWorkspacesController` (and wherever teachers get workspaces of students, and exam workspaces) sends `user_library_version_ids` with each workspace; `sendUpdates` ignores this field (as in the concept).

#### Paths that copy, delete or export workspaces
Since the table is the only storage, all of these need code for the links:
- `Workspace.copyTeachersWorkspaceForStudents` (server `Workspace.java`), used by `DistributeWorkspaceController` and by `CRUDPruefungController` (exams). With `merelySupplementIfWorkspaceExists`, add missing links to existing copies. The copies get the teacher's links without permission check (the teacher decided; the access rule lets the students load them).
- `DuplicateWorkspaceController`.
- `WorkspaceDAO.delete`/`deleteMultiple`: delete the links, set `based_on_workspace_id` of libraries to null, clean-up.
- `UserDAO.deleteMultiple`: libraries of deleted users get `owner_id` null and `deleted` = 1, then clean-up. (Today it deletes the user's repositories.)
- School export/import (`exportschool/ExportedSchool`, `ImportSchoolsController`, `ImporterMaps`): libraries, versions and links, with id remapping.
- Client-side workspace export/import (`WorkspaceImporterExporter`, `ImportWorkspaceGUI`): see section "Export and import of workspaces (JSON)".
- Repositories: manual, as in the concept. The checkout dialog could at least name the libraries the source workspace used.

### Java: system packages
#### Package table
All classes registered in `SystemModule` and `DatabaseModule`, with suggested packages. Classes of the real Java library get their real package, so code copied from other IDEs compiles with its imports (today `import java.util.ArrayList;` is a compile error).

| Package | Classes |
|---|---|
| `java.lang` | Object, String, Class, Enum, Math, System, Thread (with Thread.State), Runnable, Iterable, Comparable, Cloneable, Number, Integer, Long, Float, Double, Short, Byte, Boolean, Character, Throwable, Exception, RuntimeException, StackOverflowError, ArithmeticException, ClassCastException, CloneNotSupportedException, IllegalArgumentException, IllegalMonitorStateException, IllegalStateException, IndexOutOfBoundsException, NullPointerException, NumberFormatException, UnsupportedOperationException |
| `java.io` | PrintStream (type of `System.out`) |
| `java.util` | Collection, List, ArrayList, LinkedList, Vector, Stack, Queue, Deque, PriorityQueue, Set, HashSet, Map, HashMap, Iterator, Collections, Arrays, Comparator, Optional, Random, NoSuchElementException, ConcurrentModificationException, EmptyStackException, IllegalFormatException |
| `java.util.concurrent` | CopyOnWriteArrayList, Semaphore |
| `java.util.function` | Consumer, BiConsumer, Function, Predicate |
| `java.util.stream` | Stream |
| `java.math` | BigInteger |
| `java.text` | DecimalFormat |
| `java.time` | LocalDateTime, DayOfWeek |
| `java.time.format` | DateTimeFormatter |
| `java.net` | URLEncoder |
| `java.net.http` | HttpClient, HttpRequest, HttpResponse, HttpHeader |
| `java.sql` | Connection, Statement, PreparedStatement, ResultSet (`client/libraries/java/database`) |
| `org.junit.jupiter.api` | Assertions (Executable: `org.junit.jupiter.api.function`) |
| `system` | Console, Files, Gamepad, Input, Key, KeyListener, MathTools, Sound, SystemTools, Timer, Vector2, VisualDebugger, DatabaseManager |
| `network` | WebSocket, WebSocketClient, JsonParser, JsonElement |
| `graphics2d` | classes in `graphics/` (World, Actor, Shape, ..., Position, Color, Sprite, TileImage, Turtle, MethodOfDestroyedGOException, ...) |
| `graphics3d`, `gui`, `robot` (exists), `mqtt` (exists) | as in the concept |
| `processing.core` (suggestion instead of `processing`) | PApplet. It's the package of real Processing, so `import processing.core.*;` from Processing sketches compiles. |
| `kara`, `hamster` (suggestion instead of `graphics2d`) | JavaKaraWorld, Kara; JavaHamsterWorld, Hamster. They are separate teaching tools, not 2D graphics. |
| `gng`, `nrw` (exists), `nds` (exists, see above) | optional system libraries |

`system/javalang/FileNotFoundException.ts` isn't registered in `SystemModule`; if it gets registered: `java.io`.

#### Real Java runtime names
- `pathAndIdentifierAsDotSeparatedString` is the key of the class registry (`__t.classes[...]`, `GeneratedCode.classObject`), of `extendsImplements` (instanceof, casts, catch clauses) and of the `checkCast` strings. Generated code derives them from the types, so it stays consistent. String literals in TypeScript don't: about 30 places like `getType("Object")`, `findType("Enum")`, `classes["..."]`, `isInstanceOf("...")`. Replace them with constants and add a test that every such name resolves.
- `Class.getName()` returns `type.identifier` (`ClassClass._getName`); even `robot.Robot` gives `Robot` today. Change it to the qualified name and add `getSimpleName()`, which doesn't exist yet.
- Exception texts use `getClassName()` = `type.identifier` (`ObjectClassStringClass.ts`, `ThrowableClass.getIdentifier`, `ExceptionPrinter`): use the qualified name for `toString()`, uncaught exceptions in the console and test runner failures. Check `Object.toString()` and `PriorityQueueClass` (uses `getClassName()`) as well.
- Pre-existing bug found during the review: `ThrowableClass._toString` returns `new StringClass(this.getClassName() + ": " + this.message ? this.message : "")`. Because of operator precedence it returns only the message (or `undefined`). Real Java: the class name if the message is null, otherwise `className + ": " + message`.
- Backward compatibility: programs keep compiling, but their output changes wherever class names are printed. Tests with such expected output have to be updated; the change belongs in the changelog/help.
- The global namespace stays: `SystemModule.getStandardImports` returns all standard packages, so simple names keep working. User classes without package declaration keep their simple names.

### Java: packages and user libraries in the compiler
#### `package` declarations
- Lexer and parser don't know `package` yet. Parse `package a.b;` before the imports (comments may come before it). Treat `package` as a keyword only there: today it's a valid identifier in user programs (e.g. a variable `package`), and a reserved word everywhere would break them.
- A package declaration gives the file's top-level types the qualified name `a.b.X`. Types of the same workspace (or the same library) see each other by simple name without imports, regardless of packages. That's lenient like today, and it's what "all files of the library see each other" needs.

#### Visibility at the library boundary
- The compiler has no package-private visibility: a missing modifier is stored as `public` (`ASTNodeFactory.buildNodeWithModifiers`, `types/Visibility.ts`). Add a flag that records "no modifier"; inside a workspace, keep treating it as public (backward compatibility).
- Top-level classes: exported if declared `public` (decision).
- Members **(recommendation)**: as in Java: members without modifier are internal to the library, `protected` members are visible in subclasses in the workspace that uses the library. The publish dialog shows the exported API (see "API summary"), so the author sees what users get.

#### Name resolution and shadowing
- Order: types of the own workspace and explicit imports > exported types of user libraries > system types in the global namespace (`globallyImportedTypes`) > qualified names.
- `DeclarationCollector.gatherTypeDefinitionNodesRecursively` reports `typenameUsedInLibrary` if a class of the workspace has the name of a system class. Change this to shadowing, except for the `java.lang` types the compiler uses implicitly (Object, String, Class, Enum, Iterable, Throwable, Exception, RuntimeException, Number and the wrapper classes). This only turns former errors into valid programs.
- Ambiguity: the error message lists the qualified names. If neither library uses a package, there's no qualified name; then the message says that only one of the two libraries can be used.

#### Namespaces at runtime
- The class registry, `extendsImplements` and the type store are keyed by `pathAndIdentifierAsDotSeparatedString`. Library-internal classes of two libraries (e.g. both have a non-public `Node`) or exported classes without package would collide there. Give the types of each library version an internal key prefix (e.g. `$lib<versionId>.`) and keep the Java name (for `getName()` and messages) separate. Since `pathAndIdentifierAsDotSeparatedString` is used as registry key and as display name today, split it into two fields first.

#### Compiling libraries
- Compile library files as hidden `JavaCompiledModule`s in the same `JavaModuleManager`, flagged with their library version. `compileIfDirty` then treats them as unchanged after the first run, so they cost time only when a workspace is opened. Precompiling them into the library type store (like system classes) would make switching workspaces faster but needs a second code path; not worth it for v1. Since versions are immutable, compiled library modules could later be cached for the session.
- Hidden modules: not in the file list, no error markers. Publishing requires error-free code, so errors can only come from later compiler changes; then show one error "library X (version n) can't be compiled: ..." in the error list.
- The system libraries of a library version (`system_libraries`) are activated in addition to `workspace.settings.libraries` (`JavaLibraryManager.addLibraries`).
- Main programs of library files: excluded from `JavaTypeStore.getMainClasses` and the start buttons; `JavaExecutable.getTestMethods` skips library modules; the class diagram treats library classes like system classes. Static initializers of library classes run as usual.
- Tests **(recommendation)**: let `src/test/java` blocks declare library files, e.g. with a separator line inside the block (`//:: library mylib/Graph.java`), so library code needn't be escaped in the JSON header. Then export rule, shadowing, ambiguity and runtime keys can be tested without server.

#### Full speed and debugging
- "Library methods run at full speed": reuse `@Fullspeed` (`Thread.enterFullspeedMode`, `fullspeedCounter`). Problem: the counter stays > 0 while library code calls back into user code (a library game loop calling the user's `act()`, a user subclass overriding a library method, a `Comparator` lambda passed to a library method). Then the user's code also runs at full speed, and the speed slider and the step-by-step display don't work for it. Full speed has to depend on the current frame, e.g. a user method called from library code suspends full speed until it returns.
- Step into (decision: step over by default): implement it as a step filter, like Java debuggers do. "Step into" on a library call runs until the next step in non-library code, which is either a callback into user code or the step after the call. Setting `debugger.stepIntoLibraries` (default "no") makes library code behave like user code.
- Pause or exception inside library code: the editor shows the library file read-only (monaco model per library file with `readOnly`), with a caption like `Graph.java (Bibliothek mylib, Version 3)`. The call stack shows library frames. No breakpoints in library files in v1.

### Python
- Package name: chosen in the publish dialog. It must be a valid identifier and must not be the name of a Pyodide package (`PythonLibraries`), of an IDE module (graphics2d, system, spritelibrary, graphics_and_games, ...) or of a standard library module. When a library is added to a workspace, its package must not collide with the package of another library or with a top-level module/folder of the workspace.
- **(recommendation)** The author's workspace already has the layout users get: the library is a top-level folder of the workspace, and its name is the package name. Reason: the files of a library import each other, and `from helpers import x` in the author's workspace stops working once the files lie below `mylib/` (it would need `from mylib.helpers import x` or `from .helpers import x`). If the author develops inside `mylib/`, the imports are the same in both places, and test programs outside the folder (which aren't published) show how to use the library. The publish dialog then offers the workspace's top-level folders as package.
- Engine: write the library files below a directory on `sys.path`, e.g. `/home/pyodide/.userlibs/mylib/...` (like the IDE's `graphics2d` package). `ide_imports.py` must not try to load a Pyodide package for imports that resolve to a user library.
- pyright: create the files in its virtual file system below a path on its search path (`pyright/createFile`), without opening them as documents (no diagnostics for library files).
- Debugger (`ide_debugger.py`): frames of files below the library directory are library code: no line events in them (`sys.monitoring.DISABLE` for their code objects) at full speed and in paced mode, "step into" steps over them unless the setting allows it, tracebacks and the call stack show e.g. `mylib/graph.py (Bibliothek)`.
- pytest doesn't collect library files (they lie outside the project folder); the class diagram treats library classes like system classes.

### Client
- Data: `WorkspaceData.user_library_version_ids: number[]` (versions, not libraries). Types `UserLibraryInfo` (list entry without files) and `UserLibraryVersionData` (files as JSON), class `UserLibrary` with `files: GUIFile[]` (read-only, never part of `workspace.getFiles()`).
- Cache: versions are immutable, so a cache keyed by version id is valid for the whole session (it could even be kept in IndexedDB across sessions).
- Loading: when a workspace is opened, load the missing versions with one request and give them to the compiler. Starting a program has to wait for them (`Interpreter.startWhenCompiled`, `Compiler.finishPendingCompilation`). Discard results that arrive after a workspace switch. Every place that compiles a workspace needs this: own workspaces, the teacher's view of student workspaces, exam correction.
- "Update available": library tree and modal show e.g. `mylib (Version 3, Version 5 verfügbar)` with a button that switches the workspace to the latest version (same servlet).
- During exams, students can't change libraries (settings button inactive).
- The system library checkboxes of the workspace settings dialog (`JavaLanguage.ts`, around lines 351-377) move into the new modal (filter "System"), so there's one place for libraries. The standard library is shown but can't be removed.
- Publishing: compile; refuse with error list if there are errors; flush pending file updates; collect source files, API summary and system libraries; send.
- API summary **(recommendation)**, column `api`: generated by the client when publishing, from the compiled types: exported classes with their public/protected members, signatures and javadoc (Java), classes and functions with docstrings (Python, via `PythonClassScanner`). The details panel and the publish dialog show it without downloading and compiling the library.

### GUI
- Toggle "Dateien"/"Bibliotheken": `GUIToggleButton` (used by `TeacherExplorer` for "Klassen"/"Prüfungen") can be reused; `TreeviewAccordion` needs a method to swap the treeview of an accordion element.
- Library treeview: Java: folders "Systembibliotheken" (standard library, gng, nrw, niedersachsen) and "Benutzerbibliotheken"; each user library node shows name and version, its files (with folders) below it open read-only. Python: flat list of user libraries with their files. The settings button opens the modal.
- Modal: filters "System", "Schule", "Klasse", "Privat"; only libraries of the workspace's language; adding a library adds its latest version; the list of used libraries shows the version and whether a newer one exists.
- Publish dialog: name, description, published to (students: private/class), for Python the package folder; shows the API that will be exported.
- Manage libraries (main menu, next to "manage repositories"): school admins can switch to "all libraries of the school" to unpublish libraries of others. Panel "Publish update" says that workspaces keep their version until their users update; optionally it shows how many workspaces use which version.
- Deleting: confirmation as in the concept; the text says that workspaces that use the library keep working.

### Export and import of workspaces (JSON)
Use case: a teacher exports workspaces and sends the file to a teacher of another school, who imports them. The libraries the workspaces use belong to the first school, and the second teacher may not access them, so library ids in the export file are useless there. The export file has to contain the libraries themselves.

How it works today (`WorkspaceImporterExporter.ts`): the client exports one workspace, a folder or all workspaces as a JSON array of `ExportedWorkspace` objects (the zip export contains the same JSON as `all_workspaces.json`). Each object is self-contained: files, settings and the spritesheet as base64, which the import uploads again. In the import dialog the user drags single workspaces of a file into his workspace tree. A teacher who views a student's workspaces imports into the student's account (`main.workspacesOwnerId`). The embedded IDE only exports (`MainEmbedded`), so only the Online-IDE's import changes. Workspace settings are exported, but they don't contain user library ids (those live in `userlibrary_workspace`), so no outdated ids end up in other schools.

#### Export
- `ExportedWorkspace` gets an optional field `userLibraries?: ExportedUserLibrary[]`: every library version the workspace uses, with its files, like the spritesheet. Each workspace object stays self-contained, even if several workspaces of one file use the same version, because the dialog imports single workspaces of a file. Library sources are small compared with the embedded spritesheets.
  ```typescript
  export type ExportedUserLibrary = {
      originUuid: string,          // identity of the library, see below
      name: string,
      description: string,
      language: string,            // "Java" | "Python"
      pythonPackage?: string,
      authorName: string,
      version: number,
      publishedAt: number,         // epoch milliseconds
      systemLibraries: string[],
      files: ExportedFile[],       // same type as ExportedWorkspace.modules
      api?: string                 // API summary (json)
  }
  ```
- Before exporting, the client loads all versions the exported workspaces use that aren't in its cache, with one request. If a version can't be loaded, the export continues without it and tells the user.
- The file stays an array of `ExportedWorkspace`, and the new field is optional, so existing export files still import as before.
- Zip export **(optional)**: also write the files of each library version into a folder `_libraries/<name> (Version n)/` for people who read the zip. The import only reads `all_workspaces.json`.
- Exporting reveals nothing new: whoever can export a workspace can already read its libraries in the library treeview. Libraries are no way to hide code (e.g. solutions) from students; the help should say so.

#### Identity of libraries
Two new columns (included in the table definitions above and in `db-update.sql`):
- `userlibrary.origin_uuid` (`char(36)`): random UUID, created by the server when a library is published for the first time. Copies created by importing keep it. So it isn't unique in the table: it identifies a library and its copies across schools and servers, and the server only looks it up among libraries the acting user owns or may use.
- `userlibrary_version.files_hash` (`char(64)`): SHA-256 that the server computes from a canonical form of the version's content (files sorted by path, each with path and text; empty folders; system libraries). It recognizes identical content regardless of file ids. Side benefit: an update without changes can be refused ("no changes since version n").

Both are looked up in RAM (ORM index); the database needs no index for them.

#### Import
After creating the workspace and its files (as today), the client sends the workspace's `userLibraries` to a new servlet `importUserLibraries(workspaceId, libraries)`. The server checks that the acting user may change the workspace (same check as for creating a workspace for `owner_id`), the language (must match the workspace), the size limit and the python package name. Then it handles each exported library version E in this order:
1. **Reuse:** if a version with E's `originUuid` and `files_hash` exists in a library that the acting user may use (owner or `published_to`, not deleted), link it. This covers imports within the same school (backups, moving workspaces into a student's account) and importing the same library again.
2. **Add a version:** otherwise, if the acting user owns a library with E's `originUuid` that isn't deleted (a copy from an earlier import, or his own original whose old version was removed by the clean-up), add E as a new version to it and link it. The version keeps its number if it is still free in that library, otherwise it gets the next free number.
3. **Copy:** otherwise create a new library owned by the acting user: name, description, language, python package, author name and `origin_uuid` from E; `published_to` = 0 (private); `based_on_workspace_id` = null; `schule_id` of the acting user. Its version is E (files, API, system libraries, publication date). Link it.

The servlet returns the linked version ids; the client takes the files from the import file (or its cache) and compiles. The workspaces of one import are created one after another, so a second workspace using the same library finds the copy made for the first one (step 1 or 2). The importing teacher ends up with one library per original library, containing all imported versions.

Consequences:
- The teacher of the other school gets private libraries named like the originals, with the original author shown. In "manage libraries" he can publish them to his classes or his school, or choose one of his workspaces as source and publish versions of his own.
- If the first teacher later sends workspaces with a newer version, the second teacher's library gets this version (step 2), and his workspaces with older versions show "newer version available".
- If a teacher imports into a student's account, the teacher owns the copy; the student loads it because it is linked to his workspace (access rule).
- Details panel: shows the author name, and also the owner if the owner isn't the author ("importiert von ...").
- Editing the import file can't harm others: step 1 needs identical content, step 2 only adds versions to libraries the acting user owns, step 3 creates a library of his own. A forged author name is only cosmetic.

#### Alternative considered
Unpacking the library files into the imported workspace as ordinary files (a folder named like the library; in Python like the package, so `from mylib import ...` keeps working). This needs no server changes, but the library becomes ordinary source code: no read-only files, no full speed, no updates, possible conflicts with the workspace's own class names, and every imported workspace gets a copy of its own. Could be offered later as an option of the import dialog ("Bibliotheken als Dateien importieren").

### Suggested order of implementation
1. System packages with real Java names, `getSimpleName()`, the `Throwable.toString()` fix, `package` declarations; update the tests. Independent of everything else.
2. Compiler support for user libraries (hidden modules, export rule, shadowing, ambiguity, runtime keys, ignored main programs and tests), with test harness support. Testable without server.
3. Server: tables, servlets, access rules, paths that copy/delete/export workspaces, clean-up.
4. Client: data types, cache, loading; GUI (treeview, modal, publish, manage).
5. Debugger: step filter, full speed only in library frames, read-only editor.
6. Python libraries.

## Implementation (2026-12-19)
All six steps of "Suggested order of implementation" are implemented in client and server. Where the implementation deviates from the review or leaves something out, it is listed here.

### Java: packages, names, shadowing
- System packages as in the table above (with the suggestions `processing.core`, `kara`, `hamster`); the mapping lives in `SystemModule.setPackages` (`JavaLibraryModule.setPackage`), not in the ~200 class declarations. `DatabaseModule`: `java.sql` (DatabaseManager: `system`), `GNGModule`: `gng`. All packages of the system module and of active library modules are in the global namespace (`JavaLibraryModuleManager.globalTypes`).
- Runtime key vs. Java name: `NonPrimitiveType.pathAndIdentifierAsDotSeparatedString` stays the runtime key (now qualified for system classes, e.g. `java.util.ArrayList`; prefix `#lib<versionId>.` for types of user libraries), `javaName` is the Java name, `getBinaryName()` the name of `Class.getName()` (`Outer$Inner`). TypeScript code refers to runtime keys via `SystemClassKeys` (`types/RuntimeNames.ts`); the library type store finds types by simple name as well (`JavaTypeStore` with `simpleNameFallback`), so `getType("Object")` keeps working.
- Name resolution: `module/TypeNameResolver.ts` (single type imports > own scope > on-demand imports > exported user library types > system globals; qualified names). Used by `TypeNodeResolver`, `TermCodeGenerator.compileSymbolNode` and `TypeCompletions`. Qualified names in expressions (`java.util.Collections.sort(l)`) are resolved by `TermCodeGenerator.resolvePackagePath`. Inner interfaces/enums which the type store also puts at its top level (old behaviour) are found with lowest priority, so old programs keep compiling.
- `package a.b;` (`Parser.parsePackageDeclaration`, contextual keyword); packages starting with `java` are reserved.
- Not shadowable: `NotShadowableTypeNames` in `RuntimeNames.ts`.
- `Throwable.toString()` fixed; uncaught exceptions print the qualified name (`java.lang.ArithmeticException in thread main: ...`).

### Java: user libraries in the compiler
- `JavaCompiler.setUserLibraries(CompilerUserLibrary[])` (type in `common/module/CompilerUserLibrary.ts`); library files are hidden modules (`JavaCompiledModule.userLibrary`).
- Export rule, ambiguity (`typeNameAmbiguous`), members without visibility modifier internal to the library (`isLibraryInternal`, error `libraryInternalMember`), main programs/tests/global methods of library files ignored.
- Tests: `src/test/java/UserLibraryTest.java`, `PackageTest.java` (harness: `//:: library <name>/<file>`, `//:: file <name>`), `src/test/python/UserLibraryTest.py` (`#:: library <package>/<file>`), `src/test/Interpreter.test.ts` (describe "code of user libraries").

### Debugger
- `Program.isLibraryCode`. With a speed limit, library frames run at full speed; the thread stops its batch whenever it enters or leaves library code (`Thread.stopAtLibraryBoundary`), so callbacks into the program run with the speed limit. Single steps never stop in library code (`Thread.#isSingleStepComplete`) unless setting `debugger.stepIntoLibraries` = yes (Java only; the python debugger always treats files outside the project folder as library code).
- Pausing inside library code and go to definition show the library file read-only with a banner over the editor. Breakpoints can't be set in library files (the editor's module lookup only knows workspace files).

### Server
- Model classes `UserLibrary`, `UserLibraryVersion`, `UserLibraryWorkspace`, DAOs, `javaide/userlibraries/UserLibraryManager` (visibility, access rule, links, clean-up, hash), servlets in `javaide/server/controller/userlibraries` (names as in the table above, plus `importUserLibraries`).
- `BaseDAO`: `select max(id)` of an empty table returned null and stopped the server; now `coalesce(max(id), 0)`.
- `ObjectStore.findByIdWithoutPopulating` (metadata of versions without loading their files).
- Paths that copy/delete workspaces and users call the manager; startup clean-up in `OnlineIDEDatabaseCleanup`; school export/import contain the three tables.

### Client
- `src/client/userlibraries/`: `ClientUserLibraryManager` (cache, loading on workspace switch via `RequiredResources`, compile after loading), `UserLibrary` (read-only `GUIFile`s), `UserLibraryService` (servlets), `LibraryPublisher`, `JavaApiSummary`, `PythonApiSummary`, GUI in `gui/` (`LibraryTreeview`, `UserLibrariesDialog`, `PublishLibraryDialog`, `ManageLibrariesDialog`, `FullPageView`). `TreeviewAccordion.replaceElement` swaps the file treeview and the library treeview.
- The system library checkboxes left the workspace settings dialog (hint there); system libraries are chosen in `UserLibrariesDialog` (filter "System").
- Export files: `ExportedWorkspace.userLibraries`; deviation from the review: `ExportedUserLibrary.files` has the server's format `{ path, text, isFolder }` (no file ids to remap).

### Python
- The engine writes library files to `/home/pyodide/.userlibs/<package>/` (`PythonEngine.#writeUserLibraries`, `ide_runner.clear_user_libraries`), which is on `sys.path` after the project folder; library modules are imported anew in each run; tracebacks show library frames as `mylib/graph.py" (Bibliothek)`.
- pyright: `createFile` can only create empty files, so library files are opened as documents below the IDE's folder (`<package>/<path>`); their diagnostics are ignored.

### Left out (optional points of the review)
- Zip export folder `_libraries/`, naming the libraries in the repository checkout dialog, IndexedDB cache of versions, compiled library modules cached across workspaces.
- Pre-existing bug, not fixed: `ImporterMaps.updateReferences` (school import) assigns `DBObject`s to `Long` fields and has no map for e.g. `Spritesheet`; the library tables follow the same pattern.
