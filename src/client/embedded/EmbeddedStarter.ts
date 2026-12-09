
import jQuery from 'jquery';
import * as PIXI from 'pixi.js';
import { MainEmbedded } from "./MainEmbedded.js";
import { languages, setLanguageId } from "../../tools/language/LanguageManager.js";
import { readBlobAsDataUrl } from "../workspace/AssetFile.js";

import editorWorker from 'monaco-editor/editor/editor.worker?worker'
import jsonWorker from 'monaco-editor/languages/features/json/json.worker?worker'
import cssWorker from 'monaco-editor/languages/features/css/css.worker?worker'
import htmlWorker from 'monaco-editor/languages/features/html/html.worker?worker'
import tsWorker from 'monaco-editor/languages/features/typescript/ts.worker?worker'
import gridSVG from '/assets/graphics/grid.svg';
import { EmbeddedMessages } from './EmbeddedMessages.js';

// All css files for embedded online-ide:
import "/assets/fonts/fonts.css";
import "/assets/css/bottomdiv.css";
import "/assets/css/debugger.css";
import "/assets/css/editor.css";
import "/assets/css/embedded.css";
import "/assets/css/helper.css";
import "/assets/css/icons.css";
import "/assets/css/run.css";

import spritesheetjson from '/assets/graphics/spritesheet.json.txt';
import spritesheetpng from '/assets/graphics/spritesheet.png';
import { PixiSpritesheetData } from "../spritemanager/PixiSpritesheetData.js";
import * as monaco from 'monaco-editor'
import { assignScriptTitles } from './ScriptTitles';

declare global {
    // Note the capital "W"
    interface Window { MonacoEnvironment?: monaco.Environment | undefined; }
}

declare var APP_VERSION: string;
declare var BUILD_DATE: string;

export type JOScript = {
    title: string,
    text: string,
    url?: string,
    readOnly?: boolean,
    hidden?: boolean,
    asset?: boolean
}

function loadSpritesheet() {
    fetch(spritesheetjson)
        .then((response) => response.json())
        .then((spritesheetData: PixiSpritesheetData) => {
            PIXI.Assets.load(spritesheetpng).then((texture: PIXI.Texture) => {
                let source: PIXI.ImageSource = texture.source;
                source.minFilter = "nearest";
                source.magFilter = "nearest";

                spritesheetData.meta.size.w = texture.width;
                spritesheetData.meta.size.h = texture.height;
                let spritesheet = new PIXI.Spritesheet(texture, spritesheetData);
                spritesheet.parse().then(() => {
                    PIXI.Assets.cache.set('spritesheet', spritesheet);
                });
            })
        });
}

function initMonacoEditor(): void {
    // see https://github.com/microsoft/monaco-editor/blob/main/docs/integrate-esm.md#using-vite
    // https://dev.to/lawrencecchen/monaco-editor-svelte-kit-572
    // https://github.com/microsoft/monaco-editor/issues/4045

    self.MonacoEnvironment = {
        getWorker: (_workerId, label) => {
            switch (label) {
                case 'json':
                    return new jsonWorker()
                case 'css':
                case 'scss':
                case 'less':
                    return new cssWorker()
                case 'html':
                case 'handlebars':
                case 'razor':
                    return new htmlWorker()
                case 'typescript':
                case 'javascript':
                    return new tsWorker()
                default:
                    return new editorWorker()
            }
        }
    };

}



export class EmbeddedStarter {


    startupComplete = 2;

    initLoadingOverlays() {
        jQuery('.java-online').each((_index: number, element: HTMLElement) => {
            let $div = jQuery(element);
            if ($div.find('.joe_embeddedLoading').length == 0) {
                let $loading = jQuery(
                    `<div class="joe_embeddedLoading" role="status" aria-live="polite">
                        <img src="${gridSVG}" alt="" draggable="false">
                        <span>${EmbeddedMessages.loading()}</span>
                    </div>`
                );
                $div.append($loading);
            }
        });
    }

    initGUI() {

        this.checkStartupComplete();
    }

    initEditor() {
        this.checkStartupComplete();
    }

    checkStartupComplete() {
        this.startupComplete--;
        if (this.startupComplete == 0) {
            this.start();
        }
    }


    start() {

        this.initJavaOnlineDivs();

    }

    /**
     * Chooses the language the GUI and the library tooltips speak.
     *
     * An embedded page has nobody logged in, which used to be one of the only two
     * things that ever set the language, so the IDE always came up in German. A
     * `data-lang` on the div wins, being what the page's author said about this
     * one IDE; then `?lang=`, which is what the reader of this link asked for;
     * otherwise the page says what it is written in, and the IDE follows it.
     */
    applyLanguage() {
        const fromDiv = jQuery('.java-online[data-lang]').first().attr('data-lang');
        const fromURL = new URLSearchParams(window.location.search).get('lang');
        const fromPage = document.documentElement.getAttribute('lang');
        // "en-GB" and "en" are the same language as far as we are concerned
        const wanted = (fromDiv ?? fromURL ?? fromPage ?? "").toLowerCase().split("-")[0];
        if (wanted && languages.some(language => language.id == wanted)) {
            setLanguageId(wanted);
        }
    }

    async initJavaOnlineDivs() {

        this.applyLanguage();

        let divsWithScriptLists: [JQuery<HTMLElement>, JOScript[]][] = [];

        jQuery('.java-online').addClass('notranslate').each((index: number, element: HTMLElement) => {
            let $div = jQuery(element);
            let scriptList: JOScript[] = [];
            let hints: boolean[] = [];

            $div.find('script').each((index: number, element: HTMLElement) => {
                let $script = jQuery(element);

                let srcAttr = $script.attr('src');
                let text = $script.text().trimEnd();
                while(text.startsWith("\n") || text.startsWith("\r")) {
                    text = text.substring(1);
                }
                let script: JOScript = {
                    title: $script.attr('title'),
                    text: text
                };

                const dataType = $script.data('type');
                script.asset = dataType == "image" || dataType == "asset";

                if($script.data('online-ide')){
                    let data = JSON.parse($script.data('online-ide').replaceAll("'", '"'));
                    script = Object.assign(script, data);
                }

                if (srcAttr != null) script.url = srcAttr;
                if (script.asset && !script.title && srcAttr) {
                    script.title = this.filenameFromUrl(srcAttr);
                }
                script.text = this.eraseDokuwikiSearchMarkup(script.text);
                scriptList.push(script);
                hints.push(dataType == "hint");
            });

            const titled = scriptList.map((script, index) => ({ title: script.title, isHint: hints[index] }));
            assignScriptTitles(titled);
            scriptList.forEach((script, index) => script.title = titled[index].title);

            divsWithScriptLists.push([$div, scriptList])

        });

        // sequentially in document order: the first embedded IDE determines the (page-global)
        // theme of all Monaco editors (see ThemeManager)
        for (let dws of divsWithScriptLists) {
            // the theme used to be forced to "dark" here, before anything had
            // read the div's configuration; MainEmbedded applies it now, so that
            // the `theme` option can choose between dark and light
            await this.initDiv(dws[0], dws[1]);
        }

        //@ts-ignore
        if(window.online_ide_onReady){
            //@ts-ignore
            window.online_ide_onReady();
        }

    }

    eraseDokuwikiSearchMarkup(text: string): string {
        return text.replace(/<span class="search\whit">(.*?)<\/span>/g, "$1");
    }

    filenameFromUrl(url: string): string {
        try {
            const pathname = new URL(url, window.location.href).pathname;
            return decodeURIComponent(pathname.substring(pathname.lastIndexOf("/") + 1)) || "image";
        } catch {
            return "image";
        }
    }

    async initDiv($div: JQuery<HTMLElement>, scriptList: JOScript[]) {

        $div.addClass('joeCssFence');
        try {
            for (let script of scriptList) {
                if (script.url != null) {
                    const response = await fetch(script.url);
                    if (!response.ok) {
                        throw new Error(`Could not load embedded workspace file '${script.url}': HTTP ${response.status}`);
                    }
                    script.text = script.asset
                        ? await readBlobAsDataUrl(await response.blob())
                        : await response.text();
                }
            }

            // Here execution is continued...
            let mainEmbedded =new MainEmbedded($div);
            await mainEmbedded.init(scriptList);
        } finally {
            $div.find('.joe_embeddedLoading').remove();
        }

    }

}

jQuery(function () {

    let embeddedStarter = new EmbeddedStarter();

    embeddedStarter.initLoadingOverlays();
    setTimeout(() => {

    initMonacoEditor()

    embeddedStarter.initEditor();
    embeddedStarter.initGUI();

    loadSpritesheet();

    //@ts-ignore
    console.log("Online-IDE embedded Version " + APP_VERSION + " vom " + BUILD_DATE);
    }, 10);

});
