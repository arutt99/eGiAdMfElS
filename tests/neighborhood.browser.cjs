// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Each session below has its own browser storage, so they all run at the same time.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.NEIGHBORHOOD_URL || 'http://127.0.0.1:4173/games/neighborhood/';
const PHONE = { width: 844, height: 390 };
const KEY = 'neighborhood.v1';

(async () => {
  const G = await import('../games/neighborhood/engine.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  fs.mkdirSync(path.join('tmp', 'neighborhood-qa'), { recursive: true });

  async function session({ init, ...options } = {}) {
    const context = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true, reducedMotion: 'reduce', ...options });
    if (init) await context.addInitScript(init);
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(base); await page.locator('.home').waitFor();
    const at = a => page.locator(`[data-a="${a}"]`);
    const t = {
      context, page, errors, at,
      read: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY),
      shot: name => page.screenshot({ path: path.join('tmp', 'neighborhood-qa', `${name}.png`) }),
      sheet: title => page.locator('.sheet h2', { hasText: title }).waitFor(),
      // The page saves itself on the way out, so set storage after it has gone.
      async load(save, resume = true) {
        await page.goto('about:blank'); await page.goto(new URL('assets/fonts/OFL.txt', base).href);
        await page.evaluate(([k, s]) => localStorage.setItem(k, typeof s === 'string' ? s : JSON.stringify(s)), [KEY, save]);
        await page.goto(base); await page.locator('.home').waitFor();
        if (resume) { await at('resume').click(); await page.locator('.game,.handoff').waitFor(); }
      },
      async begin(mode, picks = []) {
        await at(`setup ${mode}`).click(); for (const p of picks) await at(`set ${p}`).click();
        await at('start').click(); await t.sheet('How a turn works'); await at('understood').click();
      },
      // One whole turn through the controls a player sees, claiming any plan that is ready.
      async turn(n) {
        for (let i = 0; i < 25; i++) {
          if (await page.locator('.results').count()) return false;
          if (await page.locator('.sheet').count()) {
            if (await at('close').count()) { await at('close').first().click(); continue; }
          }
          if (await at('reveal').count()) { await at('reveal').click(); continue; }
          const next = await page.evaluate(n => {
            const free = q => [...document.querySelectorAll(`#app ${q}`)].filter(e => !e.disabled), any = a => a[(n * 7 + a.length * 3) % a.length]?.dataset.a;
            return any(free('.gap')) || any(free('.legal .tile')) || any(free('.upgradeGrid .pick')) || any(free('.foot .gold')) || any(free('.foot .primary')) || any(free('.act.can')) || any(free('.num')) || any(free('.card')) || null;
          }, n + i);
          assert.ok(next, 'there is always something to press');
          await page.locator(`#app [data-a="${next}"]`).first().click();
          if (next.startsWith('plans')) {
            await page.locator('.sheet').waitFor(); await page.locator('[data-a^="claim"]').click(); t.claims = (t.claims || 0) + 1;
          } else if (next === 'finish') return true;
          else if (next.startsWith('lot') && await page.locator('.sheet .inside > button').count()) await page.locator('.sheet .inside > button').first().click();
        }
        throw new Error('the turn never ended');
      },
      async playOut() { let n = 0; while (await t.turn(n)) assert.ok(++n < 400, 'the game never ends'); await page.locator('.results').waitFor(); },
      // One screen, nothing scrolls, every control can be reached and no label is cut off.
      async fits(label) {
        const problems = await page.evaluate(() => {
          const out = [], app = document.getElementById('app'), a = app.getBoundingClientRect();
          if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
          if (app.scrollHeight > app.clientHeight + 1) out.push(`scrolls: ${app.scrollHeight} > ${app.clientHeight}`);
          for (const e of app.querySelectorAll('button,.shelf')) {
            const r = e.getBoundingClientRect(); if (!r.width) continue; // the zoom buttons are for small phones only
            if (r.left < a.left - 2 || r.right > a.right + 2 || r.top < a.top - 2 || r.bottom > a.bottom + 2) out.push(`off screen: ${e.className} ${e.dataset.a}`);
          }
          for (const e of app.querySelectorAll('.divider,.guide h3,.guide p,.foot button,.scoreBadge b,.caption,.upcoming span:not(.pic),.chip,.ticket small,.ticket strong,.peer b,.sign b,.pick,.mini,.steps b,.pad small,.estate span,footer button')) if (e.scrollWidth > e.clientWidth + 1) out.push(`cut off: ${e.textContent}`);
          for (const e of app.querySelectorAll('.ticket strong,.ticket small,.ticket b,.chip u,.chip span')) { // Every goal number shows in full, clear of its neighbors.
            const box = e.closest('.ticket,.chip').getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(e); const r = range.getBoundingClientRect();
            if (r.left < box.left - 1 || r.right > box.right + 1) out.push(`ticket cut off: ${e.textContent}`);
          }
          for (const e of document.querySelectorAll('.pad i,.pad .total,.pad .sum b')) { // Pen marks may spill over a box on the score pad, but its number may not.
            const box = e.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(e); const r = range.getBoundingClientRect();
            if (r.width && (r.left < box.left - 1.5 || r.right > box.right + 1.5)) out.push(`score pad cut off: ${e.parentNode.parentNode.className} ${e.textContent}`);
          }
          for (const e of document.querySelectorAll('.pad .sec')) { const n = e.nextElementSibling; if (n && e.querySelector('.panel').getBoundingClientRect().right > n.getBoundingClientRect().left - 4) out.push(`score pad columns touch: ${e.className}`); }
          for (const e of app.querySelectorAll('.goal')) if (e.lastElementChild.getBoundingClientRect().right > e.nextElementSibling.getBoundingClientRect().left) out.push(`ticket label overlaps: ${e.textContent}`);
          if (app.querySelector('.rail') && app.querySelector('.rail').getBoundingClientRect().width > app.querySelector('.board').getBoundingClientRect().width * .58) out.push('the side panel crowds the board');
          for (const e of app.querySelectorAll('.turn *')) { const r = e.getBoundingClientRect(), p = e.closest('.turn').getBoundingClientRect(); if (r.height && r.bottom > p.bottom + 1) { out.push(`turn panel overflows: ${e.className} ${e.textContent.slice(0, 20)}`); break; } }
          for (const e of document.querySelectorAll('.street')) for (const s of e.querySelectorAll('.sign > b,.parks')) for (const n of e.querySelectorAll('.house.built text')) { // Signs may cross a roof but never a number.
            const a = s.getBoundingClientRect(), b = n.getBoundingClientRect(); if (a.left < b.right && b.left < a.right && a.bottom > b.top + b.height * .3) out.push(`sign over house ${n.textContent}`);
          }
          const lots = [...app.querySelectorAll('.lots')].map(e => e.getBoundingClientRect().height); if (lots.some(v => v < 54)) out.push(`streets squeezed: ${lots}`);
          return out;
        });
        assert.deepEqual(problems, [], label);
      },
      async done() { assert.deepEqual(errors, []); await context.close(); },
    };
    return t;
  }

  // Bots play a game up to the wanted moment, so layouts are checked on real, busy boards.
  function scene(mode, round, want, options = {}) {
    for (let tries = 0; tries < 80; tries++) {
      const g = G.newGame({ mode: 'pass', layout: 0, variant: 0, level: 3, skill: 1, names: ['Ada', 'Dot', 'Lou'], ...options }); g.before = G.copy(g.players);
      while (!g.over && g.round < round) { G.commit(g, G.playBot(g, 2)); g.pass = false; }
      if (g.over) continue;
      if (mode === 'bots') { g.mode = 'bots'; g.players.forEach((b, i) => { b.bot = i > 0; }); }
      g.before = G.copy(g.players);
      const queue = [G.draft(g)];
      for (let n = 0; n < 600 && queue.length; n++) {
        const x = queue.shift(); if (want(g, x)) return { g, d: x, seen: { solo: true, bots: true, pass: true } };
        const go = (...a) => { const y = G.copy(x); if (G.step(g, y, ...a)) queue.push(y); };
        if (x.stage === 'number') [0, 1, 2].forEach(i => go('number', i));
        if (x.stage === 'build') G.sites(x.b, G.number(g, x)).slice(0, 5).forEach(s => go('lot', ...s));
        if (x.stage === 'effect') G.effects(x.b, G.action(g, x)).slice(0, 5).forEach(e => go('effect', ...e));
      }
    }
    throw new Error('scene not found');
  }
  const stage = (name, a) => (g, d) => d.stage === name && (a == null || G.action(g, d) === a);
  const ready = (g, d) => d.stage === 'review' && d.b.claims.some((c, i) => !c && G.solution(d.b, g.plans[i]));

  async function solo() {
    const t = await session(), { page, at } = t;
    assert.equal(await page.locator('.shelf').evaluate(a => a.href), new URL('../../', base).href);
    await t.begin('solo', ['level 5']); await t.turn(0);
    await at('close').first().click({ timeout: 300 }).catch(() => {}); // Council news, if any
    await page.reload(); assert.match(await page.locator('.divider').innerText(), /ROUND 2/i);
    await at('resume').click(); await page.locator('.game').waitFor(); assert.equal((await t.read()).g.round, 2);
    await t.playOut(); await t.shot('solo-over');
    const s = await t.read(); assert.equal(s.records.length, 1); assert.equal(s.records[0].score, G.score(s.g, s.g.players[0]).total);
    assert.equal(+await page.locator('#final').innerText(), G.standings(s.g)[0].total);
    await at('again').click(); await page.locator('.game').waitFor(); assert.equal((await t.read()).g.level, 5, 'play again keeps the setup');
    await t.done();
  }
  async function bots() {
    const t = await session({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, reducedMotion: 'no-preference' }), { page, at } = t;
    await t.begin('bots', ['count 4', 'skill 2', 'variant 2']); await t.playOut();
    const s = await t.read(); assert.equal(s.g.players.length, 4); assert.equal(await page.locator('.record').count(), 4);
    await page.waitForTimeout(1200); assert.equal(+await page.locator('#final').innerText(), G.standings(s.g)[0].total, 'the count-up lands on the score');
    await t.shot('bots-over'); await at('history').click(); await t.sheet('Around the block'); await at('close').click();
    await at('home').click(); await at('records').click(); await page.locator('.bigStat').waitFor(); assert.equal(await page.locator('.bigStat b').innerText(), String(s.records[0].score));
    await t.done();
  }
  // Every game is drawn on the same printed sheet, also after one that was played on Blueprint.
  async function printed() {
    const t = await session(), { page, at } = t, map = () => page.evaluate(() => [...document.querySelectorAll('.map .street')].map(s => {
      const lots = [...s.querySelectorAll('.yard')];
      return { lots: lots.length, pools: lots.flatMap((y, i) => y.querySelector('.back.pool') ? [i + 1] : []), parks: [...s.querySelectorAll('.parks em')].map(e => +e.textContent) };
    }));
    const sheet = [{ lots: 10, pools: [3, 7, 8], parks: [0, 2, 4, 10] }, { lots: 11, pools: [1, 4, 8], parks: [0, 2, 4, 6, 14] }, { lots: 12, pools: [2, 7, 11], parks: [0, 2, 4, 6, 8, 18] }];
    const old = scene('bots', 6, stage('number'), { layout: 1 }); old.prefs = { layout: 1, count: 3 }; old.seen = { solo: true, bots: true, pass: true };
    await t.load(old); assert.deepEqual((await map()).map(s => s.lots), [8, 12, 13], 'a game saved on Blueprint can still be finished');
    await at('pause').click(); await at('home').click(); await at('new').click(); assert.equal(await page.locator('[data-a^="set layout"]').count(), 0, 'there is no other sheet to choose');
    await at('start').click(); await at('replace').click(); await page.locator('.game').waitFor(); assert.deepEqual(await map(), sheet);
    for (const mode of ['solo', 'bots', 'pass']) for (const variant of [0, 1, 2]) {
      await t.load({ prefs: { layout: 1 }, seen: old.seen }, false); await at(`setup ${mode}`).click(); await at(`set variant ${variant}`).click(); await at('start').click();
      if (mode === 'pass') await at('reveal').click({ timeout: 500 }).catch(() => {});
      await page.locator('.game').waitFor(); assert.deepEqual(await map(), sheet, `${mode}, plans ${variant}`);
    }
    await t.done();
  }
  async function pass() {
    const t = await session(), { page, at } = t;
    await at('setup pass').click(); await page.fill('[data-name="0"]', '<b>Ada</b>'); await page.fill('[data-name="1"]', 'Lou'); await at('set variant 1').click();
    assert.equal(await page.inputValue('[data-name="0"]'), '<b>Ada</b>', 'names survive other choices'); await at('start').click(); await at('understood').click();
    await t.turn(0); await page.locator('.handoff h2', { hasText: 'Pass to Lou' }).waitFor(); assert.equal(await page.locator('.yard').count(), 0, 'the board is hidden');
    await t.playOut(); const s = await t.read(); assert.equal(s.g.players[0].name, '<b>Ada</b>'); assert.equal(await page.locator('.results b b').count(), 0, 'names are escaped');
    await t.done();
  }

  async function controls() {
    const t = await session(), { page, at } = t;
    await t.load(scene('bots', 16, ready)); await t.shot('plan-ready');
    // ending with a plan ready asks first; claiming adds its reward to the score
    const plan = await page.locator('.foot .gold').getAttribute('data-a'), i = +plan.split(' ')[1], score = async () => +await page.locator('.scoreBadge b').innerText(), before = await score();
    await at('finish').click(); await t.sheet('Leave plans unclaimed?'); await page.keyboard.press('Escape');
    await page.locator(`.foot [data-a="${plan}"]`).click(); await at(`claim ${i}`).click(); const s = await t.read();
    assert.ok(s.d.b.claims[i] > 0); assert.equal(await score(), before + s.d.b.claims[i]); assert.equal(await page.locator('.chip.stamp').count(), s.d.b.claims.filter(Boolean).length); assert.ok(await page.locator('.seal').count());
    await at('undo').click(); assert.equal(await score(), before); assert.equal((await t.read()).d.b.claims[i], 0);
    // every sheet opens and closes, by button, Escape and backdrop; the guide reopens where it was
    await page.setViewportSize({ width: 667, height: 375 }); await at('zoom 1').click(); await t.sheet('Cedar Drive'); await page.keyboard.press('Escape'); await page.setViewportSize(PHONE);
    await at('history').click(); await t.sheet('Around the block'); await at('score 1').click(); await page.locator('.ledger').waitFor(); await t.fits('small boards on the score sheet'); await at('close').first().click(); await t.sheet('Around the block'); await page.keyboard.press('Escape');
    await at('pause').click(); await page.locator('.sheet [data-a="guide"]').click(); await page.locator('summary').first().click(); assert.equal(await page.locator('details').count(), 6);
    await page.keyboard.press('Escape'); await t.sheet('Game paused'); await page.mouse.click(20, 200); assert.equal(await page.locator('.sheet').count(), 0);
    await at('pause').click(); await page.locator('.sheet [data-a="sound"]').click(); assert.equal((await t.read()).sound, false);
    await at('home').click(); await at('new').click(); await at('start').click(); await t.sheet('Start fresh?'); await page.locator('.sheet .plain').click(); await t.sheet('New game'); assert.equal((await t.read()).g.round, 16, 'nothing is replaced without a yes');
    await at('start').click(); await at('replace').click(); await page.locator('.game').waitFor(); assert.equal((await t.read()).g.round, 1);
    await t.done();
  }
  async function keyboard() {
    const t = await session({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 } }), { page } = t, on = () => page.evaluate(() => document.activeElement?.dataset.a || document.activeElement?.className);
    const tabTo = async test => { for (let i = 0; i < 90; i++) { await page.keyboard.press('Tab'); if (test(await on() || '')) return; } throw new Error('not reachable by Tab'); };
    await tabTo(a => a === 'setup bots'); await page.keyboard.press('Enter'); assert.match(await on(), /^sheet/, 'focus moves into the dialog');
    await tabTo(a => a === 'start'); await page.keyboard.press('Enter'); await tabTo(a => a === 'understood'); await page.keyboard.press('Enter');
    for (let i = 0; i < 3; i++) {
      await tabTo(a => a.startsWith('card')); await page.keyboard.press('Enter'); assert.match(await on(), /^lot/, 'focus goes on to a lot'); await page.keyboard.press('Enter');
      if (await page.locator('.foot [data-a="skip"]').count()) { await tabTo(a => a === 'skip'); await page.keyboard.press('Enter'); }
      await tabTo(a => a === 'finish'); await page.keyboard.press('Enter');
    }
    assert.equal((await t.read()).g.round, 4); await t.done();
  }

  async function storage() {
    const t = await session(), { page, at } = t, good = scene('bots', 8, stage('number')), records = [{ score: 88, name: 'Ada', mode: 'solo', detail: 'Classic', date: 1 }];
    for (const bad of ['{nope', '7', { g: { mode: 'solo' }, d: null, records }, { ...good, d: { stage: 'build' }, records }, { ...good, g: { ...good.g, plans: [] }, records }]) {
      await t.load(bad, false); assert.equal(await at('resume').count(), 0, 'a damaged save is not offered'); assert.equal(await at('setup solo').count(), 1);
      if (bad.records) { await at('records').click(); await page.locator('.bigStat b', { hasText: '88' }).waitFor(); }
    }
    await t.done();
    const u = await session({ init: () => { Storage.prototype.setItem = () => { throw new Error('full'); }; Storage.prototype.getItem = () => { throw new Error('off'); }; } });
    await u.begin('solo'); await u.turn(0); await u.page.locator('.round b', { hasText: '2' }).waitFor(); await u.done();
  }

  const sizes = [[568, 320], [667, 331], [667, 375], [740, 360], [750, 342], [844, 390], [915, 412], [932, 430], [1024, 768], [1180, 820], [1280, 720], [1366, 1024], [1440, 900], [1920, 1080]];
  // Simulating these games holds up every session's clock, so they are played once, before any page opens.
  let boards; const busyBoards = () => boards ||= (() => {
    const wide = scene('bots', 14, stage('number'));
    wide.g.plans = [G.normal[0][0], G.normal[1][0], G.normal[2][4]]; wide.g.offer.forEach((c, i) => { c.next = [5, 3, 4][i]; }); // 1·1·1·1·1·1 and the longest labels
    // The narrowest labels there are: thirteen one-house estates in a row, every one used by a plan.
    const singles = scene('bots', 14, stage('number'), { layout: 1 }), row = singles.d.b.rows[2];
    row.forEach((_, c) => { row[c] = { n: c + 1, lock: 'ABC'[c % 3] }; }); singles.d.b.fences[2].fill(true);
    singles.d.b.rows[1].forEach((_, c, r) => { r[c] = { n: c + 1, lock: 'ABC'[(c >> 1) % 3] }; singles.d.b.fences[1][c] = c % 2 === 0; }); // and two-house estates above them
    const toggled = scene('pass', 12, (g, d) => d.stage === 'review' && d.toggle && d.placed[0] === 2 && G.action(g, d) === 1); // the longest step, with a button beside it
    const tight = G.copy(wide); tight.g.plans = [G.advanced[0][2], G.advanced[1][3], G.advanced[2][0]]; // folded: two long rows of houses squeeze a progress label
    return { home: null, number: wide, tight, singles, toggled, fence: scene('bots', 17, stage('effect', 0), { layout: 1, variant: 2 }), worker: scene('bots', 10, stage('build', 3), { variant: 1 }), upgrade: scene('bots', 18, stage('effect', 5), { variant: 1 }), claim: (s => { s.g.offer.forEach(c => { c.next = 5; }); return s; })(scene('pass', 18, ready)), special: (s => { s.g.plans = [G.advanced[0][5], G.advanced[1][2], G.advanced[2][1]]; return s; })(scene('bots', 12, stage('number'), { variant: 2 })), handoff: (s => { s.g.pass = true; return s; })(scene('pass', 12, stage('number'))) };
  })();
  async function layouts(part) {
    const t = await session({ isMobile: false }), { page } = t, bad = [];
    const scenes = busyBoards();
    for (const [name, s] of Object.entries(scenes)) {
      if (s) await t.load(s);
      for (const [width, height] of sizes.filter((_, i) => i % 2 === part)) { await page.setViewportSize({ width, height }); const check = label => t.fits(label).catch(e => bad.push(`${e.message.split('\n')[0]}: ${e.actual}`)); await check(`${name} at ${width}x${height}`); if (await t.at('fold').count()) { await t.at('fold').click(); await check(`${name} at ${width}x${height}, plans folded the other way`); await t.at('fold').click(); } if (s || width < 1000) await t.shot(`${name}-${width}x${height}`); }
    }
    assert.deepEqual(bad, []); await t.done();
  }
  // Held upright, the game asks to be turned and nothing behind it can be reached. Turning carries on where it was.
  async function upright() {
    const t = await session(), { page, at } = t; await t.load(scene('bots', 9, stage('build')));
    const before = await page.locator('.legal').count(); assert.ok(before); assert.ok(!await page.locator('#rotate').isVisible());
    for (const size of [[390, 844], [820, 1180]]) { await page.setViewportSize({ width: size[0], height: size[1] }); assert.ok(await page.locator('#rotate h1').isVisible()); assert.ok(!await at('pause').isVisible()); assert.ok(!await page.locator('.legal .tile').first().isVisible()); }
    await t.shot('upright'); await page.setViewportSize(PHONE); assert.ok(!await page.locator('#rotate').isVisible()); assert.equal(await page.locator('.legal').count(), before);
    assert.equal(await page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).orientation), 'landscape'); await t.done();
  }
  // Solo: the number and the action are separate choices, and the number can be changed before the action is picked.
  async function split() {
    const t = await session(), { page, at } = t; await t.begin('solo', ['level 1']);
    await page.locator('.num').nth(0).click(); assert.equal(await page.locator('.num.on').count(), 1); assert.equal(await page.locator('.act.can').count(), 2, 'the same card cannot give both');
    await at('swap 2').click(); assert.equal((await t.read()).d.ni, 2); await page.locator('.act.can').first().click(); assert.deepEqual((({ ni, ai, gi }) => [ni, ai, gi])((await t.read()).d), [2, 0, 1]);
    await at('undo').click(); await at('undo').click(); assert.equal((await t.read()).d.stage, 'number'); assert.ok(await at('undo').isDisabled()); await t.done();
  }
  // City plans fold: over the turn on a phone until the next move, and in place on a big screen, where it is remembered.
  async function fold() {
    const t = await session(), { page, at } = t, open = () => page.locator('.ticket').count(); await t.load(scene('bots', 9, stage('number')));
    assert.equal(await page.locator('.chip').count(), 3); assert.equal(await open(), 0); assert.equal(await page.locator('.upcoming span:not(.pic)').count(), 3);
    await at('fold').click(); assert.equal(await open(), 3); assert.equal(await at('fold').getAttribute('aria-expanded'), 'true');
    const colors = q => page.locator(q).evaluateAll(all => all.filter(e => 'ABC'.includes(e.textContent)).map(e => e.textContent + getComputedStyle(e).color)); // each letter has one color, here and on the pad
    const letters = await colors('.ticket > i'); assert.equal(new Set(letters.map(v => v.slice(1))).size, 3); for (const v of await colors('.pad .plans .cells i')) assert.ok(letters.includes(v), v);
    await at('plans 1').click(); await t.sheet('City plan B'); await page.keyboard.press('Escape'); await at('fold').click(); assert.equal(await open(), 0);
    await page.locator('.card:not(:disabled)').first().click(); await at('fold').click(); await page.locator('.legal .tile').first().click(); assert.equal(await open(), 0, 'a move folds them away');
    await page.setViewportSize({ width: 1280, height: 800 }); await page.locator('.ticket').first().waitFor(); await at('fold').click(); assert.equal(await open(), 0);
    await page.reload(); await at('resume').click(); await page.locator('.game').waitFor(); assert.equal(await open(), 0, 'remembered'); await at('fold').click(); assert.equal(await open(), 3); await t.done();
  }
  // The pen: a move draws exactly the marks it adds, and the score pad can be tapped where there is a choice.
  async function pen() {
    const t = await session({ reducedMotion: 'no-preference' }), { page, at } = t, strokes = () => page.locator('.stroke').count(), hot = a => page.locator(`.pad .hot[data-a^="${a}"]`);
    const pool = scene('bots', 6, (g, d) => d.stage === 'build' && G.action(g, d) === 2 && G.sites(d.b, G.number(g, d)).some(([r, c]) => G.pond(d.b, r, c)));
    await t.load(pool); assert.equal(await strokes(), 0, 'old marks are not drawn again'); assert.equal(await page.locator('.pools .next').count(), 1);
    const [r, c] = G.sites(pool.d.b, G.number(pool.g, pool.d)).find(([r, c]) => G.pond(pool.d.b, r, c));
    await at(`lot ${r} ${c}`).click(); assert.equal(await page.locator('.back .stroke').count(), 1, 'the pool is circled');
    assert.equal(await page.locator('.pools .x > .stroke').count(), 1); assert.equal(await page.locator('.pools .o > .stroke').count(), 1); assert.equal(await strokes(), 3); assert.ok(await page.locator('.sum .written').count(), 'the total is written');
    await page.waitForTimeout(700); await t.shot('pen-midway'); await page.waitForTimeout(1300);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.stroke path')].every(e => parseFloat(getComputedStyle(e).strokeDashoffset) === 0)), 'every stroke is finished'); await t.shot('pen-done');
    await at('undo').click(); assert.equal(await strokes(), 0); assert.deepEqual((await t.read()).d.b.pools, pool.d.b.pools);
    // an estate column upgrades that size
    const up = scene('bots', 10, stage('effect', 5)); await t.load(up); const size = +(await hot('effect').first().getAttribute('data-a')).split(' ')[1];
    await t.shot('pen-upgrade'); await hot('effect').first().click(); assert.equal((await t.read()).d.b.up[size], up.d.b.up[size] + 1); assert.equal(await page.locator('.estates .x > .stroke').count(), 1); assert.equal(await page.locator('.sheet').count(), 0);
    // the workers box hires or lets go, a ready plan opens, and anywhere else opens the big sheet
    const crew = scene('bots', 6, stage('build', 3)); crew.d.delta = 0; crew.d.hire = true; await t.load(crew); await hot('worker').click(); assert.equal((await t.read()).d.hire, false); await hot('worker').click(); assert.equal((await t.read()).d.hire, true);
    await t.load(scene('bots', 16, ready)); await hot('plans').first().click(); await page.locator('.sheet [data-a^="claim"]').waitFor(); await page.keyboard.press('Escape');
    await page.locator('.sum').click({ force: true }); await page.locator('.ledger').waitFor(); assert.equal(await page.locator('.sheet .hot,.sheet .padOpen').count(), 0); await page.keyboard.press('Escape');
    // no number fits: the refusals box takes the refusal
    const stuck = scene('bots', 4, stage('number')); stuck.d.b.rows.forEach(row => row.forEach((_, c) => { row[c] = c ? null : { n: 17 }; })); stuck.g.offer.forEach(x => { x.n = 12; x.a = 0; }); stuck.d.b.rows.forEach(row => { row[0] = { n: 17 }; });
    if (G.canRefuse(stuck.g, stuck.d)) { await t.load(stuck); await hot('refuse').click(); assert.equal((await t.read()).d.b.refused, stuck.d.b.refused + 1); assert.ok(await page.locator('.refusals .stroke').count()); }
    else throw new Error('the board should be stuck');
    await t.done();
  }
  async function shelf() {
    const context = await browser.newContext({ viewport: PHONE }), page = await context.newPage();
    await page.goto(new URL('../../', base).href); 
    // Every box has a cover, and the die picks a game that can be played.
    const covers = await page.locator('.box img').evaluateAll(all => Promise.all(all.map(i => { i.loading = 'eager'; return i.decode().then(() => i.naturalWidth, () => 0); })));
    assert.equal(covers.length, await page.locator('.game').count()); assert.ok(covers.every(Boolean), 'a cover failed to load');
    await page.locator('#roll').click(); await page.locator('#pick-play').waitFor();
    assert.equal(await page.locator('#pick-play').getAttribute('href'), await page.locator('.game.on').getAttribute('href'));
    await page.keyboard.press('Escape'); await page.locator('#pick').waitFor({ state: 'hidden' });
    await page.locator('.game[data-game="neighborhood"]').click(); await page.locator('.home').waitFor(); await page.locator('.shelf').click();
    await page.locator('.game.is-recent[data-game="neighborhood"]').waitFor(); await context.close();
  }

  const all = { solo, bots, printed, pass, controls, keyboard, storage, upright, split, fold, pen, 'layouts 1': () => layouts(0), 'layouts 2': () => layouts(1), shelf };
  const only = process.argv.slice(2); // e.g. `node tests/neighborhood.browser.cjs layouts` runs just those sessions
  if (!only.length || only.some(o => o.startsWith('layouts'))) { const t0 = Date.now(); busyBoards(); console.log(`boards ready (${Date.now() - t0} ms)`); }
  const results = await Promise.allSettled(Object.entries(all).filter(([name]) => !only.length || only.some(o => name.startsWith(o))).map(async ([name, run]) => { const t0 = Date.now(); try { await run(); console.log(`ok ${name} (${Date.now() - t0} ms)`); } catch (e) { console.error(`FAILED ${name}\n${e.stack}`); throw e; } }));
  await browser.close();
  if (results.some(r => r.status === 'rejected')) process.exitCode = 1; else console.log('The Neighborhood: all browser checks passed');
})();
