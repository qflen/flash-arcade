import type { GameTiles } from '../../portal/catalog';
import { layer } from './art/pen';
import { icon } from './art/portraits';

export const tiles: GameTiles['tiles'] = [];
export const controls: GameTiles['controls'] = {
  players: ['Purl + Space', 'Rusk + Enter'],
  up: 'Up', move: 'Move', down: 'Down',
};

let portrait: HTMLCanvasElement;
export function drawTile(ctx: CanvasRenderingContext2D, _id: string, size: number) {
  portrait ??= layer(102, 102, icon);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(portrait, 0, 0, 64, 64, 0, 0, size, size);
  ctx.restore();
}
