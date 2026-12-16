# Headless Java API

Compile and run Java with the NRW Abitur classes in plain Node or a browser
worker, without editor, DOM or graphics. [Questworld](https://github.com/openpatch/questworld)
uses it to judge students' code.

```bash
npm run build-headless          # → dist-headless/ (index.js, index.d.ts, package.json)
node scripts/headless-smoke.mjs # runs a program against the built bundle
npx vitest run src/test/Headless.test.ts
```

`dist-headless/` is a package named `@online-ide/headless`; link it with
`link:<path>/dist-headless` or copy it.

## API

```ts
import { compileJava, runJava } from "@online-ide/headless";

const r = await runJava(source, { maxSteps: 100_000, maxOps: 10_000 });
// r.status: "ok" | "error" | "stopped" (step budget used up)
// r.compileErrors: { line, column, message }[]
// r.exception, r.output (stdout), r.steps
// r.ops: NRW calls of the program in order, e.g. { cls: "List", method: "remove" }
```

- Time is simulated: the program runs in scheduler slices, never on a timer,
  so runs are deterministic and an endless loop ends at `maxSteps`.
- `ops` records the program's own calls of `List`, `Queue` and `Stack`
  methods that change state or move the cursor; calls the library makes
  internally (`append` uses `insert`) are not recorded.
- Only the `nrw` library is available.

## What the build leaves out

`vite.config-headless.ts` replaces, in this build only:

- graphics, sound and UI packages (Pixi, three, p5, Monaco, jQuery, howler,
  mqtt, upng) with stand-ins (`stubs/library-stubs.ts`),
- the GNG, Scratch, Zeichnen and Niedersachsen library modules
  (`stubs/unused-library-modules.ts`); creating one throws,
- the hover documentation of the runtime classes (`stubs/library-comments.ts`);
  compiler error messages are complete,
- images, sounds, fonts and stylesheets.

Bundle: 2.19 MB, 388 kB gzip.

The only change outside `src/headless/` is `Interpreter.dispose()`, which
clears the interpreter's timer so Node can exit.
