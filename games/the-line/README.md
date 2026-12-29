# The Line

A card-shedding game for you and two to five bots.

## Rules

- 62 cards numbered 1 to 13. There are two 1s, three 2s and so on up to eight 7s, then back down to two 13s.
  The diamonds on a card show how many copies exist.
- Three players get 12 cards each, four get 11, five get 10 and six get 9. The rest stay out of play.
- A line starts with any number of identical cards. After that, **play** at either end: at or below the lowest
  number, or at or above the highest, with at least as many cards as that end holds. A lone stack is both ends.
- Or **pass**: take one card from any stack and sit out until the line clears. If you can't play, you must pass.
- When one player is left in, the line is discarded, everyone returns and that player leads. If a pickup
  empties the line sooner, the next player still in starts it again.
- The first to play their last card wins at once.

## Files

- `engine.mjs`: the rules, and `intact`, which checks a saved game before it is used.
- `bot.mjs`: the three skill levels. **Easy** often plays at random. **Smart** and **Expert** deal the unseen
  cards at random and play each move out, Expert more often and further ahead. They know only what a player
  could: their own hand, the discards, hand sizes and cards taken from the line. Hints use Expert.
- `app.mjs`: drawing, card animations, sound, dialogs, the turn loop and saves. `layoutLine` and `layoutHand`
  size the cards to the space, so a long line or a big hand still fits a small phone.
- `style.css`: layout for phones, tablets and computers, in portrait and landscape.
- `assets/cards.webp`: the card scenes in a 4 by 4 grid. The first 13 are used.
- `assets/faces.webp`: Ember, Pip, Bruno, Scout, Clover and you, in a 3 by 2 grid.
- `assets/lake.webp`: the background. `assets/fonts/`: Fraunces and Nunito (see `OFL.txt`).

## Saved data

`localStorage` keys `the-line.v1:current` (the game in progress), `the-line.v1:opts` (settings) and
`the-line.v1:stats` (your record).

## Test

```sh
node --test tests/the-line.test.mjs
python3 -m http.server 4173 &   # from the repository root
node tests/the-line.browser.cjs  # or just one part: tour, crowded, match, checks
```
