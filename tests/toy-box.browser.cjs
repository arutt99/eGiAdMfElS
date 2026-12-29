// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.TOY_BOX_URL || 'http://127.0.0.1:4173/games/toy-box/';
const KEY = 'toy-box.v1';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [844, 390], tablet: [820, 1180], desktop: [1280, 800] };

(async () => {
  const E = await import('../games/toy-box/engine.mjs'), { choose } = await import('../games/toy-box/bot.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'toy-box-qa');
  fs.mkdirSync(out, { recursive: true });
  const saved = (game, more = {}) => JSON.stringify({ game, me: 0, level: 1, log: [], last: -1, speed: 1, motion: false, sound: false, undo: null, ...more });

  async function open(name, options = {}) {
    const [width, height] = SIZES[name];
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', ...options });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    return {
      page, width, height,
      shot: n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) }),
      read: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY),
      async load(text) { await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, text]); await page.reload(); await page.locator('.base').first().waitFor(); },
      async done() { assert.deepEqual(errors, [], name); await context.close(); },
    };
  }
  // Everything a player taps has to be on screen, big enough and not under something else.
  async function reachable(t, selector, min = 24) {
    const bad = await t.page.evaluate(([sel, min]) => [...document.querySelectorAll(sel)].filter(b => b.getClientRects().length).flatMap(b => {
      const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const why = r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? 'off screen' : Math.min(r.width, r.height) < min ? `only ${Math.min(r.width, r.height)}px` : !b.contains(at) ? 'covered' : '';
      return why ? [`${b.getAttribute('aria-label') || b.textContent}: ${why}`] : [];
    }), [selector, min]);
    assert.deepEqual(bad, []);
  }
  // Text must stay inside its own part of the bar.
  const messageFits = t => t.page.evaluate(() => {
    const m = document.querySelector('#message').getBoundingClientRect(), f = document.querySelector('#frame').getBoundingClientRect(), h = document.querySelector('#hand').getBoundingClientRect();
    return m.top >= f.bottom && m.bottom <= h.top + 6;
  });

  // Play a whole game by tapping, with a bot choosing for the player.
  async function playThrough(t, m, me) {
    const { page } = t;
    await t.load(saved(E.deal(m, 0), { me, speed: 30 }));
    for (let i = 0; ; i++) {
      assert.ok(i < 400, 'the game never ended');
      await page.waitForFunction(([k, me]) => { const s = JSON.parse(localStorage.getItem(k)).game; return s.end || s.p === me; }, [KEY, me]);
      const { game } = await t.read();
      if (game.end) break;
      if (i % 6 === 0 && !await page.locator('#popup[open]').count()) { await reachable(t, '.card,.draw:not(:disabled),#bar button:not(:disabled)'); await reachable(t, '.base', 20); assert.ok(await messageFits(t), 'message fits'); }
      const a = choose(game, i % 2), turn = page.waitForFunction(([k, was]) => localStorage.getItem(k) !== was, [KEY, await page.evaluate(k => localStorage.getItem(k), KEY)]);
      if (a.t === 'play') {
        await page.locator(`[data-card="${a.k}"]`).click();
        assert.equal(await page.locator('.base.ok').count(), E.options(game).filter(o => o.t === 'play' && o.k === a.k).length);
        assert.ok(await messageFits(t), 'toy text fits');
        await page.locator(`[data-i="${a.j}"]`).click();
      } else if (a.t === 'draw') await page.locator('.draw').click();
      else if (a.t === 'skip') await page.locator('[data-act="skip"]:visible').last().click();
      else if (a.t === 'pin' || a.t === 'revive') {
        if (!await page.locator('#popup[open]').count()) await page.locator('#bar [data-act="apply"]').click();
        const k = a.t === 'pin' ? a.k : game.bin[me].indexOf(game.bin[me][a.k]);
        await page.locator(`[data-choice="${k}"]`).click();
      } else if (a.t === 'push') { await page.locator(`[data-i="${a.j}"]`).click(); await page.locator(`[data-i="${a.to}"]`).click(); }
      else if (a.t === 'hit' || a.t === 'recall') await page.locator(`[data-i="${a.j}"]`).click();
      else await page.locator('#bar [data-act="apply"]').click();
      await turn;
    }
    await page.locator('#popup[open] .final').waitFor();
    await t.shot(`over-${m}`);
  }

  const names = Object.keys(SIZES);
  const tour = async name => {
    const t = await open(name), { page } = t;
    // From the shelf and back again.
    await page.goto(new URL('../../', base).href);
    await page.locator('.game[data-game="toy-box"]').click();
    await page.locator('#popup[open] .steps').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await reachable(t, '.dialogFoot button'); await t.shot('welcome');
    await page.locator('.dialogFoot [data-act="close"]').click();
    await reachable(t, 'header a,header button,.profile'); await t.shot('table');
    await page.locator('#home').click();
    await page.locator('.game[data-game="toy-box"].is-recent').waitFor(); await t.shot('shelf');
    await page.goBack(); await page.locator('.card').first().waitFor();

    // A new game with every choice changed.
    await page.locator('#terrain').click();
    await page.locator('[data-map="3"]').click(); await page.locator('[data-side="1"]').click();
    await page.locator('[data-level="0"]').click(); await page.locator('[data-first="1"]').click(); await t.shot('new');
    await page.locator('[data-act="start"]').click();
    const g = await t.read();
    assert.deepEqual([g.game.m, g.me, g.level, g.game.p], [3, 1, 0, 1]);
    assert.equal(await page.locator('#seat0.team1').count(), 1);

    // Hint, then undo a draw.
    await page.locator('[data-act="hint"]').click();
    await page.locator('.hint').first().waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.draw').click();
    await page.locator('[data-act="undo"]:not(:disabled)').click();
    assert.equal((await t.read()).game.turn, 1);
    for (const a of ['history', 'help', 'menu']) {
      const b = page.locator(`[data-act="${a}"]:visible`).first();
      await b.click(); await page.locator('#popup[open]').waitFor(); await page.locator('.dialogHead [data-act="close"]').click();
    }
    await t.done();
  };
  // Eight boards over five sizes, each seat in turn.
  const match = async (m) => { const t = await open(names[m % 5]); await t.page.goto(base); await playThrough(t, m, m & 1); await t.done(); };

  const checks = async () => {
    const t = await open('phone'), { page } = t;
    await page.goto(base);
    const hands = (s, a, b) => ({ ...s, h: [a, b] });
    const on = (s, put) => { s.st = s.st.map((v, i) => put[i] || v); return s; };
    const fill = s => { // Give the reserves whatever is left, so the save is a legal deal.
      for (const p of [0, 1]) { const used = [...s.st.flat().filter(v => v >> 3 === p), ...s.h[p], ...s.bin[p]].length; s.d[p] = Array.from({ length: 20 - used }, (_, i) => i % 8); }
      return s;
    };
    // Scout on an ordinary special base is refused for its number, not for a missing route.
    let s = fill(on(hands(E.deal(0, 0), [4], [1, 2]), { 13: [8 + 6] }));
    await t.load(saved(s));
    await page.locator('[data-card="0"]').click(); await page.locator('[data-i="13"]').click();
    assert.match(await page.locator('#toast').innerText(), /higher rank/);

    // Shortcuts: browser ones are left alone, ours work, and focus survives a redraw.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+d'); assert.equal((await t.read()).game.turn, 9 - 8);
    await page.locator('[data-card="0"]').focus(); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.card), '0');
    assert.equal(await page.locator('.card.pick').count(), 1);
    await page.keyboard.press('Escape'); await page.keyboard.press('d');
    assert.equal((await t.read()).game.turn, 2);

    // The bot waits while a dialog is open and carries on however it is closed.
    await page.locator('[data-act="menu"]').click(); await page.waitForTimeout(1400);
    assert.equal((await t.read()).game.turn, 2);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    assert.equal(await page.locator('#popup[open]').count(), 0);
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).game.turn > 2, KEY);

    // A damaged save starts over instead of breaking, and settings are kept.
    await t.load(saved({ ...s, st: [] }, { speed: 2.5 }));
    const again = await t.read();
    assert.ok(E.validSave(again.game)); assert.equal(again.speed, 2.5);
    await t.done();
  };

  // With animations on, a toy Bolt takes back or knocks out must fly to its owner's side.
  const flights = async () => {
    const t = await open('phone', { reducedMotion: 'no-preference' }), { page } = t;
    // Bolt could choose to skip the power, so answer for it.
    await page.addInitScript(() => { window.Worker = class { postMessage({ id, game }) { setTimeout(() => this.onmessage({ data: { id, move: { t: game.q[0].type, j: 0 } } })); } }; });
    await page.goto(base);
    for (const [q, on, side] of [['recall', 8 + 3, 1], ['hit', 3, 0]]) {
      const s = E.deal(0, 1);
      s.h = [[1, 2], [1]]; s.st[5] = [8 + 3]; s.st[0] = [on]; s.q = [{ type: q, i: 5, n: 1 }];
      for (const p of [0, 1]) s.d[p] = Array(20 - s.h[p].length - s.st.flat().filter(v => v >> 3 === p).length).fill(6);
      await t.load(saved(s, { motion: true }));
      const end = await page.evaluate(() => new Promise((done, fail) => { setTimeout(() => fail(new Error('nothing flew')), 6000); new MutationObserver((_, o) => {
        const f = document.querySelector('.flying'); if (!f) return; o.disconnect();
        requestAnimationFrame(() => { const a = f.getAnimations()[0]; a.pause(); a.currentTime = a.effect.getComputedTiming().duration - .01; const r = f.getBoundingClientRect(); a.finish(); done([r.x + r.width / 2, r.y + r.height / 2]); });
      }).observe(document.body, { childList: true }); }));
      const seat = await page.locator(`#seat${side}`).boundingBox();
      assert.ok(end[0] > seat.x && end[0] < seat.x + seat.width && end[1] > seat.y - 9 && end[1] < seat.y + seat.height + 9, `${q} lands at ${end}`);
    }
    await t.done();
  };

  // Without a worker the bot still answers.
  const noWorker = async () => {
    const t = await open('phone'), { page } = t;
    await page.addInitScript(() => { window.Worker = class { constructor() { throw new Error('blocked'); } }; });
    await page.goto(base); await t.load(saved(E.deal(0, 1), { level: 2 }));
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).game.p === 0, KEY);
    await t.done();
  };

  const only = process.argv[2]; // tour, match or checks
  if (!only || only === 'tour') await Promise.all(names.map(tour));
  if (!only || only === 'match') for (const four of [[0, 1, 2, 3], [4, 5, 6, 7]]) await Promise.all(four.map(match));
  if (!only || only === 'checks') await Promise.all([checks(), flights(), noWorker()]);
  await browser.close();
  console.log('Toy Box browser checks passed');
})().catch(e => { console.error(e); process.exit(1); });
