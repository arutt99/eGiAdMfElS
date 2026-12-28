# Dough Buddies

A dough toy with no score and no timer. Mix a batch, then sculpt it into anything.

## How it plays

- **Make Dough**: pour four ingredients, stir, pick up to three colors, knead, and add extras.
- **Free Play**: go straight to the mat with a ball of dough.
- **Tools**: Squish (stretch, poke, paint, slice, ball, move), Roll, Shapes (add, hole, keep), Noodles,
  Stamp, Faces and Extras, each in three sizes. Up to three fingers can squish at once.
- **My Art** keeps what you save. **Starter designs** are six ready-made buddies to change.
- The dough on the mat is kept after every change. **Keep Going** on the title screen carries on with it,
  and starting something new offers to save it first.

## Files

- `clay.mjs`: the dough. Each pixel holds a height and a color, and every tool changes the same relief.
  Tools call `touch` with the area they change, so `update` redraws only that part.
- `light.mjs`: draws the dough with WebGL2: soft light, cast shadows, contact shading, a satin sheen and
  a fine surface tooth. It works at the screen's own sharpness, finer than the dough's grid. Without
  WebGL2, `clay.mjs` shades the dough on the processor instead.
- `app.mjs`: the title, kitchen, studio, dialogs and My Art.
- `sound.mjs`: synthesized sounds. `store.mjs`: saved art.
- `style.css`: layout for phones, tablets and computers. On a phone held sideways the tools move beside
  the dough.
- `assets/`: pictures and Nunito Bold (license in `assets/fonts/OFL.txt`).

## How the dough moves

Dough can't be squeezed smaller, only pushed around. `drag`, `press` and `roll` each work out where the
dough at a pixel came from and how much that patch shrank or grew, and thickness times area stays the
same. So pulling bunches dough up ahead of the finger and thins it behind, a poke raises a rim, and a
rolling pin makes a piece longer. After each push, `relax` lets high ridges sink and steep walls sag. Dough
pulled thinner than its `weak` spots tears. Colors travel with the dough, which is how kneading marbles
them.

`app.mjs` lowers `quality` when frames come slowly, which softens the picture but not the dough.

## Tests

The engine is tested in `tests/dough-buddies.test.mjs`. Browser checks are in
`tests/dough-buddies.browser.cjs` and need the site served from the repository root at port 4173. Pass
check names to run only those, such as `history drafts`.

## Saved data

IndexedDB `dough-buddies-gallery-v1`: `pictures` (thumbnails) and `models` (the dough, plus the dough in
progress under the id `draft`). `localStorage` key `dough-buddies:mute`.
