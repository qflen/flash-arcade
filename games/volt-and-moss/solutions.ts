/**
 * A scripted solve for every level, collecting every gem. The level test replays each
 * one through the real simulation, so a level edit that breaks solvability fails CI.
 */
import type { Cmd, Hero } from './solver';
import type { World } from './world';

const go = (h: Hero, x: number): Cmd => ({ go: h, x });
const jump = (h: Hero, x?: number, hold?: number): Cmd => ({ jump: h, x, hold });
const hop = (h: Hero, x: number, run: number): Cmd => ({ jump: h, x, run });
const use = (h: Hero): Cmd => ({ use: h });
const wait = (n: number): Cmd => ({ wait: n });
const until = (f: (w: World) => boolean, max?: number): Cmd => ({ until: f, max });
const both = (a: Cmd, b: Cmd): Cmd => ({ both: [a, b] });
void hop; void use; void wait; void until; void both;

export const SOLUTIONS: Cmd[][] = [
  // 1 Wake Up
  [
    go('v', 5), jump('v', 8), go('v', 9.8), jump('v', 13), jump('v', 13), jump('v', 18), jump('v', 22), go('v', 24),
    go('m', 6), jump('m', 9), go('m', 9.8), jump('m', 14), jump('m', 14), jump('m', 20), jump('m', 22), go('m', 27),
  ],
  // 2 Ledges
  [
    go('v', 5), jump('v', 5), jump('v', 8), jump('v', 4), jump('v', 3), jump('v', 7), jump('v', 4), jump('v', 7), go('v', 11),
    go('m', 24), jump('m', 24), jump('m', 21), jump('m', 25), jump('m', 26), jump('m', 22), jump('m', 25), jump('m', 22), go('m', 18),
  ],
  // 3 Live Wire
  [
    go('v', 24), jump('v', 26),
    go('m', 5), jump('m', 9.5), go('m', 12), jump('m', 15), jump('m', 19.5), go('m', 20), jump('m', 24.5), jump('m', 26.5), go('m', 28),
  ],
  // 4 Bramble
  [
    go('m', 23), jump('m', 25), jump('m', 26.5), jump('m', 24), go('m', 6),
    go('v', 6), jump('v', 10.5), go('v', 12), jump('v', 16.5), go('v', 23), jump('v', 25), jump('v', 26.5), jump('v', 24), go('v', 21), jump('v', 16.5), go('v', 13), jump('v', 8.5), go('v', 4),
  ],
  // 5 Crossroads
  [
    go('v', 22), jump('v', 23.5), jump('v', 21), go('v', 22), jump('v', 24.5), jump('v', 27), go('v', 27.3), jump('v', 25), go('v', 21),
    jump('m', 24), jump('m', 21), jump('m', 18), go('m', 7), jump('m', 5.5), jump('m', 3), jump('m', 4), go('m', 2),
  ],
  // 6 Tar Pits
  [
    go('v', 4), jump('v', 8.5), jump('v', 9.5), go('v', 10), jump('v', 13.5), go('v', 15), jump('v', 19.5), go('v', 20), jump('v', 24.5), jump('v', 26.5),
    go('m', 4), jump('m', 8.5), jump('m', 9.5), go('m', 10), jump('m', 13.5), jump('m', 14), go('m', 15), jump('m', 19.5), go('m', 20), jump('m', 24.5), jump('m', 26.5), go('m', 28),
  ],
  // 7 Switchboard
  [
    go('v', 8), jump('v'), go('m', 9), jump('m'), go('v', 5), use('v'), until((w) => w.doors[0].open === 1),
    go('v', 15), jump('v', 16.5), jump('v', 19.5), go('v', 20), use('v'), jump('v', 20),
    go('m', 15), jump('m', 16.5), jump('m', 19), jump('m', 19),
    until((w) => w.doors[1].open === 1), go('v', 26), go('m', 28),
  ],
  // 8 Hold It
  [
    go('v', 3), jump('v', 4), jump('v', 6), jump('v', 9), jump('v', 10), go('v', 12),
    until((w) => w.doors[0].open === 1), go('m', 18), go('m', 20), jump('m', 20),
    until((w) => w.doors[1].open === 1), jump('v', 15), go('v', 25), jump('v', 25), go('v', 27),
    go('m', 27),
  ],
  // 9 Hover Lifts
  [
    both(jump('v', 4.7), jump('m', 5.6)),
    until((w) => w.players.volt.x + 11 >= 9 * 32 + 12), jump('v'),
    until((w) => w.players.moss.x + 11 >= 15 * 32 + 12), jump('m'),
    until((w) => w.platforms[0].pos === 1), both(go('v', 22), go('m', 21.6)),
    until((w) => w.platforms[1].pos === 0 && w.platforms[1].pause > 0.3), both(jump('v', 23), jump('m', 24)),
    until((w) => w.platforms[1].pos === 1), both(go('v', 14), go('m', 16)),
  ],
  // 10 Heavy Lifting
  [
    go('v', 6), go('v', 12), jump('v', 13.3), jump('v'), jump('v', 15.5),
    go('m', 11), jump('m', 13.3), jump('m', 15.5), go('m', 16), jump('m'),
    go('v', 17), go('v', 21), jump('v', 24.5), go('v', 26),
    go('m', 17), jump('m', 20.5), go('m', 28),
  ],
  // 11 Dead Weight
  [
    go('v', 3), go('v', 7.2), until((w) => w.doors[0].open === 1),
    jump('v', 10), jump('v'), go('m', 7), jump('m', 11), jump('m'),
    go('v', 16), jump('v'), jump('v', 17), jump('v', 18.1), jump('v'), go('v', 20.4), until((w) => w.doors[1].open === 1),
    go('m', 16), jump('m', 17), jump('m', 18.1), go('m', 20), jump('m'),
    go('v', 26), go('m', 22), jump('m'), go('m', 28),
  ],
  // 12 Elevator
  [
    go('v', 4), go('v', 14),
    jump('m', 6.5), go('m', 22), go('m', 10), use('m'), until((w) => w.platforms[0].pos === 1),
    go('v', 3), go('v', 18), use('m'), until((w) => w.platforms[0].pos === 0),
    go('m', 15), use('v'), until((w) => w.platforms[0].pos === 1),
    go('m', 5), go('m', 27), go('v', 25),
  ],
  // 13 Counterweight
  [
    go('m', 6), go('m', 15),
    go('v', 4), jump('v', 8.5), go('v', 10), jump('v'), go('v', 20), go('v', 8.05), jump('v', 4.3), go('v', 1),
    until((w) => w.platforms[0].pos === 1), go('m', 11),
    go('v', 4), jump('v', 8.5), until((w) => w.platforms[0].pos === 0), go('v', 13),
    go('m', 1.8), until((w) => w.platforms[0].pos === 1),
    jump('v', 17.5), go('v', 24), go('m', 15), jump('m', 17.5), go('m', 26),
  ],
  // 14 Flip Side
  [
    go('m', 18), go('m', 26), jump('m'),
    go('v', 3), use('v'), jump('v'), jump('v', 4), jump('v', 6.5), go('v', 21), go('v', 24), jump('v'), go('v', 25),
    go('m', 27),
  ],
  // 15 Two Keys
  [
    go('v', 5.2), jump('v', 8), jump('v'), go('v', 12),
    go('m', 4), jump('m', 8), go('m', 8), jump('m'), go('m', 10), jump('m', 14.5), go('m', 15), jump('m', 15), go('m', 16), jump('m', 16), go('m', 23), jump('m'),
    go('v', 15), jump('v', 15), go('v', 21), jump('v', 25), jump('v'), go('v', 26), go('m', 28),
  ],
  // 16 Cargo
  [
    go('v', 3), go('v', 5.3), jump('v'), until((w) => w.platforms[0].pos === 0 && w.platforms[0].pause > 0.4), go('v', 7),
    until((w) => w.platforms[0].pos === 1), go('v', 22.5), until((w) => w.doors[0].open === 1), go('v', 23), jump('v'), go('v', 27),
    go('m', 6), until((w) => w.platforms[0].pos === 0 && w.platforms[0].pause > 0.4), go('m', 8),
    until((w) => w.players.moss.x + 11 >= 14 * 32 + 14), jump('m'),
    until((w) => w.platforms[0].pos === 1), go('m', 24), jump('m'), go('m', 28),
  ],
  // 17 Relay
  [
    go('m', 5), go('v', 4), until((w) => w.doors[0].open === 1), go('v', 11), use('v'), go('v', 12), jump('v'),
    until((w) => w.doors[1].open === 1), go('m', 9), jump('m'), go('m', 16), go('m', 18),
    until((w) => w.doors[2].open === 1), go('v', 22), jump('v', 25.5), go('v', 27),
    go('m', 21), jump('m', 24.5), go('m', 27),
  ],
  // 18 Swap Rides
  [
    go('v', 5), until((w) => w.players.volt.x + 11 >= 7 * 32 + 12), jump('v'),
    until((w) => w.platforms[0].pos === 1), go('v', 12.5), go('v', 17), go('v', 19.5), jump('v', 20.5), jump('v', 22.5),
    go('m', 7), go('m', 9.5), jump('m', 10.5), jump('m', 12.5),
    until((w) => w.platforms[1].pos === 0 && w.platforms[1].pause > 0.4), go('m', 15),
    until((w) => w.players.moss.x + 11 >= 17 * 32 + 12), jump('m'),
    until((w) => w.platforms[1].pos === 1), go('m', 22.5),
    go('v', 23), jump('v', 27), go('m', 23), jump('m', 27.5), go('v', 27), go('m', 28),
  ],
  // 19 Overgrowth
  [
    go('m', 8), jump('m'), go('m', 11.3),
    go('v', 4), go('v', 7), jump('v'), go('v', 12), until((w) => w.doors[1].open === 1), jump('v', 15.5),
    jump('m', 15.5), go('m', 19), go('v', 22), use('v'), until((w) => w.platforms[0].pos === 1),
    go('m', 15), go('m', 21), use('v'), until((w) => w.platforms[0].pos === 0),
    go('v', 18), use('m'), until((w) => w.platforms[0].pos === 1),
    go('v', 16), go('v', 24), jump('v', 27.3), go('v', 27),
    go('m', 22), jump('m', 25.5), go('m', 28),
  ],
  // 20 Heart of the Grid
  [
    both(go('v', 5.5), go('m', 6.5)),
    until((w) => w.players.volt.x + 11 >= 9 * 32 + 12), jump('v'),
    until((w) => w.players.moss.x + 11 >= 13 * 32 + 12 || w.platforms[0].pos === 1), jump('m'),
    until((w) => w.platforms[0].pos === 1), both(go('v', 16), go('m', 16.5)),
    go('v', 18), jump('v'), until((w) => w.doors[0].open === 1), go('m', 17), jump('m', 19.5), go('m', 24), jump('m'), go('m', 22),
    go('v', 21), jump('v', 23.5), go('v', 24.5),
    until((w) => w.platforms[1].pos === 0 && w.platforms[1].pause > 0.5), both(go('v', 26), go('m', 28)),
    until((w) => w.platforms[1].pos === 1), both(go('v', 24), go('m', 23)),
    go('m', 20), jump('m'), go('m', 16.9),
    go('v', 21), jump('v', 17.5), go('v', 15), jump('v'), go('v', 13.9),
    jump('m', 14.3), go('m', 12), jump('m'), go('m', 9.8), go('m', 11), use('m'),
    until((w) => w.doors[1].open === 1), jump('v', 9.5), go('v', 8), jump('v'), go('v', 2), go('m', 4),
  ],
];

/**
 * Recovery routes: scripts that make a classic mistake and must still finish the level,
 * so a level can never trap its players.
 */
export const RECOVERIES: { level: number; what: string; script: Cmd[] }[] = [
  {
    level: 13,
    what: 'Moss follows the crate down the chute, then climbs the service ladder once the plate opens it',
    script: [
      go('m', 15), go('v', 1),
      until((w) => w.platforms[0].pos === 1), go('m', 11),
      go('v', 4), jump('v', 8.5), until((w) => w.platforms[0].pos === 0), go('v', 13),
      go('m', 1), until((w) => w.platforms[0].pos === 1 && w.doors[0].open === 1),
      jump('v', 17.5), go('v', 24),
      go('m', 12), jump('m', 16.5), go('m', 18), jump('m', 22.5), go('m', 27.8), jump('m'), jump('m'), jump('m'), jump('m'), jump('m', 26), go('m', 26),
    ],
  },
];
