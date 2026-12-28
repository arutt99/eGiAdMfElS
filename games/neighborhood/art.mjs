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

// The action emblems: flat shapes in one color family on the cards' paper, like the pad's symbols. In the order of `acts`.
const plate = (fill, pts = '10 22 112 8 106 88 16 94') => `<polygon points="${pts}" fill="${fill}"/>`;
const pickets = [14, 31, 48, 65, 82, 99].map(x => `<path d="M${x} 88V46l6.500-9 6.500 9v42z"/>`).join('');
const coin = (x, y) => `<path d="M${x} ${y}v8c0 8 26 8 26 0v-8z" fill="#5b2f8c"/><ellipse cx="${x + 13}" cy="${y}" rx="13" ry="5.500" fill="#b48be0"/>`;
const emblems = [
  // Fence: pickets in front of a roof
  plate('#d9c3a5') + '<path d="M26 56 60 20l34 36v26H26z" fill="#a98d6d"/><path d="M76 20h9v20l-9-9z" fill="#8a6f52"/><g fill="#fffaf0" stroke="#6b523a" stroke-width="2.500" stroke-linejoin="round"><path d="M8 54h110v8H8zM8 73h110v8H8z"/>' + pickets + '</g>',
  // Park: a round tree over a bench
  plate('#a9d18a', '8 14 108 6 114 92 14 86') + '<ellipse cx="58" cy="87" rx="46" ry="6" fill="#2c6427"/><path d="M44 87c4-14 3-24 1-34h11c-1 12 0 22 4 34z" fill="#6d4a2b"/><g fill="#2f7a34"><circle cx="31" cy="42" r="17"/><circle cx="67" cy="42" r="18"/><circle cx="49" cy="26" r="20"/></g><g fill="#5fae4a"><circle cx="27" cy="37" r="9"/><circle cx="44" cy="19" r="11"/><circle cx="64" cy="35" r="8"/></g><path d="M72 64h36v5H72zM72 72h36v5H72zM76 77h4v11h-4zM100 77h4v11h-4z" fill="#fffaf0"/>',
  // Pool: a kidney pool with a ladder and a beach ball
  plate('#a5dcec', '6 20 104 6 116 84 18 94') + '<path d="M12 62c0-20 24-23 42-18 16 4 24-8 40-4 17 4 20 24 10 36-12 14-40 9-56 11-22 3-36-8-36-25z" fill="#fffaf0"/><path d="M19 62c0-14 19-16 34-12 17 4 26-7 40-4 12 3 14 17 6 25-10 10-34 6-52 8-18 2-28-5-28-17z" fill="#1f8db5"/><path d="M30 63q6-5 12 0t12 0 12 0M58 73q6-5 12 0t12 0" fill="none" stroke="#c9f0fa" stroke-width="3" stroke-linecap="round"/><path d="M80 62V34q0-8 7-8t7 8M97 62V34q0-8 7-8t7 8M80 44h17M80 53h17" fill="none" stroke="#0a5673" stroke-width="4" stroke-linecap="round"/><circle cx="36" cy="28" r="13" fill="#fffaf0"/><path d="M36 15q-9 13 0 26 9-13 0-26zM24 23q3 9 1 11-3-5-1-11zM48 23q-3 9-1 11 3-5 1-11z" fill="#d9482c"/>',
  // Worker: a hard hat between two cones of light
  plate('#f8c98c', '12 10 108 16 112 90 8 84') + '<path d="M20 70c0-28 18-46 40-46s40 18 40 46z" fill="#ee7a1e"/><path d="M50 26q10-7 20 0v36H50z" fill="#ffb04f"/><path d="M34 36q-8 10-8 26M86 36q8 10 8 26" fill="none" stroke="#b94f0c" stroke-width="4" stroke-linecap="round"/><path d="M8 72q0-7 7-7h90q7 0 7 7 0 9-9 9H17q-9 0-9-9z" fill="#c4560d"/><path d="M12 71h96" stroke="#ffb04f" stroke-width="3" stroke-linecap="round"/>',
  // Extend: a house and its B next door
  plate('#f3b3c2', '8 8 112 18 108 90 14 92') + '<path d="M12 50 42 22l30 28v36H12z" fill="#fffaf0"/><path d="M6 52 42 18l36 34" fill="none" stroke="#a42250" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 86V64h18v22z" fill="#a42250"/><path d="M64 62h46v24H64z" fill="#d23b68"/><path d="M58 63 87 40l29 23z" fill="#7f1539"/><path d="M80 82V66h7a4 4 0 0 1 0 8h-7 8a4 4 0 0 1 0 8z" fill="none" stroke="#fffaf0" stroke-width="3.400" stroke-linejoin="round"/>',
  // Upgrade: coins stacked against a rising arrow
  plate('#cdb3e6', '10 26 106 4 112 80 14 94') + '<path d="M12 78 78 30l-8-11 38-7-8 38-9-11-66 49z" fill="#7a4bb0"/>' + coin(20, 78) + coin(48, 78) + coin(48, 68) + coin(48, 58) + coin(76, 78) + coin(76, 68) + coin(76, 58) + coin(76, 48),
];
export const emblem = a => `<svg class="emblem" viewBox="0 0 122 100" aria-hidden="true">${emblems[a]}</svg>`;
// An estate as the plans draw it: that many roofs inside one fence.
export const estate = n => `<svg class="lotline" viewBox="0 0 ${n * 22 + 10} 40" style="--n:${n}" aria-hidden="true"><path d="M2 38V2h${n * 22 + 6}v36" fill="#fffaf0" fill-opacity=".55" stroke="#2c3a36" stroke-width="2.500"/>${Array.from({ length: n }, (_, i) => `<path d="M${7.5 + i * 22} 10h17v15h-9v6h-6v-6h-2z" fill="#8f9c9a" stroke="#5d6b6a" stroke-width="1"/>`).join('')}</svg>`;
