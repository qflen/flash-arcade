# Volt & Moss

Two friends, one keyboard. **Volt** is a pocket-sized battery robot who hums along live wires;
**Moss** is a fuzzy sprout who strolls through bramble. Guide both through 20 night-garden
substation levels and get each of them to their own door at the same time.

Inspired by the co-op platformer genre; all characters, levels and art are original.

## Controls

| | Volt | Moss |
| --- | --- | --- |
| Run | `A` / `D` | `←` / `→` |
| Jump (hold for higher) | `W` | `↑` |
| Flip a lever | `S` | `↓` |

Menus work with the keyboard (arrows + `Enter`) or the mouse. `Enter` / `Space` confirm · `Esc` / `P` pause · `R` restart the level · `H` watch a scripted
solution (press `Enter` or `H` to restart the level and play it yourself) · `M` sound on/off. Progress and best stars are
saved in `localStorage`.

## Mechanics

- **Live-wire pools** (blue, with yellow zigzags) are safe for Volt and deadly to Moss.
- **Thorn beds** (purple bramble) are safe for Moss and deadly to Volt.
- **Tar** (gloopy purple-black) swallows both. If either hero dies, the level restarts.
- **Gems**: yellow sparks are Volt's, green seeds are Moss's. Each hero collects only their own.
- **Levers** toggle a signal; **pressure plates** hold it only while a hero or crate stands on
  them. Signals are color-coded: a door, lift or plate of the same color is linked.
- **Doors** slide open on their signal. A door with a slash is inverted (open until its signal
  turns on); a door with two lights needs both signals at once.
- **Hover lifts** either glide on their own or move when their signal is on. Jumping off a
  moving lift keeps its momentum.
- **Crates** can be shoved, stood on, ridden on lifts and dropped onto plates or into slots.
- A level is cleared when both heroes stand at their own door. Stars: one for clearing, one for
  every gem, one for beating the par time.

Movement uses coyote time (a short grace jump after leaving a ledge), jump buffering (a jump
pressed just before landing still fires), variable jump height and a little apex hang.

## Code

| File | What |
| --- | --- |
| `world.ts` | Deterministic fixed-step simulation (no DOM): physics, hazards, signals, crates, lifts. |
| `levels.ts` | The 20 hand-built levels as ASCII maps plus linked objects. |
| `solver.ts`, `solutions.ts` | A tiny input-script DSL and a scripted solve for every level. |
| `render.ts` | All procedural art: tiles, heroes, props, effects. |
| `flash-art.ts` | The arcade's Flash-era drawing kit (bubble letters, inked shapes, buttons, panels), plus key caps, coins and stars. |
| `game.ts` | Scenes (title, level select, play, results, finale), input, particles, sound. |

`tests/volt-and-moss.spec.ts` replays every scripted solve through the real simulation (each
must clear the level, take every gem and beat par) and plays level 1 in Chromium with real key
presses. Open `#level=N` to jump straight to a level or `#demo=N` to watch its solution.

## Art direction

Drawn to the arcade's Flash-era art guide: flat fills, one cel shadow, white gloss on shiny things and a
thick ink outline with a heavier silhouette, all in code.

- **Colour:** ink `#26122e`; sky `#3fbcff` to `#d4f6ff` through greenhouse glass; terracotta brick
  `#e9814f` with grass `#a6e34a`; Volt sunflower `#ffcf2e` with a tangerine band, Moss mint `#3fd18a` with
  a bubblegum bud `#ff5fa2`; cream cards `#fff3cf`.
- **Type:** bubble letters (`letters()`) for the logo, headings and level numbers; outlined heavy
  `hudText()` for the HUD and labels. No other text styles.
- **Title layout** (960 x 616, the portal crops the centre square x 172..788):

  ```
  | left third     | centre square                 | right third |
  | greenhouse,    |   VOLT  &                     |  (sound)    |
  | pylon, stars   |        MOSS                   |   (PLAY)    |
  |                |   [Volt]   [Moss]  big, blink |  How to     |
  |                |   brick terrace + grass       |  play sign  |
  ```
- **World:** a working greenhouse that doubles as a substation: white iron glazing bars and arches,
  potted fronds, far pylons with insulator cups, terracotta planter bricks, potting-bench shelves,
  live-wire pools, bramble beds and tar. The finale is the one dusk scene, when the garden lights come on.
