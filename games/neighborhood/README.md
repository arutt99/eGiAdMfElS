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
  **Blueprint** is a second set of streets with its own prices, tracks, penalties and worker awards (9, 3, 0).

### Checked against the rulebook

The rules, both score sheets, the card counts and every worked example in the rulebook are covered by the
`rulebook` tests. The rulebook does not print these, so they are not confirmed: which number shares a card with
which action, the rewards of the advanced plans, 12 of the 21 standard plans, and the solo rivals at levels 2, 3 and 5.

Solo has a personal-best mode and five rivals, who collect your leftover cards and race you for plans.

## Files

- `engine.mjs`: rules, scoring, rivals, bots and save validation. Pure functions over a JSON-safe state;
  a turn is a `draft()` changed by `step()` and finished by `commit()`.
- `app.mjs`: screens, dialogs, input, undo, saves. Each move rebuilds the screen; `changes()` works
  out what is new so only that animates and sounds.
- `art.mjs`: the drawings on a street (five house designs, lots, pools, roundabouts, cars) as SVG symbols, colored by
  custom properties. A house's design and paint follow from its street and lot, so they never change.
- `fx.mjs`: synthesized sound, haptics, banners, floaters, count-ups and confetti (adapted from Slap's).
- `style.css`: landscape phones, tablets and desktop. The streets and the score line are on the left; the plans, the
  turn and its buttons are on the right. `#rotate` in `index.html` covers the page in portrait.
- `assets/`: `title.webp` (the cover painting, widened to landscape), `sky-*.webp` (its hills and palms as repeating
  backdrops: day, gold and sunset for Classic, night for Blueprint), `tree.webp` (one per park built), `grain.webp`
  (paper texture), the six action pictures in one sheet, and DM Sans, Jost and Fraunces (SIL Open Font License,
  `assets/fonts/OFL.txt`).

Inside a street every height is a share of that street's own height (`cqh` in `style.css`), so the same scene works on
a phone, on a desktop, in the enlarged view and in the small boards on the score sheet.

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
