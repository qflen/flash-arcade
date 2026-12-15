import type { GameTiles } from '../../portal/catalog';
import { C, I, L, W, at, box, gleam, layer, r } from './art/pen';
import { mole } from './art/portraits';
import { cloche, drift } from './art/plot';
import { sprout } from './art/garden';
import { crab, grub } from './art/sprites';

export const tiles: GameTiles['tiles'] = [
  { id: 'frost', label: 'First frost', params: { level: '1' } },
  { id: 'glass', label: 'Glass alley', params: { level: '9' } },
  { id: 'thistle', label: 'Thistle run', params: { level: '17' } },
];

export const controls: GameTiles['controls'] = {
  players: ['Purl + Space', 'Rusk + Enter'],
  up: 'Up', move: 'Move', down: 'Down',
};

function ground(top: string, bottom: string) {
  r(0, 0, 64, 64, top);
  r(0, 40, 64, 24, bottom);
  for (let i = 0; i < 26; i++) {
    const x = (i * 37) % 60, y = 42 + (i * 17) % 20;
    r(x, y, 3, 1, i % 3 ? '#c9d4e4' : '#eef6fb');
  }
}

const crops: Record<string, () => void> = {
  frost() {
    ground('#8fd0ea', '#dce6f1');
    at(20, 58, () => drift(1), false, 1.4);
    at(46, 62, () => mole(0, 0, false), false, 0.42);
    sprout(14, 47);
    sprout(56, 52);
    gleam(52, 22, 3, C);
  },
  glass() {
    ground('#a9d8f2', '#e6eef5');
    at(24, 58, () => cloche(), false, 1.5);
    at(48, 55, () => crab(0, 0), false, 1.05);
    r(0, 56, 64, 8, '#c2cee0');
    gleam(30, 18, 2, W);
  },
  thistle() {
    ground('#5f5476', '#3d4560');
    at(32, 62, () => grub(0, 0, false), false, 1.5);
    for (let i = 0; i < 5; i++) box(i * 13 - 3, 44, 14, 20, i % 2 ? '#453a5c' : '#4d4266', 2);
    at(12, 56, () => mole(0, 0, true), false, 0.36);
    for (let i = 0; i < 16; i++) r((i * 23) % 62, 20 + (i * 13) % 24, 2, 1, L);
    gleam(44, 16, 2, L);
  },
};

const cache: Record<string, HTMLCanvasElement> = {};

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  const art = crops[id] ?? crops.frost;
  cache[id] ??= layer(64, 64, art);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cache[id], 0, 0, 64, 64, 0, 0, size, size);
  ctx.restore();
  void I;
  void box;
}
