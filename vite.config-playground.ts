import type { UserConfig } from 'vite'
import commonConfig from './vite.config-common.ts'
import { isPyodideAsset } from './vite.plugin-python.ts'

import prefixer from 'postcss-prefix-selector'

export default {
    ...commonConfig,
    base: '',
    build: {
        ...commonConfig.build,
        // Vite 8 bundles with Rolldown: rollupOptions are ignored there, and the
        // build fell back to index.html (see vite.config-embedded.ts)
        rolldownOptions: {
            ...commonConfig.build.rolldownOptions,
            input: {
                playground: './playground.html',
            },
            output: {
                entryFileNames: _assetInfo => {
                    return 'online-ide-playground.js'; // im Hauptverzeichnis
                },
                assetFileNames: assetInfo => assetInfo.names.some(name => name.endsWith('css')) ? 'online-ide-playground.css'
                    : isPyodideAsset(assetInfo.originalFileNames) ? 'assets/pyodide/[name][extname]' : 'assets/[name]-[hash][extname]',
                codeSplitting: {
                    groups: [{
                        debugName: 'css, npm packages, own sourcecode',
                        name: (id: string) => {
                            if (id.endsWith('.css')) {
                                return 'css';
                            }
                            if (id.includes('node_modules')) return id.toString().split('node_modules/')[1].split('/')[0].toString().replace("@", "");
                            // 'everything' - jetzt entstehen nur 1 CSS Asset, 1 JS Assert, plus 1 Worker JS Assets.
                            return 'own_sourcecode';
                        }
                    }]
                }
            }
        },
        outDir: './dist-playground'
    },
    css: {
        postcss: {
            plugins: [
                /*
                 * Only for node_modules.
                 * For your own files, take care of yourself.
                 */
                prefixer({
                    includeFiles: [/node_modules/],
                    prefix: '.joeCssFence'
                })
            ]
        }
    },
} satisfies UserConfig
