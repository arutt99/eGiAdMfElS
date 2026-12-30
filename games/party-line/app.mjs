import { SLOTS, HAND, TURNS, POINTS, suitOf, rankOf, isEdge, newDeal, outcome, scoreOf, scoreWith, play, dealOver, matchOver, banked, standings, intact } from './engine.mjs';
import { LEVELS, choose } from './bot.mjs';
import { SUIT_LIST, cardName, cardId, face, paint } from './cards.mjs';
import { sound, unlock } from './sound.mjs';

const NAMES = ['You', 'Mira', 'Sol', 'Niko', 'Vera'];
const COLORS = ['#e7efad', '#c3abff', '#ffb485', '#87cbff', '#f5a5cd'];
const SPEEDS = ['Normal', 'Fast', 'Instant'];
const PACE = [1, .52, 0];

const byId = id => document.getElementById(id);
const modal = byId('modal');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const read = key => { try { return JSON.parse(localStorage.getItem('party-line.v1:' + key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem('party-line.v1:' + key, JSON.stringify(value)); } catch { /* Play goes on without saving. */ } };

const settings = (() => {
  const saved = read('settings') || {}, int = (value, low, high, other) => Number.isInteger(value) && value >= low && value <= high ? value : other;
  return {
    players: int(saved.players, 2, 5, 4), deals: int(saved.deals, 1, 2, 2), level: int(saved.level, 0, 2, 1),
    speed: int(saved.speed, 0, 2, 0), sound: saved.sound !== false, met: saved.met === true,
  };
})();
const chime = (...args) => { if (settings.sound) sound(...args); };

let state = read('match');
if (!intact(state)) state = newDeal(settings);
const NOTHING = { id: null, slot: null, hint: false };
let selection = NOTHING;
let busy = false;
let round = 0; // Goes up with each new deal, so that a move still in motion knows to stop.
let botTimer = 0;
let resultsDue = false;
let byKeyboard = false;

const canPlay = () => !busy && !dealOver(state) && state.active === 0;
const announce = message => { byId('announcement').textContent = message; };
const s = n => n === 1 ? '' : 's';
const own = seat => seat === 0 ? 'Your' : NAMES[seat] + '’s';
const seatColor = seat => `style="--seat:${COLORS[seat]}"`;

/* Drawing */

function render() {
  const over = dealOver(state), scores = state.players.map(scoreOf), { active, index, options } = state;
  byId('deal-label').textContent = `Deal ${index + 1} of ${options.deals}`;
  byId('deal-pills').innerHTML = Array.from({ length: options.deals }, (_, i) => `<i class="${i <= index ? 'on' : ''}"></i>`).join('');
  byId('turn-light').classList.toggle('on', active === 0 && !over);
  byId('turn-label').textContent = over ? 'Deal complete' : `${own(active)} turn · ${state.players[active].turns + 1}/${TURNS}`;
  byId('supply-label').textContent = state.deck.length + ' in deck';
  byId('opponents').innerHTML = scores.slice(1).map((score, i) => {
    const seat = i + 1;
    return `<button class="seat${!over && active === seat ? ' active' : ''}" id="seat-${seat}" ${seatColor(seat)} type="button" data-pile="${seat}"
      aria-label="${own(seat)} collection, ${score.score} points, ${score.size} card${s(score.size)}">
      <span class="avatar" aria-hidden="true">${NAMES[seat][0]}</span>
      <span class="seat-text"><b>${NAMES[seat]}</b><span>${score.score} pts<span class="cards"> · ${score.size} card${s(score.size)}</span></span></span>
      <span class="mini-hand" aria-hidden="true"><i></i><i></i></span></button>`;
  }).join('');

  // The last card each player put in the line, if it is still there.
  const laid = new Map(state.history.slice(0, state.players.length).filter(entry => state.line[entry.slot] === entry.played).map(entry => [entry.slot, entry.seat]));
  byId('line').innerHTML = state.line.map((id, slot) => `<button class="slot" type="button" data-slot="${slot}">${face(id)}${laid.has(slot)
    ? `<span class="laid" ${seatColor(laid.get(slot))} aria-hidden="true">${laid.get(slot) ? NAMES[laid.get(slot)][0] : 'You'}</span>` : ''}</button>`).join('');

  const { hand, turns } = state.players[0], left = TURNS - turns;
  byId('hand').innerHTML = hand.map((id, i) => `<button class="hand-card" type="button" data-card="${id}" aria-pressed="false"
    aria-label="${cardName(id)}${isEdge(id) ? ', edge rank' : ''}">${face(id)}<span class="number" aria-hidden="true">${i + 1}</span></button>`).join('');
  byId('your-pile').innerHTML = `Collection <span>${scores[0].score} pts</span>`;
  byId('your-pile').setAttribute('aria-label', `Your collection, ${scores[0].score} points, ${scores[0].size} card${s(scores[0].size)}`);
  byId('hand-caption').textContent = `${left} play${s(left)} left`;
  byId('level-label').textContent = LEVELS[options.level];
  byId('scoreboard').innerHTML = scoreboard();
  byId('activity').innerHTML = activity();
  renderSelection();
}

function scoreboard() {
  const bank = banked(state), over = dealOver(state);
  return `<div class="score-row head micro"><span>Player</span><span>Deal</span><span>Total</span></div>` + state.players.map((player, seat) => {
    const { score } = scoreOf(player), total = bank[seat] + (over ? 0 : score);
    return `<button type="button" class="score-row${!over && state.active === seat ? ' live' : ''}${seat ? '' : ' self'}" data-pile="${seat}" ${seatColor(seat)}
      aria-label="${NAMES[seat]}, ${score} this deal, ${total} in total. Open collection."><span class="name"><i></i>${NAMES[seat]}</span><span class="deal">${score}</span><span class="total">${total}</span></button>`;
  }).join('');
}

const activity = () => state.history.map(entry => `<li ${seatColor(entry.seat)}><div><b>${NAMES[entry.seat]}</b> played ${cardName(entry.played)}
  <small>${entry.taken} card${s(entry.taken)} collected${entry.double ? ' · Double link' : ''}</small></div><span class="gain">+${entry.points}</span></li>`).join('') ||
  '<li class="empty">Each play and its points will appear here.</li>';

const slotNode = slot => byId('line').children[slot];
const handNode = id => byId('hand').querySelector(`[data-card="${id}"]`);

function flag(node, kind, label) {
  node.classList.add(kind);
  node.insertAdjacentHTML('beforeend', `<span class="flag" aria-hidden="true">${label}</span>`);
}

function renderSelection() {
  const mine = canPlay(), over = dealOver(state) && !busy, { id, slot } = selection;
  const ready = mine && id !== null && slot !== null, result = ready ? outcome(state.line, id, slot) : null;
  for (const node of byId('hand').children) {
    const on = mine && Number(node.dataset.card) === id;
    node.classList.toggle('selected', on);
    node.setAttribute('aria-pressed', on);
    node.disabled = !mine;
  }
  [...byId('line').children].forEach((node, i) => {
    node.classList.remove('take', 'link');
    node.querySelector('.flag')?.remove();
    node.classList.toggle('open', mine);
    node.disabled = !mine;
    let label = `Slot ${i + 1}, ${cardName(state.line[i])}`;
    if (mine && i === slot) { flag(node, 'take', 'Take'); label += ready ? ', will be replaced and collected' : ', chosen'; }
    else if (result?.neighbors.includes(i)) { flag(node, 'link', 'Link'); label += ', linked and collected'; }
    node.setAttribute('aria-label', label);
  });

  byId('clear').hidden = !mine || (id === null && slot === null);
  byId('hint').disabled = !mine;
  byId('play').disabled = !ready && !over;
  byId('play').textContent = over ? 'Results' : 'Play card';

  let title, detail;
  if (over) [title, detail] = [matchOver(state) ? 'Match complete' : 'Deal complete', 'Open the results for a full breakdown.'];
  else if (busy) return; // runMove says what is happening.
  else if (!mine) [title, detail] = [`${NAMES[state.active]} is choosing`, 'Tap any player to see their collection.'];
  else if (ready) {
    const gain = scoreWith(state.players[0], result).score - scoreOf(state.players[0]).score, count = result.captured.length;
    title = `${selection.hint ? 'Hint: ' : ''}+${gain} point${s(gain)}`;
    detail = `${count} card${s(count)}${result.double ? ' · Double link' : ''}`;
  }
  else if (id !== null) [title, detail] = [`${cardName(id)} selected`, 'Now pick the card it replaces.'];
  else if (slot !== null) [title, detail] = [`Take ${cardName(state.line[slot])}`, 'Now pick a card from your hand.'];
  else [title, detail] = ['Choose a card to play', 'Then pick the card it replaces.'];
  say(title, detail, ready);
}

function say(title, detail, good = false) {
  byId('move-title').textContent = title;
  byId('move-detail').textContent = detail;
  byId('move-title').classList.toggle('good', good);
}

/* Choosing a move */

function select(next, noise = 'pick') {
  if (!canPlay()) return;
  selection = { ...selection, hint: false, ...next };
  renderSelection();
  chime(noise);
  announce(`${byId('move-title').textContent}. ${byId('move-detail').textContent}`);
}
const selectCard = id => select({ id: selection.id === id ? null : id });
const selectSlot = slot => select({ slot }, 'aim');

function showHint() {
  if (!canPlay()) return;
  select({ ...choose(state, 2), hint: true });
}

function confirm() {
  if (busy) return;
  if (dealOver(state)) showResults();
  else if (canPlay() && selection.id !== null && selection.slot !== null) runMove(selection.id, selection.slot);
}

/* Motion */

// Flights stop for players who ask for less motion, but the pauses that make a bot's move readable stay.
const flightTime = ms => calm.matches ? 0 : Math.round(ms * PACE[settings.speed]);
const pause = ms => new Promise(done => setTimeout(done, Math.round(ms * PACE[settings.speed])));
const box = node => node.getBoundingClientRect();
const pileOf = seat => seat === 0 ? byId('your-pile') : byId('seat-' + seat);

// `from` and `to` are places on the screen. show: 'face', 'back' or 'flip', which turns the card over on the way.
async function fly(id, from, to, { ms, show = 'face', shrink = false, angle = 0 }) {
  const duration = flightTime(ms);
  if (!duration || !from.width || !to.width) return;
  const size = show === 'face' ? from : to, width = shrink && show === 'back' ? 49 : size.width, height = width / .705;
  const x = r => r.left + (r.width - width) / 2, y = r => r.top + (r.height - height) / 2;
  const dx = x(to) - x(from), dy = y(to) - y(from), start = show === 'face' ? 1 : .55, end = shrink ? .34 : to.width / width;
  const ghost = document.createElement('div');
  ghost.className = 'flight';
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { left: x(from) + 'px', top: y(from) + 'px', width: width + 'px', height: height + 'px' });
  ghost.innerHTML = show === 'face' ? face(id) : '<div class="back"></div>';
  document.body.append(ghost);
  const animation = ghost.animate([
    { transform: `translate(0,0) scale(${start})` },
    { transform: `translate(${dx * .46}px,${dy * .46 - 25}px) rotate(${angle}deg) scale(${(start + end) / 2 + .06})`, opacity: 1, offset: .43 },
    { transform: `translate(${dx}px,${dy}px) scale(${end})`, opacity: shrink ? .12 : 1 },
  ], { duration, easing: 'cubic-bezier(.26,.49,.27,1)', fill: 'both' });
  if (show === 'flip') {
    ghost.firstElementChild.animate([{ scale: '1 1' }, { scale: '.06 1' }], { duration: duration * .4, fill: 'forwards' }).finished.then(() => {
      ghost.innerHTML = face(id);
      ghost.firstElementChild.animate([{ scale: '.06 1' }, { scale: '1 1' }], { duration: duration * .27 });
    }).catch(() => {});
  }
  await animation.finished.catch(() => {});
  ghost.remove();
}

const glow = node => { if (flightTime(1)) node.animate([{ filter: 'none' }, { filter: 'brightness(1.4)' }, { filter: 'none' }], { duration: flightTime(460) }); };

function showPoints(seat, points) {
  const place = box(pileOf(seat)), note = document.createElement('span');
  note.className = 'points';
  note.setAttribute('aria-hidden', 'true');
  note.textContent = '+' + points;
  document.body.append(note);
  note.style.left = Math.min(innerWidth - note.offsetWidth - 6, Math.max(6, place.left + (place.width - note.offsetWidth) / 2)) + 'px';
  note.style.top = (seat === 0 ? place.top - 30 : place.bottom - 6) + 'px';
  const drift = calm.matches ? 0 : -14;
  note.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0', offset: .16 }, { opacity: 1, translate: `0 ${drift / 2}px`, offset: .7 }, { opacity: 0, translate: `0 ${drift}px` }],
    { duration: Math.max(700, 1100 * PACE[settings.speed]) }).finished.finally(() => note.remove());
  glow(pileOf(seat));
}

async function runMove(id, slot) {
  if (busy || dealOver(state)) return;
  clearTimeout(botTimer);
  const mine = round, seat = state.active, collected = outcome(state.line, id, slot);
  // The move is made and saved at once. Everything after this only shows it.
  busy = true;
  const move = play(state, id, slot);
  write('match', state);
  byId('play').disabled = byId('hint').disabled = byId('clear').hidden = true;
  for (const node of [...byId('hand').children, ...byId('line').children]) node.disabled = true;
  say(`${NAMES[seat]} played ${cardName(id)}`, `${move.captured.length} card${s(move.captured.length)} collected${move.double ? ' · Double link' : ''}`);

  if (seat !== 0) {
    [slot, ...move.neighbors].forEach((at, i) => {
      slotNode(at).style.setProperty('--seat', COLORS[seat]);
      flag(slotNode(at), i ? 'bot-link' : 'bot-take', i ? 'Link' : 'Take');
    });
    await pause(calm.matches ? 1000 : 480);
    if (mine !== round) return;
  }

  // Measured now, after the pause, in case the window changed size.
  const from = seat === 0 ? handNode(id) : pileOf(seat).querySelector('.mini-hand'), start = box(from.offsetWidth ? from : pileOf(seat)), target = box(pileOf(seat));
  const takes = [slot, ...move.neighbors].map((at, i) => ({ node: slotNode(at), place: box(slotNode(at)), id: collected.captured[i] }));
  if (seat === 0 && flightTime(1)) from.style.visibility = 'hidden';
  const landing = fly(id, start, takes[0].place, { ms: 480, show: seat ? 'flip' : 'face', angle: seat ? 9 : -7 }).then(() => {
    if (mine !== round) return;
    chime('land');
    const node = slotNode(slot);
    node.innerHTML = face(id);
    node.classList.remove('take', 'bot-take');
    node.style.visibility = '';
  });
  const taking = takes.map(async ({ node, place, id: taken }, i) => {
    if (flightTime(1)) await pause(175 + i * 85);
    if (mine !== round || !flightTime(1)) return;
    node.style.visibility = 'hidden';
    await fly(taken, place, target, { ms: 435, shrink: true, angle: i % 2 ? 12 : -10 });
  });
  await Promise.all([landing, ...taking]);
  if (mine !== round) return;

  selection = NOTHING;
  render();
  showPoints(seat, move.points);
  chime('collect', move.captured.length, move.double);

  if (flightTime(1)) {
    const deck = box(byId('deck'));
    const arrivals = move.refills.map(refill => ({ node: slotNode(refill.index), id: refill.id }));
    if (move.drawn !== null && seat === 0) arrivals.push({ node: handNode(move.drawn), id: move.drawn });
    for (const { node } of arrivals) node.style.visibility = 'hidden';
    const flights = arrivals.map(async ({ node, id: arriving }, i) => {
      await pause(i * 65);
      if (mine === round) await fly(arriving, deck, box(node), { ms: 415, show: 'flip', angle: -9 + i * 6 });
      node.style.visibility = '';
    });
    if (move.drawn !== null && seat !== 0) flights.push(fly(move.drawn, deck, box(pileOf(seat)), { ms: 380, show: 'back', shrink: true, angle: 8 }));
    await Promise.all(flights);
    if (mine !== round) return;
  }

  busy = false;
  renderSelection();
  announce(`${NAMES[seat]} played ${cardName(id)}, collected ${move.captured.length} card${s(move.captured.length)} and gained ${move.points} point${s(move.points)}.${canPlay() ? ' Your turn.' : ''}`);
  // The buttons were off during the move, which drops the keyboard's place on the page.
  if (canPlay() && byKeyboard && !modal.open && document.activeElement === document.body) byId('hand').firstElementChild.focus({ preventScroll: true });
  if (!dealOver(state)) return queueBot();
  await pause(600);
  if (mine !== round) return;
  if (modal.open) resultsDue = true; else showResults();
}

function queueBot() {
  clearTimeout(botTimer);
  const waiting = () => !busy && !modal.open && !dealOver(state) && state.active !== 0;
  if (waiting()) botTimer = setTimeout(() => {
    if (!waiting()) return;
    const move = choose(state);
    runMove(move.id, move.slot);
  }, Math.max(90, 495 * PACE[settings.speed]));
}

function begin(next) {
  round++;
  busy = resultsDue = false;
  clearTimeout(botTimer);
  document.querySelectorAll('.flight,.points').forEach(node => node.remove());
  selection = NOTHING;
  state = next;
  write('match', state);
  if (modal.open) modal.close();
  render();
  chime('deal');
  if (flightTime(1)) [...byId('line').children, ...byId('hand').children].forEach((node, i) =>
    node.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: flightTime(340), delay: flightTime(i * 35), fill: 'backwards', easing: 'ease-out' }));
  announce(`Deal ${state.index + 1} of ${state.options.deals}. ${state.active === 0 ? 'Your turn.' : `${NAMES[state.active]} starts.`}`);
  queueBot();
}

/* Dialogs */

function showModal(title, subtitle, body, kind = '') {
  clearTimeout(botTimer);
  modal.className = kind;
  byId('modal-content').innerHTML = `<header><div><h2 id="modal-title">${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
    <button class="tool" data-close type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12m0-12L6 18"/></svg></button></header>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  // The first button would be Close. Start on the main one instead.
  (modal.querySelector('.primary') || modal.querySelector('[data-close]')).focus({ preventScroll: true });
}

const pointsTable = (rows, label) => `<table class="points-table" aria-label="${label}">${rows.map(([name, points]) => `<tr><th scope="row">${name}</th><td>${points}</td></tr>`).join('')}</table>`;

function showHelp() {
  const example = [[cardId(0, 3), 'Same suit'], [cardId(0, 8), 'You play'], [cardId(3, 9), 'One rank away']];
  showModal('How to play', 'Build the highest-scoring collection.', `<div class="body">
    <ol class="rules">
      <li><strong>Pick a card from your hand and a slot in the line.</strong> Your card goes into that slot and you collect the one it replaces.</li>
      <li><strong>Collect the neighbors it links to.</strong> A card next to yours links if it shares your card’s suit or is within one rank. New cards fill the gaps.</li>
      <li><strong>Draw back up to four.</strong> Everyone gets six plays in a deal. Cards left in your hand don’t score.</li>
    </ol>
    <div class="example" role="img" aria-label="Example: Orbit 8 links to Orbit 3 by suit and to Wave 9 by rank.">${example.map(([id, label], i) =>
      `<div class="${i === 1 ? 'played' : ''}">${face(id)}<span>${label}</span></div>`).join('')}</div>
    <h3>Scoring</h3>
    ${pointsTable([['Each card you collect', '+1'], ['Each 1 or 12, marked <i class="diamond"></i>', '+1 more'], ['Every three cards of one suit', '+' + POINTS.trio],
      ['Every set of all five suits', '+' + POINTS.set], ['Double link: both neighbors in one play', '+' + POINTS.double]], 'Points')}
    <p class="note">A card can count toward a trio and a five-suit set. The highest total over all deals wins.</p></div>
    <div class="actions"><button class="button primary" data-close type="button">${settings.met ? 'Back to the table' : 'Start playing'}</button></div>`);
}

const choices = (name, legend, list, chosen) => `<fieldset><legend>${legend}</legend><div class="choices">${list.map(([value, label, note]) =>
  `<label><input type="radio" name="${name}" value="${value}"${value === chosen ? ' checked' : ''}><span>${label}${note ? `<small>${note}</small>` : ''}</span></label>`).join('')}</div></fieldset>`;

function showSetup() {
  const underway = (state.step || state.index) && !matchOver(state);
  showModal('New match', underway ? 'This replaces the match you are playing.' : 'Choose your table.', `<form id="setup-form">
    ${choices('players', 'Players', [2, 3, 4, 5].map(n => [n, n, `${n - 1} bot${s(n - 1)}`]), settings.players)}
    ${choices('level', 'Bots', LEVELS.map((name, i) => [i, name]), settings.level)}
    ${choices('deals', 'Length', [[1, 'Quick', '1 deal'], [2, 'Standard', '2 deals']], settings.deals)}
    <div class="actions"><button class="button quiet" data-close type="button">Cancel</button><button class="button primary" type="submit">Deal cards</button></div></form>`);
}

function showSettings() {
  showModal('Settings', '', `<form id="settings-form">
    ${choices('speed', 'Card speed', SPEEDS.map((name, i) => [i, name]), settings.speed)}
    ${choices('sound', 'Sound', [[1, 'On'], [0, 'Off']], Number(settings.sound))}
    <div class="actions"><button class="button primary" data-close type="button">Done</button></div></form>`);
}

function showScores() {
  showModal('Scores', `Deal ${state.index + 1} of ${state.options.deals} · ${LEVELS[state.options.level]} bots`,
    `<div class="scores-list">${scoreboard()}</div><h3>Activity</h3><ol class="activity">${activity()}</ol>`);
}

const breakdown = score => [['Cards', score.size], ['Edge ranks', score.ends], ['Suit trios', score.trios * POINTS.trio], ['Five-suit sets', score.sets * POINTS.set], ['Double links', score.doubles * POINTS.double]];

function showCollection(seat) {
  const player = state.players[seat], score = scoreOf(player);
  const groups = SUIT_LIST.map(({ name }, suit) => {
    const ids = player.pile.filter(id => suitOf(id) === suit).sort((a, b) => rankOf(a) - rankOf(b));
    return `<section class="group" style="--ink:var(--ink-${suit})"><h3>${name}<span>${ids.length}${ids.length >= 3 ? ` · ${Math.floor(ids.length / 3)} trio${s(Math.floor(ids.length / 3))}` : ''}</span></h3>
      <div>${ids.map(id => `<span role="img" aria-label="${cardName(id)}">${face(id)}</span>`).join('')}</div></section>`;
  });
  showModal(`${own(seat)} collection`, `${score.size} card${s(score.size)} · ${score.score} point${s(score.score)} this deal`,
    pointsTable(breakdown(score).map(([name, points]) => [name, '+' + points]), 'Points this deal') +
    (score.size ? `<div class="groups">${groups.join('')}</div>` : `<p class="note">${seat === 0 ? 'You haven’t' : NAMES[seat] + ' hasn’t'} collected any cards yet.</p>`));
}

function showResults() {
  resultsDue = false;
  const final = matchOver(state), table = standings(state), deal = state.completed[state.index], winners = table.filter(row => row.place === 1);
  const names = winners.map(({ seat }) => NAMES[seat]), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  const title = !final ? `Deal ${state.index + 1} complete` : names.length > 1 ? `${list} tie for first` : names[0] === 'You' ? 'You win!' : `${list} wins`;
  const rows = deal.map(breakdown), short = ['Cards', 'Edges', 'Trios', 'Sets', 'Links'];
  showModal(title, final ? 'Final standings' : 'Scores carry into the next deal.', `
    <table class="standings" aria-label="Standings"><thead><tr><th></th><th scope="col">Player</th><th scope="col">This deal</th><th scope="col">Total</th></tr></thead><tbody>${table.map(({ seat, total, place }) =>
      `<tr class="${place === 1 ? 'first' : ''}" ${seatColor(seat)}><td>${place}</td><th scope="row"><i></i>${NAMES[seat]}</th><td>${deal[seat].score}</td><td>${total}</td></tr>`).join('')}</tbody></table>
    <h3>${state.options.deals > 1 ? 'Points this deal' : 'Points'}</h3>
    <table class="breakdown" aria-label="Where the points came from"><thead><tr><th></th>${table.map(({ seat }) => `<th scope="col" ${seatColor(seat)}>${NAMES[seat]}</th>`).join('')}</tr></thead><tbody>${short.map((name, i) =>
      `<tr><th scope="row">${name}</th>${table.map(({ seat }) => `<td>${rows[seat][i][1]}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="actions"><button class="button quiet" data-close type="button">Review table</button>
      <button class="button primary" type="button" data-next>${final ? 'Play again' : 'Next deal'}</button></div>`, 'results');
  chime(final && winners.some(({ seat }) => seat === 0) ? 'win' : 'done');
}

/* Input */

byId('scores').addEventListener('click', showScores);
byId('help').addEventListener('click', showHelp);
byId('settings').addEventListener('click', showSettings);
byId('setup').addEventListener('click', showSetup);
byId('hint').addEventListener('click', showHint);
byId('play').addEventListener('click', confirm);
byId('clear').addEventListener('click', () => { selection = NOTHING; renderSelection(); });
byId('your-pile').addEventListener('click', () => showCollection(0));
byId('hand').addEventListener('click', event => { const node = event.target.closest('[data-card]'); if (node) selectCard(Number(node.dataset.card)); });
byId('line').addEventListener('click', event => { const node = event.target.closest('[data-slot]'); if (node) selectSlot(Number(node.dataset.slot)); });
for (const root of [byId('scoreboard'), byId('opponents'), modal]) root.addEventListener('click', event => {
  const node = event.target.closest('[data-pile]');
  if (node) showCollection(Number(node.dataset.pile));
});

let pressedOutside = false;
const outside = event => {
  const place = box(modal);
  return event.target === modal && (event.clientX < place.left || event.clientX > place.right || event.clientY < place.top || event.clientY > place.bottom);
};
modal.addEventListener('pointerdown', event => { pressedOutside = outside(event); });
modal.addEventListener('click', event => {
  if (event.target.closest('[data-close]') || (pressedOutside && outside(event))) modal.close();
  else if (event.target.closest('[data-next]')) begin(matchOver(state) ? newDeal(state.options) : newDeal(state.options, state.index + 1, state.completed));
});
modal.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id !== 'setup-form') return modal.close();
  const form = new FormData(event.target);
  for (const key of ['players', 'level', 'deals']) settings[key] = Number(form.get(key));
  write('settings', settings);
  begin(newDeal(settings));
});
modal.addEventListener('change', event => {
  if (event.target.form?.id !== 'settings-form') return;
  settings[event.target.name] = event.target.name === 'sound' ? event.target.value === '1' : Number(event.target.value);
  write('settings', settings);
  if (settings.sound) unlock();
  chime('pick');
});
modal.addEventListener('close', () => {
  if (!settings.met) { settings.met = true; write('settings', settings); }
  if (resultsDue) showResults(); else queueBot();
});

for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { byKeyboard = type === 'keydown'; if (settings.sound) unlock(); }, true);

document.addEventListener('keydown', event => {
  if (modal.open || event.altKey || event.ctrlKey || event.metaKey || !canPlay()) return;
  const button = event.target.closest?.('button, a');
  if (event.key >= '1' && event.key <= String(HAND)) {
    const id = state.players[0].hand[event.key - 1];
    if (id === undefined || event.repeat) return;
    selectCard(id);
    handNode(id).focus({ preventScroll: true });
  } else if (event.key === 'Escape') {
    byId('clear').click();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const step = event.key === 'ArrowLeft' ? -1 : 1, slot = ((selection.slot ?? (step < 0 ? 0 : -1)) + step + SLOTS) % SLOTS;
    selectSlot(slot);
    slotNode(slot).focus({ preventScroll: true });
  } else if (event.key === 'Enter' && !event.repeat && selection.id !== null && selection.slot !== null) {
    // Enter plays the move, unless it is on a button that would do something else.
    const chosen = button?.matches('.selected, .take') || (button?.id === 'hint' && selection.hint);
    if (button && !chosen) return;
    confirm();
  } else return;
  event.preventDefault();
});

paint();
render();
write('match', state);
if (!settings.met) showHelp();
else if (dealOver(state)) showResults();
else queueBot();
