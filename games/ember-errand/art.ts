/** Ember Errand art: Flash-era cartoon drawing on Canvas 2D (flat fills, one cel shadow, thick ink). */
import { EMBER_R, SPARK_R, WORLD_H, WORLD_W, type Solid, type ZoneDef } from './physics';
import {
  clamp01,
  cloud,
  easeOutBack,
  ellipsePath,
  eyes,
  hills,
  hudText,
  inked,
  lightOf,
  mouth,
  rng,
  shadowOf,
  silhouette,
  sky,
  squash,
  wobblyRect,
  type Box,
} from './flash-art';

export type Ctx = CanvasRenderingContext2D;

/** One ink for everything, plus the Frostwood's materials. */
export const INK = '#1e1030';
export const C = {
  skyTop: '#3fb8ff',
  skyLow: '#dff6ff',
  ember: '#ff8a1f',
  emberShade: '#e2502a',
  flame: '#ffcf2e',
  flameShade: '#ff9f1c',
  flameOuter: '#ff6b3d',
  ice: '#9eeeff',
  wood: '#c98143',
  stone: '#a7aef0',
  fungus: '#ff5fa2',
  stalk: '#fff3cf',
  water: '#3fb6ff',
  thorn: '#8a5cff',
  thornTip: '#efe6ff',
  pot: '#2fb5a6',
  snow: '#ffffff',
  snowShade: '#d3defc',
  snowInk: '#7f8fd0',
  rope: '#e0a25c',
  coin: '#ffcf2e',
  cream: '#fff3cf',
  lime: '#7bd23a',
  sky: '#4fc3ff',
  pink: '#ff5fa2',
  locked: '#c9c2df',
};

export type Mood = 'calm' | 'happy' | 'worried' | 'scared';

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ backdrop */

/** Sky and clouds (opaque). Cached once. */
export function paintSky(ctx: Ctx): void {
  sky(ctx, WORLD_W, WORLD_H, C.skyTop, C.skyLow);
  cloud(ctx, 120, 92, 46, { seed: 3 });
  cloud(ctx, 420, 58, 34, { seed: 8 });
  cloud(ctx, 700, 110, 52, { seed: 5 });
  cloud(ctx, 905, 48, 30, { seed: 11 });
}

/** Snowy mountains, rolling snow hills and chunky pines (transparent). Cached once. */
export function paintLand(ctx: Ctx, opts: { ground?: boolean; soft?: boolean } = {}): void {
  const r = rng(21);
  const soft = opts.soft === true;
  ctx.save();
  const peaks: Array<[number, number, number]> = [[-40, 300, 150], [150, 250, 180], [360, 290, 150], [560, 240, 190], [770, 280, 160], [960, 250, 170]];
  for (const [px, top, half] of peaks) {
    const base = 420;
    const m = new Path2D();
    m.moveTo(px - half, base);
    m.quadraticCurveTo(px - half * 0.25, top + 10, px, top);
    m.quadraticCurveTo(px + half * 0.25, top + 10, px + half, base);
    m.closePath();
    ctx.fillStyle = '#b6c4fb';
    ctx.fill(m);
    ctx.save();
    ctx.clip(m);
    ctx.fillStyle = '#9fb0f2';
    ctx.fillRect(px, top - 10, half + 10, base - top + 20);
    const cap = new Path2D();
    cap.moveTo(px - half, top + 60);
    for (let k = 0; k <= 6; k++) cap.lineTo(px - half * 0.5 + k * (half / 6), top + 44 + (k % 2) * 14);
    cap.lineTo(px + half, top + 60);
    cap.lineTo(px + half, top - 20);
    cap.lineTo(px - half, top - 20);
    cap.closePath();
    ctx.fillStyle = '#f4f7ff';
    ctx.fill(cap);
    ctx.restore();
  }
  ctx.restore();
  hills(ctx, WORLD_W, WORLD_H, 420, 22, '#e9effe', { seed: 4, ink: '#a8b6ea', rim: true });
  for (let x = -10; x < WORLD_W + 20; x += 34 + r() * 30) pine(ctx, x, 432 + r() * 14, 46 + r() * 22, soft ? '#9ad8b6' : '#6cc79a', null);
  hills(ctx, WORLD_W, WORLD_H, 470, 18, '#f4f8ff', { seed: 12, ink: '#9fb0e6', rim: true });
  for (let x = -20; x < WORLD_W + 30; x += 52 + r() * 60) {
    if (r() < 0.35) continue;
    pine(ctx, x, 488 + r() * 16, 74 + r() * 40, soft ? '#86d3a6' : '#3fae6a', soft ? '#5b9c86' : INK);
  }
  if (opts.ground !== false) snowStrip(ctx, WORLD_W, 566, 60);
}

/** Chunky three-tier pine with snow on each tier. */
export function pine(ctx: Ctx, x: number, baseY: number, h: number, fill: string, ink: string | null): void {
  const w = h * 0.62;
  const line = ink ? Math.max(2, h * 0.035) : 0;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const trunk = wobblyRect(x - w * 0.09, baseY - h * 0.16, w * 0.18, h * 0.2, 2);
  ctx.fillStyle = '#9a5a2c';
  ctx.fill(trunk);
  if (ink) {
    ctx.lineWidth = line;
    ctx.strokeStyle = ink;
    ctx.stroke(trunk);
  }
  for (let i = 0; i < 3; i++) {
    const ty = baseY - h * (0.12 + i * 0.27);
    const tw = w * (1 - i * 0.24);
    const th = h * 0.42;
    const p = new Path2D();
    p.moveTo(x, ty - th);
    p.quadraticCurveTo(x + tw * 0.2, ty - th * 0.5, x + tw / 2, ty);
    p.quadraticCurveTo(x, ty + th * 0.12, x - tw / 2, ty);
    p.quadraticCurveTo(x - tw * 0.2, ty - th * 0.5, x, ty - th);
    p.closePath();
    ctx.fillStyle = fill;
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = shadowOf(fill, 0.3);
    ctx.fillRect(x + tw * 0.08, ty - th, tw, th * 1.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - tw, ty - th);
    ctx.lineTo(x + tw, ty - th);
    ctx.lineTo(x + tw, ty - th * 0.62);
    for (let k = 4; k >= 0; k--) ctx.lineTo(x - tw / 2 + (k / 4) * tw, ty - th * (k % 2 ? 0.5 : 0.62) + (Math.abs(k - 2) * th) / 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (ink) {
      ctx.lineWidth = line;
      ctx.strokeStyle = ink;
      ctx.stroke(p);
    }
  }
  ctx.restore();
}

/** The title hero's snowy knoll. */
export function paintKnoll(ctx: Ctx): void {
  const knoll = new Path2D();
  knoll.moveTo(-10, WORLD_H + 10);
  knoll.lineTo(-10, 540);
  knoll.bezierCurveTo(200, 520, 300, 488, 480, 486);
  knoll.bezierCurveTo(660, 488, 760, 520, 970, 536);
  knoll.lineTo(970, WORLD_H + 10);
  knoll.closePath();
  ctx.save();
  ctx.fillStyle = C.snow;
  ctx.fill(knoll);
  ctx.save();
  ctx.clip(knoll);
  ctx.fillStyle = C.snowShade;
  ctx.translate(0, 34);
  ctx.fill(knoll);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.snowInk;
  ctx.stroke(knoll);
  ctx.restore();
}

/** Scalloped snow drift along the bottom, like the kit's grass strip but in snow. */
export function snowStrip(ctx: Ctx, w: number, y: number, depth: number): void {
  const p = new Path2D();
  p.moveTo(-10, y + depth);
  p.lineTo(-10, y);
  const step = 34;
  for (let x = -10; x < w + step; x += step) p.quadraticCurveTo(x + step / 2, y - 9, x + step, y);
  p.lineTo(w + 10, y + depth);
  p.closePath();
  ctx.save();
  ctx.fillStyle = C.snow;
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = C.snowShade;
  ctx.fillRect(-10, y + 16, w + 20, depth);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.snowInk;
  ctx.stroke(p);
}

/* ------------------------------------------------------------------ level props */

function snowCap(ctx: Ctx, x0: number, x1: number, y: number, depth: number, seed: number): void {
  const r = rng(seed);
  const p = new Path2D();
  p.moveTo(x0 - 2, y + 2);
  const n = Math.max(2, Math.round((x1 - x0) / 16));
  p.bezierCurveTo(x0 - 3, y - depth, x0 + 4, y - depth - 3, x0 + (x1 - x0) * 0.2, y - depth - 2);
  p.lineTo(x1 - (x1 - x0) * 0.2, y - depth - 2);
  p.bezierCurveTo(x1 - 4, y - depth - 3, x1 + 3, y - depth, x1 + 2, y + 2);
  for (let k = n; k >= 0; k--) {
    const px = x0 + ((x1 - x0) * k) / n;
    p.lineTo(px, y + 2 + (k % 2 ? 3 + r() * 4 : 0));
  }
  p.closePath();
  ctx.fillStyle = C.snow;
  ctx.fill(p);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke(p);
}

/** Thin walls are snowy logs, thick ones snowy periwinkle stone blocks. Static: drawn into the level cache. */
export function drawWall(ctx: Ctx, s: Solid): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const w = s.w;
  const h = s.h;
  const b: Box = { x: -w / 2, y: -h / 2, w, h };
  const thin = Math.min(w, h) <= 26;
  if (thin) {
    const path = wobblyRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.45, 0.6, s.index + 3);
    inked(ctx, path, C.wood, { b, ink: INK, line: 3, shade: 0.3, gloss: false });
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = shadowOf(C.wood, 0.35);
    ctx.lineWidth = 2;
    const r = rng(s.index * 7 + 1);
    if (w >= h) {
      for (let k = 0; k < w / 70; k++) {
        const gx = -w / 2 + 14 + r() * (w - 40);
        ctx.beginPath();
        ctx.moveTo(gx, -h * 0.12);
        ctx.lineTo(gx + 18 + r() * 20, -h * 0.12);
        ctx.stroke();
      }
    } else {
      for (let k = 0; k < h / 70; k++) {
        const gy = -h / 2 + 14 + r() * (h - 40);
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, gy);
        ctx.lineTo(-w * 0.1, gy + 18 + r() * 20);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke(path);
  } else {
    const path = wobblyRect(-w / 2, -h / 2, w, h, 7, 1, s.index + 5);
    inked(ctx, path, C.stone, { b, ink: INK, line: 3.5, shade: Math.min(0.12, 14 / Math.max(w, h)), gloss: false });
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = shadowOf(C.stone, 0.3);
    ctx.lineWidth = 3;
    const row = 28;
    for (let y = -h / 2 + row; y < h / 2 - 4; y += row) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, y);
      ctx.lineTo(w / 2 - 6, y);
      ctx.stroke();
    }
    for (let y = -h / 2, k = 0; y < h / 2 - 4; y += row, k++) {
      for (let x = -w / 2 + 26 + (k % 2) * 24; x < w / 2 - 10; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x, Math.min(h / 2 - 4, y + row - 5));
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.stroke(path);
  }
  if (Math.abs(Math.cos(s.angle)) > 0.6 && w > 24) snowCap(ctx, -w / 2, w / 2, -h / 2, 6, s.index * 13 + 2);
  else if (h > w && w > 8) snowCap(ctx, -w / 2, w / 2, -h / 2, 5, s.index * 5 + 9);
  ctx.restore();
}

/** Frost thorns: grape bramble with pale icy spikes. Static. */
export function drawThorns(ctx: Ctx, z: ZoneDef): void {
  const [x, y, w, h] = z;
  const vertical = h > w;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const spikes = new Path2D();
  if (!vertical) {
    const n = Math.max(2, Math.round(w / 18));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const bx = x + i * step;
      const tip = y - 7 - ((i * 7) % 3) * 3;
      spikes.moveTo(bx, y + 12);
      spikes.lineTo(bx + step / 2, tip);
      spikes.lineTo(bx + step, y + 12);
      spikes.closePath();
    }
  } else {
    const n = Math.max(2, Math.round(h / 18));
    const step = h / n;
    for (let i = 0; i < n; i++) {
      const by = y + i * step;
      spikes.moveTo(x + 12, by);
      spikes.lineTo(x - 7 - ((i * 7) % 3) * 3, by + step / 2);
      spikes.lineTo(x + 12, by + step);
      spikes.closePath();
    }
  }
  ctx.fillStyle = C.thornTip;
  ctx.fill(spikes);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke(spikes);
  const top = vertical ? y : y + Math.min(10, h * 0.5);
  const left = vertical ? x + Math.min(10, w * 0.5) : x;
  const body = wobblyRect(left, top, x + w - left, y + h - top + 8, 6, 1, Math.round(x + y));
  inked(ctx, body, C.thorn, { b: { x: left, y: top, w: x + w - left, h: y + h - top }, ink: INK, line: 3, shade: 0.25, gloss: false });
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = lightOf(C.thorn, 0.35);
  const r = rng(Math.round(x * 3 + y));
  for (let i = 0; i < (w * h) / 500; i++) {
    ctx.beginPath();
    ctx.arc(left + r() * (x + w - left), top + 6 + r() * (y + h - top), 2 + r() * 2.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** Flat cel-shaded ice. `sel` 0..1 outlines the picked block in sunflower yellow. */
export function drawIce(ctx: Ctx, s: Solid, sel: number, t: number): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  ctx.lineJoin = 'round';
  const w = s.w;
  const h = s.h;
  const path = wobblyRect(-w / 2, -h / 2, w, h, Math.min(5, w / 3, h / 3), 0.5, s.index + 40);
  if (sel > 0) {
    ctx.lineWidth = 15 + sel * 3;
    ctx.strokeStyle = INK;
    ctx.stroke(path);
    ctx.lineWidth = 10 + sel * 3;
    ctx.strokeStyle = C.flame;
    ctx.stroke(path);
  }
  inked(ctx, path, C.ice, { b: { x: -w / 2, y: -h / 2, w, h }, ink: INK, line: 3, shade: 0.24, gloss: false, shadow: '#5fc3f0' });
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const horiz = w >= h;
  for (const [off, thick] of [[0.18, 7], [0.32, 3]] as const) {
    ctx.beginPath();
    if (horiz) {
      const px = -w / 2 + w * off;
      ctx.moveTo(px, -h / 2 - 2);
      ctx.lineTo(px + thick, -h / 2 - 2);
      ctx.lineTo(px + thick - h * 0.5, h / 2 + 2);
      ctx.lineTo(px - h * 0.5, h / 2 + 2);
    } else {
      const py = -h / 2 + h * off;
      ctx.moveTo(-w / 2 - 2, py);
      ctx.lineTo(-w / 2 - 2, py + thick);
      ctx.lineTo(w / 2 + 2, py + thick + w * 0.5);
      ctx.lineTo(w / 2 + 2, py + w * 0.5);
    }
    ctx.fill();
  }
  const shine = ((t * 0.35) % 1.6) - 0.3;
  if (shine > 0 && shine < 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    if (horiz) ctx.rect(-w / 2 + shine * w, -h / 2, 6, h);
    else ctx.rect(-w / 2, -h / 2 + shine * h, w, 6);
    ctx.fill();
  }
  ctx.strokeStyle = '#4fb0e0';
  ctx.lineWidth = 2;
  const r = rng(s.index * 31 + 7);
  ctx.beginPath();
  if (horiz) {
    let px = -w / 2 + w * (0.55 + r() * 0.2);
    ctx.moveTo(px, -h / 2);
    for (let k = 1; k <= 3; k++) {
      px += (r() - 0.5) * 10;
      ctx.lineTo(px, -h / 2 + (h * k) / 3);
    }
  } else {
    let py = -h / 2 + h * (0.55 + r() * 0.2);
    ctx.moveTo(-w / 2, py);
    for (let k = 1; k <= 3; k++) {
      py += (r() - 0.5) * 10;
      ctx.lineTo(-w / 2 + (w * k) / 3, py);
    }
  }
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke(path);
  ctx.restore();
}

/** Drum fungus: a bubblegum cap with a face on its stalk. `sq` 0..1 animates a bounce. */
export function drawSpring(ctx: Ctx, s: Solid, sq: number, t: number): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const k = 1 - sq * 0.45;
  const wide = 1 + sq * 0.12;
  const w = s.w;
  const h = s.h;
  const sw = Math.max(26, w * 0.3);
  const stalk = wobblyRect(-sw / 2, h / 2 - 6, sw, 30, 9, 1, s.index + 70);
  const cap = new Path2D();
  const rx = (w / 2 + 6) * wide;
  const ry = (h + 4) * k;
  cap.ellipse(0, h / 2, rx, ry, 0, Math.PI, 0);
  cap.quadraticCurveTo(rx * 0.6, h / 2 + 7, 0, h / 2 + 7);
  cap.quadraticCurveTo(-rx * 0.6, h / 2 + 7, -rx, h / 2);
  cap.closePath();
  silhouette(ctx, [stalk, cap], INK, 2.2);
  inked(ctx, stalk, C.stalk, { b: { x: -sw / 2, y: h / 2 - 6, w: sw, h: 30 }, ink: INK, line: 2.5, shade: 0.2, gloss: false });
  const fy = h / 2 + 15;
  if (sq > 0.25) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 9, fy - 3);
      ctx.lineTo(side * 4, fy);
      ctx.lineTo(side * 9, fy + 3);
      ctx.stroke();
    }
  } else {
    eyes(ctx, 0, fy, 3.8, { lookY: -0.8, ink: INK, line: 1.6, blink: Math.sin(t * 1.3 + s.index * 2) > 0.97 ? 1 : 0 });
  }
  inked(ctx, cap, C.fungus, { b: { x: -rx, y: h / 2 - ry, w: rx * 2, h: ry + 7 }, ink: INK, line: 3, shade: 0.18, gloss: true });
  ctx.save();
  ctx.clip(cap);
  ctx.fillStyle = C.cream;
  for (const [px, py, pr] of [[-0.55, 0.45, 0.13], [-0.1, 0.78, 0.16], [0.42, 0.5, 0.11], [0.72, 0.2, 0.08]] as const) {
    ctx.beginPath();
    ctx.ellipse(px * rx, h / 2 - py * ry, pr * rx * 0.55, Math.max(1, pr * rx * 0.4 * k), 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** Meltwater: flat blue water with a wavy lit top band. */
export function drawPool(ctx: Ctx, z: ZoneDef, t: number): void {
  const [x, y, w, h] = z;
  const top = (px: number) => y + Math.sin(px / 18 + t * 2.4) * 2.5;
  const p = new Path2D();
  p.moveTo(x, y + h + 6);
  for (let px = x; px <= x + w; px += 8) p.lineTo(px, top(px));
  p.lineTo(x + w, top(x + w));
  p.lineTo(x + w, y + h + 6);
  p.closePath();
  ctx.save();
  ctx.fillStyle = C.water;
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = shadowOf(C.water, 0.22);
  ctx.fillRect(x, y + 14, w, h);
  ctx.fillStyle = '#c8f1ff';
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  for (let px = x; px <= x + w; px += 8) ctx.lineTo(px, top(px) + 5);
  ctx.lineTo(x + w, y - 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < w / 70; i++) {
    const px = x + 20 + ((i * 70 + t * 18) % Math.max(1, w - 40));
    ctx.beginPath();
    ctx.moveTo(px, y + 22 + (i % 2) * 10);
    ctx.lineTo(px + 16, y + 22 + (i % 2) * 10);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke(p);
}

/** Steam vent: a pale rising column over a stone grate with glowing slots. */
export function drawVent(ctx: Ctx, z: ZoneDef, t: number): void {
  const [x, y, w, h] = z;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const px = x + w * (0.25 + i * 0.25);
    const phase = (t * 90 + i * 70) % 120;
    for (let py0 = y + h - 20 - phase; py0 > y + 60; py0 -= 120) {
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const py = py0 - k * 9;
        const off = Math.sin(py / 22 + i * 2) * 5;
        if (k === 0) ctx.moveTo(px + off, py);
        else ctx.lineTo(px + off, py);
      }
      ctx.stroke();
    }
  }
  const g = wobblyRect(x - 8, y + h - 16, w + 16, 22, 6, 1, Math.round(x));
  inked(ctx, g, C.stone, { b: { x: x - 8, y: y + h - 16, w: w + 16, h: 22 }, ink: INK, line: 3, shade: 0.25, gloss: false });
  const n = Math.max(3, Math.round(w / 26));
  for (let i = 0; i < n; i++) {
    const sx = x + 6 + (i + 0.5) * ((w - 12) / n);
    ctx.fillStyle = Math.sin(t * 6 + i) > 0 ? C.flame : C.flameShade;
    ctx.beginPath();
    ctx.ellipse(sx, y + h - 6, Math.min(8, (w - 12) / n / 2 - 2), 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

/** Wooden peg with a snow cap and an iron ring. Static. */
export function drawAnchor(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y + 3, 5, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e8ecff';
  ctx.stroke();
  const peg = wobblyRect(x - 11, y - 12, 22, 14, 4, 0.5, Math.round(x));
  inked(ctx, peg, C.wood, { b: { x: x - 11, y: y - 12, w: 22, h: 14 }, ink: INK, line: 2.5, shade: 0.25, gloss: false });
  snowCap(ctx, x - 11, x + 11, y - 12, 3, Math.round(x + y));
  ctx.restore();
}

/** A fat twisted cord along pts. `sel` 0..1 lays a sunflower band under the picked one. */
export function drawCord(ctx: Ctx, pts: Array<{ x: number; y: number }>, from: number, to: number, sel: number): void {
  if (to - from < 1) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (sel > 0) {
    trace(ctx, pts, from, to, 16 + sel * 3, INK);
    trace(ctx, pts, from, to, 11 + sel * 3, C.flame);
  }
  trace(ctx, pts, from, to, 7.5, INK);
  trace(ctx, pts, from, to, 4, C.rope);
  ctx.setLineDash([4, 5]);
  trace(ctx, pts, from, to, 2, shadowOf(C.rope, 0.35));
  ctx.restore();
}

function trace(ctx: Ctx, pts: Array<{ x: number; y: number }>, from: number, to: number, width: number, color: string): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[from].x, pts[from].y);
  for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

/* ------------------------------------------------------------------ flames, stars */

/** A three-tongue cartoon flame standing on (cx, by), w wide and h tall. */
export function flamePath(cx: number, by: number, w: number, h: number, t: number, lean = 0, seed = 0): Path2D {
  const f1 = 1 + Math.sin(t * 11 + seed) * 0.07 + Math.sin(t * 6.3 + seed * 2) * 0.05;
  const f2 = 1 + Math.sin(t * 9 + seed + 1) * 0.12;
  const f3 = 1 + Math.sin(t * 8 + seed + 2.5) * 0.12;
  const L = lean * h;
  const p = new Path2D();
  p.moveTo(cx - w * 0.5, by);
  p.quadraticCurveTo(cx - w * 0.62, by - h * 0.4, cx - w * 0.42 + L * 0.4, by - h * 0.62 * f2);
  p.quadraticCurveTo(cx - w * 0.28, by - h * 0.45, cx - w * 0.16 + L * 0.2, by - h * 0.5);
  p.quadraticCurveTo(cx - w * 0.3 + L * 0.5, by - h * 0.85, cx + L, by - h * f1);
  p.quadraticCurveTo(cx + w * 0.3 + L * 0.5, by - h * 0.72, cx + w * 0.2 + L * 0.2, by - h * 0.52);
  p.quadraticCurveTo(cx + w * 0.34, by - h * 0.6, cx + w * 0.46 + L * 0.4, by - h * 0.68 * f3);
  p.quadraticCurveTo(cx + w * 0.66, by - h * 0.35, cx + w * 0.5, by);
  p.quadraticCurveTo(cx, by + h * 0.12, cx - w * 0.5, by);
  p.closePath();
  return p;
}

export function starPath(cx: number, cy: number, r: number, rot = 0, inner = 0.46): Path2D {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

/** Fat 5-point star (filled = sunflower, empty = parchment slot). */
export function drawStar(ctx: Ctx, cx: number, cy: number, r: number, filled: boolean, rot = 0): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const p = starPath(cx, cy, r, rot, 0.48);
  inked(ctx, p, filled ? C.flame : '#d9cdb0', { b: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 }, ink: INK, line: Math.max(2, r * 0.2), shade: 0.16, gloss: filled, shadow: filled ? C.flameShade : undefined });
  ctx.restore();
}

/** Sparks: little sunflower stars with a face, bobbing. */
export function drawSpark(ctx: Ctx, x: number, y: number, t: number, halo = true): void {
  const r = SPARK_R + 2;
  const bob = Math.sin(t * 3 + x * 0.05) * 2.5;
  const rot = Math.sin(t * 2 + x) * 0.18;
  ctx.save();
  if (halo) {
    ctx.fillStyle = 'rgba(255,207,46,0.3)';
    ctx.beginPath();
    ctx.arc(x, y + bob, r + 6 + Math.sin(t * 5 + x) * 1.5, 0, TAU);
    ctx.fill();
  }
  drawStar(ctx, x, y + bob, r, true, rot);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x - 3, y + bob + 1, 1.5, 2.2, 0, 0, TAU);
  ctx.ellipse(x + 3, y + bob + 1, 1.5, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ the ember */

export interface EmberOpts {
  r?: number;
  t: number;
  /** Distance rolled: turns the hot specks on the body. */
  roll?: number;
  /** Velocity in px per tick: leans the flame tuft. */
  vx?: number;
  lookX?: number;
  lookY?: number;
  blink?: number;
  mood?: Mood;
  /** squash(): < 0 flattens, > 0 stretches. */
  squash?: number;
  /** Mitten hands (title and menus only); the value is the wave amount. */
  arms?: number;
  line?: number;
}

/** The hero: a round tangerine ember with a flame tuft, big eyes and moods. */
export function drawEmber(ctx: Ctx, x: number, y: number, o: EmberOpts): void {
  const r = o.r ?? EMBER_R;
  const line = o.line ?? Math.max(2, r * 0.1);
  const t = o.t;
  const lean = Math.max(-0.45, Math.min(0.45, -(o.vx ?? 0) * 0.08));
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (o.squash) squash(ctx, x, y + r, o.squash);
  const flame = flamePath(x, y - r * 0.45, r * 1.25, r * 1.35, t, lean, 0);
  const body = ellipsePath(x, y, r, r);
  const parts = [flame, body];
  let hands: Path2D[] = [];
  if (o.arms !== undefined) {
    const wave = o.arms;
    hands = [
      ellipsePath(x - r * 1.04, y + r * 0.25, r * 0.25, r * 0.21, -0.4),
      ellipsePath(x + r * 1.02 + wave * r * 0.08, y + r * 0.2 - wave * r * 0.6, r * 0.25, r * 0.21, 0.4 - wave * 0.6),
    ];
    parts.push(...hands);
  }
  silhouette(ctx, parts, INK, line);
  const fb: Box = { x: x - r * 0.7, y: y - r * 1.8, w: r * 1.4, h: r * 1.35 };
  inked(ctx, flame, C.flame, { b: fb, ink: INK, line: line * 0.8, shade: 0.2, gloss: false, shadow: C.flameShade });
  for (const hnd of hands) inked(ctx, hnd, C.ember, { b: { x: x - r, y: y, w: r * 0.5, h: r * 0.42 }, ink: INK, line: line * 0.8, shade: 0.2, gloss: false, shadow: C.emberShade });
  inked(ctx, body, C.ember, { b: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, ink: INK, line: line * 0.8, shade: 0.15, gloss: true, shadow: C.emberShade });
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = lightOf(C.ember, 0.45);
  const a0 = (o.roll ?? 0) / r;
  for (let i = 0; i < 3; i++) {
    const a = a0 + (i * TAU) / 3 + 0.6;
    const px = x + Math.cos(a) * r * 0.68;
    const py = y + Math.sin(a) * r * 0.68;
    if (py < y - r * 0.2 && Math.abs(px - x) < r * 0.6) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 0.11, r * 0.08, a, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  face(ctx, x, y, r, line, o);
  ctx.restore();
}

function face(ctx: Ctx, x: number, y: number, r: number, line: number, o: EmberOpts): void {
  const mood = o.mood ?? 'calm';
  const lx = o.lookX ?? 0;
  const ly = o.lookY ?? 0;
  const ex = x + lx * r * 0.12;
  const ey = y - r * 0.1 + ly * r * 0.08;
  const er = r * 0.27;
  const il = Math.max(1.5, line * 0.55);
  ctx.fillStyle = 'rgba(255,95,162,0.45)';
  ctx.beginPath();
  ctx.ellipse(ex - r * 0.56, y + r * 0.28, r * 0.17, r * 0.1, 0, 0, TAU);
  ctx.ellipse(ex + r * 0.56, y + r * 0.28, r * 0.17, r * 0.1, 0, 0, TAU);
  ctx.fill();
  eyes(ctx, ex, ey, er, { lookX: lx, lookY: ly, blink: o.blink ?? 0, ink: INK, line: il, pupil: mood === 'scared' ? 0.42 : 0.62 });
  if (mood === 'worried' || mood === 'scared') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = il * 1.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ex + side * er * 0.4, ey - er * 1.5);
      ctx.lineTo(ex + side * er * 1.5, ey - er * 1.1);
      ctx.stroke();
    }
  }
  const my = y + r * 0.42;
  const mx = ex;
  ctx.lineCap = 'round';
  if (mood === 'happy') mouth(ctx, mx, my - r * 0.06, r * 0.56, 0.85, INK, il);
  else if (mood === 'scared') {
    ctx.fillStyle = '#5a1430';
    ctx.beginPath();
    ctx.ellipse(mx, my + r * 0.04, r * 0.13, r * 0.17, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = il;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (mood === 'worried') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = il * 1.2;
    ctx.beginPath();
    ctx.moveTo(mx - r * 0.22, my + r * 0.1);
    ctx.quadraticCurveTo(mx - r * 0.1, my - r * 0.04, mx, my + r * 0.06);
    ctx.quadraticCurveTo(mx + r * 0.1, my + r * 0.14, mx + r * 0.22, my);
    ctx.stroke();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = il * 1.2;
    ctx.beginPath();
    ctx.arc(mx, my - r * 0.12, r * 0.2, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ the brazier */

/**
 * The brazier: a teal pot with a face. It sleeps while cold, wakes and watches as the ember
 * gets close (`wake` 0..1), and grins once lit. Its rim sits where hearthSolids() puts the lips.
 */
export function drawHearth(ctx: Ctx, hx: number, hy: number, lit: number, t: number, wake = 0, look = { x: 0, y: 0 }, scale = 1, snore = true): void {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (lit > 0) {
    const k = easeOutBack(clamp01(lit), 2.2);
    ctx.fillStyle = 'rgba(255,207,46,0.25)';
    ctx.beginPath();
    ctx.arc(0, -40, 92 * k + Math.sin(t * 6) * 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,170,0.4)';
    ctx.beginPath();
    ctx.arc(0, -40, 62 * k + Math.sin(t * 6) * 2, 0, TAU);
    ctx.fill();
  }
  const coal = lit > 0 ? C.flameShade : '#8f88bd';
  for (let i = -2; i <= 2; i++) {
    const c = ellipsePath(i * 15, -22 - (2 - Math.abs(i)) * 3, 11, 8);
    inked(ctx, c, i % 2 ? coal : lit > 0 ? C.flame : '#a59ed0', { b: { x: i * 15 - 11, y: -30, w: 22, h: 16 }, ink: INK, line: 2.5, shade: 0.2, gloss: false });
  }
  if (lit > 0) {
    const k = easeOutBack(clamp01(lit), 2.4);
    const outer = flamePath(0, -16, 86 * k, 96 * k, t, Math.sin(t * 2.3) * 0.08, 3);
    const inner = flamePath(0, -16, 54 * k, 62 * k, t * 1.2, Math.sin(t * 2.7) * 0.1, 7);
    const core = flamePath(0, -16, 26 * k, 30 * k, t * 1.4, 0, 1);
    inked(ctx, outer, C.flameOuter, { b: { x: -43, y: -110, w: 86, h: 96 }, ink: INK, line: 3.5, shade: 0.12, gloss: false, shadow: '#e2402a' });
    ctx.fillStyle = C.flame;
    ctx.fill(inner);
    ctx.fillStyle = '#fff6cf';
    ctx.fill(core);
  }
  const body = new Path2D();
  body.moveTo(-48, -10);
  body.lineTo(48, -10);
  body.quadraticCurveTo(46, 34, 26, 38);
  body.lineTo(-26, 38);
  body.quadraticCurveTo(-46, 34, -48, -10);
  body.closePath();
  const rim = wobblyRect(-58, -22, 116, 16, 7, 0.6, 4);
  const feet = [ellipsePath(-24, 40, 11, 6), ellipsePath(24, 40, 11, 6)];
  silhouette(ctx, [body, rim, ...feet], INK, 2.6);
  for (const f of feet) inked(ctx, f, shadowOf(C.pot, 0.3), { b: { x: -11, y: 34, w: 22, h: 12 }, ink: INK, line: 2.5, shade: 0, gloss: false });
  inked(ctx, body, C.pot, { b: { x: -48, y: -10, w: 96, h: 48 }, ink: INK, line: 3, shade: 0.16, gloss: true });
  inked(ctx, rim, lightOf(C.pot, 0.25), { b: { x: -58, y: -22, w: 116, h: 16 }, ink: INK, line: 3, shade: 0.3, gloss: false, shadow: C.pot });
  snowCap(ctx, -58, -38, -22, 4, 3);
  snowCap(ctx, 38, 58, -22, 4, 6);
  const fy = 10;
  if (lit > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 11, fy + 3, 6, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    mouth(ctx, 0, fy + 9, 20, 0.9, INK, 2.5);
  } else if (wake > 0.5) {
    eyes(ctx, 0, fy, 7, { lookX: look.x, lookY: look.y, ink: INK, line: 2.2 });
    ctx.fillStyle = '#5a1430';
    ctx.beginPath();
    ctx.ellipse(0, fy + 17, 3.5, 4, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 11, fy - 1, 6, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, fy + 15);
    ctx.lineTo(4, fy + 15);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,95,162,0.45)';
  ctx.beginPath();
  ctx.ellipse(-25, fy + 10, 6, 3.5, 0, 0, TAU);
  ctx.ellipse(25, fy + 10, 6, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (snore && lit <= 0 && wake <= 0.5) drawSnore(ctx, hx, hy, t, scale);
}

/** The sleeping brazier's floating z's. */
export function drawSnore(ctx: Ctx, hx: number, hy: number, t: number, scale = 1): void {
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.6 + i * 0.5) % 1;
    ctx.globalAlpha = Math.min(1, (1 - ph) * 2.5);
    hudText(ctx, i ? 'Z' : 'z', hx + (46 + ph * 14) * scale, hy + (-32 - ph * 30) * scale, 16 + i * 4, '#ffffff', INK, 'center');
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ UI objects */

export type Glyph = 'sound' | 'mute' | 'restart' | 'back';

/** A yellow coin-disc icon button holding an ink glyph. */
export function coinButton(ctx: Ctx, cx: number, cy: number, r: number, glyph: Glyph, hover = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + hover * 0.12;
  ctx.scale(sc, sc);
  ctx.rotate(hover * 0.08);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const lip = r * 0.16;
  ctx.fillStyle = C.flameShade;
  ctx.beginPath();
  ctx.arc(0, lip, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  inked(ctx, ellipsePath(0, 0, r, r), C.coin, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: 3, shade: 0.12, gloss: true, shadow: C.flameShade });
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.16;
  const s = r * 0.5;
  if (glyph === 'sound' || glyph === 'mute') {
    ctx.translate(-s * 0.2, 0);
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, -s * 0.32);
    ctx.lineTo(-s * 0.4, -s * 0.32);
    ctx.lineTo(s * 0.15, -s * 0.85);
    ctx.lineTo(s * 0.15, s * 0.85);
    ctx.lineTo(-s * 0.4, s * 0.32);
    ctx.lineTo(-s * 0.9, s * 0.32);
    ctx.closePath();
    ctx.fill();
    if (glyph === 'sound') {
      ctx.beginPath();
      ctx.arc(s * 0.2, 0, s * 0.55, -0.8, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.2, 0, s * 0.95, -0.8, 0.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(s * 0.45, -s * 0.4);
      ctx.lineTo(s * 1.05, s * 0.4);
      ctx.moveTo(s * 1.05, -s * 0.4);
      ctx.lineTo(s * 0.45, s * 0.4);
      ctx.stroke();
    }
  } else if (glyph === 'restart') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.72, -2.6, 1.9);
    ctx.stroke();
    const a = -2.6;
    const ax = Math.cos(a) * s * 0.72;
    const ay = Math.sin(a) * s * 0.72;
    ctx.beginPath();
    ctx.moveTo(ax - s * 0.5, ay - s * 0.05);
    ctx.lineTo(ax + s * 0.15, ay - s * 0.45);
    ctx.lineTo(ax + s * 0.25, ay + s * 0.35);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, 0);
    ctx.lineTo(-s * 0.05, -s * 0.8);
    ctx.lineTo(-s * 0.05, -s * 0.32);
    ctx.lineTo(s * 0.85, -s * 0.32);
    ctx.lineTo(s * 0.85, s * 0.32);
    ctx.lineTo(-s * 0.05, s * 0.32);
    ctx.lineTo(-s * 0.05, s * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A keyboard key cap with a label, for How to Play and in-play prompts. Returns its width. */
export function keycap(ctx: Ctx, x: number, y: number, label: string, size = 34): number {
  ctx.save();
  ctx.font = '900 ' + Math.max(13, Math.round(size * 0.44)) + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
  const w = label === 'LEFT' || label === 'RIGHT' ? size : Math.max(size, ctx.measureText(label).width + size * 0.55);
  const lip = size * 0.16;
  ctx.lineJoin = 'round';
  const base = wobblyRect(x, y + lip, w, size - lip, 7, 0.4, label.length + 3);
  ctx.fillStyle = '#c9b98f';
  ctx.fill(base);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke(base);
  const top = wobblyRect(x, y, w, size - lip, 7, 0.4, label.length + 3);
  inked(ctx, top, C.cream, { b: { x, y, w, h: size - lip }, ink: INK, line: 3, shade: 0.12, gloss: false });
  ctx.fillStyle = INK;
  const cy = y + (size - lip) / 2;
  if (label === 'LEFT' || label === 'RIGHT') {
    const d = label === 'LEFT' ? -1 : 1;
    const a = size * 0.2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 + d * a, cy);
    ctx.lineTo(x + w / 2 - d * a * 0.8, cy - a);
    ctx.lineTo(x + w / 2 - d * a * 0.8, cy + a);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fill();
  } else {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, cy + 1);
  }
  ctx.restore();
  return w;
}

/** Fat bouncing arrow pointing down at (x, y). */
export function pointerArrow(ctx: Ctx, x: number, y: number, t: number, size = 18, color: string = C.flame): void {
  const b = Math.abs(Math.sin(t * 6)) * 6;
  ctx.save();
  ctx.translate(x, y - b);
  ctx.lineJoin = 'round';
  const p = new Path2D();
  p.moveTo(0, 0);
  p.lineTo(size * 0.75, -size * 0.75);
  p.lineTo(size * 0.3, -size * 0.75);
  p.lineTo(size * 0.3, -size * 1.5);
  p.lineTo(-size * 0.3, -size * 1.5);
  p.lineTo(-size * 0.3, -size * 0.75);
  p.lineTo(-size * 0.75, -size * 0.75);
  p.closePath();
  inked(ctx, p, color, { b: { x: -size * 0.75, y: -size * 1.5, w: size * 1.5, h: size * 1.5 }, ink: INK, line: 3, shade: 0.18, gloss: false, shadow: C.flameShade });
  ctx.restore();
}

/** A snowy wooden sign: horizontal planks, nails, a snow cap. */
export function woodSign(ctx: Ctx, b: Box, seed = 1): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const path = wobblyRect(b.x, b.y, b.w, b.h, 10, 1.5, seed);
  ctx.fillStyle = 'rgba(30,16,48,0.3)';
  ctx.save();
  ctx.translate(5, 7);
  ctx.fill(path);
  ctx.restore();
  inked(ctx, path, C.wood, { b, ink: INK, line: 4, shade: Math.min(0.1, 10 / b.h), gloss: false });
  ctx.save();
  ctx.clip(path);
  const planks = Math.max(1, Math.round(b.h / 44));
  ctx.strokeStyle = shadowOf(C.wood, 0.4);
  ctx.lineWidth = 3;
  for (let i = 1; i < planks; i++) {
    const y = b.y + (b.h * i) / planks;
    ctx.beginPath();
    ctx.moveTo(b.x, y);
    ctx.lineTo(b.x + b.w, y);
    ctx.stroke();
  }
  ctx.fillStyle = lightOf(C.wood, 0.3);
  for (let i = 0; i < planks; i++) ctx.fillRect(b.x + 6, b.y + (b.h * i) / planks + 4, b.w - 12, 3);
  ctx.fillStyle = INK;
  for (let i = 0; i < planks; i++) {
    const y = b.y + (b.h * (i + 0.5)) / planks;
    for (const x of [b.x + 12, b.x + b.w - 12]) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke(path);
  snowCap(ctx, b.x + 4, b.x + b.w - 4, b.y + 2, 6, seed + 50);
  ctx.restore();
}

/** Level tile for the hearth map: a chunky block with a bubble number, stars or a padlock. */
export function levelTile(
  ctx: Ctx,
  b: Box,
  n: number,
  state: 'locked' | 'open' | 'cleared',
  stars: number,
  total: number,
  hover: number,
  number: (text: string, x: number, y: number, size: number) => void,
): void {
  const color = state === 'locked' ? C.locked : state === 'cleared' ? C.ember : C.sky;
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  const sc = 1 + hover * 0.1;
  ctx.scale(sc, sc);
  ctx.rotate(hover * Math.sin(n * 2.1) * 0.05);
  ctx.lineJoin = 'round';
  const w = b.w;
  const lip = b.h * 0.12;
  const h = b.h - lip;
  const base = wobblyRect(-w / 2, -h / 2 + lip / 2, w, h, 14, 1.2, n + 1);
  const face = wobblyRect(-w / 2, -h / 2 - lip / 2, w, h, 14, 1.2, n + 1);
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.fill(base);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke(base);
  inked(ctx, face, color, { b: { x: -w / 2, y: -h / 2 - lip / 2, w, h }, ink: INK, line: 3.5, shade: 0.1, gloss: state !== 'locked' });
  if (state === 'locked') {
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(0, -lip / 2 - 6, 9, Math.PI, 0);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    const lock = wobblyRect(-14, -lip / 2 - 6, 28, 22, 5, 0.5, n);
    inked(ctx, lock, C.coin, { b: { x: -14, y: -lip / 2 - 6, w: 28, h: 22 }, ink: INK, line: 3, shade: 0.2, gloss: false, shadow: C.flameShade });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, -lip / 2 + 3, 3, 0, TAU);
    ctx.fill();
  } else {
    number(String(n), 0, -lip / 2 - h * 0.12, h * 0.36);
    for (let i = 0; i < total; i++) drawStar(ctx, (i - (total - 1) / 2) * 18, -lip / 2 + h * 0.3, 8, i < stars);
  }
  ctx.restore();
}
