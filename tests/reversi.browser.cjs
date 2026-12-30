// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Serve the repository root at port 4173 first, or set REVERSI_URL.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.REVERSI_URL || 'http://127.0.0.1:4173/games/reversi/';
const K = 'reversi.v1:';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [667, 331], short: [1024, 552], tablet: [820, 1180], desktop: [1366, 768] };

// A table with set hands. Cards are written [upright, other]; the rest of the deck goes to the first bot's pile.
function scene(E, { hands, board = [], owner = board.length ? hands.length - 1 : -1, turn = 0, takes = 0, level = 0, chips = 0, phase = 'play', combo = true }) {
  const n = hands.length, card = ([a, b]) => a * 16 + b, used = new Set([...hands.flat(), ...board].map(card).map(E.ident));
  const g = { n, level, round: 1, starter: 0, rounds: [], turn, log: [], reserve: [], board: board.map(card), owner, takes, phase, p: hands.map(h => ({ h: h.map(card), won: [], chips, combo: n > 2 && combo, known: [], memory: [] })) };
  const rest = E.pack(n).filter(c => !used.has(E.ident(c)));
  if (n === 2) g.reserve = rest.splice(0, 22);
  g.p[1].won = rest;
  assert.ok(E.intact(g), 'the test position is a legal save');
  return g;
}
const BIG = [[1, 2], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [4, 3]];
const MIXED = [[[7, 1], [3, 1], [3, 2], [9, 1], [6, 2]], [[1, 2], [4, 1], [5, 9]], [[2, 4], [8, 1], [6, 9]], [[7, 9], [5, 1], [8, 2]]];

(async () => {
  const E = await import('../games/reversi/engine.mjs'), { choose } = await import('../games/reversi/bot.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'reversi-qa');
  fs.mkdirSync(out, { recursive: true });

  async function open(name, { game, opts, motion = false, touch = false } = {}) {
    const [width, height] = SIZES[name];
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: motion ? 'no-preference' : 'reduce' });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(base);
    await page.evaluate(([K, game, opts]) => {
      localStorage.clear();
      if (opts !== null) localStorage.setItem(K + 'settings', typeof opts === 'string' ? opts : JSON.stringify(opts));
      if (game) localStorage.setItem(K + 'match', typeof game === 'string' ? game : JSON.stringify(game));
    }, [K, game, opts === undefined ? { n: 4, level: 0, speed: 2, sound: false } : opts]);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    return {
      page, name,
      shot: n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) }),
      read: key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), K + key),
      act: id => page.locator(`[data-a="${id}"]:visible`).last().click(),
      mine: () => page.waitForFunction(() => /^Your turn|complete/.test(document.querySelector('#turntitle')?.textContent || document.querySelector('.resultinner .kicker')?.textContent)),
      async done() { assert.deepEqual(errors, [], name); await context.close(); },
    };
  }
  // Everything a player taps has to be on screen and not under something else.
  async function reachable(t, selector, min = 28) {
    const bad = await t.page.evaluate(([sel, min]) => [...document.querySelectorAll(sel)].filter(b => b.getClientRects().length).flatMap(b => {
      const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + Math.min(r.width / 2, 14), r.y + r.height / 2);
      const why = r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? `off screen ${[r.x, r.y, r.right, r.bottom].map(Math.round)}` : Math.min(r.width, r.height) < min ? `only ${Math.min(r.width, r.height)}px` : !b.contains(hit) ? `covered by ${hit?.className}` : '';
      return why ? [`${b.getAttribute('aria-label') || b.textContent}: ${why}`] : [];
    }), [selector, min]);
    assert.deepEqual(bad, [], t.name);
  }
  // Cards overlap, so find where each one shows. Every card needs enough on view to read and tap.
  const spots = (page, selector) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(el => {
    const r = el.getBoundingClientRect(), seen = [], S = Math.max(4, Math.round(r.width / 22));
    for (let x = r.x + 2; x < r.right; x += S) for (let y = r.y + 2; y < r.bottom; y += S) if (el.contains(document.elementFromPoint(x, y))) seen.push([x, y]);
    const top = seen.filter(([, y]) => y < seen.reduce((m, p) => Math.min(m, p[1]), 1e9) + r.height * .3), mid = i => top.map(p => p[i]).sort((a, b) => a - b)[top.length >> 1];
    let x = mid(0), y = mid(1); if (top.length) [x, y] = top.reduce((a, b) => Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a);
    return { x, y, wide: Math.max(0, ...top.map(p => p[0])) - Math.min(...top.map(p => p[0])) + S, area: seen.length * S * S, name: el.getAttribute('aria-label') };
  }), selector);
  const showing = async (t, selector, wide = 20, area = 700) => assert.deepEqual((await spots(t.page, selector)).filter(s => s.area < area || s.wide < wide).map(s => `${s.name}: ${s.wide}px wide, ${s.area} square px`), [], `${t.name} ${selector}`);
  const tapCard = async (page, i, selector = '.hc') => { const s = (await spots(page, selector))[i]; await page.mouse.click(s.x, s.y); };
  const fits = async t => assert.deepEqual(await t.page.evaluate(() => { const d = document.scrollingElement; return [d.scrollHeight <= innerHeight + 1, d.scrollWidth <= innerWidth + 1]; }), [true, true], `${t.name} needs no scrolling`);
  // Pairs of things that must never overlap.
  async function apart(t, a, b) {
    const hits = await t.page.evaluate(([a, b]) => {
      const box = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const g = document.createRange(); g.selectNodeContents(e); const r = e.matches('.setname') ? g.getBoundingClientRect() : e.getBoundingClientRect(); return [e.className + ' ' + e.textContent.trim().slice(0, 20), r]; }).filter(([, r]) => r.width);
      return box(a).flatMap(([n, r]) => box(b).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} over ${m}`));
    }, [a, b]);
    assert.deepEqual(hits, [], t.name);
  }
  const table = async t => { await fits(t); await reachable(t, '.bar button,.actions button,.handtools button,.placeform button'); await showing(t, '.hc'); await showing(t, '.tablecard', 12, 440); await apart(t, '.hc', '.actions button,.setname,.seat'); await apart(t, '.tablecard', '.turntitle,.placeform button,.prompt,.seat,.owner .avatar,.bar button'); await apart(t, '.prompt', '.who,.clear,.placeform button,.setname'); await apart(t, '.spill', '.owner'); await apart(t, '.yourpile,.spill', '.placeform button,.actions button,.did'); await apart(t, '.did,.backs', '.turntitle,.bar button'); },
    handName = async t => assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('.hc')].every(el => { const r = el.getBoundingClientRect(); return r.x > -1 && r.right < innerWidth + 1 && r.y + r.height * .35 < innerHeight; })), `${t.name}: both values on every card are on screen`);

  const parts = {
    // From the shelf, through the menus, and back.
    async tour(name) {
      const t = await open(name), { page } = t;
      await page.goto(new URL('../../', base).href);
      await page.locator('.game[data-game="reversi"]').click();
      await page.locator('[data-a="start"]').waitFor();
      await apart(t, '.poster', '.label,.choices,.start,.titlebar button');
      await fits(t); await reachable(t, '.titlebar button,.titlebar a,.choices button,.start'); await t.shot('menu');
      for (const n of [2, 3, 5, 4]) { await t.act(`players${n - 2}`); assert.equal(await page.locator('.label span').first().innerText(), `You + ${n - 1} bot${n > 2 ? 's' : ''}`); }
      await t.act('start'); await fits(t); await reachable(t, '.actions button,.alternative'); await showing(t, '.hc'); await handName(t); await t.shot('choose');
      const before = (await t.read('match')).p[0].h; await t.act('rotate');
      assert.deepEqual((await t.read('match')).p[0].h, before.map(E.invert));
      await t.act('menu');
      for (const id of ['help', 'scores', 'log', 'settings']) {
        await t.act(id);
        if (id === 'help') for (const n of [1, 2]) { await t.shot(`help-${n}`); await page.locator('.panel .wide').click(); }
        await t.shot(id);
        assert.ok(await page.locator('.panel').evaluate(p => p.scrollWidth <= p.clientWidth + 1), 'no sideways scrolling');
        await t.act('close'); assert.equal(await page.locator('.panel').count(), 0);
        await t.act('menu');
      }
      await t.act('home'); await page.locator('[data-a="resume"]').waitFor(); await fits(t); await t.shot('resume');
      await page.locator('a.shelf').click();
      await page.locator('.game.is-recent[data-game="reversi"]').waitFor();
      await t.done();
    },
    // The busiest table: a huge hand, a long set and four bots.
    async crowded(name) {
      const board = [[3, 5], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 3]];
      for (const [k, hands] of [['five', [BIG, [[9, 4]], [[9, 5]], [[9, 6]], [[9, 7]]]], ['duel', [BIG.slice(0, 14), [[9, 4]]]]]) {
        const t = await open(name, { game: scene(E, { hands, board, chips: k === 'duel' ? 3 : 0 }) });
        await t.act('resume'); await table(t); await handName(t); await t.shot(`crowded-${k}`);
        await tapCard(t.page, 6, '.tablecard'); await table(t); await t.shot(`crowded-${k}-place`);
        await t.act('cancel'); await tapCard(t.page, 1); await tapCard(t.page, 4); await table(t); await t.shot(`crowded-${k}-select`);
        await t.done();
      }
    },
    // A whole match by tapping, with a bot choosing for the player.
    async match(name) {
      const n = { phone: 3, small: 5, landscape: 4, short: 5, tablet: 2, desktop: 4 }[name];
      const t = await open(name, { opts: { n, level: 1, speed: 2, sound: false } }), { page } = t;
      await t.act('start');
      for (let i = 0; ; i++) {
        assert.ok(i < 200, 'the match never ended');
        await page.waitForFunction(k => { const g = JSON.parse(localStorage.getItem(k)); return g.phase === 'orient' ? document.querySelector('[data-a="keep"]') : g.phase === 'result' ? document.querySelector('.resultactions') : !g.turn && document.querySelector('.hc:not(:disabled)'); }, K + 'match', { timeout: 20000 });
        const g = await t.read('match');
        if (g.phase === 'orient') { await t.act('keep'); continue; }
        if (g.phase === 'result') {
          await reachable(t, '.bar button'); await page.evaluate(() => scrollTo(0, 1e5)); await reachable(t, '.resultactions button'); await t.shot(`round-${g.round}`);
          if (g.round === n) break;
          await t.act('next'); continue;
        }
        await table(t);
        const m = choose(g, 1), tap = i => tapCard(page, i);
        if (m.t) {
          await tapCard(page, m.t.end, '.tablecard');
          if (await page.locator('.hc.inserted').getAttribute('data-idx') !== String(m.t.pos)) await tap(m.t.pos);
          const seen = await page.locator('.hc.inserted').getAttribute('aria-label'), c = g.board[m.t.end], want = E.rank(m.t.flip ? E.invert(c) : c);
          if (!seen.includes(`, ${want} over`)) await t.act('flip');
          if (i < 3) await t.shot('place');
          await t.act(m.k ? 'combo' : 'take');
        }
        if (m.k) {
          await tap(m.i); if (m.k > 1) await tap(m.i + m.k - 1);
          assert.equal(await page.locator('.hc.selected').count(), m.k); await t.act('play');
        }
        const want = structuredClone(g); E.move(want, m);
        await page.waitForFunction(([k, l]) => JSON.parse(localStorage.getItem(k)).log.length >= l, [K + 'match', want.log.length]);
        const now = await t.read('match');
        assert.deepEqual(now.log[want.log.length - 1], want.log.at(-1), 'the move made is the move shown');
      }
      assert.match(await page.locator('.headline').innerText(), /win|victory/); await t.act('view1'); await t.shot('last-round');
      await t.act('again'); assert.equal((await t.read('match')).round, 1);
      await t.done();
    },
  };

  // Things that used to go wrong.
  const checks = {
    async 'a damaged save or odd settings start fresh'() {
      for (const [game, opts] of [['{"n":4}', '{"n":9,"level":7,"speed":"x"}'], ['nonsense', '[]'], ['7', 'null']]) {
        const t = await open('phone', { game, opts });
        assert.equal(await t.page.locator('[data-a="resume"]').count(), 0);
        await t.act('start'); assert.equal(await t.page.locator('.seat').count(), 4);
        await t.done();
      }
    },
    async 'moving the card you are placing leaves the table alone'() {
      const t = await open('phone', { motion: true, game: scene(E, { hands: MIXED, board: [[9, 2], [10, 2]] }) });
      await t.act('resume'); await t.page.waitForTimeout(700); await tapCard(t.page, 1, '.tablecard'); await t.page.waitForTimeout(500);
      await t.act(await t.page.locator('[data-a="right"]:disabled').count() ? 'left' : 'right');
      const moved = await t.page.evaluate(() => document.getAnimations().filter(a => a.effect.getKeyframes()[0].transform).map(a => a.effect.target.closest('.tablecard') ? 'table' : a.effect.target.closest('.inserted') ? 'placed' : 'other'));
      assert.ok(!moved.includes('table'), 'nothing flies to the table'); assert.ok(moved.includes('placed'), 'the card slides in the hand');
      await t.done();
    },
    async 'cards leave from where they were and land where they rest'() {
      for (const name of Object.keys(SIZES)) {
        const t = await open(name, { motion: true, game: scene(E, { hands: MIXED, board: [[9, 2], [10, 2]] }), opts: { n: 4, level: 0, speed: 0, sound: false } }), { page } = t;
        await t.act('resume'); await page.mouse.move(1, 1); await page.waitForTimeout(700);
        // Every card face on show, in the hand, on the table or in the air.
        await page.evaluate(() => {
          window.faces = () => new Map([...document.querySelectorAll('.hc .paper,.tablecard:not(.isTaken) .paper,#sky .paper')].filter(p => (p.closest('[data-id]')?.style.opacity || 1) !== '0').map(p => { const r = p.getBoundingClientRect(); return [p.innerHTML, [r.x, r.y, r.right, r.bottom]]; }));
          window.jumps = (a, b) => [...a].filter(([k]) => b.has(k)).flatMap(([k, r]) => { const d = Math.max(...r.map((v, i) => Math.abs(v - b.get(k)[i]))); return d > 1.5 ? [Math.round(d)] : []; });
          window.cardMoves = () => document.getAnimations().filter(a => !(a instanceof CSSAnimation) && a.effect.target.closest('.paper,.slip,.flight'));
        });
        // Tap a control with the clock stopped, then run the move to `until` or to the end.
        const go = async (id, until) => assert.deepEqual(await page.evaluate(([id, until]) => {
          const was = faces(); document.querySelector(`[data-a="${id}"]`).click();
          const all = cardMoves(); all.forEach(a => a.pause());
          const start = jumps(was, faces());
          if (until) { all.forEach(a => a.currentTime = until); return { start, moves: all.length > 0, end: [], left: 0 }; }
          all.forEach(a => a.currentTime = a.effect.getComputedTiming().endTime - .01);
          const last = faces(); all.forEach(a => a.finish());
          return new Promise(done => setTimeout(() => done({ start, moves: all.length > 0, end: jumps(last, faces()), left: document.querySelectorAll('.flight').length + document.querySelectorAll('[data-id][style*="opacity"]').length }), 60));
        }, [id, until]), { start: [], moves: true, end: [], left: 0 }, `${name} ${id}`);
        await go('end1'); await go('right'); await go('cancel');
        await go('end0', 150); await go('right', 80); await go('flip', 120); await go('flip', 200); await go('cancel', 200); await go('end1', 90); await go('cancel');
        await go('card1'); await go('card2', 60); await go('play');
        await t.done();
      }
    },
    async 'changing a setting keeps the dialog still and the focus in place'() {
      const t = await open('phone'), { page } = t, at = () => page.evaluate(() => document.activeElement.dataset.a);
      await t.act('settings'); await page.locator('[data-a="pace0"]').focus(); await page.keyboard.press('Enter');
      assert.equal(await at(), 'pace0'); assert.equal((await t.read('settings')).speed, 0);
      assert.equal(await page.locator('.panel').evaluate(p => getComputedStyle(p).animationName), 'none');
      await page.keyboard.press('Escape'); assert.equal(await at(), 'settings');
      await t.done();
    },
    async 'the device motion setting is followed until the player picks one'() {
      const t = await open('phone', { opts: null }), { page } = t, still = want => page.waitForFunction(w => document.body.classList.contains('still') === w, want);
      await still(true);
      await page.emulateMedia({ reducedMotion: 'no-preference' }); await still(false);
      await t.act('players3'); await page.reload(); await page.emulateMedia({ reducedMotion: 'reduce' }); await still(true);
      await t.act('settings'); await t.act('motion'); await still(false); await page.reload(); await still(false);
      await t.done();
    },
    async 'the last play stays on the table before the result, with or without motion'() {
      for (const motion of [false, true]) {
        const t = await open('phone', { motion, game: scene(E, { hands: [[[7, 1], [7, 2]], ...MIXED.slice(1, 3)].map((h, i) => i ? h.map(c => c[0] === 6 ? [6, 5] : c[1] === 9 ? [5, 3] : c) : h), board: [[4, 3]] }) }), { page } = t;
        await t.act('resume'); await tapCard(page, 0); await tapCard(page, 1); await t.act('play');
        assert.match(await page.locator('#turntitle').innerText(), /You went out/); assert.equal(await page.locator('.tablecard').count(), 2);
        await page.locator('.resultactions').waitFor(); assert.match(await page.locator('.sub').innerText(), /last card in your hand/);
        await t.done();
      }
    },
    async 'a hand can be picked by dragging, by mouse and by touch'() {
      const t = await open('phone', { touch: true, game: scene(E, { hands: MIXED, board: [[9, 2]] }) }), { page } = t;
      await t.act('resume');
      const mid = async i => { const { x, y } = (await spots(page, '.hc'))[i]; return { x, y }; };
      const a = await mid(1), b = await mid(2);
      await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
      assert.equal(await page.locator('.hc.selected').count(), 2); await t.act('cancel');
      const cdp = await page.context().newCDPSession(page), touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
      await touch('touchStart', a); for (const f of [.3, .6, 1]) await touch('touchMove', { x: a.x + (b.x - a.x) * f, y: b.y }); await touch('touchEnd');
      assert.equal(await page.locator('.hc.selected').count(), 2); await t.act('play');
      assert.deepEqual((await t.read('match')).log[0].set.map(E.rank), [3, 3]);
      await t.done();
    },
    async 'a round can be played by keyboard alone'() {
      const t = await open('desktop', { game: scene(E, { hands: MIXED, board: [[9, 2]] }) }), { page } = t, at = () => page.evaluate(() => document.activeElement.dataset.a);
      await page.locator('[data-a="resume"]').focus(); await page.keyboard.press('Enter');
      assert.equal(await at(), 'card0');
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
      assert.equal(await at(), 'card2'); assert.equal(await page.locator('.hc.selected').count(), 2);
      await page.locator('[data-a="play"]').focus(); await page.keyboard.press('Enter');
      await t.mine(); assert.ok(await at(), 'focus is on a control');
      await page.locator('[data-a="help"]').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); assert.equal(await at(), 'help');
      if (await page.locator('[data-a="begin"]:not(:disabled)').count()) {
        await page.locator('[data-a="begin"]').focus(); await page.keyboard.press('Enter');
        const key = await page.locator('[data-a="right"]:disabled').count() ? 'ArrowLeft' : 'ArrowRight', idx = () => page.locator('.hc.inserted').getAttribute('data-idx'), was = await idx();
        await page.keyboard.press(key); assert.notEqual(await idx(), was); assert.ok(await at());
      }
      await t.done();
    },
    async 'the game never suggests a move, and pace is only in settings'() {
      const t = await open('phone', { game: scene(E, { hands: MIXED, board: [[9, 2], [10, 2]] }) }), { page } = t;
      await t.act('resume');
      assert.deepEqual(await page.locator('.actions button').allInnerTexts(), ['Take', 'Play']);
      for (const end of [1, 0]) {
        await tapCard(page, end, '.tablecard'); assert.match(await page.locator('.hc.inserted').getAttribute('aria-label'), new RegExp(`^Card 3, ${end ? 10 : 9} over 2`));
        assert.equal(await page.locator('.hc.selected').count(), 0);
      }
      await t.act('cancel'); assert.doesNotMatch(await page.locator('body').innerText(), /hint/i); await t.done();
      const w = await open('phone', { game: scene(E, { hands: MIXED, board: [[9, 2]], turn: 1 }), opts: { n: 4, level: 0, speed: 0, sound: false } });
      await w.act('resume'); assert.deepEqual(await w.page.locator('.actions button').allInnerTexts(), ['Skip to my turn']);
      await w.done();
    },
    async 'captured cards travel to the score pile of whoever won them'() {
      // Sample the flight, frame by frame, from the tap to the last card landing.
      const watch = (page, who) => page.evaluate(who => new Promise(done => {
        const seen = [], start = Number(document.querySelector(`#seat${who} .won i`).textContent), from = performance.now();
        let first = 0;
        const step = () => {
          const cards = [...document.querySelectorAll('.swept')], n = Number(document.querySelector(`#seat${who} .won i`).textContent);
          if (cards.length) { first ||= performance.now(); seen.push({ at: performance.now() - first, n: n - start, cards: cards.length }); }
          if (first && !cards.length) return done({ seen, took: performance.now() - first, gained: n - start });
          if (performance.now() - from > 8000) return done({ seen, took: -1 });
          requestAnimationFrame(step);
        };
        step();
      }), who);
      for (const name of ['phone', 'small', 'desktop']) {
        const t = await open(name, { motion: true, game: scene(E, { hands: MIXED, board: [[2, 5], [2, 7]] }), opts: { n: 4, level: 0, speed: 1, sound: false } }), { page } = t;
        await t.act('resume'); await tapCard(page, 1); await tapCard(page, 2);
        const watching = watch(page, 0); await t.act('play');
        const { seen, took, gained } = await watching;
        assert.equal(gained, 2); assert.ok(took > 700 && took < 2000, `${name} took ${took}ms`);
        assert.ok(seen.every(f => f.n + f.cards === 2), 'the count goes up as each card lands');
        assert.equal((await t.read('match')).log.length, 1, 'the next player waits for the cards to land');
        assert.equal(await page.locator('.yourpile .paper:not(.due)').count(), 2);
        await t.done();
      }
      // A bot's capture lands by its own name.
      const t = await open('phone', { motion: true, game: scene(E, { hands: [MIXED[0], [[8, 1], [8, 2]], MIXED[2].slice(0, 1), MIXED[3].slice(0, 1)], board: [[1, 5]], turn: 1 }) }), { page } = t;
      await t.act('resume'); assert.equal((await watch(page, 1)).gained, 1);
      await t.done();
    },
    async 'moves are announced, bots wait behind a dialog, and a queued tap is kept'() {
      const t = await open('phone', { motion: true, game: scene(E, { hands: MIXED, board: [[9, 2]] }), opts: { n: 4, level: 0, speed: 2, sound: false } }), { page } = t;
      await t.act('resume'); await tapCard(page, 1); await tapCard(page, 2); await t.act('play');
      assert.equal(await page.locator('#announce').textContent(), 'You played a pair of 3s, 3 3. Mira’s turn');
      await t.act('menu'); const n = (await t.read('match')).log.length; await page.waitForTimeout(900); assert.equal((await t.read('match')).log.length, n);
      await t.act('close'); await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).log.length > n, [K + 'match', n]);
      await t.done();
    },
    async 'skipping plays the bots through to your turn'() {
      const t = await open('phone', { game: scene(E, { hands: MIXED, board: [[9, 2]], turn: 1, level: 2 }), opts: { n: 4, level: 2, speed: 0, sound: false } });
      await t.act('resume'); await t.act('skip'); const g = await t.read('match'); assert.ok(g.phase === 'result' || g.turn === 0); await t.done();
    },
    async 'a new game asks before dropping the old one'() {
      const t = await open('phone', { game: scene(E, { hands: MIXED, board: [[9, 2]] }) }), { page } = t;
      await t.act('new'); await t.act('close'); assert.ok(await t.read('match'));
      await t.act('new'); await t.act('discard'); assert.equal(await t.read('match'), null); await page.locator('[data-a="start"]').waitFor();
      await t.done();
    },
  };

  const only = process.argv[2], names = Object.keys(SIZES), jobs = [];
  for (const [part, run] of Object.entries(parts)) if (!only || only === part) for (const name of names) if (!process.argv[3] || process.argv[3] === name) jobs.push([`${part} ${name}`, () => run(name)]);
  if (!only || only === 'checks') jobs.push(...Object.entries(checks).filter(([name]) => name.includes(process.argv[3] || '')));
  let failed = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; job = jobs.shift();) {
      try { await job[1](); console.log('ok  ', job[0]); } catch (e) { failed++; console.log('FAIL', job[0], '\n', e.stack.split('\n').slice(0, 14).join('\n')); }
    }
  }));
  await browser.close();
  if (failed) process.exitCode = 1;
})();
