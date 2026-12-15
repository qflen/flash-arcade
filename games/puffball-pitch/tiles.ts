import { at, box, G, drawOn, resetSeed } from './art/pen';
import { clod, portrait } from './art/captains';
import { drawGround, weather } from './art/venues';
import { captains, grounds } from './content';
import { cloud } from './art/stadium';
import { puffball } from './art/puffball';
import { pop } from './art/effects';

export const controls = {
  players: ['Player 1', 'Player 2'] as [string, string],
  up: 'Jump',
  down: 'Kick',
  move: 'Move',
};

export const tiles = [
  ...captains.map(({ name }) => ({
    id: name.toLowerCase(),
    label: name,
    params: { captain: name.toLowerCase() },
  })),
  ...grounds.map(({ id, name }) => ({ id, label: name, params: { arena: id } })),
];

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  ctx.save();
  ctx.scale(size / 540, size / 540);
  drawOn(ctx, () => {
    resetSeed(835);
    const ground = grounds.findIndex((g) => g.id === id);
    if (ground >= 0) {
      drawGround(ground);
      weather(ground, 90, 1);
      return;
    }
    const player = captains.findIndex((p) => p.name.toLowerCase() === id);
    if (player >= 0) {
      const colors = [
        ['#1b6176', '#89f2c5'],
        ['#771531', '#ffd24d'],
        ['#3e2b84', '#65c9ff'],
        ['#42783f', '#e0ff66'],
      ];
      box(0, 0, 540, 540, G(0, 540, ...colors[player]));
      at(
        270,
        player === 0 || player === 2 ? 344 : 315,
        [2.93, 2.28, 2.78, 2.64][player],
        () => portrait(player),
        player % 2 ? 0.14 : -0.12,
      );
      return;
    }
    box(0, 0, 540, 540, G(0, 540, '#239de3', '#99efff', '#fff8af', '#8dbb2c'));
    cloud(347, 93, 1.42);
    at(230, 300, 2.64, () => clod(), -0.16);
    pop(421, 392, 2.35);
    puffball(410, 420, 132, -0.35);
  });
  ctx.restore();
}
