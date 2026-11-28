import type { IMain } from "../../common/IMain";
import type { PythonHost } from "./PythonHost";

/**
 * Hands out the python host (engine) of an IDE instance. PythonLanguage registers the factory for web worker
 * hosts, tests register a factory for in-process hosts.
 */
export class PythonHosts {

    static #hosts: Map<IMain | undefined, PythonHost> = new Map();

    static #factory?: () => PythonHost;

    static setFactory(factory: () => PythonHost) {
        PythonHosts.#factory = factory;
    }

    static getHost(main: IMain | undefined): PythonHost | undefined {
        let host = PythonHosts.#hosts.get(main);
        if (!host && PythonHosts.#factory) {
            host = PythonHosts.#factory();
            PythonHosts.#hosts.set(main, host);
        }
        return host;
    }

}
