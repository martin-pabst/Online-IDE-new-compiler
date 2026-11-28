import fs from 'fs';
import path from 'path';
import type { Plugin } from 'vite';

/**
 * Python support (see src/compiler/python):
 *
 * - The dev server serves the runtime files of pyodide (loaded by pyodide itself, e.g. pyodide.asm.mjs) and the
 *   language server (browser-basedpyright) unprocessed from node_modules: vite's import analysis must not touch them.
 *
 * - Python programs can be paused and read input most efficiently on cross-origin isolated pages
 *   (SharedArrayBuffer). vite.config.ts sends the necessary headers (server.headers), which this plugin adds to
 *   every response. For other configs start the dev server with CROSS_ORIGIN_ISOLATION=1 (otherwise the IDE uses
 *   JavaScript Promise Integration if the browser supports it).
 */
export function pythonPlugin(): Plugin {
    const root = import.meta.dirname;
    const rawFolders = ['/node_modules/pyodide/', '/node_modules/browser-basedpyright/dist/'];
    const contentTypes: Record<string, string> = {
        '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm',
        '.zip': 'application/zip', '.json': 'application/json', '.map': 'application/json'
    };
    const crossOriginIsolation = process.env.CROSS_ORIGIN_ISOLATION == '1';

    return {
        name: 'online-ide-python',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                // vite doesn't add server.headers to all responses (e.g. not to "304 Not Modified" and not to the
                // files served below). With COOP/COEP headers this would block worker scripts and keep pages
                // cached before the headers were added from being cross-origin isolated.
                for (const [name, value] of Object.entries(server.config.server.headers ?? {})) {
                    if (value !== undefined) res.setHeader(name, value as string | string[]);
                }
                if (crossOriginIsolation) {
                    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
                    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
                }
                // requests with query (?import, ?url, ...) are vite's module requests
                const url = req.url ?? '';
                if (url.includes('?') || !rawFolders.some(folder => url.startsWith(folder))) return next();
                const file = path.join(root, decodeURIComponent(url));
                if (!file.startsWith(path.join(root, 'node_modules')) || !fs.existsSync(file)) return next();
                res.setHeader('Content-Type', contentTypes[path.extname(file)] ?? 'application/octet-stream');
                res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
                fs.createReadStream(file).pipe(res);
            });
        }
    };
}

/**
 * pyodide loads its files (pyodide.asm.mjs, pyodide.asm.wasm, python_stdlib.zip, pyodide-lock.json) from one folder
 * with fixed names, so the build must not add hashes to them. The same applies to the python packages (wheels) in
 * src/compiler/python/pyodide-packages: their names are given by pyodide-lock.json.
 */
export function isPyodideAsset(originalFileNames: readonly string[] | undefined): boolean {
    return (originalFileNames ?? []).some(name => {
        name = name.replace(/\\/g, '/');
        return name.includes('node_modules/pyodide/') || name.includes('src/compiler/python/pyodide-packages/');
    });
}
