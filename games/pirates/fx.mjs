// Sound and motion. Everything here is decoration: the game plays the same with
// sound muted, with reduced motion switched on, or with every animation cut short.

const SOUND_KEY = 'pirates.sound';
let soundOn = true;
try { soundOn = localStorage.getItem(SOUND_KEY) !== 'false'; } catch { /* Storage can be unavailable. */ }
export const isSoundOn = () => soundOn;
export function setSound(on) {
  soundOn = on;
  try { localStorage.setItem(SOUND_KEY, String(on)); } catch { /* The choice lasts for this tab. */ }
}
export const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- sound: synthesized, so there is nothing to download ----------
let ac = null, out = null, hiss = null;
function audio() {
  if (!soundOn) return null;
  if (!ac) {
    // Browsers only allow audio to begin inside a tap, so the first tap builds this.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    ac = new Context();
    out = ac.createGain(); out.gain.value = .5;
    const limiter = ac.createDynamicsCompressor(); out.connect(limiter); limiter.connect(ac.destination);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function envelope(g, t, attack, length, peak) {
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t + attack + length);
}
function tone(f, at, length, { type = 'sine', gain = .2, to = null, attack = .005, lp = null } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  let node = o;
  if (lp) { const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lp; o.connect(filter); node = filter; }
  node.connect(g); g.connect(out); envelope(g, t, attack, length, gain);
  o.start(t); o.stop(t + attack + length + .05);
}
function noise(at, length, { gain = .2, type = 'bandpass', f = 2000, to = null, q = 1, attack = .004 } = {}) {
  const t = ac.currentTime + at, source = ac.createBufferSource(), filter = ac.createBiquadFilter(), g = ac.createGain();
  source.buffer = hiss; source.loop = true;
  filter.type = type; filter.frequency.setValueAtTime(f, t); filter.Q.value = q;
  if (to) filter.frequency.exponentialRampToValueAtTime(to, t + length);
  source.connect(filter); filter.connect(g); g.connect(out); envelope(g, t, attack, length, gain);
  source.start(t, Math.random() * .5); source.stop(t + attack + length + .05);
}
const coin = (at, i = 0) => { const f = 1580 * 1.045 ** Math.min(i, 10); tone(f, at, .16, { gain: .07 }); tone(f * 1.5, at + .012, .13, { gain: .045 }); };
const splash = at => { noise(at, .5, { gain: .22, type: 'lowpass', f: 2400, to: 260, q: .5, attack: .02 }); tone(150, at, .3, { gain: .16, to: 48 }); };
const SOUNDS = {
  tap: () => tone(700, 0, .045, { type: 'triangle', gain: .07, to: 520 }),
  sheet: () => noise(0, .16, { gain: .05, f: 500, to: 1400, q: .8, attack: .03 }),
  slide: () => noise(0, .17, { gain: .13, f: 1300, to: 3400, q: .7, attack: .03 }),
  land: at => { noise(at, .05, { gain: .2, type: 'lowpass', f: 1500, q: .6 }); tone(170, at, .06, { gain: .1, to: 95 }); },
  coins: (at, n = 3) => { for (let i = 0; i < Math.min(n, 12); i++) coin(at + i * .065, i); },
  bust: at => { noise(at, .16, { gain: .38, type: 'lowpass', f: 900, q: .8 }); tone(120, at, .3, { type: 'square', gain: .12, to: 45, lp: 600 }); splash(at + .55); },
  boom: at => { noise(at, .55, { gain: .5, type: 'lowpass', f: 1100, to: 90, q: .6 }); tone(95, at, .5, { gain: .4, to: 32 }); },
  sword: at => { [2100, 3150, 4300].forEach(f => tone(f, at, .28, { type: 'triangle', gain: .035 })); noise(at, .09, { gain: .16, f: 5200, q: 2 }); },
  kraken: at => { tone(72, at, .75, { type: 'sawtooth', gain: .2, to: 44, attack: .1, lp: 320 }); noise(at, .6, { gain: .1, type: 'lowpass', f: 420, attack: .12 }); },
  oracle: at => [784, 988, 1175, 1568].forEach((f, i) => tone(f, at + i * .06, .45, { gain: .05, attack: .02 })),
  mermaid: at => [523, 659, 880].forEach((f, i) => tone(f, at + i * .1, .42, { gain: .06, to: f * 1.03, attack: .05 })),
  bell: at => { tone(880, at, .7, { gain: .1 }); tone(1764, at, .4, { gain: .035 }); tone(2390, at, .25, { gain: .02 }); },
  win: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, i * .13, .32, { type: 'triangle', gain: .13 })); [523, 659, 784, 1047].forEach(f => tone(f, .56, 1.1, { type: 'triangle', gain: .07, attack: .02 })); },
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, i * .22, .4, { type: 'triangle', gain: .1 })),
};
export function sound(name, delayMs = 0, ...args) {
  try { if (audio()) SOUNDS[name]?.(delayMs / 1000, ...args); } catch { /* Audio is unavailable; carry on quietly. */ }
}
addEventListener('pointerdown', () => { try { audio(); } catch { /* No audio here. */ } }, { capture: true, passive: true });

// ---------- motion ----------
const layer = () => document.getElementById('fx');
export function clearFx() { layer().replaceChildren(); }
export const rectOf = el => { const r = el?.getBoundingClientRect(); return r?.width ? { left: r.left, top: r.top, width: r.width, height: r.height } : null; };
const middle = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
// The transform that makes something resting at `home` look as if it were at `r`.
const posed = (r, home) => {
  const a = middle(r), b = middle(home);
  return { x: a.x - b.x, y: a.y - b.y, s: Math.max(r.width / home.width, .05) };
};
const GLIDE = 'cubic-bezier(.3,.75,.3,1)';

// Slides an element into its resting place from wherever it was before.
export function arrive(el, from, { ms = 420, delay = 0 } = {}) {
  const home = rectOf(el); if (!home || !from) return;
  const p = posed(from, home);
  if (Math.abs(p.x) + Math.abs(p.y) < 2 && Math.abs(p.s - 1) < .02) return;
  el.classList.add('moving');
  const flight = el.animate([{ transform: `translate(${p.x}px,${p.y}px) scale(${p.s})` }, { transform: 'none' }], { duration: ms, delay, easing: GLIDE, fill: 'backwards' });
  flight.onfinish = () => el.classList.remove('moving');
}
// Sends an element away from its place, and leaves it gone.
export function depart(el, home, to, { ms = 480, delay = 0, spin = 0, drop = false } = {}) {
  if (!home || !to) return;
  const p = posed(to, home);
  el.classList.add('moving');
  el.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${p.x * .5}px,${p.y * .5 + (drop ? 14 : -22)}px) scale(${(1 + p.s) / 2}) rotate(${spin / 2}deg)`, opacity: 1, offset: .5 },
    { transform: `translate(${p.x}px,${p.y}px) scale(${p.s}) rotate(${spin}deg)`, opacity: 1, offset: .92 },
    { transform: `translate(${p.x}px,${p.y}px) scale(${p.s}) rotate(${spin}deg)`, opacity: 0 },
  ], { duration: ms, delay, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' });
}
// A stand-in for a card whose real element is not on screen at both ends of a move.
export function ghost(html, from, to, options = {}) {
  if (!from || !to) return;
  const big = from.width >= to.width ? from : to;
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const el = holder.firstElementChild;
  const c = middle(from);
  el.classList.add('ghost'); el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
  el.style.cssText += `;left:${c.x - big.width / 2}px;top:${c.y - big.width / .68 / 2}px;width:${big.width}px;height:${big.width / .68}px;--card-w:${big.width}px`;
  layer().append(el);
  const s = from.width / big.width, p = posed(to, { left: c.x - big.width / 2, top: c.y - big.width / .68 / 2, width: big.width, height: big.width / .68 });
  const flight = el.animate([
    { transform: `scale(${s})`, opacity: 1 },
    { transform: `translate(${p.x}px,${p.y}px) scale(${p.s})`, opacity: 1, offset: .9 },
    { transform: `translate(${p.x}px,${p.y}px) scale(${p.s})`, opacity: 0 },
  ], { duration: options.ms || 480, delay: options.delay || 0, easing: GLIDE, fill: 'both' });
  flight.onfinish = () => el.remove();
}
// A draw reads as a deal: the card leaves the deck face down, turns over in the air
// and lands in the haul. The real card flies; the back is a stand-in half a turn
// behind it, and backface-visibility swaps one for the other at the halfway point.
export function deal(card, from, ms) {
  const to = rectOf(card); if (!to || !from) return;
  const back = document.createElement('div');
  back.className = 'flip-back';
  back.style.cssText = `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`;
  layer().append(back);
  card.classList.add('moving', 'flipping');
  const p = posed(from, to);
  const arc = spin => [
    { transform: `perspective(1100px) translate(${p.x}px,${p.y}px) scale(${p.s}) rotateY(${180 + spin}deg)` },
    { transform: `perspective(1100px) translate(${p.x * .5}px,${p.y * .5 - 18}px) scale(${(p.s + 1.1) / 2}) rotateY(${90 + spin}deg)`, offset: .5 },
    { transform: `perspective(1100px) rotateY(${spin}deg)` },
  ];
  const options = { duration: ms, easing: 'cubic-bezier(.3,.8,.35,1)', fill: 'both' };
  const flight = card.animate(arc(0), options);
  back.animate(arc(-180), options);
  const land = () => { flight.cancel(); card.classList.remove('moving', 'flipping'); back.remove(); };
  flight.onfinish = land;
  setTimeout(land, ms + 80);
}
export function pop(el, delay = 0) { el?.animate({ scale: [1, 1.14, 1] }, { duration: 300, delay, easing: 'ease-out' }); }
export function shake(el, delay = 0, size = 9) {
  el?.animate({ translate: ['0 0', `${-size}px 3px`, `${size}px -3px`, `${-size * .6}px 2px`, `${size * .4}px -1px`, '0 0'] }, { duration: 420, delay, easing: 'ease-out' });
}
// Counts a number from its old value to its new one; the final text is always exact.
export function count(el, from, to, delay = 0, ms = 600) {
  if (!el || from === to) return;
  el.textContent = from;
  const begin = performance.now() + delay;
  const step = now => {
    if (!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - begin) / ms));
    el.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Frames stop in a background tab; make sure the total never stays behind.
  setTimeout(() => { if (el.isConnected) el.textContent = to; }, delay + ms + 60);
}
export function floater(rect, text, cls = '', delay = 0) {
  if (!rect) return;
  const el = document.createElement('b'), c = middle(rect);
  el.className = `floater ${cls}`; el.textContent = text;
  el.style.cssText = `left:${c.x}px;top:${c.y}px`;
  layer().append(el);
  el.animate([
    { transform: 'translate(-50%,-20%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.1)', opacity: 1, offset: .25 },
    { transform: 'translate(-50%,-130%) scale(1)', opacity: 1, offset: .7 },
    { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 },
  ], { duration: 1200, delay, easing: 'ease-out', fill: 'both' }).onfinish = () => el.remove();
}
// Coins, smoke or spray thrown out from the middle of something.
export function burst(rect, kind, n = 14, delay = 0, reach = 120) {
  if (!rect) return;
  const c = middle(rect);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = `particle particle--${kind}`;
    el.style.cssText = `left:${c.x}px;top:${c.y}px`;
    layer().append(el);
    const angle = Math.random() * Math.PI * 2, d = reach * (.35 + Math.random() * .65);
    const x = Math.cos(angle) * d, y = Math.sin(angle) * d * .7, fall = kind === 'smoke' ? -40 : 70;
    const size = .6 + Math.random() * .8;
    el.animate([
      { transform: `translate(-50%,-50%) scale(${size * .4})`, opacity: 0 },
      { opacity: 1, offset: .12 },
      { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y - 30}px)) scale(${size}) rotate(${x * 2}deg)`, opacity: .95, offset: .55 },
      { transform: `translate(calc(-50% + ${x * 1.2}px),calc(-50% + ${y + fall}px)) scale(${size * (kind === 'smoke' ? 1.7 : .8)}) rotate(${x * 4}deg)`, opacity: 0 },
    ], { duration: 800 + Math.random() * 450, delay: delay + Math.random() * 60, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = () => el.remove();
  }
}
export function banner(rect, text, cls = '') {
  if (!rect) return;
  const el = document.createElement('div');
  el.className = `turn-banner ${cls}`;
  el.style.cssText = `left:${rect.left}px;width:${rect.width}px;top:${rect.top + rect.height / 2}px`;
  el.innerHTML = '<span></span>'; el.firstChild.textContent = text;
  layer().append(el);
  el.animate([
    { opacity: 0, clipPath: 'inset(0 50% 0 50%)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0%)', offset: .22 },
    { opacity: 1, clipPath: 'inset(0 0% 0 0%)', offset: .75 }, { opacity: 0, clipPath: 'inset(0 0% 0 0%)' },
  ], { duration: 1050, easing: 'ease-out', fill: 'both' }).onfinish = () => el.remove();
}
