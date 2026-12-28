# I'm Out!

A card-shedding game for you and one to five bots.

## Rules

- 56 cards: eight each of 1 to 6, and eight raccoons worth 10. Everyone starts a round with six.
- On your turn, do one thing: **play** a card, **draw** a card, or say **I'm out!**
- A card can go on the same number or on the one before it in the loop 1 to 6, raccoon, 1.
- The raccoon card shows only its picture. The rules and score sheets say it is worth 10.
- Saying I'm out! ends your round, and you score the cards you still hold. The last player left can
  keep playing but can't draw.
- The round ends when someone plays their last card or everyone is out. Each different number in a
  hand counts once.
- Empty your hand to return one marker, worth 10 points or 1.
- When anyone reaches 40 points, the lowest score wins. Ties share the win.

## Files

- `engine.mjs`: the rules and the bots. Tested in `tests/im-out.test.mjs`.
- `app.mjs`: rendering, card animations, sound, the turn loop, the sheets and saves. A move is drawn in
  two steps: `act` renders the new table with the moving card hidden, then `fly` carries it there. Bot
  speed sets the pace. With Animations off, cards don't fly but bots still pause between moves.
- `style.css`: layout for phones, tablets and computers, in portrait and landscape. Bots sit clockwise
  from your left, each with a fan of card backs.
- `assets/cards.webp`: the nine animals in a 3 by 3 grid, used for cards and portraits. The icons are
  cropped from its raccoon.

Browser checks are in `tests/im-out.browser.cjs`. They need the site served from the repository root
at port 4173.

## Saved data

`localStorage` key `imout-card-table-v1`: settings and the game in progress.
