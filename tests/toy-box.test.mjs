import test from 'node:test';
import assert from 'node:assert/strict';
import { maps, tag, deal, options, step, legal, connected, phase, validSave } from '../games/toy-box/engine.mjs';
import { choose, believed } from '../games/toy-box/bot.mjs';

const id = c => c.charCodeAt(0) - 65, BLUE = 0, RED = 8;
// A board set by hand. put: { base: [stack, bottom first] }. Blue is to move.
function scene(m, { put = {}, hands = [[], []], decks = [[], []], bins = [[], []], score = [0, 0] }) {
  const s = deal(m, 0);
  for (const [base, stack] of Object.entries(put)) s.st[id(base)] = stack;
  return { ...s, h: hands.map(a => [...a]), d: decks.map(a => [...a]), bin: bins.map(a => [...a]), score };
}
const play = (s, k, base) => {
  assert.ok(options(s).some(a => a.t === 'play' && a.k === k && a.j === id(base)), `${base} is open to card ${k}`);
  return step(s, { t: 'play', k, j: id(base) });
};
const targets = (s, k = 0) => options(s).filter(a => a.t === 'play' && a.k === k).map(a => tag(a.j)).join('');
const count = (s, p) => s.st.flat().filter(v => v >> 3 === p).length + s.bin[p].length + s.h[p].length + s.d[p].length;

test('every board is one connected map that is the same for both teams', () => {
  for (const [i, b] of maps.entries()) {
    const seen = [0];
    for (const a of seen) for (const n of b.adj[a]) if (!seen.includes(n)) seen.push(n);
    assert.equal(seen.length, b.xy.length, b.name);
    if (i === 4) continue; // Castaway Keys is lopsided on purpose
    const twin = b.xy.map(([x, y]) => b.xy.findIndex(([u, v]) => u === 1000 - x && v === 600 - y));
    assert.ok(twin.every(t => t >= 0), b.name);
    for (const [a, c] of b.edges) assert.ok(b.adj[twin[a]].includes(twin[c]), `${b.name} ${tag(a)}${tag(c)}`);
    for (const j of b.special) assert.ok(b.special.includes(twin[j]));
    b.limit.forEach((l, j) => assert.equal(b.limit[twin[j]], l));
    const key = r => r.w + ':' + [...r.need].sort((x, y) => x - y);
    const regions = b.regions.map(key);
    for (const r of b.regions) assert.ok(regions.includes(key({ w: r.w, need: r.need.map(j => twin[j]) })));
  }
});

test('the first player is dealt three toys and the second four', () => {
  const s = deal(0, 1);
  assert.deepEqual([s.h[1].length, s.h[0].length, s.d[1].length, s.d[0].length], [3, 4, 17, 16]);
});

test('toys need a route, and a higher number to cover a rival', () => {
  const s = scene(0, { hands: [[5, 7, 0, 4], [1]], put: { A: [RED + 5] } });
  assert.equal(targets(s, 0), 'M'); assert.equal(targets(s, 1), 'AM'); assert.equal(targets(s, 2), 'AM');
  assert.equal(targets(s, 3), 'BCDEFGIKLMNOPQ', 'Scout lands anywhere open, but not on a rival 5 or a fort');
  const pip = scene(0, { hands: [[1], []], put: { A: [RED] } });
  assert.equal(targets(pip), 'AM', 'any rank covers Pip');
});

test('Scout still needs a route to take a fort', () => {
  const s = scene(0, { hands: [[4], [1]] }), red = id('J');
  assert.ok(!legal(s, 0, 4, red, connected(s, 0)));
  s.st[id('E')] = [BLUE + 1]; // next to the fort but cut off
  assert.ok(!legal(s, 0, 4, red, connected(s, 0)));
});

test('reaching a rival fort wins at once', () => {
  const s = scene(1, { hands: [[1], [1]], put: Object.fromEntries([..."AGBHCIDJE"].map(b => [b, [1]])), score: [0, 0] });
  assert.deepEqual(play(s, 0, 'K').end, { p: 0, why: 'fort', j: id('K') });
});

test('a region is claimed once and its medals are kept', () => {
  let s = scene(1, { hands: [[7], [0, 1]], decks: [[1], [1]], put: { A: [7], B: [7] } });
  s = play(s, 0, 'G');
  assert.equal(s.score[0], 1);
  assert.equal(s.own.filter(p => p === 0).length, 1);
  s.p = 1; s.q = []; s.st[id('L')] = [RED + 1]; // Red covers one of the bases
  s = step(s, { t: 'play', k: 1, j: id('P') });
  assert.equal(s.score[0], 1);
});

test('reaching the medal goal ends the game', () => {
  const s = play(scene(1, { hands: [[7], [1]], decks: [[1], [1]], put: { A: [7], B: [7] }, score: [7, 0] }), 0, 'G');
  assert.deepEqual(s.end, { p: 0, why: 'medals' });
});

test('drawing stops at eight in hand', () => {
  const s = scene(0, { hands: [[7, 7, 7, 6, 6, 6, 5], [1]], decks: [[1, 2, 3], [1]] });
  assert.equal(step(s, { t: 'draw' }).h[0].length, 8);
  s.h[0].push(5);
  assert.ok(!options(s).some(a => a.t === 'draw'));
});

test('extra plays come before base powers', () => {
  let s = scene(1, { hands: [[2, 7], [1]], decks: [[3], [3]], put: { L: [1] } });
  s = play(s, 0, 'G');
  assert.equal(phase(s), 'extra'); assert.equal(s.p, 0);
  s = play(s, 0, 'A');
  assert.equal(phase(s), 'bonus');
  s = step(s, { t: 'bonus' });
  assert.deepEqual(s.h[0], [3]); assert.equal(s.p, 1);
});

test('Blitz uncovers whatever is underneath', () => {
  let s = scene(0, { hands: [[3], [1]], put: { J: [], E: [RED + 6] } });
  assert.equal(phase(play(s, 0, 'A')), 'main', 'with no rival in reach the power is passed over');
  s = scene(0, { hands: [[3], [1]], put: { A: [4], F: [2, RED + 6] } });
  s = step(play(s, 0, 'A'), { t: 'hit', j: id('F') });
  assert.deepEqual(s.st[id('F')], [2]); assert.deepEqual(s.bin[1], [6]);
});

test('Zapp discards one toy and keeps a pin on the right card', () => {
  const s = scene(0, { hands: [[5], [1, 2, 3]] }); s.lock[1] = [2];
  const n = step(play(s, 0, 'A'), { t: 'zap' }, () => 0);
  assert.deepEqual(n.h[1], [2, 3]); assert.deepEqual(n.bin[1], [1]); assert.deepEqual(n.lock[1], [1]);
});

test('a pinned toy sits out one turn', () => {
  let s = scene(5, { hands: [[7, 7], [4, 6]], decks: [[1, 1], [1, 1]], put: { A: [7], D: [7] } });
  s = step(play(s, 0, 'E'), { t: 'pin', k: 0 });
  assert.equal(s.p, 1); assert.equal(targets(s, 0), ''); assert.notEqual(targets(s, 1), '');
  s = step(s, { t: 'draw' });
  assert.deepEqual(s.lock[1], []);
});

test('Ember Crater pushes a rival without setting off its power', () => {
  let s = scene(2, { hands: [[7], [1]], put: { B: [7], C: [7], D: [], E: [RED + 1] } });
  s = step(play(s, 0, 'D'), { t: 'push', j: id('E'), to: id('J') });
  assert.deepEqual(s.st[id('J')], [RED + 1]); assert.equal(s.p, 1); assert.equal(phase(s), 'main');
});

test('Splash Lagoon gates admit only their own ranks', () => {
  const s = scene(6, { hands: [[1, 0, 3], [1]], put: { G: [6] } });
  assert.ok(targets(s, 0).includes('B')); assert.ok(!targets(s, 1).includes('B')); assert.ok(!targets(s, 2).includes('B'));
});

test('Orbit Station shields cancel powers and Scout’s jump', () => {
  const s = scene(7, { hands: [[4, 1], [1]], decks: [[1, 1], []], put: { C: [6] } });
  assert.ok(targets(s, 0).includes('J')); assert.doesNotMatch(targets(s, 0), /[GHI]/, 'not by jumping');
  s.st[id('E')] = [6];
  assert.match(targets(s, 0), /GHI/, 'by route');
  assert.equal(phase(play(s, 1, 'H')), 'main');
});

test('someone who can neither play nor draw ends the game', () => {
  const s = step(scene(0, { hands: [[7], []], decks: [[1], []], score: [1, 2] }), { t: 'play', k: 0, j: id('A') });
  assert.deepEqual(s.end, { p: 1, why: 'stuck', stuck: 1 });
  assert.equal(play(scene(0, { hands: [[7], []], decks: [[1], []] }), 0, 'A').end.p, 0, 'a tie goes to the last to move');
});

test('random games always finish with every toy accounted for', () => {
  for (let g = 0; g < 800; g++) {
    let s = deal(g % 8), moves = 0;
    while (!s.end) {
      assert.ok(validSave(JSON.parse(JSON.stringify(s))));
      const a = options(s);
      s = step(s, a[Math.floor(Math.random() * a.length)]);
      assert.ok(count(s, 0) === 20 && count(s, 1) === 20 && s.h.every(h => h.length <= 8) && ++moves < 600);
    }
  }
});

test('broken saves are refused', () => {
  const s = deal(3);
  assert.ok(validSave(s));
  for (const bad of [null, {}, { ...s, m: 9 }, { ...s, st: [] }, { ...s, h: [[9], s.h[1]] }, { ...s, d: [[], []] }]) assert.ok(!validSave(bad));
});

test('the bot plans only with what it can see', () => {
  const s = deal(0, 0), x = believed(s, 0);
  assert.deepEqual(x.h[0], s.h[0]); assert.equal(x.h[1].length, 4); assert.equal(x.d[1].length, 16);
});

test('every bot level plays legal games to the end', () => {
  const key = a => JSON.stringify(a);
  for (let g = 0; g < 24; g++) {
    let s = deal(g % 8);
    while (!s.end) {
      const a = choose(s, g % 3, 6);
      assert.ok(options(s).some(o => key(o) === key(a)));
      s = step(s, a);
    }
  }
});

test('the bot takes an open fort, and higher levels win more', () => {
  const s = scene(1, { hands: [[1, 7], [1]], decks: [[1], [1]], put: Object.fromEntries([..."AGBHCIDJE"].map(b => [b, [1]])), score: [0, 0] });
  for (const level of [0, 1, 2]) assert.equal(choose(s, level, 6).j, id('K'));
  const wins = (hi, lo, games) => {
    let n = 0;
    for (let g = 0; g < games; g++) {
      let t = deal(g % 8, g >> 3 & 1); const me = g >> 4 & 1;
      while (!t.end) t = step(t, choose(t, t.p === me ? hi : lo, 12));
      n += t.end.p === me;
    }
    return n / games;
  };
  assert.ok(wins(1, 0, 48) > .7, 'Clever beats Rookie');
  assert.ok(wins(2, 1, 32) > .55, 'Expert beats Clever');
});
