// The three skill levels. Bots know only what a player could: their own hand, the line and everyone's collections.
import { SUITS, SLOTS, HAND, TURNS, POINTS, KINDS, suitOf, rankOf, isEdge, deckSize, banked, shuffle, dealOver } from './engine.mjs';

export const LEVELS = ['Relaxed', 'Tactical', 'Expert'];

const SUIT = Array.from({ length: 2 * KINDS }, (_, id) => suitOf(id));
const RANK = Array.from({ length: 2 * KINDS }, (_, id) => rankOf(id));
const EDGE = Array.from({ length: 2 * KINDS }, (_, id) => Number(isEdge(id)));
const linked = (a, b) => SUIT[a] === SUIT[b] || Math.abs(RANK[a] - RANK[b]) <= 1;

// What a collection is worth with some turns left: its score, plus a share of each trio and set it has started.
const TRIO = [0, .52, 1.52], SET = [0, .36, .85, 1.52, 2.55];
function worth(counts, left) {
  let sets = 99, value = 0;
  for (let s = 0; s < SUITS; s++) {
    const n = counts[s];
    if (n < sets) sets = n;
    value += POINTS.trio * Math.floor(n / 3) + (left ? TRIO[n % 3] : 0);
  }
  let ahead = 0;
  if (left) for (let s = 0; s < SUITS; s++) if (counts[s] > sets) ahead++;
  return value + POINTS.set * sets + SET[ahead];
}

// Every move, best first when `sorted`; otherwise only the best one. `counts` is changed and put back.
function weigh(line, hand, counts, left, sorted) {
  const base = worth(counts, left), all = [];
  let best = null;
  for (const id of hand) for (let slot = 0; slot < SLOTS; slot++) {
    const l = slot > 0 && linked(id, line[slot - 1]), r = slot < SLOTS - 1 && linked(id, line[slot + 1]);
    const old = line[slot];
    let value = 1 + EDGE[old];
    counts[SUIT[old]]++;
    if (l) { counts[SUIT[line[slot - 1]]]++; value += 1 + EDGE[line[slot - 1]]; }
    if (r) { counts[SUIT[line[slot + 1]]]++; value += 1 + EDGE[line[slot + 1]]; }
    if (l && r) value += POINTS.double;
    value += worth(counts, left) - base;
    counts[SUIT[old]]--;
    if (l) counts[SUIT[line[slot - 1]]]--;
    if (r) counts[SUIT[line[slot + 1]]]--;
    if (sorted) all.push({ id, slot, l, r, value });
    else if (!best || value > best.value) best = { id, slot, l, r, value };
  }
  return sorted ? all.sort((a, b) => b.value - a.value) : best;
}

function countsOf(pile) {
  const counts = Array(SUITS).fill(0);
  for (const id of pile) counts[SUIT[id]]++;
  return counts;
}

// Makes a move on a scratch table and returns the points it earned outright.
function apply(table, seat, move) {
  const { line, counts, supply, hands, turns } = table, mine = counts[seat], before = worth(mine, 0);
  let points = 0;
  const take = slot => { const id = line[slot]; mine[SUIT[id]]++; points += 1 + EDGE[id]; };
  take(move.slot);
  if (move.l) take(move.slot - 1);
  if (move.r) take(move.slot + 1);
  if (move.l && move.r) points += POINTS.double;
  line[move.slot] = move.id;
  if (move.l) line[move.slot - 1] = supply.pop();
  if (move.r) line[move.slot + 1] = supply.pop();
  hands[seat].splice(hands[seat].indexOf(move.id), 1);
  if (++turns[seat] < TURNS) hands[seat].push(supply.pop());
  return points + worth(mine, 0) - before;
}

// Deals the unseen cards at random and plays each good move on, everyone taking what looks best.
function lookAhead(state, moves, { rounds, deals, ms }, random) {
  const { active: me, players, line } = state, n = players.length;
  const known = new Set([...line, ...players[me].hand, ...players.flatMap(player => player.pile)]);
  const unseen = Array.from({ length: deckSize(n) }, (_, id) => id).filter(id => !known.has(id));
  const start = players.map(player => countsOf(player.pile)), bank = banked(state);
  const from = players.map((player, seat) => bank[seat] + player.pile.reduce((sum, id) => sum + 1 + EDGE[id], POINTS.double * player.doubles) + worth(start[seat], 0));
  const stop = Math.min(state.step + rounds * n, TURNS * n), until = performance.now() + ms;
  const sums = moves.map(() => 0);
  let done = 0;
  while (done < deals && (done < 8 || performance.now() < until)) {
    const supply = shuffle(unseen.slice(), random);
    const hands = players.map((player, seat) => seat === me ? player.hand.slice() : supply.splice(0, player.hand.length));
    moves.forEach((move, i) => {
      const table = { line: line.slice(), counts: start.map(c => c.slice()), supply: supply.slice(), hands: hands.map(h => h.slice()), turns: players.map(p => p.turns) };
      const score = from.slice();
      score[me] += apply(table, me, move);
      for (let step = state.step + 1; step < stop; step++) {
        const seat = (me + step - state.step) % n;
        score[seat] += apply(table, seat, weigh(table.line, table.hands[seat], table.counts[seat], TURNS - 1 - table.turns[seat]));
      }
      const end = score.map((s, seat) => s + worth(table.counts[seat], TURNS - table.turns[seat]) - worth(table.counts[seat], 0));
      const rivals = end.filter((_, seat) => seat !== me);
      const top = Math.max(...rivals), mean = rivals.reduce((a, b) => a + b, 0) / rivals.length;
      sums[i] += end[me] - (top + mean) / 2;
    });
    done++;
  }
  return moves[sums.indexOf(Math.max(...sums))];
}

// slip: how often a bot settles for less than its best move, and stray: how far down the list it may then go.
// keep, rounds, deals and ms: how many moves Expert plays on, how far, how often, and for how long at most.
const TUNE = [{ slip: .45, stray: .6 }, { slip: .25, stray: .3 }, { keep: 7, rounds: 2, deals: 60, ms: 60 }];

export function choose(state, level = state.options.level, random = Math.random) {
  if (dealOver(state)) throw new Error('The deal is over');
  const player = state.players[state.active], tune = TUNE[level];
  const moves = weigh(state.line, player.hand, countsOf(player.pile), TURNS - 1 - player.turns, true);
  let pick = moves[0];
  if (tune.slip && random() < tune.slip) pick = moves[Math.floor(random() * moves.length * tune.stray)];
  else if (tune.deals) pick = lookAhead(state, moves.slice(0, tune.keep), tune, random);
  return { id: pick.id, slot: pick.slot };
}
