import { searchForWorkspaceRoot, type UserConfig } from 'vite'
import commonConfig from './vite.config-common.ts'
import { isPyodideAsset } from './vite.plugin-python.ts'

let serverIP: string = 'localhost';
// let serverIP: string = '172.30.95.53';

export default {
    ...commonConfig,
    build: {
        ...commonConfig.build,
        rolldownOptions: {
            ...commonConfig.build.rolldownOptions,
            input: {
                main: './index.html',
                api: './api_documentation.html',
                eosApi: './eos_api_documentation.html',
                spriteLibrary: './spriteLibrary.html',
                shortcuts: './shortcuts.html',
                register: './register.html',
            },
            output: {
                assetFileNames: assetInfo => isPyodideAsset(assetInfo.originalFileNames) ? 'assets/pyodide/[name][extname]' : 'assets/[name]-[hash][extname]',
                codeSplitting: {
                    groups: [{
                        debugName: 'one chunk per npm package',
                        name: (id: string) => {
                            if (id.includes('node_modules')) {
                                let moduleName: string = id.toString().split('node_modules/')[1].split('/')[0].toString().replace("@", "");
                                if (id.endsWith('.css')) {
                                    return moduleName + '_css';
                                }
                                return moduleName;
                            }

                            return null;
                        }
                    }]
                }
            }

            // output: {
            //   entryFileNames: assetInfo => {
            //     if (assetInfo.name.indexOf('worker') >= 0) {
            //       return 'worker/[name].js';
            //     }
            //     return '[name]-[hash].js';
            //   },
            //   assetFileNames: assetInfo => assetInfo.name.endsWith('css') ? '[name]-[hash][extname]' : 'assets/[name]-[hash][extname]',
            //   chunkFileNames: 'assets/js/[name]-[hash].js',
            //   manualChunks: {}
            // }
        },
        outDir: './dist',
    },
    server: {
        proxy: {
            '/servlet': 'http://' + serverIP + ':5500',
            '/sprites': 'http://' + serverIP + ':5500',
            '/sounds': 'http://' + serverIP + ':5500',
            '/servlet/websocket': { target: 'ws://' + serverIP + ':5500', ws: true },
            '/servlet/pushWebsocket': { target: 'ws://' + serverIP + ':5500', ws: true }
            // '/servlet/subscriptionwebsocket': { target: 'ws://localhost:5500', ws: true },
        }, 
        headers: {
            'Cross-Origin-Opener-Policy': 'same-origin',
            'Cross-Origin-Embedder-Policy': 'require-corp',
        },
        port: 3000
    }

} satisfies UserConfig
