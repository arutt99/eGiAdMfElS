import test from 'node:test';
import assert from 'node:assert/strict';
import { Clay, C, liftPiece, movePiece, shapes } from '../games/dough-buddies/clay.mjs';

const ball = (w = 200, h = 150) => { const f = new Clay(w, h); f.mound([C[0], C[5]], 45, 1, .2); return f; };
const volume = f => f.z.reduce((a, b) => a + b, 0);

test('packing and loading dough gives the same dough, and packing again gives the same bytes', () => {
  const f = ball(), a = f.pack(), g = new Clay(200, 150);
  f.dot(100, 75, 20, C[2], 'ball'); const b = f.pack();
  assert.notDeepEqual(a, b);
  g.load(b);
  assert.deepEqual(g.pack(), b);
  for (let i = 0; i < f.z.length; i++) assert.ok(Math.abs(f.z[i] - g.z[i]) <= 1 / 256 || f.z[i] < .46);
});

test('an empty mat packs small and stays empty', () => {
  const f = new Clay(764, 504); assert.ok(f.empty);
  const bytes = f.pack(); assert.ok(bytes.length < 40);
  f.load(ball(764, 504).pack()); assert.ok(!f.empty);
  f.load(bytes); assert.ok(f.empty);
});

test('every tool reports the area it changed, so nothing is left undrawn', () => {
  const f = ball(); let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  const tools = [
    (x, y) => f.drag(x, y, rnd(40) - 20, rnd(40) - 20, 30 + rnd(60)),
    (x, y) => f.roll(x, y, 30 + rnd(60)),
    (x, y) => f.press(x, y, 5 + rnd(30), rnd(9) / 6 - .4, rnd(2) / 3),
    (x, y) => f.dot(x, y, 5 + rnd(20), C[3], 'ball'),
    (x, y) => f.dot(x, y, 5 + rnd(20), C[4], 'paint'),
    (x, y) => f.dot(x, y, 5 + rnd(20), 0, 'cut'),
    (x, y) => { f.base = f.drape(); f.dot(x, y, 5 + rnd(20), C[1], 'rope'); f.base = null; },
    (x, y) => { const p = liftPiece(f, x, y); if (p) { movePiece(f, p, x + 20, y - 9); movePiece(f, p, x - 35, y + 30); } },
  ];
  for (let n = 0; n < 400; n++) {
    const z = f.z.slice(), c = f.c.slice(); f.clean();
    tools[n % tools.length](2 + rnd(196), 2 + rnd(146));
    for (let i = 0; i < z.length; i++) if (z[i] !== f.z[i] || z[i] && c[i] !== f.c[i]) {
      const x = i % 200, y = i / 200 | 0;
      assert.ok(x >= f.x0 && x < f.x1 && y >= f.y0 && y < f.y1, `tool ${n % tools.length} changed ${x},${y} outside its area`);
    }
    // Two clear pixels all round keep the shading from reading past the mat.
    for (let x = 0; x < 200; x++) assert.ok(!f.z[x] && !f.z[200 + x] && !f.z[149 * 200 + x]);
    for (let y = 0; y < 150; y++) assert.ok(!f.z[y * 200] && !f.z[y * 200 + 199]);
    assert.ok(f.z.every(v => v >= 0 && v <= 127));
  }
});

// Dough has nowhere to go but sideways: squashing it may not make it vanish or grow.
test('pulling, pressing and rolling move the dough around without using any up', () => {
  const lump = () => { const f = new Clay(400, 340); f.mound([C[0], C[5]], 120, 1, .2); return f; };
  const tools = {
    drag: f => { for (let i = 0; i < 12; i++) f.drag(200 + i * 5, 170 - i * 3, 5, -3, 90); },
    press: f => { for (const [x, y] of [[200, 170], [170, 200], [230, 150]]) f.press(x, y, 45, 1); },
    roll: f => { for (let i = 0; i < 20; i++) f.roll(200, 120 + i * 5, 90); },
    gather: f => { for (let i = 0; i < 6; i++) f.press(200, 170, 90, -.13); },
  };
  for (const [name, work] of Object.entries(tools)) {
    const f = lump(), before = volume(f), z = f.z.slice(); work(f);
    const change = volume(f) / before - 1; assert.ok(Math.abs(change) < .025, `${name} changed the amount of dough by ${(change * 100).toFixed(1)}%`);
    assert.ok(f.z.some((v, i) => Math.abs(v - z[i]) > 5), `${name} did nothing`);
  }
});

test('a press makes a dent with a rim, and rolling makes the dough thinner and longer', () => {
  const f = new Clay(400, 340); f.mound([C[0]], 130, 1, .2); const at = (x, y) => f.z[y * 400 + x], middle = at(200, 170), side = at(200, 215);
  f.press(200, 170, 34, 1); assert.ok(at(200, 170) < middle - 8); assert.ok(at(200, 215) > side);
  const g = new Clay(400, 340); g.mound([C[0]], 80, 1, .2);
  const length = () => { let n = 0; for (let y = 0; y < 340; y++) n += g.z[y * 400 + 200] > 0; return n; }, was = length(), thick = g.z[170 * 400 + 200];
  for (let k = 0; k < 3; k++) for (let y = 110; y < 230; y += 6) g.roll(200, y, 90);
  assert.ok(length() > was * 1.2, 'rolled dough gets longer'); assert.ok(g.z[170 * 400 + 200] < thick * .6, 'rolled dough gets thinner');
});

test('dough pulled too thin tears', () => {
  const f = new Clay(400, 340); for (let x = 60; x < 340; x += 6) for (let y = 120; y < 220; y += 6) f.dot(x, y, 6, C[1], 'paint');
  for (let y = 100; y < 240; y++) for (let x = 60; x < 340; x++) { f.z[y * 400 + x] = 6; f.c[y * 400 + x] = C[1]; }
  for (let i = 0; i < 16; i++) f.drag(150 + i * 6, 170, 6, 0, 60);
  let holes = 0; for (let y = 140; y < 200; y++) for (let x = 100; x < 300; x++) holes += !f.z[y * 400 + x];
  assert.ok(holes > 50);
});

test('kneaded dough rounds up into a lump, keeps its colors and moves to a mat of another size', () => {
  const f = new Clay(300, 300); f.mound([C[0], C[5]], 100, .35, .1); for (let i = 0; i < 10; i++) f.drag(150 + i * 8, 150, 8, 2, 80);
  const shape = f.rounding(105); shape(.5); shape(1);
  for (let i = 0; i < f.z.length; i++) assert.ok(!f.z[i] || f.c[i], 'a bare spot has no color');
  const g = new Clay(200, 240); g.take(f, .6); assert.ok(!g.empty);
  assert.ok(g.c.includes(C[0]) && g.c.includes(C[5])); assert.ok(Math.abs(volume(g) / volume(f) - .36) < .03);
});

test('Move picks up a whole piece, leaves the others and puts it back where it came from', () => {
  const f = new Clay(200, 150); f.dot(50, 75, 15, C[0]); f.dot(140, 75, 15, C[5]);
  const before = f.pack(), total = volume(f), p = liftPiece(f, 50, 75);
  movePiece(f, p, 60, 100);
  assert.ok(Math.abs(volume(f) - total) < .01); assert.equal(f.c[100 * 200 + 60], C[0]);
  assert.equal(f.z[75 * 200 + 50], 0); assert.equal(f.c[75 * 200 + 140], C[5]);
  movePiece(f, p, -900, 900); assert.ok(Math.abs(volume(f) - total) < .01, 'a piece cannot leave the mat');
  movePiece(f, p, 50, 75); assert.deepEqual(f.pack(), before);
});

test('Move forgives a near miss but not an empty patch', () => {
  const f = new Clay(200, 150); f.dot(50, 75, 15, C[0]);
  assert.ok(liftPiece(f, 72, 75)); assert.equal(liftPiece(f, 120, 75), null);
});

test('a piece that already fills the mat does not jump when picked up', () => {
  const f = new Clay(200, 150);
  for (let x = 2; x < 198; x += 4) f.dot(x, 75, 12, C[1]);
  const before = f.pack(), p = liftPiece(f, 100, 75);
  movePiece(f, p, 100, 75); assert.deepEqual(f.pack(), before);
});

test('every cutter shape is a closed path', () => {
  for (const [name, d] of Object.entries(shapes)) assert.match(d, /^M.*(Z|0)$/, name);
});
