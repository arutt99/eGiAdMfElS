# Pirates

A complete card game for one human and Captain Rook. The table always fits one screen without scrolling, in either orientation: the haul sits on a sea-chart table with the draw and discard piles beside it, and both banks are fanned out as hands. Each drawn card joins the right of a single row at a fixed size, and a long haul tucks into a tighter splay instead of shrinking or wrapping. Served as static files at `games/pirates/`; no build step, account, API, externally hosted assets, or server is required. The root game shelf links here.

## Play

Draw different suits, resolve every ability, and collect before repeating a suit. The highest card of each suit in your bank scores. The game ends after the turn that draws the last card. Ties use total banked cards, then a shared victory.

The base deck has 60 cards: six cards in each of ten suits. Mermaids run from 4 to 9; other suits run from 2 to 7. The lowest of each suit starts in a shuffled discard pile. Both banks begin empty and the starting player is random.

All ten abilities are implemented, including mandatory bank choices, chained abilities, Anchor protection, Key and Chest bonuses, Oracle reveals, and the Kraken counting cards from every source. Hook, Sword and Cannon choices are made by tapping one of the cards on offer. Hook and Sword cards can also be dragged anywhere onto the table, and a Cannon fires on any long swipe to the right, or onto the rail down the right edge. The deck itself is tapped to draw, and a finished turn hands the table to the next captain on its own. Oracle reveals only the next card. Protected Key and Chest cards collected via Anchor also earn the bonus. Bonus cards enter the bank directly without triggering abilities. The built-in guide explains every suit and edge case.

## Variants

Two optional variants are toggled on the title screen before a new voyage and are stored under `pirates.variants`. Either can be played alone or together; the guide grows to cover whatever is switched on.

**Traits** deal two trait cards to each captain. You keep one from a draft screen, Rook keeps one of its own, and both stay revealed and always active for the whole voyage. All seventeen traits are implemented: Golden Scales, Casanova, Plunderer, Treasure Hunter, Navigator, Master Gunner, Scavenger, Mystic, Swordsman, Miser, Captain's Hook, Safe Harbor, Fisherman, Beastmaster, Misfire, Parry and Davy Jones' Locker. A trait can change who a choice targets, so the highlighted hand follows the rule: Misfire turns a Cannon back on the drawer's own bank, and Captain's Hook asks for a second card once the first has fully resolved. The card that causes a bust is never kept, whatever is protecting the rest of the haul.

**Mermaid** removes the Mermaid 8 and 9, adds the Mermaid 2 and 3, and gives the suit an ability: a Mermaid entering play replays an earlier card from the haul. The chosen card moves to the right of the Mermaid and its ability fires again, so replaying an Anchor protects everything now to its left. The eighteenth trait, Siren, joins the pool with this variant, and Casanova switches to its Mermaid-variant wording. Both bank the selected card before its ability can fire; when both are in play the Siren takes it first, and a banked Anchor leaves its existing cover intact. Mermaid choices are made by tapping a card in the haul rather than dragging.

The bot follows the same action reducer as the human. It evaluates scoring gains, Cannon damage, safe ability targets, protection, bonuses, and how far it trails near the end. Its draw estimates use public card-counting information. Hidden draw order never affects its choice; Oracle permits looking at the next card.

## Files

- `engine.mjs`: rules, variants, traits, legal actions, scoring, bot decisions, save validation.
- `app.mjs`: touch interface, dialogs, automatic saves, bot pacing. `animate()` compares where each card was with where it is now, so any rule that moves a card is animated without extra code.
- `fx.mjs`: synthesized sound effects and the motion helpers. Purely decorative: muting, `prefers-reduced-motion`, or cutting an animation short never changes play.
- `icons.mjs`, `style.css`: suit and control icons, and all styling. Card sizes derive from one `--card-w` property.
- `assets/pirate-table.webp`: the original painting, also used by the game shelf. `planks.webp`, `captain-*.webp` and `avatar-*.webp` are cut from it; see `assets/ARTWORK.md`.
- `assets/fonts/`: Pirata One, Alegreya SC and Alegreya Sans, under the SIL Open Font License (`OFL.txt`).
- `assets/cards/`: ten reusable suit illustrations plus the illustrated deck back; see `assets/ARTWORK.md` for the art direction and generation details.
- `manifest.webmanifest`, `icon.svg`, `icon-*.png`: home-screen metadata and icons.

Sound can be muted from the top bar or the menu; the choice is stored under `pirates.sound`.

Progress is stored under `pirates.v1` in local storage after each move, tagged with the variants it was dealt with. Resume restores pending choices, drafted traits and bot turns. Saves from before the variants landed are rejected by `validSave` and simply start a fresh voyage. If storage is unavailable, the game remains playable and explains that the tab must stay open. A new voyage requires confirmation while a game is in progress.

## Run locally

From the repository root:

```sh
python -m http.server 4173
```

Open `http://localhost:4173/games/pirates/`.

## Verification

```sh
node --test tests/pirates.test.mjs
node tests/pirates.browser.cjs
```

The engine tests cover setup, all abilities, forced busts, chains, final turns, scoring, ties, save validation, hidden-information boundaries, every trait and the Mermaid ability, and 700 seeded complete matches — 500 on the base rules and 200 with both variants — with card conservation checked after every move.

The browser suite requires Playwright and Chromium. Set `PLAYWRIGHT_MODULE` to an existing Playwright package directory and `CHROMIUM_PATH` to an existing Chromium executable if they are not installed in their default locations. Optionally set `PIRATES_URL` to a deployed URL. It runs independent sessions in parallel: two complete games through the visible controls (base rules on a phone, both variants on a desktop), save/resume, dialogs, restarts, sound, the variant toggles, the trait draft, a Mermaid replay, keyboard-only play with reduced motion, unavailable storage, and a check that the table fits without scrolling at twelve sizes from 320x568 to 1920x1080. Screenshots are written to the ignored `tmp/pirates-qa/` directory.

GitHub Pages serves the repository root from `main`. Publish these static files together; all asset links are relative and work under the repository subpath.
