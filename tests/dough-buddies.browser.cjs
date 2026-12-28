// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.DOUGH_URL || 'http://127.0.0.1:4173/games/dough-buddies/';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [844, 390], landscapeSmall: [667, 375], tablet: [820, 1180], tabletWide: [1180, 820], desktop: [1440, 900] };
const TOOLS = ['Squish', 'Roll', 'Shapes', 'Noodles', 'Stamp', 'Faces', 'Extras'];
const out = path.join('tmp', 'dough-buddies-qa');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

  async function open(name, size = SIZES.tabletWide, { setup, ...options } = {}) {
    const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce', ...options });
    const page = await context.newPage(), errors = []; if (setup) await page.addInitScript(setup);
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const t = {
      page, context,
      tap: label => page.locator(`button[aria-label="${label}"]:visible`).last().click(),
      shot: n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) }),
      off: label => page.locator(`#sbar button[aria-label="${label}"]`).isDisabled(),
      mat: () => page.locator('#clay').boundingBox(),
      // Remembers what is drawn on the mat and gives it a number. Looks that match share one. Stored dough
      // is rounded to 1/256 of a pixel, so a few levels of difference still count as the same.
      look: () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
        const c = document.querySelector('#clay'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, all = window.looks ||= [];
        const same = e => e.length === d.length && e.every((v, k) => Math.abs(v * (k % 4 === 3 ? 255 : e[k | 3]) - d[k] * (k % 4 === 3 ? 255 : d[k | 3])) <= 8 * 255);
        let n = all.findIndex(same); if (n < 0) n = all.push(d) - 1; r(n);
      })))),
      stroke: async (...points) => {
        const r = await t.mat(), at = ([x, y]) => [r.x + r.width * x, r.y + r.height * y];
        await page.mouse.move(...at(points[0])); await page.mouse.down();
        for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 5 });
        await page.mouse.up();
      },
      stored: (store, key) => page.evaluate(([s, k]) => new Promise((ok, no) => {
        const r = indexedDB.open('dough-buddies-gallery-v1', 1); r.onerror = no;
        r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s)[k ? 'get' : 'count'](...(k ? [k] : [])); q.onsuccess = () => { ok(q.result && (k ? { saved: q.result.saved, bytes: q.result.data.length } : q.result)); r.result.close(); }; };
      }), [store, key]),
      done: async () => { assert.deepEqual(errors, [], name); await context.close(); },
      // Every button has to be on screen.
      onScreen: async where => {
        const bad = await page.evaluate(([w, h]) => [...document.querySelectorAll('button,a')].filter(b => b.offsetParent).filter(b => { const r = b.getBoundingClientRect(); return r.x < -1 || r.y < -1 || r.right > w + 1 || r.bottom > h + 1; }).map(b => b.title), size);
        assert.deepEqual(bad, [], `${name} ${where}: off screen`);
      },
    };
    await page.goto(base); await page.locator('#make').waitFor(); await page.evaluate(() => document.fonts.ready);
    return t;
  }
  const saved = t => t.page.getByRole('heading', { name: 'Saved to My Art!' }).waitFor();

  const checks = {};

  // The whole game at every size: shelf, kitchen, every tool, save, starters.
  for (const [name, size] of Object.entries(SIZES)) checks[name] = async () => {
    const t = await open(name, size), { page } = t;
    await t.onScreen('title'); await t.shot('title');
    await page.locator('#corners a').click();
    await page.locator('.game[data-game="dough-buddies"]').click();
    await page.locator('#make').click();
    await page.locator('#rack .piece').first().waitFor(); await t.onScreen('pour'); await t.shot('pour');
    for (const i of ['Flour', 'Salt', 'Water', 'Oil']) await t.tap(i);
    for (const [step, end] of [['Stir', 'Color'], ['Knead', 'Extras']]) {
      const at = s => page.waitForFunction(s => document.querySelector('.stage.current span')?.textContent === s, s);
      await at(step);
      const r = await page.locator('#station').boundingBox();
      await page.mouse.move(r.x + r.width * .7, r.y + r.height / 2); await page.mouse.down();
      await t.onScreen(step); await t.shot(step.toLowerCase());
      for (let i = 0; i < 300 && !/Nice|squishy/.test(await page.locator('#task').innerText()); i++) await page.mouse.move(r.x + r.width * (.5 + .22 * Math.cos(i / 3)), r.y + r.height * (.5 + .22 * Math.sin(i / 3)));
      await page.mouse.up(); await at(end); await t.onScreen(end);
      if (end === 'Color') { for (const c of ['Cherry', 'Lemon', 'Sky', 'Grape']) await t.tap(c); assert.equal(await page.locator('.hues .selected').count(), 3); await t.shot('color'); await t.tap('Knead'); }
    }
    await t.tap('Sprinkles'); await t.shot('extras'); await t.tap('Play!');
    const widths = new Set();
    for (const [i, tool] of TOOLS.entries()) {
      await t.tap(tool); await t.onScreen(tool); widths.add((await t.mat()).width);
      const n = await page.locator('#options .tray button').count(), before = await t.look();
      for (let k = 0; k < n; k++) { await page.locator('#options .tray button').nth(k).click(); await t.stroke([.3 + k * .03, .35 + i * .05], [.6, .5], [.45, .6]); }
      assert.notEqual(await t.look(), before, `${name}: ${tool} did nothing`);
      if (i === 2) await t.shot('shapes');
    }
    assert.equal(widths.size, 1, `${name}: the mat changes size between tools`);
    await t.shot('sculpted');
    await t.tap('Save'); await saved(t); await t.shot('saved');
    await t.tap('My Art'); await page.locator('.tile').waitFor(); await t.tap('Starter designs');
    await page.waitForFunction(() => { const i = [...document.querySelectorAll('.tile img')]; return i.length === 6 && i.every(x => x.src.length > 999); });
    await t.shot('starters'); await t.tap('Petals'); assert.equal(await page.locator('dialog[open]').count(), 0);
    await t.done();
  };

  checks.history = async () => {
    const t = await open('history'), { page } = t; await page.locator('#free').click();
    assert.ok(await t.off('Undo')); const start = await t.look();
    // Pulling on bare mat, or missing with Move, changes nothing and must not be an undo step.
    await t.stroke([.05, .08], [.08, .12]); assert.ok(await t.off('Undo'));
    await t.stroke([.4, .5], [.7, .3]); const pulled = await t.look(); assert.notEqual(pulled, start); assert.ok(!await t.off('Undo'));
    await t.tap('Undo'); assert.equal(await t.look(), start); assert.ok(await t.off('Undo')); assert.ok(!await t.off('Redo'));
    await t.tap('Move'); await t.stroke([.04, .06], [.1, .1]);
    assert.ok(!await t.off('Redo'), 'an empty stroke wiped redo');
    await page.keyboard.press('Control+Shift+z'); assert.equal(await t.look(), pulled);
    await page.keyboard.press('Control+z'); assert.equal(await t.look(), start);
    await page.keyboard.press('Control+y'); assert.equal(await t.look(), pulled);
    // Cutting a keep-shape away from the dough is refused.
    await t.tap('Shapes'); await t.tap('Shape mode, Add'); await t.tap('Shape mode, Hole');
    await t.stroke([.02, .03]); assert.equal(await t.look(), pulled);
    await page.locator('#toast.show', { hasText: 'closer' }).waitFor();
    // Clear and reset are both undoable; resetting untouched dough is not a step.
    await t.tap('New dough or clear mat'); await t.tap('Clear mat'); const bare = await t.look(); assert.notEqual(bare, pulled);
    await t.tap('Save'); await page.locator('#toast.show', { hasText: 'Add a little dough' }).waitFor();
    await t.tap('Undo'); assert.equal(await t.look(), pulled);
    await t.tap('New dough or clear mat'); await t.tap('Reset dough'); assert.equal(await t.look(), start);
    // Only the last 16 steps are kept.
    await t.tap('Faces'); for (let i = 0; i < 19; i++) await t.stroke([.2 + i * .03, .3]);
    let undone = 0; while (!await t.off('Undo')) { await t.tap('Undo'); undone++; } assert.equal(undone, 16);
    await t.done();
  };

  checks.drafts = async () => {
    const t = await open('drafts'), { page } = t; assert.ok(await page.locator('#more').isHidden());
    // Looking around without touching anything leaves nothing behind.
    await page.locator('#free').click(); await t.tap('Home'); assert.ok(await page.locator('#more').isHidden());
    await page.locator('#free').click(); await t.tap('Faces'); await t.stroke([.5, .5]);
    for (let i = 0; i < 40 && !await t.stored('models', 'draft'); i++) await page.waitForTimeout(50);
    const bytes = (await t.stored('models', 'draft')).bytes;
    await page.reload(); await page.locator('#more').waitFor(); await t.shot('resume'); await page.locator('#more').click();
    await t.tap('Home'); assert.equal((await t.stored('models', 'draft')).bytes, bytes, 'the dough changed on the way through a reload');
    // Something new asks first. Cancel keeps it, saving puts it in My Art once.
    await page.locator('#make').click(); await page.getByRole('heading', { name: 'Start something new?' }).waitFor(); await t.shot('new'); await t.tap('Cancel');
    assert.ok(await page.locator('#home').isVisible());
    await page.locator('#make').click(); await t.tap('Save it first'); await page.locator('#rack .piece').first().waitFor();
    assert.equal(await t.stored('pictures'), 1);
    // An untouched bowl has nothing to lose, and a saved draft needs no second question.
    await t.tap('Home'); await page.locator('#more').waitFor(); await page.locator('#free').click(); await page.locator('#clay').waitFor();
    // A mat that was cleared is nothing to carry on with.
    await t.tap('New dough or clear mat'); await t.tap('Clear mat'); await t.tap('Home'); assert.ok(await page.locator('#more').isHidden());
    // A half-poured bowl asks.
    await page.locator('#make').click(); await t.tap('Flour'); await page.locator('.ok').waitFor(); await t.tap('Home'); await t.tap('Leave');
    assert.ok(await page.locator('#home').isVisible()); await t.done();
  };

  checks.gallery = async () => {
    const t = await open('gallery'), { page } = t; await page.locator('#free').click(); await t.tap('Faces'); await t.stroke([.5, .5]);
    await t.tap('Save'); await saved(t); await t.tap('Keep playing');
    await t.tap('Save'); await page.getByRole('heading', { name: 'Already in My Art!' }).waitFor(); assert.equal(await t.stored('pictures'), 1, 'saving twice made a twin');
    const [file] = await Promise.all([page.waitForEvent('download'), t.tap('Download picture')]);
    assert.match(file.suggestedFilename(), /^Dough-Buddies-\d+\.png$/); await file.saveAs(path.join(out, 'download.png'));
    await t.tap('Keep playing'); await t.stroke([.3, .3]); await t.tap('Save'); await saved(t); assert.equal(await t.stored('pictures'), 2);
    // Delete the piece that is on the mat; saving it again must really save it.
    await t.tap('My Art'); await page.locator('.tile').first().click(); await t.tap('Delete'); await t.tap('Delete');
    await page.waitForFunction(() => document.querySelectorAll('dialog .tile').length === 1); assert.equal(await t.stored('pictures'), 1);
    await t.tap('Close'); await t.tap('Save'); await saved(t); assert.equal(await t.stored('pictures'), 2); await t.tap('My Art');
    // Open the older one, then save it unchanged: still no twin.
    await page.locator('.tile').nth(1).click(); await t.tap('Play with it'); assert.equal(await page.locator('dialog[open]').count(), 0);
    await t.tap('Save'); await page.getByRole('heading', { name: 'Already in My Art!' }).waitFor(); await page.keyboard.press('Escape');
    await page.reload(); await t.tap('My Art'); await page.waitForFunction(() => document.querySelectorAll('.tile').length === 2); await t.shot('gallery'); await t.done();
  };

  // Private windows can refuse storage. The game has to carry on without it.
  checks.noStorage = async () => {
    const t = await open('no storage'), { page } = t;
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw Error('denied'); } }); Object.defineProperty(window, 'localStorage', { get() { throw Error('denied'); } }); });
    await page.reload(); await page.locator('#free').click(); await t.tap('Faces'); await t.stroke([.5, .5]); await t.tap('Sound');
    await t.tap('Save'); await page.getByText('Only available until you close').waitFor();
    await t.tap('My Art'); await page.locator('.tile').click(); await t.tap('Delete'); await t.tap('Delete'); await page.locator('.empty').waitFor();
    await t.tap('Close'); await t.tap('Home'); await page.locator('#more').waitFor(); await t.done();
  };

  // Without WebGL the dough is shaded on the processor instead.
  checks.noGpu = async () => {
    const t = await open('no gpu', SIZES.tabletWide, { setup: () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; } }), { page } = t;
    await page.locator('#free').click(); const start = await t.look();
    await t.stroke([.4, .5], [.7, .3]); assert.notEqual(await t.look(), start); await t.tap('Undo'); assert.equal(await t.look(), start);
    await t.tap('Faces'); await t.stroke([.5, .5]); await t.shot('mat'); await t.tap('Save'); await saved(t); await t.done();
  };

  // A phone can take the graphics context away while the game is in the background.
  checks.lostGpu = async () => {
    const t = await open('lost gpu', SIZES.tabletWide, { setup: () => { const get = HTMLCanvasElement.prototype.getContext; window.gpus = []; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { const g = get.call(this, kind, ...rest); if (/webgl/.test(kind) && g && !window.gpus.includes(g)) window.gpus.push(g); return g; }; } }), { page } = t;
    await page.locator('#free').click(); await t.tap('Faces'); await t.stroke([.5, .5]); const face = await t.look();
    await page.evaluate(() => { const c = document.querySelector('#clay'); c.getContext('2d').clearRect(0, 0, c.width, c.height); window.gpus.at(-1).getExtension('WEBGL_lose_context').loseContext(); });
    await page.waitForTimeout(400); assert.equal(await t.look(), face, 'the dough did not come back');
    await t.stroke([.3, .4]); assert.notEqual(await t.look(), face); await t.done();
  };

  // Several fingers, tools switched mid-stroke, home mid-pour, and turning the phone.
  checks.rough = async () => {
    const t = await open('rough', SIZES.phone, { hasTouch: true, reducedMotion: 'no-preference' }), { page } = t, touch = await t.context.newCDPSession(page);
    const fingers = async (type, ...points) => { const r = await t.mat(); await touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x: r.x + r.width * x, y: r.y + r.height * y, id })) }); };
    await page.locator('#make').click(); await t.tap('Flour'); await t.tap('Water'); await page.waitForTimeout(150);
    await t.tap('Home'); if (await page.locator('dialog[open]').count()) await t.tap('Leave');
    assert.equal(await page.locator('.flying').count(), 0, 'an ingredient followed us home');
    await page.locator('#free').click(); await page.waitForTimeout(500); const start = await t.look();
    await fingers('touchStart', [.3, .4], [.7, .4], [.5, .7]);
    for (let i = 1; i < 6; i++) await fingers('touchMove', [.3 - i * .02, .4], [.7 + i * .02, .4], [.5, .7 + i * .02]);
    await fingers('touchEnd'); assert.notEqual(await t.look(), start);
    await t.tap('Undo'); assert.equal(await t.look(), start, 'three fingers make one undo step'); assert.ok(await t.off('Undo'));
    // Undo while a finger is still down ends that stroke for good.
    await t.tap('Noodles'); await fingers('touchStart', [.2, .2]); await fingers('touchMove', [.5, .3]);
    await page.evaluate(() => document.querySelector('[aria-label="Undo"]').click()); await fingers('touchMove', [.7, .6]); await fingers('touchEnd');
    assert.equal(await t.look(), start);
    for (const size of [SIZES.landscape, SIZES.tablet, SIZES.phone]) {
      await page.setViewportSize({ width: size[0], height: size[1] }); await page.waitForTimeout(150);
      const r = await t.mat(); assert.ok(Math.abs(r.width / r.height - 538 / 610) < .03 && r.width > 180, 'the mat keeps its shape when the phone turns');
    }
    await t.done();
  };

  // Everything in the kitchen works from the keyboard.
  checks.keyboard = async () => {
    const t = await open('keyboard'), { page } = t; const at = s => page.waitForFunction(s => document.querySelector('.stage.current span')?.textContent === s, s);
    await page.locator('#make').press('Enter'); for (const i of ['Flour', 'Salt', 'Water', 'Oil']) await page.locator(`[aria-label="${i}"]`).press('Enter');
    for (const [step, end] of [['Stir', 'Color'], ['Knead', 'Extras']]) { await at(step); await page.locator('#station').focus(); for (let i = 0; i < 12; i++) await page.keyboard.press('Space'); await at(end); if (end === 'Color') await page.locator('[aria-label="Knead"]').press('Enter'); }
    await page.locator('[aria-label="Play!"]').press('Enter'); await page.locator('#clay').waitFor(); await t.done();
  };

  // Drawing only the changed area has to look the same as drawing everything.
  checks.drawing = async () => {
    const t = await open('drawing'), worst = await t.page.evaluate(async () => {
      const { Clay, C, canvas } = await import('./clay.mjs'); const f = new Clay(400, 300), sheet = () => { const g = canvas(600, 450).getContext('2d', { willReadFrequently: true }); g.scale(1.5, 1.5); return g; }, a = sheet(), b = sheet();
      f.mound([C[0], C[4]], 95, 2, .3); f.render(a, 1.5); let worst = 0;
      for (let n = 0; n < 60; n++) {
        const x = 20 + Math.random() * 360, y = 20 + Math.random() * 260;
        [() => f.drag(x, y, 12, -9, 50), () => f.press(x, y, 30), () => f.roll(x, y, 60), () => f.dot(x, y, 16, C[2]), () => f.dot(x, y, 12, 0, 'cut'), () => f.shape('Star', x, y, 60, C[7]), () => f.shape('Heart', x, y, 60, 0, 'stamp')][n % 7]();
        f.update(a); if (n % 6) continue;
        f.render(b, 1.5); const p = a.getImageData(0, 0, 600, 450).data, q = b.getImageData(0, 0, 600, 450).data;
        // Compare as seen on the mat: color matters only as far as it covers it.
        for (let i = 0; i < p.length; i++) worst = Math.max(worst, i % 4 === 3 ? Math.abs(p[i] - q[i]) : Math.abs(p[i] * p[i | 3] - q[i] * q[i | 3]) / 255);
      }
      return worst;
    });
    assert.ok(worst <= 4, `partial drawing is off by ${worst}`); await t.done();
  };

  const only = process.argv.slice(2), jobs = Object.entries(checks).filter(([n]) => !only.length || only.includes(n)); let failed = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (jobs.length) { const [name, run] = jobs.shift(); try { await run(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n' + e.stack); } }
  }));
  await browser.close(); process.exit(failed ? 1 : 0);
})();
