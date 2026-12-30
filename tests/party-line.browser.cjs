// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Serve the repository root at port 4173 first, or set PARTY_LINE_URL.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.PARTY_LINE_URL || 'http://127.0.0.1:4173/games/party-line/';
const K = 'party-line.v1:';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [667, 331], short: [1024, 552], tablet: [820, 1180], desktop: [1366, 768] };
const MORE = [[360, 640], [375, 667], [390, 664], [390, 763], [412, 732], [430, 932], [568, 320], [599, 601], [600, 601], [599, 900], [700, 700], [768, 1024], [844, 390], [932, 430], [999, 859], [999, 960], [1000, 601], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440]];

(async () => {
  const E = await import('../games/party-line/engine.mjs'), { choose } = await import('../games/party-line/bot.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'party-line-qa');
  fs.mkdirSync(out, { recursive: true });

  // A match some way in. It stops on your turn unless `steps` is given.
  function midway(players, { deals = 2, plays = 3, steps = players * plays, index = 0 } = {}) {
    let state = E.newDeal({ players, deals, level: 1 });
    const run = until => { while (state.step < until) { const { id, slot } = choose(state, 1); E.play(state, id, slot); } };
    if (index) { run(6 * players); state = E.newDeal(state.options, 1, state.completed); }
    run(index ? steps - 1 : steps);
    assert.ok(E.intact(state));
    return state;
  }

  async function open(size, { match, settings = {}, motion = false } = {}) {
    const [width, height] = SIZES[size] || size;
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion ? 'no-preference' : 'reduce' });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.addInitScript(([K, match, settings]) => {
      if (sessionStorage.getItem('ready')) return;
      sessionStorage.setItem('ready', '1');
      if (settings) localStorage.setItem(K + 'settings', typeof settings === 'string' ? settings : JSON.stringify(settings));
      if (match) localStorage.setItem(K + 'match', typeof match === 'string' ? match : JSON.stringify(match));
    }, [K, match, settings && typeof settings === 'object' ? { players: 4, deals: 2, level: 1, speed: 2, sound: false, met: true, ...settings } : settings]);
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    return {
      page, name: String(size),
      shot: n => page.screenshot({ path: path.join(out, `${String(size).replace(',', 'x')}-${n}.png`) }),
      read: key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), K + key),
      mine: () => page.locator('#hint:enabled').waitFor(),
      text: s => page.locator(s).innerText(),
      async done() { assert.deepEqual(errors, [], String(size)); await context.close(); },
    };
  }

  // Everything on the table is inside the window, nothing covers a button, and no text is cut off or overlapping.
  const table = async t => assert.deepEqual(await t.page.evaluate(() => {
    const bad = [], root = document.scrollingElement, name = e => e.id || e.dataset.slot || e.className;
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) bad.push('the page scrolls');
    for (const e of document.querySelectorAll('.bar a, button, .message, .status > span, .box, .hand-panel, .cloth, .zone-head, .link-rule')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest('dialog')) continue;
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) bad.push(name(e) + ' is off the screen');
      if (e.matches('a, button') && !e.closest('.activity')) {
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!e.contains(hit)) bad.push(`${name(e)} is under ${hit && name(hit)}`);
        if (r.width < 32 || r.height < 28) bad.push(`${name(e)} is only ${Math.round(r.width)} by ${Math.round(r.height)}`);
      }
      if (e.matches('.seat, .button, .message') && e.scrollWidth > e.clientWidth + 1) bad.push(name(e) + ' cuts off its text');
    }
    const box = s => document.querySelector(s).getBoundingClientRect(), panel = box('.hand-panel');
    if (box('.message').bottom > panel.bottom) bad.push('the message leaves its panel');
    if (box('.line').bottom > panel.top) bad.push('the line runs into the hand');
    if (box('.seat').bottom > box('.line').top) bad.push('the players run into the line');
    return bad;
  }), [], t.name);

  const parts = {
    // From the shelf, through every dialog, and back.
    async tour(size) {
      const t = await open(size, { match: midway(5) }), { page } = t;
      await page.goto(new URL('../../', base).href);
      await page.locator('.game[data-game="party-line"]').click();
      await t.mine();
      for (const [button, title] of [['#help', 'How to play'], ['#settings', 'Settings'], ['#setup', 'New match'], ['#your-pile', 'Your collection'], ['#seat-2', 'Sol’s collection'], ['#scores', 'Scores']]) {
        if (!await page.locator(button).isVisible()) { assert.ok(await page.locator('#scoreboard').isVisible(), 'scores are always one tap away'); continue; }
        await page.locator(button).click();
        assert.equal(await t.text('#modal-title'), title);
        assert.ok(await page.locator('#modal').evaluate(d => { const r = d.getBoundingClientRect(); return d.scrollWidth <= d.clientWidth && r.top >= 0 && r.bottom <= innerHeight; }), `${title} fits`);
        await page.waitForTimeout(60); await t.shot(title.replaceAll(' ', '-').toLowerCase());
        await page.locator('#modal .tool').click();
        assert.equal(await page.locator('#modal[open]').count(), 0);
      }
      await page.locator('#shelf').click();
      await page.locator('.game.is-recent[data-game="party-line"]').waitFor();
      await t.done();
    },
    // A whole match by tapping, with a bot choosing for the player.
    async match(size) {
      const players = { phone: 5, small: 4, landscape: 5, short: 3, tablet: 2, desktop: 5 }[size];
      const t = await open(size, { settings: { players } }), { page } = t;
      for (let index = 0; index < 2; index++) {
        for (let turn = 0; turn < 6; turn++) {
          await t.mine();
          const before = await t.read('match'), move = choose(before, 1), player = before.players[0];
          await page.locator(`[data-card="${move.id}"]`).click();
          await page.locator(`[data-slot="${move.slot}"]`).click();
          await table(t);
          const result = E.outcome(before.line, move.id, move.slot), gain = E.scoreWith(player, result).score - E.scoreOf(player).score;
          assert.equal(await t.text('#move-title'), `+${gain} point${gain === 1 ? '' : 's'}`);
          assert.equal(await page.locator('.slot.link').count(), result.neighbors.length);
          if (turn === 4) await t.shot(`deal-${index + 1}`);
          await page.locator('#play').click();
          await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).players[0].turns === n, [K + 'match', turn + 1]);
          assert.equal(E.scoreOf((await t.read('match')).players[0]).score, E.scoreOf(player).score + gain, 'the preview was right');
        }
        await page.locator('.standings').waitFor();
        const state = await t.read('match');
        assert.ok(E.intact(state));
        assert.deepEqual((await page.locator('.standings tbody td:last-child').allInnerTexts()).map(Number), E.standings(state).map(row => row.total));
        const columns = await page.locator('.breakdown tbody tr').evaluateAll(rows => rows.map(row => [...row.querySelectorAll('td')].map(cell => Number(cell.textContent))));
        assert.deepEqual(E.standings(state).map((_, i) => columns.reduce((sum, row) => sum + row[i], 0)), E.standings(state).map(({ seat }) => state.completed[index][seat].score), 'the breakdown adds up');
        await t.shot(`results-${index + 1}`);
        await page.locator('[data-next]').click();
      }
      const fresh = await t.read('match');
      assert.equal(fresh.index, 0); assert.equal(fresh.completed.length, 0);
      await t.done();
    },
  };

  const checks = {
    async 'the table fits every window'() {
      for (const players of [5, 2]) {
        const t = await open('phone', { match: midway(players) }), { page } = t;
        await page.locator('#hint').click();
        for (const size of [...Object.values(SIZES), ...MORE]) {
          await page.setViewportSize({ width: size[0], height: size[1] });
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
          t.name = `${players} players at ${size.join('x')}`;
          await table(t);
        }
        await t.done();
      }
    },
    async 'the first visit opens the rules, once'() {
      const t = await open('phone', { settings: null }), { page } = t;
      assert.equal(await t.text('#modal-title'), 'How to play');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#modal[open]').count(), 0, 'the main button has the focus, not Close');
      await page.reload(); await t.mine();
      assert.equal(await page.locator('#modal[open]').count(), 0);
      await t.done();
    },
    async 'a damaged save or odd settings start fresh'() {
      const broken = midway(4); broken.line[0] = broken.line[1];
      for (const [match, settings] of [['{"version":1}', '{"players":9,"speed":"x","met":true}'], ['nonsense', '[]'], [broken, {}]]) {
        const t = await open('phone', { match, settings });
        await t.page.keyboard.press('Escape'); await t.mine();
        assert.ok(E.intact(await t.read('match'))); assert.equal((await t.read('match')).step, 0);
        assert.equal(await t.page.locator('.seat').count(), 3);
        await t.done();
      }
    },
    async 'Enter on a card or slot chooses it instead of playing the last choice'() {
      const t = await open('desktop', { match: midway(4) }), { page } = t, step = async () => (await t.read('match')).step, start = await step();
      await page.keyboard.press('1');
      await page.locator('[data-slot="1"]').focus(); await page.keyboard.press('Enter');
      await page.locator('[data-slot="4"]').focus(); await page.keyboard.press('Enter');
      assert.equal(await step(), start, 'nothing was played');
      assert.equal(await page.locator('.slot.take').getAttribute('data-slot'), '4');
      await page.locator('.hand-card').nth(2).focus(); await page.keyboard.press('Enter');
      assert.equal(await step(), start); assert.equal(await page.locator('.hand-card').nth(2).getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
      assert.ok(await step() > start); assert.equal((await t.read('match')).history.find(entry => entry.seat === 0).slot, 5);
      await t.mine();
      assert.ok(await page.evaluate(() => document.activeElement.matches('.hand-card')), 'the keyboard is back on the hand');
      await page.locator('#hint').focus(); await page.keyboard.press('Enter'); assert.match(await t.text('#move-title'), /^Hint/);
      const hinted = await step(); await page.keyboard.press('Enter'); assert.ok(await step() > hinted, 'Enter plays the hint');
      await t.done();
    },
    async 'a slot can be chosen before a card'() {
      const t = await open('phone', { match: midway(3) }), { page } = t;
      await page.locator('[data-slot="3"]').click(); assert.match(await t.text('#move-title'), /^Take /); assert.ok(await page.locator('#play').isDisabled());
      await page.locator('.hand-card').first().click(); assert.match(await t.text('#move-title'), /^\+\d/);
      await page.locator('#clear').click(); assert.equal(await page.locator('.take, .selected').count(), 0);
      await t.done();
    },
    async 'less motion still shows what each bot takes'() {
      const t = await open('phone', { match: midway(3), settings: { speed: 0 } }), { page } = t;
      await page.evaluate(() => { window.flights = 0; new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.className === 'flight') window.flights++; }))).observe(document.body, { childList: true }); });
      await page.locator('#hint').click(); await page.locator('#play').click();
      await page.locator('.bot-take').waitFor(); assert.match(await t.text('#move-title'), /^(Mira|Sol) played /);
      await t.mine(); assert.equal(await page.evaluate(() => window.flights), 0);
      assert.ok(await page.locator('.laid').count() > 0, 'the cards just played are marked');
      await t.done();
    },
    async 'card speed and sound change without a new match'() {
      const t = await open('phone', { match: midway(4) }), { page } = t, before = await t.read('match');
      await page.locator('#settings').click();
      await page.locator('label', { hasText: 'Fast' }).click(); await page.locator('label', { hasText: 'On' }).click();
      await page.locator('#modal .primary').click();
      assert.deepEqual(await t.read('match'), before);
      const saved = await t.read('settings'); assert.equal(saved.speed, 1); assert.equal(saved.sound, true);
      await t.done();
    },
    async 'cards in motion land where they should'() {
      const t = await open('desktop', { match: midway(4), motion: true, settings: { speed: 0 } }), { page } = t;
      await page.locator('#hint').click(); await page.locator('#play').click(); await page.waitForTimeout(220); await t.shot('motion-you');
      await page.locator('.bot-take').waitFor(); await page.waitForTimeout(750); await t.shot('motion-bot');
      await page.waitForFunction(() => !document.querySelector('#hint').disabled, null, { timeout: 20000 });
      assert.equal(await page.locator('.flight').count(), 0);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.slot, .hand-card')].filter(e => e.style.visibility).length), 0, 'no card stays hidden');
      const state = await t.read('match');
      assert.deepEqual(await page.locator('.slot .rank').allInnerTexts(), state.line.map(id => String(E.rankOf(id))));
      await t.done();
    },
    async 'a new match in the middle of a move is clean'() {
      const t = await open('desktop', { match: midway(4), motion: true, settings: { speed: 0 } }), { page } = t;
      await page.locator('#hint').click(); await page.locator('#play').click(); await page.waitForTimeout(150);
      await page.locator('#setup').click(); await page.locator('label', { hasText: '1 bot' }).first().click(); await page.locator('#modal .primary').click();
      await page.waitForTimeout(1500);
      const state = await t.read('match'); assert.equal(state.step, 0); assert.equal(state.players.length, 2);
      assert.equal(await page.locator('.flight, .points').count(), 0); assert.deepEqual(await page.locator('.slot .rank').allInnerTexts(), state.line.map(id => String(E.rankOf(id))));
      await t.mine(); await t.done();
    },
    async 'leaving in the middle of a move loses nothing'() {
      const t = await open('phone', { match: midway(4, { steps: 20 }), motion: true, settings: { speed: 0 } }), { page } = t;
      await page.locator('#hint').click(); await page.locator('#play').click(); await page.waitForTimeout(100);
      const saved = await t.read('match'); assert.equal(saved.step, 21);
      await page.reload(); assert.equal(await page.locator('.seat.active').getAttribute('id'), 'seat-1');
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).step > 21, K + 'match'); // The bots carry on.
      await t.done();
    },
    async 'results wait for an open dialog and come back after a reload'() {
      const t = await open('phone', { match: midway(2, { deals: 1, steps: 10 }) }), { page } = t;
      await page.locator('#hint').click(); await page.locator('#play').click(); await page.locator('#your-pile').click();
      await page.waitForTimeout(500); assert.equal((await t.read('match')).step, 11, 'the bot waits while a dialog is open');
      await page.keyboard.press('Escape'); await page.locator('.standings').waitFor();
      await page.reload(); await page.locator('.standings').waitFor();
      await page.locator('#modal .quiet').click(); assert.equal(await t.text('#play'), 'Results'); await page.locator('#play').click(); await page.locator('.standings').waitFor();
      await t.done();
    },
    async 'a tie names and highlights every winner'() {
      const state = midway(3, { deals: 1, steps: 18 }), done = state.completed[0];
      done[0] = done[1] = structuredClone(done.reduce((a, b) => a.score > b.score ? a : b));
      done[2] = E.tally([3, 3, 1, 1, 1], 0, 0);
      const t = await open('phone', { match: state });
      assert.equal(await t.text('#modal-title'), 'You and Mira tie for first');
      assert.equal(await t.page.locator('.standings .first').count(), 2);
      assert.deepEqual(await t.page.locator('.standings td:first-child').allInnerTexts(), ['1', '1', '3']);
      await t.done();
    },
  };

  const [only, which] = process.argv.slice(2), jobs = [];
  for (const [part, run] of Object.entries(parts)) if (!only || only === part) for (const size of Object.keys(SIZES)) if (!which || which === size) jobs.push([`${part} ${size}`, () => run(size)]);
  if (!only || only === 'checks') jobs.push(...Object.entries(checks).filter(([name]) => !which || name.includes(which)));
  let failed = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; job = jobs.shift();) {
      try { await job[1](); console.log('ok  ', job[0]); } catch (e) { failed++; console.log('FAIL', job[0], '\n', e.stack.split('\n').slice(0, 14).join('\n')); }
    }
  }));
  await browser.close();
  if (failed) process.exitCode = 1;
})();
