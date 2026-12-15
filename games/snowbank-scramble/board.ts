import { A, C, F, H, I, K, L, M, O, P, S, U, W, Y, box, d, e, fx, g, gleam, layer, line, r, ring } from './art/pen';
import { measure, text, word } from './art/letters';
import { allotment, dibble, drift, find, X, Ypos } from './art/plot';
import { BAR_BOTTOM, flurry, frame } from './art/frame';
import { crab, grub, walker } from './art/sprites';
import { DOWN, FIND, LEFT, RIGHT, SNOW, UP, type Actor, type State } from './sim/index';
import { plots } from './sim/plots';
import type { Sound } from './sound';

/** A one- or two-line notice on the field: ink box, one light rule, one 1 px shadow. */
export function banner(lines: string[], y: number, colour = C) {
  const rows = lines.filter(Boolean).slice(0, 2);
  if (!rows.length) return;
  const w = Math.max(...rows.map(row => measure(row))) + 18;
  const x = Math.round(275 - w / 2), h = rows.length === 1 ? 13 : 24;
  r(x + 2, y + h, w, 1, K);
  r(x, y, w, h, I);
  r(x, y, w, 1, U);
  rows.forEach((row, i) => word(row, 275, y + 3 + i * 10, 1, i ? L : colour, 0, 1));
}

export const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const plotNumber = (level: number) => String(level + 1).padStart(2, '0');

/** A flat heart: two lobes and a point, in two values. */
function heart(x: number, y: number, full: boolean) {
  const c = full ? P : '#6a4a63', l = full ? S : '#7a5573';
  for (const dx of [-3, 3]) { e(x + dx, y - 2, 3, 3, c); e(x + dx - 1, y - 3, 2, 1, l); }
  for (let j = 0; j < 6; j++) r(x - 5 + j, y + 1 + j, 11 - 2 * j, 1, c);
  d(x - 1, y + 5, I);
}

function bulb(x: number, y: number, full: boolean) {
  ring(x, y + 2, 4, 5, full ? O : '#6a4a63');
  e(x, y + 2, 2, 3, full ? H : '#8a5f7a');
  e(x - 1, y + 1, 1, 2, full ? C : '#a07a92');
  line(I, 2, x, y - 3, x + 1, y - 6);
  d(x + 1, y - 6, full ? M : '#5f8f7a');
}

/** The top plank: plot, wave, finds, hearts, clock, pause. */
function hud(s: State, practice: boolean) {
  text(practice ? 'SOLO' : 'PLOT', 14, 9, 1, C, 1, 1);
  text(practice ? '--' : plotNumber(s.level), 14, 18, 2, W, 1, 1);
  text('WAVE', 84, 9, 1, C, 1, 1);
  text(`${s.wave + 1}/${plots[s.level].waves.length}`, 84, 18, 2, W, 1, 1);
  const total = plots[s.level].waves[s.wave].length, dug = total - s.left;
  bulb(166, 14, true);
  text(`${dug}/${total}`, 178, 18, 2, Y, 1, 1);
  for (let i = 0; i < 3; i++) heart(254 + i * 18, 14, i < s.hearts);
  ring(330, 14, 6, 6, C); r(330, 8, 1, 6, C); r(330, 14, 4, 1, C);
  text(time(Math.floor(s.tick / 10)), 342, 18, 2, W, 1, 1);
  text(`PAR ${time(plots[s.level].par)}`, 432, 15, 1, A, 1, 1);
  box(500, 8, 38, 24, I, 2); r(502, 10, 34, 20, '#7a4b39'); r(502, 10, 34, 2, '#9b6449');
  for (const x of [512, 522]) { r(x, 14, 4, 12, I); r(x, 14, 3, 11, C); }
}

/** The bottom plank: the wave's seed shelf, then the two control legends. */
function shelf(s: State, two: boolean) {
  const total = plots[s.level].waves[s.wave].length, dug = total - s.left;
  const n = Math.min(total, 8);
  for (let i = 0; i < n; i++) bulb(66 + i * 18, BAR_BOTTOM + 20, i < dug);
  text('FOUND', 14, BAR_BOTTOM + 16, 1, C, 1, 1);
  const legend = two ? 'PURL: WASD + SPACE     RUSK: ARROWS + ENTER' : 'WASD OR ARROWS TO MOVE    SPACE OR ENTER FOR SNOW';
  text(legend, 536 - measure(legend), BAR_BOTTOM + 16, 1, '#c5d2e2', 0, 1);
}

interface Effect { index: number; at: number; kind: 'dig'|'rise'|'smash' }
function burst(effect: Effect, age: number) {
  const x = X(effect.index), y = Ypos(effect.index);
  const n = fx() > 1 ? 7 : fx() ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const dx = Math.round((i - 3) * age / 50), dy = Math.round(age * (age - 400) / (1800 + (i % 3) * 800));
    if (effect.kind === 'dig') gleam(x + dx, y + dy - i, age < 220 ? 2 : 1, i % 2 ? Y : W);
    else {
      const k = age < 250 ? 3 : 2;
      ring(x + dx, y + dy + i, k, k, L, F);
      d(x + dx, y + dy + i - 1, W);
    }
  }
}

function marker(x: number, y: number, dir: number, color: string) {
  const dx = dir === LEFT ? -1 : dir === RIGHT ? 1 : 0, dy = dir === UP ? -1 : dir === DOWN ? 1 : 0;
  const cx = x + dx * 17, cy = y + dy * (dir === UP ? 29 : 15);
  for (let i = 0; i < 4; i++) {
    const a = cx + dx * i, b = cy + dy * i, w = 5 - i;
    line(I, 2, a - dy * w, b - dx * w, a + dy * w, b + dx * w);
    line(color, 1, a - dy * (w - 1), b - dx * (w - 1), a + dy * (w - 1), b + dx * (w - 1));
  }
}

interface Atlas {
  banks: HTMLCanvasElement[];
  actors: HTMLCanvasElement[];
  bugs: HTMLCanvasElement[];
  hunter: HTMLCanvasElement;
  surround: HTMLCanvasElement;
}
let atlas: Atlas | undefined;
function sheets(): Atlas {
  return atlas ??= {
    banks: [0, 1, 2].map(n => layer(32, 32, () => drift(n))),
    actors: [false, true].map(b => layer(32, 40, () => walker(16, 24, b))),
    bugs: [false, true].map(b => layer(32, 32, () => grub(16, 16, b))),
    hunter: layer(32, 32, () => crab(16, 16)),
    surround: frame(),
  };
}

export class Board {
  /** Build the shared sprite sheets and the field surround once, for the preloader. */
  static prepare() { sheets(); }
  private background: HTMLCanvasElement;
  private atlas = sheets();
  private ground: Uint8Array;
  private positions: { x: number; y: number }[] = [];
  private effects: Effect[] = [];
  private hearts: number;
  private wave: number;
  private waveStart = 0;
  private last = 0;
  private bar?: HTMLCanvasElement;
  private barKey = '';

  constructor(s: State) {
    this.background = layer(550, 400, () => allotment(s.level));
    this.ground = s.ground.slice();
    this.hearts = s.hearts;
    this.wave = s.wave;
  }
  private update(s: State, now: number, sound: Sound) {
    if (this.wave !== s.wave) { this.wave = s.wave; this.waveStart = now; }
    if (this.hearts > s.hearts) sound.hurt();
    this.hearts = s.hearts;
    const changed = new Set<Effect['kind']>();
    for (let i = 0; i < s.ground.length; i++) {
      const before = this.ground[i], after = s.ground[i];
      if (before === after) continue;
      this.ground[i] = after;
      if (!before && after === FIND) continue;
      const kind = before === FIND ? 'dig' : before === SNOW ? 'smash' : 'rise';
      const distance = Math.min(...s.players.map(p => Math.abs(X(i) - 51 - p.x * 32) + Math.abs(Ypos(i) - 58 - p.y * 32))) / 32;
      this.effects.push({ index: i, kind, at: now + Math.min(160, distance * 20) });
      changed.add(kind);
    }
    if (changed.has('rise')) sound.raise();
    if (changed.has('smash')) sound.smash();
    if (changed.has('dig')) sound.dig();
    this.effects = this.effects.filter(f => now - f.at < 380);
  }
  private follow(a: Actor, i: number, speed: number) {
    const x = X(0) + a.x * 32, y = Ypos(0) + a.y * 32;
    const pos = this.positions[i] ??= { x, y };
    const len = Math.hypot(x - pos.x, y - pos.y);
    const amount = len > 48 || len === 0 ? 1 : Math.min(1, speed / len);
    pos.x += (x - pos.x) * amount;
    pos.y += (y - pos.y) * amount;
    return { x: Math.round(pos.x), y: Math.round(pos.y), moving: len > 1 };
  }
  draw(s: State, now: number, sound: Sound, seat: number, two: boolean, practice: boolean, coached = false) {
    const dt = Math.max(1, Math.min(now - this.last, 60));
    this.last = now;
    this.update(s, now, sound);
    g.drawImage(this.background, 0, 0);
    for (let i = 0; i < s.ground.length; i++) {
      const x = X(i), y = Ypos(i);
      if (s.ground[i] === SNOW) {
        const rise = this.effects.find(f => f.index === i && f.kind === 'rise');
        const height = rise ? Math.round(Math.min(32, Math.max(0, now - rise.at) / 5)) : 32;
        g.drawImage(this.atlas.banks[i % 3], x - 16, y + 16 - height, 32, height);
      } else if (s.ground[i] === FIND) {
        dibble(x, y);
        find(x, y - 5 + Math.round(Math.sin(now / 270 + i)), s.wave);
        if ((Math.floor(now / 220) + i) % 9 === 0) gleam(x + 7, y - 11, 2, W);
      }
    }
    for (const f of this.effects) if (f.kind !== 'rise' && now >= f.at) burst(f, now - f.at);
    s.pests.forEach((a, i) => {
      const { x, y, moving } = this.follow(a, i + 2, dt * (a.kind === 'crab' ? 0.055 : 0.077));
      const art = a.kind === 'crab' ? this.atlas.hunter : this.atlas.bugs[Number(a.dir === LEFT)];
      g.drawImage(art, x - 16, y - 16 - Number(moving && Math.floor(now / 85) % 2));
    });
    for (const i of [1 - seat, seat]) {
      const a = s.players[i];
      if (!a) continue;
      const pos = this.follow(a, i, dt * 0.15);
      const x = pos.x, y = pos.y - Number(pos.moving && Math.floor(now / 90) % 2) * 2;
      if (!a.grace || Math.floor(now / 95) % 3) {
        g.save();
        g.translate(x, y);
        g.scale((a.dir === LEFT || (a.dir !== RIGHT && i === 1)) !== (i === 1) ? -1 : 1, 1);
        g.drawImage(this.atlas.actors[i], -16, -24 + (a.shovel ? 2 : 0));
        g.restore();
      }
      if (two || seat === i) marker(x, y, a.dir, i ? A : Y);
      if (s.tick < 19 && s.players.length === 2) word(two ? (i ? 'RUSK' : 'PURL') : i === seat ? 'YOU' : 'PAL', x, y - 32, 1, i ? L : Y, 1, 1);
    }
    g.drawImage(this.atlas.surround, 0, 0);
    flurry(now);
    const key = `${s.wave}:${s.left}:${s.hearts}:${Math.floor(s.tick / 10)}:${two}`;
    if (!this.bar || key !== this.barKey) {
      this.bar = layer(550, 400, () => { hud(s, practice); shelf(s, two); });
      this.barKey = key;
    }
    g.drawImage(this.bar, 0, 0);
    if (coached) return;
    const hint = this.waveStart && now - this.waveStart < 1500 ? 'DIG UP THE ACORNS!'
      : s.tick < 30 ? `${two ? 'FACE AND PRESS' : seat ? 'PRESS ENTER' : 'PRESS SPACE'} - SNOW`
      : practice && s.tick % 40 < 20 ? 'SEARCHING FOR A PARTNER...' : '';
    if (hint) banner([hint], 336);
  }
}
