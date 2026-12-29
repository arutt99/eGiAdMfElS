import test from 'node:test';
import assert from 'node:assert/strict';
import { supply, total, deal, choices, allowed, move, clearLine, observe, ends, intact } from '../games/the-line/engine.mjs';
import { think } from '../games/the-line/bot.mjs';

const pile = o => Object.assign(Array(14).fill(0), o);
const none = () => pile({});
// A table with cards set by hand. Seat 0 is to act.
const scene = ({ hands, row = {}, passed = [] }) => ({
  n: hands.length, hands: hands.map(pile), row: pile(row), spent: none(), shown: hands.map(none),
  passed: hands.map((_, i) => !!passed[i]), p: 0, phase: 'turn', line: 1, log: [], moves: 0, level: 1,
});
const cards = s => [s.row, s.spent, ...s.hands].reduce((sum, h) => sum + total(h), 0);

test('the deck has 62 cards and each table size gets its own hand size', () => {
  assert.equal(total(supply), 62);
  for (const [n, each] of [[3, 12], [4, 11], [5, 10], [6, 9]]) {
    const s = deal(n, 0);
    assert.deepEqual(s.hands.map(total), Array(n).fill(each));
    for (let r = 1; r <= 13; r++) assert.ok(s.hands.reduce((sum, h) => sum + h[r], 0) <= supply[r]);
  }
});

test('any number of one card starts a line', () => {
  const s = scene({ hands: [{ 4: 3, 9: 1 }, { 5: 2 }, { 6: 2 }] });
  assert.deepEqual(choices(s.hands[0], s.row), [{ r: 4, q: 3 }, { r: 4, q: 2 }, { r: 4, q: 1 }, { r: 9, q: 1 }]);
  assert.ok(!allowed(s, { r: 4, q: 0 }), 'nothing to take from an empty line');
});

test('each end takes its own number or beyond, with at least as many cards', () => {
  const s = scene({ hands: [{ 3: 2, 4: 1, 6: 3, 10: 1, 12: 1 }, { 5: 2 }, { 6: 2 }], row: { 4: 2, 7: 1, 10: 1 } });
  assert.ok(allowed(s, { r: 3, q: 2 }));
  assert.ok(!allowed(s, { r: 3, q: 1 }), 'the left end holds two');
  assert.ok(!allowed(s, { r: 4, q: 1 }), 'matching an end needs as many cards too');
  assert.ok(!allowed(s, { r: 6, q: 3 }), 'nothing goes between the ends');
  assert.ok(allowed(s, { r: 10, q: 1 }));
  assert.ok(allowed(s, { r: 12, q: 1 }));
  assert.ok(!allowed(s, { r: 12, q: 2 }), 'only cards you hold');
  assert.ok(allowed(s, { r: 7, q: 0 }), 'a pass can take from the middle');
});

test('a single stack is both ends', () => {
  const s = scene({ hands: [{ 3: 2, 7: 2, 9: 2, 11: 1 }, { 5: 2 }, { 6: 2 }], row: { 7: 2 } });
  assert.deepEqual([3, 7, 9].map(r => allowed(s, { r, q: 2 })), [true, true, true]);
  assert.ok(!allowed(s, { r: 11, q: 1 }));
  move(s, { r: 7, q: 2 });
  assert.equal(s.row[7], 4);
});

test('passing takes a card and sits you out until the line clears', () => {
  const s = scene({ hands: [{ 3: 1 }, { 5: 2 }, { 6: 2 }], row: { 7: 2 } });
  move(s, { r: 7, q: 0 });
  assert.equal(s.hands[0][7], 1); assert.equal(s.shown[0][7], 1); assert.equal(s.row[7], 1);
  assert.equal(s.p, 1);
  move(s, { r: 7, q: 0 });
  assert.equal(s.phase, 'clear'); assert.equal(s.p, 2, 'the last one in leads');
  clearLine(s);
  assert.deepEqual([s.phase, s.line, s.passed.includes(true)], ['turn', 2, false]);
});

test('taking the last card of the line lets the next player start it again', () => {
  const s = scene({ hands: [{ 3: 1 }, { 5: 2, 9: 1 }, { 6: 2 }], row: { 7: 1 } });
  move(s, { r: 7, q: 0 });
  assert.deepEqual(ends(s.row), [14, 0]);
  assert.equal(s.phase, 'turn');
  assert.ok(allowed(s, { r: 5, q: 2 })); assert.ok(allowed(s, { r: 9, q: 1 }));
});

test('playing your last card wins at once', () => {
  const s = scene({ hands: [{ 3: 2 }, { 5: 2 }, { 6: 2 }], row: { 7: 2 } });
  move(s, { r: 3, q: 2 });
  assert.equal(s.phase, 'won'); assert.equal(s.p, 0);
});

test('bots see only public cards', () => {
  const s = deal(4, 0), v = observe(s);
  assert.deepEqual(v.hand, s.hands[0]);
  assert.ok(!('hands' in v));
  v.hand[1] = 99; v.row[1] = 99;
  assert.ok(s.hands[0][1] < 99 && !s.row[1], 'a view is a copy');
});

test('every bot takes a win when it has one', () => {
  for (const level of [0, 1, 2]) {
    const s = scene({ hands: [{ 3: 2 }, { 5: 2 }, { 6: 2 }], row: { 7: 2 } });
    assert.deepEqual(think(observe(s), level), { r: 3, q: 2 });
  }
});

test('whole games keep to the rules, lose no cards and always end', () => {
  for (let g = 0; g < 120; g++) {
    const n = 3 + g % 4, s = deal(n, g % n);
    s.level = g % 3;
    for (let i = 0; s.phase !== 'won'; i++) {
      assert.ok(i < 1500, 'the game never ended');
      assert.ok(intact(JSON.parse(JSON.stringify(s))), 'every position can be saved and picked up again');
      if (s.phase === 'clear') { clearLine(s); continue; }
      const a = think(observe(s), g < 24 ? 2 : g % 2);
      assert.ok(allowed(s, a));
      move(s, a);
      assert.equal(cards(s), n * (15 - n));
    }
  }
});

test('damaged saves are turned down', () => {
  const good = () => Object.assign(deal(4, 1), { level: 1 });
  assert.ok(intact(good()));
  for (const bad of [null, 7, 'x', [], {}, { n: 4 }]) assert.ok(!intact(bad));
  const spoil = f => { const s = good(); f(s); return intact(s); };
  assert.ok(!spoil(s => { s.n = 5; }));
  assert.ok(!spoil(s => { s.level = 3; }));
  assert.ok(!spoil(s => { s.hands[0][7] = -1; }));
  assert.ok(!spoil(s => { s.hands.pop(); }));
  assert.ok(!spoil(s => { s.row[7]++; }), 'an extra card');
  assert.ok(!spoil(s => { s.passed[1] = true; }), 'a turn for someone who passed');
  assert.ok(!spoil(s => { s.phase = 'clear'; }));
  assert.ok(!spoil(s => { delete s.log; }));
});

test('Smart beats Easy', () => {
  let wins = 0;
  for (let g = 0; g < 200; g++) {
    const s = deal(4, g % 4);
    while (s.phase !== 'won') s.phase === 'clear' ? clearLine(s) : move(s, think(observe(s), s.p === 0 ? 1 : 0));
    wins += s.p === 0;
  }
  assert.ok(wins > 85, `${wins} of 200, where 50 would be even`);
});
