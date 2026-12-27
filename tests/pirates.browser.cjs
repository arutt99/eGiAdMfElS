// Run with Playwright installed, or set PLAYWRIGHT_MODULE to its package directory.
// Each session below has its own browser storage, so they all run at the same time.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.PIRATES_URL || 'http://127.0.0.1:4173/games/pirates/';
const PHONE = { width: 390, height: 844 };
const middle = el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };

(async () => {
  const engine = await import('../games/pirates/engine.mjs');
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  fs.mkdirSync(path.join('tmp', 'pirates-qa'), { recursive: true });

  function fixture({ draw = ['mermaid-8'], play = [], banks = [[], []] } = {}, variants = {}, traits) {
    const s = engine.newGame(Math.random, variants); const mermaid = Boolean(variants.mermaid);
    const all = engine.allCards(mermaid); const get = id => all.find(c => c.id === id);
    s.active = 0; s.deck = draw.map(get).reverse(); s.play = play.map(get); s.banks = banks.map(b => b.map(get));
    const used = [...draw, ...play, ...banks.flat()]; s.discard = all.filter(c => !used.includes(c.id));
    s.seenDraw = all.filter(c => c.value > engine.lowValue(c.suit, mermaid) && !draw.includes(c.id)).map(c => c.id);
    if (traits) { s.traits = traits; s.phase = 'play'; }
    assert.ok(engine.validSave(s)); return s;
  }

  async function session(options = {}) {
    const context = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...options });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(base); await page.locator('.start-button').waitFor();
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('pirates.v1')));
    return {
      context, page, errors, read,
      shot: name => page.screenshot({ path: path.join('tmp', 'pirates-qa', `${name}.png`) }),
      async load(s, fast = true) {
        await page.evaluate(([s, fast]) => { localStorage.setItem('pirates.v1', JSON.stringify(s)); localStorage.setItem('pirates.fast', String(fast)); }, [s, fast]);
        await page.reload(); await page.locator('[data-action="resume"]').click();
      },
      async noOverflow() { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow'); },
      // The table is one screen: nothing scrolls, and every control can really be pressed.
      async fits(label) {
        const problems = await page.evaluate(() => {
          const out = [], doc = document.documentElement;
          if (doc.scrollHeight > innerHeight || doc.scrollWidth > innerWidth) out.push(`page scrolls: ${doc.scrollWidth}x${doc.scrollHeight}`);
          for (const el of document.querySelectorAll('.draw-pile,.action-dock>*,.score,.topbar .round-button,.play-grid .loot-card,.choice-panel:not(.wide) .loot-card')) {
            const r = el.getBoundingClientRect(), name = el.className;
            if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`off screen: ${name}`);
          }
          const table = document.querySelector('.table').getBoundingClientRect();
          for (const el of document.querySelectorAll('.play-grid .loot-card,.choice-panel:not(.wide) .loot-card,.piles>*')) {
            const r = el.getBoundingClientRect();
            if (r.left < table.left - 2 || r.top < table.top - 2 || r.right > table.right + 2 || r.bottom > table.bottom + 2) out.push(`outside the table: ${el.className} ${el.dataset.id || ''}`);
          }
          const dock = document.querySelector('.action-dock>*'), r = dock.getBoundingClientRect();
          if (!dock.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) out.push('the dock is covered');
          return out;
        });
        assert.deepEqual(problems, [], label);
      },
      async dragCard(id, to) {
        const from = await page.locator(`.bank-slot[data-drag-card="true"][data-id="${id}"]`).evaluate(middle);
        await page.mouse.move(from.x, from.y); await page.mouse.down();
        await page.mouse.move(from.x + (to.x > from.x ? 12 : -12), from.y); await page.mouse.move(to.x, to.y);
        await page.mouse.up();
      },
      settled: () => page.waitForFunction(() => JSON.parse(localStorage.getItem('pirates.v1')).phase !== 'turnEnd'),
      async done() { assert.deepEqual(errors, []); await context.close(); },
    };
  }

  const banks = [['mermaid-9', 'mermaid-5', 'oracle-4', 'cannon-5'], ['sword-7', 'map-7', 'key-6', 'kraken-4']];
  const table = () => fixture({ draw: ['map-6', 'mermaid-8', 'hook-5', 'sword-3'], play: ['key-7', 'anchor-6', 'chest-5'], banks });

  async function titleAndLayouts() {
    const t = await session(), { page } = t;
    await t.noOverflow(); await t.shot('01-title-390');
    await page.locator('[data-action="help"]').last().click(); await page.locator('#sheet[open]').waitFor();
    assert.equal(await page.locator('.suit-guide article').count(), 10); await t.shot('02-guide');
    await page.keyboard.press('Escape'); assert.equal(await page.locator('#sheet[open]').count(), 0);
    for (const [width, height] of [[320, 568], [375, 667], [430, 932], [768, 1024], [844, 390], [1280, 800]]) {
      await page.setViewportSize({ width, height }); await t.noOverflow();
      assert.ok(await page.locator('.learn-button').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), `every title control is on screen at ${width}x${height}`);
    }
    const sizes = [[320, 568], [375, 553], [390, 664], [390, 844], [430, 932], [768, 1024], [568, 320], [844, 390], [932, 430], [1024, 768], [1280, 800], [1920, 1080]];
    const full = fixture({ draw: ['mermaid-9'], play: engine.SUITS.map(suit => `${suit.id}-${suit.id === 'mermaid' ? 8 : 6}`) });
    for (const [name, state] of [['haul', table()], ['ten-suits', full]]) {
      await t.load(state);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(500);
        await t.fits(`${name} at ${width}x${height}`);
        if (width !== 1920) await t.shot(`03-${name}-${width}x${height}`);
      }
      if (name === 'ten-suits') assert.equal(await page.locator('.play-grid .loot-card').count(), 10);
    }
    await t.load(table()); await page.setViewportSize(PHONE);
    await page.locator('.draw-pile').click(); await page.locator('.choice-grid').waitFor();
    for (const [width, height] of [[320, 568], [390, 664], [844, 390], [568, 320], [1280, 800]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(500);
      await t.fits(`Map choice at ${width}x${height}`); await t.shot(`04-map-choice-${width}`);
    }
    await t.done();
  }

  // The haul is one horizontal row: cards never change size and never drop below.
  async function splay() {
    const t = await session(), { page } = t, draw = ['anchor', 'key', 'chest', 'mermaid', 'oracle', 'kraken', 'hook', 'cannon', 'sword', 'map'].map(suit => `${suit}-5`);
    for (const [width, height] of [[390, 844], [390, 664], [320, 568], [768, 1024], [844, 390], [1280, 800]]) {
      await page.setViewportSize({ width, height }); await t.load(fixture({ draw: [...draw, 'key-7'], banks: [['mermaid-9'], []] }));
      let size;
      for (let n = 1; n <= 8; n++) {
        await page.locator('.draw-pile').click();
        const offered = page.locator('[data-action="choose"]');
        if (n === 7) { await offered.first().click(); break; } // The Hook drags a second Mermaid in and busts.
        const cards = await page.locator('.play-grid .loot-card').evaluateAll(els => { els.forEach(el => el.getAnimations().forEach(a => a.finish())); return els.map(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]); });
        size ||= cards[0].slice(1).join();
        assert.equal(cards.length, n);
        cards.forEach((c, i) => {
          assert.equal(c.slice(1).join(), size, `card ${i + 1} of ${n} keeps its size and row at ${width}x${height}`);
          if (i) assert.ok(c[0] - cards[i - 1][0] >= 15, `card ${i + 1} of ${n} lands to the right at ${width}x${height}`);
        });
        await t.fits(`${n} cards at ${width}x${height}`);
        if ([1, 3, 6].includes(n)) await t.shot(`11-splay-${width}x${height}-${n}`);
      }
    }
    await t.done();
  }

  async function abilities() {
    const t = await session(), { page, read } = t;
    await t.load(table());
    assert.equal(await page.locator('.draw-button').count(), 0, 'bottom draw button removed');
    assert.equal(await page.locator('.draw-pile[data-action="draw"]').count(), 1, 'deck is the draw control');
    // A finished turn hands the table over without a tap.
    await page.locator('[data-action="collect"]').click();
    assert.equal((await read()).phase, 'turnEnd');
    assert.equal(await page.locator('.turn-receipt').count(), 1, 'the turn result is shown while it hands over');
    assert.match(await page.locator('.outcome').innerText(), /^\+\d+/, 'the haul is announced on the table');
    await t.settled();
    assert.equal((await read()).active, 1, 'Rook takes the helm on its own');
    await t.load(table());
    await page.locator('[data-action="draw"]').click(); await page.locator('.choice-grid').waitFor(); await t.noOverflow();
    const choiceState = await read();
    assert.equal(choiceState.choice.type, 'map');
    await page.reload(); await page.locator('[data-action="resume"]').click();
    assert.deepEqual(await read(), choiceState, 'pending Map choice survives reload');
    await page.locator('.choice-grid [data-action="choose"]').first().click();
    await page.locator('[data-action="menu"]').click(); await page.locator('[data-action="log"]').click(); assert.ok(await page.locator('.voyage-log article').count() > 0);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="bank"][data-player="0"]').click(); assert.equal(await page.locator('.bank-list>div').count(), 10); await page.keyboard.press('Escape');

    await t.load(fixture({ draw: ['hook-5'], banks: [['key-7'], []] }));
    await page.locator('.draw-pile').click();
    assert.equal(await page.locator('.choice-panel').count(), 0, 'bank abilities do not open a choice panel');
    // The whole table takes the card, not one small box inside it.
    const corner = await page.locator('.table[data-drop-target="play"]').evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width - 12, y: r.y + r.height - 8 }; });
    await t.dragCard('key-7', corner);
    assert.equal((await read()).choice, null, 'Hook resolves by dragging anywhere onto the table');
    // A plain tap does the same job as the drag.
    await t.load(fixture({ draw: ['sword-5'], banks: [[], ['key-7', 'map-6']] }));
    await page.locator('.draw-pile').click();
    await page.locator('.bank-slot.target[data-id="key-7"]').tap();
    assert.deepEqual((await read()).play.map(c => c.id), ['sword-5', 'key-7'], 'Sword resolves with a tap');

    const cannon = () => fixture({ draw: ['cannon-4'], banks: [[], ['anchor-3', 'hook-3', 'key-7', 'map-6', 'mermaid-8']] });
    const target = id => page.locator(`.bank-slot[data-drag-card="true"][data-id="${id}"]`).evaluate(middle);
    await t.load(cannon()); await page.locator('.draw-pile').click();
    assert.equal(await page.locator('.cannon-drop').count(), 1, 'Cannon renders a discard rail');
    await t.shot('05-cannon');
    const start = await target('key-7');
    await t.dragCard('key-7', { x: start.x + 30, y: start.y + 20 });
    assert.equal((await read()).choice?.type, 'cannon', 'a short nudge does not fire the Cannon');
    // The rightmost card already sits under the rail, where a nudge used to count as a shot.
    const edge = await target('mermaid-8');
    assert.ok(edge.x > await page.locator('.cannon-drop').evaluate(el => el.getBoundingClientRect().x), 'the last card starts under the rail');
    await t.dragCard('mermaid-8', { x: edge.x + 14, y: edge.y + 10 });
    assert.equal((await read()).choice?.type, 'cannon', 'a nudge under the rail does not fire the Cannon');
    // A long swipe to the right fires, without having to land on the rail itself.
    const first = await target('anchor-3');
    const swipe = { x: first.x + 100, y: first.y };
    assert.ok(swipe.x < await page.locator('.cannon-drop').evaluate(el => el.getBoundingClientRect().x), 'the swipe ends short of the rail');
    await t.dragCard('anchor-3', swipe);
    const fired = await read();
    assert.equal(fired.choice, null, 'Cannon fires on a swipe to the right');
    assert.ok(fired.discard.some(c => c.id === 'anchor-3'));
    await t.done();
  }

  // Follow the real buttons for an entire match. The app runs Rook on its normal timer.
  async function match(name, variants, options) {
    const t = await session(options), { page, read } = t;
    const start = engine.newGame(Math.random, variants);
    if (variants.traits) engine.act(start, { type: 'trait', id: start.offer[0][0] });
    await page.evaluate(v => localStorage.setItem('pirates.variants', JSON.stringify(v)), variants); // as the title toggles would
    start.active = 0; await t.load(start);
    let steps = 0, checked = 0;
    while (++steps < 600) {
      const state = await read();
      if (state.phase === 'over') break;
      if (state.phase === 'turnEnd') { await t.settled(); continue; }
      if (state.active === 1) { await page.waitForTimeout(120); continue; }
      const action = engine.botAction(state);
      if (action.type !== 'choose') await page.locator(`[data-action="${action.type}"]`).click();
      else {
        const source = page.locator(`.bank-slot[data-drag-card="true"][data-id="${action.id}"]`);
        if (await source.count()) await t.dragCard(action.id, await page.locator(state.choice.type === 'cannon' ? '.cannon-drop' : '.table[data-drop-target="play"]').evaluate(middle));
        // A tucked card is tapped on the edge that shows.
        else await page.locator(`[data-action="choose"][data-id="${action.id}"]`).click({ position: { x: 9, y: 30 } });
      }
      assert.notDeepEqual(await read(), state, `${name}: ${action.type} was accepted`);
      if (++checked % 4 === 0) await t.noOverflow();
    }
    const final = await read(); assert.equal(final.phase, 'over'); assert.ok(engine.validSave(final));
    await page.locator('.results-sheet[open]').waitFor(); await page.waitForTimeout(1300); await t.shot(`06-results-${name}`);
    assert.equal(await page.locator('.score-breakdown>div').count(), 11);
    assert.deepEqual(await page.locator('[data-final]').allInnerTexts(), [0, 1].map(n => String(engine.scoreOf(final, n))), 'final scores finish counting on the exact totals');
    await page.locator('#sheet .round-button[data-action="close"]').click(); await page.waitForTimeout(1700);
    assert.equal(await page.locator('#sheet[open]').count(), 0, 'closed results stay closed');
    assert.deepEqual(await page.locator('[data-score]').allInnerTexts(), [1, 0].map(n => String(engine.scoreOf(final, n))));
    await page.locator('[data-action="results"]').click();
    await page.locator('[data-action="start"]').click(); assert.equal((await read()).phase, variants.traits ? 'traitPick' : 'play');
    await t.done();
    return { name, steps, scores: [0, 1].map(n => engine.scoreOf(final, n)) };
  }

  async function menusAndVariants() {
    const t = await session(), { page, read } = t;
    await page.locator('[data-action="start"]').click();
    await page.locator('[data-action="menu"]').click(); await page.locator('[data-action="restart"]').click();
    const before = await read(); await page.locator('#sheet [data-action="close"]').last().click(); assert.deepEqual(await read(), before);
    // Sound is a remembered choice, and both controls agree about it.
    await page.locator('.topbar [data-action="sound"]').click();
    assert.equal(await page.locator('.topbar [data-action="sound"]').getAttribute('aria-pressed'), 'false');
    await page.reload();
    assert.equal(await page.locator('.topbar [data-action="sound"]').getAttribute('aria-pressed'), 'false', 'mute survives reload');
    await page.locator('[data-action="resume"]').click();
    await page.locator('[data-action="menu"]').click(); await page.locator('.menu-list [data-action="sound"]').click();
    assert.match(await page.locator('.menu-list [data-action="sound"]').innerText(), /On/);
    await page.locator('[data-action="home"]').click(); await page.locator('[data-action="resume"]').waitFor();
    // Back on the title screen the guide follows the toggles, not the voyage left behind.
    await page.locator('.variant-toggle[data-variant="traits"]').click();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.variant), 'traits', 'a toggle keeps the focus');
    await page.locator('.learn-button').click();
    assert.equal(await page.locator('.trait-guide article').count(), 17);
    await page.keyboard.press('Escape');
    // Both variants are opt-in from the title screen and change how a voyage deals.
    await page.evaluate(() => { localStorage.removeItem('pirates.v1'); localStorage.removeItem('pirates.variants'); });
    await page.reload();
    assert.equal(await page.locator('.variant-toggle').count(), 2, 'the title screen offers both variants');
    await page.locator('.variant-toggle[data-variant="traits"]').click();
    await page.locator('.variant-toggle[data-variant="mermaid"]').click();
    assert.equal(await page.locator('.variant-toggle.on').count(), 2);
    await t.noOverflow(); await t.shot('07-variants-on');
    await page.locator('[data-action="start"]').click();
    assert.equal((await read()).phase, 'traitPick', 'traits open with a draft');
    assert.equal(await page.locator('.trait-card').count(), 2);
    await t.noOverflow(); await t.shot('08-trait-draft');
    await page.locator('.trait-card').first().click();
    const drafted = await read();
    assert.equal(drafted.phase, 'play'); assert.ok(drafted.traits.every(Boolean), 'both captains keep a trait');
    assert.equal(await page.locator('.trait-tag').count(), 2, 'both traits stay visible on the table');
    // A Mermaid picks its replay straight out of the haul, and a Siren takes the card instead.
    await t.load(fixture({ draw: ['mermaid-7'], play: ['cannon-3', 'key-4'], banks: [[], ['chest-6']] }, { traits: true, mermaid: true }, ['golden-scales', 'siren']));
    await page.locator('.draw-pile').click();
    assert.equal((await read()).choice.type, 'mermaid');
    assert.equal(await page.locator('.play-grid .loot-card.target[data-action="choose"]').count(), 2, 'the earlier cards become the targets');
    await t.noOverflow(); await t.shot('09-mermaid-replay');
    await page.locator('.play-grid .loot-card.target').first().click();
    const claimed = await read();
    assert.equal(claimed.choice, null);
    assert.ok(claimed.banks[1].some(c => c.id === 'cannon-3'), 'the Siren banks the card the Mermaid selected');
    // A Navigator's long list leads with the cards that are safe to play.
    await t.load(fixture({ draw: ['map-6', 'mermaid-7'], play: ['key-7', 'anchor-6'] }, { traits: true }, ['navigator', 'parry']));
    await page.locator('.draw-pile').click(); await page.locator('.choice-panel.wide').waitFor();
    const risky = await page.locator('.choice-grid .loot-card').evaluateAll(els => els.map(el => el.classList.contains('danger')));
    assert.deepEqual(risky, [...risky].sort((a, b) => a - b));
    await page.locator('.choice-grid .loot-card').last().scrollIntoViewIfNeeded(); await page.locator('.choice-grid .loot-card').last().click();
    assert.equal((await read()).choice, null);
    // Storage-denied browsers can still start and play.
    const blocked = await t.context.newPage(); await blocked.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('disabled'); }; });
    await blocked.goto(base); await blocked.locator('[data-action="resume"], [data-action="start"]').first().click();
    await blocked.locator('[data-action="menu"]').click(); await blocked.locator('[data-action="restart"]').click(); await blocked.locator('#sheet [data-action="start"]').click();
    assert.equal(await blocked.locator('.storage-warning').count(), 1);
    await t.done();
  }

  // The same table with only a keyboard, and with animation switched off.
  async function keyboardAndStillness() {
    const t = await session({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' }), { page, read } = t;
    await t.load(fixture({ draw: ['cannon-6', 'key-5', 'oracle-5'], play: ['key-7'], banks: [['hook-3'], ['map-6']] }));
    await page.locator('.draw-pile').focus(); await page.keyboard.press('Enter');
    assert.equal((await read()).choice.type, 'cannon');
    await page.locator('.bank-slot.target').focus(); await page.keyboard.press('Enter');
    assert.equal((await read()).choice, null);
    await page.locator('.draw-pile').focus(); await page.keyboard.press('Enter');
    assert.equal((await read()).result.busted, true);
    assert.match(await page.locator('.outcome').innerText(), /Bust/); await t.shot('10-bust-still');
    assert.match(await page.locator('#announcer').textContent(), /You bust\. 0 cards banked, \+0 points\./);
    assert.equal(await page.locator('#fx>*').count(), 0, 'reduced motion throws nothing around');
    await t.settled();
    await t.done();
  }

  const [, , base1, both] = await Promise.all([
    titleAndLayouts(), abilities(),
    match('phone', {}), match('desktop-variants', { traits: true, mermaid: true }, { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }),
    menusAndVariants(), keyboardAndStillness(), splay(),
  ]);
  console.log(JSON.stringify({ result: 'PASS', matches: [base1, both] }));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
