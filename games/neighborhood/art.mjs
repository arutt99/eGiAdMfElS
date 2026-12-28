// Everything on the printed board: roofs to write on, back yards, roundabout tokens and the score pad's symbols.
// The pictures are sprites painted by tools/paint.cjs. Pen marks are live text and shapes on top of them.

const spot = (k, of) => ` style="--at:${+(k / (of - 1) * 100).toFixed(3)}%"`;
// The board is printed, so a lot always has the same house and garden. Neighbors never match.
const roof = (r, c) => (c * 5 + r * 2 + Math.floor(c / 6)) % 6, garden = (r, c) => 3 + (c * 3 + r) % 5;
const written = (n, bis = false) => `<text x="${bis ? 96 : 118}" y="130" text-anchor="middle">${n}</text>${bis ? '<text class="bis" x="188" y="76" text-anchor="middle">B</text>' : ''}`;
const house = (r, c, cls, text) => `<svg class="house ${cls}" viewBox="0 0 240 228" aria-hidden="true"${spot(roof(r, c), 6)}>${text}</svg>`;

export const vacant = (r, c) => house(r, c, 'vacant', '');
export const built = (r, c, v) => house(r, c, 'built', written(v.n, v.ext));
export const ghost = (r, c, n) => house(r, c, 'ghost', written(String(n).replace('B', ''), String(n).endsWith('B')));
// A pool site is circled when its pool is built and crossed out once the chance is gone.
export const yard = (r, c, pool, state = '') => `<i class="back ${pool ? 'pool ' + state : ''}"${spot(pool ? (r + c) % 3 : garden(r, c), 8)}></i>`;
export const roundabout = () => '<svg class="ring" viewBox="0 0 60 60" aria-hidden="true"><circle cx="31.500" cy="32.500" r="27" fill="#10220a" opacity=".4"/><circle cx="30" cy="30" r="27" fill="#5f656d" stroke="#f3ead3" stroke-width="2.500"/><circle cx="30" cy="30" r="19" fill="none" stroke="#ffe9a8" stroke-width="1.300" stroke-dasharray="4.500 3.500"/><circle cx="30" cy="30" r="12.500" fill="#f3ead3"/><circle cx="30" cy="30" r="10.500" fill="#6a9c33"/><path d="M30 30l-7-5m7 5 2-9m-2 9 8.500-3M30 30l6 7m-6-7-4 8m4-8-9 2" stroke="#2f6b1f" stroke-width="3" stroke-linecap="round"/></svg>';

// The two marks a player makes on the score tracks. Style.css shows them as --cross and --loop. A new one is a real
// path on top, so it can be drawn: `at` is the second its pen touches down.
const marks = { x: [['M6 8q13 11 28 25', .13], ['M34 6Q19 17 5 34', .13]], o: [['M27 5C13 1 3 9 3 20s8 17 18 17 17-8 16-18S27 4 14 6', .3]] };
const line = { x: 4, o: 3 }, canvas = (kind, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" preserveAspectRatio="none" fill="none" stroke="#1d2c78" stroke-width="${line[kind]}" stroke-linecap="round">${body}</svg>`;
export function install() {
  for (const [name, kind] of [['--cross', 'x'], ['--loop', 'o']]) document.documentElement.style.setProperty(name, `url("data:image/svg+xml,${encodeURIComponent(canvas(kind, marks[kind].map(([d]) => `<path d="${d}"/>`).join('')))}")`);
}
export function stroke(kind, at) {
  const el = document.createElement('span'); el.className = 'stroke';
  el.innerHTML = canvas(kind, marks[kind].map(([d, secs], i) => `<path d="${d}" pathLength="1" style="animation:draw ${secs}s ${(at + i * secs).toFixed(2)}s backwards"/>`).join(''));
  return el;
}

// Flat, single-color symbols for the score pad, one per section.
const symbols = {
  plans: '<path d="M8 4h17l7 7v25H8z" fill="#fff8e4"/><path d="M25 4v7h7" fill="#d9c79a"/><path d="M12 16h16M12 21h16M12 26h9" stroke="#2f7f78" stroke-width="2"/><circle cx="26" cy="29" r="5" fill="#c8432a"/>',
  parks: '<path d="M18 24h4v13h-4z" fill="#7a5130"/><circle cx="12" cy="20" r="8" fill="#3f7f2f"/><circle cx="28" cy="20" r="8" fill="#356f28"/><circle cx="20" cy="12" r="9.500" fill="#5b9a37"/><path d="M14 10q3-4 7-3" stroke="#a9cf68" stroke-width="2" fill="none"/>',
  pools: '<path d="M2 26q0-9 12-8 6 1 11-1 13-3 13 8t-14 11Q2 38 2 26z" fill="#fff8e4"/><path d="M5 26q0-6 9-5.500 6 .8 12-1 9-1.500 9 6t-12 7.500Q5 34 5 26z" fill="#2d95c4"/><path d="M10 27q3-2.500 6 0t6 0 6 0" stroke="#e9fbff" stroke-width="2" fill="none"/><path d="M8 13a10 10 0 0 1 18-7z" fill="#e3512f"/><path d="M17 10l4 12" stroke="#7a5130" stroke-width="1.800"/>',
  workers: '<path d="M16 5h8l7 27H9z" fill="#ee7a1e"/><path d="M14.200 12h11.600l1.600 6H12.600zM11 24h18l1.500 5h-21z" fill="#fff8e4"/><path d="M5 32h30v4H5z" fill="#c95a10"/>',
  estates: '<path d="M3 22 13 13l10 9v13H3z" fill="#fff8e4"/><path d="M1 23 13 11l12 12" stroke="#74509c" stroke-width="3.500" fill="none"/><path d="M10 27h6v8h-6z" fill="#74509c"/><path d="M31 35V14m-6 7 6-8 6 8" stroke="#74509c" stroke-width="4.500" fill="none"/>',
  extensions: '<path d="M3 20 14 10l11 10v15H3z" fill="#fff8e4"/><path d="M1 21 14 9l13 12" stroke="#ffd27a" stroke-width="3" fill="none"/><path d="M26 23h11v12H26z" fill="#ffd27a"/><path d="M9 33V20h5a3 3 0 0 1 0 6H9h6a3.500 3.500 0 0 1 0 7z" stroke="#a42c17" stroke-width="2.400" fill="none"/>',
  refusals: '<path d="M8 4h24v32H8z" fill="#fff8e4"/><path d="M12 10h16M12 15h16" stroke="#c9b27c" stroke-width="2"/><path d="m13 20 14 12m0-12L13 32" stroke="#a42c17" stroke-width="4"/>',
  roundabouts: '<circle cx="20" cy="20" r="15" fill="#5f656d"/><circle cx="20" cy="20" r="15" fill="none" stroke="#fff8e4" stroke-width="2"/><circle cx="20" cy="20" r="6.500" fill="#7fb33f" stroke="#fff8e4" stroke-width="2"/>',
};
export const symbol = name => `<svg class="sym" viewBox="0 0 40 40" aria-hidden="true">${symbols[name]}</svg>`;
// The pen beside the cards, on screens with room for it.
export const pen = '<svg class="pen" viewBox="0 0 300 24" aria-hidden="true"><path d="M2 12 26 6v12z" fill="#c9ced6"/><path d="M2 12l7-1.800v3.600z" fill="#1d2c78"/><path d="M26 4.500h168v15H26z" fill="#f4ead0"/><path d="M26 4.500h168v4.500H26z" fill="#fffaf0"/><path d="M26 16h168v3.500H26z" fill="#cbb98f"/><path d="M190 3h96q10 0 10 9t-10 9h-96z" fill="#1d2c78"/><path d="M190 5h98q5 1 6 4H190z" fill="#4a5cb4"/><path d="M186 3h7v18h-7z" fill="#e2b33c"/><path d="M212 1.500h66q4 0 4 3H212z" fill="#e2b33c"/></svg>';
