// The rules. A card is a number from 0 to 119: sixty different cards, then a second copy of each.
export const SUITS = 5, RANKS = 12, SLOTS = 7, HAND = 4, TURNS = 6;
export const POINTS = { trio: 4, set: 5, double: 2 };
export const KINDS = SUITS * RANKS;
const LOG = 15;

export const suitOf = id => Math.floor(id % KINDS / RANKS);
export const rankOf = id => id % RANKS + 1;
export const isEdge = id => rankOf(id) === 1 || rankOf(id) === RANKS;
export const deckSize = players => players === 2 ? KINDS : KINDS * 2;

export function shuffle(items, random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// `completed` holds the scores of the deals before this one. Everyone starts in turn.
export function newDeal(options, index = 0, completed = [], random = Math.random) {
  const deck = shuffle(Array.from({ length: deckSize(options.players) }, (_, i) => i), random);
  return {
    version: 1,
    options: { players: options.players, deals: options.deals, level: options.level },
    index,
    completed: [...completed],
    line: deck.splice(0, SLOTS),
    players: Array.from({ length: options.players }, () => ({ hand: deck.splice(0, HAND), pile: [], doubles: 0, turns: 0 })),
    deck,
    active: index % options.players,
    step: 0,
    history: [],
  };
}

export const linked = (a, b) => suitOf(a) === suitOf(b) || Math.abs(rankOf(a) - rankOf(b)) <= 1;

// What playing a card into a slot collects: the card it replaces, then each neighbor it links to.
export function outcome(line, played, slot) {
  const neighbors = [slot - 1, slot + 1].filter(i => i >= 0 && i < line.length && linked(played, line[i]));
  return { neighbors, captured: [line[slot], ...neighbors.map(i => line[i])], double: neighbors.length === 2 };
}

export function tally(counts, ends, doubles) {
  const size = counts.reduce((sum, n) => sum + n, 0);
  const trios = counts.reduce((sum, n) => sum + Math.floor(n / 3), 0);
  const sets = Math.min(...counts);
  return { counts, size, ends, doubles, trios, sets, score: size + ends + POINTS.trio * trios + POINTS.set * sets + POINTS.double * doubles };
}

export function scoreOf({ pile, doubles }) {
  const counts = Array(SUITS).fill(0);
  for (const id of pile) counts[suitOf(id)]++;
  return tally(counts, pile.filter(isEdge).length, doubles);
}

// The score after one more play.
export const scoreWith = (player, { captured, double }) => scoreOf({ pile: [...player.pile, ...captured], doubles: player.doubles + Number(double) });

export const dealOver = state => state.step === TURNS * state.players.length;
export const matchOver = state => dealOver(state) && state.index + 1 === state.options.deals;
// Points from finished deals. A deal counts here as soon as its last card is played.
export const banked = state => state.players.map((_, seat) => state.completed.reduce((sum, deal) => sum + deal[seat].score, 0));

export function standings(state) {
  const totals = banked(state);
  return totals.map((total, seat) => ({ seat, total, place: 1 + totals.filter(other => other > total).length }))
    .sort((a, b) => b.total - a.total || a.seat - b.seat);
}

export function play(state, id, slot) {
  const seat = state.active, player = state.players[seat], at = player.hand.indexOf(id);
  if (dealOver(state) || at < 0 || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS) throw new Error('Illegal move');

  const result = outcome(state.line, id, slot), before = scoreOf(player).score;
  player.hand.splice(at, 1);
  player.pile.push(...result.captured);
  if (result.double) player.doubles++;
  player.turns++;
  state.step++;
  state.line[slot] = id;
  const refills = result.neighbors.map(index => ({ index, id: state.line[index] = state.deck.shift() }));
  const drawn = player.turns < TURNS ? state.deck.shift() : null;
  if (drawn !== null) player.hand.splice(at, 0, drawn);

  const points = scoreOf(player).score - before;
  state.history.unshift({ seat, played: id, slot, taken: result.captured.length, double: result.double, points });
  state.history.length = Math.min(state.history.length, LOG);
  state.active = (seat + 1) % state.players.length;
  if (dealOver(state)) state.completed.push(state.players.map(scoreOf));
  return { ...result, seat, played: id, slot, drawn, refills, points };
}

// Checks a saved match before it is used.
export function intact(state) {
  try {
    const { options, players, deck, line, history, completed, index, step, active } = state, n = options.players;
    const int = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
    const size = deckSize(n), over = step === TURNS * n;
    const cards = [...line, ...deck, ...players.flatMap(player => [...player.hand, ...player.pile])];
    return state.version === 1 && int(n, 2, 5) && int(options.deals, 1, 2) && int(options.level, 0, 2) &&
      int(index, 0, options.deals - 1) && int(step, 0, TURNS * n) && active === (step + index) % n &&
      players.length === n && line.length === SLOTS &&
      cards.length === size && new Set(cards).size === size && cards.every(id => int(id, 0, size - 1)) &&
      players.every((player, seat) => {
        const order = (seat - index % n + n) % n, turns = Math.floor(step / n) + Number(order < step % n);
        return player.turns === turns && player.hand.length === HAND - Number(turns === TURNS) &&
          int(player.doubles, 0, turns) && int(player.pile.length, turns + 2 * player.doubles, 3 * turns);
      }) &&
      history.length === Math.min(step, LOG) && history.every(entry =>
        int(entry.seat, 0, n - 1) && int(entry.played, 0, size - 1) && int(entry.slot, 0, SLOTS - 1) &&
        int(entry.taken, 1, 3) && int(entry.points, 1, 99) && typeof entry.double === 'boolean') &&
      completed.length === index + Number(over) && completed.every(deal => deal.length === n && deal.every(entry =>
        entry.counts.length === SUITS && entry.counts.every(count => int(count, 0, 3 * TURNS)) &&
        int(entry.ends, 0, entry.size) && int(entry.doubles, 0, TURNS) &&
        JSON.stringify(entry) === JSON.stringify(tally(entry.counts, entry.ends, entry.doubles))));
  } catch { return false; }
}
