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
| Mouse | Click a cord or ice block, or drag across cords to slice them |
| R | Restart the level |
| Esc | Back to the hearth list (or the title) |
| M | Mute / unmute |

On the hearth list, arrows choose a level and Space plays it.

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
- `art.ts`: all art drawn with Canvas 2D paths and gradients; sounds come from `@shared/audio`.
- `game.ts`: scenes (title, hearth list, playing, won, lost, complete), input, particles, HUD.

`tests/ember-errand.spec.ts` replays every level's solution through the physics, then plays all
25 levels in Chromium with real keyboard input, so every level is proven finishable on each CI run.
