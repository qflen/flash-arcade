# Tint & Tilt

A colour-mixing tilt puzzle in 30 levels. You never move a piece directly: you tilt the whole
tray, and every jelly blob slides until something stops it. Fill every ring with a blob of the
ring's colour, all at the same time.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Tilt the tray |
| U, Z or Backspace | Undo one tilt |
| R | Restart the level |
| H | Hint: shows the next tilt of a shortest solution (caps that clear at 2 stars) |
| Esc | Level list |
| Space / Enter | Confirm, next level |
| M | Sound on / off |

The title menu (PLAY, HOW TO, CREDITS, MORE GAMES) works with Up/Down and Enter or a click; MORE GAMES
goes back to the arcade. Click SOUND: ON in the corner to mute.

On touch screens, swipe on the tray to tilt and tap the buttons under it.

## The twist: blobs mix paint when they collide

Most tilt and sliding-block puzzles move pieces that keep their identity. In Tint & Tilt the
collision itself is the mechanic: when a sliding blob runs into a blob of a different primary
colour, the two fuse into one blob of the mixed colour.

- red + yellow = orange, yellow + blue = green, red + blue = purple
- mixing in a primary the blend already contains, or all three primaries, curdles into **mud**,
  which never mixes again and fills no ring
- equal colours, grey **stones** and mud just bump and stop

Because every tilt moves everything, the puzzle is about *order*: which blob arrives first, what
it hits, and whether you can keep a red away from the yellow that would ruin it while still
getting a second red into the purple ring. Mixing also destroys blobs (two become one), so the
count you start with is a budget.

Later chapters add two pieces that interact with colour changes:

- **Pits** swallow the first blob that slides in and become solid floor. Sacrificing a stone (or
  a spare blob) builds a bridge.
- **Colour gates** let only blobs of exactly their colour through and stop everything else.
  A blob that changes colour changes which gates it can pass, so some gates (green, orange,
  purple) can only be crossed by mixing first.

The game watches your position with an incremental solver spread over frames: as soon as no
sequence of tilts can finish the canvas any more, it tells you ("Smudged!") instead of letting
you flail. The same solver powers the hint.

## Levels and stars

30 levels in five chapters: tilting basics, mixing, mixing with mud risk, pits, gates, and a
finale combining all of them. Every level shows its *par*, the shortest possible solution. Clear
at par for 3 stars, within par + max(2, par/2) for 2, otherwise 1. Progress, stars and best move
counts are saved in localStorage (`flash-arcade:tint-and-tilt`). Clearing level 30 opens the
gallery-complete screen.

Levels were built with a breadth-first solver (`logic.ts`): candidate layouts were generated,
scored by solution length and by how many reachable positions are dead ends, then picked by hand
for a difficulty ramp. `tests/tint-and-tilt.spec.ts` re-solves all 30 levels, checks every par
is the true optimum, and plays the whole game through by keyboard in the browser.

## Look

2x pixel art in the manner of a small 2009 pixel studio: everything is drawn on a 400x300 back buffer at
integer coordinates and scaled up with smoothing off. One ink outline colour and a fixed 24-colour palette
(`pal.ts`); shading is ramps and 2x2 ordered dithering, never gradients. The world is an art-school
storeroom at night: the tray is an enamel tray with a wooden rim, walls are stacked wooden blocks, stones
are pebbles from the brush jar, and the level select is 30 paint tins on three shelves.

Blobs are hand-authored 16x16 string maps (idle x2, squash, stretch both ways, fuse x2) with eyes drawn on
top so they can glance at neighbours, blink, grin on their ring, or sulk as mud (mud gets a fly). For
colour-blind players every paint carries a mark: red a triangle, yellow a diamond, blue a square, and a
blend wears both of its parents' marks; rings and gates show the same marks.

## Files

- `logic.ts`: pure rules (tilt, mixing, pits, gates) and the solver, shared with the tests
- `levels.ts`: the 30 level maps and pars
- `game.ts`: input, sound, scenes, saves and scene drawing
- `pal.ts`: palette and pixel helpers; `font.ts`: the hand-made 5x7 and 3x5 pixel fonts
- `sprites.ts`: blob, pebble, fly and star sprites; `world.ts`: room props, tray tiles, buttons, logo

Inspired by the match-3 / sliding-block puzzle genre; all characters, levels and art are original.
