import assert from 'node:assert/strict';
import test from 'node:test';
import { SLOTS, TURNS, deckSize, newDeal, linked, outcome, tally, scoreOf, scoreWith, play, dealOver, matchOver, banked, standings, intact } from '../games/party-line/engine.mjs';
import { choose } from '../games/party-line/bot.mjs';
import { cardId, cardName } from '../games/party-line/cards.mjs';

// The same shuffles every run.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const deal = (players, random, { deals = 1, level = 1 } = {}) => newDeal({ players, deals, level }, 0, [], random);
const [ORBIT, FOLD, GRID, WAVE, BLOOM] = [0, 1, 2, 3, 4], c = cardId;

test('cards link by suit or by at most one rank', () => {
  assert.ok(linked(c(ORBIT, 2), c(ORBIT, 11)));
  assert.ok(linked(c(ORBIT, 5), c(WAVE, 5)));
  assert.ok(linked(c(ORBIT, 5), c(WAVE, 6)));
  assert.ok(!linked(c(ORBIT, 5), c(WAVE, 7)));
  assert.ok(!linked(c(ORBIT, 1), c(WAVE, 12)), 'ranks do not wrap around');
  assert.ok(linked(c(GRID, 3) + 60, c(GRID, 9)), 'the second copy is the same card');
  assert.equal(cardName(c(BLOOM, 12) + 60), 'Bloom 12');
});

test('a play collects the replaced card and only the neighbors it links to', () => {
  const line = [c(ORBIT, 3), c(FOLD, 6), c(WAVE, 9), c(GRID, 1), c(BLOOM, 12), c(FOLD, 4), c(GRID, 7)];
  assert.deepEqual(outcome(line, c(ORBIT, 8), 1), { neighbors: [0, 2], captured: [line[1], line[0], line[2]], double: true });
  assert.deepEqual(outcome(line, c(BLOOM, 5), 5), { neighbors: [4], captured: [line[5], line[4]], double: false });
  assert.deepEqual(outcome(line, c(ORBIT, 5), 0).neighbors, [1]);
  assert.deepEqual(outcome(line, c(ORBIT, 2), 6), { neighbors: [], captured: [line[6]], double: false });
});

test('scoring counts cards, edges, trios, sets and double links', () => {
  const pile = [c(ORBIT, 1), c(ORBIT, 5), c(ORBIT, 6), c(FOLD, 12), c(GRID, 3), c(WAVE, 4), c(BLOOM, 7)];
  assert.deepEqual(scoreOf({ pile, doubles: 2 }), { counts: [3, 1, 1, 1, 1], size: 7, ends: 2, doubles: 2, trios: 1, sets: 1, score: 7 + 2 + 4 + 5 + 4 });
  assert.equal(scoreOf({ pile: [], doubles: 0 }).score, 0);
  assert.equal(tally([6, 2, 2, 2, 2], 0, 0).score, 14 + 8 + 10);
});

test('a play moves the cards, refills the line and draws', () => {
  const state = deal(3, seeded(4));
  state.line = [c(ORBIT, 3), c(FOLD, 6), c(WAVE, 9), c(GRID, 1), c(BLOOM, 12), c(FOLD, 4), c(GRID, 7)].map(id => id + 60);
  state.players[0].hand[2] = c(ORBIT, 8);
  const [a, b, d] = state.deck, before = scoreWith(state.players[0], outcome(state.line, c(ORBIT, 8), 1)).score;
  const move = play(state, c(ORBIT, 8), 1);
  assert.deepEqual(state.line.slice(0, 3), [a, c(ORBIT, 8), b]);
  assert.equal(state.players[0].hand[2], d, 'the new card takes the old one’s place');
  assert.equal(move.points, 5); assert.equal(before, 5);
  assert.equal(state.active, 1);
  assert.throws(() => play(state, c(ORBIT, 8), 1), /Illegal/);
  assert.throws(() => play(state, state.players[1].hand[0], SLOTS), /Illegal/);
});

test('whole matches at every size keep every card, end on time and stay valid', () => {
  for (let players = 2; players <= 5; players++) for (let seed = 1; seed <= 12; seed++) {
    const random = seeded(seed * 10 + players);
    let state = deal(players, random, { deals: 2, level: 0 });
    for (let index = 0; index < 2; index++) {
      assert.equal(state.active, index % players);
      while (!dealOver(state)) {
        assert.ok(intact(JSON.parse(JSON.stringify(state))), `${players} players, step ${state.step}`);
        const { id, slot } = choose(state, 0, random);
        play(state, id, slot);
      }
      assert.ok(intact(JSON.parse(JSON.stringify(state))));
      assert.ok(state.players.every(player => player.turns === TURNS && player.hand.length === 3));
      assert.equal(matchOver(state), index === 1);
      if (!index) state = newDeal(state.options, 1, state.completed, random);
    }
    assert.deepEqual(banked(state), state.completed[0].map((entry, seat) => entry.score + state.completed[1][seat].score));
  }
});

test('equal totals share a place', () => {
  const state = deal(4, seeded(1));
  state.completed = [[40, 52, 52, 40].map(score => ({ score }))];
  assert.deepEqual(standings(state).map(({ seat, place }) => [seat, place]), [[1, 1], [2, 1], [0, 3], [3, 3]]);
});

test('damaged saves are refused', () => {
  const make = () => {
    const random = seeded(3), state = deal(4, random, { deals: 2 });
    for (let i = 0; i < 9; i++) { const { id, slot } = choose(state, 1, random); play(state, id, slot); }
    return state;
  };
  assert.ok(intact(make()));
  const damage = {
    'a card twice': s => { s.line[0] = s.line[1]; },
    'a missing card': s => { s.deck.pop(); },
    'the wrong player': s => { s.active = 3; },
    'a wrong turn count': s => { s.players[0].turns--; s.players[2].turns++; },
    'an odd level': s => { s.options.level = 7; },
    'six players': s => { s.options.players = 6; },
    'a log slot off the line': s => { s.history[0].slot = 9; },
    'a score from nowhere': s => { s.completed = [s.players.map(scoreOf)]; },
    'an extra key in the wrong place': s => { s.players = {}; },
  };
  for (const [name, hurt] of Object.entries(damage)) { const state = make(); hurt(state); assert.ok(!intact(state), name); }
  for (const junk of [null, undefined, 7, 'x', [], {}]) assert.ok(!intact(junk));

  const over = make(), random = seeded(8);
  while (!dealOver(over)) { const { id, slot } = choose(over, 1, random); play(over, id, slot); }
  assert.ok(intact(over));
  over.completed[0][0].score += 100;
  assert.ok(!intact(over), 'a score that does not add up');
});

test('every level only makes legal moves and leaves the match alone', () => {
  for (let level = 0; level < 3; level++) for (const players of [2, 5]) {
    const random = seeded(level + players), state = deal(players, random);
    while (!dealOver(state)) {
      const before = JSON.stringify(state), move = choose(state, level, random);
      assert.equal(JSON.stringify(state), before);
      play(state, move.id, move.slot);
    }
  }
});

test('Expert does not use cards a player could not see', () => {
  const state = deal(4, seeded(6)), move = choose(state, 2, seeded(1));
  // Shuffle everything hidden: the deck and the other hands.
  const other = structuredClone(state), hidden = [...other.deck, ...other.players.slice(1).flatMap(player => player.hand)].reverse();
  for (const player of other.players.slice(1)) player.hand = hidden.splice(0, 4);
  other.deck = hidden;
  assert.ok(intact(other)); assert.equal(other.deck.length, deckSize(4) - SLOTS - 16);
  assert.deepEqual(choose(other, 2, seeded(1)), move);
});

test('each level beats the one below', () => {
  const lead = (high, low, games) => {
    const random = seeded(99), sums = [0, 0];
    for (let game = 0; game < games; game++) {
      const state = deal(2, random);
      while (!dealOver(state)) { const { id, slot } = choose(state, (state.active + game) % 2 ? low : high, random); play(state, id, slot); }
      state.completed[0].forEach(({ score }, seat) => { sums[(seat + game) % 2] += score; });
    }
    return (sums[0] - sums[1]) / games;
  };
  const tactical = lead(1, 0, 300), expert = lead(2, 1, 60);
  assert.ok(tactical > 5, `Tactical leads Relaxed by ${tactical}`);
  assert.ok(expert > 2, `Expert leads Tactical by ${expert}`);
});
