import { A, C, D, F, I, J, L, O, T, U, V, W, Y, at, box, d, e, gleam, line, p, r, rng } from './pen';
import { text, word } from './letters';
import { plots, worlds } from '../sim/plots';
import { sprout } from './garden';

export const stake = (index: number) => ({ x: 34 + (index % 8) * 47, y: 74 + (index >> 3) * 82 + ((index % 8) % 2 ? 5 : -3) });

const bands = ['#2f6b52', '#315a72', '#3f4b70'];

function hedge(y: number, tint: string) {
  for (let x = 0; x < 400; x += 6) {
    e(x, y + 3, 10, 9, tint);
    e(x, y, 8, 7, y % 2 ? '#3b7a5c' : '#356f55');
  }
  for (let x = 3; x < 400; x += 11) {
    e(x, y - 3, 4, 3, '#4f9a70');
    d(x, y - 6, W);
  }
}

export function plotMap(focus: number, unlocked: boolean[], best: number[]) {
  r(0, 0, 400, 300, T);
  for (let i = 0; i < 240; i++) {
    const x = rng(400), y = rng(300);
    r(x, y, 1 + rng(3), 1, i % 3 ? J : '#0f4459');
  }
  worlds.forEach((_, world) => {
    const base = 44 + world * 82;
    r(0, base, 400, 82, bands[world]);
    for (let y = 0; y < 82; y += 8) {
      for (let x = 0; x < 400; x += 5) {
        if ((x + y) % 9 < 3) r(x, base + y, 2, 1, world === 0 ? '#39806a' : world === 1 ? '#3c6d86' : '#4b5780');
      }
    }
    for (let x = 0; x < 400; x += 26) {
      r(x + (world * 7) % 20, base + 10 + ((x * 5) % 50), 7, 2, '#1f4f45');
    }
    hedge(base, bands[world]);
    hedge(base + 78, bands[world]);
    for (let n = world * 8; n < world * 8 + 8; n++) {
      const { x, y } = stake(n);
      const next = n + 1 < world * 8 + 8 ? stake(n + 1) : null;
      if (next) line('#c2c07a', 1, x, y + 9, next.x, next.y + 9);
      if (next) for (let k = 6; k < 40; k += 8) d(x + (next.x - x) * k / 40, y + 9 + (next.y - y) * k / 40, '#e6e3a2');
    }
  });
  for (let n = 0; n < plots.length; n++) {
    const { x, y } = stake(n);
    const world = plots[n].world;
    box(x - 11, y - 9, 22, 22, I, 3);
    box(x - 10, y - 10, 20, 20, W, 3);
    r(x - 9, y - 7, 18, 15, ['#e9f2f6', '#dbeaf0', '#cfdcec'][world]);
    text(String(n + 1).padStart(2, '0'), x - 9, y - 7, 1, I);
    r(x - 2, y - 13, 4, 4, O);
    r(x - 1, y - 14, 2, 2, Y);
    for (let k = 0; k < 3; k++) tinyStar(x - 5 + k * 5, y + 4, best[n] > k);
    if (!unlocked[n]) {
      r(x - 9, y - 7, 18, 15, '#c8d2df');
      text(String(n + 1).padStart(2, '0'), x - 9, y - 7, 1, '#8d9aab');
      for (let i = 0; i < 16; i++) r(x - 8 + (i * 7) % 16, y - 5 + (i * 5) % 12, 2, 1, '#b9c5d4');
      lockSmall(x, y + 5);
    }
    if (n === focus) {
      gleam(x - 10, y - 9, 3, Y);
      gleam(x + 9, y + 8, 2, Y);
    }
    if (n === focus) sprout(x, y - 22);
    r(x - 1, y + 9, 3, 4, O);
  }
}

function lockSmall(x: number, y: number) {
  for (let i = -2; i <= 2; i++) r(x + i, y - 8 - Math.round(Math.sqrt(4 - i * i)), 1, 2, I);
  r(x - 2, y - 6, 1, 2, I);
  r(x + 2, y - 6, 1, 2, I);
  r(x - 3, y - 5, 7, 6, I);
  r(x - 2, y - 4, 5, 4, A);
  r(x - 2, y - 4, 5, 1, '#d4f3ff');
  r(x, y - 3, 1, 2, I);
}

function tinyStar(x: number, y: number, full: boolean) {
  p(I, x, y - 3, x + 1, y - 1, x + 3, y - 1, x + 2, y + 1, x + 3, y + 3, x, y + 2, x - 3, y + 3, x - 2, y + 1, x - 3, y - 1);
  p(full ? Y : '#8f9bb0', x, y - 2, x + 1, y - 1, x + 2, y - 1, x + 1, y + 1, x + 2, y + 2, x, y + 1, x - 2, y + 2, x - 1, y + 1, x - 2, y - 1);
}

export function stakeStars(focus: number, best: number[]) {
  const { x, y } = stake(focus);
  for (let i = 0; i < 3; i++) at(x - 12 + i * 12, y + 20, () => star(i < best[focus]), false, 0.3);
}

function star(full: boolean) {
  p(I, 0, -9, 4, -3, 9, -2, 5, 2, 7, 8, 0, 6, -6, 8, -4, 2, -9, -3, -3);
  p(full ? O : V, 0, -6, 3, -2, 7, -1, 4, 2, 5, 6, 0, 5, -5, 6, -3, 1, -6, -2);
  p(full ? Y : F, 0, -6, 3, -2, 7, -1, 2, 1, 3, 4, 0, 3, -4, 4, -2, 1, -6, -2);
  if (full) p(C, 0, -6, 0, 0, -6, -2);
}

export function lock(x: number, y: number, scale = 1) {
  if (scale !== 1) {
    const n = Math.max(1, Math.round(scale * 10));
    for (let i = -n; i <= n; i++) {
      const h = Math.round(Math.sqrt(n * n - i * i) * 0.8);
      r(x + i, y - 5 - h, 1, h, I);
    }
    r(x - n, y - 4, 2 * n + 1, 4, A);
    box(x - n - 1, y - 2, 2 * n + 3, 6, I, 1);
    r(x - n, y - 1, 2 * n + 1, 4, A);
    r(x, y, 1, 2, I);
    return;
  }
  for (let i = -3; i <= 3; i++) {
    const h = Math.round(Math.sqrt(10 - i * i));
    r(x + i, y - 9 - h, 1, h, I);
  }
  r(x - 3, y - 7, 7, 5, A);
  for (let i = -3; i <= 3; i++) r(x + i, y - 9 - Math.round(Math.sqrt(10 - i * i)) + 1, 1, 1, L);
  box(x - 6, y - 5, 13, 11, I, 2);
  r(x - 5, y - 4, 11, 9, A);
  r(x - 5, y - 4, 11, 2, '#d4f3ff');
  r(x - 4, y + 3, 9, 2, F);
  r(x - 1, y - 1, 3, 4, I);
  r(x, y, 1, 2, '#d4f3ff');
}

export function mapTitle(focus: number, best: number[], showWorld: number) {
  r(0, 0, 400, 30, I);
  r(0, 2, 400, 26, D);
  r(0, 2, 400, 2, O);
  r(0, 28, 400, 2, U);
  text('ALLOTMENT', 10, 8, 1, C, 1, 1);
  const label = worlds[showWorld].name.toUpperCase();
  text(label, 86, 8, 1, Y, 1, 1);
  const room = 86 + label.length * 6;
  if (showWorld > 0) p(Y, 78, 13, 84, 8, 78, 18);
  if (showWorld < worlds.length - 1) p(Y, room + 6, 8, room + 12, 13, room + 6, 18);
  const done = best.filter((v, i) => v > 0 && plots[i].world === showWorld).length;
  word(`${done}/8`, 352, 12, 1, C, 1, 1);
  word(String(focus + 1).padStart(2, '0'), 386, 12, 1, Y, 1, 1);
}
