# Safe Exam Browser (SEB) integration: concept

Goal: a teacher can mark an exam (Prüfung) as "only in Safe Exam Browser". Students then get to the exam workspace only with a SEB that runs with the configuration of this exam.

Status: concept, nothing is implemented yet. Researched in December 2026 with SEB 3.10.3 (Windows) and 3.7.2 (macOS/iOS).

## 1. Summary

**What SEB does:** it's a kiosk browser (Windows: Chromium, macOS/iOS: WebKit). It reads a `.seb` file with settings, opens the start URL given there and blocks everything else on the computer. To the web page it proves with a hash, the **Config Key**, that it runs with exactly this `.seb` file.

**What the server has to do** (the bigger part):

1. Generate a `.seb` file and its Config Key for each exam and offer it for download.
2. Issue one-time tickets, check the Config Key at login and remember in the session: "this is SEB for exam 17".
3. Hand out the exam workspace only to such sessions, and accept files of the exam only from them.

**What the client has to do:**

1. In the normal browser: show a "Start Safe Exam Browser" dialog instead of the exam.
2. In SEB: read the Config Key hash and send it with the login request, hide everything that isn't needed, block access to other servers, close SEB after the exam.

**Teacher GUI:** a few settings per exam in the exam administration (chapter 6).

The existing exam logic (states, modes, copying workspaces, push messages, grading) stays as it is.

## 2. How it works for students and teachers

```
 Normal browser                  Server                            SEB
 ──────────────                  ──────                            ───
 login (password or VIDIS)  ──►  exam needs SEB, session isn't SEB
                            ◄──  mustSwitchToSeb, no workspaces
 dialog "Start SEB"
 click: getSebTicket        ──►  ticket for (student, exam)
                            ◄──  sebs://www.online-ide.de/servlet/sebConfig/17/<key>/exam.seb??sebTicket=abc
 open link ────────────────────────────────────────────────────►  starts
                                                             ◄──  HEAD/GET exam.seb
                                 .seb file                   ──►  locks the computer, opens
                                                                  /index.html?silent=true&sebPruefung=17&sebTicket=abc
                                                             ◄──  login {ticket, page URL, Config Key hash}
                                 checks hash, session.sebPruefungId = 17,
                                 ends all other sessions of the student
 "exam continues in SEB"    ◄──  push message
                                 only the exam's workspace   ──►  exam
                                 teacher stops the exam      ──►  saves, shows "finished", opens the quitURL: SEB closes
```

- **Waiting room:** the link already works in state `preparing`. Students start SEB, log in and see "Waiting for the teacher to start the exam". The existing push message `startPruefung` then starts the exam for all of them.
- **VIDIS** needs no special treatment: the student logs in in the normal browser and the ticket carries the login over to SEB. The VIDIS pages needn't be allowed in SEB.
- **School computers without a normal browser:** the teacher distributes the `.seb` file (without ticket). SEB then shows the login form for username and password.
- **SEB crashes or the computer restarts:** log in again in the normal browser and click "Start Safe Exam Browser" again. The new SEB session ends the old one.
- **A student's computer can't run SEB:** the teacher exempts this student in the exam administration.

## 3. Facts about SEB that determine the design

Checked in SEB's source code ([Windows](https://github.com/SafeExamBrowser/seb-win-refactoring), [macOS/iOS](https://github.com/SafeExamBrowser/seb-mac)) and in [Moodle's SEB plugin](https://github.com/moodle/moodle/tree/main/public/mod/quiz/accessrule/seb).

| Fact | Consequence |
|---|---|
| The page gets `SHA256(page URL without #fragment + Config Key)`, not the Config Key itself. | The server repeats the calculation. With a one-time ticket in the page URL the hash is different for each login, so an old hash can't be reused. |
| SEB for Windows also sends this hash as header `X-SafeExamBrowser-ConfigKeyHash`, calculated from the URL of each request. The modern WebView of macOS/iOS is served by the JavaScript API instead. | Use only the JavaScript API `window.SafeExamBrowser.security.configKey` (Windows ≥ 3.4, macOS/iOS ≥ 3.0). |
| Windows injects the API asynchronously. On macOS/iOS the API is there at once, but the key is empty until `updateKeys()` has been called. | Poll for the key (see `SebClient`). |
| SEB downloads the `.seb` file without cookies, first with `HEAD`, then with `GET`. macOS/iOS remove the part after `??` from the download URL. | The download needs no session and must not consume or require the ticket. |
| Everything after the second `?` of the `sebs://` link is appended to the start URL if `startURLAppendQueryParameter` is set. | The ticket goes there. The `.seb` file, and so the Config Key, is the same for all students of an exam. |
| F5 reloads the page in SEB for Windows, by default after a confirmation dialog. | F5 starts the program in the IDE, therefore `browserWindowAllowReload=false`. The IDE needs its own "reload" menu item. |
| Ctrl+F opens SEB's own search bar in addition to Monaco's. | `allowFind=false` |
| By default SEB for Windows replaces the clipboard: its script handles `copy`, `cut` and `paste` events itself, written for simple text fields and `contenteditable` elements. | `clipboardPolicy=0` (normal clipboard), otherwise problems with Monaco are likely. SEB still empties the clipboard at the start. |
| `sebConfigPurpose=1` permanently reconfigures the SEB installed on the computer. | Always 0. |
| `URLFilterEnableContentFilter=true` enforces the classic WebView on macOS, which lacks the JavaScript API. | Only filter page navigation in SEB. The IDE itself blocks requests to other servers (chapter 5.5). |

## 4. Server

All Java snippets of this chapter were compiled against the current backend (in a copy). `SebConfig` calculates the correct Config Key for both reference files of Moodle's tests. Creating a ticket, checking it, and rejecting a wrong or reused one was tested without database. Not tested: a real SEB.

### 4.1 Database and configuration

```sql
alter table pruefung add column `seb_required` tinyint(1) DEFAULT NULL;
alter table pruefung add column `seb_settings` mediumtext DEFAULT NULL;
```

Add both to `schema online-ide.sql`. They must exist before the new server version starts.

`config.json` needs the public URLs (behind nginx the server can't know them):

```java
// class Configuration
public String publicUrlOnlineIDE;   // e.g. "https://www.online-ide.de", no slash at the end
public String publicUrlSqlIDE;      // e.g. "https://www.sql-ide.de"

public String getPublicUrl(int applicationIndex) {
    return Application.fromIndex(applicationIndex).isSqlIDE() ? publicUrlSqlIDE : publicUrlOnlineIDE;
}
```

The URL must match the one in the browser exactly (`www.` or not), because it's part of the hash.

### 4.2 Model

```java
/** Content of column pruefung.seb_settings. Contains secrets: must never be sent to students. */
public class SebSettings {
    /** random, part of the download URL of the .seb file, so that nobody can enumerate the exams */
    public String downloadKey;
    /** random; shown to the teacher, who needs it to end SEB when a computer causes trouble */
    public String quitPassword;
    /** additional pages students may open during the exam, e.g. "www.learnj.de/doku.php" */
    public List<String> allowedUrls = new ArrayList<>();
    /** students who may write the exam without SEB (e.g. if their computer fails) */
    public List<Long> exemptStudentIds = new ArrayList<>();

    /** Generated when the teacher saves the settings; not recalculated later, see SebConfigFactory. */
    public String configXml;
    public String configKey;
}
```

In `Pruefung`:

```java
// Not transient: the clients need to know it.
@ColumnAnnotation ()
private Boolean seb_required;

// transient: contains secrets. Gson must never serialize it for login responses and push messages.
@ColumnAnnotation ()
private transient JsonObject seb_settings;
private transient SebSettings sebSettings;

public boolean isSeb_required() {
    return Boolean.TRUE.equals(seb_required);
}

public boolean isSebRequiredFor(User student) {
    return isSeb_required() && getSebSettings() != null && !getSebSettings().exemptStudentIds.contains(student.getId());
}

public SebSettings getSebSettings() {
    if (sebSettings == null && seb_settings != null && !seb_settings.isEmpty()) {
        sebSettings = new Gson().fromJson(seb_settings, SebSettings.class);
    }
    return sebSettings;
}

public void setSebSettings(boolean required, SebSettings settings) {
    seb_required = required;
    sebSettings = settings;
    seb_settings = new Gson().toJsonTree(settings).getAsJsonObject();
    setDirty(true);
}
```

**`transient` is essential:** `Pruefung` objects are sent to students in `LoginResponse`, `SendUpdatesResponse` and `MessagePruefungStart`. Without it, quit password and Config Key would go to the students.

`CRUDPruefungController`, case `"create"`, has to call `newPruefung.setSebSettings(false, new SebSettings())`, because `seb_required` would otherwise be taken over from the request. The SEB settings are only changed by the new endpoint `updateSebSettings` (4.7).

`BaseSession` gets one field. Sessions are written to disk with Gson, so it survives a server restart:

```java
/** id of the exam if the client has proven that it is a Safe Exam Browser configured for this exam, otherwise null */
public Long sebPruefungId;
```

`forkSession` deliberately doesn't copy it.

### 4.3 The .seb file and the Config Key

A `.seb` file may be a plain XML property list. The Config Key is the SHA-256 hash of the same settings as JSON with special rules ("SEB-JSON": sorted keys, no whitespace, no escaping, without empty dictionaries and without `originatorVersion`).

```java
/**
 * Settings of a .seb file. Allowed value types: String, Integer, Boolean, byte[], List, Map (with String keys).
 * Deliberately no Double and no Date: SEB for Windows and for macOS/iOS didn't always serialize them identically.
 */
public class SebConfig {

    /** "case insensitive, culture invariant"; keys differing only in case: lower case first */
    private static final Comparator<String> KEY_ORDER =
            String.CASE_INSENSITIVE_ORDER.thenComparing(Comparator.reverseOrder());

    private final Map<String, Object> settings = new TreeMap<>(KEY_ORDER);

    public SebConfig set(String key, Object value) {
        settings.put(key, value);
        return this;
    }

    /** Content of the .seb file (unencrypted, uncompressed property list) */
    public String toXml() {
        var sb = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8"?>
                <!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "https://www.apple.com/DTDs/PropertyList-1.0.dtd">
                <plist version="1.0">
                """);
        writeXml(settings, sb);
        return sb.append("\n</plist>\n").toString();
    }

    /** SHA-256 of the "SEB-JSON" string, see https://safeexambrowser.org/developer/seb-config-key.html */
    public String getConfigKey() {
        var sb = new StringBuilder();
        writeSebJson(settings, sb);
        return sha256Hex(sb.toString());
    }

    private static void writeXml(Object value, StringBuilder sb) {
        if (value instanceof Map<?, ?> map) {
            sb.append("<dict>");
            map.forEach((k, v) -> {
                sb.append("<key>").append(escapeXml((String) k)).append("</key>");
                writeXml(v, sb);
            });
            sb.append("</dict>");
        } else if (value instanceof List<?> list) {
            sb.append("<array>");
            list.forEach(v -> writeXml(v, sb));
            sb.append("</array>");
        } else if (value instanceof Boolean b) {
            sb.append(b ? "<true/>" : "<false/>");
        } else if (value instanceof Integer i) {
            sb.append("<integer>").append(i).append("</integer>");
        } else if (value instanceof byte[] data) {
            sb.append("<data>").append(Base64.getEncoder().encodeToString(data)).append("</data>");
        } else if (value instanceof String s) {
            sb.append("<string>").append(escapeXml(s)).append("</string>");
        } else {
            throw new IllegalArgumentException("Type not supported in SEB config: " + value);
        }
    }

    private static void writeSebJson(Object value, StringBuilder sb) {
        if (value instanceof Map<?, ?> map) {
            var sorted = new TreeMap<String, Object>(KEY_ORDER);
            map.forEach((k, v) -> sorted.put((String) k, v));
            var separator = "";
            sb.append('{');
            for (var entry : sorted.entrySet()) {
                if (entry.getKey().equalsIgnoreCase("originatorVersion")) continue;
                if (entry.getValue() instanceof Map<?, ?> m && m.isEmpty()) continue;
                sb.append(separator).append('"').append(entry.getKey()).append("\":");
                writeSebJson(entry.getValue(), sb);
                separator = ",";
            }
            sb.append('}');
        } else if (value instanceof List<?> list) {
            var separator = "";
            sb.append('[');
            for (var v : list) {
                sb.append(separator);
                writeSebJson(v, sb);
                separator = ",";
            }
            sb.append(']');
        } else if (value instanceof byte[] data) {
            sb.append('"').append(Base64.getEncoder().encodeToString(data)).append('"');
        } else if (value instanceof String s) {
            sb.append('"').append(s).append('"');   // SEB-JSON: no escaping at all
        } else {
            sb.append(value);                       // Integer, Boolean
        }
    }

    private static String escapeXml(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    public static String sha256Hex(String s) {
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
```

The settings for an exam:

```java
public class SebConfigFactory {

    /** Creates the .seb file and its Config Key and stores both in settings. */
    public static void generate(Pruefung pruefung, SebSettings settings) {
        var baseUrl = Configuration.getInstance().getPublicUrl(pruefung.getApplication());
        var host = baseUrl.replaceFirst("^https?://", "");

        var config = new SebConfig()
                .set("sebConfigPurpose", 0)     // 0 = start an exam. 1 would permanently reconfigure the student's SEB!
                .set("startURL", baseUrl + "/index.html?silent=true&sebPruefung=" + pruefung.getId())
                .set("startURLAppendQueryParameter", true)  // appends ?sebTicket=... of the sebs:// link
                .set("sendBrowserExamKey", true)            // sends Config Key and Browser Exam Key as headers (Windows)
                .set("browserWindowWebView", 3)             // macOS: always the modern WebView
                .set("examSessionClearCookiesOnStart", true)
                .set("examSessionClearCookiesOnEnd", true)

                // End of the exam
                .set("quitURL", baseUrl + "/seb-quit.html")
                .set("quitURLConfirm", false)
                .set("allowQuit", true)                     // only with password:
                .set("hashedQuitPassword", SebConfig.sha256Hex(settings.quitPassword))

                // Needed by the IDE
                .set("browserWindowAllowReload", false)     // F5 starts the program, it must not reload the page
                .set("newBrowserWindowAllowReload", false)
                .set("allowFind", false)                    // Ctrl+F: only the search of the editor, not the one of SEB
                .set("clipboardPolicy", 0)                  // SEB's isolated clipboard hooks into copy/paste events
                .set("enablePrivateClipboard", false)       // the same for macOS/iOS
                .set("enablePrivateClipboardMacEnforce", false)
                .set("enableRightMouse", true)
                .set("enableEsc", true)
                .set("newBrowserWindowByLinkPolicy", 2)     // API documentation opens in a new window ...
                .set("newBrowserWindowByLinkBlockForeign", settings.allowedUrls.isEmpty()) // ... of the same host

                // Restrictions
                .set("allowBrowsingBackForward", false)
                .set("browserWindowAllowAddressBar", false)
                .set("allowDeveloperConsole", false)
                .set("allowDownloads", false)
                .set("allowUploads", false)
                .set("allowDownUploads", false)             // macOS/iOS and older versions
                .set("allowPrint", false)
                .set("allowSpellCheck", false)
                .set("allowDictionaryLookup", false)
                .set("allowVirtualMachine", false)
                .set("allowScreenSharing", false)
                .set("allowSwitchToApplications", false)
                .set("allowedDisplaysMaxNumber", 1)
                .set("createNewDesktop", true)
                .set("killExplorerShell", false)
                .set("enablePrintScreen", false)
                .set("sebAllowedVersions", List.of("Win.3.10.min", "Mac.3.6.min", "iOS.3.6.min"))

                // Only pages of the IDE and the pages allowed by the teacher. The content filter stays off:
                // on macOS it would enforce the classic WebView, which has no JavaScript API.
                .set("URLFilterEnable", true)
                .set("URLFilterEnableContentFilter", false)
                .set("URLFilterRules", filterRules(host, settings.allowedUrls));

        for (int i = 1; i <= 12; i++) config.set("enableF" + i, true);

        settings.configXml = config.toXml();
        settings.configKey = config.getConfigKey();
    }

    private static List<Object> filterRules(String host, List<String> allowedUrls) {
        var expressions = new ArrayList<String>();
        expressions.add(host + "/*");
        expressions.addAll(allowedUrls);

        var rules = new ArrayList<>();
        for (var expression : expressions) {
            rules.add(Map.of("action", 1, "active", true, "expression", expression, "regex", false)); // 1 = allow
        }
        return rules;
    }
}
```

XML and key are **stored** when the teacher saves the settings, and not generated for each request. Otherwise a new server version with changed settings would change the Config Key during a running exam and lock everyone out.

### 4.4 Tickets and the check of the Config Key

```java
/**
 * A ticket is part of the URL of the page in SEB. As SEB calculates its Config Key hash from this URL, each login needs
 * a new hash: a hash that was read out once is useless for the next login.
 */
public class SebTickets {

    /** @param userId null if the student still has to enter username and password inside SEB */
    public record Ticket(Long userId, long pruefungId, long validUntil) {}

    /** Sent by the client together with the login request */
    public record SebProof(String ticket, String pageUrl, String configKeyHash) {}

    private static final long LIFETIME_MS = 15 * 60 * 1000;
    private static final SecureRandom random = new SecureRandom();
    private static final ConcurrentHashMap<String, Ticket> tickets = new ConcurrentHashMap<>();

    public static String issue(Long userId, long pruefungId) {
        long now = System.currentTimeMillis();
        tickets.values().removeIf(t -> t.validUntil < now);

        var bytes = new byte[24];
        random.nextBytes(bytes);
        var key = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        tickets.put(key, new Ticket(userId, pruefungId, now + LIFETIME_MS));
        return key;
    }

    /** @return the ticket if the request comes from a SEB with the configuration of the exam, otherwise null */
    public static Ticket redeem(SebProof proof) throws SQLException, IllegalAccessException {
        if (proof.ticket == null || proof.pageUrl == null || proof.configKeyHash == null) return null;

        var ticket = tickets.get(proof.ticket);
        if (ticket == null || ticket.validUntil < System.currentTimeMillis()) return null;

        // A ticket with user replaces the password, so it works only once. The others stay valid: passwords get mistyped.
        if (ticket.userId != null && !tickets.remove(proof.ticket, ticket)) return null;

        var pruefung = Pruefung.findById(ticket.pruefungId);
        if (pruefung == null || pruefung.getSebSettings() == null) return null;

        // The hash only proves something if it belongs to our page and to this very ticket:
        var publicUrl = Configuration.getInstance().getPublicUrl(pruefung.getApplication());
        if (!proof.pageUrl.startsWith(publicUrl + "/") || !proof.pageUrl.contains("sebTicket=" + proof.ticket)) return null;

        var url = proof.pageUrl.split("#", 2)[0];
        var expected = SebConfig.sha256Hex(url + pruefung.getSebSettings().configKey);
        var matches = MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                proof.configKeyHash.toLowerCase().getBytes(StandardCharsets.UTF_8));
        return matches ? ticket : null;
    }
}
```

Don't use the existing `ExpiringDataHashMap` for this (see chapter 8).

### 4.5 Login

`LoginRequest` gets `SebTickets.SebProof seb`, `LoginResponse` gets `boolean mustSwitchToSeb` and `Long sebPruefungId`. In `LoginController.handle`, before the existing check of `singleUseToken`:

```java
SebTickets.Ticket sebTicket = null;
if (request != null && request.seb != null) {
    sebTicket = SebTickets.redeem(request.seb);
    if (sebTicket == null) {
        ctx.json(new BaseErrorResponse("Der Safe Exam Browser ist nicht für diese Prüfung konfiguriert oder der Link ist abgelaufen."));
        return;
    }
}

if (sebTicket != null && sebTicket.userId() != null) {
    // The student was logged in (by password or VIDIS) when requesting the ticket.
    var application = Application.fromIndex(Pruefung.findById(sebTicket.pruefungId()).getApplication());
    doLogin(application, ctx, conn, User.findById(sebTicket.userId()), false, null, sebTicket);
} else if (singleUseToken != null) {
    // ... as before. doLoginByUsernameAndPassword and doLogin get sebTicket as additional parameter
```

In `doLogin`:

```java
// after startSession:
if (sebTicket != null && user.isStudent()) {
    session.sebPruefungId = sebTicket.pruefungId();
    CookieBasedSessionManager.getInstance().removeOtherSessionsOfUser(session);
}

// after the existing filtering of the workspaces:
workspaces = SebGuard.filter(workspaces, session, user);

// before serializeToContext:
response.mustSwitchToSeb = SebGuard.mustSwitchToSeb(session, user);
response.sebPruefungId = session.sebPruefungId;
```

**Multiple logins:** today a second login during an exam logs out the student everywhere (409). With SEB that would happen each time, because the normal browser is still logged in. Therefore in `CookieBasedSessionManager`:

```java
/**
 * Called as soon as a student is logged in inside SEB: the session in the normal browser (and an older one in a
 * crashed SEB) ends. So the student isn't logged out everywhere, as happens in exams without SEB.
 */
public void removeOtherSessionsOfUser(BaseSession sessionToKeep) {
    PushManager.getInstance().sendMessage(sessionToKeep.userID, PushMessageEventType.pruefungContinuesInSeb);
    getSessionsAsList().stream()
            .filter(s -> s.userID == sessionToKeep.userID && s != sessionToKeep)
            .forEach(this::removeSession);
}

// in removeSessionsOfConcurrentlyLoggedInUsers, first line of the loop "for(var user: usersToTest)":
// With SEB, sessions outside SEB are powerless (SebGuard) and a new SEB session ends all others.
if(pruefung != null && pruefung.isSebRequiredFor(user)) continue;
```

### 4.6 Protection of the exam

The check at login isn't enough: a student could log in on a phone at the same time. So every request is checked, and all rules are in one class:

```java
/** The only place that decides what a session may do while an exam needs SEB. */
public class SebGuard {

    public static boolean isInSeb(BaseSession session, Pruefung pruefung) {
        return pruefung != null && Objects.equals(session.sebPruefungId, pruefung.getId());
    }

    /** true: the student has to switch from the normal browser to SEB */
    public static boolean mustSwitchToSeb(BaseSession session, User user) throws SQLException, IllegalAccessException {
        if (!user.isStudent()) return false;
        var running = user.getRunningPruefung(session.getApplication());
        return running != null && running.isSebRequiredFor(user) && !isInSeb(session, running);
    }

    public static boolean mayCall(BaseControllerAuthenticated controller, BaseSession session, User user) throws SQLException, IllegalAccessException {
        if (!user.isStudent()) return true;
        if (session.sebPruefungId != null) return controller.isAllowedInSeb();
        return !mustSwitchToSeb(session, user) || controller.isAllowedWhileExamNeedsSeb();
    }

    /** Applied to every list of workspaces that is sent to a student. */
    public static List<Workspace> filter(List<Workspace> workspaces, BaseSession session, User user) throws SQLException, IllegalAccessException {
        if (!user.isStudent()) return workspaces;
        if (session.sebPruefungId != null) {
            // inside SEB only the workspace of this exam, and only while the exam is running
            var running = user.getRunningPruefung(session.getApplication());
            if (!isInSeb(session, running)) return List.of();
            return workspaces.stream().filter(ws -> Objects.equals(ws.getPruefung_id(), running.getId())).toList();
        }
        return mustSwitchToSeb(session, user) ? List.of() : workspaces;
    }

    /** Files of an exam that needs SEB are only accepted from SEB. */
    public static boolean maySaveFiles(Pruefung pruefung, BaseSession session, User user) {
        return !user.isStudent() || pruefung == null || !pruefung.isSebRequiredFor(user) || isInSeb(session, pruefung);
    }
}
```

`BaseControllerAuthenticated.handle` asks it before calling `handleAuthenticated`. New controllers are blocked by default:

```java
if (!SebGuard.mayCall(this, session, user)) {
    context.json(new BaseErrorResponse("Diese Funktion ist während der Prüfung gesperrt."));
    return;
}

/** Overridden by the few controllers a student needs while writing an exam in SEB. Everything else is blocked. */
public boolean isAllowedInSeb() { return false; }

/** Overridden by the few controllers a student needs in the normal browser to get to SEB. */
public boolean isAllowedWhileExamNeedsSeb() { return false; }
```

| Controllers | in SEB | normal browser while the exam is running |
|---|---|---|
| `sendUpdates`, `logout`, `getSebTicket`, `collectPerformanceData`, `updateGuiState` | yes | yes |
| `getWorkspaces`, `createOrDeleteFileOrWorkspace`, `moveFile`, `updateFileOrder`, `reportPruefungState`, `getSpritesheetIdForWorkspace`, `uploadSprite`, `svgPost`/`svgGet` | yes | no |
| SQL-IDE: `getDatabase`, `getNewStatements`, `addDatabaseStatements`, `rollback`, `registerPushClientForDatabase` | yes, but only for the database of the exam workspace (additional check needed) | no |
| `getWebSocketToken` (chat between students!), repositories, `duplicateWorkspace`, `enrolInClass`, `changePassword`, `getSingleUseSessionToken`, `retrieveNewCsrfToken` and everything else | no | no |

Further changes:

- `FileUpdateController`:

  ```java
  // in the loop over request.files, after "var pruefung = wsFromDB.getPruefung();":
  if (!SebGuard.maySaveFiles(pruefung, session, user)) continue;

  // before "var response = new SendUpdatesResponse(...)":
  workspacesFromServer = SebGuard.filter(workspacesFromServer, session, user);
  if (SebGuard.mustSwitchToSeb(session, user)) modifiedWorkspacesExist = false;   // client keeps its workspaces
  ```

- `GetWorkspacesController`: `workspaces = SebGuard.filter(workspaces, session, user);` after the existing filter.
- `createOrDeleteFileOrWorkspace`, `moveFile`, `updateFileOrder`: check with `SebGuard.maySaveFiles` that the file belongs to the exam workspace.
- `CRUDPruefungController`: `record MessagePruefungStart(Pruefung pruefung, boolean mustSwitchToSeb)`, filled with `pruefung.isSebRequiredFor(student)`.
- `PruefungStudentStateRegistry.StudentPruefungStateInfo` gets `boolean inSeb` (`session.sebPruefungId != null`), so that the teacher sees who is in SEB.

### 4.7 New endpoints

```java
// ServerBuilderOnlineIDE
.get(praefix + "sebConfig/{pruefungId}/{downloadKey}/exam.seb", new SebConfigController())
.head(praefix + "sebConfig/{pruefungId}/{downloadKey}/exam.seb", new SebConfigController())
.post(praefix + "getSebTicket", new GetSebTicketController())
.post(praefix + "getSebPageUrl", new GetSebPageUrlController())
.post(praefix + "updateSebSettings", new UpdateSebSettingsController())
```

**`SebConfigController`** delivers the file:

```java
@Override
public void handle(@NotNull Context ctx) throws Exception {
    var pruefung = Pruefung.findById(ctx.pathParamAsClass("pruefungId", Long.class).get());
    var settings = pruefung == null ? null : pruefung.getSebSettings();

    if (settings == null || !pruefung.isSeb_required() || !settings.downloadKey.equals(ctx.pathParam("downloadKey"))) {
        ctx.status(HttpStatus.NOT_FOUND_404);
        return;
    }

    ctx.contentType("application/seb");
    ctx.header("Content-Disposition", "attachment; filename=exam.seb");
    ctx.header("Cache-Control", "no-store");
    ctx.result(settings.configXml);
}
```

**`GetSebTicketController`** creates the link for the dialog in the normal browser. Inside SEB the same request delivers the URL for reloading the page:

```java
record GetSebTicketRequest(Long pruefungId) {}

static class GetSebTicketResponse extends BaseSuccessResponse {
    String sebLink;         // sebs://..., starts SEB
    String downloadLink;    // https://..., .seb file without ticket: student logs in inside SEB
    String pageUrl;         // https://..., to reload the page inside SEB
}

@Override
public BaseResponse handleAuthenticated(@NotNull Context ctx, User user, BaseSession session) throws SQLException, IllegalAccessException {
    var pruefung = Pruefung.findById(ctx.bodyAsClass(GetSebTicketRequest.class).pruefungId);

    if (pruefung == null || !Objects.equals(pruefung.getKlasse_id(), user.getKlasse_id()) || !pruefung.isSebRequiredFor(user)) {
        return new BaseErrorResponse("Diese Prüfung kann nicht im Safe Exam Browser geschrieben werden.");
    }
    // "preparing": students may already start SEB and wait there until the teacher starts the exam
    if (!pruefung.hasState(PruefungState.preparing) && pruefung != user.getRunningPruefung(session.getApplication())) {
        return new BaseErrorResponse("Die Prüfung läuft nicht.");
    }

    var publicUrl = Configuration.getInstance().getPublicUrl(pruefung.getApplication());
    var ticket = SebTickets.issue(user.getId(), pruefung.getId());
    var configPath = "/servlet/sebConfig/" + pruefung.getId() + "/" + pruefung.getSebSettings().downloadKey + "/exam.seb";

    var response = new GetSebTicketResponse();
    response.downloadLink = publicUrl + configPath;
    // "??": SEB appends everything after the second question mark to the start URL
    response.sebLink = response.downloadLink.replaceFirst("^http", "seb") + "??sebTicket=" + ticket;
    response.pageUrl = publicUrl + "/index.html?silent=true&sebPruefung=" + pruefung.getId() + "&sebTicket=" + ticket;
    return response;
}

@Override
public boolean isAllowedInSeb() { return true; }

@Override
public boolean isAllowedWhileExamNeedsSeb() { return true; }
```

**`GetSebPageUrlController`** (no login needed) is for `.seb` files that were opened directly. It takes `{pruefungId}` and returns the page URL like above, but with `SebTickets.issue(null, pruefungId)` and the additional parameter `&sebLogin=form`.

**`UpdateSebSettingsController`** (teachers of the class only):

```java
record UpdateSebSettingsRequest(Long pruefungId, boolean required, List<String> allowedUrls, List<Long> exemptStudentIds) {}

static class UpdateSebSettingsResponse extends BaseSuccessResponse {
    SebSettings settings;
}

@Override
public BaseResponse handleAuthenticated(@NotNull Context ctx, User user, BaseSession session) throws SQLException, IllegalAccessException {
    var request = ctx.bodyAsClass(UpdateSebSettingsRequest.class);
    var pruefung = Pruefung.findById(request.pruefungId);
    if (pruefung == null || !user.isTeacherOfClass(pruefung.getKlasse())) {
        return new BaseErrorResponse("Die Prüfung gibt es nicht oder sie gehört zu einer anderen Lehrkraft.");
    }

    var settings = pruefung.getSebSettings() == null ? new SebSettings() : pruefung.getSebSettings();
    settings.exemptStudentIds = request.exemptStudentIds;      // may be changed at any time

    if (pruefung.hasState(PruefungState.preparing)) {
        // Later changes of the configuration would lock out everyone who has already started SEB.
        if (settings.downloadKey == null) settings.downloadKey = StringTools.generateToken(16);
        if (settings.quitPassword == null) settings.quitPassword = StringTools.generateToken(12);
        settings.allowedUrls = request.allowedUrls;
        SebConfigFactory.generate(pruefung, settings);
        pruefung.setSebSettings(request.required, settings);
    } else {
        pruefung.setSebSettings(pruefung.isSeb_required(), settings);
    }

    var response = new UpdateSebSettingsResponse();
    response.settings = settings;
    return response;
}
```

## 5. Client

The classes in 5.1 and 5.2 were type-checked against the current client, the other snippets in this chapter weren't.

### 5.1 SebClient (new, `src/client/main/pruefung/SebClient.ts`)

```typescript
import { findGetParameter } from "../../../tools/HtmlTools.js";
import { ajaxAsync } from "../../communication/AjaxHelper.js";
import { BaseResponse } from "../../communication/Data.js";

/** Sent together with the login request, see SebTickets.java */
export type SebProof = { ticket: string, pageUrl: string, configKeyHash: string };

export type GetSebTicketResponse = BaseResponse & { sebLink: string, downloadLink: string, pageUrl: string };

declare global {
    interface Window {
        SafeExamBrowser?: {
            version: string,
            security: { configKey: string, browserExamKey: string, updateKeys: (callback: () => void) => void }
        }
    }
}

export class SebClient {

    /** set if the page was loaded with the start URL of a .seb file */
    static readonly pruefungId: string | null = findGetParameter("sebPruefung");
    static readonly ticket: string | null = findGetParameter("sebTicket");
    /** "form": the student has to enter username and password, because the ticket doesn't belong to a user */
    static readonly needsLoginForm: boolean = findGetParameter("sebLogin") == "form";

    // SEB hashes the URL the page was loaded with, so keep it in case it is changed by history.replaceState.
    private static readonly pageUrl: string = window.location.href.split("#")[0];

    /** The .seb file was opened directly, not with a link from the IDE: load the page again, this time with a ticket. */
    static async loadPageWithTicket() {
        let response = await ajaxAsync("servlet/getSebPageUrl", { pruefungId: Number(SebClient.pruefungId) }) as GetSebTicketResponse;
        if (response?.success) window.location.replace(response.pageUrl);
    }

    /** null: this isn't SEB, or it is too old */
    static async getProof(): Promise<SebProof | null> {
        let configKeyHash = await SebClient.getConfigKeyHash();
        if (SebClient.ticket == null || configKeyHash == null) return null;
        return { ticket: SebClient.ticket, pageUrl: SebClient.pageUrl, configKeyHash: configKeyHash };
    }

    /**
     * Windows: SEB injects the API asynchronously, the key is there from the beginning.
     * macOS/iOS: the API is there from the beginning, but the key is empty until updateKeys has been called.
     * So polling is the simplest way that works everywhere.
     */
    private static async getConfigKeyHash(): Promise<string | null> {
        let updateKeysCalled = false;
        for (let i = 0; i < 50; i++) {
            let security = window.SafeExamBrowser?.security;
            if (security?.configKey?.length == 64) return security.configKey;
            if (security && !updateKeysCalled) {
                updateKeysCalled = true;
                security.updateKeys(() => { });
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        return null;
    }

    /** Programs (Java: HttpClient, WebSocket, images by URL) can't reach other servers anymore. */
    static blockForeignServers() {
        let ownWebSockets = window.location.origin.replace(/^http/, "ws");   // push messages; older Safari: not part of 'self'
        let meta = document.createElement("meta");
        meta.httpEquiv = "Content-Security-Policy";
        meta.content = `connect-src 'self' ${ownWebSockets} blob: data:; img-src 'self' blob: data:; media-src 'self' blob: data:`;
        document.head.append(meta);
    }

    /** "quitURL" of the .seb file: SEB closes itself as soon as this page is opened. */
    static quit() {
        window.location.href = window.location.origin + "/seb-quit.html";
    }
}
```

### 5.2 Dialog in the normal browser (new, `src/client/main/pruefung/SebStartDialog.ts`)

```typescript
import { ajaxAsync } from "../../communication/AjaxHelper.js";
import { Pruefung } from "../../communication/Data.js";
import { lm } from "../../../tools/language/LanguageManager.js";
import { Dialog } from "../gui/Dialog.js";
import { GetSebTicketResponse } from "./SebClient.js";

/** Shown in the normal browser as long as an exam is running that has to be written in SEB. */
export class SebStartDialog {

    private dialog: Dialog = new Dialog();

    constructor(private pruefung: Pruefung) { }

    show() {
        this.dialog.initAndOpen();      // hides #main
        this.dialog.heading(SebMessages.heading());
        this.dialog.description(SebMessages.description());
        let $error = this.dialog.description("", "red");
        this.dialog.buttons([
            { caption: SebMessages.install(), color: "#606060", callback: () => window.open(SebMessages.installUrl()) },
            { caption: SebMessages.start(), color: "green", callback: () => this.startSeb($error) }
        ]);
    }

    close() {
        this.dialog.close();
    }

    private async startSeb($error: JQuery<HTMLElement>) {
        // A new ticket for each click: a ticket works only once and for 15 minutes
        let response = await ajaxAsync("servlet/getSebTicket", { pruefungId: this.pruefung.id }) as GetSebTicketResponse;
        if (!response?.success) {
            $error.text(response?.message ?? "");
            return;
        }
        window.location.href = response.sebLink;    // sebs://...: the page stays open, the operating system starts SEB
    }
}

class SebMessages {
    static heading = () => lm({
        "de": "Diese Prüfung wird im Safe Exam Browser geschrieben",
        "en": "This test has to be written in Safe Exam Browser"
    });
    static description = () => lm({
        "de": "Speichere deine Arbeit in allen anderen Programmen. Klicke dann auf 'Safe Exam Browser starten'.",
        "en": "Save your work in all other applications. Then click on 'Start Safe Exam Browser'."
    });
    static start = () => lm({ "de": "Safe Exam Browser starten", "en": "Start Safe Exam Browser" });
    static install = () => lm({ "de": "Safe Exam Browser installieren", "en": "Install Safe Exam Browser" });
    static installUrl = () => lm({
        "de": "https://safeexambrowser.org/download_de.html",
        "en": "https://safeexambrowser.org/download_en.html"
    });
}
```

The web page can't find out whether SEB is installed. If it isn't, a click on the `sebs://` link does nothing or shows a message of the browser. That's why the dialog always offers the installation.

### 5.3 Start and login

`Data.ts`: `LoginRequest.seb?: SebProof`, `LoginResponse.mustSwitchToSeb: boolean`, `LoginResponse.sebPruefungId?: number`, `Pruefung.seb_required?: boolean`. `BasePushClientManager.PushEventType` gets `"pruefungContinuesInSeb"`.

`Main.startupBeforeLogin`:

```typescript
if (SebClient.pruefungId != null) {
    this.login.initGUI();
    this.login.loginInSeb();
} else if (singleUseToken) {
    // ... as before
```

`Login`:

```typescript
private sebProof: SebProof | null = null;

async loginInSeb() {
    if (SebClient.ticket == null) {
        SebClient.loadPageWithTicket();
        return;
    }
    this.sebProof = await SebClient.getProof();
    if (this.sebProof == null) {
        jQuery('#login-message').text(LoginMessages.sebNotFound());  // "Please open this page in Safe Exam Browser"
        return;
    }
    // With sebLogin=form the student enters username and password, and the login button sends the proof as well.
    if (!SebClient.needsLoginForm) this.sendLoginRequest(null);
}

// sendLoginRequest: add to loginRequest
seb: this.sebProof ?? undefined

// sendLoginRequest, after new PruefungManagerForStudents(...), instead of "if (response.activePruefung != null)":
if (response.sebPruefungId != null) this.main.pruefungManagerForStudents.enterSebMode();

if (response.mustSwitchToSeb) {
    this.main.pruefungManagerForStudents.showSebStartDialog(response.activePruefung);
} else if (response.activePruefung != null) {
    this.main.pruefungManagerForStudents.startPruefung(response.activePruefung);
}
```

### 5.4 PruefungManagerForStudents

```typescript
// constructor, push message "startPruefung". The teacher's page triggers it repeatedly for students who aren't in the exam.
if (message.mustSwitchToSeb && SebClient.pruefungId == null) {
    this.showSebStartDialog(message.pruefung);   // does nothing if the dialog is already open
    return;
}
this.startPruefung(message.pruefung);

// push message "stopPruefung"
this.sebStartDialog?.close();
this.stopPruefung(true);

// new push message: this is the normal browser (or an older SEB), the session is already gone
PushClientManager.subscribe("pruefungContinuesInSeb", () => {
    this.main.networkManager.stopTimer();
    if (this.timer != null) clearInterval(this.timer);
    this.main.user = null;                       // no beacon and no further requests, they would fail with 401
    this.showMessage(PruefungManagerForStudentsMessages.continuesInSeb());
});
```

- `enterSebMode()`: calls `SebClient.blockForeignServers()`, hides what isn't needed (5.6) and, as long as no exam is running, shows "Waiting for the teacher to start the exam".
- `stopPruefung` in SEB: after saving, don't load the normal workspaces. Show "The exam is finished, your work has been saved" with the button "Close Safe Exam Browser" (logout, then `SebClient.quit()`).
- **Hand in early:** menu item "Hand in and close", only in SEB. It asks for confirmation, saves, reports `running: false`, logs out and calls `SebClient.quit()`. Only close SEB when the server has confirmed the saving.
- **Reload:** menu item "Reload IDE", since F5 doesn't reload. `await networkManager.sendUpdatesAsync()`, then `getSebTicket`, then `window.location.replace(response.pageUrl)`. Save before that: the new login ends the old session, so the beacon sent when leaving the page may come too late.
- `AutoLogout`: no automatic logout in SEB either, otherwise it hits students in the waiting room after 25 minutes.

New file `public/seb-quit.html`: a page with the text "You can close this window". SEB never shows it because it quits before, but it must be the address given as `quitURL`.

### 5.5 Blocking other servers

SEB's URL filter only checks pages that are opened. It doesn't stop a student's program from sending requests: Java has `HttpClient`, `WebSocket` and images loaded by URL, Python has `fetch`. Such a program could ask a chatbot, for example.

- **Page (Java):** `SebClient.blockForeignServers()` inserts a Content Security Policy. Tested in Edge: requests, WebSockets and images from other servers are blocked, the own server still works.
- **Python worker:** the policy of the page **doesn't apply to workers** loaded by URL (also tested). The worker script needs the policy as HTTP header. Load the worker with `?seb=1` in SEB mode and configure nginx:

  ```nginx
  map $arg_seb $seb_csp { default ""; "1" "connect-src 'self'"; }
  # in the location that serves the worker script. An empty value sends no header.
  add_header Content-Security-Policy $seb_csp;
  ```

  Note that `add_header` in a `location` replaces all `add_header` lines of the outer level (e.g. COOP/COEP).
- **Chat between students:** Java's `WebSocket` class connects students of a school via the own server. The server blocks it (`getWebSocketToken`, see 4.6).

### 5.6 User interface in SEB

| Hide or change | Reason |
|---|---|
| Links to learnj.de, python-ide.de and GitHub in menus and help texts | blocked by the URL filter, unless the teacher allows them |
| Change password, join class, repositories, import/export | not allowed during the exam |
| Logout button | replace with "Hand in and close" |
| VIDIS login, news and advertising on the login page | already hidden by `silent=true`, except for the external VIDIS script in `index.html`, which just isn't needed |

The API reference (`api_documentation.html`) and the shortcuts page are on the own server and keep working in a new window.

## 6. Teacher GUI

The exam administration (`teacherbackend.…`) isn't part of this repository, and I didn't find its current source code on this computer (only an old version in `C:\Vorhaben\Online-IDE\src\client\administration\Pruefungen.ts`). It needs:

- per exam: checkbox "Only in Safe Exam Browser" and a list of additionally allowed pages. Both can only be changed in state `preparing`.
- display of the **quit password**, which the teacher needs if a computer hangs
- button "Download .seb file" for school computers
- per student: checkbox "without SEB" (can be changed at any time) and a column that shows whether the student is in SEB
- optional: a school setting `pruefung.sebAvailable`, analogous to `schooladmin.functionality.pruefungen`

## 7. How secure is this?

| Attempt | Result |
|---|---|
| Open the exam in the normal browser or on a phone | blocked by the server |
| Use another SEB configuration (e.g. with less strict settings) | blocked, the Config Key differs |
| Reuse a ticket or a hash | blocked, each is valid for one ticket only |
| Leave SEB during the exam and continue outside | possible only with quit password or by restarting the computer. Outside SEB the exam isn't accessible, and the teacher sees that the student is missing. |
| **Write a program that pretends to be SEB** | **possible.** The Config Key is calculated from the `.seb` file, which every student can download. The same applies to Moodle with an unencrypted configuration. |
| Second device without login (phone with a chatbot) | SEB can't prevent it, only supervision can |

The fifth attempt needs programming skills and preparation. If that isn't secure enough, there are two additions:

1. **Encrypt the `.seb` file with a password** that the teacher announces at the start of the exam. Students then can't prepare anything at home. SEB asks for the password when opening the file. Effort: one class for the encryption (AES-256 and PBKDF2 are included in Java, [file format](https://safeexambrowser.org/developer/seb-file-format.html)). The Config Key doesn't change.
2. **Also check the Browser Exam Key.** It includes the program version, so a modified SEB is detected. But the keys have to be collected for every SEB version and operating system, and after each SEB update exams fail until the new keys are entered. Not recommended for schools with students' own devices.

I recommend to start without both and to add the password in a later phase.

[SEB Server](https://github.com/SafeExamBrowser/seb-server) (central administration and monitoring of SEB) isn't needed for this concept.

## 8. Problems in the existing code, independent of SEB

Found while reading the code. They also affect today's exams or logins:

1. **Students can chat during an exam:** `GetWebSocketTokenController` doesn't check whether an exam is running, so two students can exchange messages with Java's `WebSocket` class. `HttpClient` reaches every server that allows CORS.
2. **Single-use tokens don't expire:** in `ExpiringDataHashMap` the field `deleteAfterMs` (1 hour) hides the constructor parameter of the same name, and the cleanup timer runs only once. Unused login tokens stay valid until the server restarts. Remedy: assign the parameter, schedule the timer periodically and check the age in `get`/`getAndRemove`.
3. **Predictable tokens:** `StringTools.generateToken` uses `java.util.Random`, also for session cookies. Remedy: `new SecureRandom()`. This concept uses the method for quit password and download key, so fix it first.
4. **Data of other students:** `Pruefung` is sent to students including `pruefungStudentModes` and `pruefungStudentGroups`, i.e. with ids, mode and group of other students.

## 9. Implementation steps

1. **Preparation:** fix points 1 to 3 of chapter 8.
2. **Server:** chapter 4 including a unit test for `SebConfig`. As long as no exam has `seb_required`, nothing changes for existing clients, so this can be deployed first.
3. **Client:** chapter 5 for Java, then a test with a real SEB (chapter 10).
4. **Teacher GUI:** chapter 6. Until then, `updateSebSettings` can be called by hand for tests.
5. **Pilot** with one class, with a paper or non-SEB fallback.
6. **Later:** Python (nginx header, see also below), SQL-IDE (same server code, the client needs the same changes as in chapter 5), password encryption.

## 10. Testing

**Unit test for `SebConfig`:** `SebConfig` must calculate these keys for Moodle's reference files ([fixtures](https://github.com/moodle/moodle/tree/main/public/mod/quiz/accessrule/seb/tests/fixtures)). The test has to read the XML into a `SebConfig` first. The Windows file contains `<real>` values, which `toXml` rejects, but `getConfigKey` works if they are passed as `BigDecimal`.

| File | Config Key |
|---|---|
| `unencrypted_mac_001.seb` | `4fa9af8ec8759eb7c680752ef4ee5eaf1a860628608fccae2715d519849f9292` |
| `unencrypted_win_223.seb` | `2534e4e9f3188f9f9133bf7cf7b4c5d898292bbd7e8d0230f39d1176636a1431` |

**Real SEB on the development computer:** set `publicUrlOnlineIDE` to `http://localhost:3000`, then the link starts with `seb://` (http). While developing, `createNewDesktop=false` and `allowVirtualMachine=true` are helpful. Know the quit password before the first test.

Checklist, to be done on Windows, macOS and iPad:

- [ ] Login with ticket, login with the `.seb` file only, wrong password in the login form
- [ ] Waiting room, start, stop by the teacher, hand in early, SEB closes
- [ ] F5 starts the program without reloading, F9 to F11 work, Ctrl+F opens only Monaco's search
- [ ] Copy, cut and paste by keyboard and by context menu (the latter uses `navigator.clipboard.readText()`, which needs a permission that SEB might not grant)
- [ ] 2D and 3D graphics, sound, keyboard input in graphics programs
- [ ] API reference opens in a new window, external links are blocked
- [ ] Java program with `HttpClient` to another server fails
- [ ] Login on a second device during the exam: no exam workspace, and the SEB session continues
- [ ] Kill SEB, log in again: the work is still there
- [ ] Restart the server during the exam
- [ ] Python on macOS/iPad: WebKit may lack JSPI. Then pausing and input only work on cross-origin isolated pages, so the production server must send the COOP/COEP headers.

## 11. Decisions for you

1. **Other work during the exam:** in this concept, students can't open any workspaces outside SEB while the exam is running, not even their homework. Otherwise they could read old solutions on a phone. Is that what you want?
2. **Own devices or school computers?** Passwords for the `.seb` file matter more for own devices. On school computers the `.seb` file could be a shortcut on the desktop.
3. **Hand in early:** should students be able to close SEB on their own, or only after the teacher has stopped the exam?
4. **Minimum versions:** I've set Windows 3.10 and macOS/iOS 3.6 (`sebAllowedVersions`). Are older versions installed at your schools?

## Sources

- [SEB: Config Key and JavaScript API](https://safeexambrowser.org/developer/seb-config-key.html)
- [SEB: integration into exam systems](https://safeexambrowser.org/developer/seb-integration.html)
- [SEB: file format](https://safeexambrowser.org/developer/seb-file-format.html)
- [SEB: manual for Windows with all settings](https://safeexambrowser.org/windows/win_usermanual_en.html)
- [Issue about `?` and `??` in sebs:// links](https://github.com/SafeExamBrowser/seb-win-refactoring/issues/979)
