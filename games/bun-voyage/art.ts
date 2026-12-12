import type { Comp, Item, Scenery } from './data';
import type { Customer } from './logic';
import {
  blobPath, clamp01, cloud, ellipsePath, eyes, hills, inked, inkOf, letters, lightOf, mix, mouth, rng, shadowOf,
  silhouette, sky, wobblyRect, type Box,
} from './flash-art';

export const W = 960;
export const H = 600;
export const COL_W = 96;

type Ctx = CanvasRenderingContext2D;

/** One ink for the whole game: a warm dark brown, like burnt soy glaze. */
export const INK = '#2b1508';

export const PAL = {
  teal: '#22c3ae',
  tomato: '#ff5a4a',
  sun: '#ffcf2e',
  tangerine: '#ff9f1c',
  cream: '#fff3cf',
  lime: '#7bd23a',
  pink: '#ff5fa2',
  sky: '#4fc3ff',
  wood: '#e39a52',
  fur: '#ff6d2e',
  furDark: '#9a3213',
  bun: '#fff7e8',
};

const lw = (s: number) => Math.max(1.5, Math.min(4.5, s * 0.075));
const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

/** Flat fill + one cool shadow + ink outline (+ gloss on shiny things). */
function ink(ctx: Ctx, p: Path2D, fill: string, b: Box, line: number, gloss = false, shade = 0.14): void {
  inked(ctx, p, fill, { b, ink: INK, line, gloss, shade });
}

export function hslHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------- small UI pieces

/** Outlined heavy label (the kit's hudText, with this game's ink and a fit-to-width option). */
export function label(ctx: Ctx, str: string, x: number, y: number, size: number, fill = '#ffffff', align: CanvasTextAlign = 'center', maxW = 0): void {
  ctx.save();
  ctx.font = `900 ${size}px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  let s = size;
  if (maxW > 0) {
    const w = ctx.measureText(str).width;
    if (w > maxW) {
      s = Math.max(13, Math.floor((size * maxW) / w));
      ctx.font = `900 ${s}px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
    }
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, s * 0.28);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.fillText(str, x + s * 0.06, y + s * 0.12);
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** Plain dark text for printed words on paper tickets (no outline). */
export function print(ctx: Ctx, str: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = 'left', maxW = 0): void {
  ctx.save();
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  if (maxW > 0) {
    const w = ctx.measureText(str).width;
    if (w > maxW) ctx.font = `bold ${Math.max(13, Math.floor((size * maxW) / w))}px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function measure(ctx: Ctx, str: string, size: number): number {
  ctx.save();
  ctx.font = `900 ${size}px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

export function coin(ctx: Ctx, x: number, y: number, r: number): void {
  ink(ctx, ellipsePath(x, y, r, r), PAL.sun, box(x - r, y - r, r * 2, r * 2), Math.max(2, r * 0.2), true, 0.16);
  ctx.save();
  ctx.strokeStyle = shadowOf(PAL.sun, 0.45);
  ctx.lineWidth = Math.max(1.5, r * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.42);
  ctx.lineTo(x, y + r * 0.42);
  ctx.stroke();
  ctx.restore();
}

export function starPath(x: number, y: number, r: number, rot = 0): Path2D {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + rot + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

export function star(ctx: Ctx, x: number, y: number, r: number, on: boolean, rot = 0): void {
  ink(ctx, starPath(x, y, r, rot), on ? PAL.sun : '#d9cdb0', box(x - r, y - r, r * 2, r * 2), Math.max(2, r * 0.16), on, 0.16);
}

/** A rounded key cap with a drawn glyph: 'left' | 'right' | 'up' | 'down' or a short word. */
export function keycap(ctx: Ctx, x: number, y: number, k: string, w = 38): void {
  const h = 36;
  ctx.save();
  ctx.fillStyle = shadowOf('#ffffff', 0.35);
  const base = wobblyRect(x - w / 2, y - h / 2 + 5, w, h, 8, 0.8, k.length + 3);
  ctx.fill(base);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke(base);
  ink(ctx, wobblyRect(x - w / 2, y - h / 2, w, h - 4, 8, 0.8, k.length + 3), '#ffffff', box(x - w / 2, y - h / 2, w, h - 4), 3, false, 0.08);
  const arrows: Record<string, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
  if (k in arrows) {
    ctx.translate(x, y - 2);
    ctx.rotate(arrows[k]);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-2, -9);
    ctx.lineTo(-2, -4);
    ctx.lineTo(-9, -4);
    ctx.lineTo(-9, 4);
    ctx.lineTo(-2, 4);
    ctx.lineTo(-2, 9);
    ctx.closePath();
    ctx.fill();
  } else {
    print(ctx, k, x, y - 2, 14, INK, 'center');
  }
  ctx.restore();
}

/** Yellow coin-disc icon button holding a drawn speaker (with waves, or a cross when muted). */
export function speakerButton(ctx: Ctx, x: number, y: number, r: number, muted: boolean, hover = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + hover * 0.1, 1 + hover * 0.1);
  ctx.fillStyle = shadowOf(PAL.sun, 0.45);
  ctx.beginPath();
  ctx.arc(0, r * 0.14, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ink(ctx, ellipsePath(0, 0, r, r), PAL.sun, box(-r, -r, r * 2, r * 2), 3.5, true, 0.1);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.18);
  ctx.lineTo(-r * 0.25, -r * 0.18);
  ctx.lineTo(r * 0.05, -r * 0.45);
  ctx.lineTo(r * 0.05, r * 0.45);
  ctx.lineTo(-r * 0.25, r * 0.18);
  ctx.lineTo(-r * 0.5, r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 0.12;
  if (muted) {
    ctx.beginPath();
    ctx.moveTo(r * 0.22, -r * 0.2);
    ctx.lineTo(r * 0.55, r * 0.2);
    ctx.moveTo(r * 0.55, -r * 0.2);
    ctx.lineTo(r * 0.22, r * 0.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(r * 0.1, 0, r * 0.28, -0.8, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.1, 0, r * 0.5, -0.8, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** Paper ticket outline: punched half-circle notches on both sides, optional zigzag tear at the bottom. */
export function ticketPath(x: number, y: number, w: number, h: number, notch = 7, zigzag = false): Path2D {
  const p = new Path2D();
  const r = 6;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h / 2 - notch);
  p.arc(x + w, y + h / 2, notch, -Math.PI / 2, Math.PI / 2, true);
  if (zigzag) {
    p.lineTo(x + w, y + h);
    const n = Math.max(4, Math.round(w / 12) * 2);
    for (let i = 1; i <= n; i++) p.lineTo(x + w - (i / n) * w, y + h - (i % 2 ? 6 : 0));
  } else {
    p.lineTo(x + w, y + h - r);
    p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    p.lineTo(x + r, y + h);
    p.quadraticCurveTo(x, y + h, x, y + h - r);
  }
  p.lineTo(x, y + h / 2 + notch);
  p.arc(x, y + h / 2, notch, Math.PI / 2, -Math.PI / 2, true);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  p.closePath();
  return p;
}

export interface TicketButtonOpts { color?: string; hover?: number; pressed?: boolean; seed?: number; size?: number; tilt?: number }

/** The food truck's themed button: a chunky ticket stub with a solid lip, perforation and a bubble-letter label. */
export function ticketButton(ctx: Ctx, b: Box, text: string, o: TicketButtonOpts = {}): void {
  const color = o.color ?? PAL.sun;
  const hover = o.hover ?? 0;
  const lip = Math.round(b.h * 0.14);
  const press = o.pressed ? lip * 0.7 : 0;
  const line = Math.max(3, Math.round(b.h * 0.075));
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.scale(1 + hover * 0.08, 1 + hover * 0.08);
  ctx.rotate((o.tilt ?? 0) + hover * Math.sin((o.seed ?? 1) * 3.1) * 0.035);
  const w = b.w, h = b.h - lip;
  const notch = h * 0.16;
  const face = ticketPath(-w / 2, -h / 2 - lip / 2 + press, w, h, notch);
  const base = ticketPath(-w / 2, -h / 2 + lip / 2, w, h, notch);
  ctx.fillStyle = 'rgba(43,21,8,0.25)';
  ctx.translate(0, lip * 0.6);
  ctx.fill(base);
  ctx.translate(0, -lip * 0.6);
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.fill(base);
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke(base);
  ink(ctx, face, hover > 0.5 ? lightOf(color, 0.18) : color, box(-w / 2, -h / 2 - lip / 2 + press, w, h), line, false, 0.1);
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, -h / 2 - lip / 2 + press + h * 0.16, w * 0.46, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = shadowOf(color, 0.5);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + notch * 2.2, -h / 2 - lip / 2 + press + 6);
  ctx.lineTo(-w / 2 + notch * 2.2, h / 2 - lip / 2 + press - 6);
  ctx.moveTo(w / 2 - notch * 2.2, -h / 2 - lip / 2 + press + 6);
  ctx.lineTo(w / 2 - notch * 2.2, h / 2 - lip / 2 + press - 6);
  ctx.stroke();
  ctx.restore();
  letters(ctx, text, 0, -lip / 2 + press + h * 0.03, {
    size: o.size ?? h * 0.46, fill: '#ffffff', ink: INK, weight: 24, outline: 8, depth: 6, wobble: 0.05, seed: (o.seed ?? 1) + 11, tracking: -2,
  });
  ctx.restore();
}

/** A bouncing sunflower arrow pointing right (selection marker). */
export function pointer(ctx: Ctx, x: number, y: number, s: number, dir = 1): void {
  const p = new Path2D();
  p.moveTo(x + dir * s * 0.6, y);
  p.lineTo(x - dir * s * 0.4, y - s * 0.55);
  p.lineTo(x - dir * s * 0.4, y + s * 0.55);
  p.closePath();
  ctx.save();
  ctx.lineJoin = 'round';
  ink(ctx, p, PAL.sun, box(x - s * 0.5, y - s * 0.55, s, s * 1.1), 3.5, true, 0.12);
  ctx.restore();
}

/** A fat capsule meter with an ink outline. */
export function meter(ctx: Ctx, x: number, y: number, w: number, h: number, frac: number, fill: string, track = '#fff3cf'): void {
  const outer = wobblyRect(x, y, w, h, h / 2, 0, 1);
  ctx.save();
  ctx.fillStyle = track;
  ctx.fill(outer);
  ctx.clip(outer);
  const fw = w * clamp01(frac);
  if (fw > 0) {
    ctx.fillStyle = shadowOf(fill, 0.3);
    ctx.fillRect(x, y, fw, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, fw, h * 0.62);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + h * 0.4, y + h * 0.18, Math.max(0, fw - h * 0.8), h * 0.16);
  }
  ctx.restore();
  ctx.lineWidth = Math.max(2.5, h * 0.18);
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke(outer);
}

/** Cream panel with stitching and a solid offset shadow (the kit panel in this game's ink). */
export function card(ctx: Ctx, b: Box, o: { color?: string; tilt?: number; seed?: number } = {}): void {
  const color = o.color ?? PAL.cream;
  const line = Math.max(4, Math.round(Math.min(b.w, b.h) * 0.018));
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(o.tilt ?? 0);
  const p = wobblyRect(-b.w / 2, -b.h / 2, b.w, b.h, 20, 2.5, o.seed ?? 3);
  ctx.fillStyle = 'rgba(43,21,8,0.32)';
  ctx.translate(7, 9);
  ctx.fill(p);
  ctx.translate(-7, -9);
  ctx.fillStyle = color;
  ctx.fill(p);
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke(p);
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = shadowOf(color, 0.3);
  ctx.stroke(wobblyRect(-b.w / 2 + 12, -b.h / 2 + 12, b.w - 24, b.h - 24, 12, 1.5, (o.seed ?? 3) + 1));
  ctx.restore();
}

// ---------------------------------------------------------------- food

export function drawItem(ctx: Ctx, item: Item, x: number, y: number, s: number): void {
  if (item.kind === 'bao') drawBao(ctx, item.comps, x, y, s);
  else if (item.kind === 'fries') drawFries(ctx, x, y, s);
  else drawCup(ctx, x, y, s, item.kind === 'shake');
}

function zigzag(ctx: Ctx, x0: number, x1: number, y: number, amp: number, n: number, color: string, width: number, line: number): void {
  const p = new Path2D();
  for (let i = 0; i <= n; i++) {
    const px = x0 + ((x1 - x0) * i) / n;
    const py = y + (i % 2 ? -amp : amp * 0.4);
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + line * 2;
  ctx.stroke(p);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(p);
  ctx.restore();
}

export function drawBao(ctx: Ctx, comps: Comp[], x: number, y: number, s: number, face = s >= 26): void {
  const w = s * 0.52;
  const line = lw(s);
  const bottom = new Path2D();
  bottom.ellipse(x, y + s * 0.12, w, s * 0.22, 0, 0, Math.PI);
  bottom.closePath();
  ink(ctx, bottom, PAL.bun, box(x - w, y + s * 0.12, w * 2, s * 0.22), line, false, 0.25);
  let ly = y + s * 0.11;
  if (comps.includes('pickle')) {
    for (let i = -1; i <= 1; i++) {
      const px = x + i * w * 0.62;
      ink(ctx, ellipsePath(px, ly, s * 0.15, s * 0.075), '#a5d93a', box(px - s * 0.15, ly - s * 0.075, s * 0.3, s * 0.15), line * 0.8, false, 0.2);
    }
    ly -= s * 0.08;
  }
  if (comps.includes('patty')) {
    const pp = wobblyRect(x - w * 1.04, ly - s * 0.09, w * 2.08, s * 0.16, s * 0.08, 0, 2);
    ink(ctx, pp, '#a8532a', box(x - w, ly - s * 0.09, w * 2, s * 0.16), line, false, 0.3);
    ly -= s * 0.1;
  }
  if (comps.includes('greens')) {
    const g = new Path2D();
    const x0 = x - w * 1.08, x1 = x + w * 1.08;
    g.moveTo(x0, ly + s * 0.04);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      g.quadraticCurveTo((a + b) / 2, ly - s * 0.1, b, ly + s * 0.04);
    }
    g.lineTo(x1, ly + s * 0.06);
    g.lineTo(x0, ly + s * 0.06);
    g.closePath();
    ink(ctx, g, '#5fd13a', box(x0, ly - s * 0.08, x1 - x0, s * 0.14), line * 0.9, false, 0.25);
    ly -= s * 0.05;
  }
  const top = new Path2D();
  top.ellipse(x, ly, w, s * 0.34, 0, Math.PI, Math.PI * 2);
  top.closePath();
  ink(ctx, top, PAL.bun, box(x - w, ly - s * 0.34, w * 2, s * 0.34), line, true, 0.16);
  const drizzle = comps.includes('chili') ? '#ff3b30' : comps.includes('choco') ? '#6b3417' : null;
  if (drizzle) zigzag(ctx, x - w * 0.62, x + w * 0.62, ly - s * 0.24, s * 0.05, 6, drizzle, Math.max(1.5, s * 0.055), Math.max(1, line * 0.5));
  if (comps.includes('chili') && comps.includes('choco')) zigzag(ctx, x - w * 0.5, x + w * 0.5, ly - s * 0.13, s * 0.04, 5, '#6b3417', Math.max(1.5, s * 0.045), Math.max(1, line * 0.5));
  if (face) {
    const fy = ly - (drizzle ? s * 0.1 : s * 0.15);
    ctx.save();
    ctx.fillStyle = 'rgba(255,95,162,0.45)';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + sd * s * 0.24, fy + s * 0.05, s * 0.07, s * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + sd * s * 0.13, fy - s * 0.01, s * 0.04, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + sd * s * 0.13 - s * 0.012, fy - s * 0.03, s * 0.015, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, fy + s * 0.03, s * 0.06, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFries(ctx: Ctx, x: number, y: number, s: number): void {
  const line = lw(s);
  for (let i = 0; i < 6; i++) {
    const fx = x - s * 0.25 + i * s * 0.1;
    const h = s * (0.42 + ((i * 37) % 5) * 0.035);
    const a = (i - 2.5) * 0.09;
    const p = new Path2D();
    const c = Math.cos(a), sn = Math.sin(a);
    const hw = s * 0.045;
    const pts: [number, number][] = [[-hw, 0], [hw, 0], [hw, -h], [-hw, -h]];
    pts.forEach(([px, py], k) => {
      const rx = fx + px * c - py * sn;
      const ry = y + s * 0.05 + px * sn + py * c;
      if (k === 0) p.moveTo(rx, ry);
      else p.lineTo(rx, ry);
    });
    p.closePath();
    ink(ctx, p, PAL.sun, box(fx - hw, y - h, hw * 2, h), Math.max(1.2, line * 0.7), false, 0.2);
  }
  const p = new Path2D();
  p.moveTo(x - s * 0.37, y - s * 0.1);
  p.quadraticCurveTo(x, y - s * 0.02, x + s * 0.37, y - s * 0.1);
  p.lineTo(x + s * 0.25, y + s * 0.42);
  p.lineTo(x - s * 0.25, y + s * 0.42);
  p.closePath();
  ink(ctx, p, PAL.tomato, box(x - s * 0.37, y - s * 0.1, s * 0.74, s * 0.52), line, true, 0.16);
  if (s >= 20) ink(ctx, ellipsePath(x, y + s * 0.17, s * 0.1, s * 0.1), PAL.cream, box(x - s * 0.1, y + s * 0.07, s * 0.2, s * 0.2), Math.max(1.2, line * 0.6), false, 0.15);
}

function drawCup(ctx: Ctx, x: number, y: number, s: number, shake: boolean): void {
  const line = lw(s);
  const top = y - s * 0.24;
  const bot = y + s * 0.42;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.08 + line * 2;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.05, top);
  ctx.lineTo(x + s * 0.16, top - s * 0.3);
  ctx.lineTo(x + s * 0.28, top - s * 0.34);
  ctx.stroke();
  ctx.strokeStyle = PAL.pink;
  ctx.lineWidth = s * 0.08;
  ctx.stroke();
  ctx.restore();
  if (shake) {
    const cream = new Path2D();
    cream.moveTo(x - s * 0.3, top + s * 0.02);
    cream.quadraticCurveTo(x - s * 0.34, top - s * 0.16, x - s * 0.12, top - s * 0.14);
    cream.quadraticCurveTo(x - s * 0.04, top - s * 0.3, x + s * 0.12, top - s * 0.16);
    cream.quadraticCurveTo(x + s * 0.34, top - s * 0.16, x + s * 0.3, top + s * 0.02);
    cream.closePath();
    ink(ctx, cream, '#ffffff', box(x - s * 0.32, top - s * 0.3, s * 0.64, s * 0.32), line, false, 0.18);
  }
  const body = new Path2D();
  body.moveTo(x - s * 0.31, top);
  body.lineTo(x + s * 0.31, top);
  body.lineTo(x + s * 0.22, bot);
  body.lineTo(x - s * 0.22, bot);
  body.closePath();
  ink(ctx, body, shake ? PAL.tangerine : '#ffe24a', box(x - s * 0.31, top, s * 0.62, bot - top), line, true, 0.16);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = shake ? '#ffffff' : '#dff6ff';
  ctx.fillRect(x - s * 0.4, top, s * 0.8, s * 0.1);
  if (!shake) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x - s * 0.08 + i * s * 0.08, top + s * (0.28 + (i % 2) * 0.14), s * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = PAL.sun;
    ctx.fillRect(x - s * 0.4, y + s * 0.08, s * 0.8, s * 0.08);
  }
  ctx.restore();
  ctx.save();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.29, top + s * 0.1);
  ctx.lineTo(x + s * 0.29, top + s * 0.1);
  ctx.stroke();
  ctx.restore();
  if (!shake && s >= 16) {
    const r = s * 0.14;
    ink(ctx, ellipsePath(x - s * 0.3, top + s * 0.02, r, r), PAL.sun, box(x - s * 0.3 - r, top - r, r * 2, r * 2), Math.max(1.2, line * 0.7), false, 0.15);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      ctx.moveTo(x - s * 0.3 - Math.cos(a) * r * 0.6, top + s * 0.02 - Math.sin(a) * r * 0.6);
      ctx.lineTo(x - s * 0.3 + Math.cos(a) * r * 0.6, top + s * 0.02 + Math.sin(a) * r * 0.6);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (shake && s >= 16) {
    const r = s * 0.07;
    ink(ctx, ellipsePath(x + s * 0.02, top - s * 0.28, r, r), PAL.tomato, box(x - r, top - s * 0.28 - r, r * 2, r * 2), Math.max(1.2, line * 0.6), true, 0.15);
  }
}

export function drawComp(ctx: Ctx, comp: Comp | 'bun', x: number, y: number, s: number): void {
  const line = lw(s) * 0.9;
  switch (comp) {
    case 'bun': {
      const p = new Path2D();
      p.ellipse(x, y + s * 0.14, s * 0.46, s * 0.38, 0, Math.PI, Math.PI * 2);
      p.closePath();
      ink(ctx, p, PAL.bun, box(x - s * 0.46, y - s * 0.24, s * 0.92, s * 0.38), line, true, 0.18);
      break;
    }
    case 'patty': {
      ink(ctx, ellipsePath(x, y, s * 0.44, s * 0.24), '#a8532a', box(x - s * 0.44, y - s * 0.24, s * 0.88, s * 0.48), line, true, 0.22);
      ctx.save();
      ctx.strokeStyle = shadowOf('#a8532a', 0.5);
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const k of [-0.16, 0.04]) {
        ctx.moveTo(x + k * s - s * 0.06, y - s * 0.1);
        ctx.lineTo(x + k * s + s * 0.1, y + s * 0.1);
      }
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'greens': {
      const p = new Path2D();
      p.moveTo(x - s * 0.42, y + s * 0.2);
      p.quadraticCurveTo(x - s * 0.4, y - s * 0.34, x + s * 0.42, y - s * 0.3);
      p.quadraticCurveTo(x + s * 0.3, y + s * 0.26, x - s * 0.42, y + s * 0.2);
      p.closePath();
      ink(ctx, p, '#5fd13a', box(x - s * 0.42, y - s * 0.34, s * 0.84, s * 0.6), line, false, 0.2);
      ctx.save();
      ctx.strokeStyle = shadowOf('#5fd13a', 0.45);
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.36, y + s * 0.16);
      ctx.lineTo(x + s * 0.3, y - s * 0.22);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'pickle':
      ink(ctx, ellipsePath(x, y, s * 0.34, s * 0.34), '#a5d93a', box(x - s * 0.34, y - s * 0.34, s * 0.68, s * 0.68), line, false, 0.18);
      ctx.save();
      ctx.fillStyle = '#f2f7b0';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shadowOf('#a5d93a', 0.4);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * s * 0.1, y + Math.sin(a) * s * 0.1, Math.max(0.8, s * 0.035), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    case 'chili': {
      const p = new Path2D();
      p.moveTo(x - s * 0.3, y - s * 0.16);
      p.quadraticCurveTo(x + s * 0.2, y - s * 0.22, x + s * 0.42, y + s * 0.32);
      p.quadraticCurveTo(x - s * 0.02, y + s * 0.14, x - s * 0.32, y + s * 0.08);
      p.closePath();
      ink(ctx, p, '#ff3b30', box(x - s * 0.32, y - s * 0.22, s * 0.74, s * 0.54), line, true, 0.18);
      const st = wobblyRect(x - s * 0.46, y - s * 0.1, s * 0.18, s * 0.14, s * 0.04, 0, 3);
      ink(ctx, st, '#5fd13a', box(x - s * 0.46, y - s * 0.1, s * 0.18, s * 0.14), Math.max(1, line * 0.8), false, 0);
      break;
    }
    case 'choco': {
      const p = new Path2D();
      p.moveTo(x, y - s * 0.4);
      p.quadraticCurveTo(x + s * 0.36, y + s * 0.04, x, y + s * 0.32);
      p.quadraticCurveTo(x - s * 0.36, y + s * 0.04, x, y - s * 0.4);
      p.closePath();
      ink(ctx, p, '#7a3d1c', box(x - s * 0.3, y - s * 0.4, s * 0.6, s * 0.72), line, true, 0.18);
      break;
    }
  }
}

// ---------------------------------------------------------------- Juno the red panda

export interface ChefOpts {
  hop: number;
  serving: number;
  facing: number;
  /** -1..1 gaze. */
  lookX?: number;
  lookY?: number;
  /** 'happy' opens the mouth wide; 'oops' shows an O mouth. */
  mood?: 'idle' | 'happy' | 'oops';
  /** 0..1 wave of the front arm (title screen). */
  wave?: number;
  line?: number;
}

/** Deterministic blink: shut for 0.12 s every 2.6 to 4.6 s, phase-shifted per seed. */
export function blinkAt(t: number, seed: number): number {
  if (t < 2) return 0;
  const period = 2.6 + (((seed * 9301 + 49297) % 233280) / 233280) * 2;
  const ph = (t + seed * 1.37) % period;
  return ph < 0.12 ? 1 : 0;
}

export function drawChef(ctx: Ctx, x: number, y: number, t: number, o: ChefOpts): void {
  const line = o.line ?? 3;
  const hop = clamp01(o.hop);
  const lift = hop > 0.3 ? Math.sin(((hop - 0.3) / 0.7) * Math.PI) * 12 : 0;
  const sq = hop > 0.3 ? 0.14 * Math.sin(((hop - 0.3) / 0.7) * Math.PI) : hop > 0 ? -0.22 * Math.sin((hop / 0.3) * Math.PI) : 0;
  const bob = Math.sin(t * 4) * 2;
  const fur = PAL.fur;
  const dark = PAL.furDark;
  ctx.save();
  ctx.translate(x, y - lift + bob);
  if (sq !== 0) {
    ctx.translate(0, 76);
    ctx.scale(1 / (1 + sq), 1 + sq);
    ctx.translate(0, -76);
  }
  ctx.scale(o.facing < 0 ? -1 : 1, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const tailA = -0.55 + Math.sin(t * 3.2) * 0.12;
  const tailSegs: Path2D[] = [];
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const cx = -30 - Math.sin(u * Math.PI * 0.85) * 16 + Math.sin(t * 3.2 + u * 2) * 4 * u;
    const cy = 64 - u * 54;
    tailSegs.push(ellipsePath(cx, cy, 13 - i * 0.7, 11, tailA * u));
  }
  const body = blobPath(0, 50, 62, 60, 0.14);
  const head = ellipsePath(0, 0, 38, 31);
  const ears = [-1, 1].map((sd) => {
    const p = new Path2D();
    p.moveTo(sd * 14, -26);
    p.quadraticCurveTo(sd * 30, -58, sd * 42, -42);
    p.quadraticCurveTo(sd * 46, -24, sd * 34, -12);
    p.closePath();
    return p;
  });
  const hat = new Path2D();
  hat.moveTo(-20, -24);
  hat.lineTo(-22, -40);
  hat.arc(-12, -50, 14, Math.PI * 0.8, Math.PI * 1.65);
  hat.arc(2, -60, 16, Math.PI * 1.1, Math.PI * 1.9);
  hat.arc(14, -48, 13, Math.PI * 1.35, Math.PI * 0.2);
  hat.lineTo(20, -24);
  hat.closePath();
  const serveK = Math.min(1, o.serving * 4);
  const armAngle = (sd: number) => {
    if (sd > 0 && o.wave !== undefined) return 2.8 + Math.sin(o.wave * Math.PI * 2) * 0.22;
    return 0.45 + (sd > 0 ? serveK * 2.3 : 0);
  };
  const arms = [-1, 1].map((sd) => {
    const a = armAngle(sd);
    const sx = sd * 24, sy = 34;
    const reach = a > 1.5 ? 34 : 15;
    return ellipsePath(sx + sd * Math.sin(a) * reach, sy + Math.cos(a) * reach, 9, 17, -sd * a);
  });

  silhouette(ctx, [...tailSegs, body, ...arms, ...ears, head, hat], INK, line);
  tailSegs.slice().reverse().forEach((p, i) => ink(ctx, p, (4 - i) % 2 ? dark : fur, box(-60, 10, 40, 30), line * 0.8, false, 0.12));
  ink(ctx, body, fur, box(-31, 20, 62, 60), line * 0.8, false, 0.12);
  const apron = wobblyRect(-19, 34, 38, 44, 10, 0, 4);
  ink(ctx, apron, PAL.teal, box(-19, 34, 38, 44), line * 0.7, false, 0.12);
  ink(ctx, wobblyRect(-8, 48, 16, 11, 3, 0, 5), PAL.sun, box(-8, 48, 16, 11), line * 0.6, false, 0);
  ears.forEach((p, i) => {
    ink(ctx, p, fur, box(i ? 14 : -46, -58, 32, 46), line * 0.8, false, 0.12);
    const sd = i ? 1 : -1;
    const inner = new Path2D();
    inner.moveTo(sd * 20, -26);
    inner.quadraticCurveTo(sd * 30, -48, sd * 37, -38);
    inner.quadraticCurveTo(sd * 39, -26, sd * 31, -18);
    inner.closePath();
    ctx.fillStyle = PAL.cream;
    ctx.fill(inner);
  });
  ink(ctx, head, fur, box(-38, -31, 76, 62), line * 0.8, true, 0.12);
  ctx.fillStyle = PAL.cream;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sd * 27, 10, 9, 10, sd * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sd * 13, -19, 7, 4.5, sd * -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ink(ctx, ellipsePath(0, 14, 16, 12), PAL.cream, box(-16, 2, 32, 24), line * 0.6, false, 0.1);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 15, 6);
    ctx.quadraticCurveTo(sd * 17, 16, sd * 13, 24);
    ctx.stroke();
  }
  const blink = blinkAt(t, 7);
  eyes(ctx, 0, -3, 8.5, { lookX: o.lookX ?? 0.2, lookY: o.lookY ?? 0, blink, ink: INK, line: line * 0.6 });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 9, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (o.mood === 'happy' || serveK > 0.2) mouth(ctx, 0, 15, 14, 0.75, INK, line * 0.6);
  else if (o.mood === 'oops') {
    ink(ctx, ellipsePath(0, 18, 4, 5), '#5a1430', box(-4, 13, 8, 10), line * 0.5, false, 0);
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.6;
    ctx.beginPath();
    ctx.arc(-4, 13, 4, 0.2, Math.PI - 0.2);
    ctx.moveTo(8, 13.6);
    ctx.arc(4, 13, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,95,162,0.45)';
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sd * 24, 4, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  arms.forEach((p) => ink(ctx, p, dark, box(-30, 30, 60, 30), line * 0.8, false, 0.15));
  if (o.wave !== undefined || serveK > 0.5) {
    const a = armAngle(1);
    const reach = a > 1.5 ? 34 : 15;
    const px = 24 + Math.sin(a) * (reach + 14);
    const py = 34 + Math.cos(a) * (reach + 14);
    ink(ctx, ellipsePath(px, py, 11, 10), dark, box(px - 11, py - 10, 22, 20), line * 0.8, true, 0.15);
    ctx.fillStyle = PAL.cream;
    ctx.beginPath();
    ctx.ellipse(px - 1, py + 1, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ink(ctx, hat, '#ffffff', box(-24, -76, 48, 52), line * 0.8, false, 0.12);
  ctx.strokeStyle = shadowOf('#ffffff', 0.25);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-19, -31);
  ctx.lineTo(19, -31);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- guests

/** A bean-shaped guest. lookAt is the x the guest watches (Juno). */
export function drawCustomer(ctx: Ctx, c: Customer, x: number, baseY: number, t: number, lookAt = x): void {
  const L = c.look;
  const frac = c.patience / c.maxPatience;
  let dy = 0;
  let sq = 0;
  if (c.phase === 'in') {
    const k = Math.min(1, c.t / 0.6);
    dy = (1 - k) * 90;
    sq = k < 1 ? 0.12 * (1 - k) : 0;
  }
  if (c.phase === 'out') dy = Math.min(1, c.t / 0.8) ** 2 * 120;
  const bounce = c.bounce > 0 ? -Math.sin((c.bounce / 0.35) * Math.PI) * 12 : 0;
  if (c.bounce > 0) sq = 0.12 * Math.sin((c.bounce / 0.35) * Math.PI);
  const idle = Math.sin(t * 2.2 + c.id) * 2;
  const jitter = c.phase === 'wait' && frac < 0.25 ? Math.sin(t * 40) * 1.5 : 0;
  const base = hslHex(L.hue, 75, 63);
  const line = 3.2;
  ctx.save();
  ctx.translate(x + jitter, baseY + dy + bounce + idle);
  ctx.scale(L.size * 1.25, L.size * 1.25);
  if (sq) ctx.scale(1 / (1 + sq), 1 + sq);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const body = blobPath(0, -52, 82, 102, 0.1);
  const parts: Path2D[] = [body];
  const ears: Path2D[] = [];
  if (L.ears === 0) for (const s of [-1, 1]) ears.push(ellipsePath(s * 28, -94, 13, 13));
  else if (L.ears === 1) for (const s of [-1, 1]) ears.push(ellipsePath(s * 15, -116, 9, 24, s * 0.18));
  else if (L.ears === 2) {
    for (const s of [-1, 1]) {
      const p = new Path2D();
      p.moveTo(s * 36, -78);
      p.quadraticCurveTo(s * 38, -112, s * 30, -118);
      p.quadraticCurveTo(s * 18, -104, s * 10, -98);
      p.closePath();
      ears.push(p);
    }
  }
  const feet = [-1, 1].map((s) => ellipsePath(s * 18, -3, 14, 8));
  const arms = [-1, 1].map((s) => ellipsePath(s * 41, -38, 9, 13, s * -0.4));
  parts.push(...ears, ...feet, ...arms);
  if (L.ears === 3) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, -100);
    ctx.quadraticCurveTo(12, -122, 6, -130);
    ctx.stroke();
    ctx.strokeStyle = shadowOf(base, 0.3);
    ctx.lineWidth = 3;
    ctx.stroke();
    parts.push(ellipsePath(6, -132, 7, 7));
  }
  silhouette(ctx, parts, INK, line);
  feet.forEach((p) => ink(ctx, p, shadowOf(base, 0.35), box(-30, -11, 60, 16), line * 0.8));
  ears.forEach((p) => ink(ctx, p, base, box(-40, -140, 80, 60), line * 0.8, false, 0.1));
  if (L.ears === 3) ink(ctx, ellipsePath(6, -132, 7, 7), PAL.sun, box(-1, -139, 14, 14), line * 0.7, true);
  ink(ctx, body, base, box(-41, -103, 82, 102), line * 0.8, true, 0.12);
  ctx.fillStyle = lightOf(base, 0.5);
  ctx.beginPath();
  ctx.ellipse(0, -24, 24, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  arms.forEach((p) => ink(ctx, p, base, box(-50, -51, 100, 26), line * 0.8));

  const leaving = c.phase === 'out';
  const mood = leaving ? (c.happy ? 2 : -1) : frac > 0.5 ? 1 : frac > 0.25 ? 0 : -1;
  const eyeY = -68;
  const lookX = Math.max(-1, Math.min(1, (lookAt - x) / 260));
  if (mood === 2) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 11, eyeY + 4, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    eyes(ctx, 0, eyeY, L.eyes ? 10 : 11.5, {
      lookX, lookY: 0.55, blink: blinkAt(t, c.id + 3), ink: INK, line: 2.6, pupil: L.eyes ? 0.52 : 0.68,
    });
  }
  if (mood === -1) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 22, eyeY - 18);
      ctx.lineTo(s * 5, eyeY - 12);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,95,162,0.45)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 25, -50, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (mood >= 1) mouth(ctx, 0, -48, mood === 2 ? 22 : 16, mood === 2 ? 0.9 : 0.45, INK, 2.6);
  else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (mood === 0) {
      ctx.moveTo(-6, -45);
      ctx.lineTo(6, -45);
    } else ctx.arc(0, -36, 8, 1.2 * Math.PI, 1.8 * Math.PI);
    ctx.stroke();
  }
  if (mood === -1 && !leaving) {
    const dropY = -92 + ((t * 30) % 12);
    const d = new Path2D();
    d.moveTo(34, dropY - 9);
    d.quadraticCurveTo(41, dropY, 34, dropY + 5);
    d.quadraticCurveTo(27, dropY, 34, dropY - 9);
    d.closePath();
    ink(ctx, d, '#8fdcff', box(28, dropY - 9, 12, 14), 2, true, 0);
  }
  if (L.hat === 1) {
    const hc = hslHex((L.hue + 180) % 360, 80, 58);
    const cap = new Path2D();
    cap.ellipse(0, -96, 33, 20, 0, Math.PI, Math.PI * 2);
    cap.closePath();
    ink(ctx, cap, hc, box(-33, -116, 66, 20), line * 0.8, true);
    ink(ctx, ellipsePath(0, -118, 7, 7), '#ffffff', box(-7, -125, 14, 14), line * 0.7);
  } else if (L.hat === 2) {
    const hc = hslHex((L.hue + 150) % 360, 80, 55);
    ink(ctx, wobblyRect(-4, -102, 46, 9, 4, 0, 2), shadowOf(hc, 0.15), box(-4, -102, 46, 9), line * 0.7);
    const cap = new Path2D();
    cap.ellipse(0, -98, 30, 17, 0, Math.PI, Math.PI * 2);
    cap.closePath();
    ink(ctx, cap, hc, box(-30, -115, 60, 17), line * 0.8, true);
  } else if (L.hat === 3) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const px = 22 + Math.cos(a) * 7, py = -94 + Math.sin(a) * 7;
      ink(ctx, ellipsePath(px, py, 6, 6), PAL.pink, box(px - 6, py - 6, 12, 12), 2);
    }
    ink(ctx, ellipsePath(22, -94, 5, 5), PAL.sun, box(17, -99, 10, 10), 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- title truck

/** The whole truck (no wheels, no cook) painted once: back layer and the part in front of the cook. */
export function paintTruck(): { back: HTMLCanvasElement; front: HTMLCanvasElement } {
  const back = document.createElement('canvas');
  back.width = W;
  back.height = H;
  const g = back.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const teal = PAL.teal;
  const cab = new Path2D();
  cab.moveTo(232, 318);
  cab.lineTo(172, 318);
  cab.quadraticCurveTo(128, 324, 116, 404);
  cab.lineTo(110, 486);
  cab.quadraticCurveTo(110, 508, 134, 508);
  cab.lineTo(232, 508);
  cab.closePath();
  const body = wobblyRect(212, 236, 560, 272, 34, 2, 8);
  silhouette(g, [cab, body], INK, 5);
  ink(g, cab, teal, box(110, 318, 122, 190), 4.5, true, 0.1);
  const glass = new Path2D();
  glass.moveTo(214, 336);
  glass.lineTo(178, 336);
  glass.quadraticCurveTo(146, 342, 136, 406);
  glass.lineTo(214, 406);
  glass.closePath();
  ink(g, glass, '#bfeeff', box(136, 336, 78, 70), 4, false, 0.12);
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.moveTo(186, 344);
  g.lineTo(198, 344);
  g.lineTo(172, 400);
  g.lineTo(160, 400);
  g.closePath();
  g.fill();
  ink(g, ellipsePath(124, 452, 12, 14), PAL.sun, box(112, 438, 24, 28), 3.5, true);
  ink(g, wobblyRect(100, 486, 40, 16, 6, 0, 2), '#dfe9f2', box(100, 486, 40, 16), 3.5, true);
  ink(g, body, teal, box(212, 236, 560, 272), 4.5, false, 0.08);
  g.save();
  g.clip(body);
  g.fillStyle = PAL.cream;
  g.fillRect(200, 452, 600, 22);
  g.fillStyle = PAL.tomato;
  g.fillRect(200, 474, 600, 8);
  g.strokeStyle = INK;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(200, 452);
  g.lineTo(800, 452);
  g.moveTo(200, 482);
  g.lineTo(800, 482);
  g.stroke();
  g.restore();
  // wheel arches
  for (const wx of [310, 666]) {
    const arch = new Path2D();
    arch.arc(wx, 510, 58, Math.PI, Math.PI * 2);
    arch.closePath();
    ink(g, arch, '#5a3a4a', box(wx - 58, 452, 116, 58), 4, false, 0);
  }
  // hatch interior
  const hatch = wobblyRect(292, 290, 376, 160, 14, 1.5, 6);
  g.save();
  g.fillStyle = '#ffe6a8';
  g.fill(hatch);
  g.clip(hatch);
  g.fillStyle = '#ffd98a';
  for (let y = 290; y < 450; y += 26) for (let x = 292 + ((y / 26) % 2) * 26; x < 670; x += 52) g.fillRect(x, y, 26, 26);
  const shelf = wobblyRect(300, 372, 360, 10, 3, 0, 4);
  g.restore();
  g.lineWidth = 4.5;
  g.strokeStyle = INK;
  g.stroke(hatch);
  ink(g, shelf, PAL.wood, box(300, 372, 360, 10), 3, false, 0.2);
  // condiment bottles on the back shelf
  const bottle = (bx: number, color: string, cap: string) => {
    const b = wobblyRect(bx - 11, 336, 22, 38, 8, 0, bx);
    ink(g, b, color, box(bx - 11, 336, 22, 38), 3, true, 0.16);
    const nib = new Path2D();
    nib.moveTo(bx - 7, 337);
    nib.lineTo(bx - 2, 322);
    nib.lineTo(bx + 2, 322);
    nib.lineTo(bx + 7, 337);
    nib.closePath();
    ink(g, nib, cap, box(bx - 7, 322, 14, 15), 3, false, 0.1);
  };
  bottle(322, PAL.tomato, '#ffffff');
  bottle(350, PAL.sun, '#ffffff');
  bottle(610, PAL.lime, '#ffffff');
  bottle(638, PAL.tomato, PAL.sun);
  // awning
  const stripes = 10;
  const aw = 420 / stripes;
  const ax = 270;
  for (const pass of [0, 1]) {
    for (let i = 0; i < stripes; i++) {
      if (i % 2 !== pass) continue;
      const sx = ax + i * aw;
      const p = new Path2D();
      p.moveTo(sx, 262);
      p.lineTo(sx + aw, 262);
      p.lineTo(sx + aw, 296);
      p.arc(sx + aw / 2, 296, aw / 2, 0, Math.PI);
      p.closePath();
      ink(g, p, pass ? PAL.cream : PAL.tomato, box(sx, 262, aw, 34 + aw / 2), 4, false, 0.12);
    }
  }
  ink(g, wobblyRect(262, 252, 436, 16, 6, 0, 9), shadowOf(PAL.tomato, 0.15), box(262, 252, 436, 16), 4, false, 0);
  // counter ledge (front)
  ink(g, wobblyRect(280, 432, 400, 22, 8, 1, 5), PAL.wood, box(280, 432, 400, 22), 4.5, false, 0.22);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(292, 436, 376, 4);

  const front = document.createElement('canvas');
  front.width = W;
  front.height = H;
  const f = front.getContext('2d')!;
  f.drawImage(back, 0, 430, W, H - 430, 0, 430, W, H - 430);
  return { back, front };
}

export function drawWheel(ctx: Ctx, x: number, y: number, r: number, spin: number): void {
  ink(ctx, ellipsePath(x, y, r, r), '#4a3340', box(x - r, y - r, r * 2, r * 2), 4.5, false, 0.1);
  ink(ctx, ellipsePath(x, y, r * 0.48, r * 0.48), '#e6eef5', box(x - r * 0.48, y - r * 0.48, r * 0.96, r * 0.96), 3.5, true, 0.16);
  ctx.save();
  ctx.fillStyle = INK;
  for (let k = 0; k < 5; k++) {
    const a = spin + (k * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- street scenery seen through the hatch

interface Palette {
  skyTop: string;
  skyBottom: string;
  far: string;
  near: string;
  ground: string;
  night?: boolean;
}

const PALETTES: Record<Scenery, Palette> = {
  harbor: { skyTop: '#2fb2ff', skyBottom: '#d8f6ff', far: '#9fd8ff', near: '#3aa7e8', ground: '#e8c48c' },
  beach: { skyTop: '#2fb2ff', skyBottom: '#d8f6ff', far: '#59d0ff', near: '#26a9e8', ground: '#ffe0a0' },
  market: { skyTop: '#4fc3ff', skyBottom: '#fff0c8', far: '#ffb27a', near: '#e8784f', ground: '#e8c49a' },
  bridge: { skyTop: '#ff9a7a', skyBottom: '#ffe3a8', far: '#ffb48a', near: '#3fb6e0', ground: '#e0b894' },
  fair: { skyTop: '#2fb2ff', skyBottom: '#d8f6ff', far: '#a6e36b', near: '#69c93b', ground: '#bfe07a' },
  town: { skyTop: '#4fc3ff', skyBottom: '#e6f8ff', far: '#c9b4ff', near: '#9f86e8', ground: '#e2cfb4' },
  river: { skyTop: '#2fb2ff', skyBottom: '#d8f6ff', far: '#a6e36b', near: '#38c0d8', ground: '#bfe07a' },
  snow: { skyTop: '#6cc8ff', skyBottom: '#eefaff', far: '#d6ecff', near: '#9cc8f0', ground: '#ffffff' },
  night: { skyTop: '#3b2a8f', skyBottom: '#8a4fd0', far: '#5a3fb0', near: '#4a3298', ground: '#a88ad8', night: true },
  lighthouse: { skyTop: '#ff8a6a', skyBottom: '#ffe08a', far: '#ff9e86', near: '#4fb0e0', ground: '#e8c48c' },
  canyon: { skyTop: '#4fc3ff', skyBottom: '#ffe6b0', far: '#ff9a5a', near: '#e2683c', ground: '#f0b47a' },
  fest: { skyTop: '#5a3fc0', skyBottom: '#ff8fb8', far: '#8a5ad8', near: '#6a42c0', ground: '#d8a8e8', night: true },
};

function sea(g: Ctx, y: number, fill: string, w: number, h: number, seed: number): void {
  g.fillStyle = fill;
  g.fillRect(0, y, w, h - y);
  g.strokeStyle = inkOf(fill);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(w, y);
  g.stroke();
  g.strokeStyle = lightOf(fill, 0.6);
  g.lineWidth = 3;
  g.lineCap = 'round';
  const r = rng(seed);
  for (let i = 0; i < 18; i++) {
    const sx = r() * w;
    const sy = y + 10 + r() * (h - y - 20);
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(sx + 8, sy - 5, sx + 16, sy);
    g.quadraticCurveTo(sx + 24, sy - 5, sx + 32, sy);
    g.stroke();
  }
}

function soft(g: Ctx, p: Path2D, fill: string, b: Box, gloss = false): void {
  inked(g, p, fill, { b, ink: inkOf(fill), line: 3, gloss, shade: 0.12 });
}

function boat(g: Ctx, x: number, y: number, hull: string, sail: string): void {
  const s = new Path2D();
  s.moveTo(x, y - 6);
  s.lineTo(x + 4, y - 56);
  s.lineTo(x + 34, y - 6);
  s.closePath();
  soft(g, s, sail, box(x, y - 56, 34, 50));
  const h = new Path2D();
  h.moveTo(x - 22, y - 6);
  h.lineTo(x + 44, y - 6);
  h.lineTo(x + 34, y + 8);
  h.lineTo(x - 14, y + 8);
  h.closePath();
  soft(g, h, hull, box(x - 22, y - 6, 66, 14));
}

function building(g: Ctx, x: number, base: number, w: number, h: number, fill: string, win: string, seed: number, roof = true): void {
  const r = rng(seed);
  soft(g, wobblyRect(x, base - h, w, h + 60, 6, 1, seed), fill, box(x, base - h, w, h));
  if (roof) {
    const p = new Path2D();
    p.moveTo(x - 6, base - h + 2);
    p.lineTo(x + w / 2, base - h - 22);
    p.lineTo(x + w + 6, base - h + 2);
    p.closePath();
    soft(g, p, shadowOf(fill, 0.25), box(x, base - h - 22, w, 24));
  }
  for (let wy = base - h + 14; wy < base - 16; wy += 24) {
    for (let wx = x + 9; wx < x + w - 16; wx += 18) {
      if (r() < 0.7) soft(g, wobblyRect(wx, wy, 10, 13, 2, 0, wx), win, box(wx, wy, 10, 13));
    }
  }
}

function lollipopTree(g: Ctx, x: number, base: number, s: number, fill: string, pine = false): void {
  soft(g, wobblyRect(x - 4 * s, base - 22 * s, 8 * s, 24 * s, 3, 0, 1), '#a0642d', box(x - 4 * s, base - 22 * s, 8 * s, 24 * s));
  if (pine) {
    const p = new Path2D();
    p.moveTo(x - 22 * s, base - 16 * s);
    p.lineTo(x, base - 70 * s);
    p.lineTo(x + 22 * s, base - 16 * s);
    p.closePath();
    soft(g, p, fill, box(x - 22 * s, base - 70 * s, 44 * s, 54 * s));
    const cap = new Path2D();
    cap.moveTo(x - 9 * s, base - 50 * s);
    cap.lineTo(x, base - 70 * s);
    cap.lineTo(x + 9 * s, base - 50 * s);
    cap.quadraticCurveTo(x, base - 46 * s, x - 9 * s, base - 50 * s);
    g.fillStyle = '#ffffff';
    g.fill(cap);
  } else {
    soft(g, ellipsePath(x, base - 36 * s, 20 * s, 20 * s), fill, box(x - 20 * s, base - 56 * s, 40 * s, 40 * s), true);
  }
}

function bunting(g: Ctx, y: number, w: number, colors: string[]): void {
  const yAt = (x: number) => y + Math.sin((x / w) * Math.PI * 3) * 8;
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  for (let x = 0; x <= w; x += 10) {
    if (x === 0) g.moveTo(x, yAt(x));
    else g.lineTo(x, yAt(x));
  }
  g.stroke();
  for (let x = 12, i = 0; x < w; x += 32, i++) {
    const p = new Path2D();
    p.moveTo(x - 10, yAt(x - 10));
    p.lineTo(x + 10, yAt(x + 10));
    p.lineTo(x, yAt(x) + 20);
    p.closePath();
    soft(g, p, colors[i % colors.length], box(x - 10, yAt(x), 20, 20));
  }
}

function lantern(g: Ctx, x: number, y: number, r: number, color: string): void {
  g.fillStyle = lightOf(color, 0.6);
  g.globalAlpha = 0.45;
  g.beginPath();
  g.arc(x, y, r * 1.7, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  inked(g, ellipsePath(x, y, r, r * 1.15), color, { b: box(x - r, y - r, r * 2, r * 2.3), ink: INK, line: 2.5, gloss: true });
}

function moon(g: Ctx, x: number, y: number, r: number): void {
  inked(g, ellipsePath(x, y, r, r), '#fff3cf', { b: box(x - r, y - r, r * 2, r * 2), ink: INK, line: 3.5, gloss: false, shade: 0.1 });
  g.fillStyle = shadowOf('#fff3cf', 0.18);
  g.beginPath();
  g.arc(x - r * 0.3, y - r * 0.1, r * 0.2, 0, Math.PI * 2);
  g.arc(x + r * 0.25, y + r * 0.3, r * 0.13, 0, Math.PI * 2);
  g.fill();
}

function sun(g: Ctx, x: number, y: number, r: number): void {
  g.fillStyle = '#fff6b0';
  g.beginPath();
  g.arc(x, y, r * 1.4, 0, Math.PI * 2);
  g.fill();
  inked(g, ellipsePath(x, y, r, r), PAL.sun, { b: box(x - r, y - r, r * 2, r * 2), ink: '#d98a10', line: 3, gloss: true, shade: 0.1 });
}

/** Paints the street view seen through the hatch into an offscreen canvas (w x h). */
export function paintScenery(s: Scenery, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const p = PALETTES[s];
  sky(g, w, h, p.skyTop, p.skyBottom);
  const r = rng(s.length * 977 + s.charCodeAt(0));
  if (p.night) moon(g, w * 0.84, 62, 30);
  else if (s !== 'town') sun(g, w * 0.8, 58, 24);
  if (!p.night) {
    for (let i = 0; i < 3; i++) cloud(g, 80 + i * 330 + r() * 80, 40 + r() * 30, 34 + r() * 10, { seed: i + 3 });
  }
  const ground = h - 46;
  switch (s) {
    case 'harbor':
      sea(g, h * 0.5, p.near, w, h, 3);
      boat(g, 140, h * 0.52 + 8, PAL.tomato, '#ffffff');
      boat(g, 470, h * 0.55 + 10, PAL.sun, '#ffffff');
      boat(g, 800, h * 0.5 + 8, PAL.teal, '#fff3cf');
      for (let x = 30; x < w; x += 110) soft(g, wobblyRect(x, ground - 30, 14, 40, 4, 0, x), '#b8743a', box(x, ground - 30, 14, 40));
      break;
    case 'beach':
      sea(g, h * 0.48, p.near, w, h, 5);
      soft(g, wobblyRect(-10, ground - 24, w + 20, 80, 10, 0, 3), p.ground, box(0, ground - 24, w, 80));
      for (let i = 0; i < 4; i++) {
        const ux = 90 + i * 240 + r() * 50;
        soft(g, wobblyRect(ux - 3, ground - 72, 6, 56, 2, 0, i), '#b8743a', box(ux - 3, ground - 72, 6, 56));
        const um = new Path2D();
        um.arc(ux, ground - 66, 38, Math.PI, Math.PI * 2);
        um.closePath();
        soft(g, um, i % 2 ? PAL.tomato : PAL.sun, box(ux - 38, ground - 104, 76, 38), true);
      }
      break;
    case 'market':
      for (let i = 0; i < 6; i++) building(g, i * 170 - 20 + r() * 20, ground - 20, 110, 70 + r() * 40, ['#ffb27a', '#ffd27a', '#ff9e8a'][i % 3], '#fff3cf', 11 + i);
      for (let i = 0; i < 6; i++) {
        const sx = i * 170 + 10;
        soft(g, wobblyRect(sx, ground - 50, 130, 60, 4, 0, i), '#c98a52', box(sx, ground - 50, 130, 50));
        for (let k = 0; k < 6; k++) {
          const st = new Path2D();
          st.moveTo(sx - 8 + k * 25, ground - 76);
          st.lineTo(sx - 8 + (k + 1) * 25, ground - 76);
          st.lineTo(sx - 8 + (k + 1) * 25, ground - 60);
          st.arc(sx - 8 + k * 25 + 12.5, ground - 60, 12.5, 0, Math.PI);
          st.closePath();
          soft(g, st, k % 2 ? PAL.cream : [PAL.tomato, PAL.teal, PAL.tangerine][i % 3], box(sx + k * 25, ground - 76, 25, 28));
        }
      }
      break;
    case 'bridge': {
      hills(g, w, h, h * 0.58, 26, '#ffc49a', { seed: 3, ink: '#e08a6a' });
      sea(g, h * 0.62, p.near, w, h, 7);
      const arch = new Path2D();
      arch.moveTo(-20, h * 0.64);
      arch.quadraticCurveTo(w / 2, h * 0.08, w + 20, h * 0.64);
      g.strokeStyle = INK;
      g.lineWidth = 18;
      g.stroke(arch);
      g.strokeStyle = PAL.tomato;
      g.lineWidth = 11;
      g.stroke(arch);
      soft(g, wobblyRect(-10, h * 0.42, w + 20, 14, 4, 0, 2), '#e8553f', box(0, h * 0.42, w, 14));
      for (let x = 50; x < w; x += 90) lantern(g, x, h * 0.42 + 26, 9, PAL.sun);
      break;
    }
    case 'fair': {
      hills(g, w, h, h * 0.62, 24, p.far, { seed: 5 });
      const fx = w * 0.3, fy = h * 0.4;
      g.strokeStyle = INK;
      g.lineWidth = 7;
      g.beginPath();
      g.arc(fx, fy, 70, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = PAL.tomato;
      g.lineWidth = 4;
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(fx + Math.cos(a) * 70, fy + Math.sin(a) * 70);
        g.stroke();
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const cx = fx + Math.cos(a) * 70, cy = fy + Math.sin(a) * 70;
        soft(g, wobblyRect(cx - 9, cy, 18, 14, 4, 0, k), [PAL.sun, PAL.sky, PAL.pink][k % 3], box(cx - 9, cy, 18, 14));
      }
      for (let x = 14; x < w; x += 40) {
        g.strokeStyle = INK;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x + 5, ground + 4);
        g.lineTo(x + 5, ground - 34);
        g.stroke();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          soft(g, ellipsePath(x + 5 + Math.cos(a) * 8, ground - 40 + Math.sin(a) * 8, 6, 6), PAL.sun, box(x, ground - 50, 12, 12));
        }
        soft(g, ellipsePath(x + 5, ground - 40, 5, 5), '#a0642d', box(x, ground - 45, 10, 10));
      }
      break;
    }
    case 'town': {
      sun(g, w * 0.12, 54, 22);
      for (let i = 0; i < 7; i++) building(g, i * 150 - 30 + r() * 30, ground - 4, 100, 60 + r() * 50, p.far, '#fff3cf', 21 + i);
      const tx = w * 0.6;
      soft(g, wobblyRect(tx, 24, 64, ground, 4, 0, 5), PAL.tomato, box(tx, 24, 64, 160));
      const roof = new Path2D();
      roof.moveTo(tx - 10, 28);
      roof.lineTo(tx + 32, -8);
      roof.lineTo(tx + 74, 28);
      roof.closePath();
      soft(g, roof, '#9f86e8', box(tx - 10, -8, 84, 36));
      inked(g, ellipsePath(tx + 32, 66, 22, 22), '#ffffff', { b: box(tx + 10, 44, 44, 44), ink: INK, line: 3.5, gloss: false });
      g.strokeStyle = INK;
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(tx + 32, 66);
      g.lineTo(tx + 32, 50);
      g.moveTo(tx + 32, 66);
      g.lineTo(tx + 44, 70);
      g.stroke();
      for (let i = 0; i < 7; i++) building(g, i * 145 + r() * 30, ground + 14, 90, 36 + r() * 20, p.near, PAL.sun, 41 + i, false);
      break;
    }
    case 'river':
      hills(g, w, h, h * 0.52, 24, p.far, { seed: 9 });
      sea(g, h * 0.58, p.near, w, h, 9);
      for (let i = 0; i < 4; i++) boat(g, 60 + i * 230 + r() * 50, h * 0.66 + r() * 14, [PAL.tomato, PAL.sun, PAL.sky, PAL.lime][i], '#ffffff');
      bunting(g, 26, w, [PAL.tomato, PAL.sun, PAL.sky, PAL.lime]);
      break;
    case 'snow':
      for (let i = 0; i < 5; i++) {
        const mx = i * 230 - 40;
        const top = 46 + r() * 36;
        const m = new Path2D();
        m.moveTo(mx, ground + 10);
        m.lineTo(mx + 130, top);
        m.lineTo(mx + 260, ground + 10);
        m.closePath();
        soft(g, m, p.near, box(mx, top, 260, ground - top));
        const cap = new Path2D();
        cap.moveTo(mx + 130 - 34, top + 34 * ((ground - top) / 130));
        cap.lineTo(mx + 130, top);
        cap.lineTo(mx + 130 + 34, top + 34 * ((ground - top) / 130));
        cap.quadraticCurveTo(mx + 130, top + 24, mx + 130 - 34, top + 34 * ((ground - top) / 130));
        g.fillStyle = '#ffffff';
        g.fill(cap);
      }
      for (let x = 20; x < w; x += 80) lollipopTree(g, x + r() * 30, ground + 6, 1 + r() * 0.3, '#2fa85a', true);
      break;
    case 'night':
      for (let i = 0; i < 7; i++) building(g, i * 150 - 20 + r() * 20, ground - 10, 110, 70 + r() * 50, p.far, PAL.sun, 31 + i);
      for (let i = 0; i < 5; i++) {
        const nx = 40 + i * 190;
        const ny = 36 + (i % 2) * 34;
        const col = [PAL.pink, PAL.sky, PAL.sun, PAL.lime, PAL.tangerine][i];
        g.strokeStyle = INK;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(nx + 18, ny);
        g.lineTo(nx + 18, ny - 40);
        g.moveTo(nx + 72, ny);
        g.lineTo(nx + 72, ny - 40);
        g.stroke();
        inked(g, wobblyRect(nx, ny, 90, 36, 4, 2, i), col, { b: box(nx, ny, 90, 36), ink: INK, line: 3.5, gloss: false, shade: 0.2 });
        drawBao(g, i % 2 ? ['patty'] : ['chili'], nx + 45, ny + 18, 26, false);
      }
      for (let x = 20; x < w; x += 46) lantern(g, x, 22 + 30 * (1 - ((x / w) * 2 - 1) ** 2), 7, [PAL.sun, PAL.pink, PAL.sky][Math.floor(x / 46) % 3]);
      break;
    case 'lighthouse': {
      sea(g, h * 0.55, p.near, w, h, 11);
      const cliff = new Path2D();
      cliff.moveTo(w * 0.55, h);
      cliff.lineTo(w * 0.6, h * 0.48);
      cliff.quadraticCurveTo(w * 0.74, h * 0.4, w * 0.88, h * 0.46);
      cliff.lineTo(w * 0.96, h);
      cliff.closePath();
      soft(g, cliff, '#7bd23a', box(w * 0.55, h * 0.4, w * 0.41, h * 0.6));
      const lx = w * 0.72;
      g.fillStyle = 'rgba(255,240,150,0.55)';
      g.beginPath();
      g.moveTo(lx + 13, 26);
      g.lineTo(w * 0.38, 4);
      g.lineTo(w * 0.38, 52);
      g.closePath();
      g.fill();
      const tower = wobblyRect(lx, 30, 28, h * 0.46 - 30, 4, 0, 3);
      inked(g, tower, '#ffffff', { b: box(lx, 30, 28, h * 0.4), ink: INK, line: 3.5, gloss: false });
      g.save();
      g.clip(tower);
      g.fillStyle = PAL.tomato;
      for (let k = 0; k < 4; k++) g.fillRect(lx, 40 + k * 22, 28, 10);
      g.restore();
      g.strokeStyle = INK;
      g.lineWidth = 3.5;
      g.stroke(tower);
      inked(g, wobblyRect(lx + 3, 12, 22, 20, 4, 0, 2), PAL.sun, { b: box(lx + 3, 12, 22, 20), ink: INK, line: 3, gloss: true });
      break;
    }
    case 'canyon':
      for (let i = 0; i < 4; i++) {
        const mx = i * 260 + r() * 60;
        const mh = 70 + r() * 60;
        const mw = 140 + r() * 60;
        soft(g, wobblyRect(mx, ground - mh, mw, mh + 40, 6, 2, i), p.far, box(mx, ground - mh, mw, mh));
        soft(g, wobblyRect(mx - 8, ground - mh - 6, mw + 16, 14, 5, 1, i + 9), p.near, box(mx - 8, ground - mh - 6, mw + 16, 14));
      }
      for (let x = 50; x < w; x += 200) {
        const cx = x + r() * 80;
        soft(g, wobblyRect(cx - 8, ground - 64, 16, 70, 8, 0, 1), '#4fb52a', box(cx - 8, ground - 64, 16, 64), true);
        soft(g, wobblyRect(cx - 26, ground - 48, 12, 26, 6, 0, 2), '#4fb52a', box(cx - 26, ground - 48, 12, 26));
        soft(g, wobblyRect(cx + 14, ground - 54, 12, 28, 6, 0, 3), '#4fb52a', box(cx + 14, ground - 54, 12, 28));
      }
      break;
    case 'fest':
      for (let i = 0; i < 5; i++) {
        const tx = i * 200 + 10;
        const tent = new Path2D();
        tent.moveTo(tx, ground + 4);
        tent.lineTo(tx + 80, ground - 92);
        tent.lineTo(tx + 160, ground + 4);
        tent.closePath();
        soft(g, tent, i % 2 ? PAL.sun : PAL.pink, box(tx, ground - 92, 160, 96));
        const door = new Path2D();
        door.moveTo(tx + 58, ground + 4);
        door.lineTo(tx + 80, ground - 44);
        door.lineTo(tx + 102, ground + 4);
        door.closePath();
        soft(g, door, PAL.cream, box(tx + 58, ground - 44, 44, 48));
      }
      bunting(g, 22, w, [PAL.pink, PAL.sun, PAL.lime, PAL.sky]);
      break;
  }
  const gr = wobblyRect(-10, ground, w + 20, h - ground + 20, 6, 0, 2);
  inked(g, gr, p.ground, { b: box(0, ground, w, h - ground), ink: inkOf(p.ground), line: 3, gloss: false, shade: 0.02 });
  return c;
}

export { mix };
