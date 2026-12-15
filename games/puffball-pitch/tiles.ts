import { at, box, G, layer, resetSeed } from './art/pen';
import { clod } from './art/captains';
import { cloud } from './art/stadium';
import { puffball } from './art/puffball';
import { pop } from './art/effects';

export const controls = {
  players: ['Clod', 'Pip'] as [string, string],
  up: 'Jump',
  down: 'Kick',
  move: 'Move',
};

export const tiles = [] as const;

export function drawTile(ctx: CanvasRenderingContext2D, _id: string, size: number) {
  const image = layer(540, 540, () => {
    resetSeed(835);
    box(0, 0, 540, 540, G(0, 540, '#239de3', '#99efff', '#fff8af', '#8dbb2c'));
    cloud(347, 93, 1.42);
    at(230, 300, 2.64, () => clod(), -0.16);
    pop(421, 392, 2.35);
    puffball(410, 420, 132, -0.35);
  });
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();
}
