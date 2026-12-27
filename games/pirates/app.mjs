import { SUITS, suitOf, suitCopy, traitOf, traitCopy, traitPool, newGame, act, options, choiceZone, protectedIds, scoreOf, stack, gain, duplicate, botAction, validSave } from './engine.mjs';
import { icon } from './icons.mjs';
import { sound, isSoundOn, setSound, reduced, clearFx, rectOf, arrive, depart, ghost, deal, pop, shake, count, floater, burst, banner } from './fx.mjs';

const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)];
// Matches the wide-table breakpoint in style.css.
const WIDE = matchMedia('(min-width:560px) and (orientation:landscape), (min-width:1100px)');
const SAVE_KEY = 'pirates.v1';
const VARIANT_KEY = 'pirates.variants';
const VARIANTS = [
  { id: 'traits', name: 'Traits', suit: 'chest', short: 'Unique captain powers', blurb: 'Each captain draws two trait cards, keeps one and sails with that power for the whole voyage.' },
  { id: 'mermaid', name: 'Mermaid', suit: 'mermaid', short: 'Sirens gain an ability', blurb: 'Mermaids drop to 2–7 like every other suit and gain an ability: replay a card already in your play area.' },
];
let game = null, saved = null, timer, fast = false, screen = 'home', saveFailed = false, resultsSeen = false;
let variants = { traits: false, mermaid: false };
try {
  const data = JSON.parse(localStorage.getItem(SAVE_KEY)); if (validSave(data)) saved = data;
  fast = localStorage.getItem('pirates.fast') === 'true';
  const picked = JSON.parse(localStorage.getItem(VARIANT_KEY));
  if (picked) variants = { traits: Boolean(picked.traits), mermaid: Boolean(picked.mermaid) };
} catch { /* Storage can be unavailable in private browsers. */ }
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const playerName = n => n === 0 ? 'You' : 'Captain Rook';
const suitById = id => SUITS.find(s => s.id === id);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function persist() {
  saved = game;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { saveFailed = true; }
}
function cardFace(s, value) {
  return `<span class="card-art" aria-hidden="true"></span><span class="card-corner"><b class="card-value">${value}</b>${icon(s.id)}</span>`;
}
const cardStyle = s => `--suit:${s.color};--card-art:url('assets/cards/${s.id}.jpg')`;
function smallCard(c, { action = 'suit', danger = false, protectedCard = false, target = false, caption = '' } = {}) {
  const s = suitOf(c);
  return `<button class="loot-card ${danger ? 'danger' : ''} ${protectedCard ? 'protected' : ''} ${target ? 'target' : ''}" style="${cardStyle(s)}" data-action="${action}" data-id="${c.id}" data-suit="${c.suit}" aria-label="${s.name} ${c.value}${danger ? ', causes a bust' : ''}${protectedCard ? ', safe from the bust' : ''}${target ? ', tap to choose this card' : ''}">${cardFace(s, c.value)}<span class="card-name">${s.name}</span>${caption ? `<span class="card-caption">${caption}</span>` : ''}${protectedCard ? `<span class="protected-mark" title="Safe from a bust">${icon('anchor')}</span>` : ''}</button>`;
}
function bankMarkup(n) {
  const bank = game.banks[n];
  // Misfire and Captain's Hook change which hand a pending ability draws from.
  const zone = game.active === 0 ? choiceZone(game) : null;
  const selectable = zone?.zone === 'bank' && zone.player === n;
  const eligible = selectable ? options(game).map(c => c.id) : [];
  return `<section data-bank="${n}" class="bank bank--${n === 0 ? 'player' : 'rival'} ${selectable ? 'targeting' : ''}" aria-label="${playerName(n)} bank"><div class="section-heading"><span>${n === 0 ? 'Your treasure' : 'Rook’s treasure'}</span>${traitTag(n)}<button class="text-button" data-action="bank" data-player="${n}" aria-label="${n === 0 ? 'Your' : 'Rook’s'} bank, ${plural(bank.length, 'card')}. Inspect">${plural(bank.length, 'card')} <span aria-hidden="true">›</span></button></div><div class="bank-grid">${SUITS.map((s, index) => {
    const cards = stack(bank, s.id), top = cards[0], can = eligible.includes(top?.id);
    const left = index * 100 / 9, shift = -index * 100 / 9, lift = Math.round((1 - Math.abs(index - 4.5) / 4.5) * 8), layer = index + 1;
    return `<button class="bank-slot ${top ? 'filled' : ''} ${can ? 'target drag-source' : ''}" style="${cardStyle(s)};--hand-left:${left}%;--hand-shift:${shift}%;--hand-tilt:${(index - 4.5) * 1.25}deg;--hand-lift:-${lift}px;--hand-layer:${layer}" data-action="${can ? 'choose' : 'stack'}" data-drag-card="${can ? 'true' : 'false'}" data-player="${n}" data-suit="${s.id}" data-id="${top?.id || ''}" aria-label="${s.name}: ${top ? cards.map(c => c.value).join(', ') : 'empty'}${can ? ', choose this card' : ''}">${top ? cardFace(s, top.value) : icon(s.id)}${cards.length > 1 ? `<i class="stack-count" title="${cards.length} cards in this stack">×${cards.length}</i>` : ''}</button>`;
  }).join('')}</div></section>`;
}
function captain(n) {
  const helm = game.active === n && game.phase === 'play';
  return `<div class="captain captain--${n === 0 ? 'you' : 'rook'} ${helm ? 'at-helm' : ''}"><span class="avatar" aria-hidden="true"></span><div class="captain-name"><b>${n === 0 ? 'You' : 'Rook'}</b><small>${helm ? 'At the helm' : n === 0 ? 'Your bank' : 'Your rival'}</small></div><strong class="score" aria-label="${playerName(n)}: ${plural(scoreOf(game, n), 'point')}"><span data-score="${n}">${scoreOf(game, n)}</span></strong></div>`;
}
const soundButton = () => `<button class="round-button" data-action="sound" aria-pressed="${isSoundOn()}" aria-label="Sound ${isSoundOn() ? 'on' : 'off'}">${icon(isSoundOn() ? 'sound' : 'mute')}</button>`;
function topbar(home = false) {
  return `<header class="topbar"><a class="round-button" href="../../" aria-label="Back to game shelf">${icon('back')}</a>${home ? '' : `<span class="brand">Pirates</span>`}<span class="topbar-tools">${soundButton()}<button class="round-button" data-action="${home ? 'help' : 'menu'}" aria-label="${home ? 'How to play' : 'Game menu'}">${icon(home ? 'help' : 'menu')}</button></span></header>`;
}
// Variants are chosen before a voyage sails, and only apply to a new deal.
function variantPicker() {
  return `<div class="variant-picker" role="group" aria-label="Optional variants">${VARIANTS.map(v => `<button class="variant-toggle ${variants[v.id] ? 'on' : ''}" style="--card-art:url('assets/cards/${v.suit}.jpg')" data-focus="variant-${v.id}" data-action="variant" data-variant="${v.id}" role="switch" aria-checked="${variants[v.id]}"><span class="variant-art" aria-hidden="true"></span><span><b>${v.name}</b><small>${v.short}</small></span><i class="switch" aria-hidden="true"></i></button>`).join('')}</div>`;
}
function home() {
  screen = 'home';
  clearFx();
  const resume = saved && saved.phase !== 'over';
  const changed = resume && VARIANTS.some(v => Boolean(saved.variants?.[v.id]) !== variants[v.id]);
  const progress = resume ? saved.phase === 'traitPick' ? 'Choose your trait' : `Turn ${saved.turn} · You ${scoreOf(saved, 0)}, Rook ${scoreOf(saved, 1)}` : 'Against Captain Rook';
  $('#app').innerHTML = `<div class="shell home"><div class="home-art" aria-hidden="true"><i class="hero hero--rook"></i><i class="hero hero--you"></i></div>${topbar(true)}<section class="landing"><div class="title-lockup"><h1>Pirates</h1><p class="intro">Fortune favors the bold.</p></div><div class="home-panel"><button class="primary start-button" data-focus="start" data-action="${resume ? 'resume' : 'start'}"><span>${resume ? 'Continue' : 'Play'}<small>${progress}</small></span></button>${resume ? `<button class="text-button new-voyage" data-action="restart">Start a new voyage${changed ? ' with these variants' : ''}</button>` : ''}${variantPicker()}<button class="secondary learn-button" data-action="help">Learn the ropes</button></div></section></div>`;
}
const storageWarning = () => saveFailed ? '<p class="storage-warning">Saving is unavailable in this browser. Keep this tab open to finish your voyage.</p>' : '';
function traitPick() {
  screen = 'game';
  clearTimeout(timer);
  const offered = game.offer[0].map(traitOf);
  $('#app').innerHTML = `<div class="shell draft-shell">${topbar()}<section class="draft-heading"><h2>Choose your trait</h2><p>Keep one of these powers for the whole voyage. Captain Rook keeps one, too.</p></section><section class="trait-draft" aria-label="Trait cards on offer">${offered.map(t => `<button class="trait-card" data-action="trait" data-id="${t.id}" style="${cardStyle(suitById(t.suit))}"><span class="trait-art" aria-hidden="true"></span><span class="trait-copy"><b>${t.name}</b><small>${traitCopy(t, game.variants)}</small></span><i aria-hidden="true">Keep this trait</i></button>`).join('')}</section><p class="muted trait-note">Rook reveals their trait as soon as you choose.</p>${storageWarning()}</div>`;
  $('#announcer').textContent = 'Choose your trait to begin the voyage.';
}
function traitTag(n) {
  const t = game.variants?.traits ? traitOf(game.traits[n]) : null;
  if (!t) return '';
  return `<button class="trait-tag" data-action="trait-info" data-id="${t.id}" style="--suit:${suitById(t.suit).color}" aria-label="${n === 0 ? 'Your' : 'Rook’s'} trait: ${t.name}. Tap to read it."><span class="trait-mark" aria-hidden="true">${icon(t.suit)}</span><b>${t.name}</b></button>`;
}
function traitBar() {
  if (!game.variants?.traits) return '';
  return `<div class="trait-bar">${[0, 1].map(n => {
    const t = traitOf(game.traits[n]);
    return `<button class="trait-chip ${n === 1 ? 'rival' : ''}" data-action="trait-info" data-id="${t?.id || ''}" ${t ? '' : 'disabled'} style="--suit:${t ? suitById(t.suit).color : 'var(--muted)'}">${t ? icon(t.suit) : ''}<span><small>${n === 0 ? 'YOUR TRAIT' : 'ROOK’S TRAIT'}</small><b>${t ? t.name : 'Not chosen'}</b></span></button>`;
  }).join('')}</div>`;
}
function status() {
  if (game.phase === 'over') return ['Voyage complete', 'The final treasure has been counted.'];
  if (game.phase === 'turnEnd') return [game.active === 0 ? game.result.busted ? 'You went overboard' : 'Treasure secured' : game.result.busted ? 'Rook goes overboard' : 'Rook sails away', `${game.active === 0 ? 'Your' : 'Rook’s'} bank ${game.result.delta > 0 ? 'grows to' : 'stands at'} ${plural(scoreOf(game, game.active), 'point')}.`];
  if (game.active === 1) return ['Rook is at the helm', game.choice ? `Resolving the ${suitById(game.choice.type).name}…` : game.forced ? `${game.forced} more ${game.forced === 1 ? 'card' : 'cards'} required by the Kraken.` : game.message];
  if (game.choice) {
    const mine = game.traits?.[0], theirs = game.traits?.[1];
    if (game.choice.type === 'mermaid') {
      if (theirs === 'siren') return ['The Siren listens', 'Rook banks whichever card you name. Tap the one you can spare.'];
      if (mine === 'casanova') return ['Casanova’s charm', 'Tap a card already in play to send it straight to your bank.'];
      return ['Sing to the deep', 'Tap a card already in play to move it after the Mermaid and fire its ability again.'];
    }
    const text = {
      hook: [mine === 'captains-hook' && game.choice.repeat ? 'Replay two cards' : 'Replay your loot', 'Tap a card in your hand, or drag it onto the table.'],
      sword: [theirs === 'parry' ? 'Parried — take a Kraken' : 'Take what’s missing', 'Tap a card in Rook’s hand, or drag it onto the table.'],
      cannon: theirs === 'misfire' ? ['The cannon misfires', 'Tap a card in your own hand, or swipe it to the right.'] : ['Fire the cannon', 'Tap a card in Rook’s hand, or swipe it to the right.'],
      map: [mine === 'navigator' ? 'Chart the whole discard' : 'Follow the map', options(game).length > 3 ? 'Choose any one card from the discard pile.' : 'Choose one of the recovered cards to play.'],
    };
    return text[game.choice.type];
  }
  if (game.forced) return ['The Kraken demands more', `Play ${game.forced} more ${game.forced === 1 ? 'card' : 'cards'} before collecting.`];
  if (!game.play.length) return ['Your move, Captain', 'Tap the deck to draw your first card.'];
  if (!game.deck.length) return ['The last of the loot', 'Collect your treasure to finish the voyage.'];
  return ['Press on or sail away?', 'A repeated suit busts. Collect to keep your loot.'];
}
function outcome() {
  const r = game.result;
  if (!r) return '';
  const lines = [
    r.kept.length && `${plural(r.kept.length, 'card')} ${r.busted ? 'saved' : 'banked'}`,
    r.bonus.length && plural(r.bonus.length, 'bonus card'),
    r.lost.length && `${plural(r.lost.length, 'card')} ${r.locker ? 'to the Locker' : 'lost'}`,
  ].filter(Boolean).join(' · ');
  return `<div class="outcome ${r.busted ? 'outcome--bust' : ''}" aria-hidden="true"><b>${r.busted ? 'Bust!' : `+${r.delta}`}</b><span>${lines}${r.busted && r.delta ? ` · +${r.delta} pts` : ''}</span></div>`;
}
function render() {
  if (game.phase === 'traitPick') { traitPick(); return; }
  const entering = screen !== 'game' || Boolean($('.draft-shell'));
  screen = 'game';
  const [title, subtitle] = status(), cards = game.result?.cards || game.play;
  const safe = new Set(game.result ? game.result.protectedIds : protectedIds(game));
  const shielded = cards.filter(c => safe.has(c.id)).length;
  const combo = cards.some(c => c.suit === 'key') && cards.some(c => c.suit === 'chest');
  const human = game.active === 0, playing = game.phase === 'play';
  const mine = game.traits?.[0] || null, theirs = game.traits?.[1] || null;
  const preview = gain(game.banks[game.active], game.play, game.traits?.[game.active]);
  const last = cards.at(-1), s = last && suitOf(last);
  const choice = human && game.choice;
  const focus = document.activeElement?.dataset?.focus;
  const zone = choice ? choiceZone(game) : null;
  const bankChoice = zone?.zone === 'bank';
  const playDrop = bankChoice && game.choice.type !== 'cannon';
  const cannonDrop = bankChoice && game.choice.type === 'cannon';
  // The Mermaid ability picks from the table itself, so the haul becomes the target.
  const pickable = zone?.zone === 'play' ? options(game).map(c => c.id) : [];
  const replayCaption = theirs === 'siren' ? 'Rook takes it' : mine === 'casanova' ? 'Bank it' : 'Replay it';
  const deckDisabled = !human || !playing || Boolean(game.choice) || !game.deck.length;
  const dropLabel = { hook: 'Replay your loot', sword: 'Steal the card', cannon: 'Sink the card' };
  const reminder = { hook: 'Choose a card from your hand', sword: 'Choose a card from Rook’s hand', cannon: theirs === 'misfire' ? 'Choose a card of yours to sink' : 'Choose a card to sink' };
  const peek = game.oracle && game.deck.length && playing ? game.deck.slice(-Math.min(game.peek || 1, game.deck.length)).reverse() : [];
  const suitLine = s && suitCopy(s, game.variants);
  const info = playing ? `${last && !peek.length ? `<button class="ability-note" data-action="suit" data-suit="${s.id}" style="--suit:${s.color}">${icon(s.id)}<span><b>${s.name}</b> ${suitLine.short}</span></button>` : ''}${peek.map((c, i) => `<div class="oracle-peek ${duplicate(game, c) ? 'risky' : ''}" style="${cardStyle(suitOf(c))}"><span class="peek-art" aria-hidden="true"></span><span><small>${peek.length > 1 ? `Card ${i + 1}` : 'Next card'}</small><b>${suitOf(c).name} ${c.value}</b></span><strong>${duplicate(game, c) ? 'Will bust' : 'New suit'}</strong></div>`).join('')}${shielded ? `<span class="tag safe">${icon('anchor')}${shielded} safe</span>` : ''}${combo ? `<span class="tag gold">${icon('key')}Bonus ready${mine === 'treasure-hunter' && human ? ', doubled' : ''}</span>` : ''}${game.forced ? `<span class="tag warning">${icon('kraken')}${game.forced} more to play</span>` : ''}` : '';
  const hold = turnHold();
  const dock = game.phase === 'over' ? '<button class="primary" data-action="results"><span>View final scores</span></button>'
    : game.phase === 'turnEnd' ? `<button class="turn-receipt ${game.result.busted ? 'bust-receipt' : ''}" data-action="next" aria-label="${game.result.busted ? 'Bust' : 'Collected'}. Continue to the next turn."><span><b>${human ? 'Rook takes the helm' : 'Your turn is next'}</b><small>Tap to continue</small></span><i class="turn-progress" style="--hold:${hold}ms"></i></button>`
    : !human ? `<div class="bot-working"><span class="thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Rook is thinking</span><button class="text-button" data-focus="speed" data-action="speed" aria-label="Bot pace: ${fast ? 'quick' : 'leisurely'}. Change pace">${fast ? '1×' : '2×'}</button></div>`
    : bankChoice ? `<div class="choice-reminder">${icon(game.choice.type)}<span>${reminder[game.choice.type]}</span></div>`
    : pickable.length ? `<div class="choice-reminder">${icon('mermaid')}<span>Choose a card from the haul</span></div>`
    : choice ? `<div class="choice-reminder">${icon(game.choice.type)}<span>Choose a card to play</span></div>`
    : `<button class="primary collect-button" data-focus="collect" data-action="collect" ${!game.play.length || game.forced && game.deck.length ? 'disabled' : ''}><span>Collect<small>${game.forced && game.deck.length ? `Play ${game.forced} more first` : game.play.length ? `${plural(game.play.length, 'card')}${combo ? ' + bonus' : ''}` : 'Draw a card first'}</small></span>${game.play.length ? `<strong>+${preview}</strong>` : ''}</button>`;
  const mapChoice = choice && zone?.zone === 'panel';
  // A long list leads with what can actually be played.
  const found = mapChoice ? [...options(game)].sort((a, b) => options(game).length > 3 ? duplicate(game, a) - duplicate(game, b) || SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)) || b.value - a.value : 0) : [];
  const wreck = game.discard.at(-1);
  $('#app').innerHTML = `<div class="shell game-shell ${entering ? 'entering' : ''}" data-helm="${human ? 'you' : 'rook'}">${topbar()}${captain(1)}${bankMarkup(1)}<section class="turn-status ${game.result?.busted ? 'bust-status' : ''}" aria-label="Turn instructions"><h2>${title}</h2><p>${esc(subtitle)}</p></section><section class="table ${playDrop ? 'drag-target' : ''}" ${playDrop ? `data-drop-target="play" aria-label="${dropLabel[game.choice.type]}: drop a card here"` : 'aria-label="Cards in play"'}><div class="piles"><button class="draw-pile ${!deckDisabled && !game.play.length ? 'inviting' : ''}" data-focus="draw" data-action="draw" style="--depth:${Math.ceil(game.deck.length / 10)}" ${deckDisabled ? 'disabled' : ''} aria-label="${game.deck.length ? `Draw the next card. ${plural(game.deck.length, 'card')} left in the deck.` : 'The draw deck is empty'}"><strong>${game.deck.length}</strong><small>Draw</small></button><div class="discard-pile" ${wreck ? `style="${cardStyle(suitOf(wreck))}"` : ''} role="img" aria-label="Discard pile, ${plural(game.discard.length, 'card')}"><strong>${game.discard.length}</strong><small>Discard</small></div></div><div class="play-zone"><div class="play-grid ${!cards.length ? 'empty-play' : ''} ${game.result ? 'settled' : ''}">${cards.length ? cards.map((c, i) => smallCard(c, { action: pickable.includes(c.id) ? 'choose' : 'suit', target: pickable.includes(c.id), caption: pickable.includes(c.id) ? replayCaption : '', protectedCard: safe.has(c.id), danger: Boolean(game.result?.busted && i === cards.length - 1) })).join('') : `<p class="empty-sea">${human ? 'Every fortune starts with a little courage.' : 'Rook eyes the deck…'}</p>`}</div>${outcome()}</div><div class="table-info">${info}</div>${mapChoice ? `<section class="choice-panel ${found.length > 3 ? 'wide' : ''}" aria-label="${suitById(game.choice.type).name} card choices"><p class="haul-strip"><span>In your haul</span>${game.play.map(c => `<i style="--suit:${suitOf(c).color}" title="${suitOf(c).name}">${icon(c.suit)}</i>`).join('')}</p><div class="choice-grid">${found.map(c => smallCard(c, { action: 'choose', danger: duplicate(game, c), caption: duplicate(game, c) ? 'Will bust' : 'Play card' })).join('')}</div></section>` : ''}</section>${cannonDrop ? `<div class="cannon-drop" data-drop-target="discard" aria-hidden="true">${icon('cannon')}<b>Swipe to sink</b></div>` : ''}${bankMarkup(0)}${captain(0)}<footer class="action-dock">${dock}</footer>${storageWarning()}</div>`;
  fitHaul();
  if (focus) $(`[data-focus="${focus}"]`)?.focus({ preventScroll: true });
  $('#announcer').textContent = `${title}. ${game.result ? game.message : subtitle}`;
  scheduleTurn();
}
// Sizes the haul to whatever room the table has: a grid when it is tall, and a
// single row that slides into a fan when it is wide.
function fitHaul() {
  const offer = $('.choice-panel:not(.wide) .choice-grid');
  if (offer) {
    const panel = offer.parentElement, strip = panel.firstElementChild.offsetHeight, n = offer.childElementCount;
    offer.style.setProperty('--card-w', `${Math.floor(Math.min((panel.clientWidth - 20 - 12 * (n - 1)) / n, (panel.clientHeight - strip - 32) * .68, 190))}px`);
  }
  const zone = $('.play-zone'), grid = $('.play-grid');
  if (!zone || !grid) return;
  const n = grid.querySelectorAll('.loot-card').length, W = grid.clientWidth, H = grid.clientHeight, gap = 8;
  if (!n || !W || !H) return;
  let w = 0, tuck = gap;
  if (WIDE.matches) {
    const full = Math.min(H * .68, 300);
    w = Math.max(full * .8, Math.min(full, (W - gap * (n - 1)) / n));
    if (n > 1) tuck = Math.min(gap, (W - n * w) / (n - 1));
    if (n === 1) w = Math.min(w, W);
  } else {
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      w = Math.max(w, Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows * .68, 210));
    }
  }
  grid.style.setProperty('--card-w', `${Math.floor(w * 10) / 10}px`);
  grid.style.setProperty('--tuck', `${Math.floor(tuck * 10) / 10}px`);
  // Names need room: drop them when cards are tiny or tucked under a neighbour.
  grid.classList.toggle('tiny', w < 64);
  grid.classList.toggle('fanned', tuck < -w * .12);
}
addEventListener('resize', fitHaul);

// ---------- making moves visible ----------
// The reducer only reports the new state, so motion comes from comparing where
// every card was with where it is now. Any rule that moves a card gets it for free.
function locate(g) {
  const at = new Map(), put = (cards, where) => cards.forEach(c => at.set(c.id, where));
  put(g.deck, 'deck'); put(g.discard, 'discard'); put(g.banks[0], 'bank0'); put(g.banks[1], 'bank1'); put(g.play, 'play');
  if (g.choice?.cards && !g.choice.whole) put(g.choice.cards, 'choice');
  return at;
}
function placeOf(where, suit) {
  if (where === 'deck') return rectOf($('.draw-pile'));
  if (where === 'discard' || where === 'choice') return rectOf($('.discard-pile'));
  if (where === 'play') return rectOf($('.play-zone'));
  const bank = `[data-bank="${where.slice(-1)}"]`;
  return rectOf($(`${bank} .bank-slot[data-suit="${suit}"]`)) || rectOf($(`${bank} .bank-grid`));
}
function snapshot() {
  const rects = new Map();
  $$('.bank-slot.filled, .loot-card').forEach(el => { const r = rectOf(el); if (r) rects.set(el.dataset.id, r); });
  return { at: locate(game), rects, result: game.result, choice: game.choice, scores: [scoreOf(game, 0), scoreOf(game, 1)], deck: placeOf('deck'), held: [0, 1].map(n => new Set(game.banks[n].map(c => c.suit))) };
}
function animate(before, action) {
  const k = fast ? .6 : 1, still = reduced(), now = locate(game);
  const result = before.result ? null : game.result;
  const everyCard = new Map([...game.deck, ...game.discard, ...game.banks.flat(), ...game.play, ...(game.choice?.cards || [])].map(c => [c.id, c]));
  const haul = $$('.play-grid .loot-card');
  // Measured before anything flies, while every card is still at rest.
  const rest = new Map(haul.map(el => [el, rectOf(el)]));
  let ready = 0;
  for (const el of haul) {
    const id = el.dataset.id, was = before.at.get(id);
    if (was === 'play') { if (!still) arrive(el, before.rects.get(id), { ms: 340 * k }); continue; }
    ready = still ? 0 : 470 * k;
    if (still) continue;
    if (was === 'deck') deal(el, before.deck, 460 * k);
    else arrive(el, before.rects.get(id) || placeOf(was, el.dataset.suit), { ms: 440 * k });
  }
  const entered = haul.find(el => before.at.get(el.dataset.id) !== 'play');
  if (entered || action.type === 'draw') { sound('slide'); sound('land', ready * .8); }
  if (entered && !result) {
    const suit = entered.dataset.suit;
    if (['kraken', 'oracle', 'sword'].includes(suit) || suit === 'mermaid') sound(suit, ready);
    else if (suit === 'key' || suit === 'chest') sound('coins', ready, 2);
  }
  if (!before.choice?.cards && game.choice?.cards && !still) $$('.choice-panel:not(.wide) .choice-grid .loot-card').forEach((el, i) => arrive(el, placeOf('discard'), { ms: 420 * k, delay: ready * .7 + i * 70 * k }));

  let landing = ready;
  if (result) {
    if (result.busted) {
      sound('bust', ready);
      if (!still) { shake($('.table'), ready); burst(rest.get(haul.at(-1)), 'spray', 16, ready, 130); ready += 640 * k; }
    }
    $('.outcome')?.style.setProperty('--wait', `${still ? 0 : ready + 160 * k}ms`);
    if (!still) haul.forEach((el, i) => {
      const where = now.get(el.dataset.id), lost = where === 'discard';
      depart(el, rest.get(el), placeOf(where, el.dataset.suit), { ms: 500 * k, delay: ready + i * 50 * k, drop: lost, spin: lost ? (i % 2 ? 16 : -16) : 0 });
    });
    landing = still ? 0 : ready + (haul.length * 50 + 420) * k;
    if (result.kept.length) sound('coins', landing - 150 * k, result.kept.length + result.bonus.length);
    if (result.kept.length && !still && result.delta > 0) burst(rectOf($(`[data-score="${result.player}"]`)), 'coin', Math.min(6 + result.delta, 22), landing, 90);
  }
  // Cards that changed piles without passing through the haul.
  let sent = 0;
  for (const [id, where] of now) {
    const was = before.at.get(id), card = everyCard.get(id);
    if (was === where || where === 'play' || where === 'choice' || !card || result?.cards.some(c => c.id === id)) continue;
    const sunk = was?.startsWith('bank') && !result;
    if (sunk && before.choice?.type === 'cannon') { sound('boom'); if (!still) { burst(before.rects.get(id), 'smoke', 12, 0, 90); burst(before.rects.get(id), 'spray', 10, 0, 110); shake($(`[data-bank="${was.slice(-1)}"]`), 0, 6); } }
    if (!still) ghost(smallCard(card), before.rects.get(id) || (was === 'deck' ? before.deck : placeOf(was, card.suit)), placeOf(where, card.suit), { ms: 480 * k, delay: (result ? landing : 0) + sent++ * 45 * k });
    if (!result && where.startsWith('bank')) sound('coins', 380 * k, 2);
  }
  if (!still) for (const n of [0, 1]) for (const suit of new Set(game.banks[n].map(c => c.suit))) {
    const slot = $(`[data-bank="${n}"] .bank-slot[data-suit="${suit}"]`), grew = game.banks[n].some(c => c.suit === suit && before.at.get(c.id) !== `bank${n}`);
    if (!grew || !slot) continue;
    const wait = result ? landing - 60 * k : 420 * k;
    if (!before.held[n].has(suit)) slot.animate({ opacity: [0, 0] }, { duration: wait });
    pop(slot, wait);
  }
  for (const n of [0, 1]) {
    const change = scoreOf(game, n) - before.scores[n], el = $(`[data-score="${n}"]`);
    if (!change || still) continue;
    count(el, before.scores[n], scoreOf(game, n), landing, 600 * k);
    if (!result || n !== result.player) floater(rectOf(el), `${change > 0 ? '+' : '−'}${Math.abs(change)}`, change > 0 ? '' : 'floater--loss', landing);
  }
  if (action.type === 'next') { if (game.active === 0) sound('bell'); if (!still && !(fast && game.active === 1)) banner(rectOf($('.table')), game.active === 0 ? 'Your turn' : 'Rook’s turn', game.active === 0 ? '' : 'turn-banner--rook'); }
}
// How long a finished turn stays up: long enough to see every card land.
function turnHold() { return Math.round((game?.result?.busted ? 2800 : 2100) * (fast ? .5 : 1)); }
// The table hands itself back and forth: a finished turn rolls into the next one,
// and Rook plays on its own timer, so the only taps needed are the player's moves.
function scheduleTurn() {
  clearTimeout(timer);
  if (screen !== 'game' || !game || $('#sheet').open || document.hidden) return;
  if (game.phase === 'over') { if (!resultsSeen) timer = setTimeout(showResults, reduced() ? 900 : turnHold()); }
  else if (game.phase === 'turnEnd') timer = setTimeout(() => move({ type: 'next' }), turnHold());
  else if (game.active === 1 && game.phase === 'play') timer = setTimeout(() => move(botAction(game)), fast ? 330 : 1100);
}
function move(action, droppedFrom) {
  const drafting = game.phase === 'traitPick', before = snapshot();
  if (droppedFrom) before.rects.set(action.id, droppedFrom);
  if (!act(game, action)) return;
  clearFx(); persist(); render();
  if (drafting) sound('oracle');
  else animate(before, action);
}
let returnFocus;
function modal(title, content, cls = '') {
  clearTimeout(timer);
  const sheet = $('#sheet');
  const refocus = sheet.open && sheet.contains(document.activeElement) ? document.activeElement.dataset.action : null;
  if (!sheet.open) { returnFocus = document.activeElement; sound('sheet'); }
  sheet.className = cls;
  sheet.innerHTML = `<div class="sheet-header"><h2 id="sheet-title">${title}</h2><button class="round-button" data-action="close" aria-label="Close dialog">${icon('close')}</button></div><div class="sheet-body">${content}</div>`;
  if (!sheet.open) sheet.showModal();
  else if (refocus) sheet.querySelector(`[data-action="${refocus}"]`)?.focus();
  sheet.scrollTop = 0;
}
function closeModal() { $('#sheet').close(); }
$('#sheet').addEventListener('close', () => { if (returnFocus?.isConnected) returnFocus.focus(); scheduleTurn(); });
$('#sheet').addEventListener('click', e => { if (e.target === $('#sheet')) { const rect = e.target.getBoundingClientRect(); if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) closeModal(); } });

function help() {
  // The guide reads for whatever is on the table: a live game, or the toggles at home.
  const v = screen === 'game' && game ? game.variants : variants;
  modal('Learn the ropes', `<div class="help-intro">The richest captain wins.<br><span>Only your highest card in each suit scores.</span></div><ol class="help-steps"><li><b>Draw treasure</b><p>Tap the deck to draw a card. Its ability activates immediately. Resolve it before doing anything else.</p></li><li><b>Keep your nerve</b><p>Keep drawing different suits to grow your haul. Repeat any suit in play and you bust: discard the haul, except cards protected by an Anchor.</p></li><li><b>Know when to leave</b><p>Collect to move the whole haul into your hand. The table then passes to your rival on its own. The highest card of each suit scores; lower cards stay underneath.</p></li></ol><div class="rules-note"><b>The last card</b><p>Finish every required ability on the final draw, then collect or bust. Highest score wins. Ties go to the captain with more banked cards, then a shared victory.</p></div><h3 class="guide-title">Know your ten suits</h3><div class="suit-guide">${SUITS.map(s => { const copy = suitCopy(s, v); return `<article style="${cardStyle(s)}"><span class="thumb" aria-hidden="true"></span><div><h3>${s.name}</h3><p>${copy.rule}</p></div></article>`; }).join('')}</div><div class="rules-note"><b>A few finer points</b><p>Abilities trigger whenever a card enters play, including stolen or recovered cards. When a Hook, Sword or Cannon asks for a card, tap one of those on offer. You can also drag a Hook or Sword card onto the table, or swipe a Cannon target out to the right. A card that causes a bust never activates. If there is no legal target, skip that ability. When an Anchor saves both a Key and Chest, those protected cards earn the bonus, too.</p><p>The 60-card deck has six cards per suit. The lowest of each suit starts in the discard; shuffle the other 50 to draw from. The starting captain is chosen at random.</p><p>Tap any suit to read its ability. Tap a bank to inspect all its cards. Your voyage saves after every move.</p></div><h3 class="guide-title">Optional variants</h3><p class="muted">Turn either on from the title screen before a new voyage. ${v.traits || v.mermaid ? `This voyage sails with <b>${VARIANTS.filter(x => v[x.id]).map(x => x.name).join(' and ')}</b>.` : 'This voyage sails with the base rules.'}</p><div class="variant-guide">${VARIANTS.map(x => `<article style="${cardStyle(suitById(x.suit))}"><span class="thumb" aria-hidden="true"></span><div><h3>${x.name} ${v[x.id] ? '<em>· on</em>' : ''}</h3><p>${x.blurb}</p></div></article>`).join('')}</div>${v.mermaid ? '<div class="rules-note"><b>Playing the Mermaid variant</b><p>The Mermaid 8 and 9 leave the deck and the Mermaid 2 and 3 join it, so every suit runs 2–7. A Mermaid entering your play area must replay an earlier card: it moves to the right of the Mermaid and its ability fires again. Move an Anchor that way and it protects everything now sitting to its left. A Mermaid played as the first card of a haul has nothing to replay, so its ability is skipped.</p></div>' : ''}${v.traits ? `<h3 class="guide-title">The trait deck</h3><p class="muted">Two traits are dealt to each captain; each keeps one, and both are revealed. Traits are always active and always apply when they can.</p><div class="trait-guide">${traitPool(v.mermaid).map(t => `<article style="${cardStyle(suitById(t.suit))}"><span class="thumb" aria-hidden="true"></span><div><h3>${t.name}</h3><p>${traitCopy(t, v)}</p></div></article>`).join('')}</div>${v.mermaid ? '<div class="rules-note"><b>Siren and Casanova</b><p>Both traits snatch the card a Mermaid selects before its ability can fire. If both are in play, the Siren steals first. When a banked Anchor leaves the table this way, everything it was already protecting stays protected.</p></div>' : ''}` : ''}<button class="primary full" data-action="close">Ready, Captain</button>`);
}
function showSuit(id, n) {
  const s = SUITS.find(s => s.id === id); if (!s) return;
  const cards = n === undefined ? [] : stack(game.banks[n], id);
  modal(s.name, `<div class="suit-detail" style="${cardStyle(s)}"><span class="thumb" aria-hidden="true"></span><p>${suitCopy(s, game?.variants).rule}</p></div>${n !== undefined ? `<div class="rules-note"><b>${n === 0 ? 'Your' : 'Rook’s'} ${s.name} stack</b><p>${cards.length ? `${cards.map(c => c.value).join(' · ')} — the highest card scores ${cards[0].value} points.${game.traits?.[n] === 'golden-scales' && id === 'mermaid' ? ' Golden Scales adds five more.' : ''}` : 'No cards collected in this suit yet.'}</p></div>` : ''}<button class="primary full" data-action="close">Back to the voyage</button>`);
}
function showTrait(id) {
  const t = traitOf(id); if (!t) return;
  const owner = game?.traits?.indexOf(id) ?? -1;
  modal(t.name, `<div class="suit-detail" style="${cardStyle(suitById(t.suit))}"><span class="thumb" aria-hidden="true"></span><p>${traitCopy(t, game?.variants)}</p></div><div class="rules-note"><b>${owner === 0 ? 'Your trait' : owner === 1 ? 'Captain Rook’s trait' : 'Trait card'}</b><p>Traits stay active for the whole voyage and must be applied whenever they can be.</p></div><button class="primary full" data-action="close">Back to the voyage</button>`);
}
function showBank(n) {
  modal(n === 0 ? 'Your treasure' : 'Rook’s treasure', `<div class="bank-total"><strong>${scoreOf(game, n)}</strong><span>points across ${plural(game.banks[n].length, 'card')}</span></div><div class="bank-list">${SUITS.map(s => { const cards = stack(game.banks[n], s.id); return `<div class="${cards.length ? '' : 'none'}" style="${cardStyle(s)}"><span class="thumb" aria-hidden="true"></span><span>${s.name}<small>${cards.map(c => c.value).join(' · ') || 'No treasure yet'}</small></span><b>${cards[0]?.value || '–'}</b></div>`; }).join('')}</div><p class="muted">Each suit’s highest card scores. The rest remain in your bank, ready to be exposed or replayed.</p>`);
}
function showResults() {
  const a = scoreOf(game, 0), b = scoreOf(game, 1), first = !resultsSeen;
  resultsSeen = true;
  const worth = (n, id) => { const top = stack(game.banks[n], id)[0]; return top ? top.value + (id === 'mermaid' && game.traits?.[n] === 'golden-scales' ? 5 : 0) : 0; };
  const panel = (n, total) => `<div class="${game.winner === n ? 'winner' : ''}">${game.winner === n ? icon('crown', 'crown') : ''}<span class="avatar avatar--${n === 0 ? 'you' : 'rook'}" aria-hidden="true"></span><span>${playerName(n)}</span><strong data-final="${n}">${total}</strong><small>${plural(game.banks[n].length, 'card')}</small></div>`;
  modal(game.winner === 0 ? 'The sea is yours' : game.winner === 1 ? 'Rook takes the riches' : 'A fortune shared', `<p class="result-line">${game.winner === 0 ? 'Well sailed, Captain.' : game.winner === 1 ? 'There’s always another horizon.' : 'Two captains, equal treasure.'}</p><div class="final-scores">${panel(0, a)}${panel(1, b)}</div>${game.variants?.traits ? traitBar() : ''}${a === b ? `<p class="rules-note">${game.winner === -1 ? 'Scores and card counts are equal. You share the victory.' : 'Scores tied. The captain with more banked cards wins.'}</p>` : ''}<div class="result-actions"><button class="primary full" data-action="start"><span>Sail again</span></button><button class="text-button full" data-action="close">Inspect the final table</button></div><div class="score-breakdown"><div class="breakdown-heading"><span>Suit</span><b>You</b><b>Rook</b></div>${SUITS.map(s => { const x = worth(0, s.id), y = worth(1, s.id); return `<div style="--suit:${s.color}"><span>${icon(s.id)}${s.name}</span><b class="${x > y ? 'best' : ''}">${x || '–'}</b><b class="${y > x ? 'best' : ''}">${y || '–'}</b></div>`; }).join('')}</div>`, 'results-sheet');
  if (!first) return;
  sound(game.winner === 1 ? 'lose' : 'win', 200);
  if (reduced()) return;
  count($('[data-final="0"]'), 0, a, 150, 900); count($('[data-final="1"]'), 0, b, 150, 900);
}
function activeVariants(v) { const on = VARIANTS.filter(x => v?.[x.id]); return on.length ? on.map(x => x.name).join(' + ') : 'Base rules'; }
function menu() {
  modal('Captain’s quarters', `<div class="menu-list"><button data-action="help">Learn the ropes</button><button data-action="log">Voyage log</button><button data-action="speed">Bot pace <span>${fast ? 'Quick' : 'Leisurely'}</span></button><button data-action="sound">Sound <span>${isSoundOn() ? 'On' : 'Off'}</span></button><button data-action="restart">New voyage</button><button data-action="home">Return to title</button></div><p class="muted">Sailing with: <b>${activeVariants(game?.variants)}</b>. Variants are chosen on the title screen before a new voyage.</p><p class="muted">${saveFailed ? 'Saving is unavailable. Keep this tab open.' : 'Your voyage is saved automatically on this device.'}</p>`);
}
function toggleSound() {
  setSound(!isSoundOn());
  sound('coins');
  $$('.topbar [data-action="sound"]').forEach(b => { const held = b === document.activeElement; b.outerHTML = soundButton(); if (held) $('.topbar [data-action="sound"]').focus(); });
  if ($('#sheet').open) menu();
}
function start() { clearTimeout(timer); closeModal(); clearFx(); resultsSeen = false; screen = 'home'; game = newGame(Math.random, variants); persist(); render(); sound('slide'); }
function toggleVariant(id) {
  variants = { ...variants, [id]: !variants[id] };
  try { localStorage.setItem(VARIANT_KEY, JSON.stringify(variants)); } catch { /* Playing without storage still works. */ }
  home();
  $(`[data-focus="variant-${id}"]`)?.focus({ preventScroll: true });
}
let dragState = null, dragGhost = null, suppressClick = false;
function clearDragPreview() {
  document.querySelectorAll('.dragging').forEach(el => { el.classList.remove('dragging'); });
  document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
  document.body.classList.remove('drop-armed');
  dragGhost?.remove(); dragGhost = null;
}
const inside = (el, x, y) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
// Dropping is forgiving on purpose: the whole table takes a replayed card, and a
// cannon fires on any long swipe to the right, not just a hit on the rail.
function dropZones(x, y) {
  if (!dragState || !game?.choice) return [];
  const cannon = game.choice.type === 'cannon';
  const zones = [...document.querySelectorAll(`[data-drop-target="${cannon ? 'discard' : 'play'}"]`)];
  if (cannon && x - dragState.startX > Math.min(150, innerWidth * .22)) return zones;
  // A target can already sit under the rail, so a twitch there is not yet a shot.
  if (cannon && Math.hypot(x - dragState.startX, y - dragState.startY) < 48) return [];
  return zones.filter(el => inside(el, x, y));
}
document.addEventListener('pointerdown', e => {
  if ((e.pointerType === 'mouse' && e.button !== 0) || !game?.choice) return;
  const source = e.target.closest('[data-drag-card="true"]');
  if (!source || !options(game).some(c => c.id === source.dataset.id)) return;
  dragState = { id: source.dataset.id, source, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
  try { source.setPointerCapture(e.pointerId); } catch { /* Capture is a nicety; the document listeners still see the drag. */ }
});
document.addEventListener('pointermove', e => {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const distance = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
  if (!dragState.moved && distance < 6) return;
  e.preventDefault();
  if (!dragState.moved) {
    dragState.moved = true;
    dragState.source.classList.add('dragging');
    dragGhost = dragState.source.cloneNode(true);
    dragGhost.classList.add('drag-ghost');
    const { width, height } = dragState.source.getBoundingClientRect();
    dragState.w = width * 1.15; dragState.h = height * 1.15;
    dragGhost.style.width = `${dragState.w}px`; dragGhost.style.height = `${dragState.h}px`;
    document.body.append(dragGhost);
    sound('slide');
  }
  dragGhost.style.transform = `translate(${e.clientX - dragState.w / 2}px, ${e.clientY - dragState.h * .7}px) rotate(-3deg)`;
  const armed = dropZones(e.clientX, e.clientY);
  document.querySelectorAll('[data-drop-target].drop-hover').forEach(el => { if (!armed.includes(el)) el.classList.remove('drop-hover'); });
  armed.forEach(el => el.classList.add('drop-hover'));
  document.body.classList.toggle('drop-armed', armed.length > 0);
}, { passive: false });
function endDrag(e) {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const { id, moved } = dragState, from = rectOf(dragGhost);
  const dropped = moved && dropZones(e.clientX, e.clientY).length > 0;
  clearDragPreview(); dragState = null;
  if (!moved) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 0);
  if (dropped) move({ type: 'choose', id }, from);
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', e => { if (dragState?.pointerId === e.pointerId) { clearDragPreview(); dragState = null; } });
document.addEventListener('click', e => {
  if (suppressClick) return;
  const b = e.target.closest('[data-action]'); if (!b || b.disabled) return;
  const action = b.dataset.action;
  if (!['draw', 'collect', 'choose', 'next'].includes(action)) sound('tap');
  if (action === 'close') closeModal();
  else if (action === 'help') help();
  else if (action === 'start') start();
  else if (action === 'resume') { game = saved; render(); }
  else if (action === 'variant') toggleVariant(b.dataset.variant);
  else if (action === 'trait-info') showTrait(b.dataset.id);
  else if (action === 'trait') move({ type: 'trait', id: b.dataset.id });
  else if (action === 'restart') modal('Start a new voyage?', `<p class="confirm-copy">Your current treasure and progress will be replaced by a freshly shuffled deck, sailing with <b>${activeVariants(variants)}</b>.</p><button class="primary full" data-action="start">Start new voyage</button><button class="secondary full" data-action="close">Keep this voyage</button>`);
  else if (action === 'home') { closeModal(); clearTimeout(timer); home(); }
  else if (action === 'menu') menu();
  else if (action === 'results') showResults();
  else if (action === 'bank') showBank(Number(b.dataset.player));
  else if (action === 'suit') showSuit(b.dataset.suit);
  else if (action === 'stack') showSuit(b.dataset.suit, Number(b.dataset.player));
  else if (action === 'sound') toggleSound();
  else if (action === 'speed') { fast = !fast; try { localStorage.setItem('pirates.fast', fast); } catch {} if ($('#sheet').open) menu(); else render(); }
  else if (action === 'log') modal('Voyage log', `<div class="voyage-log">${game.history.length ? game.history.map(h => `<article><span>TURN ${h.turn} · ${h.player === 0 ? 'YOU' : 'ROOK'}</span><p>${esc(h.text)}</p></article>`).join('') : '<p>Your story is still unwritten. Draw your first card.</p>'}</div>`);
  else if (game && (game.active === 0 || action === 'next')) {
    if (['draw', 'collect', 'next'].includes(action)) move({ type: action });
    else if (action === 'choose') move({ type: 'choose', id: b.dataset.id });
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else scheduleTurn(); });
// Hold on to the artwork so redrawing the table never flashes an unpainted card.
const painted = [...SUITS.map(s => `cards/${s.id}.jpg`), 'cards/back.jpg', 'planks.webp', 'avatar-you.webp', 'avatar-rook.webp'].map(name => { const image = new Image(); image.src = `assets/${name}`; return image; });
Promise.allSettled(painted.map(image => image.decode()));
home();
