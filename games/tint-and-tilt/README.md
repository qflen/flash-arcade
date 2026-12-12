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

On touch screens, swipe on the tray to tilt and tap the buttons under it. H on the title screen
(or the ? button) opens How to Play.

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

## Look

Flash-era cartoon restyle, drawn with the shared kit (`flash-art.ts`, a per-game copy) plus the
game's own sprites in `art.ts`. Everything is canvas paths; no images or fonts.

- **Colour:** ink `#1e1030`, studio wall `#8edcec` with lighter stripes, wood `#e0954a`, canvas
  cream `#fff3cf`; paints red `#ff4f5e`, yellow `#ffd12e`, blue `#3d86ff` and their blends.
- **Type:** bubble letters (`letters()`) for the logo and headings, `hudText()` for numbers and labels.
- **World:** a painter's studio. The tray is a wooden frame with raised wooden walls on a cream
  canvas floor; pits are holes punched in the canvas (filled ones get a cork plug); colour gates
  are painted bars with a badge; rings are painted on the canvas.
- **Colour-blind marks:** every paint has a shape as well as a hue. Red blobs wear a spike, yellow
  a ball antenna, blue a drop. A blend wears both parents' marks (orange = spike + ball, green =
  ball + drop, purple = spike + drop), so the blob itself spells out the recipe. Rings, gates and
  the recipe card show the same marks. Mud is a melting blob in a puddle, stones are sleepy rocks.

```
title screen, 800 x 600; the portal crops the centre 600 x 600 square (x 100-700)
+--------+---------------------------+--------+
| stars  |     TINT &                | sound  |
|        |     TILT     (logo)       |        |
|        |                           | (PLAY) |
|        |     big purple blob       |  (?)   |
| red    |     (hero, face centred)  |        |
| blue   |                           |        |
+--------+---------------------------+--------+
```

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

## Files

- `logic.ts`: pure rules (tilt, mixing, pits, gates) and the solver, shared with the tests
- `levels.ts`: the 30 level maps and pars
- `game.ts`: rendering, input, sound, scenes and saves
- `art.ts`: blobs, marks, rings, key caps, coins, signs (built on the kit)
- `flash-art.ts`: copy of the crew's Flash-era drawing kit

Inspired by the match-3 / sliding-block puzzle genre; all characters, levels and art are original.
