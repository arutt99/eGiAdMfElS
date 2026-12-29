# Toy Box

A two-player battle of toys for you against Bolt the bot, on eight boards.

## Rules

- Each team shuffles three of each of its eight toys and sets four aside unseen. The first player draws
  three and the second four.
- On your turn, **play** one toy or **draw** two. A hand holds eight.
- A toy goes on a base joined to one of your forts through bases you hold. It can cover your own toys, or a
  rival toy with a lower number. Pip covers anything and anything covers Pip.
- Toy powers: Winnie (1) draws two, Major (2) plays another toy, Blitz (3) knocks out a neighbour, Scout (4)
  lands on any base, Zapp (5) discards a random toy from the rival hand, Nova (6) draws one, Rex (7) is just
  strong. All toy powers come before any base powers. Every power can be skipped.
- Hold every base around a group of medals to earn them. They are yours for good.
- Reach a rival fort, or the board's medal goal, to win. If someone can neither play nor draw, the most
  medals wins and a tie goes to the last player to move.
- Each board has its own twist: Recall, Tailwind, Eruption, Rewind, Twin forts, Pin down, Number gates and
  Power shield. Castaway Keys is lopsided on purpose; the others are the same for both teams.

## Files

- `engine.mjs`: the toys, the boards and the rules. `step` returns a new state and never changes the old one.
- `bot.mjs`: the three skill levels. **Rookie** picks from its three best turns, **Clever** also weighs your
  reply, **Expert** plays each promising move out many times. The bot never looks at your hand or at either
  reserve: `believed` deals those again at random before it thinks. Hints use Expert.
- `bot-worker.mjs`: runs the bot off the main thread. If workers are blocked, the page thinks for itself.
- `app.mjs`: drawing, animations, sound, dialogs, undo and saves.
- `style.css`: portrait puts your fort at the bottom, landscape on the left.
- `assets/`: the toys, forts, team faces, board art and Nunito (see `fonts/OFL.txt`).

## Saved data

`localStorage` key `toy-box.v1`: the game in progress, its journal, one undo and the settings.

## Test

```sh
node --test tests/toy-box.test.mjs
python3 -m http.server 4173 &   # from the repository root
node tests/toy-box.browser.cjs  # or just one part: tour, match, checks
```
