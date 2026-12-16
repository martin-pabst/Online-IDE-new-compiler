// The headless build only loads the NRW library (see src/headless/index.ts).
// JavaLibraryManager imports every library module statically; in this build
// the others resolve here, so their classes, catalogs and graphics code stay
// out of the bundle. Creating one is a programming error.
function unused(name: string): never {
    throw new Error(`${name} is not part of the headless build; only the "nrw" library is available.`);
}

export class GNGModule { constructor() { unused("GNGModule"); } }
export class ScratchModule { constructor(..._args: unknown[]) { unused("ScratchModule"); } }
export class ZeichnenModule { constructor() { unused("ZeichnenModule"); } }
export class NiedersachsenModule { constructor() { unused("NiedersachsenModule"); } }
