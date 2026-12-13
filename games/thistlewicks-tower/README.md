# Thistlewick's Tower

A point-and-click escape game in three rooms. It is midnight in the town of Lowmarsh, and you are
Wren Ashby, apprentice to the old clockmaker Odo Thistlewick. He has locked you into his shop
on purpose. Search his workshop, parlour and star room, combine what you find, and work out his
riddles to reach the roof, where a letter is waiting for you.

Inspired by the point-and-click escape genre; all characters, levels and art are original.

## Controls

| Input | What it does |
| --- | --- |
| Left click on the scene | Look at, take or use what you clicked |
| Click an inventory item | Pick it up as your cursor (click it again to put it away) |
| Click a held item on something | Use it there; click it on another inventory item to combine the two |
| Right click / Esc | Drop the held item, or step back out of a close-up |
| Arrows or Tab / Shift+Tab | Keyboard play: move the highlight between hotspots, inventory and buttons |
| Enter or Space | Activate the highlighted thing (on the title, cards and win screen it starts or continues) |
| 1-8 | Pick up the item in that inventory slot |
| H | Hint: the next step for the current room, in plain words |
| M | Mute or unmute sound |

## Mechanics

- **Rooms are levels.** Each room is its own puzzle with its own items: *The Workshop*,
  *The Parlour* and *The Star Room*. Finishing a room saves progress (`flash-arcade:thistlewicks-tower`
  in localStorage), so the title screen offers **Continue** and lets you replay any unlocked room.
- **Inventory and combining.** Every room has at least one combination (magnet + thread,
  candle + matches, sooty lens + cloth). Wrong combinations or uses just get a reply; nothing can
  be lost, so no room can get stuck.
- **Close-ups.** Clocks, dial locks and the telescope open a close-up view with their own controls.
- **Score.** 100 points for each solved step or combination, plus 250 for escaping a room. Hints
  are free but counted on the win screen.

## Every puzzle has a clue (spoilers)

| Room | Puzzle | Clue in the room |
| --- | --- | --- |
| Workshop | Set the grandfather clock to 4 | The note says "the hour I close up shop"; the shop-hours board says "Closed 4" |
| Workshop | Fish the iron key out of the drain | The grate says something iron glints out of reach; combine magnet + thread |
| Parlour | Light the dark alcove | It is "too dark to make out"; candle on the desk, matches in the coat |
| Parlour | Dial lock: moon, star, sun | The mural: "First the moon climbs, then the stars wake, last the sun comes home" |
| Parlour | Missing door handle | A brass corner glints in the fireplace ashes, which are too hot to touch; use the poker |
| Star Room | Puzzle box 2-7-4-9 | Engraved "Ask the little clocks, left to right"; the four wall clocks show 2, 7, 4 and 9 |
| Star Room | Sooty lens | Cloth in the chest of drawers |
| Star Room | Pull the green rope | The plaque says the right cord matches the flag on the town hall; the telescope shows a green flag |

`tests/thistlewicks-tower.spec.ts` plays all three rooms start to finish with real mouse clicks.

## Look: pen, ink and watercolour on cream paper

Built to its own art bible (`specs/art-bibles/thistlewicks-tower.md` in the crew drive): one illustrator with a dip
pen, cheap watercolours and a scanner, around 2008. Every screen is a page of a sketchbook. Nothing uses images,
fonts or the old shared kit; everything is drawn in code.

- **Pen.** `ink.ts` builds every outline as a filled polygon around a centreline: thick-thin, tapered ends, a
  little wobble, corners that overshoot. Shadows are parallel hatching (cross-hatched in the deepest corners).
- **Wash.** Colour is translucent watercolour that misses the line by a pixel or two, with a pooled darker edge
  and a cached granulation texture. Night is a cool wash over the paper, never black or navy.
- **Palette.** Paper `#efe4c8`, foxed edge `#d9c49a`, iron-gall ink `#2a1d14`, sepia `#9a6a3c`,
  midnight wash `#5d7186`, lamplight `#f2b84b`, one rust-red accent `#a5432f`, verdigris brass `#5f8f7c`.
- **Lettering.** `letters.ts` has broad-nib capitals (centreline glyphs dragged by a 30-degree nib) for the logo,
  room names, Roman numerals and Odo's corrections, and a typewriter (`"Courier New"` stack) for every message,
  note and menu. The pointing hand (manicule) and the ink-hand cursor are drawn as paths.
- **Rooms.** `room-kit.ts` lays out each room in one-point perspective (`Persp`), with plank, wallpaper or stone
  walls, converging floorboards with nail dots, ceiling beams, clocks with hand-drawn numerals and lamplight that
  warms the paper. Hotspots are part of the drawing; their rectangles come from the same geometry.
- **Page furniture.** Room name top-left, `points: 350` top-right, eight hand-ruled inventory boxes and a
  typewritten message slip (typed out letter by letter) along the bottom, `hint` and `sound` as underlined words.
  Close-ups are a separate sheet with a paper clip that slides over the room. Finishing a room stamps a rust wax seal.
- **Title.** A leaning clock tower at two minutes to midnight over the inked rooftops of Lowmarsh, Wren's candle in
  the one lit window. The menu is a pinned paper note: begin / continue / rooms (padlocked boxes) / more games
  (back to the portal at `../`) / sound. The portal icon is cropped to the clock face, lit window and moon via
  `thumbCrop` in `portal/games.json`.

## Files

- `game.ts`: scenes, input, inventory, saves, the page HUD, title menu, story and room cards, the roof ending.
- `room-workshop.ts`, `room-parlour.ts`, `room-starroom.ts`: hotspots, puzzle logic, hints and art for each room.
- `room-kit.ts`: perspective rooms, clock faces and hands, gears, rain, lamplight, notes.
- `ink.ts`: the pen, the brush and the paper. `letters.ts`: nib capitals, typewriter text, pointing hands.
- `items.ts`: item doodles and the combination table. `wren.ts`: Wren and the sketch of Odo.
- `scenery.ts`: the title's tower and town, and the rooftop ending.
