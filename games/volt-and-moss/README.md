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

`Enter` / `Space` confirm · `Esc` / `P` pause · `R` restart the level · `H` watch a scripted
solution (press `Enter` or `H` to restart the level and play it yourself) · `M` sound on/off. Progress and best stars are
saved in `localStorage`.

## Mechanics

- **Electric floors** (crackling cyan) are safe for Volt and deadly to Moss.
- **Thorn beds** (purple bramble) are safe for Moss and deadly to Volt.
- **Tar** (glossy black) swallows both. If either hero dies, the level restarts.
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
| `game.ts` | Scenes (title, level select, play, results, finale), input, particles, sound. |

`tests/volt-and-moss.spec.ts` replays every scripted solve through the real simulation (each
must clear the level, take every gem and beat par) and plays level 1 in Chromium with real key
presses. Open `#level=N` to jump straight to a level or `#demo=N` to watch its solution.
