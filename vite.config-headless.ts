// Library build of the headless Java API (src/headless/index.ts) for plain Node 18+.
// Output: dist-headless/index.js, types from tsconfig.headless.json.

import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// The static import graph of src/headless/index.ts reaches these packages through
// the app (monaco-editor via CompilerFile, pixi.js, three, p5, jquery, howler,
// mqtt, upng-js, @dragdroptouch/drag-drop-touch). They are DOM or graphics only
// and the Java runtime path never calls them, so in this build only they are
// replaced by the library stand-ins: module top-level code reads their values while
// it loads (class extends, UPDATE_PRIORITY.LOW + 1), so every name must be a usable
// stand-in rather than undefined. The other configs keep the real packages.
const libraryStubs = fileURLToPath(new URL('./src/headless/stubs/library-stubs.ts', import.meta.url))
// Images and sounds must stay truthy: catalog code throws when an atlas URL is falsy.
const assetUrlModule = fileURLToPath(new URL('./src/headless/stubs/asset-url-module.ts', import.meta.url))
const assetTextModule = fileURLToPath(new URL('./src/headless/stubs/asset-text-module.ts', import.meta.url))
// Fonts, stylesheets and the SQL.js worker resolve here instead of being bundled.
const emptyModule = fileURLToPath(new URL('./src/headless/stubs/empty-module.ts', import.meta.url))
// Library modules other than NRW: JavaLibraryManager imports them statically, headless never creates them.
// Hover documentation of the runtime classes; empty in the headless build.
const libraryComments = fileURLToPath(new URL('./src/headless/stubs/library-comments.ts', import.meta.url))
const unusedLibraries = fileURLToPath(new URL('./src/headless/stubs/unused-library-modules.ts', import.meta.url))

export default defineConfig({
    publicDir: false,
    build: {
        lib: {
            entry: fileURLToPath(new URL('./src/headless/index.ts', import.meta.url)),
            formats: ['es'],
            fileName: 'index'
        },
        outDir: 'dist-headless',
        emptyOutDir: true,
        target: 'es2022',
        minify: false,
        sourcemap: false,
        rolldownOptions: {
            output: {
                codeSplitting: false
            },
            shimMissingExports: true
        }
    },
    resolve: {
        alias: [
            { find: /^.*\/graphics\/(gng\/GNGModule|scratch\/ScratchModule|zeichnen\/ZeichnenModule)$/, replacement: unusedLibraries },
            { find: /^.*\/modules\/niedersachsen\/NiedersachsenModule$/, replacement: unusedLibraries },
            { find: /^.*\/language\/JavaRuntimeLibraryComments(\.ts|\.js)?$/, replacement: libraryComments },
            { find: /^monaco-editor$/, replacement: libraryStubs },
            { find: /^pixi\.js$/, replacement: libraryStubs },
            { find: /^three(\/.*)?$/, replacement: libraryStubs },
            { find: /^p5$/, replacement: libraryStubs },
            { find: /^jquery$/, replacement: libraryStubs },
            { find: /^howler$/, replacement: libraryStubs },
            { find: /^mqtt$/, replacement: libraryStubs },
            { find: /^upng-js$/, replacement: libraryStubs },
            { find: /^@dragdroptouch\/drag-drop-touch$/, replacement: libraryStubs },
            // Images, sounds and the sprite sheet are only used by graphics and sound code;
            // in the headless build they become stubs, so they are not inlined as base64.
            { find: /^.*\.(png|jpe?g|gif|webp|svg|mp3|wav|ogg)(\?.*)?$/, replacement: assetUrlModule },
            { find: /^.*\.json\.txt(\?.*)?$/, replacement: assetTextModule },
            // Fonts, stylesheets and the SQL.js worker are UI or database-worker code, never used by the headless compile and run path.
            { find: /^.*\.(ttf|otf|woff2?|eot)(\?.*)?$/, replacement: assetUrlModule },
            { find: /^.*\.css(\?.*)?$/, replacement: emptyModule },
            { find: /^.*sqljsWorker\.ts(\?.*)?$/, replacement: emptyModule }
        ]
    },
    logLevel: 'info'
})
