# Reversi

A card game for you and one to four bots. Every card has two values, and your hand never changes order.

## Rules

- Every pair of different values from 1 to 10 appears on one card, 45 in all. Five players use every card and get
  9 each. Three play without the 10s and get 12 each. Two or four play without the 9/10 and get 11 each.
- Only a card's upright value counts. Before the first turn you may flip your whole hand over, all at once.
  After that the cards stay in order.
- **Play** one card, or neighbors that match or run up or down by one. It must beat the set on the table: more
  cards win, then a match over a run, then the higher lowest value. You capture the cards you beat.
- **Take** a card from either end of the set. Use either value and put it anywhere in your hand. The set's owner
  earns a chip. If that empties the table, the next player can lead anything.
- **Take + Play** does both in one turn, once each round.
- The round ends when someone plays their last card, or when everyone else takes in a row after a play.
- Captured cards and chips are worth one point each. Cards left in hand cost one each, except for the player whose
  set held the table. There is one round per player, everyone starts once, and the highest total wins.
- **Two players:** each starts a round with three chips. A take costs one and you go again; your rival earns nothing.
  There is no Take + Play. The round also ends when a player can neither play nor take. Round two uses the 22 cards
  left over from round one.

## Files

- `engine.mjs`: the rules, and `intact`, which checks a saved game before it is used. A card is one number, its
  upright value times 16 plus its other value.
- `bot.mjs`: the three skill levels. **Casual** and **Smart** weigh up the hand each move leaves, with more or less
  guesswork. **Expert** also deals the unseen cards at random and plays its best moves on to the end of the round, for
  up to 60 ms a turn. With two players it looks a few turns ahead instead. Bots know only what a player could.
- `cards.mjs`: the card faces, card back and player portraits, drawn as SVG. The box cover and icons use the faces too.
- `app.mjs`: drawing, card animations, sound, dialogs, the turn loop and saves. `fit` sizes the
  overlapping hand and set to the space, and keeps a readable strip of every card in view.
- `motion.mjs`: where a card sits on the screen, tilt included, so it can move between your hand, the tray and the other
  players without jumping. `travel` in `app.mjs` uses it for every move, and
  `sweep` for captured cards on their way to a score pile.
- `style.css`: the table and its layouts. Wide screens list the players down the side and run the hand off the bottom
  edge; tall ones stack them. The set lies on a tray that leans away from you.
- `assets/table.svg`: the table top. `assets/fonts/`: DM Sans and Space Grotesk (see `OFL.txt`).

## Saved data

`localStorage` keys `reversi.v1:match` (the game in progress) and `reversi.v1:settings`.

## Test

```sh
node --test tests/reversi.test.mjs
python3 -m http.server 4173 &   # from the repository root
node tests/reversi.browser.cjs   # or one part: tour, crowded, match, checks; then a screen size or part of a check's name
```
