// The card faces, drawn as SVG so they stay sharp at any size. The box cover and icons use them too.
import { RANKS, suitOf, rankOf, isEdge } from './engine.mjs';

export const SUIT_LIST = [
  { name: 'Orbit', ink: '#cdb8ff', wash: '#49338a' },
  { name: 'Fold', ink: '#ffbd92', wash: '#7c3f2b' },
  { name: 'Grid', ink: '#95d2ff', wash: '#1f5482' },
  { name: 'Wave', ink: '#9aebd1', wash: '#1b6254' },
  { name: 'Bloom', ink: '#ffb0d6', wash: '#7d3166' },
];

export const cardName = id => `${SUIT_LIST[suitOf(id)].name} ${rankOf(id)}`;

const line = points => `<path d="M${points.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join('L')}"/>`;
const turned = draw => [45, 135, 225, 315].map((angle, i) => `<g transform="rotate(${angle})">${draw(i)}</g>`).join('');
const DRAW = [
  () => '<ellipse rx="73" ry="33" transform="rotate(-39.5)"/><ellipse rx="73" ry="33" transform="rotate(39.5)"/><circle r="43" opacity=".5"/>' +
    [[0, 0, 7], [55, -44, 4.3], [-55, 44, 4.3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="INK" stroke="none"/>`).join(''),
  () => [0, 1, 2, 3].map(layer => {
    const y = (layer - 1.5) * 21;
    return `<g opacity="${layer === 1 ? 1 : .65}">${line([[-65, y + 9], [-21, y - 22], [21, y + 9], [65, y - 22]])}${line([[21, y + 9], [21, y + 23]])}</g>`;
  }).join(''),
  () => turned(i => `<rect x="-30" y="-68" width="60" height="60" opacity="${.74 + .08 * (i % 2)}"/><rect x="-19" y="-55" width="38" height="38" opacity=".38"/>`) +
    '<rect x="-14" y="-14" width="28" height="28" transform="rotate(45)"/>',
  () => [0, 1, 2, 3, 4].map(ribbon => `<g opacity="${.55 + .1 * (4 - Math.abs(2 - ribbon))}">${line(Array.from({ length: 37 }, (_, i) => {
    const x = -72 + i * 4;
    return [x, Math.sin((x + ribbon * 10) / 24) * 21 + (ribbon - 2) * 15];
  }))}</g>`).join(''),
  () => turned(() => '<path d="M0 0C-57-20-39-69 0-72C39-69 57-20 0 0Z"/><ellipse cy="-39" rx="13" ry="24" opacity=".55"/>') + '<circle r="7" fill="INK" stroke="none"/>',
];

// The symbol for a suit, as a picture address for CSS.
export function art(suit) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-94 -94 188 188" fill="none" stroke="INK" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">` +
    `<pattern id="d" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="1.5" height="1.5" fill="INK" stroke="none"/></pattern>` +
    `<circle r="91" fill="url(#d)" stroke-width="1" opacity=".2"/><circle r="87" stroke-width="1" stroke-dasharray="1 6" opacity=".3"/>${DRAW[suit]()}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replaceAll('INK', SUIT_LIST[suit].ink))}")`;
}

// Sets the suit colors and symbols that card.css reads.
export function paint(root = document.documentElement) {
  SUIT_LIST.forEach(({ ink, wash }, suit) => {
    root.style.setProperty(`--ink-${suit}`, ink);
    root.style.setProperty(`--wash-${suit}`, wash);
    root.style.setProperty(`--art-${suit}`, art(suit));
  });
}

export function face(id) {
  const suit = suitOf(id);
  return `<span class="pcard" style="--ink:var(--ink-${suit});--wash:var(--wash-${suit});--art:var(--art-${suit})" aria-hidden="true">` +
    `<span class="art"></span><span class="rank">${rankOf(id)}</span>${isEdge(id) ? '<span class="edge"></span>' : ''}` +
    `<span class="suit">${SUIT_LIST[suit].name}</span></span>`;
}

export const cardId = (suit, rank) => suit * RANKS + rank - 1;
