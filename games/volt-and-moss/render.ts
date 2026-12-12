/** All drawing for Volt & Moss: procedural tiles, heroes, props and effects. No image assets. */
import { COLS, PLATFORM_H, ROWS, TILE, type Crate, type Door, type Platform, type Who, type World } from './world';

export const VIEW_W = COLS * TILE;
export const VIEW_H = ROWS * TILE;

export const COLORS = {
  volt: '#ffd23f',
  voltDeep: '#f29e1f',
  voltGlow: '#fff6a8',
  moss: '#58d68d',
  mossDeep: '#1f9e5a',
  mossGlow: '#c8ffd9',
  bud: '#ff6fae',
  ink: '#141a33',
  wall: '#262f57',
  wallTop: '#4a5a9a',
  wallDark: '#161c38',
  sky0: '#0b1026',
  sky1: '#1d1645',
};

/** Signal colors for channels 0..3: shared by levers, plates, doors and lifts. */
export const CHANNEL_COLORS = ['#ff9f43', '#c56cf0', '#4bcffa', '#ff5e78'];
export const channelColor = (ch: number | null | undefined) => (ch === null || ch === undefined ? '#d6dcf5' : CHANNEL_COLORS[ch % CHANNEL_COLORS.length]);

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

/** Soft round glow sprite, cached per color. */
const glowCache = new Map<string, HTMLCanvasElement>();
export function glow(color: string): HTMLCanvasElement {
  let c = glowCache.get(color);
  if (!c) {
    c = makeCanvas(64, 64);
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
  }
  return c;
}

export function drawGlow(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------------------------------------------------------------- background

let skyCache: HTMLCanvasElement | null = null;

/** Night sky over the greenhouse substation: gradient, pylons, giant leaves. Cached. */
export function sky(): HTMLCanvasElement {
  if (skyCache) return skyCache;
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.sky0);
  grad.addColorStop(0.6, COLORS.sky1);
  grad.addColorStop(1, '#2a1a4a');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // stars
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 1) * VIEW_W;
    const y = hash(i, 2) * VIEW_H * 0.6;
    g.fillStyle = `rgba(220,230,255,${0.15 + hash(i, 3) * 0.5})`;
    g.fillRect(x, y, hash(i, 4) > 0.85 ? 2 : 1, hash(i, 4) > 0.85 ? 2 : 1);
  }
  // distant pylons
  g.strokeStyle = 'rgba(120,110,200,0.16)';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const x = 90 + i * 260;
    const top = 150 + (i % 2) * 40;
    g.beginPath();
    g.moveTo(x - 40, VIEW_H);
    g.lineTo(x - 6, top);
    g.lineTo(x + 6, top);
    g.lineTo(x + 40, VIEW_H);
    for (let k = 0; k < 6; k++) {
      const yy = top + k * ((VIEW_H - top) / 6);
      const ww = 6 + (34 * (yy - top)) / (VIEW_H - top);
      g.moveTo(x - ww, yy);
      g.lineTo(x + ww, yy + (VIEW_H - top) / 6);
      g.moveTo(x + ww, yy);
      g.lineTo(x - ww, yy + (VIEW_H - top) / 6);
    }
    g.moveTo(x - 34, top + 20);
    g.lineTo(x + 34, top + 20);
    g.stroke();
    if (i < 3) {
      g.beginPath();
      g.moveTo(x + 34, top + 20);
      g.quadraticCurveTo(x + 130, top + 70, x + 226, top + 20 + ((i + 1) % 2) * 40);
      g.stroke();
    }
  }
  // giant leaf silhouettes
  g.fillStyle = 'rgba(40,120,90,0.13)';
  for (let i = 0; i < 7; i++) {
    const x = hash(i, 9) * VIEW_W;
    const y = VIEW_H - hash(i, 10) * 120;
    const s = 60 + hash(i, 11) * 90;
    const a = -0.6 + hash(i, 12) * 1.2;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(s * 0.5, -s * 0.6, 0, -s * 1.6);
    g.quadraticCurveTo(-s * 0.5, -s * 0.6, 0, 0);
    g.fill();
    g.restore();
  }
  skyCache = c;
  return c;
}

// ---------------------------------------------------------------- static level layer

const isWall = (w: World, x: number, y: number) => {
  const t = w.tileAt(x, y);
  return t === '#' || t === 'E' || t === 'T' || t === 'X';
};

/** Pre-renders everything that never moves: sky, walls, ledges, hazard basins. */
export function buildStatic(w: World, scale: number): HTMLCanvasElement {
  const c = makeCanvas(VIEW_W * scale, VIEW_H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.drawImage(sky(), 0, 0);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = w.tileAt(x, y);
      if (t === '.' || t === '-') continue;
      const px = x * TILE;
      const py = y * TILE;
      g.fillStyle = COLORS.wallDark;
      g.fillRect(px, py, TILE, TILE);
      g.fillStyle = COLORS.wall;
      g.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      // panel seams
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(px + 2, py + 2, TILE - 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(px + 2, py + TILE - 4, TILE - 4, 2);
      if (hash(x, y) > 0.55) {
        g.fillStyle = 'rgba(160,175,235,0.22)';
        g.fillRect(px + 5, py + 6, 2, 2);
        g.fillRect(px + TILE - 7, py + 6, 2, 2);
        g.fillRect(px + 5, py + TILE - 9, 2, 2);
        g.fillRect(px + TILE - 7, py + TILE - 9, 2, 2);
      }
      if (hash(x, y, 5) > 0.88) {
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(px + 8, py + 10);
        g.lineTo(px + 14, py + 16);
        g.lineTo(px + 12, py + 22);
        g.stroke();
      }
    }
  }
  // exposed edges: lips, moss and copper wire
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!isWall(w, x, y)) continue;
      const px = x * TILE;
      const py = y * TILE;
      const t = w.tileAt(x, y);
      const open = (dx: number, dy: number) => !isWall(w, x + dx, y + dy) && y + dy >= 0 && y + dy < ROWS && x + dx >= 0 && x + dx < COLS;
      if (open(0, -1) && t === '#') {
        g.fillStyle = COLORS.wallTop;
        g.fillRect(px, py, TILE, 5);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(px, py, TILE, 1);
        // moss tufts
        const n = Math.floor(hash(x, y, 1) * 4);
        for (let i = 0; i < n; i++) {
          const bx = px + 3 + hash(x, y, 10 + i) * (TILE - 6);
          const h = 3 + hash(x, y, 20 + i) * 5;
          g.fillStyle = i % 2 ? '#3fae6a' : '#2f8f57';
          g.beginPath();
          g.moveTo(bx - 3, py + 1);
          g.quadraticCurveTo(bx - 1, py - h, bx + 1, py - h - 1);
          g.quadraticCurveTo(bx + 1, py - h * 0.4, bx + 3, py + 1);
          g.fill();
        }
        if (hash(x, y, 3) > 0.9) {
          g.fillStyle = '#ff8fc6';
          g.beginPath();
          g.arc(px + 8 + hash(x, y, 4) * 16, py - 3, 2, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (open(0, 1)) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(px, py + TILE - 3, TILE, 3);
        if (hash(x, y, 6) > 0.72) {
          // hanging vine
          const len = 8 + hash(x, y, 7) * 22;
          const vx = px + 6 + hash(x, y, 8) * 20;
          g.strokeStyle = 'rgba(70,170,110,0.8)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(vx, py + TILE);
          g.quadraticCurveTo(vx + 4, py + TILE + len / 2, vx - 1, py + TILE + len);
          g.stroke();
          g.fillStyle = '#4fc47f';
          g.beginPath();
          g.ellipse(vx - 1, py + TILE + len, 3, 2, 0.6, 0, Math.PI * 2);
          g.fill();
        } else if (hash(x, y, 6) > 0.6) {
          // sagging copper cable
          g.strokeStyle = 'rgba(214,128,62,0.75)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(px + 2, py + TILE);
          g.quadraticCurveTo(px + TILE / 2, py + TILE + 9, px + TILE - 2, py + TILE);
          g.stroke();
        }
      }
      if (open(-1, 0)) {
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(px, py, 2, TILE);
      }
      if (open(1, 0)) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(px + TILE - 2, py, 2, TILE);
      }
    }
  }
  // thin ledges: copper pipes on brackets
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (w.tileAt(x, y) !== '-') continue;
      const px = x * TILE;
      const py = y * TILE;
      g.fillStyle = '#5b3a22';
      g.fillRect(px, py + 2, TILE, 8);
      g.fillStyle = '#c98546';
      g.fillRect(px, py, TILE, 6);
      g.fillStyle = '#f0b479';
      g.fillRect(px, py, TILE, 2);
      if (w.tileAt(x - 1, y) !== '-') {
        g.fillStyle = '#8a5a34';
        g.fillRect(px, py - 1, 4, 11);
      }
      if (w.tileAt(x + 1, y) !== '-') {
        g.fillStyle = '#8a5a34';
        g.fillRect(px + TILE - 4, py - 1, 4, 11);
      }
      if (x % 2 === 0) {
        g.fillStyle = '#3d2716';
        g.fillRect(px + 14, py + 10, 3, 6);
      }
    }
  }
  return c;
}

// ---------------------------------------------------------------- animated hazards

export function drawHazards(ctx: CanvasRenderingContext2D, w: World, t: number): void {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const tile = w.tileAt(x, y);
      const px = x * TILE;
      const py = y * TILE;
      if (tile === 'E') drawElectric(ctx, px, py, t, x);
      else if (tile === 'T') drawThorns(ctx, px, py, t, x, y);
      else if (tile === 'X') drawTar(ctx, px, py, t, x);
    }
  }
}

function drawElectric(ctx: CanvasRenderingContext2D, px: number, py: number, t: number, x: number): void {
  ctx.fillStyle = '#0f2a3f';
  ctx.fillRect(px, py, TILE, 12);
  ctx.fillStyle = '#163d57';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 2 + i * 8, py + 4, 4, 6);
  const pulse = 0.6 + 0.4 * Math.sin(t * 9 + x * 0.9);
  ctx.fillStyle = `rgba(120,240,255,${0.35 + 0.3 * pulse})`;
  ctx.fillRect(px, py, TILE, 3);
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    ctx.strokeStyle = k ? `rgba(255,250,170,${0.9 * pulse})` : 'rgba(80,220,255,0.35)';
    ctx.lineWidth = k ? 1.5 : 4;
    ctx.beginPath();
    const seed = Math.floor(t * 14) + x * 13;
    ctx.moveTo(px, py + 1);
    for (let i = 1; i <= 4; i++) ctx.lineTo(px + i * 8, py + 1 - hash(seed, i) * 7);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  drawGlow(ctx, '#3fdfff', px + TILE / 2, py, 22, 0.25 + 0.15 * pulse);
}

function drawThorns(ctx: CanvasRenderingContext2D, px: number, py: number, t: number, x: number, y: number): void {
  ctx.fillStyle = '#2c1233';
  ctx.fillRect(px, py, TILE, 12);
  ctx.strokeStyle = '#5d2a5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, py + 6);
  ctx.bezierCurveTo(px + 10, py - 2, px + 20, py + 12, px + TILE, py + 4);
  ctx.stroke();
  const sway = Math.sin(t * 2 + x) * 1.5;
  for (let i = 0; i < 4; i++) {
    const bx = px + 4 + i * 8 + hash(x, y, i) * 2;
    const h = 9 + hash(x, y, i + 4) * 6;
    ctx.fillStyle = i % 2 ? '#a5397f' : '#7a2a6a';
    ctx.beginPath();
    ctx.moveTo(bx - 3.5, py + 4);
    ctx.lineTo(bx + sway, py + 4 - h);
    ctx.lineTo(bx + 3.5, py + 4);
    ctx.fill();
    ctx.fillStyle = '#ff9bd2';
    ctx.beginPath();
    ctx.arc(bx + sway, py + 4 - h, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hash(x, y, 9) > 0.6) {
    ctx.fillStyle = '#3b9e64';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 3, 5, 2.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTar(ctx: CanvasRenderingContext2D, px: number, py: number, t: number, x: number): void {
  ctx.fillStyle = '#07060c';
  ctx.fillRect(px, py + 2, TILE, 11);
  ctx.beginPath();
  ctx.moveTo(px, py + 4);
  for (let i = 0; i <= 8; i++) ctx.lineTo(px + i * 4, py + 3 + Math.sin(t * 2.4 + (x * 8 + i) * 0.7) * 1.6);
  ctx.lineTo(px + TILE, py + 8);
  ctx.lineTo(px, py + 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,110,255,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const yy = py + 3 + Math.sin(t * 2.4 + (x * 8 + i) * 0.7) * 1.6;
    if (i === 0) ctx.moveTo(px, yy);
    else ctx.lineTo(px + i * 4, yy);
  }
  ctx.stroke();
  const phase = (t * 0.7 + hash(x, 3)) % 1;
  if (phase < 0.35) {
    const r = 1 + phase * 9;
    ctx.strokeStyle = `rgba(170,130,255,${0.6 - phase})`;
    ctx.beginPath();
    ctx.arc(px + 8 + hash(x, 7) * 16, py + 3, r, Math.PI, 0);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- props

export function drawExit(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, lit: number, t: number): void {
  const col = who === 'volt' ? COLORS.volt : COLORS.moss;
  const cx = x + TILE / 2;
  const base = y + TILE * 2;
  drawGlow(ctx, col, cx, base - 30, 40 + lit * 20, 0.18 + lit * 0.35);
  // frame
  ctx.fillStyle = '#1a2040';
  roundRect(ctx, x - 3, y + 2, TILE + 6, TILE * 2 - 2, [16, 16, 2, 2]);
  ctx.fill();
  ctx.fillStyle = who === 'volt' ? '#3a3216' : '#163a26';
  roundRect(ctx, x + 2, y + 7, TILE - 4, TILE * 2 - 7, [12, 12, 0, 0]);
  ctx.fill();
  // inner light
  const a = 0.25 + lit * 0.6 + Math.sin(t * 3) * 0.05;
  ctx.fillStyle = who === 'volt' ? `rgba(255,220,90,${a})` : `rgba(110,230,150,${a})`;
  roundRect(ctx, x + 5, y + 10, TILE - 10, TILE * 2 - 10, [10, 10, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  roundRect(ctx, x - 3, y + 2, TILE + 6, TILE * 2 - 2, [16, 16, 2, 2]);
  ctx.stroke();
  // emblem
  ctx.save();
  ctx.translate(cx, y + 24);
  if (who === 'volt') {
    ctx.fillStyle = lit > 0.5 ? '#fffbe0' : COLORS.volt;
    ctx.beginPath();
    ctx.moveTo(2, -9);
    ctx.lineTo(-6, 2);
    ctx.lineTo(0, 2);
    ctx.lineTo(-3, 10);
    ctx.lineTo(6, -2);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = lit > 0.5 ? '#eafff0' : COLORS.moss;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.quadraticCurveTo(-10, 0, 0, -10);
    ctx.quadraticCurveTo(10, 0, 0, 9);
    ctx.fill();
    ctx.strokeStyle = '#1f6b40';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -6);
    ctx.stroke();
  }
  ctx.restore();
  // step plate
  ctx.fillStyle = col;
  ctx.fillRect(x - 2, base - 3, TILE + 4, 3);
}

export function drawGem(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 3 + x * 0.05) * 3;
  const yy = y + bob;
  drawGlow(ctx, who === 'volt' ? '#ffe680' : '#7dffb0', x, yy, 18, 0.55);
  ctx.save();
  ctx.translate(x, yy);
  if (who === 'volt') {
    const s = Math.cos(t * 2.5 + x) * 0.25 + 0.85;
    ctx.scale(s, 1);
    ctx.fillStyle = COLORS.voltDeep;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, -2);
    ctx.lineTo(0, 9);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.volt;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(7, -2);
    ctx.lineTo(0, 2);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(-2, -6, 2, 3);
  } else {
    ctx.rotate(Math.sin(t * 2 + x) * 0.25);
    ctx.fillStyle = COLORS.mossDeep;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-10, 2, -6, -8, 0, -9);
    ctx.bezierCurveTo(6, -8, 10, 2, 0, 9);
    ctx.fill();
    ctx.fillStyle = COLORS.moss;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-7, 1, -4, -6, 0, -7);
    ctx.bezierCurveTo(1, -3, 1, 2, 0, 6);
    ctx.fill();
    ctx.fillStyle = '#e8fff0';
    ctx.fillRect(-3, -4, 2, 2);
  }
  ctx.restore();
}

export function drawLever(ctx: CanvasRenderingContext2D, x: number, y: number, ch: number, on: boolean, flip: number): void {
  const px = x * TILE;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const ang = (on ? 0.6 : -0.6) * (1 - flip * 0.4);
  ctx.save();
  ctx.translate(px + TILE / 2, base - 9);
  ctx.rotate(ang);
  ctx.fillStyle = '#9aa3c7';
  ctx.fillRect(-2, -20, 4, 20);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(0, -21, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(-2, -24, 2, 2);
  ctx.restore();
  ctx.fillStyle = '#3a4270';
  roundRect(ctx, px + 5, base - 11, TILE - 10, 11, 3);
  ctx.fill();
  ctx.fillStyle = on ? col : '#20264a';
  ctx.fillRect(px + 10, base - 7, TILE - 20, 3);
  if (on) drawGlow(ctx, col, px + TILE / 2, base - 6, 14, 0.6);
}

export function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, ch: number, down: boolean): void {
  const px = x * TILE;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const h = down ? 3 : 6;
  ctx.fillStyle = '#2b3160';
  ctx.fillRect(px + 1, base - 3, TILE - 2, 3);
  ctx.fillStyle = col;
  roundRect(ctx, px + 4, base - h - 1, TILE - 8, h, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(px + 6, base - h - 1, TILE - 12, 1);
  if (down) drawGlow(ctx, col, px + TILE / 2, base - 3, 22, 0.7);
}

export function drawDoor(ctx: CanvasRenderingContext2D, d: Door): void {
  if (d.h < 1) return;
  const col = channelColor(d.ch[0]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(d.x, d.y, d.w, d.h);
  ctx.clip();
  const off = d.fullH - d.h;
  const top = d.y - off;
  ctx.fillStyle = '#3b4272';
  ctx.fillRect(d.x + 3, top, d.w - 6, d.fullH);
  ctx.fillStyle = '#4f5894';
  for (let yy = top + 4; yy < top + d.fullH; yy += 12) ctx.fillRect(d.x + 5, yy, d.w - 10, 6);
  // hazard stripe foot in channel colour
  const foot = top + d.fullH - 10;
  ctx.fillStyle = col;
  ctx.fillRect(d.x + 3, foot, d.w - 6, 10);
  ctx.fillStyle = 'rgba(20,20,40,0.6)';
  for (let i = -1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(d.x + 3 + i * 8, foot + 10);
    ctx.lineTo(d.x + 7 + i * 8, foot);
    ctx.lineTo(d.x + 11 + i * 8, foot);
    ctx.lineTo(d.x + 7 + i * 8, foot + 10);
    ctx.fill();
  }
  if (d.ch.length > 1) {
    for (let i = 0; i < d.ch.length; i++) {
      ctx.fillStyle = channelColor(d.ch[i]);
      ctx.beginPath();
      ctx.arc(d.x + d.w / 2, top + 14 + i * 14, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = col;
    ctx.fillRect(d.x + d.w / 2 - 2, top + 8, 4, 10);
  }
  if (d.invert) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(d.x + d.w / 2, top + d.fullH / 2, 6, 0, Math.PI * 2);
    ctx.moveTo(d.x + d.w / 2 - 4, top + d.fullH / 2 + 4);
    ctx.lineTo(d.x + d.w / 2 + 4, top + d.fullH / 2 - 4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#1b2042';
  ctx.fillRect(d.x + 1, d.y, 2, d.h);
  ctx.fillRect(d.x + d.w - 3, d.y, 2, d.h);
}

export function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, x: number, y: number, t: number): void {
  const col = channelColor(p.ch);
  ctx.fillStyle = '#20264a';
  roundRect(ctx, x, y + 2, p.w, PLATFORM_H, 3);
  ctx.fill();
  ctx.fillStyle = '#6c76b5';
  roundRect(ctx, x, y, p.w, PLATFORM_H - 3, 3);
  ctx.fill();
  ctx.fillStyle = '#a5aee0';
  ctx.fillRect(x + 2, y, p.w - 4, 2);
  ctx.fillStyle = '#4a5390';
  for (let i = 8; i < p.w - 6; i += 14) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + PLATFORM_H - 3);
    ctx.lineTo(x + i + 7, y + 3);
    ctx.lineTo(x + i + 10, y + 3);
    ctx.lineTo(x + i + 3, y + PLATFORM_H - 3);
    ctx.fill();
  }
  const blink = p.moving ? 0.6 + 0.4 * Math.sin(t * 12) : 0.5;
  ctx.fillStyle = col;
  ctx.globalAlpha = blink;
  ctx.fillRect(x + 3, y + 4, 4, 4);
  ctx.fillRect(x + p.w - 7, y + 4, 4, 4);
  ctx.globalAlpha = 1;
  // thruster glow underneath
  drawGlow(ctx, col, x + p.w / 2, y + PLATFORM_H + 2, p.w * 0.45, p.moving ? 0.35 : 0.15);
}

export function drawTrack(ctx: CanvasRenderingContext2D, p: Platform): void {
  ctx.strokeStyle = 'rgba(180,190,255,0.12)';
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.ax + p.w / 2, p.ay + PLATFORM_H / 2);
  ctx.lineTo(p.bx + p.w / 2, p.by + PLATFORM_H / 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawCrate(ctx: CanvasRenderingContext2D, c: Crate, x: number, y: number): void {
  const s = c.w;
  ctx.fillStyle = '#4a2f1c';
  roundRect(ctx, x, y, s, s, 3);
  ctx.fill();
  ctx.fillStyle = '#9b6a3f';
  roundRect(ctx, x + 2, y + 2, s - 4, s - 4, 2);
  ctx.fill();
  ctx.fillStyle = '#b8824f';
  ctx.fillRect(x + 4, y + 4, s - 8, 3);
  ctx.fillRect(x + 4, y + s - 8, s - 8, 3);
  ctx.strokeStyle = '#6a4427';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 8);
  ctx.lineTo(x + s - 5, y + s - 8);
  ctx.stroke();
  ctx.fillStyle = '#c9cde3';
  for (const [dx, dy] of [[3, 3], [s - 6, 3], [3, s - 6], [s - 6, s - 6]]) ctx.fillRect(x + dx, y + dy, 3, 3);
}

// ---------------------------------------------------------------- heroes

export interface HeroPose {
  /** Horizontal squash (1 = none). */
  sx: number;
  sy: number;
  facing: number;
  /** Seconds spent running, drives the leg cycle. */
  run: number;
  air: boolean;
  vy: number;
  blink: boolean;
  /** 0..1 happy glow when at the exit. */
  happy: number;
}

/** Draws a hero with feet centered at (x, y). */
export function drawHero(ctx: CanvasRenderingContext2D, who: Who, x: number, y: number, pose: HeroPose, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pose.sx, pose.sy);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (who === 'volt') drawVolt(ctx, pose, t);
  else drawMoss(ctx, pose, t);
  ctx.restore();
}

function legs(ctx: CanvasRenderingContext2D, pose: HeroPose, color: string, spread: number): void {
  const cyc = pose.run * 16;
  const a = pose.air ? 3 : Math.sin(cyc) * 4;
  const b = pose.air ? -2 : -Math.sin(cyc) * 4;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-spread, -8);
  ctx.lineTo(-spread + a * pose.facing * 0.6, -2 - Math.max(0, -a) * 0.5);
  ctx.moveTo(spread, -8);
  ctx.lineTo(spread + b * pose.facing * 0.6, -2 - Math.max(0, -b) * 0.5);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawVolt(ctx: CanvasRenderingContext2D, pose: HeroPose, t: number): void {
  const f = pose.facing;
  legs(ctx, pose, '#2a2f55', 5);
  // antenna with a crackling tip
  const sway = Math.sin(t * 6) * 1.5 - pose.vy * 0.004 * f;
  ctx.strokeStyle = '#2a2f55';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-f * 3, -29);
  ctx.quadraticCurveTo(-f * 4 + sway, -34, -f * 2 + sway, -38);
  ctx.stroke();
  drawGlow(ctx, '#fff27a', -f * 2 + sway, -39, 9 + Math.sin(t * 20) * 2, 0.8);
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.moveTo(-f * 2 + sway - 2, -42);
  ctx.lineTo(-f * 2 + sway + 3, -39);
  ctx.lineTo(-f * 2 + sway - 1, -38);
  ctx.lineTo(-f * 2 + sway + 2, -35);
  ctx.lineTo(-f * 2 + sway - 3, -38);
  ctx.lineTo(-f * 2 + sway + 1, -39);
  ctx.closePath();
  ctx.fill();
  // body: a chunky battery cell
  ctx.fillStyle = COLORS.voltDeep;
  roundRect(ctx, -12, -30, 24, 23, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.volt;
  roundRect(ctx, -12, -30, 24, 19, 6);
  ctx.fill();
  ctx.fillStyle = '#fff2a8';
  ctx.fillRect(-9, -28, 6, 2);
  // terminal cap
  ctx.fillStyle = '#c8cde6';
  ctx.fillRect(-5, -32, 10, 3);
  // face screen
  ctx.fillStyle = COLORS.ink;
  roundRect(ctx, -9 + f * 1.5, -25, 18, 10, 4);
  ctx.fill();
  ctx.fillStyle = pose.happy > 0.5 ? '#9dffb8' : '#6ff7ff';
  if (pose.blink) {
    ctx.fillRect(-5 + f * 3, -20, 4, 1.5);
    ctx.fillRect(2 + f * 3, -20, 4, 1.5);
  } else if (pose.happy > 0.5) {
    ctx.strokeStyle = '#9dffb8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-3 + f * 3, -19, 2, Math.PI, 0);
    ctx.moveTo(6 + f * 3, -19);
    ctx.arc(4 + f * 3, -19, 2, 0, Math.PI, true);
    ctx.stroke();
  } else {
    ctx.fillRect(-5 + f * 3, -22, 3, 4);
    ctx.fillRect(2 + f * 3, -22, 3, 4);
  }
  // charge bar on the belly
  ctx.fillStyle = '#2a2f55';
  ctx.fillRect(-7, -12, 14, 3);
  const lvl = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = '#6ff7ff';
  ctx.fillRect(-6, -11, 12 * lvl, 1);
}

function drawMoss(ctx: CanvasRenderingContext2D, pose: HeroPose, t: number): void {
  const f = pose.facing;
  legs(ctx, pose, '#1d5e3a', 4);
  // fuzzy round body
  ctx.fillStyle = COLORS.mossDeep;
  ctx.beginPath();
  ctx.ellipse(0, -15, 13, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.moss;
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 12 + (i % 2 ? 1.6 : 0);
    const px = Math.cos(a) * r;
    const py = -16 + Math.sin(a) * (r - 1);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8ef0b0';
  ctx.beginPath();
  ctx.ellipse(-5, -22, 4, 2.5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // spots
  ctx.fillStyle = '#3fb672';
  ctx.beginPath();
  ctx.arc(-f * 8, -10, 2, 0, Math.PI * 2);
  ctx.arc(-f * 4, -7, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // sprout and bud
  const sway = Math.sin(t * 3) * 0.15 - pose.vy * 0.0006;
  ctx.save();
  ctx.translate(0, -27);
  ctx.rotate(sway);
  ctx.strokeStyle = '#1d5e3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -7);
  ctx.stroke();
  ctx.fillStyle = '#4fd07c';
  ctx.beginPath();
  ctx.ellipse(-5, -5, 5, 2.4, 0.5, 0, Math.PI * 2);
  ctx.ellipse(5, -6, 5, 2.4, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.bud;
  ctx.beginPath();
  ctx.arc(0, -9, 3.4 + pose.happy * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd0e6';
  ctx.fillRect(-1, -11, 1.5, 1.5);
  ctx.restore();
  // eyes
  const ex = f * 3;
  if (pose.blink) {
    ctx.fillStyle = '#123';
    ctx.fillRect(-6 + ex, -17, 4, 1.5);
    ctx.fillRect(2 + ex, -17, 4, 1.5);
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(-4 + ex, -17, 3, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(4 + ex, -17, 3, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16243a';
    ctx.beginPath();
    ctx.arc(-4 + ex + f, -16.5, 1.7, 0, Math.PI * 2);
    ctx.arc(4 + ex + f, -16.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // cheeks
  ctx.fillStyle = 'rgba(255,120,170,0.5)';
  ctx.beginPath();
  ctx.arc(-8 + ex, -12, 2, 0, Math.PI * 2);
  ctx.arc(8 + ex, -12, 2, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- UI bits

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, filled: boolean): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffd23f' : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.strokeStyle = filled ? '#9a5a00' : 'rgba(255,255,255,0.3)';
  ctx.stroke();
}

export const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, system-ui, sans-serif";

/** Chunky outlined arcade text. */
export function bigText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string | CanvasGradient, outline = '#0b0f24', align: CanvasTextAlign = 'center'): void {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = outline;
  ctx.strokeText(text, x, y + size * 0.06);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = '#e9ecff', align: CanvasTextAlign = 'center', weight = 700): void {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
