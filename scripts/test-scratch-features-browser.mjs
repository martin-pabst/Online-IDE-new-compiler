import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

// 7.4 on a real WebGL stage: named pen canvases, snapshots, costumes from pixels,
// text metrics, groups, the text field and the slider's whenChangeFinished.
const probe = await fs.readFile(new URL('../src/test/browser/FeaturesProbe.java', import.meta.url), 'utf8');
const source = probe + '\nvoid main(){ Window myWindow = new Window(480, 360); FeaturesProbe.stage = new FeaturesStage(); myWindow.setStage(FeaturesProbe.stage); FeaturesProbe.run(); }\n';
const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 0 },
    define: { APP_VERSION: JSON.stringify('test'), BUILD_DATE: JSON.stringify('test') } });
let browser;
try {
    await server.listen();
    const port = server.httpServer.address().port;
    browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
    for (const flavor of ['standard', 'nrw']) {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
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
        await waitFor('FEATURES_READY');
        await waitFor('group removed=');
        const box = await page.locator('#graphics canvas').first().boundingBox();
        const toPage = (x, y) => ({ x: box.x + (x + 240) / 480 * box.width, y: box.y + (180 - y) / 360 * box.height });

        // the text field: a click starts the typing, Enter submits
        let p = toPage(0, -140);
        await page.mouse.click(p.x, p.y);
        await page.waitForTimeout(300);
        await page.keyboard.type('Hi');
        await waitFor('changed=Hi');
        await page.keyboard.press('Enter');
        await waitFor('submitted=');
        // the slider: dragged along its bar, and let go
        p = toPage(20, 120);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        p = toPage(100, 120);
        await page.mouse.move(p.x, p.y, { steps: 4 });
        await page.mouse.up();
        await waitFor('finished=');

        const text = await output();
        const value = key => text.split('\n').find(line => line.startsWith(key + '='))?.substring(key.length + 1);
        const near = (actual, expected, what, tolerance = 3) => {
            const a = actual.split(/[,:]/).map(Number), e = expected.split(/[,:]/).map(Number);
            a.forEach((c, i) => assert.ok(Math.abs(c - e[i]) <= tolerance, `${what}: ${actual} is not ${expected}\n${text}`));
        };
        assert.equal(value('canvas'), 'ink');
        near(value('inkOverPaint'), '0,0,0', 'a named canvas stays above the shared one it came after');
        assert.equal(value('snapshotSize'), '100x100');
        near(value('inkOnly'), '255:0,0,0', 'onlyCanvas shows the ink');
        assert.equal(value('inkOnlyBeside').split(':')[0], '0', `onlyCanvas leaves the paint out\n${text}`);
        near(value('withoutInk'), '255:255,0,0', 'withoutCanvas shows what is under the ink');
        near(value('withoutInkEmpty'), '255:255,255,255', 'with the backdrop, the stage colour');
        assert.equal(value('transparent').split(':')[0], '0', `withoutBackdrop is transparent\n${text}`);
        near(value('inkErased'), '255,0,0', 'eraseCanvas erases only the ink');
        near(value('eraseAll'), '255,255,255', 'eraseAll erases the rest');
        near(value('copy'), '255,0,0', 'a costume made from a snapshot');
        assert.match(text, /measure lines>1=true boxFits=true padding=8(\.0)? shorter=true fits=true/);
        assert.match(text, /group member=160(\.0)?,-100(\.0)? onStage=true/);
        assert.match(text, /group contains=true far=false/);
        assert.match(text, /group hidden=false/);
        assert.match(text, /group removed=true/);
        assert.match(text, /submitted=Hi editing=false/);
        assert.match(text, /finished=true/);
        assert.deepEqual(errors, []);
        const artifacts = process.env.SCRATCH_BROWSER_ARTIFACTS || path.join(os.tmpdir(), 'scratch-browser-tests');
        await fs.mkdir(artifacts, { recursive: true });
        await page.screenshot({ path: path.join(artifacts, `features-${flavor}.png`) });
        await page.evaluate(() => window.scratchTest.stop());
        await page.close();
        console.log(`Scratch 7.4 features (canvases, snapshots, groups, text field): ${flavor} passed`);
    }
} finally {
    await browser?.close();
    await server.close();
}
