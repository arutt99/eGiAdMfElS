import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, deal, legal, step, valid, points, markerChoices, setMarker, winners, observation, think } from '../games/im-out/engine.mjs';

const RACCOON = 7;
// A round with hands and scores set by hand. The player at seat 0 is to act.
function scene({ hands, top = 1, deck = [2, 3, 4], scores = [] }) {
  const g = newGame(hands.length, 1);
  g.seats.forEach((p, i) => { p.hand = [...hands[i]]; p.score = scores[i] || 0; });
  g.discard = [top]; g.deck = [...deck];
  return g;
}

test('a deal gives six cards each from a deck of eight of every rank', () => {
  for (let size = 2; size <= 6; size++) {
    const g = newGame(size, 0), all = [...g.deck, ...g.discard, ...g.seats.flatMap(p => p.hand)];
    assert.equal(g.seats.length, size);
    assert.ok(g.seats.every(p => p.hand.length === 6));
    for (let r = 1; r <= 7; r++) assert.equal(all.filter(x => x === r).length, 8);
  }
});

test('a card goes on its own rank or the one before it, and the raccoon wraps to 1', () => {
  assert.ok(valid(3, 3)); assert.ok(valid(4, 3)); assert.ok(!valid(5, 3)); assert.ok(!valid(2, 3));
  assert.ok(valid(RACCOON, 6)); assert.ok(valid(1, RACCOON)); assert.ok(!valid(RACCOON, 1));
});

test('each rank in a hand counts once and raccoons are worth 10', () => {
  assert.equal(points([4, 4, RACCOON, RACCOON]), 14);
  assert.equal(points([]), 0);
});

test('illegal moves change nothing', () => {
  const g = scene({ hands: [[5, 6], [1]] }), before = JSON.stringify(g);
  assert.equal(step(g, 'play', 5), false);
  assert.equal(step(g, 'play', 1), false);
  assert.equal(JSON.stringify(g), before);
  g.deck = [];
  assert.ok(!legal(g, 'draw'));
});

test('sitting out skips that player, and the last one left cannot draw', () => {
  const g = scene({ hands: [[1, 5], [5, 5], [2, 6]] });
  step(g, 'out'); assert.equal(g.turn, 1);
  step(g, 'out'); assert.equal(g.turn, 2);
  assert.ok(!legal(g, 'draw')); assert.ok(legal(g, 'play', 2));
  step(g, 'play', 2); assert.equal(g.turn, 2);
  step(g, 'out');
  assert.equal(g.phase, 'scored');
  assert.deepEqual(g.seats.map(p => p.score), [6, 5, 6]);
});

test('going out returns the biggest marker, and the player can change it', () => {
  const g = scene({ hands: [[1], [RACCOON]], scores: [23, 5] });
  step(g, 'play', 1);
  assert.deepEqual(g.seats.map(p => p.score), [13, 15]);
  assert.deepEqual(markerChoices(g), [10, 1, 0]);
  setMarker(g, 1); assert.equal(g.seats[0].score, 22);
  setMarker(g, 0); assert.equal(g.seats[0].score, 23);
  setMarker(g, 5); assert.equal(g.seats[0].score, 23);
});

test('the game ends at 40 and the lowest score wins, ties included', () => {
  const g = scene({ hands: [[1], [RACCOON], [2]], scores: [8, 30, 5] });
  step(g, 'play', 1);
  assert.equal(g.phase, 'over');
  assert.deepEqual(winners(g), [0, 2]);
});

test('whoever acted last opens the next round', () => {
  const g = scene({ hands: [[5, 6], [1]] });
  step(g, 'out'); step(g, 'play', 1);
  deal(g);
  assert.equal(g.turn, 1); assert.equal(g.round, 2); assert.equal(g.phase, 'active');
  assert.ok(g.seats.every(p => !p.out && p.hand.length === 6));
});

test('bots see only card counts, and full games always finish with legal moves', () => {
  assert.deepEqual(Object.keys(observation(newGame(3, 2)).players[1]).sort(), ['cards', 'out', 'score']);
  for (let i = 0; i < 300; i++) {
    const g = newGame(2 + i % 5, i % 3);
    for (let n = 0; g.phase !== 'over'; n++) {
      assert.ok(n < 5000, 'the game never ended');
      if (g.phase === 'scored') deal(g);
      else assert.ok(step(g, ...think(observation(g))));
    }
    assert.ok(Math.max(...g.seats.map(p => p.score)) >= 40);
    assert.ok(winners(g).length);
  }
});
