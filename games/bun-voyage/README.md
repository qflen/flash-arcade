# Bun Voyage

A 12-day food-truck cooking tour. Juno the red panda drives a little teal bao truck down the coast,
opening the hatch at a new stop every day. Guests line up at the window with an order bubble and a
patience meter; build their buns, fries and drinks before they give up and walk away.

Inspired by the time-management cooking genre; all characters, levels and art are original.

## Controls

| Key | Action |
| --- | --- |
| ← → (or A D) | Hop between kitchen stations (hold to keep walking) |
| Space / Enter / Z | Use the station behind Juno: start cooking, take what is ready, add a topping, scrape burnt food, toss into the bin |
| ↑ (or W, X) | Hand food to the guest standing at the hatch above Juno |
| P / Esc | Pause (Q from the pause screen returns to the title) |
| M | Sound on/off |

Mouse and touch also work: click a station to walk there and use it, click a guest to walk over and
serve them, click menu and shop rows to pick them.

## How a shift works

- Every dish is built from steps. A bao starts as a bun from the **Steamer**; carry it to the
  **Grill** to tuck in a cooked patty, then to the topping bowls (**Greens**, **Pickles**, **Chili**,
  **Cocoa**). Fries come from the **Fryer**, drinks from the **Fizz Tap** and **Blender**.
- Cookers run on their own once started, so start the next patty before you walk away. The grill and
  fryer burn food left too long (the ring flashes red first); burnt food must be scraped off.
- Guests order one to three items. Hand each item over with ↑; partial orders are fine. Every item
  pays its price plus a tip that grows with the guest's remaining patience, and a finished order pays
  a bonus. A guest whose meter runs out walks out and pays nothing more.
- When the clock runs out the hatch closes, but guests already waiting can still be served.
- Reach the day's coin goal to move on. 1 to 3 stars depending on how far past the goal you get.
  Miss it and you keep your tips, so you can buy an upgrade and retry.

## Progression

Twelve stops (Harbor Steps to the Grand Food Fest), each with its own scenery, a longer day, more
guests at once and bigger goals. New dishes and stations unlock along the way: fries on day 2,
pickles on day 3, chili on day 5, mango shakes on day 7, cocoa buns on day 8 and the four-topping
Grand Tour Bao on day 9. Clear day 12 to finish the tour; an encore tour keeps your upgrades.

Between days the upgrade shop sells extra steamer, griddle, fryer, tap and blender slots, faster
burners, faster sneakers, a two-item serving tray, a radio that makes guests more patient and a
bigger tip jar.

Progress (current day, coins, upgrades, best stars) is saved in `localStorage` under
`flash-arcade:bun-voyage`.

## Code

- `data.ts`: dishes, stations, upgrades and the 12 day definitions.
- `logic.ts`: the shift simulation (`Shift`), free of DOM and drawing.
- `art.ts`: procedural canvas art (food, Juno, guests, truck, scenery).
- `game.ts`: scenes, input, sound, particles, saving and the `window.__arcade` test hooks.
