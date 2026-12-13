# Kettle Rattle

Stickley the stick figure rides a steam-powered kettle kart over endless, procedurally built
tracks. Go as far as you can before gravity, custard or your own enthusiasm ends the run.
Score is distance in metres. Your best distance per track is saved.

*Inspired by the ragdoll obstacle genre; all characters, levels and art are original.*

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Steam ahead (uses steam) |
| ↓ / S | Brake, then reverse |
| ← / A, → / D | Lean back / lean forward (on the ground and in the air) |
| Space / Enter / Z | Steam hop (costs steam, only from the ground) |
| R | Restart the run |
| P / Esc | Pause; Esc while paused or on the results screen goes back to track select |
| M | Sound on/off (or click the doodled speaker) |
| ↑ ↓ on the title | Move through Ride / Tracks / How to / More games |
| ← → on the title | Pick a track (the sticky tabs) |

The mouse works on every menu, the track tabs, the pause options and the results note.

## Mechanics

- **Ragdoll physics.** The kart and Stickley are one Verlet rig (particles and distance
  constraints). When his head touches anything, the kart lands upside down, he lands in a pit
  of goo, or a hard landing throws him out of the seat, every joint lets go and he flops about
  as a ragdoll. His bobble hat flies off. It's slapstick: dizzy stars and X eyes, never gore.
- **Steam.** The dial in the top right is your boiler. Steam drains while you accelerate and
  each hop costs a puff. Grab water drops to top it up. Each landed flip refills 20. If the
  kettle runs dry and stops, the run ends.
- **Procedural tracks.** Every run builds a new track from a seeded generator. It strings
  together hills, valleys, climbs, buried logs, stairs, sugar-cube walls, springs, cliffs and
  goo pits, with a breather after every obstacle. Difficulty rises with distance.
- **Three tracks with unlocks.** *Teacup Meadows* (goal 500 m), *Biscuit Quarry* (goal 600 m)
  and *Thunderpot Peaks* (goal 700 m). Reach a track's goal arch to clear it and unlock the
  next. Every track stays endless after its goal, so there is always a best distance to beat.
- **Saved progress** in `localStorage` (`flash-arcade:kettle-rattle`): unlocked tracks, best
  distance per track, cleared tracks, total flips.

## Look

The whole game is a doodle in the back of a school maths book, as if a 15-year-old drew it in
2009 and then learned Flash. The track is a blue ballpoint line on ruled paper (squared paper
on Biscuit Quarry) that scrolls page by page, with hole punches, a red margin, rubbed-out
earlier attempts, coffee rings and margin doodles. The ground is pencil shading and the goo is
green felt-tip scribble. The kettle is coloured in with streaky orange felt-tip, Stickley is
black felt-tip, and his bobble hat is red. All the lettering uses a hand-built single-stroke
glyph set (`ink.ts`), and every pen (ballpoint, pencil, felt-tip, highlighter) is drawn in
code. There are no fonts or image files.

## Files

- `ink.ts`: the stationery: ballpoint, pencil, felt-tip and highlighter strokes, plus the handwriting glyphs
- `sprites.ts`: cached doodles: the kettle, pram wheels, bobble hat, steam curls, margin doodles and the title scrawl

- `physics.ts`: Verlet particles, constraints, polyline collision, wheel grip
- `rig.ts`: the kettle kart and Stickley, controls, crash detection, ragdoll release
- `track.ts`: seeded track generator, tiers, droplets and props
- `render.ts`: the scrolling page, track, kart, effects, HUD, the exercise-book title and menus, and the sticky-note results
- `game.ts`: scenes, scoring, saves, audio, test hooks
