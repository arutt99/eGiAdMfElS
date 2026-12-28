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
    for (let i = 1; i < 6; i++) assert.equal(await page.locator(`#fan${i} .reverse`).count(), 6, `${name}: bot ${i} holds six backs`);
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

  // A set table with animations on: every move has to be seen travelling, and has to land in place.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  const seat = (name, pic, hand) => ({ name, pic, hand, score: 0, out: false });
  const game = { difficulty: 1, round: 1, phase: 'active', log: [], history: [], turn: 0, starter: 0, moves: 0, deck: [], discard: [6],
    seats: [seat('You', 9, [1, 4, 7, 7]), seat('Pip', 1, [7, 3, 3]), seat('Blue', 2, [4, 4]), seat('Fern', 3, [5, 5])] };
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ pref: { size: 4, level: 1, speed: 1, motion: true, sound: false }, game })]);
  await page.goto(base); await page.locator('[data-act="resumeHome"]').click();
  assert.equal(await page.locator('.handcard.rank7 .digit, .handcard .rank7 .digit').count(), 0, 'the raccoon shows no number');
  assert.equal(await page.locator('.handcard .digit').count(), 4);
  assert.doesNotMatch(await page.locator('.board').innerText(), /\b10\b/);
  // Hold a flight at its last frame and compare it with the card it is about to become.
  const landing = async (target, faces) => {
    await page.locator('.flying').waitFor({ state: 'attached' });
    const d = await page.evaluate(sel => {
      const f = document.querySelector('.flying'), moving = document.getAnimations().filter(a => f.contains(a.effect.target));
      const times = moving.map(a => a.effect.getComputedTiming().duration);
      moving.forEach((a, i) => { a.pause(); a.currentTime = times[i] - .01; });
      const a = f.getBoundingClientRect(), b = document.querySelector(sel).getBoundingClientRect();
      const gap = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
      const sides = f.querySelectorAll('.side').length;
      moving.forEach(a => a.finish());
      return { gap, sides, time: Math.max(...times) };
    }, target);
    assert.ok(d.gap < 3, `${target}: the card lands ${d.gap}px away`);
    assert.ok(d.time >= 500, `a flight takes only ${d.time}ms`);
    assert.equal(d.sides, faces);
    await page.waitForFunction(() => !document.querySelector('.flying'));
  };
  await page.locator('[data-act="card-7"]').last().click();
  await landing('#discard .card:last-child', 1);
  assert.equal(await page.locator('.handcard').count(), 3);
  await landing('#discard .card:last-child', 2);
  assert.equal(await page.locator('#fan1 .held').count(), 2);
  // The deck is empty and Blue has no match, so Blue has to leave.
  await page.locator('#seat2 .bubble').waitFor(); await page.screenshot({ path: path.join(out, 'phone-out.png') });
  await page.locator('#seat2.retired .stamp').waitFor();
  assert.deepEqual(errors, []);
  await browser.close();
  console.log("I'm Out! browser checks passed");
})().catch(e => { console.error(e); process.exit(1); });
