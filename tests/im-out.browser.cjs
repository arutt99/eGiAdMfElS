// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.IM_OUT_URL || 'http://127.0.0.1:4173/games/im-out/';
const KEY = 'imout-card-table-v1';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [844, 390], tablet: [820, 1180], desktop: [1280, 800] };

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'im-out-qa');
  fs.mkdirSync(out, { recursive: true });

  await Promise.all(Object.entries(SIZES).map(async ([name, [width, height]]) => {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const act = a => page.locator(`[data-act="${a}"]`).last();
    const shot = n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) });
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    // Everything a player taps has to be on screen.
    const onScreen = async selector => {
      for (const b of await page.locator(selector).all()) {
        const r = await b.boundingBox();
        assert.ok(r && r.x >= -1 && r.y >= -1 && r.x + r.width <= width + 1 && r.y + r.height <= height + 1, `${name}: ${await b.innerText()} is off screen`);
      }
    };

    // From the shelf and back again.
    await page.goto(new URL('../../', base).href);
    await page.locator('.game[data-game="im-out"]').click();
    await page.locator('.home').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await onScreen('.home button, .home a'); await shot('home');
    await page.locator('.shelf').click();
    await page.locator('.game[data-game="im-out"].is-recent').waitFor(); await shot('shelf');
    await page.goBack(); await page.locator('.home').waitFor();

    // Settings, then a full table on the fastest bots.
    await act('settings').click(); await act('speed-2').click(); await act('close').click();
    await act('size-4').click(); await act('start').click();
    await page.locator('.handcard').first().waitFor();
    assert.equal(await page.locator('.handcard').count(), 6);
    assert.equal(await page.locator('.opponent').count(), 5);
    await onScreen('.board button, .opponent'); await shot('table');

    // Draw, then come back to the same game after a reload.
    await act('draw').click();
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).game.log.length, KEY);
    await page.reload(); await act('resumeHome').click();
    assert.equal((await read()).game.round, 1);

    // Sit out whenever possible until the game is over.
    for (let i = 0; ; i++) {
      assert.ok(i < 60, `${name}: the game never ended`);
      await page.locator('.resultSheet, .actions [data-act="out"]:not(:disabled)').first().waitFor();
      if (!await page.locator('.resultSheet').count()) {
        await act('out').click(); await act('confirm').click();
        await page.locator('.resultSheet, .actions [data-act="skip"]').first().waitFor();
        if (!await page.locator('.resultSheet').count()) await act('skip').click();
        await page.locator('.resultSheet').waitFor();
      }
      if (i === 0) await shot('round');
      if (await act('again').count()) break;
      await act('next').click();
    }
    await shot('over');
    await act('home').click(); await act('start').waitFor();
    assert.equal((await read()).game, null);
    assert.deepEqual(errors, [], name);
    await context.close();
  }));
  await browser.close();
  console.log("I'm Out! browser checks passed");
})().catch(e => { console.error(e); process.exit(1); });
