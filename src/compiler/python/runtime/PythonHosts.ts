import type { PythonHost } from "./PythonHost";

/**
 * Hands out the python host (engine). All IDE instances of a page share one engine (pages with many embedded IDEs
 * would otherwise load pyodide once per IDE, ~80 MB each). The engine runs one program at a time, so a program or
 * console statement of one IDE instance stops those of the other instances first (see
 * PythonRuntime.#stopRunsOfOtherIdeInstances). The console's namespace belongs to the instance that ran last
 * (PythonHost.namespaceOwner).
 *
 * PythonLanguage registers the factory for web worker hosts, tests register a factory for in-process hosts.
 */
export class PythonHosts {

    static #host?: PythonHost;

    static #factory?: () => PythonHost;

    static setFactory(factory: () => PythonHost) {
        PythonHosts.#factory = factory;
    }

    static getHost(): PythonHost | undefined {
        if (!PythonHosts.#host && PythonHosts.#factory) PythonHosts.#host = PythonHosts.#factory();
        return PythonHosts.#host;
    }

}
