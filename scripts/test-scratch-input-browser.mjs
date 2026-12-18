import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

// Mouse releases, drag mode, one mouse button, typed characters, the clipboard,
// Stage.saveScreenshot and Stage.usePensInWorld on a real WebGL stage.
const probe = await fs.readFile(new URL('../src/test/browser/InputProbe.java', import.meta.url), 'utf8');
const source = probe + '\nvoid main(){ Window myWindow = new Window(480, 360); InputProbe.stage = new InputStage(); myWindow.setStage(InputProbe.stage); InputProbe.run(myWindow); }\n';
const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 0 },
    define: { APP_VERSION: JSON.stringify('test'), BUILD_DATE: JSON.stringify('test') } });
let browser;
try {
    await server.listen();
    const port = server.httpServer.address().port;
    browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
    for (const flavor of ['standard', 'nrw']) {
        const page = await browser.newPage({ acceptDownloads: true });
        const errors = [];
        const downloads = [];
        page.on('pageerror', error => errors.push(error.message));
        const saved = [];
        page.on('download', download => {
            downloads.push(download.suggestedFilename());
            saved.push(download.path());
        });
        await page.goto(`http://127.0.0.1:${port}/src/test/browser/scratch.html`);
        await page.waitForFunction(() => !!window.scratchTest);
        await page.evaluate(({ source, flavor }) => window.scratchTest.start(source, flavor), { source, flavor });
        const output = () => page.evaluate(() => window.scratchTest.snapshot().output ?? '');
        const waitFor = async (text, timeout = 20000) => {
            await page.waitForFunction(text => {
                const value = window.scratchTest.snapshot();
                if (value.error) throw new Error(`${value.exception}\n${value.output}`);
                return value.output?.includes(text);
            }, text, { timeout }).catch(async error => {
                throw new Error(`waiting for ${text}: ${error.message}\n${await output()}`);
            });
        };
        await waitFor('INPUT_READY');
        // let the card's costume arrive
        await page.waitForTimeout(500);
        const box = await page.locator('#graphics canvas').first().boundingBox();
        // stage coordinates (centre, y up) to the page
        const toPage = (x, y) => ({ x: box.x + (x + 240) / 480 * box.width, y: box.y + (180 - y) / 360 * box.height });

        // grab the card 20 below its centre (the slime's body is below it) and
        // let go 100 to the right and 50 up: it lands at (100, 50)
        let p = toPage(0, -20);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        for (let i = 1; i <= 5; i++) {
            p = toPage(20 * i, -20 + 10 * i);
            await page.mouse.move(p.x, p.y);
        }
        await page.mouse.up();
        await waitFor('dropped=');
        // the right button: held, then released on an empty place
        p = toPage(-150, 100);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down({ button: 'right' });
        await waitFor('rightDown');
        await page.mouse.up({ button: 'right' });
        await waitFor('stageReleased=RIGHT');
        // the lamp hears which button clicked it, and that one's release
        p = toPage(-150, -100);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down({ button: 'right' });
        await waitFor('lampClicked=');
        await page.mouse.up({ button: 'right' });
        await waitFor('lampReleased=');

        // typed characters; Ctrl+V types nothing
        // Playwright types what a US keyboard lacks as text, without a keydown:
        // those two come as the keydowns a German keyboard sends
        await page.keyboard.type('a');
        for (const key of ['Ö', '€']) {
            await page.evaluate(key => (document.activeElement ?? document.body).dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true })), key);
        }
        await page.keyboard.press('Control+v');
        await waitFor('typed=€');
        // a question, answered by pasting and Enter
        await page.keyboard.type('!');
        await waitFor('typed=!');
        await page.waitForTimeout(200);
        await page.evaluate(() => {
            const data = new DataTransfer();
            data.setData('text/plain', 'LEVEL\n7');
            (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
        });
        await page.keyboard.press('Enter');
        await waitFor('answer=');
        // a screenshot
        await page.keyboard.type('s');
        await waitFor('SHOT_DONE');

        const text = await output();
        const value = key => text.split('\n').find(line => line.startsWith(key + '='))?.substring(key.length + 1);
        assert.equal(value('inside'), '255,0,0', text);
        assert.equal(value('outside'), '255,255,255', 'a world pen draws only on its area\n' + text);
        assert.equal(value('outsideBelow'), '255,255,255', text);
        assert.equal(value('clip'), 'SEED-42,SEED-42');
        assert.match(text, /clicked\n/);
        assert.match(text, /stageReleased=LEFT at 100,3[01]\nreleased\ndropped=100,(49|50|51) draggable=true\n/, text);
        assert.match(text, /rightDown left=false any=true/);
        assert.match(text, /stageReleased=RIGHT at -150,100/);
        assert.match(text, /lampClicked=RIGHT\n/, text);
        assert.match(text, /stageReleased=RIGHT at -150,-(9\d|10\d)\nlampReleased=RIGHT dark=0,0,0 beside=255,255,255\n/, 'brightness -100 is a black silhouette\n' + text);
        assert.match(text, /typed=a\ntyped=Ö\ntyped=€\ntyped=!\n/, 'Ctrl+V types no "v"\n' + text);
        assert.match(text, /answer=LEVEL 7 clip=LEVEL\n7/, text);
        assert.deepEqual(downloads, ['stage.png'], 'saveScreenshot downloads the picture');
        // a PNG at stage size, whatever the size of the canvas on the page (640 x 480 here)
        const png = await fs.readFile(await saved[0]);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [480, 360], 'the screenshot is at stage size');
        const artifacts0 = process.env.SCRATCH_BROWSER_ARTIFACTS || path.join(os.tmpdir(), 'scratch-browser-tests');
        await fs.mkdir(artifacts0, { recursive: true });
        await fs.writeFile(path.join(artifacts0, `screenshot-${flavor}.png`), png);
        assert.deepEqual(errors, []);
        const artifacts = process.env.SCRATCH_BROWSER_ARTIFACTS || path.join(os.tmpdir(), 'scratch-browser-tests');
        await fs.mkdir(artifacts, { recursive: true });
        await page.screenshot({ path: path.join(artifacts, `input-${flavor}.png`) });
        await page.evaluate(() => window.scratchTest.stop());
        await page.close();
        console.log(`Scratch mouse releases, drag mode, typed characters, clipboard, screenshots and world pens: ${flavor} passed`);
    }
} finally {
    await browser?.close();
    await server.close();
}
