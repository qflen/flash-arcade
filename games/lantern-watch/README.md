# Lantern Watch

A night-time tower defense. Every evening the Murk, a tide of living ink, seeps out of the
dark and crawls toward the village's Great Lantern. Build lantern-towers along the road and
keep the light burning through all 20 waves, on three maps.

Inspired by the tower defense genre; all characters, levels and art are original.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD (or mouse) | Move the build cursor |
| 1 - 6 (or click the shop) | Pick a tower to build |
| Space / Enter (or click) | Build the picked tower, or select the tower under the cursor |
| U | Upgrade the selected tower |
| X / Backspace / Delete | Sell the selected tower (70% refund) |
| T | Cycle targeting: first, strongest, last |
| N | Send the next wave (call it early for bonus gold) |
| F | Game speed 1x / 2x / 3x |
| P / Esc | Pause (Esc first cancels building or selection) |
| M | Mute |
| R | Replay the map on the end screen |
| T (title) | Open the book of towers |

## Towers

Each tower has three levels; upgrades add damage and range and shorten the reload.

| # | Tower | Cost | Role |
| --- | --- | --- | --- |
| 1 | Wick Post | 50 | Cheap single-target light bolts. |
| 2 | Firefly Jar | 70 | Very fast, short range sparks; weak against armor. |
| 3 | Hush Bell | 80 | Chimes a pulse that damages and slows everything in range (bosses are slowed half as much). |
| 4 | Ember Kite | 110 | Lobbed burning kites with splash damage; cannot hit fliers. |
| 5 | Glass Prism | 140 | A beam that forks between 3-5 enemies and ignores armor. |
| 6 | Sunstone Spire | 180 | Very long range, huge, slow, armor-piercing sunbeams; targets the strongest. |

## The Murk

Smudges (basic), Skitters (fast), Inkhulks (armored: flat damage reduction), Dusk Moths
(flying), Blotches (split into two Droplets), the Gloom Warden (boss, waves 10, 19 and 20)
and the Ink Matron (final boss, keeps spawning Smudges). A leak dims the Great Lantern by
1-12 lanterns depending on the creature; at 0 the map is lost.

## Maps and progress

1. **Willow Lane**: one long winding road. Gentle.
2. **Moonwell Spiral**: a coiled road around the well; tougher Murk.
3. **Twin Bridges**: two roads merge at a bridge; the shortest route and the hardest map.

Winning a map unlocks the next and awards 1-3 stars (3 stars: 18+ lanterns left, 2 stars:
10+). Stars, best scores, unlocked maps and the speed setting are saved in localStorage
(`flash-arcade:lantern-watch`).

Score: 10 per gold of bounty, 5 per gold of wave and early-call bonuses, plus 250 per lantern
left when the map is won.

## Balance

The simulation (`sim.ts`) has no DOM, so scripted players in `bot.ts` can play whole maps
in milliseconds. `bun games/lantern-watch/balance.ts` prints a table; the Playwright spec
asserts that a mixed, upgrading strategy wins all three maps (losing lanterns on the later
ones) while wick-only and never-upgrade strategies do not. Opening the game with
`?autoplay=<0-2>` lets the same bot play a map in the browser, which is how the full
20-wave runs were playtested.

## Look

Drawn in code to its own art bible (a 2011 strategy studio that painted maps like
fantasy-novel endpapers): a painted top-down night village with brushy ink outlines and a
blue-violet night tint that each tower's light pool cuts through; towers are little
buildings that gain a roof or banner at level 2 and brass trim plus a second light at
level 3; the Murk is glossy living ink that leaves footprints and stains. The UI is a dark
wood column with brass corners, a horn for the next wave and hourglasses for speed; the
title has carved-wood letters hung on chains; maps are wax seals on a parchment region
map; victory is a wooden shield with hammered brass stars, defeat a grey stone slab.
"More games" links back to the portal. No image or font files: system serif type only.

## Files

`data.ts` towers, creatures, waves and maps · `sim.ts` deterministic simulation ·
`paint.ts` brush, ink and texture helpers · `render.ts` map, towers, Great Lantern, the Murk ·
`ui.ts` carved letters, wood, brass and parchment · `screens.ts` title painting, region map,
tower book · `game.ts` scenes, input, HUD, audio · `bot.ts` scripted players.
