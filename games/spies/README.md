# Spies

A trick-taking card game for you and one to four bots, played by the rules of *No Loose Ends*.

## Rules

- Four suits are numbered 1 to 15, or 1 to 12 with two or three players. Blue is trump. Two players get 15 cards
  each, three get 16, four get 15 and five get 12. The rest stay hidden.
- **Bid:** take turns placing a card from your hand face up, or passing. Each card is a promise to win one trick that
  fits it. The most you can bid is eight minus the number of players. Passing ends your bidding, and the last player
  to pass leads. Passing with no cards down is a **zero bid**.
- **Play:** follow the suit led if you can. The highest blue wins, or the highest card of the suit led if there is no
  blue. The winner leads next.
- **Cover:** the winner covers one open bid that shares the winning card's number, the winning card's suit or the suit
  led. If none fits, it is an extra trick. The round ends after the trick that empties someone's hand.
- **Score:** 2 for each covered bid, −1 for each open bid and extra trick, and 5 more for a perfect round. A zero bid
  that wins no tricks scores 10. In that round mistakes cost everyone 2 and nobody gets the perfect bonus.
- Everyone starts with 5 points. The most after three rounds wins, then the better last round. Anyone still level
  shares the win.

Three optional rules can be turned on in the menu:

- **Double-cross:** the first player to pass may take back every bid and go for zero.
- **Escapes:** four black cards that can be played at any time and can't be bid. One wins only if everybody plays one.
- **Simple score:** 4 points for no mistakes, 2 for one, and −1 each for two or more.

## Files

- `engine.mjs`: the rules. A card is one number, its suit times 16 plus its rank. `pack` saves the deals and moves, and
  `unpack` plays them again to check a save before it is used. `view` is everything one player may know.
- `bot.mjs`: the three skill levels. **Casual** judges its hand loosely. **Smart** plans its bids and tries a few deals
  of the unseen cards. **Expert** plays many such deals to the end of the round for its bids and its plays, for up to
  60 ms a turn. Bots see only what `view` gives them.
- `cards.mjs`: the card faces and back, drawn as SVG, and the portraits. The box cover and icons use the faces too.
- `app.mjs`: drawing, card animations, sound, dialogs, the turn loop and saves. `fit` sizes the hand and the trick to
  the space. `travel` moves cards between the hand, the table and the other players, and `gather` turns a won trick
  over onto the bid it covers.
- `motion.mjs`: where a card sits on the screen, tilt included, so it can move without jumping.
- `style.css`: the table and its layouts.
- `assets/agents.webp`: the portraits. `assets/table.svg`: the table top. `assets/fonts/`: DM Sans and Space Grotesk
  (see `OFL.txt`).

## Saved data

`localStorage` keys `spies.v1:match` (the game in progress) and `spies.v1:settings`.

## Test

```sh
node --test tests/spies.test.mjs
python3 -m http.server 4173 &   # from the repository root
node tests/spies.browser.cjs   # or one part: tour, crowded, match, checks; then a screen size or part of a check's name
```
