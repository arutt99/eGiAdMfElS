// Game feel: synthesized sound, haptics, banners, floaters, count-ups and confetti.
// Adapted from games/slap/fx.mjs. Everything here is decoration: the game plays the same without it.

let on = true;
export function enable(v) { on = v; }
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- haptics ----------
// iOS Safari has no Vibration API. Since iOS 18, toggling a switch-style checkbox through its label
// gives a system haptic tick, which only works inside a user gesture. Android uses navigator.vibrate.
let hLabel = null;
function hapticEl() {
  if (hLabel) return hLabel;
  hLabel = document.createElement('label');
  hLabel.setAttribute('aria-hidden', 'true');
  hLabel.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9px;top:-9px';
  const input = document.createElement('input');
  input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
  hLabel.append(input); document.body.append(hLabel);
  return hLabel;
}
export function haptic(kind = 'light') {
  if (!on) return;
  if (navigator.vibrate) { navigator.vibrate({ light: 8, medium: 16, success: [10, 60, 14], error: [10, 40, 10] }[kind] || 8); return; }
  const el = hapticEl();
  el.click();
  if (kind === 'error' || kind === 'success') setTimeout(() => el.click(), 70);
}

// ---------- sound ----------
let ac = null, out = null, noiseBuf = null, pen = null, start = 0, dest = null; // start and dest: when and where the sound being built goes
function audio() {
  if (!on) return null;
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    out = ac.createGain(); out.gain.value = .55;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// iOS only lets audio start inside a gesture: wake the context on the first touch.
addEventListener('pointerdown', () => { try { audio(); } catch { /* audio unavailable */ } }, { capture: true, passive: true });

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(f, at, dur, { type = 'sine', gain = .2, to = null, attack = .005 } = {}) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + start + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(g); g.connect(dest || out); env(g, t, attack, dur, gain);
  o.start(t); o.stop(t + attack + dur + .05);
}
function noise(at, dur, { gain = .2, type = 'bandpass', f = 2000, to = null, q = 1, attack = .004 } = {}) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + start + at, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; src.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  src.connect(fl); fl.connect(g); g.connect(dest || out); env(g, t, attack, dur, gain);
  src.start(t, Math.random() * .5); src.stop(t + attack + dur + .05);
}
// A felt tip on card: a dry hiss with a thin squeak riding on it.
const felt = (at, dur, f, to, gain = .15) => { noise(at, dur, { gain, f, to, q: 1.3, attack: dur * .25 }); tone(f * .52, at + dur * .12, dur * .7, { gain: gain * .13, to: to * .5, attack: dur * .3 }); };
const knock = (at = 0, f = 190) => { noise(at, .045, { gain: .34, f: 1500, to: 700, q: .8, attack: .002 }); tone(f, at, .08, { gain: .2, to: f * .6 }); };

const sfx = {
  tap() { tone(760, 0, .04, { type: 'triangle', gain: .08, to: 560 }); },
  card() { noise(0, .05, { gain: .18, f: 3900, to: 2300, q: 1.2 }); noise(.05, .05, { gain: .1, type: 'lowpass', f: 900, q: .7 }); },
  deal() { for (let i = 0; i < 3; i++) noise(i * .06, .05, { gain: .13, f: 4000, to: 2200, q: 1.2 }); },
  sheet() { noise(0, .16, { gain: .05, f: 500, to: 1400, q: .8, attack: .03 }); },
  undo() { tone(520, 0, .07, { type: 'triangle', gain: .08, to: 340 }); },
  // the pen: a number, a crossed-off value, a circle, a fence line and a highlighter
  write() { felt(0, .1, 2700, 4300); felt(.13, .08, 4200, 2900, .12); felt(.24, .11, 2900, 3900, .13); },
  jot() { felt(0, .07, 2900, 4200, .1); felt(.09, .08, 3900, 2900, .09); },
  scratch() { felt(0, .09, 4600, 2100, .2); felt(.13, .09, 2300, 4800, .2); },
  circle() { felt(0, .16, 2500, 4000, .13); felt(.13, .17, 4000, 2600, .12); },
  fence() { felt(0, .3, 2200, 3500, .19); },
  highlight() { noise(0, .36, { gain: .1, f: 1500, to: 2300, q: .8, attack: .08 }); },
  // leaves, then a bird
  park() { noise(0, .22, { gain: .1, f: 3200, to: 5200, q: .6, attack: .05 }); tone(1850, .17, .06, { gain: .06, to: 2500 }); tone(2100, .27, .07, { gain: .05, to: 2800 }); },
  // a splash and two bubbles
  pool() { noise(0, .28, { gain: .26, type: 'lowpass', f: 2400, to: 420, q: .8 }); tone(420, .13, .08, { gain: .1, to: 880 }); tone(520, .22, .07, { gain: .08, to: 1080 }); },
  worker() { knock(0, 150); tone(980, .05, .1, { type: 'triangle', gain: .06 }); },
  token() { knock(0, 210); knock(.09, 150); },
  // coins stacking
  upgrade() { [2300, 2560, 2860].forEach((f, i) => { tone(f, i * .065, .1, { type: 'triangle', gain: .06 }); tone(f * 1.48, i * .065, .07, { gain: .03 }); }); },
  estate() { [659, 880].forEach((f, i) => tone(f, i * .09, .2, { type: 'triangle', gain: .09 })); },
  claim() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .24, { type: 'triangle', gain: .11 })); },
  refuse() { tone(210, 0, .11, { type: 'triangle', gain: .13, to: 150 }); tone(160, .12, .14, { type: 'triangle', gain: .11, to: 110 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .3, { type: 'triangle', gain: .12 }));
    [523, 659, 784, 1047].forEach(f => tone(f, .52, .9, { type: 'triangle', gain: .07, attack: .02 }));
  },
  lose() { [392, 349, 330, 262].forEach((f, i) => tone(f, i * .19, .32, { type: 'triangle', gain: .09 })); },
};
export function play(name, at = 0) { if (on) try { start = at; sfx[name]?.(); } catch { /* audio unavailable */ } finally { start = 0; } }
// A move's pen strokes are booked ahead, so the next move has to be able to call off what is left of them.
export function lift() { if (pen) pen.gain.setTargetAtTime(0, ac.currentTime, .015); pen = null; }
export function playPen(name, at) {
  if (!on) return;
  try { if (!pen && audio()) { pen = ac.createGain(); pen.connect(out); } dest = pen; play(name, at); } catch { /* audio unavailable */ } finally { dest = null; }
}

// ---------- banners, floaters, count-ups ----------
const layer = () => document.getElementById('fx');
export function clear() { layer().replaceChildren(); }
export function banner(title, sub = '') {
  const el = document.createElement('div');
  el.className = 'banner'; el.setAttribute('aria-hidden', 'true');
  const b = document.createElement('b'), s = document.createElement('small');
  b.textContent = title; s.textContent = sub; el.append(b, s);
  layer().querySelectorAll('.banner').forEach(x => x.remove());
  layer().append(el);
  setTimeout(() => el.remove(), 1500);
}
// "+7" rising from where it happened and flying into the score.
export function floater(text, from, toEl, bad = false) {
  const to = toEl?.getBoundingClientRect(); if (!to || reduced()) return;
  const el = document.createElement('div'), x = to.left + to.width / 2, y = to.top + to.height / 2;
  el.className = 'floater' + (bad ? ' bad' : ''); el.textContent = text; el.setAttribute('aria-hidden', 'true');
  el.style.left = `${from.x}px`; el.style.top = `${from.y}px`;
  el.style.setProperty('--dx', `${x - from.x}px`); el.style.setProperty('--dy', `${y - from.y}px`);
  layer().append(el);
  setTimeout(() => el.remove(), 1000);
}
export function countUp(el, to, ms = 900) {
  if (!el || reduced() || to <= 0) return;
  const t0 = performance.now();
  el.textContent = 0;
  const step = now => {
    const k = Math.min(1, Math.max(0, now - t0) / ms);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function bump(el) { if (!el || reduced()) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

// ---------- confetti ----------
export function confetti() {
  if (reduced()) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.className = 'confetti'; layer().append(cv);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr, g = cv.getContext('2d');
  const colors = ['#ffcc4a', '#e25432', '#1d9aa0', '#fff4d9', '#8dbb55', '#66527b'];
  const bits = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 16 * dpr, vy: (-Math.random() * 15 - 6) * dpr,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, w: (5 + Math.random() * 5) * dpr, h: (8 + Math.random() * 8) * dpr, c: colors[Math.random() * colors.length | 0],
  }));
  const t0 = performance.now();
  const frame = now => {
    const t = now - t0; g.clearRect(0, 0, W, H);
    for (const b of bits) {
      b.vy += .45 * dpr; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      const tall = Math.abs(Math.cos(b.r * 2));
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.max(0, 1 - t / 2800);
      g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2 * tall, b.w, b.h * tall + 1); g.restore();
    }
    if (t < 2800 && cv.isConnected) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}
