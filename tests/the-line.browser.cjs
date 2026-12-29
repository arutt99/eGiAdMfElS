// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Serve the repository root at port 4173 first, or set THE_LINE_URL.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.THE_LINE_URL || 'http://127.0.0.1:4173/games/the-line/';
const K = 'the-line.v1:';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [844, 390], narrow: [667, 375], tablet: [820, 1180], desktop: [1366, 768] };

const pile = o => Object.assign(Array(14).fill(0), o);
// Cards nobody holds go to the discards, so the save adds up to a real deal.
function scene(E, { hands, row = {}, p = 0, passed = [], log = [], level = 0 }) {
  const n = hands.length, s = { n, hands: hands.map(pile), row: pile(row), spent: pile({}), shown: hands.map(() => pile({})), passed: hands.map((_, i) => !!passed[i]), p, phase: 'turn', line: 1, log, moves: log.length, level };
  let left = n * (15 - n) - [s.row, ...s.hands].reduce((t, h) => t + E.total(h), 0);
  for (let r = 1; r <= 13; r++) {
    const free = E.supply[r] - s.row[r] - s.hands.reduce((t, h) => t + h[r], 0);
    assert.ok(free >= 0, `too many ${r}s`);
    s.spent[r] = Math.min(free, left); left -= s.spent[r];
  }
  assert.ok(E.intact(s), 'the test position is a legal save');
  return s;
}

(async () => {
  const E = await import('../games/the-line/engine.mjs'), { think } = await import('../games/the-line/bot.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'the-line-qa');
  fs.mkdirSync(out, { recursive: true });

  async function open(name, { game, opts, motion = false } = {}) {
    const [width, height] = SIZES[name];
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion ? 'no-preference' : 'reduce' });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(base);
    await page.evaluate(([K, game, opts]) => {
      if (opts !== null) localStorage.setItem(K + 'opts', typeof opts === 'string' ? opts : JSON.stringify(opts));
      if (game) localStorage.setItem(K + 'current', typeof game === 'string' ? game : JSON.stringify(game));
    }, [K, game, opts === undefined ? { n: 4, level: 0, first: 1, speed: 2, sound: false } : opts]);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    return {
      page, name,
      shot: n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) }),
      read: key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), K + key),
      act: id => page.locator(`[data-act="${id}"]:visible`).last().click(),
      mine: () => page.waitForFunction(() => /Your turn|Take a card|won!/.test(document.querySelector('#message')?.textContent)),
      async done() { assert.deepEqual(errors, [], name); await context.close(); },
    };
  }
  // Everything a player taps has to be on screen and not under something else.
  async function reachable(t, selector, min = 30) {
    const bad = await t.page.evaluate(([sel, min]) => [...document.querySelectorAll(sel)].filter(b => b.getClientRects().length).flatMap(b => {
      const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + Math.min(r.width / 2, 14), r.y + r.height / 2);
      const why = r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? 'off screen' : Math.min(r.width, r.height) < min ? `only ${Math.min(r.width, r.height)}px` : !b.contains(hit) ? `covered by ${hit?.className}` : '';
      return why ? [`${b.getAttribute('aria-label') || b.textContent}: ${why}`] : [];
    }), [selector, min]);
    assert.deepEqual(bad, [], t.name);
  }
  // Pairs of things that must never overlap.
  async function apart(t, a, b) {
    const hits = await t.page.evaluate(([a, b]) => {
      const box = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const g = document.createRange(); g.selectNodeContents(e); const r = e.matches('small,strong,p') ? g.getBoundingClientRect() : e.getBoundingClientRect(); return [e.className + e.textContent.trim(), r]; });
      return box(a).flatMap(([n, r]) => box(b).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} over ${m}`));
    }, [a, b]);
    assert.deepEqual(hits, [], t.name);
  }

  // Cards overlap and tilt, so tap the part that shows.
  async function tap(page, selector) {
    const r = await page.locator(selector).first().boundingBox();
    await page.mouse.click(r.x + r.width * .28, r.y + r.height * .4);
  }

  const parts = {
    // From the shelf, through the menus, and back.
    async tour(name) {
      const t = await open(name), { page } = t;
      await page.goto(new URL('../../', base).href);
      await page.locator('.game[data-game="the-line"]').click();
      await page.locator('.deal').waitFor();
      await reachable(t, '.homeheader a,.homeheader button,.choices button'); await t.shot('menu');
      for (const id of ['help', 'stats', 'settings']) {
        await t.act(id);
        if (id === 'help') for (const n of [1, 2]) { await t.shot(`help-${n}`); await page.locator('#panel .mainbtn').click(); }
        await t.shot(id);
        assert.ok(await page.locator('#panel').evaluate(p => p.scrollWidth <= p.clientWidth + 1), 'no sideways scrolling');
        await page.locator('#panel .mainbtn').click();
        assert.equal(await page.locator('#panel[open]').count(), 0);
      }
      for (const n of [3, 5, 6, 4]) { await t.act(`players-${n}`); assert.match(await page.locator('.seatinfo').innerText(), new RegExp(`${n - 1} bots.*${15 - n} cards`)); }
      await page.locator('a.round').click();
      await page.locator('.game.is-recent[data-game="the-line"]').waitFor();
      await t.done();
    },
    // The busiest table: a long line, a full hand and bots sitting out.
    async crowded(name) {
      for (const n of [4, 6]) {
        const rest = [{ 5: 1, 9: 1 }, { 6: 1, 11: 1 }, { 7: 1, 9: 1 }, { 8: 1, 11: 1 }, { 7: 2 }].slice(0, n - 1);
        const hands = [{ 1: 1, 2: 1, 3: 2, 4: 1, 6: 2, 7: 2, 8: 2, 10: 2, 12: 1, 13: 1 }, ...rest];
        const t = await open(name, { game: scene(E, { hands, row: { 2: 1, 3: 1, 4: 3, 5: 2, 7: 1, 8: 2, 9: 4, 10: 1, 12: 2 }, passed: [false, true, false, true] }) });
        await t.act('resume'); await t.shot(`crowded-${n}`);
        await reachable(t, '.bar button,.actions button'); await reachable(t, '.held', 24);
        await apart(t, '.waitmark', '.who small'); await apart(t, '.stack,.side', '.message h2,.message p,.waitmark,.who small'); await apart(t, '.actions button', '.held');
        await t.act('pass'); await t.shot(`crowded-${n}-take`);
        await reachable(t, '.stack', 24);
        await t.done();
      }
    },
    // A whole game by tapping, with a bot choosing for the player.
    async match(name) {
      const t = await open(name, { opts: { n: { phone: 3, small: 6, landscape: 5, narrow: 6, tablet: 5, desktop: 4 }[name], level: 0, first: 1, speed: 2, sound: false } }), { page } = t;
      await t.act('start');
      let sat = false;
      for (let i = 0; ; i++) {
        assert.ok(i < 200, 'the game never ended');
        await page.waitForFunction(k => { const g = JSON.parse(localStorage.getItem(k)), m = document.querySelector('#message').textContent; return !g || /won!/.test(m) || g.p === 0 && g.phase === 'turn' || g.passed[0]; }, K + 'current', { timeout: 20000 });
        const g = await t.read('current');
        if (!g) break;
        if (g.passed[0] && g.phase === 'clear') { await page.waitForTimeout(100); continue; }
        if (g.passed[0]) {
          if (!sat) { sat = true; assert.equal(await page.locator('.held .face').count(), E.total(g.hands[0]), 'your cards stay in view'); assert.match(await page.locator('#actions').innerText(), /out for this line/); await t.shot('out'); }
          const skip = page.locator('[data-act="skip"]:not(:disabled)');
          if (await skip.count()) await skip.click({ timeout: 1000 }).catch(() => {});
          await page.waitForFunction(k => !JSON.parse(localStorage.getItem(k))?.passed[0], K + 'current', { timeout: 20000 });
          continue;
        }
        const a = think(E.observe(g), 2);
        await reachable(t, '.held', 24); await reachable(t, '.actions button');
        if (a.q) {
          await tap(page, `.held[data-r="${a.r}"]`);
          for (let q = g.hands[0][a.r]; q > a.q; q--) await t.act('less');
          assert.equal(await page.locator('.held.selected').count(), a.q);
          if (i === 0) await t.shot('selected');
          await t.act('play');
        } else {
          if (await page.locator('[data-act="pass"]').count()) await t.act('pass');
          await page.locator(`#stack${a.r}`).click();
        }
      }
      await page.locator('#panel[open] .scoreboard').waitFor();
      await t.shot('result'); await reachable(t, '#panel button');
      const s = await t.read('stats'); assert.equal(s.played, 1);
      await t.act('rematch'); await page.locator('.held').first().waitFor(); assert.ok(await t.read('current'));
      await t.done();
    },
  };

  const MIXED = [{ 3: 1, 8: 1, 9: 2, 12: 3, 13: 2 }, { 1: 1, 5: 3, 8: 2 }, { 6: 3, 4: 1, 9: 1, 10: 1 }, { 7: 3, 2: 1, 9: 1, 11: 2 }];
  // Things that used to go wrong.
  const checks = {
    async 'a damaged save or odd settings start fresh'() {
      for (const [game, opts] of [['{"n":4}', '{"n":9,"level":7,"speed":"x"}'], ['nonsense', '[]'], ['7', 'null']]) {
        const t = await open('phone', { game, opts });
        assert.equal(await t.page.locator('[data-act="resume"]').count(), 0);
        await t.act('start'); assert.equal(await t.page.locator('.seat').count(), 3);
        await t.done();
      }
    },
    async 'bots carry on however a dialog closes'() {
      const t = await open('phone', { game: scene(E, { hands: MIXED, row: { 7: 1 }, p: 1 }), opts: { n: 4, level: 0, speed: 0, sound: false } });
      await t.act('resume'); await t.act('help');
      await t.page.evaluate(() => document.querySelector('#panel').close());
      await t.page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).moves > 0, K + 'current');
      await t.done();
    },
    async 'the result still shows after leaving the page at the last moment'() {
      const t = await open('phone', { motion: true, game: scene(E, { hands: [{ 7: 2 }, ...MIXED.slice(1)], row: { 7: 1 } }) }), { page } = t;
      await t.act('resume'); await page.locator('.held').first().click(); await t.act('play');
      const hide = on => page.evaluate(on => { Object.defineProperty(document, 'hidden', { get: () => on, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, on);
      await hide(true); await page.waitForTimeout(1200); assert.equal(await page.locator('#panel[open]').count(), 0); await hide(false);
      await page.locator('#panel[open] .burst').waitFor({ state: 'attached' });
      assert.match(await page.locator('.scoreboard h3').innerText(), /You win!/);
      await t.act('close'); await page.waitForTimeout(1100); assert.equal(await page.locator('#panel[open]').count(), 0, 'and only once');
      assert.equal((await t.read('stats')).wins, 1);
      await t.done();
    },
    async 'a game can be played by keyboard alone'() {
      const t = await open('desktop', { game: scene(E, { hands: MIXED, row: { 7: 1 }, level: 1 }) }), { page } = t;
      const at = () => page.evaluate(() => document.activeElement.dataset.act || document.activeElement.tagName);
      await page.locator('[data-act="resume"]').focus(); await page.keyboard.press('Enter');
      assert.match(await at(), /^rank-/);
      const first = await page.evaluate(() => document.activeElement.dataset.id);
      await page.keyboard.press('ArrowRight'); assert.notEqual(await page.evaluate(() => document.activeElement.dataset.id), first);
      await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); assert.match(await at(), /^rank-/);
      await page.locator('[data-act="play"]').focus(); await page.keyboard.press('Enter');
      await t.mine(); assert.match(await at(), /^(rank|take)-/);
      await page.locator('[data-act="help"]').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
      assert.equal(await at(), 'help');
      await t.done();
    },
    async 'the hand stays put when you pick a card'() {
      const t = await open('phone', { motion: true, game: scene(E, { hands: MIXED, row: { 7: 1 } }) }), { page } = t;
      await t.act('resume');
      const [before, after] = await page.evaluate(async () => {
        const x = () => [...document.querySelectorAll('.held')].map(e => Math.round(e.getBoundingClientRect().x)), before = x();
        document.querySelector('.held[data-r="12"]').click();
        await new Promise(requestAnimationFrame);
        return [before, x()];
      });
      assert.deepEqual(after, before);
      await t.done();
    },
    async 'the device motion setting is followed until the player picks one'() {
      const t = await open('phone', { opts: null }), { page } = t, still = want => page.waitForFunction(w => document.body.classList.contains('still') === w, want);
      await still(true);
      await page.emulateMedia({ reducedMotion: 'no-preference' }); await still(false);
      await t.act('players-5'); await page.reload(); await page.emulateMedia({ reducedMotion: 'reduce' }); await still(true);
      await t.act('settings'); await t.act('reduce'); await still(false); await page.reload(); await still(false);
      await t.done();
    },
    async 'plays, hints and pickups read clearly'() {
      const t = await open('phone', { motion: true, game: scene(E, { hands: MIXED, row: { 7: 1 }, log: [{ p: 3, r: 7, q: 1, line: 1 }] }) }), { page } = t, text = () => page.locator('#message').innerText();
      await t.act('resume');
      assert.equal((await page.locator('#spoken').textContent()).split('Clover').length + (await page.locator('#spoken').textContent()).split('Bruno').length, 3, 'the last move is read once');
      await page.locator('.held[data-r="12"]').first().click(); assert.match(await text(), /Three 12s selected/);
      await t.act('less'); assert.match(await text(), /Two 12s selected/);
      await t.act('hint'); assert.match(await text(), /Suggested/); await t.shot('hint');
      if (await page.locator('[data-act="cancel"]').count()) await t.act('cancel'); else await page.locator('.held.selected').first().click();
      await page.locator('.held[data-r="3"]').click(); await page.locator('.held[data-r="9"]').first().click(); await t.act('play');
      assert.equal(await page.locator('#motion > div').count(), 2, 'both cards fly'); await page.waitForTimeout(150); await t.shot('fly');
      assert.match(JSON.stringify((await t.read('current')).log.at(-1)), /"r":9,"q":2/);
      await t.done();
    },
    async 'a new deal asks before dropping the game'() {
      const t = await open('phone', { game: scene(E, { hands: MIXED, row: { 7: 1 } }) }), { page } = t;
      await t.act('start'); assert.match(await page.locator('#dialog-title').innerText(), /New game\?/);
      await t.act('resume'); assert.equal((await t.read('current')).row[7], 1);
      await t.act('home'); await t.act('start'); await t.act('replace'); assert.equal((await t.read('current')).moves, 0);
      await t.done();
    },
  };

  const only = process.argv[2], names = Object.keys(SIZES), jobs = [];
  for (const [part, run] of Object.entries(parts)) if (!only || only === part) for (const name of names) jobs.push([`${part} ${name}`, () => run(name)]);
  if (!only || only === 'checks') jobs.push(...Object.entries(checks));
  let failed = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; job = jobs.shift();) {
      try { await job[1](); console.log('ok  ', job[0]); } catch (e) { failed++; console.log('FAIL', job[0], '\n', e.stack.split('\n').slice(0, 12).join('\n')); }
    }
  }));
  await browser.close();
  if (failed) process.exitCode = 1;
})();
