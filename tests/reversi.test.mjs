import test from 'node:test';
import assert from 'node:assert/strict';
import { range, rank, invert, ident, pack, strength, describe, plays, ends, valid, preview, create, nextRound, totals, start, move, intact } from '../games/reversi/engine.mjs';
import { choose, model, preferOther } from '../games/reversi/bot.mjs';

const up = (...v) => v.map(x => x * 16 + (x === 1 ? 2 : 1)); // cards by upright value, when the other value doesn't matter
// A table with cards set by hand. Seat 0 is to act.
const scene = (hands, { board = [], owner = board.length ? hands.length - 1 : -1, takes = 0, chips = hands.length === 2 ? 3 : 0, turn = 0 } = {}) => ({
  n: hands.length, level: 1, round: 1, starter: 0, rounds: [], turn, log: [], reserve: [], board, owner, takes, phase: 'play',
  p: hands.map(h => ({ h, won: [], chips, combo: hands.length > 2, known: [], memory: [] })),
});
const copy = g => JSON.parse(JSON.stringify(g));

test('each table size gets its own deck and hand size', () => {
  for (const [n, cards, each] of [[2, 44, 11], [3, 36, 12], [4, 44, 11], [5, 45, 9]]) {
    const deck = pack(n), g = create(n, 0);
    assert.equal(deck.length, cards);
    assert.equal(new Set(deck.map(ident)).size, cards, 'every pair of values appears once');
    assert.deepEqual(g.p.map(p => p.h.length), Array(n).fill(each));
    assert.equal(g.reserve.length, n === 2 ? 22 : 0);
  }
  assert.ok(pack(3).every(c => rank(c) < 10 && rank(invert(c)) < 10), 'no 10s with three players');
  assert.ok(!pack(4).includes(9 * 16 + 10) && pack(5).includes(9 * 16 + 10));
});

test('a set is one card, neighbors that match, or a run in either direction', () => {
  for (const ok of [[4], [5, 6], [6, 5], [3, 3], [3, 2, 1], [8, 8, 8]]) assert.ok(strength(up(...ok)) > 0, ok.join());
  for (const no of [[3, 5], [5, 6, 5], [3, 3, 4], [1, 2, 4], [1, 10]]) assert.equal(strength(up(...no)), -1, no.join());
});

test('more cards win, then a match over a run, then the lowest value', () => {
  const beats = (a, b) => strength(up(...a)) > strength(up(...b));
  assert.ok(beats([2, 3, 4], [8, 8])); assert.ok(!beats([1], [8, 8]));
  assert.ok(beats([2, 2], [4, 5])); assert.ok(!beats([4, 5], [2, 2])); assert.ok(beats([1, 1], [9, 10]));
  assert.ok(beats([5, 6], [4, 5])); assert.ok(beats([6, 5], [4, 5])); assert.ok(!beats([5, 4], [4, 5]), 'a tie does not win'); assert.ok(!beats([3, 4], [4, 5]));
  assert.ok(beats([10], [9])); assert.ok(beats([1, 2], [10]));
});

test('plays lists every set of neighbors that beats the table', () => {
  assert.deepEqual(plays(up(4, 5, 5, 9), up(4, 5)), [{ i: 1, k: 2 }]);
  assert.equal(plays(up(4, 5, 5, 9), []).length, 6);
});

test('playing captures the old set and closes the gap in the hand', () => {
  const g = scene([up(7, 3, 3, 8), up(1, 2), up(4, 6)], { board: up(9, 10) });
  move(g, { i: 1, k: 2 });
  assert.deepEqual(g.p[0].h, up(7, 8));
  assert.equal(g.p[0].won.length, 2); assert.equal(g.owner, 0); assert.equal(g.turn, 1); assert.deepEqual(g.board, up(3, 3));
});

test('taking: either end, either value, any place, and the owner earns a chip', () => {
  const g = scene([up(7, 8), up(1, 2), up(4, 6)], { board: [3 * 16 + 9, 4 * 16 + 8, 5 * 16 + 7] });
  assert.deepEqual(ends(g.board), [0, 2]);
  assert.ok(!valid(g, { t: { end: 1, pos: 0, flip: false } }), 'not from the middle');
  assert.ok(!valid(g, { t: { end: 0, pos: 3, flip: false } }), 'not past the end of the hand');
  move(g, { t: { end: 2, pos: 1, flip: true } });
  assert.deepEqual(g.p[0].h, [up(7)[0], 7 * 16 + 5, up(8)[0]]);
  assert.equal(g.p[2].chips, 1); assert.equal(g.owner, 2); assert.equal(g.board.length, 2); assert.equal(g.turn, 1);
});

test('an emptied table allows any lead, and nothing can be taken from it', () => {
  const g = scene([up(7, 8), up(1, 5), up(4, 6), up(2, 9)], { board: up(10) });
  move(g, { t: { end: 0, pos: 0, flip: false } });
  assert.equal(g.owner, -1); assert.ok(valid(g, { i: 0, k: 1 })); assert.ok(!valid(g, { t: { end: 0, pos: 0, flip: false } }));
});

test('Take + Play works once a round and faces the cards that are left', () => {
  const g = scene([up(7, 3, 9, 4), up(1, 5), up(4, 6)], { board: up(8, 9) });
  const m = { t: { end: 0, pos: 1, flip: false }, i: 0, k: 2 };
  assert.deepEqual(preview(g, m).set, up(7, 8));
  move(g, m);
  assert.equal(g.p[2].chips, 1); assert.equal(g.p[0].won.length, 1); assert.equal(g.p[0].combo, false); assert.deepEqual(g.p[0].h, up(3, 9, 4));
  g.turn = 0; g.owner = 2;
  assert.ok(!valid(g, { t: { end: 0, pos: 0, flip: false }, i: 0, k: 3 }));
});

test('the round ends when a hand empties, and only that player avoids the penalty', () => {
  const g = scene([up(6, 7), up(1, 2, 3), up(4, 6)], { board: up(5) });
  g.p[1].chips = 1;
  move(g, { i: 0, k: 2 });
  assert.equal(g.phase, 'result'); assert.equal(g.rounds[0].why, 'out');
  assert.deepEqual(g.rounds[0].stats.map(s => s.net), [1, -2, -2]);
});

test('the round ends when everyone else takes in a row, even if that empties the table', () => {
  for (const board of [up(8, 9), up(7, 8, 9)]) {
    const g = scene([up(3, 5), up(1, 2), up(4, 6)], { board }), t = { t: { end: 0, pos: 0, flip: false } };
    move(g, t); assert.equal(g.phase, 'play'); move(g, t);
    assert.equal(g.phase, 'result'); assert.equal(g.rounds[0].why, 'held'); assert.equal(g.rounds[0].win, 2);
    assert.deepEqual(g.rounds[0].stats.map(s => s.net), [-3, -3, 2]);
  }
});

test('a play in between starts the count again', () => {
  const g = scene([up(3, 5), up(9, 9, 2), up(4, 6)], { board: up(8, 9) }), t = { t: { end: 0, pos: 0, flip: false } };
  move(g, t); move(g, { i: 0, k: 2 }); move(g, t);
  assert.equal(g.phase, 'play'); assert.equal(g.takes, 1);
});

test('two players: a take costs a chip, earns the rival nothing and keeps the turn', () => {
  const g = scene([up(3, 5), up(1, 2)], { board: up(8, 9) });
  move(g, { t: { end: 0, pos: 0, flip: false } });
  assert.deepEqual(g.p.map(p => p.chips), [2, 3]); assert.equal(g.turn, 0);
  assert.ok(!valid(g, { t: { end: 0, pos: 0, flip: false }, i: 0, k: 1 }), 'no Take + Play');
});

test('two players: a player who can neither play nor take ends the round', () => {
  const g = scene([up(3, 5), up(1, 7)], { board: up(8, 9, 10), chips: 1 });
  move(g, { t: { end: 2, pos: 0, flip: false } });
  assert.equal(g.phase, 'result'); assert.equal(g.rounds[0].why, 'blocked'); assert.equal(g.rounds[0].win, 1);
  assert.deepEqual(g.rounds[0].stats.map(s => s.net), [-3, 1]);
});

test('two players: round two uses the 22 cards set aside, with fresh chips', () => {
  const g = create(2, 0), aside = g.reserve.map(ident).sort();
  g.phase = 'result'; const h = nextRound(g);
  assert.deepEqual(h.p.flatMap(p => p.h).map(ident).sort(), aside);
  assert.deepEqual(h.p.map(p => p.chips), [3, 3]); assert.equal(h.starter, 1); assert.equal(h.turn, 1);
});

test('the start flips whole hands and keeps their order', () => {
  const g = create(3, 0), before = g.p.map(p => [...p.h]);
  start(g, [2]);
  assert.deepEqual(g.p[1].h, before[1]); assert.deepEqual(g.p[2].h, before[2].map(invert));
});

test('sets are named in words', () => {
  assert.deepEqual([[], [8], [3, 3], [4, 4, 4], [5, 4, 3]].map(v => describe(up(...v))), ['Open table', 'Single 8', 'Pair of 3s', 'Three 4s', 'Run of 3']);
});

test('whole games play out at every size and skill, and every step is a valid save', () => {
  for (const n of [2, 3, 4, 5]) for (const level of [0, 1, 2]) {
    let g = create(n, level), turns = 0;
    const starters = [];
    for (;;) {
      assert.ok(intact(copy(g))); starters.push(g.starter);
      start(g, range(n).filter(i => preferOther(g.p[i].h, level)));
      while (g.phase === 'play') {
        const m = choose(g, level, 2);
        assert.ok(valid(g, m)); move(g, m);
        assert.ok(intact(copy(g)), `${n} players, level ${level}`); assert.ok(++turns < 600);
      }
      if (g.round === n) break;
      g = nextRound(g);
    }
    assert.deepEqual(starters, range(n), 'everyone starts once');
    assert.equal(g.rounds.length, n); assert.equal(totals(g).length, n);
  }
});

test('bots don’t look at hidden cards', () => {
  const g = create(4, 2); start(g); g.p[0].combo = false;
  g.board = g.p[3].h.splice(0, 1); g.owner = 3;
  // Swap the unseen hands around: the bot must imagine deals from the same pool either way.
  const pool = s => model(s).slice(1).flat().map(ident).sort((a, b) => a - b), h = copy(g);
  const mixed = h.p.slice(1).flatMap(p => p.h).reverse();
  for (const p of h.p.slice(1)) p.h = mixed.splice(0, p.h.length);
  assert.deepEqual(pool(g), pool(h));
});

test('a stronger bot wins more', t => {
  // Seeded, and with no time budget, so every run plays the same games.
  let seed = 1;
  t.mock.method(Math, 'random', () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; });
  const share = (n, strong, weak, games) => {
    let won = 0;
    for (let k = 0; k < games; k++) {
      const seat = k % n;
      let g = create(n, 1);
      for (;;) {
        start(g, range(n).filter(i => preferOther(g.p[i].h, i === seat ? strong : weak)));
        while (g.phase === 'play') move(g, choose(g, g.turn === seat ? strong : weak, 0));
        if (g.round === n) break;
        g = nextRound(g);
      }
      const t = totals(g), best = Math.max(...t);
      if (t[seat] === best) won += 1 / t.filter(v => v === best).length;
    }
    return won / games;
  };
  // An equal bot would win a third, a quarter or half of these.
  assert.ok(share(3, 2, 1, 60) > .45, 'Expert over Smart with three');
  assert.ok(share(4, 1, 0, 200) > .3, 'Smart over Casual with four');
  assert.ok(share(2, 2, 1, 80) > .6, 'Expert over Smart with two');
});

test('damaged saves are turned away', () => {
  const g = create(4, 1); start(g);
  assert.ok(intact(copy(g)));
  for (const bad of [null, 7, 'x', [], {}, { n: 4 }]) assert.ok(!intact(bad));
  const breaks = [s => s.n = 9, s => s.level = 5, s => s.turn = 4, s => s.phase = 'ending', s => s.p.pop(), s => s.p[0].h.pop(), s => s.p[0].h[0] = s.p[1].h[0], s => s.p[1].h[0] = null, s => delete s.p[2].won, s => s.owner = 2, s => s.log = null, s => s.log = [{}], s => s.rounds = [{}], s => s.round = 2, s => s.p[0].chips = 'a'];
  for (const f of breaks) { const s = copy(g); f(s); assert.ok(!intact(s), f.toString()); }
});
