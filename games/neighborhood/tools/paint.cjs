// Paints the printed board's artwork into assets/. The game itself has no build step: run this only to change the art.
//   node games/neighborhood/tools/paint.cjs
// Needs Playwright (or PLAYWRIGHT_MODULE and CHROMIUM_PATH, as in the browser tests). Same seed, same picture.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs'), path = require('node:path');
const out = path.join(__dirname, '..', 'assets');

function paint() {
  let seed = 7;
  const rnd = (a = 1, b) => { seed = (seed * 1664525 + 1013904223) >>> 0; const v = seed / 4294967296; return b === undefined ? v * a : a + v * (b - a); };
  const pick = a => a[Math.floor(rnd(a.length))], TAU = Math.PI * 2;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  // Smooth noise that repeats every (px, py) cells, so textures tile without a seam.
  function noise(px, py) {
    const grid = Array.from({ length: px * py }, () => rnd()), at = (x, y) => grid[((y % py + py) % py) * px + (x % px + px) % px], s = t => t * t * (3 - 2 * t);
    return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  }
  function pixels(x, w, h, f) {
    const img = x.getImageData(0, 0, w, h), d = img.data;
    for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) if (d[k + 3]) { const c = f(i, j, d[k], d[k + 1], d[k + 2]); d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; }
    x.putImageData(img, 0, 0);
  }
  // Ink on paper is never quite even.
  const print = (x, w, h, amount = 11) => { const n = noise(Math.ceil(w / 5), Math.ceil(h / 5)); pixels(x, w, h, (i, j, r, g, b) => { const v = (rnd() - .5) * amount + (n(i / 5, j / 5) - .5) * amount; return [r + v, g + v, b + v * .8]; }); };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  const poly = (x, pts, fill) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } };
  const shadow = (x, on, blur = 8, dx = 6, dy = 7, a = .42) => { x.shadowColor = on ? `rgba(16,34,6,${a})` : 'transparent'; x.shadowBlur = blur; x.shadowOffsetX = dx; x.shadowOffsetY = dy; };

  // ---------- plants, seen from above, lit from the top left ----------
  function palm(x, cx, cy, r) {
    const fronds = 11 + Math.floor(rnd(4)), turn = rnd(TAU);
    for (const pass of [0, 1]) for (let f = 0; f < fronds; f++) {
      const a = turn + f / fronds * TAU + rnd(-.12, .12), len = r * rnd(.82, 1.05), bend = rnd(-.35, .35), lit = Math.cos(a + 2.4);
      const p = t => [cx + Math.cos(a + bend * t) * len * t, cy + Math.sin(a + bend * t) * len * t];
      x.lineCap = 'round';
      for (let t = .1; t <= 1; t += .055) {
        const [px, py] = p(t), w = r * .23 * Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI * .92) + 1;
        for (const side of [-1, 1]) {
          const b = a + bend * t * 1.6 + side * .95;
          x.strokeStyle = pass ? shade(pick(['#2f6b1f', '#3b7a25', '#28601d']), lit * .22 + rnd(-.05, .12)) : 'rgba(14,34,8,.36)';
          x.lineWidth = r * (pass ? .05 : .075); const o = pass ? 0 : r * .16;
          x.beginPath(); x.moveTo(px + o, py + o); x.lineTo(px + o + Math.cos(b) * w, py + o + Math.sin(b) * w); x.stroke();
        }
      }
      if (pass) { x.strokeStyle = 'rgba(178,205,96,.75)'; x.lineWidth = r * .032; x.beginPath(); x.moveTo(cx, cy); for (let t = .2; t < .95; t += .15) x.lineTo(...p(t)); x.stroke(); }
    }
    x.fillStyle = '#6d5a26'; x.beginPath(); x.arc(cx, cy, r * .07, 0, TAU); x.fill();
  }
  function crown(x, cx, cy, r, tones = ['#3f6f1f', '#527f27', '#356019'], shadowed = true) {
    if (shadowed) { x.save(); x.filter = `blur(${r * .1}px)`; x.fillStyle = 'rgba(14,34,8,.45)'; x.beginPath(); x.arc(cx + r * .2, cy + r * .24, r * .98, 0, TAU); x.fill(); x.restore(); }
    for (let i = 0; i < 150; i++) {
      const t = i / 150, a = rnd(TAU), d = r * (1 - t * .55) * Math.sqrt(rnd()) * .86, px = cx + Math.cos(a) * d - r * .13 * t, py = cy + Math.sin(a) * d - r * .16 * t;
      const lit = (-(px - cx) - (py - cy)) / r; x.fillStyle = shade(pick(tones), -.32 + t * .42 + lit * .16);
      x.beginPath(); x.ellipse(px, py, r * rnd(.09, .2), r * rnd(.07, .15), rnd(TAU), 0, TAU); x.fill();
    }
  }
  const bloom = (x, cx, cy, w, h, hues) => { for (let i = 0; i < w * h / 34; i++) { x.fillStyle = pick(hues); x.beginPath(); x.arc(cx + rnd(-w / 2, w / 2), cy + rnd(-h / 2, h / 2), rnd(1.4, 2.8), 0, TAU); x.fill(); } };
  function hedge(x, x0, y0, w, h) { const n = Math.ceil(Math.max(w, h) / 9); shadow(x, 1, 4, 4, 5); x.fillStyle = '#2f5a1c'; x.beginPath(); x.roundRect(x0, y0, w, h, 5); x.fill(); shadow(x, 0); for (let i = 0; i < n * 7; i++) { x.fillStyle = shade(pick(['#3b6d22', '#4b8029', '#315c1c']), rnd(-.15, .2)); x.beginPath(); x.arc(x0 + rnd(w), y0 + rnd(h) - 1, rnd(2.5, 5), 0, TAU); x.fill(); } }

  // ---------- things people leave outside ----------
  function parasol(x, cx, cy, r, a, b = '#fff6e2') { shadow(x, 1, 4, 5, 6); x.fillStyle = b; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); shadow(x, 0); for (let i = 0; i < 8; i += 2) { x.fillStyle = a; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, i * TAU / 8, (i + 1) * TAU / 8); x.fill(); } x.fillStyle = 'rgba(0,0,0,.13)'; x.beginPath(); x.arc(cx, cy, r, -.5, 2.2); x.lineTo(cx, cy); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r * .13, 0, TAU); x.fill(); }
  function lounger(x, cx, cy, turn, hue) { x.save(); x.translate(cx, cy); x.rotate(turn); shadow(x, 1, 3, 3, 3); x.fillStyle = '#fbf6e8'; x.beginPath(); x.roundRect(-7, -15, 14, 30, 3); x.fill(); shadow(x, 0); x.fillStyle = hue; x.fillRect(-5, -4, 10, 17); x.fillStyle = shade(hue, .35); x.fillRect(-5, -13, 10, 7); x.restore(); }
  function car(x, cx, cy, s, hue, turn = 0) {
    x.save(); x.translate(cx, cy); x.rotate(turn); x.scale(s, s); shadow(x, 1, 5, 5, 5, .5);
    x.fillStyle = hue; x.beginPath(); x.roundRect(-14, -32, 28, 64, [10, 10, 7, 7]); x.fill(); shadow(x, 0);
    x.fillStyle = shade(hue, .28); x.fillRect(-9, -28, 18, 14); x.fillStyle = '#26343c'; x.beginPath(); x.roundRect(-11, -13, 22, 32, 5); x.fill();
    x.fillStyle = shade(hue, .14); x.beginPath(); x.roundRect(-9.5, -6, 19, 18, 3); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(-8, -12, 9, 3);
    x.fillStyle = '#fff5cf'; x.fillRect(-12, -32, 5, 3); x.fillRect(7, -32, 5, 3); x.fillStyle = '#c9371f'; x.fillRect(-12, 30, 5, 2.5); x.fillRect(7, 30, 5, 2.5); x.restore();
  }

  const files = {};
  // ---------- lawn: tiles both ways ----------
  {
    const S = 640, [c, x] = canvas(S, S), big = noise(5, 5), mid = noise(20, 20), fine = noise(160, 160);
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    pixels(x, S, S, (i, j) => { const v = (big(i / 128, j / 128) - .5) * 46 + (mid(i / 32, j / 32) - .5) * 30 + (fine(i / 4, j / 4) - .5) * 24; return [116 + v * .95, 160 + v * .85, 54 + v * .4]; });
    for (let i = 0; i < 5200; i++) { const px = rnd(S), py = rnd(S), l = rnd(3, 8); x.strokeStyle = pick(['rgba(62,104,24,.32)', 'rgba(190,214,104,.26)', 'rgba(88,132,34,.34)']); x.lineWidth = 1.2; for (const [ox, oy] of [[0, 0], [-S, 0], [0, -S]]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + rnd(-2, 2), py + oy + l); x.stroke(); } }
    files['lawn.webp'] = [c, .72];
  }
  // ---------- the green belt between streets: palms, trees and benches. Tiles sideways. ----------
  {
    const W = 2400, H = 260, [c, x] = canvas(W, H), wrap = (f, px, r) => { const s = seed; f(px); for (const o of [-W, W]) if (px + o > -r * 1.5 && px + o < W + r * 1.5) { const keep = seed; seed = s; f(px + o); seed = keep; } };
    for (let px = 0; px < W; px += rnd(26, 46)) wrap(p => crown(x, p, 214 + rnd(-7, 7), rnd(15, 22), ['#3b6d22', '#4b8029', '#2f5a1c']), px, 26);
    for (const px of [250, 830, 1320, 1910, 2230]) { x.save(); x.translate(px, 150); x.rotate(rnd(-.4, .4)); shadow(x, 1, 5, 4, 5); for (let i = 0; i < 3; i++) { x.fillStyle = ['#efe0b8', '#e2cf9f', '#efe0b8'][i]; x.fillRect(-32, -13 + i * 9, 64, 7); } shadow(x, 0); x.restore(); }
    for (const [px, py, r] of [[90, 120, 62], [560, 105, 54], [1010, 130, 66], [1560, 112, 58], [2060, 126, 64]]) wrap(p => crown(x, p, py, r), px, r);
    for (const [px, py, r] of [[180, 150, 84], [400, 118, 72], [690, 140, 92], [900, 92, 60], [1190, 128, 88], [1440, 150, 74], [1690, 118, 90], [1830, 160, 62], [2180, 104, 76], [2350, 146, 86]]) wrap(p => palm(x, p, py, r), px, r);
    print(x, W, H, 14); files['belt.webp'] = [c, .8];
  }
  // ---------- six printed houses with pale roofs to write on ----------
  {
    const w = 240, h = 228, [c, x] = canvas(w * 6, h);
    const tints = ['#e8e8ea', '#dfe8ee', '#f0ddd7', '#dfe9dc', '#efe6d0', '#e6e0ec'], cars = { 1: '#2f62ad', 3: '#d0552c', 5: '#e7b93a' };
    for (let k = 0; k < 6; k++) {
      x.save(); x.translate(k * w, 0); if (k % 2) { x.translate(w, 0); x.scale(-1, 1); }
      const t = tints[k], flip = k % 2 ? -1 : 1, sh = on => shadow(x, on, 9, 10 * flip, 10, .5);
      const slope = (pts, dark, vertical) => { poly(x, pts, shade(t, dark)); x.save(); poly(x, pts); x.clip(); x.strokeStyle = 'rgba(60,60,80,.13)'; x.lineWidth = 1.3; for (let v = 0; v < 240; v += 8) { x.beginPath(); vertical ? (x.moveTo(v, 0), x.lineTo(v, h)) : (x.moveTo(0, v), x.lineTo(w, v)); x.stroke(); } x.restore(); };
      const edge = pts => { poly(x, pts); x.strokeStyle = 'rgba(70,66,84,.6)'; x.lineWidth = 2.4; x.lineJoin = 'round'; x.stroke(); };
      // drive and path run to the sidewalk
      x.fillStyle = '#d9d2c0'; x.fillRect(158, 120, 46, h - 120); x.strokeStyle = 'rgba(90,80,60,.35)'; x.lineWidth = 1.5; for (let v = 176; v < h; v += 24) { x.beginPath(); x.moveTo(158, v); x.lineTo(204, v); x.stroke(); }
      const L = 20, R = 212, T = 8, B = 160, M = (T + B) / 2, hip = [58, 0, 46, 58, 0, 46][k];
      if (cars[k]) car(x, 181, 196, .84, cars[k]);
      const body = [[L, T], [R, T], [R, B], [L, B]]; sh(1); poly(x, body, t); sh(0);
      slope([[L, T], [R, T], [R - hip, M], [L + hip, M]], .34); slope([[L, B], [R, B], [R - hip, M], [L + hip, M]], -.045);
      if (hip) { slope([[L, T], [L + hip, M], [L, B]], .16, 1); slope([[R, T], [R - hip, M], [R, B]], -.1, 1); }
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(L + hip, M); x.lineTo(R - hip, M); if (hip) for (const [a, b, d] of [[L, T, L + hip], [L, B, L + hip], [R, T, R - hip], [R, B, R - hip]]) { x.moveTo(a, b); x.lineTo(d, M); } x.stroke(); edge(body);
      // the front wing steps out toward the street
      const wl = [44, 34, 40, 52, 34, 44][k], wr = wl + [76, 92, 82, 70, 98, 78][k], wm = (wl + wr) / 2, wb = 198, peak = 128;
      const wing = [[wl, B - 14], [wm, peak], [wr, B - 14], [wr, wb], [wl, wb]]; sh(1); poly(x, wing, t); sh(0);
      slope([[wl, B - 14], [wm, peak], [wm, wb], [wl, wb]], .24, 1); slope([[wr, B - 14], [wm, peak], [wm, wb], [wr, wb]], -.13, 1); edge(wing);
      x.strokeStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.moveTo(wm, peak); x.lineTo(wm, wb); x.stroke();
      const cx = [186, 40, 188, 30, 184, 32][k]; shadow(x, 1, 3, 5 * flip, 5, .4); x.fillStyle = '#b9806a'; x.fillRect(cx, 18, 17, 17); shadow(x, 0); x.fillStyle = '#4d3a35'; x.fillRect(cx + 5, 23, 7, 7);
      for (const [a, b, s] of [[14, 212, 13], [34, 216, 11], [118, 214, 12], [138, 212, 10], [224, 214, 12]]) crown(x, a, b, s, ['#3b6d22', '#4b8029', '#2f5a1c']);
      bloom(x, 26, 212, 30, 14, [['#f04f7f', '#ff9ab8'], ['#ffd23e', '#fff0a0'], ['#ff7a3c', '#ffc23c'], ['#f4f0ff', '#c79bea'], ['#e8402f', '#ff8f7a'], ['#fff', '#ffd9e6']][k]);
      x.restore();
    }
    print(x, w * 6, h, 9); files['houses.webp'] = [c, .82];
  }
  // ---------- back yards: three pools, then five plain gardens ----------
  {
    const w = 240, h = 120, [c, x] = canvas(w * 8, h);
    const kidney = (px, py, s, m) => { x.beginPath(); x.moveTo(px - 74 * s * m, py); x.bezierCurveTo(px - 78 * s * m, py - 44 * s, px - 22 * s * m, py - 42 * s, px, py - 28 * s); x.bezierCurveTo(px + 26 * s * m, py - 46 * s, px + 80 * s * m, py - 42 * s, px + 74 * s * m, py + 4 * s); x.bezierCurveTo(px + 66 * s * m, py + 42 * s, px - 66 * s * m, py + 48 * s, px - 74 * s * m, py); x.closePath(); };
    for (let k = 0; k < 8; k++) {
      x.save(); x.translate(k * w, 0);
      if (k < 3) {
        const m = k === 1 ? -1 : 1, px = 116, py = 62;
        shadow(x, 1, 5, 4, 5, .35); kidney(px, py, 1.16, m); x.fillStyle = '#f3ead3'; x.fill(); shadow(x, 0);
        kidney(px, py, 1.02, m); const g = x.createLinearGradient(40, 10, 190, 110); g.addColorStop(0, '#8fe2ef'); g.addColorStop(.5, '#4ab9dc'); g.addColorStop(1, '#2a8cc0'); x.fillStyle = g; x.fill(); x.save(); x.clip();
        kidney(px + 7, py + 8, 1.02, m); x.lineWidth = 9; x.strokeStyle = 'rgba(12,78,120,.28)'; x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; for (let i = 0; i < 17; i++) { const a = rnd(44, 180), b = rnd(26, 98), l = rnd(8, 18); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + l / 2, b - 6, a + l, b); x.quadraticCurveTo(a + l * 1.5, b + 5, a + l * 2, b); x.stroke(); } x.restore();
        parasol(x, k === 1 ? 34 : 206, k === 2 ? 30 : 92, 21, ['#e3512f', '#2d7fb5', '#f0a526'][k]); lounger(x, k === 1 ? 212 : 24, 26, .5 * m, ['#3b9fb0', '#e8674a', '#e4b43c'][k]);
      } else if (k === 3) { for (let i = 0; i < 3; i++) { x.fillStyle = '#7a5130'; x.beginPath(); x.roundRect(24, 16 + i * 30, 92, 20, 4); x.fill(); for (let j = 0; j < 8; j++) crown(x, 32 + j * 11, 26 + i * 30, 6, [['#5f9a2f'], ['#8fae3a'], ['#4f8a3a']][i], false); } crown(x, 190, 40, 27); bloom(x, 190, 92, 60, 16, ['#fff', '#ffe27a']); }
      else if (k === 4) { shadow(x, 1, 6, 6, 7); x.fillStyle = '#a4794c'; x.fillRect(132, 16, 78, 52); shadow(x, 0); x.fillStyle = '#b98c5b'; x.fillRect(132, 16, 78, 26); x.strokeStyle = 'rgba(60,30,10,.35)'; x.lineWidth = 1.5; for (let v = 142; v < 210; v += 11) { x.beginPath(); x.moveTo(v, 16); x.lineTo(v, 68); x.stroke(); } crown(x, 52, 56, 34); }
      else if (k === 5) { parasol(x, 70, 56, 33, '#8a5fb8'); x.fillStyle = '#e9d9b0'; for (const [a, b] of [[24, 28], [118, 34], [28, 92], [112, 92]]) { shadow(x, 1, 3, 3, 3); x.beginPath(); x.roundRect(a - 8, b - 8, 16, 16, 4); x.fill(); shadow(x, 0); } hedge(x, 160, 20, 56, 18); bloom(x, 188, 28, 50, 14, ['#f04f7f', '#ffb3c8']); }
      else if (k === 6) { shadow(x, 1, 5, 5, 6); x.fillStyle = '#2f6fae'; x.beginPath(); x.arc(168, 58, 37, 0, TAU); x.fill(); shadow(x, 0); x.fillStyle = '#333c46'; x.beginPath(); x.arc(168, 58, 28, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1.5; x.beginPath(); x.arc(162, 52, 17, 3, 5); x.stroke(); crown(x, 48, 42, 25); crown(x, 82, 82, 18, ['#6f9a2c', '#86ac36']); }
      else { palm(x, 58, 58, 48); x.fillStyle = '#efe0b0'; x.strokeStyle = '#a9713e'; x.lineWidth = 6; shadow(x, 1, 3, 3, 3); x.beginPath(); x.rect(140, 28, 66, 58); x.fill(); shadow(x, 0); x.stroke(); x.fillStyle = '#d8452b'; x.beginPath(); x.arc(160, 62, 8, 0, TAU); x.fill(); x.fillStyle = '#2d7fb5'; x.fillRect(178, 42, 14, 12); }
      x.restore();
    }
    print(x, w * 8, h, 9); files['yards.webp'] = [c, .82];
  }
  // ---------- two cars for the road ----------
  { const [c, x] = canvas(260, 72); car(x, 66, 32, 1, '#cf4a31', Math.PI / 2); car(x, 194, 32, 1, '#2f9a8e', -Math.PI / 2); print(x, 260, 72, 8); files['cars.webp'] = [c, .85]; }
  // ---------- old paper: a tile and its torn top edge ----------
  {
    const S = 512, warm = noise(4, 4), blot = noise(16, 16), fine = noise(256, 256), tone = (i, j) => { const v = (warm(i / 128, j / 128) - .5) * 17 + (blot(i / 32, j / 32) - .5) * 10 + (fine(i / 2, j / 2) - .5) * 13; return [240 + v, 224 + v, 184 + v * 1.25]; };
    const [c, x] = canvas(S, S); x.fillRect(0, 0, S, S); pixels(x, S, S, tone); x.strokeStyle = 'rgba(120,84,30,.1)'; for (let i = 0; i < 90; i++) { const a = rnd(12, S - 40), b = rnd(8, S - 8); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 9, b + rnd(-5, 5), a + rnd(12, 28), b + rnd(-4, 4)); x.stroke(); }
    files['paper.webp'] = [c, .7];
    const W = 2048, H = 64, [e, y] = canvas(W, H), slow = noise(16, 2), quick = noise(150, 2), jag = noise(500, 2), line = i => 13 + slow(i / 128, 0) * 22 + quick(i / 13.66, 0) * 7 + jag(i / 4.1, 0) * 4;
    const rip = (o, fill) => { y.beginPath(); y.moveTo(0, H); for (let i = 0; i <= W; i += 2) y.lineTo(i, line(i % W) + o(i)); y.lineTo(W, H); y.closePath(); y.fillStyle = fill; y.fill(); };
    shadow(y, 1, 7, 0, -3, .55); rip(() => 0, '#fffaf0'); shadow(y, 0); y.globalCompositeOperation = 'source-atop'; rip(i => 5 + jag(i / 3, 1) * 4, '#f0e0b8');
    const body = y.getImageData(0, 0, W, H).data; pixels(y, W, H, (i, j, r, g, b) => body[(j * W + i) * 4 + 3] < 255 || r > 250 ? [r, g, b] : tone(i, j)); files['torn.webp'] = [e, .85];
  }
  // ---------- the table ----------
  {
    const W = 1600, H = 1000, [c, x] = canvas(W, H), bend = noise(8, 8), band = noise(6, 90), grain = noise(60, 1000), pore = noise(200, 500); x.fillRect(0, 0, W, H);
    pixels(x, W, H, (i, j) => { const y = j + bend(i / 200, j / 125) * 60, v = (band(i / 266, y / 12) - .5) * 26 + (grain(i / 27, y / 1.06) - .5) * 15 + (pore(i / 8, j / 2) - .5) * 9 + Math.sin(y / 23 + bend(i / 300, j / 300) * 9) * 5; return [104 + v, 66 + v * .74, 42 + v * .54]; });
    for (const y of [248, 502, 749]) { x.fillStyle = 'rgba(22,10,4,.55)'; x.fillRect(0, y, W, 2.5); x.fillStyle = 'rgba(255,214,160,.1)'; x.fillRect(0, y + 2.5, W, 1.5); }
    files['table.webp'] = [c, .6];
  }
  return Object.fromEntries(Object.entries(files).map(([k, [c, q]]) => [k, c.toDataURL('image/webp', q)]));
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), page = await browser.newPage();
  for (const [name, url] of Object.entries(await page.evaluate(paint))) { const data = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, name), data); console.log(name, Math.round(data.length / 1024) + ' KB'); }
  await browser.close();
})();
