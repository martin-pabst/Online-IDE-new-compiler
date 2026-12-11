import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

// Erasing pens, Pixels.save and RotationStyle.ALL_AROUND_UPRIGHT on a real WebGL stage.
const probe = await fs.readFile(new URL('../src/test/browser/PenEraserProbe.java', import.meta.url), 'utf8');
const source = probe + '\nvoid main(){ Window myWindow = new Window(480, 360); PenEraserProbe.stage = new PenEraserStage(); myWindow.setStage(PenEraserProbe.stage); PenEraserProbe.run(); }\n';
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
        page.on('download', download => downloads.push(download.suggestedFilename()));
        await page.goto(`http://127.0.0.1:${port}/src/test/browser/scratch.html`);
        await page.waitForFunction(() => !!window.scratchTest);
        await page.evaluate(({ source, flavor }) => window.scratchTest.start(source, flavor), { source, flavor });
        await page.waitForFunction(() => {
            const value = window.scratchTest.snapshot();
            if (value.error) throw new Error(`${value.exception}\n${value.output}`);
            return value.output?.includes('PEN_DONE');
        }, undefined, { timeout: 20000 });
        const output = (await page.evaluate(() => window.scratchTest.snapshot())).output;
        const value = key => output.split('\n').find(line => line.startsWith(key + '='))?.substring(key.length + 1);
        const rgb = key => value(key).split(',').map(Number);
        const near = (actual, expected, what, tolerance = 3) => actual.forEach((c, i) =>
            assert.ok(Math.abs(c - expected[i]) <= tolerance, `${what}: ${actual} is not ${expected}\n${output}`));
        assert.equal(value('erasing'), 'true');
        near(rgb('wiped'), [255, 255, 255], 'erased down to the stage colour');
        near(rgb('beside'), [255, 0, 0], 'beside the eraser the line stays');
        near(rgb('repainted'), [0, 0, 255], 'paint after the eraser covers it again');
        const half = rgb('half');
        assert.ok(half[0] > 250 && half[1] > 100 && half[1] < 155, `half an eraser leaves half the paint: ${half}`);
        assert.equal(value('stamp'), 'there');
        near(rgb('stampErased'), [255, 255, 255], 'a stamp on the layer is erased');
        near(rgb('eraseAll'), [255, 255, 255], 'eraseAll removes what erasing baked');
        assert.equal(value('saved'), '480x360');
        assert.match(output, /upright=ALL_AROUND_UPRIGHT top=255,0,0 bottom=255,255,255/);
        assert.match(output, /allAround top=255,255,255 bottom=255,0,0/);
        assert.deepEqual(downloads, ['half.png'], 'Pixels.save downloads the picture');
        assert.deepEqual(errors, []);
        const artifacts = process.env.SCRATCH_BROWSER_ARTIFACTS || path.join(os.tmpdir(), 'scratch-browser-tests');
        await fs.mkdir(artifacts, { recursive: true });
        await page.screenshot({ path: path.join(artifacts, `pen-${flavor}.png`) });
        await page.evaluate(() => window.scratchTest.stop());
        await page.close();
        console.log(`Scratch erasing pens, Pixels.save and the upright rotation style: ${flavor} passed`);
    }
} finally {
    await browser?.close();
    await server.close();
}
