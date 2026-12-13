# Ember Errand

The Frostwood has gone cold. Carry the last warm ember, a small coal with a face and a lot of
nerve, into 25 frozen stone braziers. You never touch the ember directly: you cut the cords
it hangs from and shatter the ice it rests on, and let gravity, springy fungus and warm steam
do the rest.

Inspired by the physics puzzle genre; all characters, levels and art are original.

## Controls

| Key | Action |
| --- | --- |
| Left / Right (A / D, Tab) | Pick a target: a cord or an ice block (the picked one glows) |
| Space / Enter / Z | Cut the picked cord, or shatter the picked ice |
| Mouse | Click a cord or ice block, or drag the needle across cords to slice them |
| R | Restart the level |
| Esc | Back to the hearth list (or the title) |
| M | Mute / unmute |

On the title, Up / Down pick a paper tag and Space presses it. On the hearth path, arrows walk
between braziers and Space lights the chosen one.

The left rail in a level holds paper tags for the hearth number, retry, **solution** (replays the
level's known solution for you to watch; it never unlocks or saves anything), the hearth path and
the sound bell. "More games" on the title and hearth path goes back to the arcade.

## Mechanics

- **Cords** hold the ember like a pendulum. Cut one and the ember swings on the others;
  cut the last one at the right moment to fling it.
- **Ice** blocks are shelves, gates and lids. Shatter them in the right order (some are traps).
- **Drum fungus** caps bounce the ember high, always at least at a fixed launch speed.
- **Steam vents** lift the ember; slanted stone ceilings steer it sideways.
- **Meltwater** and **frost thorns** put the ember out; falling off the world loses it in the snow.
- **Sparks** (up to 3 per level) are optional collectibles. A lit hearth is worth 100 points and
  each spark 50; your best per level is saved, and the score is the sum of your bests.
- Progress (unlocked levels, best sparks) is saved in `localStorage` under `flash-arcade:ember-errand`.

## How it is built

- `physics.ts`: a tiny deterministic simulation at a fixed 60 Hz. The ember is a Verlet
  particle; each cord is an inextensible max-distance constraint plus a purely visual Verlet
  chain; solids are rotated boxes with circle-vs-convex-polygon collision.
- `levels.ts`: the 25 levels, each with a known winning `solution` (a list of tick, action).
- Art direction: a snowy papercraft diorama by a pretend 2010 studio, "tack & tinder". Every
  solid is cut paper with a scissor-jagged edge, fibre texture and a soft Flash-style drop shadow;
  trees and fungus are felt with running stitches; cords are red wool; the ember is a paper-cut
  coal whose heart flickers in 6-frame stop motion and whose glow tints the paper around it.
  Nothing is loaded: all of it is drawn with Canvas 2D.
- `paper.ts`: the papercraft toolkit (cut outlines, fibre tile, drop shadow, tape, tacks,
  stitching, watercolour wash, pencil).
- `glyphs.ts`: hand-built cut-paper capitals and digits for the title and level numbers.
- `art.ts`: the level sheet and every object (ledges, stone blocks, ice, fungus, thorns, vents,
  meltwater, braziers, sparks, the ember, the needle cursor).
- `ui.ts`: swinging paper tags, the felt rail, pinned notes and the lit-hearth medallion.
- `scenes.ts`: the studio splash, the title diorama, the hearth path and the desk.
- `game.ts`: scenes (splash, title, hearth path, playing, won, lost, complete), input, particles,
  HUD. Static layers are painted once per screen or level into one offscreen canvas.
  The level sheet is the 960x600 world drawn at 90 % beside the rail; physics is untouched.
- Sounds come from `@shared/audio`.

`tests/ember-errand.spec.ts` replays every level's solution through the physics, then plays all
25 levels in Chromium with real keyboard input, so every level is proven finishable on each CI run.
