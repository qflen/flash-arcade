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

## Files

- `game.ts`: scenes, input, inventory, saves, UI and the title and ending art.
- `room-workshop.ts`, `room-parlour.ts`, `room-starroom.ts`: hotspots, puzzle logic, hints and art for each room.
- `items.ts`: item icons and the combination table. `art.ts`: procedural drawing helpers.
