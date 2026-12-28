// Everything drawn on a street: houses, empty lots, pools, roundabouts and the cars that pass by.
// The shapes are symbols in one hidden sheet, so a street of thirteen houses is thirteen small <use> tags.
// Colors come from custom properties (--roof, --wall…) set on the drawing that uses them.

const bush = (x, y, s = 1, bloom = '#f0588c') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 1a4 4 0 0 1 1-6 4.500 4.500 0 0 1 8-1.500A4 4 0 0 1 7-1l0 2z" fill="#2f6b34"/><path d="M-6-1.500a3.500 3.500 0 0 1 2-4 4 4 0 0 1 6-.8q-4 .3-5 3-2-.4-3 1.800z" fill="#7fae3a"/><g fill="${bloom}"><circle cx="-3.500" cy="-1.600" r="1.100"/><circle cx="1.200" cy="-3.600" r="1.100"/><circle cx="4" cy="-.9" r="1.100"/></g></g>`;
const wall = (y = 25) => `<path d="M5 ${y}h46v31H5z" fill="var(--wall)"/><path d="M43 ${y}h8v31h-8z" fill="#7a4a2a" opacity=".13"/>`;
const eave = (y = 25, h = 4) => `<path d="M5 ${y}h46v${h}H5z" fill="#4a2a1a" opacity=".24"/>`;
const stone = '<path d="M5 50.500h46V56H5z" fill="#c9a77c"/><path d="M5 50.500h46M12 50.500v2.700m9-2.700v2.700m10-2.700v2.700m10-2.700v2.700M5 53.200h46M8 53.200V56m9-2.800V56m9-2.800V56m10-2.800V56m10-2.800V56" stroke="#9b7850" stroke-width=".7" fill="none"/>';
const chimney = (x, y, h) => `<path d="M${x} ${y}h7v${h}h-7z" fill="#e8dcc4"/><path d="M${x + 4.5} ${y}h2.500v${h}h-2.500z" fill="#b9a583"/><path d="M${x} ${y + 3}h7m-7 3.500h7m-7 3.500h7" stroke="#b9a583" stroke-width=".6"/><path d="M${x - 1} ${y - 2}h9v2.500h-9z" fill="var(--edge)"/>`;

const houses = [
  // the ranch house on the cover: low gable, board siding, white fascia
  chimney(9, 6, 14) + wall() + eave(25, 4.5) + '<path d="M28 7 53 25H3z" fill="var(--edge)"/><path d="M16 17v8m6-12v12m6-16v16m6-12v12m6-8v8" stroke="#0003" stroke-width=".9"/><path d="M28 1.500 56 22.500l-2.200 4L28 8 2.200 26.500 0 22.500z" fill="var(--roof)"/><path d="M28 7.200 54.400 26l-1.300 1.800L28 10.200 2.900 27.800 1.600 26z" fill="#fff9ea"/>' + stone + bush(8, 56, .95) + bush(48, 56, .95, '#ffc93d'),
  // butterfly roof over a band of glass
  '<path d="M9 14h38v12H9z" fill="#2c5a66"/><path d="M9 14h38v12H9z" fill="#9fd9de" opacity=".55"/><path d="M18.500 14v12M28 14v12m9.500-12v12" stroke="#fff9ea" stroke-width="1.300"/>' + wall() + eave(25, 3) + '<path d="M0 7.500 28 17 56 7.500v5L28 22 0 12.500z" fill="var(--roof)"/><path d="M0 12 28 21.500 56 12v2.200L28 24 0 14.200z" fill="#fff9ea"/>' + stone + bush(9, 56, 1.05, '#ffc93d') + bush(48, 56, .85),
  // flat slab roof, tall chimney and a screen of breeze blocks
  '<path d="M36 5h9v18h-9z" fill="#e8dcc4"/><path d="M41.500 5H45v18h-3.500z" fill="#b9a583"/><path d="M36 9h9m-9 4h9" stroke="#b9a583" stroke-width=".6"/>' + wall() + '<path d="M8 17.500h28V25H8z" fill="#9fd9de"/><path d="M15 17.500V25m7-7.500V25m7-7.500V25" stroke="#fff9ea" stroke-width="1.200"/>' + eave(25, 3.5) + '<path d="M1 12.500h54v5.500H1z" fill="var(--roof)"/><path d="M1 17h54v2.300H1z" fill="#fff9ea"/><path d="M4 23h48v2.600H4z" fill="var(--edge)"/>' + stone + bush(7.5, 56, .85) + bush(47, 56, 1.05, '#ff8a3c'),
  // Spanish: a hipped roof of round tiles
  chimney(38, 5, 12) + wall() + eave(25, 4) + '<path d="M14 7.500h28L55.500 25H.5z" fill="var(--roof)"/><path d="M14 7.500h28l1.800 2.300H12.200zM8.500 14.500h39l2 2.600H6.500zM3.500 21h49l1.700 2.200H1.800z" fill="var(--edge)" opacity=".55"/><path d="M1 24.500q2.300 4 4.600 0 2.250 4 4.500 0 2.250 4 4.500 0 2.250 4 4.500 0 2.250 4 4.500 0 2.200 4 4.400 0 2.250 4 4.500 0 2.250 4 4.500 0 2.250 4 4.500 0 2.250 4 4.500 0 2.250 4 4.500 0 2.200 4 4.500 0z" fill="var(--edge)"/>' + stone + bush(8, 56, 1) + bush(48, 56, .95),
  // a tall front gable with a round window
  wall() + eave(25, 4.5) + '<path d="M28 4 50 25H6z" fill="var(--wall)"/><path d="M28 4 50 25H6z" fill="var(--roof)" opacity=".2"/><circle cx="28" cy="17.500" r="4.200" fill="#9fd9de" stroke="#fff9ea" stroke-width="1.500"/><path d="M28 13.500v8m-4-4h8" stroke="#fff9ea" stroke-width=".9"/><path d="M28 0 54 24.800q2 1.700 1.500 4.200L51 27.500 28 6 5 27.500.5 29q-.5-2.500 1.500-4.200z" fill="var(--roof)"/><path d="M28 6 51 27.500l-2.300.4L28 8.600 7.300 27.900 5 27.500z" fill="#fff9ea"/>' + stone + bush(8, 56, .9, '#ffc93d') + bush(48, 56, 1.05),
];
const plain = '<path d="M28 2 55 23l-2.500 4L51 26v30H5V26l-1.500 1L1 23z"/>'; // the outline a new house will fill
const peg = (x, y) => `<path d="M${x} ${y}v-5" stroke="#fff6df" stroke-width="1.600" stroke-linecap="round"/><path d="M${x} ${y - 5.5}l4.500 1.500-4.500 1.500z" fill="#e2502f"/>`;
const lot = '<path d="M13 43.500h30q2 0 3 2l5 8.500q1.500 3-2 3H7q-3.500 0-2-3l5-8.500q1-2 3-2z" fill="#5b7a2c" opacity=".55"/><path d="M14 43h28q2 0 3 2l4.500 8q1.300 2.500-1.500 2.500H8q-2.800 0-1.500-2.500L11 45q1-2 3-2z" fill="#d9b277"/><path d="M15 44.500h26q1.500 0 2.300 1.500l1 2q-9-2-15 .5t-18-.5l1.400-2q.8-1.500 2.300-1.500z" fill="#e9c993"/><path d="M12 52.500q3-1.500 6 0m13-.5q4-1.800 8 0M22 48q2-1 4 0" stroke="#b98d50" stroke-width="1" stroke-linecap="round" fill="none"/>' + peg(12.5, 45) + peg(43.5, 45);
const kidney = 'M11 2.500q6-2.500 11 .3 4 1.800 9-.2 9-1.800 11 4 1 7-8 8.200-13 1.500-25 0Q1 14 1.600 8.500 2 4 11 2.500z';
const pond = `<path d="${kidney}" fill="#2a8fbe" fill-opacity=".62" stroke="#f2fbff" stroke-width="1.300" stroke-dasharray="3 2"/>`;
const pool = `<path d="${kidney}" transform="translate(0 1)" fill="#5a7d3a" opacity=".5"/><path d="${kidney}" fill="#fff4dc"/><path d="${kidney}" transform="translate(2.200 1.500) scale(.9 .82)" fill="#16a3c6"/><path d="${kidney}" transform="translate(3.800 3.400) scale(.82 .68)" fill="#4fd0dd"/><path d="M8 8q2.500-2 5 0t5 0 5 0m-4 3.200q2.500-2 5 0t5 0 5 0M27 6.500q2.500-1.800 5 0" fill="none" stroke="#e9ffff" stroke-width="1.100" stroke-linecap="round"/><path d="M36.500 11V4.500a1.600 1.600 0 0 1 3.200 0M34 11V5a1.600 1.600 0 0 1 3 0" fill="none" stroke="#f4f7f8" stroke-width="1"/>`;
const ring = '<ellipse cx="28" cy="44" rx="27" ry="13.500" fill="#3f4a58"/><ellipse cx="28" cy="43" rx="27" ry="13" fill="#5c6675"/><ellipse cx="28" cy="43" rx="20" ry="9.200" fill="none" stroke="#fff1c9" stroke-width="1" stroke-dasharray="4 3"/><ellipse cx="28" cy="42.500" rx="13" ry="6" fill="#fff4dc"/><ellipse cx="28" cy="41.500" rx="11.500" ry="5" fill="#6fa83e"/><path d="M27 41V23h2v18z" fill="#8a5b2e"/><path d="M28 24q-9-5-12 3 6-2 12-3 6 1 12 3-3-8-12-3 3-8-4-11 0 6 4 11 0-5 6-9-7 1-6 9z" fill="#3b7d36"/>' + bush(22, 44, .7) + bush(34, 44, .7, '#ffc93d');
const wheel = x => `<circle cx="${x}" cy="17" r="4.300" fill="#23272e"/><circle cx="${x}" cy="17" r="2.800" fill="#fff8e6"/><circle cx="${x}" cy="17" r="1.400" fill="#9aa5ad"/>`;
const convertible = '<path d="M37 9 42 3" stroke="#dfe7ea" stroke-width="1.200"/><g><path d="M30 9V5.500a3 3 0 0 1 5.500-1.300l2.500 1.300-1.500 1.700-1 1.800z" fill="#efb457"/><path d="M30 5q-2 .5-1.600 4H31z" fill="#c98a34"/><circle cx="35" cy="5" r=".6" fill="#2b2118"/></g><path d="M2 8.500 9 9h33q12 .5 15 4v4H1.500Q.5 11 2 8.500z" fill="#d13a2a"/><path d="M12 12.500q18-1.500 34 1.500-18 1.500-34 1z" fill="#fff4dc"/><path d="M1.500 15.500h56V18H1z" fill="#a52a1f"/><path d="M0 15h7m47 0h5" stroke="#eef3f4" stroke-width="1.800" stroke-linecap="round"/><path d="M14 8.500q7-2.500 14 0z" fill="#fff4dc"/>' + wheel(13) + wheel(46);
const wagon = '<path d="M5 9 9 2h26l8 7z" fill="#fff4dc"/><path d="m8 8.500 2.500-5H20v5zm13.500-5H34l5.500 5h-18z" fill="#8fd0d6"/><path d="M1.500 9H43q11 .5 14 4v4H1.500z" fill="#1c8a8c"/><path d="M4 11h40v3.500H4z" fill="#b9773c"/><path d="M1.500 15.500h56V18H1z" fill="#0f5f63"/><path d="M0 15h7m47 0h5" stroke="#eef3f4" stroke-width="1.800" stroke-linecap="round"/>' + wheel(13) + wheel(46);

const sheet = { plain, pond, pool, ring, convertible, wagon }, box = { pond: '0 0 44 17', pool: '0 0 44 17', convertible: '-1 0 61 22', wagon: '-1 0 61 22' };
houses.forEach((d, i) => { sheet['house' + i] = d; });
export function install() {
  const el = document.createElement('div');
  el.hidden = true;
  el.innerHTML = '<svg>' + Object.entries(sheet).map(([id, d]) => `<symbol id="${id}" viewBox="${box[id] || '0 0 56 58'}">${d}</symbol>`).join('') + '</svg>';
  document.body.append(el);
  // Most of a board is empty lots, so they share one picture instead of thirty drawings.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 58">${lot}</svg>`;
  document.documentElement.style.setProperty('--lot', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}
const draw = (id, cls, size, more = '', style = '') => `<svg class="${cls}" viewBox="${size}" aria-hidden="true"${style && ` style="${style}"`}><use href="#${id}"/>${more}</svg>`;

const paints = [['#d8432b', '#a82f1e'], ['#1f8a8c', '#14666a'], ['#eda323', '#bd7912'], ['#3d62a3', '#2a467c'], ['#c64f77', '#96355a'], ['#6c9a3a', '#4c7226']];
const walls = ['#fffaf0', '#fff1cf', '#ffe9dc', '#eef7ec'];
const numeral = v => `<text x="${v.ext ? 24.500 : 28}" y="47.500" text-anchor="middle">${v.n}</text>${v.ext ? '<text class="bis" x="45.500" y="38" text-anchor="middle">B</text>' : ''}`;
// A finished house. Neighbors never share a design or a color.
export function house(r, c, v) {
  const [roof, edge] = paints[(r * 2 + c * 5 + Math.floor(c / 3)) % 6];
  return draw('house' + (r * 3 + c * 2) % 5, 'house built', '0 0 56 58', numeral(v), `--roof:${roof};--edge:${edge};--wall:${walls[(r + c * 3) % 4]}`);
}
export const ghost = n => draw('plain', 'house ghost', '0 0 56 58', `<text x="28" y="47.500" text-anchor="middle">${n}</text>`);
export const vacant = () => '<i class="house vacant"></i>';
export const water = built => draw(built ? 'pool' : 'pond', 'pond' + (built ? ' built' : ''), box.pond);
export const roundabout = () => draw('ring', 'house ring', '0 0 56 58');
// Traffic never restarts: each redraw picks the drive up where the clock says it should be.
export function car(r) {
  const [id, secs] = [['wagon', 31], ['convertible', 23], ['wagon', 37]][r];
  return draw(id, 'car' + (id === 'wagon' ? ' west' : ''), box[id], '', `animation-duration:${secs}s;animation-delay:-${((performance.now() / 1000 + r * 9) % secs).toFixed(2)}s`);
}
