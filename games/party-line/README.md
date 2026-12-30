# Party Line

A card game for you and one to four bots. Swap a card into the line and collect everything it links to.

## Rules

- Sixty cards: ranks 1 to 12 in five suits. Three or more players use two copies of each.
- Seven cards lie in the line and everyone holds four. On your turn, play a card into any slot and collect the card
  it replaces. Also collect each card right beside it that shares its suit or is within one rank. The deck fills
  those gaps, then you draw back up to four.
- A deal is six plays each. Cards left in hand don't score. A match is one or two deals, and a different player starts each.
- **Points:** 1 for each card, 1 more for each rank 1 or 12, 4 for every three cards of a suit, 5 for every set of
  all five suits, and 2 for each play that links both neighbors. A card can count toward a trio and a set.
- The highest total wins. Equal totals share the place.

## Files

- `engine.mjs`: the rules, and `intact`, which checks a saved match before it is used. A card is a number from 0 to 119.
- `bot.mjs`: the three skill levels. **Relaxed** and **Tactical** take the move that looks best right now, but
  settle for less some of the time, Relaxed more often. **Expert** also deals the unseen cards at random and plays its
  best seven moves on for two rounds, for up to about 60 ms. They average about 47, 55 and 61 points a deal. Hints
  use Expert. Bots know only what a player could.
- `cards.mjs` and `card.css`: the card faces, drawn as SVG. The box cover and icons use them too.
- `app.mjs`: drawing, card animations, dialogs, keyboard, the turn loop and saves. `runMove` makes and saves a move
  first, then shows it, so closing the page partway through loses nothing.
- `sound.mjs`: the synthesized sounds.
- `style.css`: the table and its layouts. `--fixed` is the height of everything but the cards, so the table always
  fits the window without scrolling. If you change the height of a row, change it there too.
- `assets/back.webp`: the card back. `assets/fonts/`: DM Sans (see `OFL.txt`).

## Saved data

`localStorage` keys `party-line.v1:match` (the match in progress) and `party-line.v1:settings`.

## Test

```sh
node --test tests/party-line.test.mjs
python3 -m http.server 4173 &     # from the repository root
node tests/party-line.browser.cjs   # or one part: tour, match, checks; then a screen size or part of a check’s name
```
