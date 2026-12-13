/**
 * Paper UI for Ember Errand: string-tied paper tags that swing when the pointer brushes them,
 * the felt side rail, pinned notes with torn edges, the paper bell and the lit-hearth medallion.
 */
import { flamePts, paperFire } from './art';
import { drawCutNumber } from './glyphs';
import { canvas, cutOutline, INK, paperPiece, pencil, pencilText, polyPath, rng, stitch, tack, UI_FONT, type Ctx, type Pt } from './paper';

export type TagIcon = 'retry' | 'solution' | 'menu' | 'bell' | 'bell-off' | 'none';

export interface Tag {
  id: string;
  label: string;
  /** Pivot (the tack). */
  px: number;
  py: number;
  w: number;
  h: number;
  /** String length from tack to the hole. */
  str: number;
  rest: number;
  ang: number;
  vel: number;
  hover: boolean;
  vertical: boolean;
  color: string;
  size: number;
  icon: TagIcon;
  /** Big cut-paper number on a rail tag. */
  number?: number;
  focus: boolean;
  sprite?: HTMLCanvasElement;
  seed: number;
}

const PAD = 14;
const K = 2;

export function makeTag(id: string, label: string, px: number, py: number, o: Partial<Tag> = {}): Tag {
  const vertical = o.vertical ?? false;
  const size = o.size ?? 19;
  let w = o.w ?? 0;
  if (!w) {
    const c = canvas(4, 4).getContext('2d')!;
    c.font = `bold ${size}px ${UI_FONT}`;
    w = Math.ceil(c.measureText(label).width) + 46;
  }
  const seed = o.seed ?? Array.from(id).reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 9973;
  return {
    id,
    label,
    px,
    py,
    w,
    h: o.h ?? (vertical ? 52 : 38),
    str: o.str ?? 16,
    rest: o.rest ?? (rng(seed)() - 0.5) * 0.12,
    ang: 0,
    vel: 0,
    hover: false,
    vertical,
    color: o.color ?? '#f5efdc',
    size,
    icon: o.icon ?? 'none',
    number: o.number,
    focus: false,
    seed,
  };
}

/** Body outline in tag-local space (origin at the hole). */
function tagShape(t: Tag): Pt[] {
  const c = 9;
  if (t.vertical) {
    const x0 = -t.w / 2;
    const x1 = t.w / 2;
    const y0 = -9;
    const y1 = t.h - 9;
    return [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1], [x0, y1], [x0, y0 + c]];
  }
  const x0 = -12;
  const x1 = t.w - 12;
  const y0 = -t.h / 2;
  const y1 = t.h / 2;
  return [[x0, y0 + c], [x0 + c, y0], [x1, y0], [x1, y1], [x0 + c, y1], [x0, y1 - c]];
}

function bell(c: Ctx, x: number, y: number, s: number, off: boolean): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const body: Pt[] = [[-2, -11], [2, -11], [6, -7], [7, 2], [11, 7], [-11, 7], [-7, 2], [-6, -7]];
  paperPiece(c, cutOutline(body, 77, 0.4, 5), '#e2b84f', { grain: 0.6, shadow: 0.4, edge: 'rgba(255,250,220,0.7)' });
  c.fillStyle = '#8a6420';
  c.beginPath();
  c.arc(0, 9.5, 2.6, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(120,80,20,0.6)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-6, 3);
  c.lineTo(6, 3);
  c.stroke();
  if (off) {
    c.strokeStyle = INK.wool;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.setLineDash([3.5, 2]);
    c.beginPath();
    c.moveTo(-12, -12);
    c.lineTo(12, 12);
    c.stroke();
  } else {
    c.strokeStyle = 'rgba(80,70,60,0.7)';
    c.lineWidth = 1.1;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, -1, 15, -0.5, 0.2);
    c.moveTo(13, -9);
    c.arc(0, -1, 18, -0.55, 0.25);
    c.stroke();
  }
  c.restore();
}

function icon(c: Ctx, kind: TagIcon, x: number, y: number, seed: number): void {
  if (kind === 'bell' || kind === 'bell-off') return bell(c, x, y, 1, kind === 'bell-off');
  if (kind === 'retry') {
    const pts: Pt[] = [];
    for (let a = -0.4; a < 4.9; a += 0.3) pts.push([x + Math.cos(a) * 9, y + Math.sin(a) * 9]);
    pencil(c, pts, seed, 2.2, '#4a3222');
    const [ex, ey] = pts[pts.length - 1];
    pencil(c, [[ex - 6, ey - 3], [ex, ey], [ex + 1, ey + 6]], seed + 1, 2.2, '#4a3222');
  } else if (kind === 'solution') {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#4a3222';
      c.beginPath();
      c.arc(x - 11 + i * 6, y + 5 - Math.sin(i * 0.9) * 9, 1.6, 0, Math.PI * 2);
      c.fill();
    }
    c.save();
    c.translate(x + 11, y - 3);
    c.scale(0.55, 0.55);
    paperFire(c, 0, 6, 7, 18, 1, 61, false);
    c.restore();
  } else if (kind === 'menu') {
    for (let i = 0; i < 3; i++) pencil(c, [[x - 10, y - 7 + i * 7], [x + 10, y - 7.5 + i * 7]], seed + i, 2.4, '#4a3222');
  }
}

function renderTag(t: Tag): HTMLCanvasElement {
  const shape = tagShape(t);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of shape) {
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const W = maxX - minX + PAD * 2;
  const H = maxY - minY + PAD * 2;
  const cv = canvas(W * K, H * K);
  const c = cv.getContext('2d')!;
  c.scale(K, K);
  c.translate(PAD - minX, PAD - minY);
  const pts = cutOutline(shape, t.seed, 0.9, 12);
  paperPiece(c, pts, t.color, { grain: 1, shadow: 1 });
  c.strokeStyle = 'rgba(120,100,70,0.35)';
  c.lineWidth = 0.8;
  c.beginPath();
  polyPath(c, shape.map(([x, y]) => [x * 0.92 + (t.vertical ? 0 : 0.8), y * 0.86 + (t.vertical ? 1.5 : 0)] as Pt));
  c.setLineDash([1.5, 3]);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#9fb8cc';
  c.beginPath();
  c.arc(0, 0, 5.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#4b4236';
  c.beginPath();
  c.arc(0, 0, 2.6, 0, Math.PI * 2);
  c.fill();
  const ink = '#4a3222';
  if (t.vertical) {
    const cy = t.h / 2 - 6;
    if (t.number !== undefined) {
      drawCutNumber(c, t.number, 0, cy - 2, 25, { face: INK.ember, back: '#8f2a14', offset: 1.5, seed: t.number * 3 + 1, tilt: 0.08, hop: 1 });
      c.font = `bold 9px ${UI_FONT}`;
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.fillText('hearth', 0, t.h - 14);
    } else {
      icon(c, t.icon, 0, cy - 5, t.seed);
      c.font = `bold 10px ${UI_FONT}`;
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(t.label, 0, t.h - 16);
    }
  } else {
    let tx = 6;
    if (t.icon !== 'none') {
      icon(c, t.icon, 14, 0, t.seed);
      tx = 32;
    }
    c.font = `bold ${t.size}px ${UI_FONT}`;
    c.fillStyle = ink;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(t.label, tx, 1);
  }
  (cv as HTMLCanvasElement & { ox: number; oy: number }).ox = minX - PAD;
  (cv as HTMLCanvasElement & { ox: number; oy: number }).oy = minY - PAD;
  return cv;
}

export function invalidate(t: Tag): void {
  t.sprite = undefined;
}

export function updateTag(t: Tag, dt: number, px: number, py: number, active: boolean): void {
  const over = active && hitTag(t, px, py);
  if (over && !t.hover) t.vel += (t.vel >= 0 ? 1 : -1) * (t.vertical ? 3.2 : 2.2);
  t.hover = over;
  const k = 38;
  const damp = 3.2;
  t.vel += (-(t.ang - t.rest) * k - t.vel * damp) * dt;
  t.ang += t.vel * dt;
}

export function nudge(t: Tag, v: number): void {
  t.vel += v;
}

export function hitTag(t: Tag, x: number, y: number): boolean {
  const dx = x - t.px;
  const dy = y - t.py;
  const c = Math.cos(-t.ang);
  const s = Math.sin(-t.ang);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c - t.str;
  if (t.vertical) return lx >= -t.w / 2 && lx <= t.w / 2 && ly >= -10 && ly <= t.h - 8;
  return lx >= -14 && lx <= t.w - 10 && ly >= -t.h / 2 - 2 && ly <= t.h / 2 + 2;
}

export function drawTag(ctx: Ctx, t: Tag, showTack = true): void {
  if (!t.sprite) t.sprite = renderTag(t);
  const sp = t.sprite as HTMLCanvasElement & { ox: number; oy: number };
  ctx.save();
  ctx.translate(t.px, t.py);
  ctx.rotate(t.ang);
  ctx.strokeStyle = 'rgba(30,30,40,0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(1.5, 2);
  ctx.lineTo(1.5, t.str + 2);
  ctx.stroke();
  ctx.strokeStyle = '#d9cfb6';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-1, t.str - 2);
  ctx.moveTo(0, 0);
  ctx.lineTo(1.5, t.str - 2);
  ctx.stroke();
  ctx.translate(0, t.str);
  ctx.drawImage(sp, sp.ox, sp.oy, sp.width / K, sp.height / K);
  ctx.strokeStyle = '#d9cfb6';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, -3, 3.4, 5, 0, -Math.PI * 0.9, Math.PI * 0.6);
  ctx.stroke();
  if (t.focus || t.hover) {
    ctx.strokeStyle = t.focus ? 'rgba(232,96,30,0.9)' : 'rgba(232,96,30,0.5)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    polyPath(ctx, tagShape(t).map(([x, y]) => [x * 1.0 + (x > 0 ? 4 : -4), y + (y > 0 ? 4 : -4)] as Pt));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (showTack) tack(ctx, t.px, t.py, 4.5);
}

// ---------------------------------------------------------------- rail

/** The 64 px felt strip that holds the in-game tags. Painted into the cached layer. */
export function paintRail(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const pts: Pt[] = cutOutline([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 812, 1.5, 18);
  paperPiece(ctx, pts, INK.pine, { grain: 1, shadow: 1.3, edge: 'rgba(255,255,255,0.1)' });
  const q = rng(4);
  ctx.save();
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = q() < 0.5 ? '#000000' : '#8fc0a4';
    ctx.fillRect(x + q() * w, y + q() * h, 1, 1 + q() * 2);
  }
  ctx.restore();
  stitch(ctx, [[x + 6, y + 6], [x + w - 6, y + 6], [x + w - 6, y + h - 6], [x + 6, y + h - 6]], '#e6dcbc', true, [4, 3.5], 1.2);
}

// ---------------------------------------------------------------- notes and medallion

/** A paper note with one torn edge, pinned with a tack, holding wrapped text lines. */
export function makeNote(lines: Array<{ text: string; size: number; color?: string; italic?: boolean }>, w: number, seed: number, color = '#fbf8ef'): HTMLCanvasElement & { ox: number; oy: number } {
  const lh = lines.reduce((s, l) => s + l.size * 1.45, 0);
  const h = lh + 40;
  const k = 2;
  const cv = canvas((w + 30) * k, (h + 30) * k) as HTMLCanvasElement & { ox: number; oy: number };
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  c.translate(15, 12);
  const q = rng(seed);
  const pts: Pt[] = [[0, 0], [w, 0]];
  for (let y = 0; y <= h; y += 4) pts.push([w + (q() - 0.5) * 3, y]);
  for (let x = w; x >= 0; x -= 3.5) pts.push([x, h + (q() - 0.5) * 4 - (q() < 0.1 ? 3 : 0)]);
  paperPiece(c, cutOutline(pts.slice(0, 2), seed, 0.5, 30).concat(pts.slice(2)), color, { grain: 1, shadow: 1.2 });
  c.strokeStyle = 'rgba(159,184,204,0.6)';
  c.lineWidth = 0.8;
  for (let y = 34; y < h - 4; y += 20) {
    c.beginPath();
    c.moveTo(8, y + 4);
    c.lineTo(w - 6, y + 4);
    c.stroke();
  }
  let y = 30;
  for (const l of lines) {
    c.font = `${l.italic ? 'italic ' : ''}bold ${l.size}px ${UI_FONT}`;
    c.fillStyle = l.color ?? '#4a3222';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(l.text, w / 2, y);
    y += l.size * 1.45;
  }
  cv.ox = -15;
  cv.oy = -12;
  return cv;
}

export function drawNote(ctx: Ctx, note: HTMLCanvasElement & { ox: number; oy: number }, x: number, y: number, rot: number, pin = true): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(note, -note.width / 4, note.oy, note.width / 2, note.height / 2);
  ctx.restore();
  if (pin) tack(ctx, x + Math.sin(rot) * -6, y + 8, 5.5, 'red');
}

const medals = new Map<string, HTMLCanvasElement>();

/** The lit-hearth rosette: scalloped paper, wool ribbon tails and 1-3 inked flame stamps. */
export function medallion(got: number, total: number, title: string): HTMLCanvasElement {
  const key = `${got}/${total}/${title}`;
  const hit = medals.get(key);
  if (hit) return hit;
  const k = 2;
  const S = 300;
  const cv = canvas(S * k, (S + 60) * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  c.translate(S / 2, S / 2 - 10);
  for (const side of [-1, 1]) {
    const tail: Pt[] = [[side * 18, 40], [side * 54, 40], [side * 70, 162], [side * 52, 146], [side * 38, 168]];
    paperPiece(c, cutOutline(tail, 30 + side, 1, 14), side < 0 ? INK.wool : '#9e3030', { grain: 1, shadow: 1 });
    stitch(c, [[side * 26, 50], [side * 42, 150]], '#f2d7c4', false, [4, 3], 1);
  }
  const outer: Pt[] = [];
  const n = 22;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? 110 : 120;
    outer.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  paperPiece(c, cutOutline(outer, 9, 0.8, 20), '#f6f0de', { grain: 1, shadow: 1.4 });
  const ring: Pt[] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ring.push([Math.cos(a) * 92, Math.sin(a) * 92]);
  }
  paperPiece(c, cutOutline(ring, 10, 0.8, 18), '#cddbe6', { grain: 1, shadow: 0.6 });
  stitch(c, ring.map(([x, y]) => [x * 0.93, y * 0.93] as Pt), '#6f8fa8', true, [4, 3], 1.1);
  c.font = `bold 30px ${UI_FONT}`;
  c.fillStyle = '#4a3222';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(title, 0, -36);
  for (let i = 0; i < total; i++) {
    const x = (i - (total - 1) / 2) * 52;
    const yy = 18 + (i === 1 ? -6 : 0);
    c.save();
    c.translate(x, yy + 18);
    c.rotate((i - 1) * 0.16 + 0.05);
    const pts = flamePts(14, 40, 3, 120 + i);
    if (i < got) {
      c.fillStyle = 'rgba(214,76,28,0.92)';
      c.beginPath();
      polyPath(c, pts);
      c.fill();
      c.globalCompositeOperation = 'destination-out';
      const q = rng(55 + i);
      for (let d = 0; d < 70; d++) {
        c.globalAlpha = 0.3 + q() * 0.6;
        c.beginPath();
        c.arc((q() - 0.5) * 32, -q() * 44 + 10, 0.5 + q() * 1.4, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = 'rgba(214,76,28,0.6)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(0, -12, 26, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.setLineDash([3, 3]);
      c.strokeStyle = 'rgba(90,85,80,0.55)';
      c.lineWidth = 1.2;
      c.beginPath();
      polyPath(c, pts);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }
  medals.set(key, cv);
  return cv;
}

/** Empty or filled paper-flame slots for the HUD. */
export function flameSlots(ctx: Ctx, x: number, y: number, got: number, total: number, frame: number): void {
  for (let i = 0; i < total; i++) {
    const cx = x + i * 30;
    const card: Pt[] = cutOutline([[-12, -17], [12, -16], [13, 16], [-12, 17]], 900 + i, 0.6, 8).map(([a, b]) => [a + cx, b + y] as Pt);
    paperPiece(ctx, card, '#f5efdc', { grain: 0, shadow: 0.8 });
    if (i < got) paperFire(ctx, cx, y + 9, 6.5, 20, (Math.floor(frame / 6) % 3) - 1, 40 + i * 5, false);
    else {
      ctx.save();
      ctx.translate(cx, y + 9);
      ctx.setLineDash([2.5, 2.5]);
      ctx.strokeStyle = 'rgba(90,85,80,0.6)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      polyPath(ctx, flamePts(6.5, 20, 0, 40 + i * 5));
      ctx.stroke();
      ctx.restore();
    }
  }
}

export { pencilText };
