# Volt & Moss

Two friends, one keyboard. **Volt** is a scuffed 9-volt battery on springs who hums along live wires;
**Moss** is a scruffy clump of moss who strolls through bramble. Guide both through 20 night-garden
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

- **Live-wire pools** (cyan, crackling with sparks) are safe for Volt and deadly to Moss.
- **Thorn beds** (purple bramble) are safe for Moss and deadly to Volt.
- **Tar** (slow-bubbling black) swallows both. If either hero dies, the level restarts.
- **Gems**: yellow bolts are Volt's, green seeds are Moss's. Each hero collects only their own.
- **Knife switches** (levers) toggle a signal; **pressure plates** hold it only while a hero or crate stands on
  them. Signals are color-coded: a door, lift or plate of the same color is linked.
- **Doors** slide open on their signal. A door with a slash is inverted (open until its signal
  turns on); a door with two lights needs both signals at once.
- **Chain lifts** either glide on their own or move when their signal is on. Jumping off a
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
| `art.ts` | The game's own drawing kit: painted gradient fills, bevelled iron plates, rivets, stamped plate lettering, sprayed stencil lettering, seven-segment LCD digits, gauges, toggle switches, lamps, key caps. |
| `heroes.ts` | Volt and Moss: small in-play sprites built for silhouette, and large painted key art for the menus. |
| `render.ts` | The world: chapter backdrops, tiles, hazards, doors, knife switches, plates, chain lifts, crates, light layer. |
| `scenes.ts` | Cached painted layers for the title diorama, the HUD plate, the playfield frame and the iron wall. |
| `game.ts` | Scenes (title, safety briefing, breaker-panel level select, play, results slab, finale), input, particles, sound. |

`tests/volt-and-moss.spec.ts` replays every scripted solve through the real simulation (each
must clear the level, take every gem and beat par) and plays level 1 in Chromium with real key
presses. Open `#level=N` to jump straight to a level, `#demo=N` to watch its solution, or `#finale`.

## Art direction

Built from the game's own art bible (a painted industrial diorama at dusk, after the 2009-2011
sponsored co-op puzzlers): a night-shift power substation that a greenhouse has swallowed. The
pretend studio is "Fusebox & Fern". Everything is drawn in code; no images or font files.

- **World:** dusk teal and haze violet; only hazards and heroes carry saturation. Tiles are painted
  with Flash-style gradient fills, a top highlight, mortar, chips and moss in the joints, seeded per
  tile and cached once per level. Each chapter changes materials: the yard (mossy brick, levels
  1-5), the hall (riveted iron, 6-10), the greenhouse (terracotta brick under white glazing, 11-15)
  and the core (dark steel with copper coils, 16-20).
- **Light:** two or three sodium lamps per level throw additive cones; live-wire pools glow cyan
  onto the bricks above them. The light layer is cached and composited once per frame.
- **Heroes:** Volt is a dented, taped 9-volt battery on springs with one bent, sparking terminal and
  mismatched lamp-lens eyes behind a visor; Moss is a lopsided moss clump with a tilted mushroom,
  root feet and seed eyes under heavy brows. Expressions change shape (the visor narrows, the tufts
  bristle); there is no shared face template and no blush.
- **Type:** the logo is sprayed stencil lettering with bridges and chipped paint, and the ampersand is
  a plugged-in cable; menus and labels are stamped capitals on bolted plates (`"Arial Black"`,
  Arial); timers and counters are amber seven-segment LCD digits; notes are typewritten.
- **Furniture:** bolted enamel plate buttons with indicator lamps, a toggle switch for sound, a
  "More games" tag that links back to the portal, a Walkthrough entry, a breaker-panel level select
  with padlocks, and an iron results slab with brass-rivet stars.
