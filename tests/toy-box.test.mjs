import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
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

// Copied off the printed boards by hand, apart from the engine, so a slip in either one shows up.
// paths, regions as medals:bases, special bases, blue and red headquarters, medal goal.
const PRINTED = [
  ['Willow Crossing', 'AH AF BF BC CF CG CD DG EG EJ FI GI HM KM KN KI KO NO IL LO LP OP LQ JQ', '1:BCF 1:CDG 3:AFIKM 2:CFGI 3:EGILQ 2:IKLO 1:KNO 1:LOP', 'BDNP', 'H', 'J', 7],
  ['Ribbon Skies', 'AB BC CD DE AF AG BG BH CH CI DI DJ EJ EK FL GL GM HM HN IN IO JO JP KP LM MN NO OP', '1:ABG 1:BCH 1:CDI 1:DEJ 1:AGL 2:BGHM 2:CHIN 2:DIJO 1:EJP 1:GLM 1:HMN 1:INO 1:JOP', 'GHIJ', 'F', 'K', 8],
  ['Ember Crater', 'AB BC CD DE AF BF CH DI EJ FG GH HI IJ FK GL HM JN JO KL LM MN NO', '3:BCFGH 2:CDHI 2:DEIJ 2:FGKL 2:GHLM 3:HIJMN', 'DL', 'A', 'O', 7],
  ['Lantern Hollow', 'AB AD BD BG BE CD CF DF EG FG FH FI GI GJ HK IK IL JL KL KM KP LN LO MP NO NP NQ PQ', '1:CDF 2:BDFG 1:BEG 1:FGI 2:FHIK 2:GIJL 1:IKL 1:KMP 2:KLNP 1:LNO', 'CEMO', 'A', 'Q', 7],
  ['Castaway Keys', 'AD AC DE CE CF EG GH GI IJ HJ IK KO JO FH JL FL FM BM MN LN', '1:CDE 3:CEFGH 2:GHIJ 1:IJK 2:FHJL 2:FLMN', '', 'AB', 'O', 5],
  ['Tumbleweed Gulch', 'AB BC AD CF DE EF DG DH EH EI FI FJ GK HK HL IL IM JM KL LM KN MP NO OP', '3:ACDEF 1:DEH 1:EFI 2:DGHK 2:EHIL 2:FIJM 1:HKL 1:ILM 3:KLMNP', 'EGJL', 'B', 'O', 8],
  ['Splash Lagoon', 'AG BG BH BC CD DE CI EI EJ FJ GH HI IJ JK HL HM IM IO MN NO OP JP KP KQ', '1:BGH 2:BCHI 2:CDEI 1:EIJ 1:HIM 2:IMNO 2:IJOP 1:JKP', 'BDINP', 'AL', 'FQ', 6],
  ['Orbit Station', 'AB AC BE BF CE CD DE DG EF EG EH EI FI GH HI GJ GK HK IK IL JK KL JN KN KM LM MO NO', '1:BCE 1:CDE 1:BEF 1:DEG 1:EFI 1:EGH 1:EHI 1:GJK 1:GHK 1:HIK 1:IKL 1:JKN 1:KLM 1:KMN', 'GHI', 'A', 'O', 7],
];
test('every board matches the printed one', () => {
  const sorted = s => [...s].sort().join('');
  PRINTED.forEach(([name, paths, regions, special, blue, red, goal], i) => {
    const b = maps[i], names = a => a.map(tag);
    assert.equal(b.name, name);
    assert.deepEqual(b.edges.map(e => sorted(names(e))).sort(), paths.split(' ').map(sorted).sort(), name + ' paths');
    assert.deepEqual(b.regions.map(r => r.w + ':' + sorted(names(r.need))).sort(), regions.split(' ').map(r => r.slice(0, 2) + sorted(r.slice(2))).sort(), name + ' regions');
    assert.equal(sorted(names(b.special)), special, name + ' special bases');
    assert.deepEqual(b.hq.map(h => sorted(names(h))), [blue, red], name + ' forts');
    assert.equal(b.goal, goal, name + ' goal');
  });
  assert.deepEqual(maps[6].limit.map((l, i) => l && tag(i) + l).filter(Boolean), ['B012', 'D0345', 'F067', 'I067', 'L067', 'N0345', 'P012']);
  assert.ok(maps.every((b, i) => i === 6 || b.limit.every(l => !l)), 'only the pool has number gates');
});

test('every board has its pictures', () => {
  const views = m => ['wide', 'tall', ...(m === 4 ? ['wideflip', 'tallflip'] : [])].map(v => `board-${m}-${v}`);
  for (const n of maps.flatMap((_, m) => [...views(m), `thumb-${m}`, `fort-${m}-0`, `fort-${m}-1`])) assert.ok(existsSync(new URL(`../games/toy-box/assets/${n}.webp`, import.meta.url)), n);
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

test('Splash Lagoon gates admit only the ranks on their sign, and Pip is on every sign', () => {
  const s = scene(6, { hands: [[1, 0, 3], [1]], put: { G: [6] } });
  assert.ok(targets(s, 0).includes('B')); assert.ok(targets(s, 1).includes('B')); assert.ok(!targets(s, 2).includes('B'));
  // The gated red fort is F, the open one Q.
  const f = scene(6, { hands: [[0, 5, 6, 7], [1]], put: { G: [6], H: [6], I: [6], J: [6], K: [6] } });
  assert.deepEqual([0, 1, 2, 3].map(k => /F/.test(targets(f, k))), [true, false, true, true]);
  assert.deepEqual([0, 1, 2, 3].map(k => /Q/.test(targets(f, k))), [true, true, true, true]);
  assert.equal(play(f, 0, 'F').end.why, 'fort');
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
