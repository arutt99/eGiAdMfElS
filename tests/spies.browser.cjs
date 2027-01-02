// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Serve the repository root at port 4173 first, or set SPIES_URL.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.SPIES_URL || 'http://127.0.0.1:4173/games/spies/';
const K = 'spies.v1:';
const SIZES = { phone: [390, 844], small: [320, 568], landscape: [667, 331], short: [1024, 552], tablet: [820, 1180], desktop: [1366, 768] };
const any = a => a[Math.floor(Math.random() * a.length)];

(async () => {
  const E = await import('../games/spies/engine.mjs'), { choose } = await import('../games/spies/bot.mjs');
  const { title } = await import('../games/spies/cards.mjs'), { PASS, ZERO } = E;
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const out = path.join('tmp', 'spies-qa');
  fs.mkdirSync(out, { recursive: true });

  // Play random games until one passes through the wanted position, and save it there.
  function scene(opt, want, pickMove = g => any(E.options(g))) {
    for (let tries = 0; tries < 20000; tries++) {
      let g = E.create({ n: 4, level: 0, cross: false, escape: false, simple: false, ...opt });
      for (;;) {
        if (want(g)) return E.pack(g);
        if (E.over(g)) break;
        if (g.phase === 'score') g = E.nextRound(g); else E.move(g, pickMove(g));
      }
    }
    throw new Error('no such position');
  }
  const load = async t => E.unpack(await t.read('match')), yours = (g, phase) => g.phase === phase && g.turn === 0;
  const bidAll = g => g.phase === 'bid' ? E.options(g)[0] === PASS ? PASS : any(E.options(g).filter(c => c >= 0)) : any(E.options(g));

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
    }, [K, game, opts === undefined ? { n: 4, level: 0, speed: 2 } : opts]);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    return {
      page, name,
      shot: n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) }),
      read: key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), K + key),
      act: id => page.locator(`[data-a="${id}"]:visible`).last().click(),
      mine: () => page.waitForFunction(() => document.querySelector('.hc:not(:disabled),.fits,.resultactions,[data-a="pass"]'), null, { timeout: 20000 }),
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
      const box = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const g = document.createRange(); g.selectNodeContents(e); return [e.className + ' ' + e.textContent.trim().slice(0, 20), e.matches('h1,.turntitle,.caption,.prompt') ? g.getBoundingClientRect() : e.getBoundingClientRect()]; }).filter(([, r]) => r.width);
      return box(a).flatMap(([n, r]) => box(b).filter(([, q]) => r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1).map(([m]) => `${n} over ${m}`));
    }, [a, b]);
    assert.deepEqual(hits, [], t.name);
  }
  const inside = async (t, sel) => assert.deepEqual(await t.page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length).flatMap(e => { const r = e.getBoundingClientRect(); return r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? [`${e.className} ${[r.x, r.y, r.right, r.bottom].map(Math.round)}`] : []; }), sel), [], `${t.name} on screen`);
  async function table(t) {
    await fits(t); await reachable(t, '.bar button,.actions button,.fits', 24); await inside(t, '.seat .bid,.extra,.zero,.person,.played,.slot,.prompt,.caption');
    await showing(t, '.hc', 20, 600);
    await apart(t, '.hc', '.actions button,.seat,.slot,.caption'); await apart(t, '.seat .bids > *,.person', '.slot,.turntitle,.caption,.prompt,.bar button,.actions button');
    await apart(t, '.slot', '.turntitle,.caption,.prompt,.actions button'); await apart(t, '.caption', '.prompt');
    for (const i of [1, 2, 3]) await apart(t, `#seat${i} .bids > *,#seat${i} .person`, `#seat${i + 1} .bids > *,#seat${i + 1} .person`);
    // Every rank must be readable in the top corner of its card.
    assert.ok(await t.page.evaluate(() => [...document.querySelectorAll('.hc')].every(el => { const r = el.getBoundingClientRect(); return r.x > -2 && r.right < innerWidth + 2 && r.y + r.height * .35 < innerHeight; })), `${t.name}: every card in hand is readable`);
  }

  const parts = {
    // From the shelf, through the menus, and back.
    async tour(name) {
      const t = await open(name), { page } = t;
      await page.goto(new URL('../../', base).href);
      await page.locator('.game[data-game="spies"]').click();
      await page.locator('[data-a="start"]').waitFor();
      await fits(t); await reachable(t, '.titlebar button,.titlebar a,.choices button,.start'); await apart(t, '.poster', '.label,.choices,.start,.titlebar button,h1'); await t.shot('menu');
      for (const n of [2, 3, 5, 4]) { await t.act(`players${n - 2}`); assert.equal(await page.locator('#count').innerText(), `You + ${n - 1} bot${n > 2 ? 's' : ''}`); }
      for (const r of ['cross', 'escape', 'simple']) { await t.act('rule-' + r); assert.match(await page.locator('#note').innerText(), / on\./); await fits(t); }
      await t.act('rule-simple');
      await t.act('start'); await table(t); await t.shot('bid');
      const { opt } = await t.read('match'); assert.deepEqual(opt, { n: 4, level: 0, cross: true, escape: true, simple: false });
      await t.act('menu');
      for (const id of ['help', 'scores', 'log', 'settings']) {
        await t.act(id);
        if (id === 'help') for (const n of [1, 2, 3]) { await t.shot(`help-${n}`); await page.locator('.panel .wide').click(); }
        await t.shot(id);
        assert.ok(await page.locator('.panel').evaluate(p => p.scrollWidth <= p.clientWidth + 1), 'no sideways scrolling');
        await t.act('close'); assert.equal(await page.locator('.panel').count(), 0);
        await t.act('menu');
      }
      await t.act('home'); await page.locator('[data-a="resume"]').waitFor(); await fits(t); await t.shot('resume');
      await page.locator('a.shelf').click();
      await page.locator('.game.is-recent[data-game="spies"]').waitFor();
      await t.done();
    },
    // The busiest tables: every bid made, extra tricks piling up, and a trick one card short.
    async crowded(name) {
      for (const n of [2, 3, 4, 5]) for (const escape of [false, true]) {
        const t = await open(name, { game: scene({ n, escape }, g => yours(g, 'play') && g.table.length === n - 1 && g.past.length > 2 && g.p.filter(p => p.extra.length).length >= Math.min(2, n - 1), bidAll) });
        await t.act('resume'); await table(t); await t.shot(`crowded-${n}${escape ? '-escapes' : ''}`);
        const i = (await t.page.locator('.hc').evaluateAll(a => a.findIndex(e => !e.disabled)));
        await tapCard(t.page, i); assert.equal(await t.page.locator('.hc.selected').count(), 1); await table(t);
        await t.done();
      }
      for (const [k, n, want, how] of [['bids', 2, g => yours(g, 'bid') && g.p[0].bids.length === 5, bidAll], ['cover', 5, g => yours(g, 'cover') && E.eligible(g).length > 1, bidAll], ['cover', 2, g => yours(g, 'cover') && E.eligible(g).length > 2 && g.p[0].extra.length, bidAll], ['extras', 4, g => yours(g, 'play') && g.p.slice(1).filter(p => p.extra.length).length > 1, bidAll], ['zero', 5, g => yours(g, 'play') && g.table.length === 2, g => g.phase === 'bid' ? PASS : any(E.options(g))]]) {
        const t = await open(name, { game: scene({ n }, want, how) });
        await t.act('resume'); await table(t); await t.shot(`crowded-${k}-${n}`); await t.done();
      }
    },
    // A whole match by tapping, with a bot choosing for the player.
    async match(name) {
      const n = { phone: 3, small: 5, landscape: 4, short: 5, tablet: 2, desktop: 4 }[name], escape = n !== 4;
      const t = await open(name, { opts: { n, level: 1, speed: 2, escape, cross: true, simple: n === 5 } }), { page } = t;
      await t.act('start');
      for (let i = 0; ; i++) {
        assert.ok(i < 90, 'the match never ended');
        await t.mine(); const g = await load(t);
        if (g.phase === 'score') {
          await page.locator('.resultactions').waitFor();
          await reachable(t, '.bar button'); await page.evaluate(() => scrollTo(0, 1e5)); await page.locator('.resultactions').scrollIntoViewIfNeeded(); await reachable(t, '.resultactions button'); await t.shot(`round-${g.round}`);
          assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
          if (E.over(g)) break;
          await t.act('next'); continue;
        }
        await table(t);
        const c = choose(g, 1), done = g.moves.at(-1).length;
        if (c >= 0 && g.phase !== 'cover') { await tapCard(page, g.p[0].hand.indexOf(c)); await t.act('play'); }
        else if (c >= 0) await t.act('bid' + c);
        else { const asks = !g.p[0].bids.length || E.canCross(g); await t.act('pass'); if (asks) await t.act(c === ZERO ? 'zero' : 'hold'); }
        await page.waitForFunction(([k, r, n]) => { const s = JSON.parse(localStorage.getItem(k)); return s.moves[r].length > n; }, [K + 'match', g.round - 1, done]);
        assert.equal((await t.read('match')).moves[g.round - 1][done], c, 'the move made is the move saved');
      }
      const g = await load(t), won = E.champs(g);
      assert.match(await page.locator('.headline').innerText(), won.length > 1 ? /Shared/ : won[0] ? /wins/ : /You win/);
      await t.act('view1'); await t.shot('last-round');
      await t.act('again'); assert.equal((await t.read('match')).deals.length, 1); assert.deepEqual((await t.read('match')).opt, g.opt);
      await t.done();
    },
  };

  const calm = { n: 4, level: 0, speed: 0 };
  const checks = {
    async 'a damaged save or odd settings start fresh'() {
      const s = scene({}, g => yours(g, 'play')), swapped = structuredClone(s); swapped.moves[0].push(swapped.moves[0][0]);
      for (const [game, opts] of [['{"n":4}', '{"n":9,"level":7,"speed":"x"}'], ['nonsense', '[]'], ['7', 'null'], [swapped, null]]) {
        const t = await open('phone', { game, opts });
        assert.equal(await t.page.locator('[data-a="resume"]').count(), 0);
        await t.act('start'); assert.equal(await t.page.locator('.person').count(), 4);
        await t.done();
      }
    },
    async 'a reload carries on from the same table'() {
      const t = await open('phone', { game: scene({}, g => yours(g, 'play') && g.past.length === 4 && g.table.length === 2), opts: calm });
      await t.act('resume'); const was = await t.page.locator('main').innerHTML();
      await t.page.reload(); await t.act('resume'); assert.equal(await t.page.locator('main').innerHTML(), was);
      await t.done();
    },
    async 'changing a setting keeps the dialog still and the focus in place'() {
      const t = await open('phone'), { page } = t, at = () => page.evaluate(() => document.activeElement.dataset.a);
      await t.act('settings'); await page.locator('[data-a="pace0"]').focus(); await page.keyboard.press('Enter');
      assert.equal(await at(), 'pace0'); assert.equal((await t.read('settings')).speed, 0);
      assert.equal(await page.locator('.panel').evaluate(p => getComputedStyle(p).animationName), 'none');
      await page.keyboard.press('Escape'); assert.equal(await at(), 'settings');
      await t.done();
    },
    async 'animations follow the device until a player chooses'() {
      const t = await open('phone', { opts: null }), { page } = t, still = () => page.evaluate(() => document.body.classList.contains('still'));
      assert.ok(await still()); await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForFunction(() => !document.body.classList.contains('still'));
      await t.act('settings'); await t.act('motion'); assert.ok(await still()); await page.reload(); assert.ok(await still());
      await t.done();
    },
    async 'cards leave from where they were and land where they rest'() {
      for (const name of Object.keys(SIZES)) for (const phase of ['bid', 'play']) {
        const t = await open(name, { motion: true, game: scene({}, g => yours(g, phase) && (phase === 'bid' ? g.p[0].bids.length === 1 : g.table.length === 1)), opts: calm }), { page } = t;
        await t.act('resume'); await page.mouse.move(1, 1); await page.waitForTimeout(900);
        await page.evaluate(() => document.querySelector('.hc:not(:disabled)').click()); await page.waitForTimeout(500);
        // Every card face on show, in the hand, on the table or in the air.
        const r = await page.evaluate(() => {
          const faces = () => new Map([...document.querySelectorAll('.hc .paper,.played .paper,#sky .paper')].filter(p => (p.closest('[data-id]')?.style.opacity || 1) !== '0').map(p => { const r = p.getBoundingClientRect(); return [p.innerHTML, [r.x, r.y, r.right, r.bottom]]; }));
          const jumps = (a, b) => [...a].filter(([k]) => b.has(k)).flatMap(([k, r]) => { const d = Math.max(...r.map((v, i) => Math.abs(v - b.get(k)[i]))); return d > 1.5 ? [Math.round(d)] : []; });
          const was = faces(); document.querySelector('[data-a="play"]').click();
          const all = document.getAnimations().filter(a => a.effect.target.closest('.paper,.slip,.hc,.flight')); all.forEach(a => a.pause());
          const start = jumps(was, faces());
          all.forEach(a => a.currentTime = a.effect.getComputedTiming().endTime - .01);
          const last = faces(); all.forEach(a => a.finish());
          return new Promise(done => setTimeout(() => done({ start, moves: all.length > 0, end: jumps(last, faces()), left: document.querySelectorAll('.flight').length + document.querySelectorAll('[data-id][style*="opacity"]').length }), 60));
        });
        assert.deepEqual(r, { start: [], moves: true, end: [], left: 0 }, `${name} ${phase}`);
        await t.done();
      }
    },
    async 'cards stay the same size as the hand empties'() {
      for (const name of Object.keys(SIZES)) for (const n of [2, 4, 5]) {
        const seen = new Set();
        for (const left of [8, 6, 3, 1]) {
          const t = await open(name, { game: scene({ n }, g => yours(g, 'play') && g.p[0].hand.length === left && !g.table.length, bidAll), opts: calm });
          await t.act('resume'); await table(t);
          seen.add(await t.page.evaluate(() => ['.hc', '.slot'].map(s => Math.round(document.querySelector(s).offsetWidth)).join()));
          await t.done();
        }
        assert.equal(seen.size, 1, `${name} ${n}: ${[...seen].join(' / ')}`);
      }
    },
    async 'a bot’s card turns face up on its way to the table'() {
      const t = await open('phone', { motion: true, game: scene({}, g => g.phase === 'play' && g.turn === 1 && g.table.length === 1), opts: calm });
      await t.act('resume'); await t.page.waitForFunction(() => document.querySelector('.turning')); await t.page.waitForFunction(() => !document.querySelector('.flight'));
      assert.ok(await t.page.locator('.played').count() >= 2); await t.done();
    },
    async 'a won trick turns over onto the bid it covers, and nothing is left behind'() {
      for (const good of [true, false]) {
        const t = await open('phone', { motion: true, game: scene({}, g => g.phase === 'cover' && g.turn > 0 && !!E.eligible(g).length === good, bidAll), opts: { ...calm, speed: 1 } }), { page } = t;
        await t.act('resume'); const before = await page.locator('.bid.done').count(), extras = await page.locator('.extra').allInnerTexts();
        await page.waitForFunction(() => document.querySelectorAll('.flight.swept').length === 4);
        await page.waitForFunction(() => !document.querySelector('.flight'));
        assert.equal(await page.locator('.bid.done').count(), before + good); assert.equal(good, String(await page.locator('.extra').allInnerTexts()) === String(extras));
        assert.equal(await page.locator('.played').count(), 0); await t.done();
      }
    },
    async 'passing first asks about zero and the double-cross'() {
      const first = k => g => yours(g, 'bid') && g.p[0].bids.length === k && !g.p.some(p => p.pass);
      let t = await open('phone', { game: scene({ cross: true }, first(2)), opts: calm });
      await t.act('resume'); await t.act('pass'); await t.shot('double-cross'); await t.act('zero');
      let g = await load(t); assert.equal(g.p[0].hand.length, 15); assert.match(await t.page.locator('#announce').textContent(), /double-crossed/); await t.done();
      t = await open('phone', { game: scene({}, first(0)), opts: calm });
      await t.act('resume'); await t.act('pass'); await t.act('close'); assert.ok(!(await load(t)).p[0].pass);
      await t.act('pass'); await t.act('hold'); g = await load(t); assert.ok(g.p[0].pass && !g.p[0].bids.length); await t.done();
      t = await open('phone', { game: scene({}, first(2)), opts: calm });
      await t.act('resume'); await t.act('pass'); assert.equal(await t.page.locator('.panel').count(), 0); assert.ok((await load(t)).p[0].pass); await t.done();
    },
    async 'one tap plays at once when turned on'() {
      const t = await open('phone', { game: scene({}, g => yours(g, 'play')), opts: { ...calm, tap: true } }), n = (await load(t)).p[0].hand.length;
      await t.act('resume'); await t.page.evaluate(() => document.querySelector('.hc:not(:disabled)').click()); assert.equal((await load(t)).p[0].hand.length, n - 1); await t.done();
    },
    async 'nothing suggests a move, and cards that can’t be played stay put'() {
      const t = await open('phone', { game: scene({}, g => yours(g, 'play') && E.options(g).length < g.p[0].hand.length), opts: calm });
      await t.act('resume'); const g = await load(t); assert.equal(await t.page.locator('.selected').count(), 0); assert.equal(await t.page.locator('[data-a="play"]').isDisabled(), true);
      assert.ok(!/hint|suggest/i.test(await t.page.locator('main').innerHTML()));
      assert.deepEqual((await t.page.locator('.hc.no').evaluateAll(a => a.map(e => +e.dataset.id))), g.p[0].hand.filter(c => !E.options(g).includes(c)));
      await t.done();
    },
    async 'bots wait while a dialog is open'() {
      const t = await open('phone', { game: scene({}, g => g.phase === 'play' && g.turn === 1 && g.table.length < 2) }), { page } = t, count = async () => (await t.read('match')).moves[0].length;
      await t.act('resume'); await t.act('menu'); const n = await count(); await page.waitForTimeout(900); assert.equal(await count(), n);
      await t.act('close'); await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).moves[0].length > n, [K + 'match', n]); await t.done();
    },
    async 'skipping plays the bots through to your turn'() {
      for (const level of [0, 2]) {
        const t = await open('phone', { game: scene({ level }, g => g.phase === 'bid' && g.turn === 1), opts: calm });
        await t.act('resume'); await t.act('skip'); const g = await load(t); assert.ok(g.phase === 'score' || g.turn === 0); await t.done();
      }
    },
    async 'skip and home are remembered while a trick is being gathered'() {
      for (const id of ['skip', 'home']) {
        const t = await open('phone', { motion: true, game: scene({}, g => g.phase === 'cover' && g.turn > 0 && g.past.length < 5), opts: { ...calm, speed: 0 } }), { page } = t;
        await t.act('resume'); await page.waitForFunction(() => document.querySelector('.flight.swept'));
        if (id === 'home') { await t.act('menu'); await t.act('home'); await page.locator('[data-a="resume"]').waitFor(); assert.equal(await page.locator('.flight').count(), 0); }
        else { await t.act('skip'); await page.waitForFunction(() => document.querySelector('.hc:not(:disabled),.fits,.resultactions'), null, { timeout: 2500 }); }
        await t.done();
      }
    },
    async 'a round can be played with the keyboard alone'() {
      const t = await open('desktop', { opts: { ...calm, n: 3, speed: 2 } }), { page } = t, key = k => page.keyboard.press(k), at = () => page.evaluate(() => document.activeElement.dataset.a || '');
      await page.locator('[data-a="start"]').focus(); await key('Enter');
      for (let i = 0; ; i++) {
        assert.ok(i < 40); await t.mine(); const g = await load(t); if (g.phase === 'score') break;
        if (g.phase === 'bid' && g.p[0].bids.length === 2) { await page.locator('[data-a="pass"]').focus(); await key('Enter'); }
        else if (g.phase === 'cover') { assert.match(await at(), /^bid/, 'focus is on a bid to cover'); await key('ArrowRight'); await key('Enter'); }
        else { if (i) assert.match(await at(), /^card/, 'focus stays in the hand'); await key('ArrowRight'); const c = await at(); assert.match(c, /^card/); await key('Enter'); assert.equal(await page.locator('.hc.selected').count(), 1); await key('Enter'); }
        await page.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).moves[0].length > n, [K + 'match', g.moves[0].length]);
      }
      await key('Escape'); assert.equal(await page.locator('.panel').count(), 1);
      for (let i = 0; i < 12; i++) { await key('Tab'); assert.ok(await page.evaluate(() => document.querySelector('.panel').contains(document.activeElement))); }
      await key('Escape'); assert.equal(await page.locator('.panel').count(), 0); await t.done();
    },
    async 'each player’s panel tells only what the table knows'() {
      const t = await open('phone', { game: scene({}, g => yours(g, 'play') && g.past.length > 4, bidAll), opts: calm }), g = await load(t);
      await t.act('resume'); await t.act('player2'); const text = await t.page.locator('.panel').innerText(), shown = new Set([...g.p[2].bids, ...g.p[2].extra]);
      for (const b of g.p[2].bids) assert.ok(text.includes(title(b)));
      for (const c of g.p[2].hand) if (!shown.has(c)) assert.ok(!new RegExp(title(c) + '(?!\\d)').test(text)); await t.done();
    },
    async 'a new game asks before dropping the old one'() {
      const t = await open('phone', { game: scene({}, g => yours(g, 'play')) }), { page } = t;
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
