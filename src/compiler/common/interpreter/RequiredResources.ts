/**
 * Resources of the page which programs need and which are loaded in the background while the IDE starts, e.g. the
 * system spritesheet. Starting a program (and a test run) waits for them, see Interpreter and TestRunner.
 */
export class RequiredResources {

    /** after this time programs start although a resource is still missing */
    static readonly TIMEOUT_MS = 30000;

    static #pending: Set<Promise<void>> = new Set();

    /**
     * A resource which fails to load doesn't block programs: who uses it has to report that it's missing.
     */
    static add(loading: Promise<unknown>) {
        let timer: ReturnType<typeof setTimeout>;
        const settled: Promise<void> = Promise.race([
            loading,
            new Promise<void>((_resolve, reject) => timer = setTimeout(() => reject(new Error("timeout")), RequiredResources.TIMEOUT_MS))
        ]).then(() => { }, error => console.error("Resource couldn't be loaded:", error))
            .then(() => {
                clearTimeout(timer);
                this.#pending.delete(settled);
            });
        this.#pending.add(settled);
    }

    /**
     * @returns undefined if there's nothing to wait for
     */
    static whenLoaded(): Promise<unknown> | undefined {
        return this.#pending.size > 0 ? Promise.all(this.#pending) : undefined;
    }

}
