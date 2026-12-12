/**
 * Tint & Tilt sprites and props, drawn with the Flash-era kit in ./flash-art.
 * Everything here is pure drawing: no game state, no DOM beyond the canvas passed in.
 */
import {
  type Box, ellipsePath, eyes, inked, letters, lightOf, mouth, rng, shadowOf, silhouette, wobblyRect,
} from './flash-art';
import { BLUE, GREEN, MUD, ORANGE, PURPLE, RED, STONE, YELLOW } from './logic';

type Ctx = CanvasRenderingContext2D;

export const INK = '#1e1030';
export const CREAM = '#fff3cf';
export const WOOD = '#e0954a';
export const WALL = '#8edcec';

/** Paint colours. Each also carries a shape mark (see MARKS), so no pair relies on hue alone. */
export const FILL: Record<number, string> = {
  [STONE]: '#b9b5c9', [RED]: '#ff4f5e', [YELLOW]: '#ffd12e', [BLUE]: '#3d86ff',
  [ORANGE]: '#ff9a1f', [GREEN]: '#46c95a', [PURPLE]: '#9b5cff', [MUD]: '#8d5f3b',
};

/**
 * Colour-blind-safe marks. Each primary has a shape: red a spike, yellow a ball, blue a drop.
 * A blend wears both of its parents' marks, so the mark itself spells out the recipe.
 */
export type Mark = 'spike' | 'ball' | 'drop';
export function marksOf(color: number): Mark[] {
  if (color === STONE || color === MUD) return [];
  const out: Mark[] = [];
  if (color & RED) out.push('spike');
  if (color & YELLOW) out.push('ball');
  if (color & BLUE) out.push('drop');
  return out;
}

/** A mark shape, k tall, base centred on (0, 0), pointing up. */
function markPath(m: Mark, k: number, stalk: boolean): Path2D {
  const p = new Path2D();
  if (m === 'spike') {
    p.moveTo(-k * 0.42, k * 0.25);
    p.quadraticCurveTo(-k * 0.32, -k * 0.45, k * 0.06, -k * 1.0);
    p.quadraticCurveTo(k * 0.3, -k * 0.42, k * 0.42, k * 0.25);
    p.closePath();
  } else if (m === 'ball') {
    if (stalk) {
      p.moveTo(-k * 0.13, k * 0.25);
      p.lineTo(-k * 0.1, -k * 0.4);
      p.lineTo(k * 0.1, -k * 0.4);
      p.lineTo(k * 0.13, k * 0.25);
      p.closePath();
      p.moveTo(k * 0.44, -k * 0.66);
      p.arc(0, -k * 0.66, k * 0.44, 0, Math.PI * 2);
    } else {
      p.arc(0, -k * 0.4, k * 0.4, 0, Math.PI * 2);
    }
  } else {
    const dy = stalk ? -k * 0.62 : 0;
    const q = stalk ? 0.76 : 1;
    if (stalk) {
      p.moveTo(-k * 0.13, k * 0.25);
      p.lineTo(-k * 0.1, -k * 0.5);
      p.lineTo(k * 0.1, -k * 0.5);
      p.lineTo(k * 0.13, k * 0.25);
      p.closePath();
    }
    const X = (v: number) => v * k * q;
    const Y = (v: number) => dy + v * k * q;
    p.moveTo(X(0), Y(-1.02));
    p.bezierCurveTo(X(0.16), Y(-0.66), X(0.5), Y(-0.42), X(0.5), Y(-0.08));
    p.bezierCurveTo(X(0.5), Y(0.2), X(0.26), Y(0.36), X(0), Y(0.36));
    p.bezierCurveTo(X(-0.26), Y(0.36), X(-0.5), Y(0.2), X(-0.5), Y(-0.08));
    p.bezierCurveTo(X(-0.5), Y(-0.42), X(-0.16), Y(-0.66), X(0), Y(-1.02));
    p.closePath();
  }
  return p;
}

function moved(p: Path2D, x: number, y: number, rot = 0): Path2D {
  const q = new Path2D();
  q.addPath(p, new DOMMatrix().translate(x, y).rotate((rot * 180) / Math.PI));
  return q;
}

/** The marks of a colour as stand-alone icons (ring centres, gates, legend). size = icon height. */
export function drawMarks(ctx: Ctx, cx: number, cy: number, size: number, color: number, fill = FILL[color], ink = INK): void {
  const ms = marksOf(color);
  if (!ms.length) return;
  const k = ms.length === 1 ? size : size * 0.8;
  const gap = k * 0.58;
  ms.forEach((m, i) => {
    const x = cx + (i - (ms.length - 1) / 2) * gap;
    const p = moved(markPath(m, k, false), x, cy + k * 0.38);
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, k * 0.2);
    ctx.strokeStyle = ink;
    ctx.stroke(p);
    ctx.fillStyle = fill;
    ctx.fill(p);
  });
  if (ms.length > 1) {
    // single pass of fills on top so the two icons read as one badge
    ms.forEach((m, i) => {
      const x = cx + (i - (ms.length - 1) / 2) * gap;
      ctx.fillStyle = fill;
      ctx.fill(moved(markPath(m, k, false), x, cy + k * 0.38));
    });
  }
}

export type Mood = 'idle' | 'happy' | 'oh' | 'sad' | 'sleep';

export interface BlobDraw {
  /** Scale about the feet (squash and stretch). */
  sx?: number;
  sy?: number;
  /** Gaze, -1..1. */
  lookX?: number;
  lookY?: number;
  blink?: number;
  mood?: Mood;
  seed?: number;
  /** Body width as a multiple of the default (the title hero is chubbier). */
  wide?: number;
  rot?: number;
  /** Draw only the body (to cache it) or only the face (on top of a cached body). */
  part?: 'all' | 'body' | 'face';
}

export const lineForBlob = (s: number) => Math.max(2.2, Math.min(s * 0.07, 3 + s * 0.03));

/**
 * A paint-jelly blob standing with its feet at (x, feetY). s is its overall size (about
 * its height including the marks). Recipe: thick silhouette, marks, body cel-shaded with gloss,
 * then the face.
 */
export function drawBlob(ctx: Ctx, x: number, feetY: number, s: number, color: number, o: BlobDraw = {}): void {
  const line = lineForBlob(s);
  const w = s * 0.94 * (o.wide ?? 1);
  const h = s * 0.74;
  const part = o.part ?? 'all';
  ctx.save();
  ctx.translate(x, feetY);
  if (part !== 'face') {
    ctx.fillStyle = 'rgba(30,16,48,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.46 * (o.sx ?? 1), s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(o.sx ?? 1, o.sy ?? 1);

  const fill = FILL[color];
  if (color === STONE) {
    drawStone(ctx, w, h, line, o.seed ?? 1);
    ctx.restore();
    return;
  }
  const isMud = color === MUD;
  const bh = isMud ? h * 0.9 : h;
  if (part === 'face') {
    drawFace(ctx, w, bh, s, line, isMud ? 'sad' : o.mood ?? 'idle', o, isMud);
    ctx.restore();
    return;
  }
  const body = isMud ? mudBody(w * 1.04, h * 0.9) : blobPathFeet(w, h);
  const parts: Path2D[] = [];
  const ms = marksOf(color);
  const k = s * (ms.length > 1 ? 0.27 : 0.3);
  ms.forEach((m, i) => {
    const off = ms.length === 1 ? 0 : (i === 0 ? -1 : 1);
    const lift = m === 'ball' ? k * 0.05 : 0;
    parts.push(moved(markPath(m, k, true), off * w * 0.2, -bh + k * 0.3 + Math.abs(off) * bh * 0.04 - lift, off * 0.28));
  });
  const drips = isMud ? [ellipsePath(0, -h * 0.03, w * 0.6, h * 0.11)] : [];
  silhouette(ctx, parts, INK, line * 0.78);
  silhouette(ctx, [...drips, body], INK, line);
  for (const p of parts) inked(ctx, p, fill, { b: { x: -w * 0.4, y: -bh - k, w: w * 0.8, h: k * 1.2 }, ink: INK, line: line * 0.8, shade: 0.1, gloss: false });
  for (const d of drips) inked(ctx, d, shadowOf(fill, 0.15), { b: { x: -w * 0.6, y: -h * 0.14, w: w * 1.2, h: h * 0.22 }, ink: INK, line: line * 0.8, shade: 0.3, gloss: false });
  inked(ctx, body, fill, { b: { x: -w / 2, y: -bh, w, h: bh }, ink: INK, line: line * 0.8, shade: 0.14, gloss: !isMud });
  if (isMud) {
    ctx.fillStyle = shadowOf(fill, 0.35);
    for (const [bx, by, br] of [[-0.22, -0.72, 0.05], [0.3, -0.55, 0.035], [0.12, -0.18, 0.04]]) {
      ctx.beginPath();
      ctx.arc(bx * w, by * bh, br * w, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (part === 'all') drawFace(ctx, w, bh, s, line, isMud ? 'sad' : o.mood ?? 'idle', o, isMud);
  ctx.restore();
}

function blobPathFeet(w: number, h: number): Path2D {
  const p = new Path2D();
  const l = -w / 2, r = w / 2, t = -h;
  p.moveTo(0, t);
  p.bezierCurveTo(r * 0.78, t, r, -h * 0.66, r * 1.02, -h * 0.3);
  p.bezierCurveTo(r * 1.04, -h * 0.02, r * 0.7, 0, 0, 0);
  p.bezierCurveTo(l * 0.7, 0, l * 1.04, -h * 0.02, l * 1.02, -h * 0.3);
  p.bezierCurveTo(l, -h * 0.66, l * 0.78, t, 0, t);
  p.closePath();
  return p;
}

function mudBody(w: number, h: number): Path2D {
  const p = new Path2D();
  const r = w / 2;
  p.moveTo(-r, -h * 0.05);
  p.bezierCurveTo(-r * 1.05, -h * 0.6, -r * 0.6, -h, -r * 0.15, -h * 0.94);
  p.quadraticCurveTo(0, -h * 1.08, r * 0.2, -h * 0.95);
  p.bezierCurveTo(r * 0.7, -h * 0.98, r * 1.06, -h * 0.55, r, -h * 0.05);
  p.quadraticCurveTo(r * 0.5, h * 0.04, 0, 0);
  p.quadraticCurveTo(-r * 0.5, h * 0.04, -r, -h * 0.05);
  p.closePath();
  return p;
}

function drawFace(ctx: Ctx, w: number, h: number, s: number, line: number, mood: Mood, o: BlobDraw, isMud: boolean): void {
  const ey = -h * 0.57;
  const er = s * 0.1;
  const fl = Math.max(1.6, line * 0.62);
  if (mood === 'sleep') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = fl * 1.2;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * er * 0.95, ey, er * 0.6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else {
    eyes(ctx, 0, ey, er, {
      lookX: o.lookX ?? 0, lookY: o.lookY ?? 0, blink: Math.max(o.blink ?? 0, isMud ? 0.4 : 0), ink: INK, line: fl, pupil: 0.64,
    });
  }
  if (!isMud && mood !== 'sleep') {
    ctx.fillStyle = 'rgba(255,111,142,0.45)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * w * 0.3, -h * 0.36, s * 0.065, s * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const my = -h * 0.27;
  ctx.strokeStyle = INK;
  ctx.lineWidth = fl;
  ctx.lineCap = 'round';
  if (mood === 'happy') {
    mouth(ctx, 0, my - s * 0.02, s * 0.2, 0.8, INK, fl);
  } else if (mood === 'oh') {
    const p = ellipsePath(0, my + s * 0.01, s * 0.04, s * 0.055);
    ctx.fillStyle = '#5a1430';
    ctx.fill(p);
    ctx.stroke(p);
  } else if (mood === 'sad') {
    ctx.beginPath();
    if (isMud) {
      ctx.moveTo(-s * 0.1, my + s * 0.02);
      ctx.quadraticCurveTo(-s * 0.05, my - s * 0.03, 0, my + s * 0.01);
      ctx.quadraticCurveTo(s * 0.05, my + s * 0.05, s * 0.1, my);
    } else {
      ctx.arc(0, my + s * 0.08, s * 0.07, 1.2 * Math.PI, 1.8 * Math.PI);
    }
    ctx.stroke();
  } else if (mood === 'sleep') {
    ctx.beginPath();
    ctx.arc(0, my, s * 0.03, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, my - s * 0.045, s * 0.07, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
  }
}

function drawStone(ctx: Ctx, w: number, h: number, line: number, seed: number): void {
  const rnd = rng(seed * 31 + 7);
  const n = 8;
  const pts: Array<[number, number]> = [];
  const cy = -h * 0.42;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const rr = 0.86 + rnd() * 0.18;
    pts.push([Math.cos(a) * w * 0.47 * rr, cy + Math.sin(a) * h * 0.44 * rr]);
  }
  const p = new Path2D();
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  const m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  p.closePath();
  silhouette(ctx, [p], INK, line);
  inked(ctx, p, FILL[STONE], { b: { x: -w / 2, y: cy - h * 0.44, w, h: h * 0.88 }, ink: INK, line: line * 0.8, shade: 0.18, gloss: false });
  ctx.strokeStyle = shadowOf(FILL[STONE], 0.5);
  ctx.lineWidth = Math.max(1.5, line * 0.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.12, cy - h * 0.3);
  ctx.lineTo(w * 0.2, cy - h * 0.12);
  ctx.lineTo(w * 0.3, cy - h * 0.08);
  ctx.moveTo(-w * 0.3, cy + h * 0.18);
  ctx.lineTo(-w * 0.18, cy + h * 0.24);
  ctx.stroke();
  ctx.fillStyle = lightOf(FILL[STONE], 0.6);
  ctx.beginPath();
  ctx.ellipse(-w * 0.2, cy - h * 0.22, w * 0.1, h * 0.05, -0.4, 0, Math.PI * 2);
  ctx.fill();
  drawFace(ctx, w, h * 0.9, w, line, 'sleep', {}, false);
}

/* ------------------------------------------------------------------ props and UI */

/** Fat 5-point star: yellow with a cel shadow and ink outline, or an empty slot. */
export function star(ctx: Ctx, x: number, y: number, r: number, on: boolean, empty = '#d9cdb0'): void {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.48 : r;
    if (i === 0) p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  p.closePath();
  ctx.lineJoin = 'round';
  inked(ctx, p, on ? '#ffcf2e' : empty, { b: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, ink: INK, line: Math.max(2, r * 0.2), shade: on ? 0.16 : 0, gloss: false });
  if (on) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.18, y - r * 0.22, r * 0.14, r * 0.08, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A keyboard key cap: cream key on a darker lip, ink outline, ink label (or arrow glyph). */
export function keyCap(ctx: Ctx, x: number, y: number, w: number, h: number, label: string): void {
  const lip = Math.max(3, h * 0.14);
  const base = wobblyRect(x, y + lip, w, h - lip, h * 0.22, 0.6, label.length + 3);
  const top = wobblyRect(x, y, w, h - lip, h * 0.22, 0.6, label.length + 3);
  ctx.fillStyle = shadowOf(CREAM, 0.38);
  ctx.fill(base);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke(base);
  ctx.fillStyle = CREAM;
  ctx.fill(top);
  ctx.stroke(top);
  const cx = x + w / 2;
  const cy = y + (h - lip) / 2;
  const arrows: Record<string, number> = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };
  if (label in arrows) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((arrows[label] * Math.PI) / 2);
    const k = h * 0.2;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, -k * 1.1);
    ctx.lineTo(k, k * 0.6);
    ctx.lineTo(-k, k * 0.6);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }
  const size = label.length > 1 ? Math.max(13, h * 0.34) : Math.max(14, h * 0.48);
  ctx.font = '900 ' + size + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(label, cx, cy + 1);
}

export type CoinGlyph = 'sound' | 'mute' | 'back' | 'help' | 'close';

/** A yellow coin button holding an ink glyph (sound, back, help, close). */
export function coin(ctx: Ctx, cx: number, cy: number, r: number, glyph: CoinGlyph, hover = 0, color = '#ffcf2e'): void {
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + hover * 0.1;
  ctx.scale(sc, sc);
  ctx.rotate(hover * 0.06);
  const lip = r * 0.16;
  ctx.fillStyle = shadowOf(color, 0.45);
  ctx.beginPath();
  ctx.arc(0, lip, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(3, r * 0.11);
  ctx.strokeStyle = INK;
  ctx.stroke();
  inked(ctx, ellipsePath(0, 0, r, r), color, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: Math.max(3, r * 0.11), shade: 0.1 });
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const k = r * 0.5;
  if (glyph === 'sound' || glyph === 'mute') {
    ctx.beginPath();
    ctx.moveTo(-k * 0.9, -k * 0.35);
    ctx.lineTo(-k * 0.45, -k * 0.35);
    ctx.lineTo(k * 0.1, -k * 0.85);
    ctx.lineTo(k * 0.1, k * 0.85);
    ctx.lineTo(-k * 0.45, k * 0.35);
    ctx.lineTo(-k * 0.9, k * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath();
    if (glyph === 'sound') {
      ctx.arc(k * 0.15, 0, k * 0.5, -0.8, 0.8);
      ctx.moveTo(k * 0.15 + Math.cos(-0.8) * k * 0.9, Math.sin(-0.8) * k * 0.9);
      ctx.arc(k * 0.15, 0, k * 0.9, -0.8, 0.8);
    } else {
      ctx.moveTo(k * 0.4, -k * 0.4);
      ctx.lineTo(k * 1.0, k * 0.4);
      ctx.moveTo(k * 1.0, -k * 0.4);
      ctx.lineTo(k * 0.4, k * 0.4);
    }
    ctx.stroke();
  } else if (glyph === 'back') {
    ctx.beginPath();
    ctx.moveTo(-k * 0.95, 0);
    ctx.lineTo(-k * 0.05, -k * 0.85);
    ctx.lineTo(-k * 0.05, -k * 0.35);
    ctx.lineTo(k * 0.9, -k * 0.35);
    ctx.lineTo(k * 0.9, k * 0.35);
    ctx.lineTo(-k * 0.05, k * 0.35);
    ctx.lineTo(-k * 0.05, k * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (glyph === 'close') {
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(-k * 0.6, -k * 0.6);
    ctx.lineTo(k * 0.6, k * 0.6);
    ctx.moveTo(k * 0.6, -k * 0.6);
    ctx.lineTo(-k * 0.6, k * 0.6);
    ctx.stroke();
  } else {
    letters(ctx, '?', 0, 0, { size: r * 0.95, fill: '#ffffff', ink: INK, weight: 26, outline: 9, depth: 6, wobble: 0, seed: 4 });
  }
  ctx.restore();
}

/** A wooden sign board: planks, lighter top edges, nails, ink outline and a flat offset shadow. */
export function woodSign(ctx: Ctx, b: Box, seed = 2): void {
  const p = wobblyRect(b.x, b.y, b.w, b.h, 12, 1.5, seed);
  ctx.save();
  ctx.fillStyle = 'rgba(30,16,48,0.28)';
  ctx.translate(5, 7);
  ctx.fill(p);
  ctx.translate(-5, -7);
  ctx.fillStyle = WOOD;
  ctx.fill(p);
  ctx.clip(p);
  const planks = Math.max(1, Math.round(b.h / 34));
  const ph = b.h / planks;
  for (let i = 0; i < planks; i++) {
    const y = b.y + i * ph;
    ctx.fillStyle = shadowOf(WOOD, 0.22);
    ctx.fillRect(b.x, y + ph - 6, b.w, 6);
    ctx.fillStyle = lightOf(WOOD, 0.35);
    ctx.fillRect(b.x, y + 2, b.w, 3);
    if (i > 0) {
      ctx.strokeStyle = shadowOf(WOOD, 0.55);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, y);
      ctx.lineTo(b.x + b.w, y);
      ctx.stroke();
    }
  }
  const rnd = rng(seed);
  ctx.strokeStyle = shadowOf(WOOD, 0.3);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < b.w / 40; i++) {
    const gx = b.x + 10 + rnd() * (b.w - 40);
    const gy = b.y + 8 + rnd() * (b.h - 16);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 14 + rnd() * 18, gy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke(p);
  ctx.fillStyle = shadowOf(WOOD, 0.6);
  for (const [nx, ny] of [[b.x + 12, b.y + 12], [b.x + b.w - 12, b.y + 12], [b.x + 12, b.y + b.h - 12], [b.x + b.w - 12, b.y + b.h - 12]]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Flat paint splat with an ink outline (wall decoration and cleared-screen stamps). */
export function splat(ctx: Ctx, x: number, y: number, r: number, color: string, seed: number, ink: string | null = INK): void {
  const rnd = rng(seed);
  const p = new Path2D();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (i % 2 ? 0.72 + rnd() * 0.12 : 0.95 + rnd() * 0.2);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) p.moveTo(px, py);
    else {
      const am = a - Math.PI / n;
      const cr = r * (i % 2 ? 1.15 : 0.6);
      p.quadraticCurveTo(x + Math.cos(am) * cr, y + Math.sin(am) * cr, px, py);
    }
  }
  p.closePath();
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2;
    const d = r * (1.3 + rnd() * 0.4);
    p.moveTo(x + Math.cos(a) * d + r * 0.14, y + Math.sin(a) * d);
    p.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.1 + rnd() * 0.08), 0, Math.PI * 2);
  }
  ctx.fillStyle = color;
  ctx.fill(p);
  if (ink) {
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.stroke(p);
  }
}

/** Painted target ring on the canvas floor with the colour's marks in the middle. */
export function targetRing(ctx: Ctx, cx: number, cy: number, cell: number, color: number): void {
  const r = cell * 0.33;
  const t = Math.max(4, cell * 0.1);
  ctx.lineWidth = t + 4;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = t;
  ctx.strokeStyle = FILL[color];
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + t / 2, 0, Math.PI * 2);
  ctx.arc(cx, cy, r - t / 2, 0, Math.PI * 2, true);
  ctx.clip();
  ctx.strokeStyle = shadowOf(FILL[color], 0.3);
  ctx.lineWidth = t * 0.4;
  ctx.beginPath();
  ctx.arc(cx + t * 0.25, cy + t * 0.3, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawMarks(ctx, cx, cy, cell * 0.3, color, lightOf(FILL[color], 0.25));
}

