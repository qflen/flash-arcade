/** All drawing for Volt & Moss: procedural Flash-style cartoon art. No image assets. */
import { COLS, PLATFORM_H, ROWS, TILE, type Crate, type Door, type Platform, type Who, type World } from './world';
import {
  cloud, ellipsePath, eyes, inked, lightOf, mix, mouth, rng, shadowOf, silhouette, sky as skyGrad, star, wobblyRect, type Box,
} from './flash-art';

export const VIEW_W = COLS * TILE;
export const VIEW_H = ROWS * TILE;

/** One ink for everything; the rest of the palette comes from the greenhouse substation. */
export const INK = '#26122e';

export const COLORS = {
  volt: '#ffcf2e',
  voltBand: '#ff9f1c',
  moss: '#3fd18a',
  bud: '#ff5fa2',
  ink: INK,
  brick: '#e9814f',
  grass: '#a6e34a',
  plank: '#e0a15c',
  skyTop: '#3fbcff',
  skyLow: '#d4f6ff',
  cream: '#fff3cf',
  electric: '#4fe0ff',
  thorn: '#a24bd8',
  tar: '#3b2352',
};

/** Signal colors for channels 0..3: shared by levers, plates, doors and lifts. */
export const CHANNEL_COLORS = ['#ff9f1c', '#8a5cff', '#2fa8ff', '#ff4f6b'];
export const channelColor = (ch: number | null | undefined) => (ch === null || ch === undefined ? '#fff3cf' : CHANNEL_COLORS[ch % CHANNEL_COLORS.length]);

export function hash(x: number, y: number, k = 0): number {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

function rr(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

function strokeInk(ctx: CanvasRenderingContext2D, p: Path2D, line: number, ink = INK): void {
  ctx.lineWidth = line;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke(p);
}

// ---------------------------------------------------------------- background

/** Bolt shape centred on 0,0 with height h. */
export function boltPath(cx: number, cy: number, h: number): Path2D {
  const s = h / 20;
  const p = new Path2D();
  p.moveTo(cx + 2.5 * s, cy - 10 * s);
  p.lineTo(cx - 6 * s, cy + 1.5 * s);
  p.lineTo(cx - 0.5 * s, cy + 1.5 * s);
  p.lineTo(cx - 3 * s, cy + 10 * s);
  p.lineTo(cx + 6.5 * s, cy - 2 * s);
  p.lineTo(cx + 0.8 * s, cy - 2 * s);
  p.closePath();
  return p;
}

/** Leaf/seed shape pointing up, centred on cx, cy with height h. */
export function leafPath(cx: number, cy: number, h: number): Path2D {
  const s = h / 20;
  const p = new Path2D();
  p.moveTo(cx, cy + 10 * s);
  p.bezierCurveTo(cx - 10 * s, cy + 4 * s, cx - 7 * s, cy - 7 * s, cx, cy - 10 * s);
  p.bezierCurveTo(cx + 7 * s, cy - 7 * s, cx + 10 * s, cy + 4 * s, cx, cy + 10 * s);
  p.closePath();
  return p;
}

/** A cute far-off pylon with insulator cups, flat and soft (background layer, no ink). */
function pylon(g: CanvasRenderingContext2D, x: number, base: number, h: number, col: string): void {
  g.save();
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  const top = base - h;
  g.beginPath();
  g.moveTo(x - h * 0.2, base);
  g.lineTo(x - 5, top);
  g.lineTo(x + 5, top);
  g.lineTo(x + h * 0.2, base);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k < 4; k++) {
    const y0 = top + 20 + k * (h - 20) / 4;
    const y1 = top + 20 + (k + 1) * (h - 20) / 4;
    const w0 = 5 + (h * 0.2 - 5) * (y0 - top) / h;
    const w1 = 5 + (h * 0.2 - 5) * (y1 - top) / h;
    g.moveTo(x - w0, y0);
    g.lineTo(x + w1, y1);
    g.moveTo(x + w0, y0);
    g.lineTo(x - w1, y1);
  }
  g.stroke();
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(x - 34, top + 14);
  g.lineTo(x + 34, top + 14);
  g.moveTo(x - 24, top + 40);
  g.lineTo(x + 24, top + 40);
  g.stroke();
  for (const [dx, dy] of [[-30, 14], [30, 14], [-20, 40], [20, 40]]) {
    g.beginPath();
    g.ellipse(x + dx, top + dy + 6, 4, 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** The greenhouse substation by day: sky through big glass panes, far hills and pylons. Cached. */
let skyCache: HTMLCanvasElement | null = null;
export function sky(): HTMLCanvasElement {
  if (skyCache) return skyCache;
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = c.getContext('2d')!;
  paintGreenhouse(g, VIEW_W, VIEW_H, VIEW_H - 40, { sky: true, frame: true });
  skyCache = c;
  return c;
}

/** Paints sky, clouds, hills, pylons and the greenhouse frame into a w x h area; groundY is where far hills sit. */
export function paintGreenhouse(g: CanvasRenderingContext2D, w: number, h: number, groundY: number, o: { sky: boolean; frame: boolean }): void {
  if (o.sky) skyGrad(g, w, h, COLORS.skyTop, COLORS.skyLow);
  const rnd = rng(31);
  for (let i = 0; i < 5; i++) cloud(g, 60 + i * (w / 5) + rnd() * 60, 60 + rnd() * 140, 34 + rnd() * 22, { seed: 40 + i, ink: '#8cc8ec' });
  // wires strung between far pylons
  const pyl = [w * 0.12, w * 0.5, w * 0.88];
  g.strokeStyle = '#8fc3e8';
  g.lineWidth = 2;
  for (let i = 0; i < pyl.length - 1; i++) {
    for (const dy of [0, 26]) {
      g.beginPath();
      g.moveTo(pyl[i] + 30, groundY - 230 + 20 + dy);
      g.quadraticCurveTo((pyl[i] + pyl[i + 1]) / 2, groundY - 160 + dy, pyl[i + 1] - 30, groundY - 230 + 20 + dy);
      g.stroke();
    }
  }
  for (const x of pyl) pylon(g, x, groundY, 230, '#8fc3e8');
  // far hills outside the glass
  const hill = (base: number, amp: number, col: string, seed: number) => {
    const r = rng(seed);
    const f1 = 1 + r() * 1.5, f2 = 2.5 + r() * 2, p1 = r() * 6, p2 = r() * 6;
    g.beginPath();
    g.moveTo(-10, h + 10);
    for (let x = -10; x <= w + 10; x += 8) {
      const u = x / w;
      g.lineTo(x, base - amp * (0.6 * Math.sin(u * Math.PI * 2 * f1 + p1) + 0.4 * Math.sin(u * Math.PI * 2 * f2 + p2)));
    }
    g.lineTo(w + 10, h + 10);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = shadowOf(col, 0.2);
    g.stroke();
  };
  hill(groundY - 40, 30, '#b9ecc0', 3);
  hill(groundY + 10, 24, '#97dd8a', 8);
  if (!o.frame) return;
  // glass tint and glare streaks
  g.fillStyle = 'rgba(220,255,250,0.16)';
  g.fillRect(0, 0, w, h);
  const bay = w / 6;
  g.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 6; i++) {
    if (i % 2) continue;
    const x = i * bay + bay * 0.25;
    g.beginPath();
    g.moveTo(x, h * 0.75);
    g.lineTo(x + 26, h * 0.75);
    g.lineTo(x + 86, h * 0.28);
    g.lineTo(x + 60, h * 0.28);
    g.closePath();
    g.moveTo(x + 36, h * 0.72);
    g.lineTo(x + 44, h * 0.72);
    g.lineTo(x + 104, h * 0.25);
    g.lineTo(x + 96, h * 0.25);
    g.closePath();
    g.fill();
  }
  // white iron greenhouse frame: arched bays, a transom and thin glazing bars
  const frameCol = '#ffffff';
  const frameInk = '#79b4d8';
  const bars = new Path2D();
  for (let i = 0; i <= 6; i++) {
    const x = i * bay;
    bars.rect(x - 5, 0, 10, h);
  }
  bars.rect(0, h * 0.34 - 5, w, 10);
  const thin = new Path2D();
  for (let i = 0; i < 6; i++) {
    thin.rect(i * bay + bay / 2 - 2, h * 0.34, 4, h);
    const cx = i * bay + bay / 2;
    thin.moveTo(i * bay, h * 0.34);
    thin.ellipse(cx, h * 0.34, bay / 2, h * 0.2, 0, Math.PI, Math.PI * 2);
  }
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = frameInk;
  g.stroke(bars);
  g.fillStyle = frameCol;
  g.fill(bars);
  g.lineWidth = 9;
  g.strokeStyle = frameInk;
  g.stroke(thin);
  g.lineWidth = 5;
  g.strokeStyle = frameCol;
  g.stroke(thin);
  // rivets on the transom
  g.fillStyle = frameInk;
  for (let x = bay / 4; x < w; x += bay / 2) {
    g.beginPath();
    g.arc(x, h * 0.34, 2.2, 0, Math.PI * 2);
    g.fill();
  }
}

// ---------------------------------------------------------------- static level layer

const isWall = (w: World, x: number, y: number) => {
  const t = w.tileAt(x, y);
  return t === '#' || t === 'E' || t === 'T' || t === 'X';
};

/** Big terracotta brick wall with grass tops, drawn into g for the solid tiles where solid(x, y). */
export function paintBricks(g: CanvasRenderingContext2D, solid: (x: number, y: number) => boolean, top: (x: number, y: number) => boolean, cols: number, rows: number): void {
  const L = 3;
  const inside = (x: number, y: number) => x < 0 || y < 0 || x >= cols || y >= rows ? true : solid(x, y);
  // outward ink outline: ink blocks a little larger than each tile, covered by the fills
  g.fillStyle = INK;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!solid(x, y)) continue;
    g.fill(rr(x * TILE - L, y * TILE - L, TILE + L * 2, TILE + L * 2, 5));
  }
  const brick = COLORS.brick;
  const mortar = shadowOf(brick, 0.3);
  const shade = shadowOf(brick, 0.22);
  const lit = lightOf(brick, 0.35);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!solid(x, y)) continue;
    const px = x * TILE;
    const py = y * TILE;
    g.fillStyle = brick;
    g.fillRect(px, py, TILE, TILE);
    // brick courses: two 16px rows per tile, staggered
    for (let k = 0; k < 2; k++) {
      const by = py + k * 16;
      const row = y * 2 + k;
      const off = row % 2 ? 16 : 0;
      const segs = off ? [[px, px + 16], [px + 16, px + 32]] : [[px, px + 32]];
      for (const [x0, x1] of segs) {
        const id = Math.floor((x0 + off) / 32);
        if (hash(id, row, 2) > 0.8) {
          g.fillStyle = shade;
          g.fillRect(x0, by, x1 - x0, 14);
        }
        g.fillStyle = lit;
        g.fillRect(x0 + (x0 === px && off ? 0 : 3), by + 2, x1 - x0 - 6, 2);
      }
      g.fillStyle = mortar;
      g.fillRect(px, by + 14, TILE, 2);
      if (off) g.fillRect(px + 15, by, 2, 16);
      else if (inside(x - 1, y)) g.fillRect(px - 1, by, 2, 16);
    }
    // cel shadow on the open bottom and right faces
    if (!inside(x, y + 1)) {
      g.fillStyle = shade;
      g.fillRect(px, py + TILE - 7, TILE, 7);
    }
    if (!inside(x + 1, y)) {
      g.fillStyle = shade;
      g.fillRect(px + TILE - 6, py, 6, TILE);
    }
    if (!inside(x - 1, y)) {
      g.fillStyle = lit;
      g.fillRect(px, py, 3, TILE);
    }
  }
  // grass tops, one scalloped strip per run of exposed tiles
  for (let y = 0; y < rows; y++) {
    let x = 0;
    while (x < cols) {
      if (!top(x, y)) { x++; continue; }
      const x0 = x;
      while (x < cols && top(x, y)) x++;
      grassStrip(g, x0 * TILE, x * TILE, y * TILE, x0 * 31 + y);
    }
  }
}

function grassStrip(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, seed: number): void {
  const r = rng(seed + 1);
  const p = new Path2D();
  const step = 8;
  p.moveTo(x0 - 3, y + 7);
  p.lineTo(x0 - 3, y - 3);
  for (let x = x0 - 3; x < x1 + 3; x += step) {
    const nx = Math.min(x1 + 3, x + step);
    p.quadraticCurveTo((x + nx) / 2, y - 6 - r() * 3, nx, y - 3);
  }
  p.lineTo(x1 + 3, y + 7);
  for (let x = x1 + 3; x > x0 - 3; x -= 10) {
    const nx = Math.max(x0 - 3, x - 10);
    p.quadraticCurveTo((x + nx) / 2, y + 12, nx, y + 7);
  }
  p.closePath();
  g.save();
  g.fillStyle = COLORS.grass;
  g.fill(p);
  g.clip(p);
  g.fillStyle = shadowOf(COLORS.grass, 0.25);
  g.fillRect(x0 - 4, y + 3, x1 - x0 + 8, 12);
  g.restore();
  strokeInk(g, p, 2.5);
  // a few tufts and flowers
  for (let x = x0 + 6; x < x1 - 6; x += 14) {
    const v = r();
    if (v < 0.35) {
      const t = new Path2D();
      t.moveTo(x - 4, y - 2);
      t.lineTo(x - 2, y - 9);
      t.lineTo(x, y - 3);
      t.lineTo(x + 2, y - 10);
      t.lineTo(x + 4, y - 2);
      g.fillStyle = COLORS.grass;
      g.fill(t);
      strokeInk(g, t, 2);
    } else if (v > 0.9) {
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - 2);
      g.lineTo(x, y - 9);
      g.stroke();
      const f = ellipsePath(x, y - 11, 3.5, 3.5);
      g.fillStyle = v > 0.95 ? '#ff5fa2' : '#fff3cf';
      g.fill(f);
      strokeInk(g, f, 1.8);
      g.fillStyle = '#ffcf2e';
      g.beginPath();
      g.arc(x, y - 11, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Pre-renders everything that never moves: greenhouse, brick walls, grass, shelves, basin rims. */
export function buildStatic(w: World, scale: number): HTMLCanvasElement {
  const c = makeCanvas(VIEW_W * scale, VIEW_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.drawImage(sky(), 0, 0);
  // potted fronds in the greenhouse, behind the walls
  const r = rng(77);
  for (let i = 0; i < 6; i++) frond(g, 80 + i * 160 + r() * 60, VIEW_H - 32, 70 + r() * 50, r() - 0.5);
  paintBricks(
    g,
    (x, y) => isWall(w, x, y),
    (x, y) => w.tileAt(x, y) === '#' && y > 0 && !isWall(w, x, y - 1) && w.tileAt(x, y - 1) !== '-',
    COLS, ROWS,
  );
  // hanging vines under some ledges
  for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS; x++) {
    if (!isWall(w, x, y) || isWall(w, x, y + 1) || w.tileAt(x, y + 1) === '-') continue;
    if (hash(x, y, 6) < 0.78) continue;
    vine(g, x * TILE + 8 + hash(x, y, 8) * 16, (y + 1) * TILE + 2, 12 + hash(x, y, 7) * 22);
  }
  // shelves: wooden potting-bench planks on brackets
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      if (w.tileAt(x, y) !== '-') { x++; continue; }
      const x0 = x;
      while (x < COLS && w.tileAt(x, y) === '-') x++;
      shelf(g, x0 * TILE, x * TILE, y * TILE);
    }
  }
  return c;
}

function frond(g: CanvasRenderingContext2D, x: number, base: number, s: number, lean: number): void {
  const col = '#7fd7a0';
  g.save();
  g.translate(x, base);
  for (let k = -2; k <= 2; k++) {
    g.save();
    g.rotate(lean * 0.4 + k * 0.38);
    const p = new Path2D();
    p.moveTo(0, 0);
    p.quadraticCurveTo(s * 0.28, -s * 0.5, 0, -s);
    p.quadraticCurveTo(-s * 0.28, -s * 0.5, 0, 0);
    g.fillStyle = col;
    g.fill(p);
    g.lineWidth = 2.5;
    g.strokeStyle = shadowOf(col, 0.3);
    g.stroke(p);
    g.beginPath();
    g.moveTo(0, -4);
    g.lineTo(0, -s * 0.8);
    g.stroke();
    g.restore();
  }
  g.restore();
}

function vine(g: CanvasRenderingContext2D, x: number, y: number, len: number): void {
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 4.5;
  const path = new Path2D();
  path.moveTo(x, y);
  path.quadraticCurveTo(x + 5, y + len / 2, x - 1, y + len);
  g.stroke(path);
  g.strokeStyle = '#5cc25a';
  g.lineWidth = 2;
  g.stroke(path);
  for (const [k, side] of [[0.45, 1], [1, -1]] as const) {
    const lx = x + (k < 1 ? 3 : -1), ly = y + len * k;
    const l = ellipsePath(lx + side * 4, ly, 4.5, 2.6, side * 0.6);
    g.fillStyle = '#7bd23a';
    g.fill(l);
    strokeInk(g, l, 1.8);
  }
}

function shelf(g: CanvasRenderingContext2D, x0: number, x1: number, y: number): void {
  for (const bx of [x0 + 8, x1 - 8]) {
    const br = new Path2D();
    br.moveTo(bx - 3, y + 8);
    br.lineTo(bx + 3, y + 8);
    br.lineTo(bx + 3, y + 20);
    br.lineTo(bx - 3, y + 14);
    br.closePath();
    g.fillStyle = '#8a5a34';
    g.fill(br);
    strokeInk(g, br, 2);
  }
  const p = rr(x0 - 1, y, x1 - x0 + 2, 10, 3);
  inked(g, p, COLORS.plank, { b: box(x0, y, x1 - x0, 10), ink: INK, line: 2.5, shade: 0.25, gloss: false });
  g.fillStyle = lightOf(COLORS.plank, 0.5);
  g.fillRect(x0 + 3, y + 2, x1 - x0 - 6, 2);
  g.fillStyle = INK;
  for (let x = x0 + 12; x < x1 - 6; x += 32) {
    g.beginPath();
    g.arc(x, y + 6, 1.4, 0, Math.PI * 2);
    g.fill();
  }
}

// ---------------------------------------------------------------- animated hazards

/** One hazard basin run from x0 to x1 at row top y (also used by the How to Play card). */
export function drawHazardRun(ctx: CanvasRenderingContext2D, tile: string, x0: number, x1: number, y: number, t: number): void {
  if (tile === 'E') drawElectric(ctx, x0, x1, y, t);
  else if (tile === 'T') drawThorns(ctx, x0, x1, y, t);
  else drawTar(ctx, x0, x1, y, t);
}

export function drawHazards(ctx: CanvasRenderingContext2D, w: World, t: number): void {
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      const tile = w.tileAt(x, y);
      if (tile !== 'E' && tile !== 'T' && tile !== 'X') { x++; continue; }
      const x0 = x;
      while (x < COLS && w.tileAt(x, y) === tile) x++;
      if (tile === 'E') drawElectric(ctx, x0 * TILE, x * TILE, y * TILE, t);
      else if (tile === 'T') drawThorns(ctx, x0 * TILE, x * TILE, y * TILE, t);
      else drawTar(ctx, x0 * TILE, x * TILE, y * TILE, t);
    }
  }
}

/** A sunken basin rim shared by all three hazards. */
function basin(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, fill: string, surface: (p: Path2D) => void): void {
  const p = new Path2D();
  p.moveTo(x0, y + 1);
  p.lineTo(x0, y + 14);
  p.quadraticCurveTo(x0, y + 16, x0 + 3, y + 16);
  p.lineTo(x1 - 3, y + 16);
  p.quadraticCurveTo(x1, y + 16, x1, y + 14);
  p.lineTo(x1, y + 1);
  p.closePath();
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fill(p);
  ctx.clip(p);
  ctx.fillStyle = shadowOf(fill, 0.3);
  ctx.fillRect(x0, y + 10, x1 - x0, 8);
  surface(p);
  ctx.restore();
  strokeInk(ctx, p, 3);
}

function drawElectric(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, t: number): void {
  const frame = Math.floor(t * 14);
  basin(ctx, x0, x1, y, COLORS.electric, () => {
    ctx.fillStyle = lightOf(COLORS.electric, 0.6);
    for (let x = x0; x < x1; x += 16) {
      const ph = Math.sin(t * 6 + x * 0.2) * 1.5;
      ctx.fillRect(x + 3, y + 4 + ph, 8, 2);
    }
  });
  // crackling bolts riding the surface: flat yellow zigzags with ink
  const zig = new Path2D();
  const r = rng(frame * 97 + x0);
  zig.moveTo(x0 + 2, y + 2);
  for (let x = x0 + 8; x <= x1 - 2; x += 8) zig.lineTo(x, y + 2 - r() * 9);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.stroke(zig);
  ctx.strokeStyle = '#fff27a';
  ctx.lineWidth = 2;
  ctx.stroke(zig);
  ctx.restore();
}

function drawThorns(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, t: number): void {
  basin(ctx, x0, x1, y, '#6a3a2a', () => {
    ctx.fillStyle = shadowOf('#6a3a2a', 0.3);
    for (let x = x0 + 4; x < x1; x += 11) ctx.fillRect(x, y + 6 + (x % 3), 4, 3);
  });
  // spiky bramble: thorn triangles, then a twisting vine over them
  const spikes = new Path2D();
  for (let x = x0 + 4; x < x1 - 2; x += 8) {
    const k = hash(x, y, 3);
    const h = 8 + k * 7;
    const sway = Math.sin(t * 2 + x * 0.13) * 1.5;
    spikes.moveTo(x - 4, y + 4);
    spikes.lineTo(x + sway, y + 3 - h);
    spikes.lineTo(x + 4, y + 4);
    spikes.closePath();
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke(spikes);
  ctx.fillStyle = COLORS.thorn;
  ctx.fill(spikes);
  ctx.restore();
  const vinePath = new Path2D();
  vinePath.moveTo(x0 + 1, y + 4);
  for (let x = x0; x < x1; x += 16) vinePath.bezierCurveTo(x + 5, y - 3, x + 11, y + 9, Math.min(x1 - 1, x + 16), y + 3);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke(vinePath);
  ctx.strokeStyle = shadowOf(COLORS.thorn, 0.25);
  ctx.lineWidth = 3;
  ctx.stroke(vinePath);
  // tiny pink thorn tips
  ctx.fillStyle = '#ff8fcf';
  for (let x = x0 + 4; x < x1 - 2; x += 8) {
    const h = 8 + hash(x, y, 3) * 7;
    ctx.beginPath();
    ctx.arc(x + Math.sin(t * 2 + x * 0.13) * 1.5, y + 3 - h + 2, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTar(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, t: number): void {
  basin(ctx, x0, x1, y, COLORS.tar, () => {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let x = x0 + 6; x < x1 - 10; x += 32) {
      const s = Math.sin(t * 1.5 + x) * 2;
      ctx.beginPath();
      ctx.ellipse(x + 8 + s, y + 5, 6, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // a gloopy top edge that wobbles, plus bubbles that swell and pop
  const top = new Path2D();
  top.moveTo(x0, y + 3);
  for (let x = x0; x <= x1; x += 4) top.lineTo(x, y + 2 + Math.sin(t * 2.4 + x * 0.2) * 1.4);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke(top);
  ctx.restore();
  for (let x = x0; x < x1; x += TILE) {
    const ph = (t * 0.7 + hash(x, y, 9)) % 1;
    if (ph > 0.5) continue;
    const r = 1.5 + ph * 9;
    const bx = x + 8 + hash(x, y, 7) * 16;
    const b = new Path2D();
    b.arc(bx, y + 3, r, Math.PI, 0);
    b.closePath();
    ctx.fillStyle = lightOf(COLORS.tar, 0.15);
    ctx.fill(b);
    strokeInk(ctx, b, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(bx - r * 0.35, y + 3 - r * 0.5, Math.max(0.8, r * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- props

/** Each hero's greenhouse door: arched frame in their colour, glass window, emblem. lit 0..1. */
export function drawExit(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, lit: number, t: number): void {
  const col = who === 'volt' ? COLORS.volt : COLORS.moss;
  const cx = x + TILE / 2;
  const base = y + TILE * 2;
  const W = TILE + 8;
  const H = TILE * 2 + 2;
  const arch = (inset: number) => {
    const p = new Path2D();
    const l = cx - W / 2 + inset, r = cx + W / 2 - inset, top = base - H + inset;
    p.moveTo(l, base);
    p.lineTo(l, top + (r - l) / 2);
    p.arc(cx, top + (r - l) / 2, (r - l) / 2, Math.PI, 0);
    p.lineTo(r, base);
    p.closePath();
    return p;
  };
  if (lit > 0.05) {
    ctx.save();
    ctx.globalAlpha = 0.35 * lit;
    ctx.fillStyle = '#fff6b0';
    ctx.beginPath();
    ctx.ellipse(cx, base - H / 2, W * 0.95 + Math.sin(t * 6) * 2, H * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const outer = arch(0);
  inked(ctx, outer, col, { b: box(cx - W / 2, base - H, W, H), ink: INK, line: 3, shade: 0.1, gloss: false });
  const inner = arch(6);
  const glass = lit > 0.5 ? '#fff6b0' : who === 'volt' ? '#7a5a2a' : '#2f6a4e';
  ctx.fillStyle = glass;
  ctx.fill(inner);
  if (lit <= 0.5) {
    ctx.save();
    ctx.clip(inner);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx - 12, base - 10);
    ctx.lineTo(cx - 4, base - 10);
    ctx.lineTo(cx + 12, base - H + 14);
    ctx.lineTo(cx + 4, base - H + 14);
    ctx.fill();
    ctx.restore();
  }
  strokeInk(ctx, inner, 2.5);
  const emblem = who === 'volt' ? boltPath(cx, base - H + 26, 18) : leafPath(cx, base - H + 26, 18);
  inked(ctx, emblem, lit > 0.5 ? '#ffffff' : col, { b: box(cx - 9, base - H + 17, 18, 18), ink: INK, line: 2, shade: 0.12, gloss: false });
  // doorstep
  inked(ctx, rr(cx - W / 2 - 2, base - 4, W + 4, 5, 2), lightOf(col, 0.3), { b: box(cx - W / 2, base - 4, W, 5), ink: INK, line: 2, shade: 0, gloss: false });
}

export function drawGem(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, t: number, still = false): void {
  const bob = still ? 0 : Math.sin(t * 3 + x * 0.05) * 3;
  const yy = y + bob;
  const col = who === 'volt' ? COLORS.volt : COLORS.moss;
  if (!still) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = lightOf(col, 0.7);
    ctx.beginPath();
    ctx.arc(x, yy, 13 + Math.sin(t * 5 + x) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, yy);
  if (!still) ctx.rotate(Math.sin(t * 2.5 + x) * 0.18);
  const p = who === 'volt' ? boltPath(0, 0, still ? 20 : 24) : leafPath(0, 0, still ? 20 : 24);
  inked(ctx, p, col, { b: box(-10, -12, 20, 24), ink: INK, line: 2.2, shade: 0.16, gloss: true });
  if (who === 'moss') {
    ctx.strokeStyle = shadowOf(col, 0.4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(0, -5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLever(ctx: CanvasRenderingContext2D, x: number, y: number, ch: number, on: boolean, flip: number): void {
  const px = x * TILE;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const ang = (on ? 0.65 : -0.65) * (1 - flip * 0.4);
  ctx.save();
  ctx.translate(px + TILE / 2, base - 10);
  ctx.rotate(ang);
  const stick = rr(-2.5, -22, 5, 22, 2);
  const knob = ellipsePath(0, -23, 6, 6);
  silhouette(ctx, [stick, knob], INK, 1.6);
  inked(ctx, stick, '#fff3cf', { b: box(-2.5, -22, 5, 22), ink: INK, line: 1.5, shade: 0.3, gloss: false });
  inked(ctx, knob, col, { b: box(-6, -29, 12, 12), ink: INK, line: 1.5, shade: 0.18 });
  ctx.restore();
  const housing = rr(px + 4, base - 12, TILE - 8, 12, 4);
  inked(ctx, housing, '#6c8fd0', { b: box(px + 4, base - 12, TILE - 8, 12), ink: INK, line: 2.5, shade: 0.2, gloss: false });
  const lamp = ellipsePath(px + TILE / 2, base - 5, 3.2, 3.2);
  ctx.fillStyle = on ? col : shadowOf('#6c8fd0', 0.4);
  ctx.fill(lamp);
  strokeInk(ctx, lamp, 1.6);
}

export function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, ch: number, down: boolean): void {
  const px = x * TILE;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const h = down ? 3 : 7;
  const cap = rr(px + 5, base - h - 3, TILE - 10, h + 2, 3);
  inked(ctx, cap, col, { b: box(px + 5, base - h - 3, TILE - 10, h + 2), ink: INK, line: 2, shade: 0.25, gloss: false });
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(px + 9, base - h - 1, TILE - 20, 1.5);
  const slab = rr(px + 1, base - 4, TILE - 2, 5, 2);
  inked(ctx, slab, '#6c8fd0', { b: box(px + 1, base - 4, TILE - 2, 5), ink: INK, line: 2, shade: 0, gloss: false });
}

export function drawDoor(ctx: CanvasRenderingContext2D, d: Door): void {
  if (d.h < 1) return;
  const col = channelColor(d.ch[0]);
  const steel = '#7fb0e6';
  const off = d.fullH - d.h;
  const top = d.y - off;
  ctx.save();
  ctx.beginPath();
  ctx.rect(d.x - 4, d.y - 4, d.w + 8, d.h + 4);
  ctx.clip();
  const body = rr(d.x + 2, top, d.w - 4, d.fullH, 4);
  ctx.save();
  ctx.fillStyle = steel;
  ctx.fill(body);
  ctx.clip(body);
  ctx.fillStyle = shadowOf(steel, 0.25);
  for (let yy = top + 10; yy < top + d.fullH - 12; yy += 12) ctx.fillRect(d.x + 2, yy, d.w - 4, 3);
  ctx.fillRect(d.x + d.w - 8, top, 6, d.fullH);
  ctx.fillStyle = lightOf(steel, 0.5);
  ctx.fillRect(d.x + 4, top, 3, d.fullH);
  // channel-coloured hazard foot
  const foot = top + d.fullH - 12;
  ctx.fillStyle = col;
  ctx.fillRect(d.x, foot, d.w, 12);
  ctx.fillStyle = INK;
  for (let i = -1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(d.x + i * 10, foot + 12);
    ctx.lineTo(d.x + 6 + i * 10, foot);
    ctx.lineTo(d.x + 10 + i * 10, foot);
    ctx.lineTo(d.x + 4 + i * 10, foot + 12);
    ctx.fill();
  }
  ctx.fillRect(d.x, foot, d.w, 2);
  ctx.restore();
  strokeInk(ctx, body, 3);
  // signal lamps
  const lamps = d.ch.length > 1 ? d.ch : [d.ch[0]];
  lamps.forEach((c, i) => {
    const lp = ellipsePath(d.x + d.w / 2, top + 12 + i * 15, 5, 5);
    inked(ctx, lp, channelColor(c), { b: box(d.x + d.w / 2 - 5, top + 7 + i * 15, 10, 10), ink: INK, line: 2, shade: 0.15 });
  });
  if (d.invert) {
    const cy = top + d.fullH / 2;
    const ring = ellipsePath(d.x + d.w / 2, cy, 7, 7);
    ctx.fillStyle = '#fff3cf';
    ctx.fill(ring);
    strokeInk(ctx, ring, 2.5);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(d.x + d.w / 2 - 4, cy + 4);
    ctx.lineTo(d.x + d.w / 2 + 4, cy - 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, x: number, y: number, t: number): void {
  const col = channelColor(p.ch);
  // flat cartoon thruster flames under the tray
  const flick = p.moving ? 0.7 + 0.3 * Math.sin(t * 40 + x) : 0.35;
  for (const fx of [x + 10, x + p.w - 10]) {
    const fl = new Path2D();
    fl.moveTo(fx - 5, y + PLATFORM_H - 1);
    fl.quadraticCurveTo(fx - 3, y + PLATFORM_H + 9 * flick, fx, y + PLATFORM_H + 13 * flick);
    fl.quadraticCurveTo(fx + 3, y + PLATFORM_H + 9 * flick, fx + 5, y + PLATFORM_H - 1);
    fl.closePath();
    ctx.fillStyle = '#ff9f1c';
    ctx.fill(fl);
    strokeInk(ctx, fl, 2);
    ctx.fillStyle = '#fff27a';
    ctx.beginPath();
    ctx.ellipse(fx, y + PLATFORM_H + 3 * flick, 2, 3.5 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tray = rr(x, y, p.w, PLATFORM_H, 5);
  inked(ctx, tray, '#e8f4ff', { b: box(x, y, p.w, PLATFORM_H), ink: INK, line: 2.5, shade: 0.25, gloss: false });
  ctx.save();
  ctx.clip(tray);
  ctx.fillStyle = col;
  ctx.fillRect(x, y + 5, p.w, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(x + 4, y + 2, p.w - 8, 1.5);
  ctx.restore();
  ctx.fillStyle = INK;
  for (const bx of [x + 5, x + p.w - 5]) {
    ctx.beginPath();
    ctx.arc(bx, y + 7, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTrack(ctx: CanvasRenderingContext2D, p: Platform): void {
  const ax = p.ax + p.w / 2, ay = p.ay + PLATFORM_H / 2, bx = p.bx + p.w / 2, by = p.by + PLATFORM_H / 2;
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.floor(len / 14));
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.strokeStyle = 'rgba(38,18,46,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    ctx.beginPath();
    ctx.arc(ax + (bx - ax) * k, ay + (by - ay) * k, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawCrate(ctx: CanvasRenderingContext2D, c: Crate, x: number, y: number): void {
  const s = c.w;
  const wood = '#e0a15c';
  const body = rr(x, y, s, s, 3);
  inked(ctx, body, wood, { b: box(x, y, s, s), ink: INK, line: 2.5, shade: 0.14, gloss: false });
  ctx.save();
  ctx.clip(body);
  const dark = shadowOf(wood, 0.3);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + s / 3);
  ctx.lineTo(x + s, y + s / 3);
  ctx.moveTo(x, y + (s * 2) / 3);
  ctx.lineTo(x + s, y + (s * 2) / 3);
  ctx.stroke();
  ctx.restore();
  const frame = new Path2D();
  frame.rect(x + 3, y + 3, s - 6, s - 6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke(frame);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = lightOf(wood, 0.3);
  ctx.stroke(frame);
  const brace = new Path2D();
  brace.moveTo(x + 5, y + s - 6);
  brace.lineTo(x + s - 5, y + 6);
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke(brace);
  ctx.lineWidth = 3;
  ctx.strokeStyle = lightOf(wood, 0.3);
  ctx.stroke(brace);
}

// ---------------------------------------------------------------- heroes

export interface HeroPose {
  /** Squash (<0) or stretch (>0) amount; area is preserved. */
  squash: number;
  facing: number;
  /** Seconds spent running, drives the leg cycle. */
  run: number;
  air: boolean;
  vy: number;
  /** 0 open .. 1 shut. */
  blink: number;
  /** 0..1 happy face when at the exit. */
  happy: number;
  /** 0..1 shocked face (partner just got zapped). */
  shock: number;
  /** -1..1 gaze. */
  lookX: number;
  lookY: number;
  /** Unit line width (default 2.2); lower it when drawing the hero huge. */
  line?: number;
}

export const POSE: HeroPose = { squash: 0, facing: 1, run: 0, air: false, vy: 0, blink: 0, happy: 0, shock: 0, lookX: 0, lookY: 0 };

/** Draws a hero with feet centred at (x, y), scale 1 = in-game size (about 44 px tall). */
export function drawHero(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, pose: HeroPose, t: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 1.1, scale * 1.1);
  ctx.fillStyle = 'rgba(38,18,46,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13 * (1 - Math.min(0.5, Math.max(0, -pose.vy) * 0)), 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const sq = Math.max(-0.4, Math.min(0.4, pose.squash));
  ctx.scale(1 / (1 + sq), 1 + sq);
  const running = !pose.air && pose.run > 0;
  const cyc = pose.run * 16;
  const bob = running ? Math.abs(Math.sin(cyc)) * 1.6 : Math.sin(t * Math.PI * 4) * 0.7;
  ctx.translate(0, -bob);
  ctx.rotate(running ? Math.sin(cyc) * 0.08 : pose.air ? Math.max(-0.12, Math.min(0.12, pose.vy * 0.00025 * pose.facing)) : 0);
  if (who === 'volt') drawVolt(ctx, pose, t);
  else drawMoss(ctx, pose, t);
  ctx.restore();
}

function feet(pose: HeroPose, spread: number, rx: number, ry: number): Path2D[] {
  const cyc = pose.run * 16;
  const run = !pose.air && pose.run > 0;
  const a = run ? Math.sin(cyc) : pose.air ? 0.6 : 0;
  const out: Path2D[] = [];
  for (const [side, k] of [[-1, a], [1, -a]] as const) {
    const fx = side * spread + k * 4 * pose.facing;
    const fy = -ry + 0.5 - Math.max(0, -k) * 3 + (pose.air ? -2 : 0);
    out.push(ellipsePath(fx + pose.facing * 1.5, fy, rx, ry));
  }
  return out;
}

function face(ctx: CanvasRenderingContext2D, pose: HeroPose, cx: number, cy: number, r: number, L: number): void {
  const happy = pose.happy > 0.5;
  if (happy && pose.shock < 0.5) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = L * 0.9;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + s * r * 0.95, cy + r * 0.35, r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    eyes(ctx, cx, cy, r, {
      lookX: pose.lookX, lookY: pose.lookY, blink: pose.blink, ink: INK, line: L * 0.55,
      pupil: pose.shock > 0.5 ? 0.38 : 0.62,
    });
  }
  ctx.fillStyle = 'rgba(255,95,162,0.6)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * r * 1.7, cy + r * 1.25, r * 0.5, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const my = cy + r * 1.55;
  if (pose.shock > 0.5) {
    const m = ellipsePath(cx, my + r * 0.3, r * 0.38, r * 0.5);
    ctx.fillStyle = '#5a1430';
    ctx.fill(m);
    strokeInk(ctx, m, L * 0.5);
  } else if (happy) mouth(ctx, cx, my, r * 1.3, 0.9, INK, L * 0.5);
  else {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = L * 0.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, my - r * 0.35, r * 0.55, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.restore();
  }
}

function drawVolt(ctx: CanvasRenderingContext2D, pose: HeroPose, t: number): void {
  const f = pose.facing;
  const L = pose.line ?? 2.2;
  const run = !pose.air && pose.run > 0;
  const swing = run ? Math.sin(pose.run * 16) * 2.5 : pose.air ? -3 : 0;
  const ft = feet(pose, 6, 5.2, 3.4);
  const body = wobblyRect(-13, -34, 26, 30, 8, 0.5, 4);
  const cap = rr(-6, -39, 12, 7, 2.5);
  const arms = [ellipsePath(-14.5, -15 + swing * f, 3.6, 4.6), ellipsePath(14.5, -15 - swing * f, 3.6, 4.6)];
  // antenna with a spark tip, sways with motion
  const sway = Math.sin(t * 5) * 1.5 - Math.max(-4, Math.min(4, pose.vy * 0.006)) * f;
  const ax = -f * 3, tipX = -f * 4 + sway, tipY = -49;
  const tip = boltPath(tipX, tipY, 11);
  silhouette(ctx, [...ft, ...arms, body, cap, tip], INK, L);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = L * 1.9;
  ctx.beginPath();
  ctx.moveTo(ax, -38);
  ctx.quadraticCurveTo(ax - f * 2 + sway * 0.5, -43, tipX, tipY + 3);
  ctx.stroke();
  ctx.restore();
  for (const p of ft) inked(ctx, p, '#5a4a8a', { b: box(-11, -7, 22, 7), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  inked(ctx, arms[0], COLORS.volt, { b: box(-18, -20, 7, 9), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  inked(ctx, cap, '#ffe9a8', { b: box(-6, -39, 12, 7), ink: INK, line: L * 0.8, shade: 0.25, gloss: false });
  inked(ctx, body, COLORS.volt, { b: box(-13, -34, 26, 30), ink: INK, line: L * 0.8, shade: 0.12, gloss: true });
  // battery band with a + mark
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = COLORS.voltBand;
  ctx.fillRect(-14, -12, 28, 9);
  ctx.fillStyle = shadowOf(COLORS.voltBand, 0.3);
  ctx.fillRect(-14, -6, 28, 4);
  ctx.fillStyle = shadowOf(COLORS.volt, 0.3);
  ctx.fillRect(9, -34, 5, 22);
  ctx.restore();
  ctx.save();
  ctx.lineWidth = L * 0.6;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-13, -12);
  ctx.lineTo(13, -12);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineWidth = L * 0.75;
  ctx.beginPath();
  ctx.moveTo(-f * 7 - 2.5, -7.5);
  ctx.lineTo(-f * 7 + 2.5, -7.5);
  ctx.moveTo(-f * 7, -10);
  ctx.lineTo(-f * 7, -5);
  ctx.stroke();
  ctx.restore();
  strokeInk(ctx, body, L * 0.8);
  inked(ctx, arms[1], COLORS.volt, { b: box(11, -20, 7, 9), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  inked(ctx, tip, '#fff27a', { b: box(tipX - 4, tipY - 5, 8, 11), ink: INK, line: L * 0.6, shade: 0, gloss: false });
  face(ctx, pose, f * 1.5, -25, 4.6, L);
}

function mossBody(r: number, cy: number): Path2D {
  const p = new Path2D();
  const n = 15;
  for (let i = 0; i <= n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a0) * r, y = cy + Math.sin(a0) * r * 0.94;
    if (i === 0) p.moveTo(x, y);
    else {
      const am = ((i - 0.5) / n) * Math.PI * 2 - Math.PI / 2;
      p.quadraticCurveTo(Math.cos(am) * r * 1.13, cy + Math.sin(am) * r * 1.07, x, y);
    }
  }
  p.closePath();
  return p;
}

function drawMoss(ctx: CanvasRenderingContext2D, pose: HeroPose, t: number): void {
  const f = pose.facing;
  const L = pose.line ?? 2.2;
  const run = !pose.air && pose.run > 0;
  const swing = run ? Math.sin(pose.run * 16) * 2.5 : pose.air ? -3 : 0;
  const ft = feet(pose, 6, 5, 3.2);
  const body = mossBody(14.5, -18);
  const arms = [ellipsePath(-16, -14 + swing * f, 3.4, 4.4), ellipsePath(16, -14 - swing * f, 3.4, 4.4)];
  // sprout: stem, two leaves and the bud, swaying about the crown
  const sway = Math.sin(t * 3) * 0.15 - Math.max(-0.4, Math.min(0.4, pose.vy * 0.0008));
  const crown = -32;
  const cs = Math.cos(sway), sn = Math.sin(sway);
  const rot = (x: number, y: number): [number, number] => [x * cs - y * sn, crown + x * sn + y * cs];
  const leafL = new Path2D();
  const leafR = new Path2D();
  const mkLeaf = (p: Path2D, dir: number) => {
    const [x0, y0] = rot(0, -5);
    const [x1, y1] = rot(dir * 11, -12);
    const [c1x, c1y] = rot(dir * 4, -14);
    const [c2x, c2y] = rot(dir * 8, -4);
    p.moveTo(x0, y0);
    p.quadraticCurveTo(c1x, c1y, x1, y1);
    p.quadraticCurveTo(c2x, c2y, x0, y0);
    p.closePath();
  };
  mkLeaf(leafL, -1);
  mkLeaf(leafR, 1);
  const [bx, by] = rot(0, -10);
  const bud = ellipsePath(bx, by, 3.6 + pose.happy * 1.2, 3.6 + pose.happy * 1.2);
  const [sx0, sy0] = rot(0, 2);
  silhouette(ctx, [...ft, ...arms, body, leafL, leafR, bud], INK, L);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = L * 2.2;
  ctx.beginPath();
  ctx.moveTo(sx0, sy0);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = '#5cc25a';
  ctx.lineWidth = L * 0.8;
  ctx.stroke();
  ctx.restore();
  const deep = shadowOf(COLORS.moss, 0.35);
  for (const p of ft) inked(ctx, p, deep, { b: box(-11, -7, 22, 7), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  inked(ctx, arms[0], COLORS.moss, { b: box(-20, -19, 7, 9), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  inked(ctx, leafL, COLORS.grass, { b: box(-12, crown - 16, 12, 12), ink: INK, line: L * 0.7, shade: 0.15, gloss: false });
  inked(ctx, leafR, COLORS.grass, { b: box(0, crown - 16, 12, 12), ink: INK, line: L * 0.7, shade: 0.15, gloss: false });
  inked(ctx, bud, COLORS.bud, { b: box(bx - 4, by - 4, 8, 8), ink: INK, line: L * 0.7, shade: 0.15 });
  inked(ctx, body, COLORS.moss, { b: box(-15, -33, 30, 30), ink: INK, line: L * 0.8, shade: 0.12, gloss: true });
  // fuzzy speckles
  ctx.fillStyle = lightOf(COLORS.moss, 0.45);
  for (const [dx, dy, r] of [[-f * 9, -9, 1.6], [-f * 5, -6, 1.1], [-f * 10, -14, 1]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  inked(ctx, arms[1], COLORS.moss, { b: box(13, -19, 7, 9), ink: INK, line: L * 0.8, shade: 0.2, gloss: false });
  face(ctx, pose, f * 2, -21, 4.8, L);
}

// ---------------------------------------------------------------- UI bits

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, filled: boolean): void {
  star(ctx, x, y, r, filled, INK);
}

export { mix };
