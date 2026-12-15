import { at, c, drawOn, layer, resetSeed } from './art/pen';
import { backdrop, cloud, logo } from './art/lid';
import { PAINTS, tinToy } from './art/toy';
import { ball, ping } from './art/field';

export const tiles = [] as const;

export const controls = { players: ['Tig', 'Fin'], up: 'Drive', down: 'Reverse', move: 'Steer' } as const;

export function drawTile(ctx: CanvasRenderingContext2D, _id: string, size: number) {
  const image = layer(480, 480, () =>
    drawOn(c, () => {
      resetSeed(7281);
      backdrop();
      cloud(40, 296, 1.15);
      at(212, 266, 0.78, 0.06, () => tinToy(PAINTS.tiger));
      at(392, 172, 0.3, -0.12, () => tinToy(PAINTS.shark, true));
      ball(148, 372, -0.7, false, 44);
      ping(92, 296, 0, 0.72);
      logo(26, 32, 58);
    }),
  );
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, size, size);
  ctx.restore();
}
