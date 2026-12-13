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

- Title menu: ↑/↓ or W/S to choose, ←/→ to change CPU difficulty (Breezy / Gusty / Gale), Space / Enter
  to pick. `1` and `2` jump straight into a solo or two-player match. The mouse works too: click a menu
  bar, a segment of the CPU slider, or the square pause / sound buttons in the top corners.
  MORE GAMES goes back to the portal (`../`).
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
the last chosen CPU level and the trophies earned. Shown on the title screen and the win screen.

## Look (TV-sport Flash, per the Puffball Pitch art bible)

Everything is drawn in code by `art.ts` (this game's own kit) and `draw.ts`. The pretend studio is
"Turfnut Sports", a 2011 sports-game factory: TV graphics, bevelled bars, starburst stickers and
big-head caricatures.

- **TV graphics:** glossy bevelled bars (split gradient, 1 px white inner highlight, 1 px dark outline,
  Flash-style 4 px drop shadow) for the menu stack, the score bug, the footer strip and the pause and
  win screens. Square gold icon buttons for pause and sound; a gold arrow cursor drawn in code.
- **Lettering:** hand-built block capitals (`GLYPHS` in `art.ts`) slanted 12°, gold gradient fill,
  dark-blue outline, hard drop shadow and a white specular stripe, for the logo and the shouts
  (GOAL!, BLOOM!, GOLDEN PUFF!, countdown, WINS!). Labels use `"Arial Black", Arial, "Liberation Sans"`
  italic, white on blue.
- **Captains:** big-head caricatures (the head is most of the sprite) with brushy tapered ink outlines.
  Fern: mint jersey 1, headband, fern-frond quiff, lantern jaw, frown and gap tooth. Poppy: coral jersey
  2, backwards cap over poppy-petal hair, smug half-lidded grin and freckles. Static parts are cached
  per side; faces, arms and legs are drawn live.
- **World:** a village garden show. A stand of stacked flowerpots and deckchairs full of garden
  creatures (snails in scarves, beetles, frogs, bees, a mole in glasses) with placards, a dozen of
  them animated (bob, jump and do a wave after goals); ad boards for made-up garden brands; striped
  mown lawn that shifts each round; giant tulip goals with a net in the cup; a gnome referee on a
  deckchair who tosses a coin at each serve; a snail crossing the back of the pitch over a match.
  Weather (sunny, overcast, golden hour) is picked per match.
- **Screens:** title (captains nose to nose, logo on a scarf banner, starburst sticker, bevelled menu
  stack with a three-segment CPU slider), How to play (P1/P2 lineup with keys), Trophies (eight
  trophies, padlocked until earned), serve countdown, GOAL! with a 0.4 s freeze, a crowd wave and a
  replay-style banner, Bloom warning, pause, and a podium win screen with the golden watering-can cup.

## Files

`physics.ts` world and fixed-step simulation, `cpu.ts` opponent, `draw.ts` procedural art,
`art.ts` the game's drawing kit (bars, starbursts, sport lettering, ink strokes),
`fx.ts` particles, `game.ts` scenes, input, sound, saves and test hooks.
