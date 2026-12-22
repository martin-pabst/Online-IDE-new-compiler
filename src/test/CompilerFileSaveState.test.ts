/**
 * Tests of the saved state of files: NetworkManager sends dirty files to the server and marks them as saved
 * after the answer, but only if they haven't changed while the request was underway.
 */
import { describe, expect, test } from "vitest";
import { CompilerFile } from "../compiler/common/module/CompilerFile";

/** File whose version changes with every edit, like the files of the IDE (version of the monaco model) */
class VersionedFile extends CompilerFile {
    setText(text: string) {
        this.localVersion++;
        super.setText(text);
    }
}

function dirtyFile(): VersionedFile {
    const f = new VersionedFile("Main.java");
    f.setText("a");
    expect(f.isSaved()).toBe(false);
    return f;
}

describe("CompilerFile saved state", () => {

    test("a file unchanged since sending becomes saved", () => {
        const f = dirtyFile();
        const state = f.getStateToSave();
        f.setSavedIfUnchangedSince(state);
        expect(f.isSaved()).toBe(true);
    });

    test("an edit made while the request is underway keeps the file unsaved", () => {
        const f = dirtyFile();
        const state = f.getStateToSave();
        f.setText("ab");
        f.setSavedIfUnchangedSince(state);
        expect(f.isSaved()).toBe(false);

        // the next request sends the edit
        f.setSavedIfUnchangedSince(f.getStateToSave());
        expect(f.isSaved()).toBe(true);
    });

    test("a change of other data (setSaved(false)) while the request is underway keeps the file unsaved", () => {
        const f = dirtyFile();
        const state = f.getStateToSave();
        f.setSaved(false);     // e.g. submitted_date changed
        f.setSavedIfUnchangedSince(state);
        expect(f.isSaved()).toBe(false);
    });

});
