# The Neighborhood

A flip-and-write town builder: number the houses on three streets, fence them into estates and claim
the city plans. Solo, against one to five bots, or pass and play for two to six. Served as static files
at `games/neighborhood/`; no build step, account or server. It is played in landscape only: held upright, the page
asks to be turned.

## Rules

- Three cards are on offer, each with a house number and an action. **Solo**: take the number from one
  card and the action from another; the third goes to the council or your rival. **Vs. bots, pass & play**:
  everyone picks one whole card from the same three.
- Numbers must increase from left to right on each street. Gaps are fine.
- Actions (all optional): **Fence** between two homes, plant a **Park** on the street, fill a **Pool** site,
  hire a **Worker** to shift the number by up to two, **Extend** a number into the lot next door,
  **Upgrade** the price of an estate size.
- A fenced group of one to six finished homes is an estate and scores its size's current price.
- Three **city plans** ask for sets of estates (or, in Mixed and Advanced, special goals). The first to
  claim a plan gets the higher reward.
- If none of the numbers fit, take a permit refusal. The game ends after the round in which someone fills
  every lot, claims all three plans or takes a third refusal. Completed estates of 1–6 homes break ties.
- **Mixed** and **Advanced** plans add roundabouts, which restart a street's numbering for a penalty.

### The sheet never changes

Every new game uses the same printed sheet (`Classic` in `engine.mjs`), checked against a picture of the real one. Pool sites and park
tracks are part of the print, so never shuffle them or offer a choice of sheet:

| Street | Lots | Pools on lots | Park track |
| --- | --- | --- | --- |
| Top | 10 | 3, 7, 8 | 0, 2, 4, 10 |
| Middle | 11 | 1, 4, 8 | 0, 2, 4, 6, 14 |
| Bottom | 12 | 2, 7, 11 | 0, 2, 4, 6, 8, 18 |

`Blueprint`, a second sheet with its own streets, can no longer be chosen. It remains only so that games saved on it can be finished.

### Checked against the rulebook

The game follows the newest rules: 63 construction cards and city plans A, B and C. The older edition has 81 cards and plans n°1 to
n°3 with other sizes and rewards, so don't correct the deck or the plans from pictures or pages about that one.

The rules, both score sheets, the card counts and every worked example in the rulebook are covered by the
`rulebook` tests. The rulebook does not print these, so they are not confirmed: which number shares a card with
which action, the rewards of the advanced plans, 12 of the 21 standard plans, and the solo rivals at levels 2, 3 and 5.

Solo has a personal-best mode and five rivals, who collect your leftover cards and race you for plans.

## Files

- `engine.mjs`: rules, scoring, rivals, bots and save validation. Pure functions over a JSON-safe state;
  a turn is a `draft()` changed by `step()` and finished by `commit()`.
- `app.mjs`: screens, dialogs, input, undo, saves. Each move rebuilds the screen; `changes()` works
  out what is new so only that animates and sounds.
- `art.mjs`: what sits on the printed board: houses with their numbers, back yards, roundabout tokens, the score pad's
  symbols and the pen. A lot's house and garden follow from its street and lot, so they never change.
- `fx.mjs`: synthesized sound (the pen included), haptics, banners, floaters, count-ups and confetti (adapted from Slap's).
- `style.css`: landscape phones, tablets and desktop. The player's sheet is on the left; the plans, the turn and its
  buttons are on the right. `#rotate` in `index.html` covers the page in portrait.
- `tools/paint.cjs`: paints the board's artwork (`lawn`, `belt`, `houses`, `yards`, `cars`, `paper`, `torn` and `table`)
  into `assets/`. Only needed to change the art: `node games/neighborhood/tools/paint.cjs`, with Playwright.
- `assets/`: those pictures, `title.webp` (the cover painting), the six action pictures in one sheet, and DM Sans, Jost,
  Fraunces and Caveat Brush (SIL Open Font License, `assets/fonts/OFL.txt`).

### The side panel

The board comes first, so the panel takes about a quarter of the width. The city plans fold to one line of chips (letter,
estate sizes with finished ones highlighted and circled, `+` for an extra condition, or progress on a track). On large screens they start
open and the choice is kept in `data.foldPlans`; on phones they open over the turn and fold away with the next move.
Under the cards, "Next round's actions" shows what each draw pile will bring. It is information, not a choice.

Everything beside the board is made of the board's own parts, so the two read as one printed game: the pad's paper (`--sheet`),
hexagon plan letters, slate house tags (`--roof`), scalloped values and the pen for whatever the player has done. Cards are
stapled sheets of that paper with a printed number, a flat emblem in the action's color and the action on a street sign, and buttons
are flat enamel signs. Dialogs use the same set. An action keeps one color and one emblem everywhere (`emblem()` in `art.mjs`, the same
subjects as the pad's symbols); the paintings in `actions.webp` are only for scenery: the turn panel, the tips and the pass screen.
Plans show both rewards where there is room, and their dialog draws each estate as a fenced row of roofs.
Avoid plain white boxes, large corner radii and raised, glossy buttons.

### The board

It should look like a printed flip-and-write sheet on a table: an aerial map of three streets (`map()` in `app.mjs`) with
the score pad (`pad()`) on torn paper below. Everything the player adds is ink (`--pen`): numbers on roofs, fences down the
dotted lines, circled pools, and score tracks where passed values are crossed off and the one that counts is circled.
Finished estates get a highlighter wash and a tag on the road. Blueprint is the same art printed in blue.

After a move, `ink()` compares the marks on the board with those before it and draws only the new ones, one stroke after
another with a pen sound each: the map, then the pad, then the total. A new move or an undo calls off what is left. With
reduced motion the marks simply appear. Marks that follow from a move are always made for the player; where there is a
choice (raise an estate size, hire a worker, take a refusal, claim a ready plan) that spot on the pad is a button, and
the turn panel has the same one for keyboards and small screens.

Lots are equally wide on every street of a map. Inside a street, heights are shares of that street's own height (`cqh`),
and inside the pad of the pad's height, so both work on a phone, on a desktop, in the enlarged view and on the score sheet.

## Bots

A bot tries the best few lots for every card on a copy of its board, plays out the action and keeps the
result with the best `position()`. Easy ignores the city plans and is erratic; Standard plays for plans;
Expert also weighs how well its empty lots can still be filled (`outlook()`). Bots see only the public
cards. Average scores at a mixed table are about 65, 72 and 90.

## Saved data

`localStorage` key `neighborhood.v1` holds the game in progress with its undo steps, the record book, the
last setup and the sound switch. It is written after every move. A saved game that fails `validSave` is
dropped; records are kept.

## Test

```sh
node --test tests/neighborhood.test.mjs
python -m http.server 4173 &
node tests/neighborhood.browser.cjs
```

The browser suite needs Playwright. `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` and `NEIGHBORHOOD_URL` override
the defaults, session names as arguments run only those (`layouts`, `solo`…), and screenshots go to the ignored `tmp/neighborhood-qa/`.
