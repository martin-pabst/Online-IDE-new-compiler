// Writes dist-headless/package.json, so the built headless API can be published
// or imported from plain Node without the rest of the IDE. Run by
// "build-headless" after the vite build and the declaration emit.

import { copyFileSync, existsSync, rmSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const rootPackageFile = fileURLToPath(new URL("../package.json", import.meta.url));
const outDir = fileURLToPath(new URL("../dist-headless", import.meta.url));
const typesDir = join(outDir, ".types");
const declarationFile = join(typesDir, "headless", "index.d.ts");
const declarationOutFile = join(outDir, "index.d.ts");

const { version } = JSON.parse(await readFile(rootPackageFile, "utf8"));

const manifest = {
  name: "@online-ide/headless",
  version: version,
  description: "Headless Java compile and run (NRW classes) of the Online-IDE, DOM-free.",
  license: "GPL-3.0",
  type: "module",
  main: "index.js",
  types: "index.d.ts",
  exports: {
    ".": {
      types: "./index.d.ts",
      import: "./index.js",
    },
  },
  engines: { node: ">=18" },
  files: ["index.js", "index.d.ts", "index.js.map"],
};

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "package.json"), JSON.stringify(manifest, null, 2) + "\n");

console.log("wrote dist-headless/package.json");

if (existsSync(declarationFile)) {
  copyFileSync(declarationFile, declarationOutFile);
  rmSync(typesDir, { recursive: true, force: true });
  console.log("moved dist-headless/.types/headless/index.d.ts to dist-headless/index.d.ts");
} else {
  console.error(`error: ${declarationFile} not found, run tsc -p tsconfig.headless.json first`);
  process.exitCode = 1;
}
