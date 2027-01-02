import test from 'node:test';
import assert from 'node:assert/strict';
import { PASS, ZERO, SIZE, range, deck, create, nextRound, options, move, lead, legal, winner, covers, eligible, score, champs, over, pack, unpack, view, canCross, shuffle } from '../games/spies/engine.mjs';
import { choose } from '../games/spies/bot.mjs';
import { face, mini, title } from '../games/spies/cards.mjs';

const B = r => r, R = r => 16 + r, G = r => 32 + r, S = r => 48 + r, X = 64;
const opt = (n, more = {}) => ({ n, level: 0, cross: false, escape: false, simple: false, ...more });
const any = a => a[Math.floor(Math.random() * a.length)];
// A deal that starts each hand with the given cards.
function rig(o, starts) {
  const used = new Set(starts.flat()), rest = shuffle(deck(o).filter(c => !used.has(c)));
  return create(o, range(o.n).map(i => { const h = [...(starts[i] || [])]; return h.concat(rest.splice(0, SIZE[o.n] - h.length)); }));
}
const trick = (...cards) => cards.map((c, i) => ({ i, c }));
const result = (good, miss, extra) => ({ bids: range(good + miss), done: range(good), extra: range(extra) });
const deltas = (ps, simple) => score(ps, simple).map(r => r.delta);

test('the deck, hands and bid limits follow the setup table', () => {
  for (const [n, top, size, limit] of [[2, 12, 15, 6], [3, 12, 16, 5], [4, 15, 15, 4], [5, 15, 12, 3]]) {
    for (const escape of [false, true]) {
      const g = create(opt(n, { escape })), cards = g.p.flatMap(p => p.hand);
      assert.equal(deck(g.opt).length, top * 4 + (escape ? 4 : 0));
      assert.equal(g.limit, limit); assert.ok(g.p.every(p => p.hand.length === size));
      assert.equal(new Set(cards).size, cards.length); assert.deepEqual(g.totals, range(n).map(() => 5));
    }
  }
});

test('bidding goes round until everyone passes, stops at the limit, and the last to pass leads', () => {
  const g = create(opt(3)), put = () => move(g, options(g).find(c => c >= 0));
  put(); put(); move(g, PASS); assert.equal(g.turn, 0);
  put(); move(g, PASS); assert.equal(g.turn, 0);
  put(); put(); put();
  assert.deepEqual(options(g), [PASS], 'five bids is the most with three players');
  assert.throws(() => move(g, g.p[0].hand[0]));
  move(g, PASS);
  assert.equal(g.phase, 'play'); assert.equal(g.turn, 0);
  assert.equal(g.count, 11, 'the shortest hand sets the number of tricks');
});

test('players follow suit if they can, and blue is trump', () => {
  assert.deepEqual(legal([B(3), R(4), R(9)], 1), [R(4), R(9)]);
  assert.deepEqual(legal([B(3), G(9)], 1), [B(3), G(9)]);
  // The rulebook's example: red 12 led, red 4, then blue 10.
  assert.equal(winner(trick(R(12), R(4), B(10))).c, B(10));
  assert.equal(winner(trick(R(4), G(15), R(9), S(14))).c, R(9), 'high cards of other suits lose');
  assert.equal(winner(trick(G(2), B(1), B(5))).c, B(5));
});

test('a bid is covered by the winning number, the winning suit or the suit led', () => {
  const fits = b => covers(b, B(10), 1);
  assert.ok(fits(R(3)) && fits(R(5)) && fits(B(2)) && fits(S(10)));
  assert.ok(!fits(G(9)) && !fits(S(3)));
  const g = rig(opt(3), [[R(12), S(12)], [R(4)], [B(10), R(3), R(5)]]);
  const want = [[S(12)], [], [R(3), R(5)]];
  while (g.phase === 'bid') move(g, want[g.turn].shift() ?? PASS);
  assert.deepEqual(g.p[2].bids, [R(3), R(5)]);
  g.p[2].hand = [B(10), G(1)]; g.p[0].hand = [R(12), G(2)]; g.p[1].hand = [R(4), G(3)]; g.turn = 0;
  move(g, R(12)); move(g, R(4)); move(g, B(10));
  assert.equal(g.turn, 2); assert.equal(g.phase, 'cover'); assert.deepEqual(options(g), [R(3), R(5)]);
  assert.throws(() => move(g, PASS), 'a trick that can cover a bid must');
  move(g, R(5));
  assert.deepEqual(g.p[2].done, [R(5)]); assert.equal(g.turn, 2, 'the winner leads'); assert.equal(g.p[2].extra.length, 0);
  // Gold 1 leads and loses to gold 3, which fits nothing bid by player 1.
  move(g, G(1)); move(g, G(2)); move(g, G(3));
  assert.deepEqual(options(g), [PASS]); move(g, PASS);
  assert.deepEqual(g.p[1].extra, [G(3)]); assert.equal(g.phase, 'score', 'an empty hand ends the round');
});

test('scoring matches the rulebook examples', () => {
  assert.deepEqual(deltas([result(2, 2, 0), result(3, 0, 1), result(2, 0, 0)]), [2, 5, 9]);
  // A zero bid that works: 10 points, double penalties, no perfect bonus.
  assert.deepEqual(deltas([result(0, 0, 0), result(3, 0, 1), result(2, 0, 0)]), [10, 4, 4]);
  // One that fails is just loose ends, and everyone scores normally.
  assert.deepEqual(deltas([result(0, 0, 2), result(3, 0, 1), result(2, 0, 0)]), [-2, 5, 9]);
  assert.deepEqual(deltas([result(0, 0, 0), result(0, 0, 0), result(0, 0, 1)]), [10, 10, -2]);
  assert.deepEqual(deltas([result(3, 0, 0), result(0, 0, 0), result(2, 1, 0), result(1, 1, 1), result(0, 3, 2)], true), [4, 4, 2, -2, -5]);
});

test('the last round breaks a tie, and a full tie is shared', () => {
  const g = create(opt(3));
  const rows = (...d) => d.map(delta => ({ delta }));
  assert.deepEqual(champs({ ...g, totals: [20, 20, 9], scores: [rows(3, 7, 1)] }), [1]);
  assert.deepEqual(champs({ ...g, totals: [20, 20, 9], scores: [rows(7, 7, 1)] }), [0, 1]);
  assert.deepEqual(champs({ ...g, totals: [-3, -2, -9], scores: [rows(-1, -5, 9)] }), [1]);
});

test('only the first to pass may double-cross, and the cards go back to the hand', () => {
  const g = create(opt(3, { cross: true })), before = g.p[0].hand.slice(), put = () => move(g, options(g)[0]);
  assert.ok(!canCross(g), 'nothing to take back yet');
  put(); put(); put(); assert.ok(options(g).includes(ZERO));
  move(g, ZERO); assert.deepEqual(g.p[0].hand, before); assert.deepEqual(g.p[0].bids, []); assert.ok(g.p[0].pass);
  assert.ok(!options(g).includes(ZERO));
  assert.ok(!options(create(opt(3))).includes(ZERO));
});

test('escapes can’t be bid, can always be played, and only win a trick of escapes', () => {
  const o = opt(3, { escape: true }), g = rig(o, [[X, X + 1, B(1)]]);
  assert.ok(!options(g).includes(X));
  assert.deepEqual(legal([X, R(4), G(2)], 1), [X, R(4)]);
  assert.equal(lead(trick(X)), -1); assert.equal(lead(trick(X, G(3), R(9))), 2);
  assert.equal(winner(trick(X, G(3), R(9))).c, G(3), 'the first numbered card sets the suit');
  assert.equal(winner(trick(G(1), X, X + 1)).c, G(1));
  assert.equal(winner(trick(X + 2, X, X + 1)).c, X + 2);
  assert.ok(!covers(R(3), X, -1));
});

// Whole matches with every mix of rules, by random legal moves.
function wander(o, step = () => {}) {
  let g = create(o);
  for (;;) {
    while (g.phase !== 'score') { step(g); move(g, any(options(g))); }
    if (over(g)) return g;
    g = nextRound(g);
  }
}
test('random matches keep every card, count and score straight', () => {
  for (let k = 0; k < 160; k++) {
    const o = opt(2 + k % 4, { cross: !!(k & 4), escape: !!(k & 8), simple: !!(k & 16) });
    const g = wander(o, g => {
      const seen = [...g.p.flatMap(p => [...p.hand, ...p.bids]), ...g.table.map(x => x.c), ...g.past.flatMap(t => t.table.map(x => x.c))];
      assert.equal(new Set(seen).size, seen.length); assert.equal(seen.length, SIZE[o.n] * o.n);
      assert.equal(g.p.reduce((t, p) => t + p.done.length + p.extra.length, 0), g.past.length);
      if (g.phase !== 'bid') assert.ok(g.past.length < g.count);
    });
    assert.equal(g.past.length, g.count); assert.equal(g.scores.length, 3); assert.equal(g.first, 2 % o.n);
    g.totals.forEach((t, i) => assert.equal(t, 5 + g.scores.reduce((s, r) => s + r[i].delta, 0)));
  }
});

test('a save loads exactly as it was, and a damaged one is turned away', () => {
  let n = 0;
  wander(opt(4, { cross: true, escape: true }), g => { if (n++ % 9 === 0) assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(g)))), g); });
  const g = create(opt(4)); move(g, options(g)[0]);
  const bad = f => { const s = JSON.parse(JSON.stringify(pack(g))); f(s); assert.equal(unpack(s), null); };
  bad(s => s.opt.n = 9); bad(s => s.opt.level = 'x'); bad(s => s.deals[0][0][0] = s.deals[0][1][0]); bad(s => s.deals[0][0].pop());
  bad(s => s.moves[0].push(999)); bad(s => s.moves = []); bad(s => s.deals.push(s.deals[0])); bad(s => s.deals[0][0][0] = 200); bad(s => delete s.opt);
  for (const s of [null, 7, 'x', {}, []]) assert.equal(unpack(s), null);
});

test('bots always move legally, think quickly, and never see hidden cards', () => {
  for (const level of [0, 1, 2]) for (const n of [2, 3, 4, 5]) {
    const g = create(opt(n, { level, cross: true, escape: n % 2 === 0, simple: n === 3 }));
    while (g.phase !== 'score') {
      const from = performance.now(), c = choose(g, 3);
      assert.ok(performance.now() - from < 400); assert.ok(options(g).includes(c)); move(g, c);
    }
  }
  // Swapping unseen cards between the others changes nothing a bot is told.
  const g = create(opt(4)); for (let i = 0; i < 6; i++) move(g, options(g)[0]);
  const a = view(g, 1), [x, y] = [g.p[2].hand, g.p[3].hand];
  [x[0], y[0]] = [y[0], x[0]];
  assert.deepEqual(view(g, 1), a); assert.ok(!('deals' in a) && !('moves' in a));
});

// Each level should beat a table of the level below by more than luck.
for (const [n, level, games] of [[4, 1, 90], [4, 2, 45], [2, 1, 120]]) test(`level ${level} beats level ${level - 1} with ${n} players`, () => {
  let edge = 0;
  for (let k = 0; k < games; k++) {
    const seat = k % n; let g = create(opt(n));
    for (;;) {
      while (g.phase !== 'score') { g.opt = { ...g.opt, level: g.turn === seat ? level : level - 1 }; move(g, choose(g, 8)); }
      if (over(g)) break; g = nextRound(g);
    }
    edge += g.totals[seat] - g.totals.reduce((t, x, i) => t + (i === seat ? 0 : x), 0) / (n - 1);
  }
  assert.ok(edge / games > .8, `${(edge / games).toFixed(1)} points a game`);
});

test('every card has its own picture', () => {
  const cards = deck(opt(5, { escape: true })).slice(0, 61);
  assert.equal(new Set(cards.map(face)).size, 61); assert.equal(new Set(cards.slice(0, 60).map(mini)).size, 60);
  assert.equal(title(R(9)), 'Red 9'); assert.equal(title(X), 'Escape');
});
