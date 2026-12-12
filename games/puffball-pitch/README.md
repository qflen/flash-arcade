# Puffball Pitch

A garden duel for two round, fluffy puffers on one keyboard. Fern (mint, left) and Poppy (coral,
right) hop, bump and blow a dandelion-like puffball into the tulip goal on the other side. Each goal
wins a round; the first to 3 rounds takes the best-of-5 match. Play against a friend or the CPU.

Inspired by the two-player sports genre; all characters, levels and art are original.

## Controls

| | Fern (left) | Poppy (right) |
| --- | --- | --- |
| Move | A / D | ← / → |
| Hop (hold for higher) | W | ↑ |
| Puff | S or F | ↓ or K |

- Title menu: ↑/↓ or W/S to choose, ←/→ to change CPU difficulty, Space / Enter to start. `1` and `2`
  jump straight into a solo or two-player match.
- Solo vs CPU: you play Fern and may use either set of keys; Space also puffs.
- Esc or P pauses (Q from the pause screen quits to the menu). M toggles sound.
- Win screen: Space / Enter for a rematch, Esc for the menu.

## Mechanics

- **Simple physics:** the puffball is light and floaty (low gravity, air drag), bounces off walls,
  the lawn, the tulip lips and the puffers. Bumping it from below always lofts it.
- **Puff:** a short-range gust in a cone in front of you. It launches the puffball (stronger up close)
  and shoves and briefly dizzies the rival if they are in the cone. Half-second cooldown.
- **Hop:** variable-height jump with coyote time and input buffering. Landing on the rival's head
  bounces you off.
- **Tulip goals:** a goal counts when the puffball gets between the two lips into the cup. Puffers
  can stand under their tulip to defend but cannot climb into it.
- **Bloom:** after 25 seconds without a goal, both tulips open wider, so rounds never drag on.
- **Sprout:** a puffball left still (or wedged against a wall) springs back into play.
- **CPU:** three levels, Breezy, Gusty and Gale. It gets behind the ball, heads it when it drops and
  puffs when a shot is lined up; lower levels react slower, run slower and hesitate.

## Saved stats

Stored in localStorage as `flash-arcade:puffball-pitch`: the last 10 matches (mode, CPU level, score,
winner, length), two-player head-to-head wins, record and best win streak vs the CPU, total goals,
and the last chosen CPU level. Shown on the title screen and the win screen.

## Files

`physics.ts` world and fixed-step simulation, `cpu.ts` opponent, `draw.ts` procedural art,
`fx.ts` particles, `game.ts` scenes, input, sound, saves and test hooks.
