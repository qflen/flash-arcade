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
| M | Sound on/off |
| ← → on the title | Pick a track |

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

## Files

- `physics.ts`: Verlet particles, constraints, polyline collision, wheel grip
- `rig.ts`: the kettle kart and Stickley, controls, crash detection, ragdoll release
- `track.ts`: seeded track generator, tiers, droplets and props
- `render.ts`: backdrop, track, kart, effects, HUD, title and results screens
- `game.ts`: scenes, scoring, saves, audio, test hooks
