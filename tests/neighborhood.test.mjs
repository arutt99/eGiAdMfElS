import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/neighborhood/engine.mjs';

function seed(n) { Math.random = () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = a => a[Math.random() * a.length | 0];
const [FENCE, PARK, POOL, WORKER, EXTEND, UPGRADE] = [0, 1, 2, 3, 4, 5];
const start = (o = {}) => G.newGame({ mode: 'solo', layout: 0, variant: 0, level: 0, skill: 1, names: ['You'], ...o });
// A solo turn with chosen cards: number from the first, action from the second.
function turn(n, a, setup = () => {}) {
  seed(1); const g = start(); g.offer = [{ n, a: FENCE }, { n: 8, a }, { n: 8, a: PARK }]; setup(g);
  const d = G.draft(g); assert.ok(G.step(g, d, 'number', 0)); assert.ok(G.step(g, d, 'action', 1)); return { g, d };
}
const fill = (b, r, from, numbers) => numbers.forEach((n, i) => { b.rows[r][from + i] = { n }; });
const fence = (b, r, ...at) => at.forEach(c => { b.fences[r][c] = true; });

test('the deck has 63 cards and a solo game deals three, keeping every plan check', () => {
  assert.equal(G.deck.length, 63);
  for (let i = 0; i < 6; i++) assert.ok(G.deck.filter(c => c.a === i).length >= 7);
  seed(2); const g = start();
  assert.equal(g.offer.length, 3);
  assert.deepEqual([...g.draw, ...g.discard].filter(c => c.check != null).map(c => c.check).sort(), [0, 1, 2]);
  assert.ok(g.draw.slice(0, 40).every(c => c.check == null), 'no check in the first cards');
});

test('numbers must rise from left to right, and a roundabout restarts them', () => {
  const row = Array(10).fill(null); row[4] = { n: 7 };
  assert.ok(G.playable(row, 3, 6)); assert.ok(!G.playable(row, 3, 7)); assert.ok(!G.playable(row, 5, 7)); assert.ok(G.playable(row, 5, 8));
  assert.ok(!G.playable(row, 4, 9), 'occupied');
  row[5] = { circle: true }; assert.ok(G.playable(row, 6, 1));
  assert.ok(!G.playable(row, 0, 18)); assert.ok(!G.playable(row, 0, -1));
});

test('solo takes the number and the action from different cards and gives the third away', () => {
  const { g, d } = turn(5, PARK);
  assert.equal(d.gi, 2); assert.ok(G.step(g, d, 'lot', 0, 2)); assert.equal(d.b.parks[0], 1); assert.equal(d.stage, 'review');
  assert.ok(G.commit(g, d)); assert.equal(g.gifts.length, 1); assert.equal(g.round, 2);
});

test('bots and pass and play use one whole card', () => {
  seed(3); const g = start({ mode: 'pass', names: ['A', 'B'] }), d = G.draft(g);
  G.step(g, d, 'number', 1); assert.deepEqual([d.ni, d.ai, d.stage], [1, 1, 'build']);
});

test('actions: fence, pool, worker, extend and upgrade', () => {
  let { g, d } = turn(5, FENCE); G.step(g, d, 'lot', 0, 2); assert.equal(d.stage, 'effect');
  assert.ok(!G.step(g, d, 'effect', 0, 0), 'the ends are fenced already'); assert.ok(G.step(g, d, 'effect', 1, 4)); assert.ok(d.b.fences[1][4]);
  ({ g, d } = turn(5, POOL)); G.step(g, d, 'lot', 0, 2); assert.equal(d.b.pools, 1);
  assert.ok(G.step(g, d, 'toggle')); assert.equal(d.b.pools, 0); assert.ok(G.step(g, d, 'toggle')); assert.equal(d.b.pools, 1);
  ({ g, d } = turn(5, POOL)); G.step(g, d, 'lot', 0, 0); assert.equal(d.b.pools, 0, 'not a pool site');
  ({ g, d } = turn(1, WORKER)); assert.ok(!G.step(g, d, 'worker', -2, true)); assert.ok(G.step(g, d, 'worker', 2, true)); G.step(g, d, 'lot', 0, 0);
  assert.equal(d.b.rows[0][0].n, 3); assert.equal(d.b.workers, 1);
  ({ g, d } = turn(5, EXTEND)); G.step(g, d, 'lot', 0, 2); assert.ok(G.step(g, d, 'effect', 0, 3, 2)); assert.deepEqual(d.b.rows[0][3], { n: 5, ext: true }); assert.equal(d.b.extensions, 1);
  ({ g, d } = turn(5, UPGRADE)); G.step(g, d, 'lot', 0, 2); assert.ok(G.step(g, d, 'effect', 2)); assert.equal(G.price(d.b, 2), 4);
});

test('a refusal is only offered when no printed number fits, and the third ends the game', () => {
  const { g } = turn(5, PARK); assert.ok(!G.canRefuse(g, G.draft(g)));
  const b = g.players[0]; b.rows.forEach(row => { row[0] = { n: 8 }; row.fill({ n: 9 }, 1, 2); }); b.refused = 2; g.offer.forEach(c => { c.n = 8; });
  const d = G.draft(g); assert.ok(G.canRefuse(g, d)); assert.ok(G.step(g, d, 'refuse')); assert.ok(G.step(g, d, 'give', 0)); G.commit(g, d);
  assert.ok(g.over);
});

test('scoring adds plans, parks, pools, workers, estates and penalties', () => {
  seed(4); const g = start({ mode: 'pass', names: ['A', 'B', 'C'] }), [a, b, c] = g.players;
  fill(a, 0, 0, [1, 2, 3]); fence(a, 0, 3); a.up[2] = 1; a.parks = [3, 0, 0]; a.pools = 2; a.extensions = 2; a.refused = 2; a.circles = 1; a.claims = [8, 0, 0]; a.workers = 3; b.workers = 3; c.workers = 1;
  assert.deepEqual(G.score(g, a).points.map(v => v + 0), [8, 10, 6, 7, 4, -3, -3, -3]);
  assert.equal(G.score(g, c).points[3], 4, 'next distinct count'); assert.equal(G.rank(0, [2]), 0);
});

test('a claimed plan locks its estates, and late claims pay less', () => {
  seed(5); const g = start(); g.plans[0] = { sizes: [2, 2], hi: 8, lo: 4 };
  const d = G.draft(g), b = d.b; fill(b, 0, 0, [1, 2, 3, 4]); fence(b, 0, 2, 4); d.stage = 'review';
  assert.ok(G.step(g, d, 'claim', 0, [])); assert.equal(b.claims[0], 8); assert.equal(b.rows[0].filter(h => h?.lock === 'A').length, 4);
  assert.ok(!G.step(g, d, 'claim', 0, [])); g.plans[1] = { sizes: [2], hi: 8, lo: 4 }; assert.equal(G.solution(b, g.plans[1]), null, 'locked estates cannot be reused');
  assert.ok(!G.effects(b, FENCE).some(([r, c]) => r === 0 && (c === 1 || c === 3)), 'or split'); g.taken[1] = true; assert.equal(G.worth(g, 1), 4);
});

// Worked examples and printed values from the rulebook.
test('rulebook p.13: the example sheet scores 83', () => {
  seed(7); const g = start({ mode: 'pass', names: ['Lyon', 'B', 'C'] }), [b, x, y] = g.players, B = n => ({ n, ext: true }), row = list => list.map(v => v == null ? null : typeof v === 'number' ? { n: v } : v);
  b.rows = [row([1, null, null, 5, 8, 9, 10, 11, 12, 14]), row([2, B(2), 4, 6, 8, 9, 10, 12, null, 15, 17]), row([0, 1, 3, 4, 7, 8, B(9), 9, B(9), 10, 13, 15])];
  fence(b, 0, 2, 4, 5); fence(b, 1, 1, 5, 8); fence(b, 2, 2, 4, 8);
  b.claims = [6, 3, 11]; b.parks = [0, 1, 5]; b.pools = 3; b.workers = 2; b.up = [1, 0, 0, 3, 0, 0]; b.extensions = 3; b.refused = 1; x.workers = 4; y.workers = 3;
  const s = G.score(g, b);
  assert.deepEqual(s.points.map(v => v + 0), [20, 20, 9, 1, 39, -6, 0, 0]); assert.deepEqual(s.counts, [2, 2, 1, 3, 1, 0]); assert.equal(s.total, 83);
});

test('rulebook p.11: worker places are shared, and nobody scores for none', () => {
  const all = [5, 5, 1, 0]; assert.deepEqual(all.map(n => G.rank(n, all)), [7, 7, 4, 0]);
});

test('rulebook p.11: estates over six homes neither score nor break ties', () => {
  seed(8); const g = start({ mode: 'pass', names: ['A', 'B'] }), a = g.players[0];
  fill(a, 0, 0, [1, 2, 3, 4, 5, 6, 7]); fence(a, 0, 7); const s = G.score(g, a); assert.equal(s.points[4], 0); assert.equal(s.complete, 0);
});

test('rulebook p.18-19: Sam scores his stack, and Irene has her printed values', () => {
  seed(9); const g = start({ level: 1 }), given = (...a) => { g.gifts = a.map(a => ({ n: 8, a })); return G.rivalScore(g).points; };
  assert.equal(given(PARK, UPGRADE, UPGRADE, EXTEND)[4], 10, '(3 homes + 1 extension worth 2) x 2');
  assert.equal(given(PARK, PARK, PARK, PARK, PARK)[1], 5);
  g.players[0].workers = 4; assert.equal(given(WORKER, WORKER, WORKER, WORKER)[3], 4 + 7); assert.equal(G.score(g, g.players[0]).points[3], 7);
  assert.equal(given(PARK, FENCE, PARK, FENCE, PARK, FENCE, PARK, FENCE, PARK, FENCE, PARK)[4], 5, 'only the best five estates');
  assert.deepEqual(G.rivals[4], { ...G.rivals[4], plans: 'AC', rates: [3, 2, 3, 1, 2, 2] });
});

test('rulebook p.18: alone, workers score by how many were hired', () => {
  for (const [layout, want] of [[0, [0, 1, 1, 4, 7, 7]], [1, [0, 0, 0, 3, 9, 9]]]) { const g = start({ layout }); assert.deepEqual(want.map((_, n) => { g.players[0].workers = n; return G.score(g, g.players[0]).points[3]; }), want); }
});

test('the printed sheet is fixed: streets, pools, parks and every track', () => {
  const { name, ...z } = G.boards[0];
  assert.deepEqual(z, { size: [10, 11, 12], water: [[3, 7, 8], [1, 4, 8], [2, 7, 11]], parks: [[0, 2, 4, 10], [0, 2, 4, 6, 14], [0, 2, 4, 6, 8, 18]], prices: [[1, 3], [2, 3, 4], [3, 4, 5, 6], [4, 5, 6, 7, 8], [5, 6, 7, 8, 10], [6, 7, 8, 10, 12]], pool: [0, 3, 6, 9, 13, 17, 21, 26, 31, 36], extension: [0, 1, 3, 6, 9, 12, 16, 20, 24, 28], refusal: [0, 0, 3, 5], circle: [0, 3, 8], rank: [7, 4, 1] });
});

test('rulebook p.20: the Blueprint sheet has its own streets and tracks', () => {
  const { name, ...z } = G.boards[1];
  assert.deepEqual(z, { size: [8, 12, 13], water: [[], [1, 3, 6, 12], [2, 5, 6, 9, 11]], parks: [[0, 2, 4, 6, 8, 10, 20], [0, 2, 4, 6, 10], [0, 2, 5]], prices: [[1, 2, 4], [2, 3, 5], [3, 4, 6], [4, 5, 6, 8], [5, 6, 7, 9], [6, 7, 8, 11]], pool: [0, 3, 6, 10, 14, 18, 23, 28, 33, 38], extension: [0, 1, 2, 4, 6, 9, 12, 15, 18, 21], refusal: [0, 3, 6, 10], circle: [0, 4, 7], rank: [9, 3, 0] });
  seed(10); const g = start({ mode: 'pass', layout: 1, names: ['A', 'B'] }), a = g.players[0]; a.refused = 2; a.extensions = 3; a.pools = 4; a.circles = 1; a.workers = 1;
  assert.deepEqual(G.score(g, a).points, [0, 0, 14, 9, 0, -4, -6, -4]);
});

test('the plan cards printed in the rulebook are in the game with their values', () => {
  const has = (list, sizes, hi, lo) => assert.ok(list.some(p => p.sizes.join('') === sizes && p.hi === hi && p.lo === lo), `${sizes} ${hi}/${lo}`), [A, B, C] = G.normal;
  has(A, '111111', 8, 4); has(A, '2222', 8, 4); has(A, '44', 6, 3); has(B, '1114', 9, 5); has(B, '25', 7, 3); has(B, '36', 8, 4); has(C, '1125', 12, 6); has(C, '234', 11, 6); has(C, '235', 13, 7);
  assert.deepEqual(G.normal.map(x => x.length), [7, 7, 7]); assert.deepEqual(G.advanced.map(x => x.length), [6, 5, 6]);
  const count = a => G.deck.filter(c => c.a === a).length; assert.deepEqual([0, 1, 2, 3, 4, 5].map(count), [14, 14, 7, 7, 7, 14]); assert.deepEqual(G.frequency, [2, 2, 3, 4, 5, 6, 6, 7, 6, 6, 5, 4, 3, 2, 2]);
});

test('a worker is never compulsory, and may be hired without shifting', () => {
  const block = ({ players: [b] }) => b.rows.forEach(row => { row[0] = { n: 8 }; row[1] = { n: 9 }; });
  const { g } = (() => { seed(1); const g = start(); g.offer = [{ n: 8, a: WORKER }, { n: 8, a: WORKER }, { n: 8, a: PARK }]; block(g); return { g }; })();
  const d = G.draft(g); assert.ok(G.canRefuse(g, d), 'refusing is allowed although a worker would help'); assert.ok(G.step(g, d, 'number', 2)); assert.ok(G.step(g, d, 'action', 0));
  const t = turn(8, WORKER); assert.ok(G.step(t.g, t.d, 'worker', 0, true)); G.step(t.g, t.d, 'lot', 0, 4); assert.equal(t.d.b.workers, 1); assert.equal(t.d.b.rows[0][4].n, 8);
});

test('a plan pays its high value to everyone who claims it in the same round', () => {
  seed(11); const g = start({ mode: 'pass', names: ['A', 'B', 'C'] }); g.plans[0] = { sizes: [2], hi: 8, lo: 4 };
  g.players.forEach(b => { fill(b, 0, 0, [1, 2]); fence(b, 0, 2); });
  const play = claim => { const d = G.draft(g); for (; d.stage !== 'review';) G.step(g, d, ...pick(moves(g, d).filter(m => m[0] !== 'lot' || m[1] > 0))); if (claim) assert.ok(G.step(g, d, 'claim', 0, [])); G.commit(g, d); g.pass = false; };
  play(true); play(true); play(false); play(false); play(false); play(true);
  assert.deepEqual(g.players.map(b => b.claims[0]), [8, 8, 4]);
});

test('validSave accepts every state of a real game and rejects damaged ones', () => {
  seed(6); const g = start({ variant: 2, layout: 1 }), ok = (g, d) => G.validSave(...JSON.parse(JSON.stringify([g, d])));
  while (!g.over) { assert.ok(ok(g, G.draft(g))); const d = solo(g); assert.ok(ok(g, d)); G.commit(g, d); }
  assert.ok(ok(g, null));
  const f = start(), d = G.draft(f);
  for (const harm of [x => { x.players = []; }, x => { x.offer.pop(); }, x => { x.mode = 'x'; }, x => { x.players[0].rows[0].pop(); }, x => { delete x.plans; }, x => { x.layout = 9; }]) { const x = G.copy(f); harm(x); assert.ok(!G.validSave(x, d)); }
  assert.ok(!G.validSave(f, null)); assert.ok(!G.validSave(f, { ...d, stage: 'build' })); assert.ok(!G.validSave(null, null)); assert.ok(!G.validSave('x', {}));
});

function moves(g, d) {
  const out = [], three = [0, 1, 2], b = d.b;
  if (d.stage === 'number') { three.forEach(i => { if (G.combos(g, d, i).length) out.push(['number', i]); }); if (G.canRefuse(g, d)) out.push(['refuse']); }
  if (d.stage === 'action') three.forEach(j => { if (G.combos(g, d, d.ni).some(x => x.j === j)) out.push(['action', j]); });
  if (d.stage === 'give') three.forEach(i => out.push(['give', i]));
  if (d.stage === 'build') G.sites(b, G.number(g, d)).forEach(s => out.push(['lot', ...s]));
  if (d.stage === 'build' && G.action(g, d) === WORKER && b.workers < 9) [-2, -1, 1, 2].forEach(v => { if (G.sites(b, g.offer[d.ni].n + v).length) out.push(['worker', v, true]); });
  if (d.stage === 'effect') { G.effects(b, G.action(g, d)).forEach(e => out.push(['effect', ...e])); out.push(['skip']); }
  if (g.variant && b.circles < 2 && Math.random() < .03) b.rows.forEach((row, r) => row.forEach((h, c) => { if (!h) out.push(['roundabout', r, c]); }));
  return out;
}
function solo(g) {
  const d = G.draft(g);
  for (let n = 0; d.stage !== 'review'; n++) { assert.ok(n < 80, 'turn never ends'); const list = moves(g, d); assert.ok(list.length, `stuck in ${d.stage}`); assert.ok(G.step(g, d, ...pick(list))); }
  for (const i of [0, 1, 2]) if (!d.b.claims[i] && G.solution(d.b, g.plans[i])) assert.ok(G.step(g, d, 'claim', i, []));
  return d;
}
function sound(b) {
  b.rows.forEach((row, r) => { let last = null; row.forEach((h, c) => {
    if (!h) return;
    if (h.circle) { last = null; assert.ok(b.fences[r][c] && b.fences[r][c + 1]); return; }
    if (last) assert.ok(h.n > last.n || h.n === last.n && (h.ext || last.ext), 'out of order');
    last = h;
  }); });
  const homes = b.rows.flat().filter(Boolean);
  assert.equal(homes.filter(h => h.pool).length, b.pools); assert.equal(homes.filter(h => h.ext).length, b.extensions); assert.equal(homes.filter(h => h.circle).length, b.circles);
}

for (const mode of ['solo', 'bots', 'pass']) test(`random complete games stay legal: ${mode}`, () => {
  for (let t = 0; t < (mode === 'bots' ? 60 : 200); t++) {
    seed(1000 + t); const n = mode === 'solo' ? 1 : 2 + t % 5;
    const g = start({ mode, layout: t & 1, variant: t % 3, level: t % 6, skill: t % 3, names: Array.from({ length: n }, (_, i) => `P${i}`) });
    while (!g.over) {
      const d = solo(g); sound(d.b); assert.ok(G.commit(g, d)); g.players.forEach(sound); assert.ok(g.round < 60);
      if (mode === 'solo') assert.equal([...g.draw, ...g.discard].filter(c => c.check == null).length + g.gifts.length + (g.over ? 0 : 3), 63);
      else g.stacks.forEach(s => assert.equal(s.draw.length + s.discard.length, 21));
    }
    assert.ok(G.standings(g).every(s => Number.isFinite(s.total)));
  }
});

test('bot levels are in order: Expert beats Standard beats Easy', () => {
  for (const [low, high] of [[0, 1], [1, 2]]) {
    let gap = 0; const games = 24;
    for (let t = 0; t < games; t++) {
      seed(50 + t); const g = start({ mode: 'pass', layout: t & 1, variant: t % 3, names: ['a', 'b', 'c', 'd'] });
      while (!g.over) { G.commit(g, G.playBot(g, (g.turn + t) % 2 ? high : low)); g.pass = false; }
      g.players.forEach((b, i) => { gap += G.score(g, b).total * ((i + t) % 2 ? 1 : -1) / 2; });
    }
    assert.ok(gap / games > 1, `level ${high} leads level ${low} by only ${(gap / games).toFixed(1)}`);
  }
});
