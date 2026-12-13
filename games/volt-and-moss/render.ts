/** World drawing for Volt & Moss: painted backdrops, tiles, hazards, mechanisms and light. */
import {
  INK, PAL, brush, chain, gemIcon, glow, hash, lamp, lerpc, makeCanvas, painted, plate, rgba, rivet, rng, speckle, typed, type Ctx,
} from './art';
import { COLS, PLATFORM_H, ROWS, TILE, type Crate, type Door, type Platform, type Who, type World } from './world';

export const VIEW_W = COLS * TILE;
export const VIEW_H = ROWS * TILE;

/** Signal colours for channels 0..3: enamel paints shared by levers, plates, doors and lifts. */
export const CHANNEL_COLORS = ['#f0a830', '#e0483a', '#5a86e8', '#e8e0c8'];
export const channelColor = (ch: number | null | undefined) => (ch === null || ch === undefined ? '#9aa4aa' : CHANNEL_COLORS[ch % CHANNEL_COLORS.length]);

/** The four chapters change materials: the yard, the hall, the greenhouse, the core. */
export type Chapter = 0 | 1 | 2 | 3;
export const chapterOf = (levelIndex: number): Chapter => Math.min(3, Math.floor(levelIndex / 5)) as Chapter;
export const CHAPTER_NAMES = ['THE YARD', 'THE HALL', 'THE GREENHOUSE', 'THE CORE'];

const isWall = (w: World, x: number, y: number) => {
  const t = w.tileAt(x, y);
  return t === '#' || t === 'E' || t === 'T' || t === 'X';
};

// ---------------------------------------------------------------- backdrops (three cached layers)

function duskSky(g: Ctx, w: number, h: number, seed: number): void {
  const R = rng(seed);
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#142a37');
  s.addColorStop(0.4, PAL.duskTeal);
  s.addColorStop(0.7, PAL.hazeViolet);
  s.addColorStop(0.9, '#8a6070');
  s.addColorStop(1, '#b07a66');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rgba('#e8f0ff', 0.25 + R() * 0.5);
    g.fillRect(R() * w, R() * h * 0.35, 1.2, 1.2);
  }
  for (let i = 0; i < 18; i++) brush(g, R() * w, h * 0.3 + R() * h * 0.5, 100 + R() * 140, 8 + R() * 14, R() < 0.5 ? '#7a6488' : '#3e5470', 0.22 + R() * 0.18, seed + i, 5);
  for (let i = 0; i < 6; i++) brush(g, R() * w, h * 0.72 + R() * h * 0.2, 140 + R() * 120, 6 + R() * 8, '#d89070', 0.16, seed + 50 + i, 6);
}

/** A lattice pylon with insulator strings; used far away, so it is drawn as a soft silhouette. */
export function pylon(g: Ctx, x: number, base: number, h: number, col: string, lw: number): void {
  g.save();
  g.strokeStyle = col;
  g.lineWidth = lw;
  const top = base - h;
  const wB = h * 0.22;
  const wT = h * 0.05;
  const L = (a: number, b: number, c: number, d: number) => {
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(c, d);
    g.stroke();
  };
  L(x - wB, base, x - wT, top);
  L(x + wB, base, x + wT, top);
  const N = 9;
  for (let i = 0; i < N; i++) {
    const t0 = i / N;
    const t1 = (i + 1) / N;
    const y0 = base - h * t0;
    const y1 = base - h * t1;
    const w0 = wB + (wT - wB) * t0;
    const w1 = wB + (wT - wB) * t1;
    L(x - w0, y0, x + w1, y1);
    L(x + w0, y0, x - w1, y1);
    L(x - w1, y1, x + w1, y1);
  }
  for (const [ty, ww] of [[0.72, h * 0.26], [0.86, h * 0.2], [0.97, h * 0.13]]) {
    const yy = base - h * ty;
    L(x - ww, yy, x + ww, yy);
    L(x - ww, yy, x - wT * 2, yy + 12);
    L(x + ww, yy, x + wT * 2, yy + 12);
    for (const sx of [-ww, ww]) {
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(x + sx, yy + 5 + k * 4, Math.max(2, h * 0.012), 1.4, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }
  g.restore();
}

function machine(g: Ctx, x: number, y: number, w: number, h: number, col: string, fins = true): void {
  const p = new Path2D();
  p.rect(x, y, w, h);
  painted(g, p, lerpc(col, '#ffffff', 0.08), lerpc(col, '#000000', 0.3), x, y, x + w, y + h);
  if (fins) {
    for (let i = 0; i < Math.floor(w / 18); i++) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x + 8 + i * 18, y + 12, 7, h - 24);
      g.fillStyle = 'rgba(160,180,190,0.08)';
      g.fillRect(x + 8 + i * 18, y + 12, 1.5, h - 24);
    }
  }
}

function insulators(g: Ctx, x: number, y: number, n: number, a: number): void {
  for (let k = 0; k < n; k++) {
    g.fillStyle = k % 2 ? 'rgba(170,165,150,' + a + ')' : 'rgba(205,200,185,' + a + ')';
    g.beginPath();
    g.ellipse(x, y - k * 7, 8 - k * 0.4, 2.8, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function hangingCables(g: Ctx, w: number, seed: number, alpha: number): void {
  const R = rng(seed);
  for (let i = 0; i < 4; i++) {
    const x0 = R() * w * 0.6;
    const x1 = x0 + 160 + R() * 340;
    const y0 = 20 + R() * 40;
    const sag = 50 + R() * 80;
    const p = new Path2D();
    p.moveTo(x0, y0);
    p.quadraticCurveTo((x0 + x1) / 2, y0 + sag, x1, y0 + R() * 30);
    g.save();
    g.globalAlpha = alpha;
    g.lineCap = 'round';
    g.strokeStyle = '#0c1014';
    g.lineWidth = 4;
    g.stroke(p);
    g.strokeStyle = 'rgba(120,140,150,0.25)';
    g.lineWidth = 1;
    g.stroke(p);
    g.restore();
  }
  // ivy hanging from the top edge
  for (let i = 0; i < 7; i++) {
    const x = R() * w;
    const len = 30 + R() * 90;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = '#1c2a1c';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + (R() - 0.5) * 20, len / 2, x + (R() - 0.5) * 12, len);
    g.stroke();
    for (let k = 0; k < len; k += 7) {
      g.fillStyle = R() < 0.5 ? '#2f5a3a' : '#3f6a34';
      g.beginPath();
      g.ellipse(x + (R() - 0.5) * 8, k + 4, 3.2, 1.8, R() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}

const backdropCache = new Map<string, HTMLCanvasElement>();

/** The painted, cached backdrop for a chapter: far silhouettes, mid structures, near cables and ivy. */
export function backdrop(ch: Chapter, scale: number): HTMLCanvasElement {
  const key = ch + ':' + scale;
  const hit = backdropCache.get(key);
  if (hit) return hit;
  const W = VIEW_W;
  const H = VIEW_H;
  const [c, g] = makeCanvas(W * scale, H * scale);
  g.scale(scale, scale);
  const R = rng(100 + ch);
  if (ch === 0) {
    // the yard: open dusk over the substation
    duskSky(g, W, H, 11);
    pylon(g, 160, H - 60, 360, 'rgba(36,36,64,0.7)', 2);
    pylon(g, 820, H - 90, 240, 'rgba(56,52,86,0.55)', 1.5);
    g.strokeStyle = 'rgba(30,30,50,0.55)';
    g.lineWidth = 1.2;
    for (const dy of [0, 14, 28]) {
      g.beginPath();
      g.moveTo(240, 150 + dy);
      g.quadraticCurveTo(520, 260 + dy, 870, 230 + dy);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 200 + R() * 60;
      const hh = 70 + R() * 60;
      machine(g, x, H - 40 - hh, 90 + R() * 50, hh, '#26323e');
      for (const ix of [x + 18, x + 48, x + 78]) insulators(g, ix, H - 44 - hh, 4, 0.35);
    }
    // a greenhouse frame catching the last of the sky
    g.save();
    g.globalAlpha = 0.55;
    const gx = 520, gy = 260, gw = 380, gh = 300;
    const glass = new Path2D();
    glass.moveTo(gx, gy + gh);
    glass.lineTo(gx, gy + 70);
    glass.quadraticCurveTo(gx + gw / 2, gy - 40, gx + gw, gy + 70);
    glass.lineTo(gx + gw, gy + gh);
    glass.closePath();
    painted(g, glass, 'rgba(170,200,215,0.25)', 'rgba(90,110,140,0.12)', gx, gy, gx + gw, gy + gh);
    g.strokeStyle = 'rgba(190,210,215,0.5)';
    g.lineWidth = 3;
    g.stroke(glass);
    g.lineWidth = 1.6;
    for (let i = 1; i < 7; i++) {
      const x = gx + (i * gw) / 7;
      g.beginPath();
      g.moveTo(x, gy + gh);
      g.lineTo(x, gy + 70 - Math.sin((i / 7) * Math.PI) * 50);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.2)';
    g.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(gx + 50 + i * 120, gy + gh - 30);
      g.lineTo(gx + 90 + i * 120, gy + 100);
      g.stroke();
    }
    g.restore();
    // chain-link fence along the bottom
    g.save();
    g.strokeStyle = 'rgba(20,26,30,0.45)';
    g.lineWidth = 1;
    for (let x = -20; x < W + 20; x += 9) {
      g.beginPath();
      g.moveTo(x, H - 130);
      g.lineTo(x + 60, H);
      g.moveTo(x + 60, H - 130);
      g.lineTo(x, H);
      g.stroke();
    }
    g.fillStyle = 'rgba(18,22,26,0.7)';
    for (let x = 30; x < W; x += 180) g.fillRect(x, H - 140, 5, 140);
    g.fillRect(0, H - 134, W, 3);
    g.restore();
  } else if (ch === 1) {
    // the hall: tiled wall, tall arched windows, machinery and pipes
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, '#1b3140');
    wg.addColorStop(1, '#283a40');
    g.fillStyle = wg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(160,190,180,0.07)';
    g.lineWidth = 1;
    for (let y = H * 0.55; y < H; y += 14) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    for (let y = H * 0.55, row = 0; y < H; y += 14, row++) {
      for (let x = row % 2 ? 0 : 10; x < W; x += 20) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 14);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(200,220,200,0.06)';
    g.fillRect(0, H * 0.55 - 6, W, 6);
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 150 + (i % 2) * 8;
      const y = 50;
      const w = 90;
      const h = 150;
      const win = new Path2D();
      win.moveTo(x, y + h);
      win.lineTo(x, y + 34);
      win.quadraticCurveTo(x + w / 2, y - 14, x + w, y + 34);
      win.lineTo(x + w, y + h);
      win.closePath();
      painted(g, win, '#3a4a6a', '#b07a6a', x, y, x, y + h);
      g.save();
      g.clip(win);
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(x + 10, y + h);
      g.lineTo(x + w - 10, y + 10);
      g.stroke();
      g.restore();
      g.strokeStyle = 'rgba(16,24,30,0.95)';
      g.lineWidth = 4;
      g.stroke(win);
      g.lineWidth = 2;
      for (let k = 1; k < 3; k++) {
        g.beginPath();
        g.moveTo(x + (k * w) / 3, y + h);
        g.lineTo(x + (k * w) / 3, y + 10);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(x, y + 86);
      g.lineTo(x + w, y + 86);
      g.stroke();
      if (i === 3) {
        g.fillStyle = 'rgba(16,24,30,0.95)';
        g.beginPath();
        g.moveTo(x + w * 0.66, y + 86);
        g.lineTo(x + w, y + 86);
        g.lineTo(x + w, y + 116);
        g.lineTo(x + w * 0.8, y + 100);
        g.fill();
      }
    }
    machine(g, 110, 300, 200, 260, '#2b4250');
    machine(g, 610, 280, 240, 280, '#294050');
    machine(g, 380, 350, 120, 210, '#2e4450');
    for (const ix of [150, 210, 270]) insulators(g, ix, 296, 4, 0.45);
    for (const ix of [650, 710, 770, 830]) insulators(g, ix, 276, 4, 0.45);
    g.strokeStyle = 'rgba(18,24,28,0.85)';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(-10, 240);
    g.lineTo(560, 240);
    g.quadraticCurveTo(590, 240, 590, 270);
    g.lineTo(590, H);
    g.stroke();
    g.strokeStyle = 'rgba(90,110,115,0.4)';
    g.lineWidth = 8;
    g.stroke();
    for (const x of [90, 250, 410]) {
      g.fillStyle = 'rgba(18,24,28,0.9)';
      g.fillRect(x, 230, 10, 20);
    }
  } else if (ch === 2) {
    // the greenhouse: whitewashed iron glazing over the dusk, plants behind the glass
    duskSky(g, W, H, 23);
    for (let i = 0; i < 9; i++) {
      const x = i * 120 - 20 + R() * 20;
      const h = 80 + R() * 200;
      for (let k = 0; k < 5; k++) brush(g, x + R() * 80, H - h * R(), 26 + R() * 30, 18 + R() * 30, R() < 0.5 ? '#26402c' : '#1e3424', 0.6, 300 + i * 10 + k, 3);
    }
    g.save();
    const bay = W / 8;
    g.strokeStyle = 'rgba(205,215,210,0.55)';
    g.lineWidth = 6;
    for (let i = 0; i <= 8; i++) {
      g.beginPath();
      g.moveTo(i * bay, 0);
      g.lineTo(i * bay, H);
      g.stroke();
    }
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * bay + bay / 2, 0);
      g.lineTo(i * bay + bay / 2, H);
      g.stroke();
    }
    for (const y of [150, 330, 470]) {
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 12;
    for (let i = 0; i < 8; i += 2) {
      g.beginPath();
      g.moveTo(i * bay + 20, 320);
      g.lineTo(i * bay + bay - 10, 160);
      g.stroke();
    }
    // a cracked pane and a snail on the glass
    g.strokeStyle = 'rgba(230,240,240,0.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(5 * bay + 30, 200);
    g.lineTo(5 * bay + 52, 232);
    g.lineTo(5 * bay + 44, 262);
    g.moveTo(5 * bay + 52, 232);
    g.lineTo(5 * bay + 78, 240);
    g.stroke();
    const sx = 2 * bay + 30;
    const sy = 230;
    g.fillStyle = 'rgba(60,50,40,0.8)';
    g.beginPath();
    g.ellipse(sx, sy + 4, 9, 2.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(150,100,60,0.9)';
    g.beginPath();
    g.arc(sx - 1, sy, 5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(60,40,20,0.9)';
    g.beginPath();
    g.arc(sx - 1, sy, 2.6, 0, Math.PI * 1.6);
    g.stroke();
    g.restore();
    // pots on a far bench
    for (let i = 0; i < 12; i++) {
      const x = 30 + i * 80 + R() * 20;
      const y = H - 120;
      const pot = new Path2D();
      pot.moveTo(x - 12, y - 22);
      pot.lineTo(x + 12, y - 22);
      pot.lineTo(x + 9, y);
      pot.lineTo(x - 9, y);
      pot.closePath();
      g.fillStyle = 'rgba(120,60,40,0.55)';
      g.fill(pot);
      brush(g, x, y - 34, 14, 14, '#2c4a30', 0.7, 500 + i, 2);
    }
    } else {
    // the core: copper coils and the hum of the grid
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, '#1d2830');
    wg.addColorStop(0.6, '#2a2a34');
    wg.addColorStop(1, '#3a2a28');
    g.fillStyle = wg;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const cx = 120 + i * 240;
      const top = 150 + (i % 2) * 40;
      const w = 120;
      const h = H - top;
      const body = new Path2D();
      body.rect(cx - w / 2, top, w, h);
      painted(g, body, '#5a3a24', '#24160e', cx - w / 2, top, cx + w / 2, top);
      g.save();
      g.clip(body);
      for (let y = top; y < H; y += 5) {
        g.fillStyle = (y / 5) % 2 ? 'rgba(220,140,70,0.25)' : 'rgba(40,20,10,0.3)';
        g.fillRect(cx - w / 2, y, w, 2.5);
      }
      const sh = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0.5)');
      sh.addColorStop(0.35, 'rgba(255,200,140,0.12)');
      sh.addColorStop(1, 'rgba(0,0,0,0.6)');
      g.fillStyle = sh;
      g.fillRect(cx - w / 2, top, w, h);
      g.restore();
      const capP = new Path2D();
      capP.roundRect(cx - w / 2 - 8, top - 18, w + 16, 20, 4);
      painted(g, capP, '#4a5560', '#1e252c', 0, top - 18, 0, top + 2);
      for (const ix of [cx - 34, cx, cx + 34]) insulators(g, ix, top - 22, 5, 0.5);
    }
    g.strokeStyle = 'rgba(14,16,20,0.8)';
    g.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      const y0 = 40 + i * 9;
      g.moveTo(-10, y0);
      g.bezierCurveTo(300, y0 + 60, 600, y0 - 30, W + 10, y0 + 20);
      g.stroke();
    }
  }
  // haze, then the near layer of cables and ivy
  const hz = g.createLinearGradient(0, 0, 0, H);
  hz.addColorStop(0, 'rgba(20,30,40,0.25)');
  hz.addColorStop(1, 'rgba(20,24,30,0.15)');
  g.fillStyle = hz;
  g.fillRect(0, 0, W, H);
  hangingCables(g, W, 700 + ch, 0.9);
  backdropCache.set(key, c);
  return c;
}

// ---------------------------------------------------------------- tiles

interface TileStyle {
  kind: 'brick' | 'iron' | 'terracotta' | 'copper';
  moss: number;
}
const STYLES: TileStyle[] = [
  { kind: 'brick', moss: 1 },
  { kind: 'iron', moss: 0.45 },
  { kind: 'terracotta', moss: 0.85 },
  { kind: 'copper', moss: 0.3 },
];

function brickTile(g: Ctx, x: number, y: number, tx: number, ty: number, warm: boolean): void {
  const r = rng(tx * 7919 + ty * 131 + (warm ? 3 : 0));
  g.fillStyle = warm ? '#4a2a20' : PAL.mortar;
  g.fillRect(x, y, TILE, TILE);
  for (let k = 0; k < 2; k++) {
    const by = y + k * 16;
    const off = (ty * 2 + k) % 2 ? -16 : 0;
    for (let bx = x + off; bx < x + TILE; bx += 32) {
      const x0 = Math.max(x, bx) + 1;
      const x1 = Math.min(x + TILE, bx + 32) - 1;
      if (x1 - x0 < 2) continue;
      const b = new Path2D();
      b.rect(x0, by + 1, x1 - x0, 14);
      const base = warm ? lerpc('#9a5a40', '#b8704c', r()) : lerpc(PAL.brick, '#7e5a44', r());
      painted(g, b, lerpc(base, '#ffffff', 0.12), lerpc(base, '#000000', 0.32), x0, by, x0 + 6, by + 16);
      g.fillStyle = 'rgba(255,220,180,0.16)';
      g.fillRect(x0, by + 1, x1 - x0, 1.2);
    }
  }
  speckle(g, null, x, y, TILE, TILE, '#1a1008', 12, tx * 7 + ty, 1.4, 0.35);
  if (r() < 0.22) {
    g.strokeStyle = 'rgba(16,12,8,0.6)';
    g.lineWidth = 1;
    g.beginPath();
    const sx = x + 4 + r() * 20;
    g.moveTo(sx, y + 2);
    g.lineTo(sx + 3, y + 10);
    g.lineTo(sx - 1, y + 18);
    g.stroke();
  }
  if (!warm || r() < 0.4) {
    for (let i = 0; i < 3; i++) {
      if (r() < 0.45) {
        g.fillStyle = rgba('#5a9a3a', 0.7);
        g.beginPath();
        g.ellipse(x + r() * TILE, y + (r() < 0.5 ? 15.5 : 31.5), 2 + r() * 3, 1.2, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

function ironTile(g: Ctx, x: number, y: number, tx: number, ty: number, dark: boolean): void {
  const r = rng(tx * 4271 + ty * 977);
  const p = new Path2D();
  p.rect(x, y, TILE, TILE);
  const base = dark ? lerpc('#323a44', '#3a3240', r() * 0.6) : lerpc(PAL.iron, '#4e5a62', r());
  painted(g, p, lerpc(base, '#ffffff', 0.12), lerpc(base, '#000000', 0.35), x, y, x + 10, y + TILE);
  speckle(g, null, x, y, TILE, TILE, '#1a1410', 14, tx * 3 + ty * 5, 1.3, 0.35);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(x + 1, y + 1, TILE - 2, 1);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(x, y + TILE - 1.5, TILE, 1.5);
  g.fillRect(x + TILE - 1.5, y, 1.5, TILE);
  if (r() < 0.35) {
    const rx = x + 4 + r() * 24;
    const gr = g.createLinearGradient(rx, y + 8, rx, y + TILE);
    gr.addColorStop(0, 'rgba(138,75,42,0.6)');
    gr.addColorStop(1, 'rgba(138,75,42,0)');
    g.fillStyle = gr;
    g.fillRect(rx, y + 8, 2 + r() * 2, TILE - 8);
  }
  const col = dark ? '#c9773a' : undefined;
  for (const [ox, oy] of [[4.5, 4.5], [TILE - 4.5, 4.5], [4.5, TILE - 4.5], [TILE - 4.5, TILE - 4.5]]) {
    if (col) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x + ox, y + oy, 1.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,220,180,0.6)';
      g.fillRect(x + ox - 0.8, y + oy - 0.8, 0.9, 0.9);
    } else rivet(g, x + ox, y + oy, 1.6);
  }
  if (dark && r() < 0.1) {
    // a copper coil block
    const cx = x + 6;
    g.fillStyle = '#2a1810';
    g.fillRect(cx, y + 7, TILE - 12, TILE - 14);
    for (let yy = y + 8; yy < y + TILE - 8; yy += 2.4) {
      g.fillStyle = (Math.round(yy) % 2) ? '#d08848' : '#8a4a22';
      g.fillRect(cx + 1, yy, TILE - 14, 1.4);
    }
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.strokeRect(cx, y + 7, TILE - 12, TILE - 14);
  }
}

/** Moss tufts and a flower or two on an exposed top edge. */
function topGrowth(g: Ctx, x: number, y: number, tx: number, ty: number, amount: number): void {
  const r = rng(tx * 19 + ty * 3 + 5);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(x, y + 1, TILE, 3);
  const n = Math.round(7 * amount * (0.5 + r()));
  for (let i = 0; i < n; i++) {
    const mx = x + r() * TILE;
    g.fillStyle = r() < 0.5 ? PAL.leaf : PAL.leafDark;
    g.beginPath();
    g.ellipse(mx, y + 1, 2.5 + r() * 4, 2 + r() * 1.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (amount > 0.6 && r() < 0.25) {
    g.fillStyle = '#fff8e0';
    g.beginPath();
    g.arc(x + r() * TILE, y - 2, 1.5, 0, Math.PI * 2);
    g.fill();
  }
  if (amount > 0.6 && r() < 0.3) {
    g.strokeStyle = '#4a7a30';
    g.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const gx = x + r() * TILE;
      g.beginPath();
      g.moveTo(gx, y + 1);
      g.lineTo(gx + (r() - 0.5) * 4, y - 3 - r() * 4);
      g.stroke();
    }
  }
}

/** A persistent tuft of moss where Moss has walked; (x, y) is the middle of the tile's top edge. */
export function mossDecal(g: Ctx, x: number, y: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = r() < 0.5 ? '#7fc24a' : '#4f8a32';
    g.beginPath();
    g.ellipse(x + (r() - 0.5) * 24, y + 0.5, 2 + r() * 3.5, 1.6 + r() * 1.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (r() < 0.6) {
    const fx = x + (r() - 0.5) * 18;
    g.strokeStyle = '#3f7a2a';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(fx, y);
    g.lineTo(fx, y - 4);
    g.stroke();
    g.fillStyle = r() < 0.5 ? '#fff8e0' : '#e8c8f0';
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      g.beginPath();
      g.arc(fx + Math.cos(a) * 1.3, y - 5 + Math.sin(a) * 1.3, 1, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#e0a81e';
    g.fillRect(fx - 0.5, y - 5.5, 1, 1);
  }
}

function ledge(g: Ctx, x0: number, x1: number, y: number, ch: Chapter): void {
  if (ch === 1 || ch === 3) {
    // iron grating catwalk on brackets
    const p = new Path2D();
    p.rect(x0, y, x1 - x0, 8);
    painted(g, p, '#7a8690', '#3a4248', 0, y, 0, y + 8);
    g.save();
    g.clip(p);
    g.fillStyle = 'rgba(10,12,14,0.65)';
    for (let x = x0 + 3; x < x1; x += 6) g.fillRect(x, y + 2, 3, 4);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    g.stroke(p);
    for (const bx of [x0 + 6, x1 - 6]) {
      g.strokeStyle = INK;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(bx, y + 8);
      g.lineTo(bx + (bx < (x0 + x1) / 2 ? -5 : 5), y + 18);
      g.stroke();
      g.strokeStyle = '#6a747c';
      g.lineWidth = 1;
      g.stroke();
    }
  } else {
    // a weathered plank on iron brackets
    for (const bx of [x0 + 8, x1 - 8]) {
      const br = new Path2D();
      br.moveTo(bx - 3, y + 8);
      br.lineTo(bx + 3, y + 8);
      br.lineTo(bx + 3, y + 20);
      br.closePath();
      g.fillStyle = '#4a545c';
      g.fill(br);
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      g.stroke(br);
    }
    const p = new Path2D();
    p.rect(x0 - 1, y, x1 - x0 + 2, 9);
    painted(g, p, '#9a7048', '#5a3a22', 0, y, 0, y + 9);
    g.save();
    g.clip(p);
    const r = rng(x0 + y);
    g.strokeStyle = 'rgba(40,24,12,0.5)';
    g.lineWidth = 0.8;
    for (let i = 0; i < (x1 - x0) / 10; i++) {
      const lx = x0 + r() * (x1 - x0);
      g.beginPath();
      g.moveTo(lx, y + 2 + r() * 5);
      g.lineTo(lx + 8 + r() * 10, y + 2 + r() * 5);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,230,190,0.25)';
    g.fillRect(x0, y + 1, x1 - x0, 1);
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 1.8;
    g.stroke(p);
    for (let x = x0 + 10; x < x1 - 4; x += 32) rivet(g, x, y + 4.5, 1.3);
  }
}

function cobweb(g: Ctx, cx: number, cy: number, sx: number): void {
  g.save();
  g.strokeStyle = 'rgba(220,225,230,0.32)';
  g.lineWidth = 0.7;
  for (let i = 0; i < 5; i++) {
    const a = (i / 4) * (Math.PI / 2);
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 42 * sx, cy + Math.sin(a) * 42);
    g.stroke();
  }
  for (let rr = 10; rr < 42; rr += 9) {
    g.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * (Math.PI / 2);
      const k = rr * (i % 2 ? 0.92 : 1);
      if (i === 0) g.moveTo(cx + Math.cos(a) * k * sx, cy + Math.sin(a) * k);
      else g.lineTo(cx + Math.cos(a) * k * sx, cy + Math.sin(a) * k);
    }
    g.stroke();
  }
  g.restore();
}

/** Ceiling points where a sodium lamp can hang: (x, y) of the fixture and the floor below. */
export function lampSpots(w: World, max: number): { x: number; y: number; floor: number }[] {
  const cands: { x: number; y: number; floor: number; drop: number; score: number }[] = [];
  for (let x = 2; x < COLS - 2; x++) {
    for (let y = 0; y < ROWS - 5; y++) {
      if (!isWall(w, x, y) || isWall(w, x, y + 1) || w.tileAt(x, y + 1) === '-') continue;
      let f = y + 1;
      while (f < ROWS && !isWall(w, x, f) && w.tileAt(x, f) !== '-') f++;
      const drop = f - (y + 1);
      if (drop < 4) continue;
      cands.push({ x: x * TILE + TILE / 2, y: (y + 1) * TILE, floor: f * TILE, drop, score: drop + hash(x, y, 4) * 4 });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const out: { x: number; y: number; floor: number }[] = [];
  for (const c of cands) {
    if (out.length >= max) break;
    if (out.some((o) => Math.abs(o.x - c.x) < TILE * 8)) continue;
    out.push({ x: c.x, y: c.y, floor: c.floor });
  }
  return out;
}

function lampFixture(g: Ctx, x: number, y: number): void {
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + 10);
  g.stroke();
  g.strokeStyle = '#6a747c';
  g.lineWidth = 1.2;
  g.stroke();
  const shade = new Path2D();
  shade.moveTo(x - 15, y + 22);
  shade.lineTo(x - 6, y + 9);
  shade.lineTo(x + 6, y + 9);
  shade.lineTo(x + 15, y + 22);
  shade.closePath();
  painted(g, shade, '#5a6a5a', '#263026', x - 15, y + 9, x + 15, y + 22);
  g.strokeStyle = INK;
  g.lineWidth = 1.6;
  g.stroke(shade);
  g.fillStyle = '#fff0b0';
  g.beginPath();
  g.ellipse(x, y + 22, 8, 2.6, 0, 0, Math.PI * 2);
  g.fill();
}

/** Places a small 3x2-tile empty area, scanning from the top-left, for a note or sign. */
function findEmpty(w: World, wTiles: number, hTiles: number, fromX: number, fromY = 1): { x: number; y: number } | null {
  for (let y = fromY; y < ROWS - hTiles; y++) {
    for (let x = fromX; x < COLS - wTiles; x++) {
      let ok = true;
      for (let yy = y; yy < y + hTiles && ok; yy++) for (let xx = x; xx < x + wTiles && ok; xx++) if (w.tileAt(xx, yy) !== '.') ok = false;
      if (ok) return { x, y };
    }
  }
  return null;
}

export interface StaticLayers {
  base: HTMLCanvasElement;
  light: HTMLCanvasElement;
  /** Where the hand-drawn note sits, if any (not used for collisions). */
  lamps: { x: number; y: number; floor: number }[];
}

/** Pre-renders everything that never moves (backdrop, tiles, ledges, fixtures, props) and the light layer. */
export function buildStatic(w: World, scale: number, levelIndex: number): StaticLayers {
  const ch = chapterOf(levelIndex);
  const style = STYLES[ch];
  const [c, g] = makeCanvas(VIEW_W * scale, VIEW_H * scale);
  g.scale(scale, scale);
  g.drawImage(backdrop(ch, scale), 0, 0, VIEW_W, VIEW_H);
  const lamps = lampSpots(w, ch === 3 ? 3 : 2);
  // vertical lift guide rails behind everything
  for (const p of w.platforms) {
    if (p.ax !== p.bx) continue;
    const top = Math.min(p.ay, p.by) - 46;
    const bot = Math.max(p.ay, p.by) + PLATFORM_H;
    for (const gx of [p.ax - 3, p.ax + p.w + 1]) {
      g.fillStyle = 'rgba(10,12,14,0.55)';
      g.fillRect(gx, top, 3, bot - top);
      g.fillStyle = 'rgba(150,160,170,0.25)';
      g.fillRect(gx, top, 1, bot - top);
    }
  }
  const solid = (x: number, y: number) => x < 0 || x >= COLS || y >= ROWS ? true : y < 0 ? false : isWall(w, x, y);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (!solid(tx, ty)) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      if (style.kind === 'brick') brickTile(g, x, y, tx, ty, false);
      else if (style.kind === 'terracotta') brickTile(g, x, y, tx, ty, true);
      else ironTile(g, x, y, tx, ty, style.kind === 'copper');
      // depth: tiles buried in the wall sit darker
      const open = !solid(tx - 1, ty) || !solid(tx + 1, ty) || !solid(tx, ty - 1) || !solid(tx, ty + 1);
      if (!open) {
        g.fillStyle = 'rgba(6,8,10,0.32)';
        g.fillRect(x, y, TILE, TILE);
      }
    }
  }
  // greenhouse chapter: white-painted iron edging on top of brick runs
  // ink edges and shadows where solid meets air
  g.lineCap = 'square';
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (!solid(tx, ty)) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      g.strokeStyle = INK;
      if (!solid(tx, ty - 1)) {
        if (ch === 2) {
          g.fillStyle = '#d8dcd4';
          g.fillRect(x, y, TILE, 4);
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(x, y + 4, TILE, 1.5);
        } else if (ch === 3) {
          g.fillStyle = PAL.copper;
          g.fillRect(x, y, TILE, 3);
        }
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + TILE, y);
        g.stroke();
      }
      if (!solid(tx, ty + 1)) {
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(x, y + TILE);
        g.lineTo(x + TILE, y + TILE);
        g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x, y + TILE, TILE, 5);
      }
      if (!solid(tx - 1, ty)) {
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + TILE);
        g.stroke();
      }
      if (!solid(tx + 1, ty)) {
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(x + TILE, y);
        g.lineTo(x + TILE, y + TILE);
        g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(x + TILE, y, 4, TILE);
      }
    }
  }
  for (let ty = 1; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (w.tileAt(tx, ty) !== '#' || solid(tx, ty - 1) || w.tileAt(tx, ty - 1) === '-') continue;
      topGrowth(g, tx * TILE, ty * TILE, tx, ty, style.moss);
    }
  }
  // thin ledges
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      if (w.tileAt(x, y) !== '-') {
        x++;
        continue;
      }
      const x0 = x;
      while (x < COLS && w.tileAt(x, y) === '-') x++;
      ledge(g, x0 * TILE, x * TILE, y * TILE, ch);
    }
  }
  // hanging ivy under some ledges, cobwebs in high corners
  for (let y = 0; y < ROWS - 1; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!isWall(w, x, y) || solid(x, y + 1) || w.tileAt(x, y + 1) === '-' || hash(x, y, 6) < 0.8) continue;
      const vx = x * TILE + 6 + hash(x, y, 8) * 20;
      const len = 10 + hash(x, y, 7) * 26;
      g.strokeStyle = '#1c2a1c';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(vx, (y + 1) * TILE);
      g.quadraticCurveTo(vx + 4, (y + 1) * TILE + len / 2, vx - 1, (y + 1) * TILE + len);
      g.stroke();
      const r = rng(x * 31 + y);
      for (let k = 4; k < len; k += 6) {
        g.fillStyle = r() < 0.5 ? '#3f6a34' : '#5a8a3a';
        g.beginPath();
        g.ellipse(vx + (r() - 0.5) * 6, (y + 1) * TILE + k, 2.8, 1.6, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  let webs = 0;
  for (let y = 1; y < 6 && webs < 3; y++) {
    for (let x = 1; x < COLS - 1 && webs < 3; x++) {
      if (solid(x, y) || !solid(x, y - 1)) continue;
      if (solid(x - 1, y) && hash(x, y, 2) < 0.7) {
        cobweb(g, x * TILE, y * TILE, 1);
        webs++;
      } else if (solid(x + 1, y) && hash(x, y, 3) < 0.4) {
        cobweb(g, (x + 1) * TILE, y * TILE, -1);
        webs++;
      }
    }
  }
  // chalk tallies on a wall tile and a dropped wrench on a floor
  const R = rng(900 + levelIndex);
  let chalk = 0;
  for (let i = 0; i < 400 && chalk < 1; i++) {
    const tx = 1 + Math.floor(R() * (COLS - 2));
    const ty = 1 + Math.floor(R() * (ROWS - 3));
    if (!solid(tx, ty) || (solid(tx + 1, ty) && solid(tx - 1, ty))) continue;
    const x = tx * TILE + 6;
    const y = ty * TILE + 8;
    g.strokeStyle = 'rgba(235,235,225,0.5)';
    g.lineWidth = 1.3;
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x + k * 4, y);
      g.lineTo(x + 1 + k * 4, y + 14);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x - 3, y + 11);
    g.lineTo(x + 17, y + 3);
    g.stroke();
    chalk++;
  }
  for (let i = 0; i < 400; i++) {
    const tx = 2 + Math.floor(R() * (COLS - 4));
    const ty = 2 + Math.floor(R() * (ROWS - 2));
    if (w.tileAt(tx, ty) !== '#' || w.tileAt(tx, ty - 1) !== '.') continue;
    g.save();
    g.translate(tx * TILE + 16, ty * TILE - 2.5);
    g.rotate(-0.15);
    g.fillStyle = '#8a949a';
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(-8, -1.6, 15, 3.2, 1.5);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(9, 0, 3.2, 0.7, 5.6);
    g.fill();
    g.stroke();
    g.restore();
    break;
  }
  // the greenhouse has terracotta pots on its ledges
  if (ch === 2) {
    let pots = 0;
    for (let i = 0; i < 300 && pots < 3; i++) {
      const tx = 1 + Math.floor(R() * (COLS - 2));
      const ty = 2 + Math.floor(R() * (ROWS - 3));
      if (w.tileAt(tx, ty) !== '#' || w.tileAt(tx, ty - 1) !== '.' || w.tileAt(tx, ty - 2) !== '.') continue;
      const x = tx * TILE + 16;
      const y = ty * TILE;
      const pot = new Path2D();
      pot.moveTo(x - 7, y - 12);
      pot.lineTo(x + 7, y - 12);
      pot.lineTo(x + 5, y);
      pot.lineTo(x - 5, y);
      pot.closePath();
      painted(g, pot, '#d08050', '#7a3a1e', x - 7, y - 12, x + 7, y);
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.stroke(pot);
      g.fillStyle = '#c87a4a';
      g.fillRect(x - 8, y - 14, 16, 3);
      g.strokeRect(x - 8, y - 14, 16, 3);
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = '#3f7a2a';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y - 14);
        g.quadraticCurveTo(x + (k - 1) * 6, y - 20, x + (k - 1) * 9, y - 24);
        g.stroke();
      }
      pots++;
    }
  }
  // the night-shift note on level 1
  if (levelIndex === 0) {
    const spot = findEmpty(w, 4, 3, 2, 5) ?? findEmpty(w, 4, 3, 2);
    if (spot) {
      g.save();
      g.translate(spot.x * TILE + 8, spot.y * TILE + 10);
      g.rotate(-0.05);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(3, 4, 104, 66);
      const paper = new Path2D();
      paper.moveTo(0, 0);
      paper.lineTo(104, 0);
      paper.lineTo(104, 58);
      paper.lineTo(96, 66);
      paper.lineTo(0, 66);
      paper.closePath();
      painted(g, paper, '#f2eadb', '#d8ccb0', 0, 0, 30, 66);
      speckle(g, paper, 0, 0, 104, 66, '#7a6a50', 60, 3, 1.2, 0.25);
      g.strokeStyle = 'rgba(40,30,20,0.6)';
      g.lineWidth = 1;
      g.stroke(paper);
      g.fillStyle = PAL.enamelRed;
      g.fillRect(0, 0, 104, 12);
      typed(g, 'WORK ORDER 01', 5, 6.5, 8, '#fff');
      typed(g, 'NIGHT SHIFT:', 6, 22, 9);
      typed(g, "DON'T TOUCH", 6, 33, 9);
      typed(g, 'THE BLUE.', 6, 44, 9);
      g.save();
      g.translate(70, 54);
      g.rotate(-0.2);
      g.strokeStyle = 'rgba(184,50,42,0.75)';
      g.lineWidth = 1.2;
      g.strokeRect(-14, -6, 30, 11);
      typed(g, 'OK', 1, 0, 8, 'rgba(184,50,42,0.85)', 'center');
      g.restore();
      rivet(g, 52, 4, 2.6, true, 3);
      g.restore();
    }
  }
  for (const l of lamps) lampFixture(g, l.x, l.y);
  // ------ light layer (drawn additively over the world each frame)
  const [lc, lg] = makeCanvas(VIEW_W * scale, VIEW_H * scale);
  lg.scale(scale, scale);
  lg.globalCompositeOperation = 'lighter';
  for (const l of lamps) {
    const top = l.y + 22;
    const bot = l.floor + 4;
    const spread = Math.min(110, (bot - top) * 0.42);
    const cone = new Path2D();
    cone.moveTo(l.x - 10, top);
    cone.lineTo(l.x + 10, top);
    cone.lineTo(l.x + spread, bot);
    cone.lineTo(l.x - spread, bot);
    cone.closePath();
    const cg = lg.createLinearGradient(0, top, 0, bot);
    cg.addColorStop(0, 'rgba(255,198,90,0.24)');
    cg.addColorStop(1, 'rgba(255,198,90,0.05)');
    lg.fillStyle = cg;
    lg.fill(cone);
    const pool = lg.createRadialGradient(l.x, bot - 4, 2, l.x, bot - 4, spread * 1.1);
    pool.addColorStop(0, 'rgba(255,190,90,0.22)');
    pool.addColorStop(1, 'rgba(255,190,90,0)');
    lg.fillStyle = pool;
    lg.fillRect(l.x - spread * 1.2, bot - spread, spread * 2.4, spread * 1.3);
    const hot = lg.createRadialGradient(l.x, top, 1, l.x, top, 40);
    hot.addColorStop(0, 'rgba(255,220,140,0.6)');
    hot.addColorStop(1, 'rgba(255,198,90,0)');
    lg.fillStyle = hot;
    lg.fillRect(l.x - 40, top - 40, 80, 80);
  }
  // live-wire pools glow cyan onto the tiles above them
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      if (w.tileAt(x, y) !== 'E') {
        x++;
        continue;
      }
      const x0 = x;
      while (x < COLS && w.tileAt(x, y) === 'E') x++;
      const cx = ((x0 + x) / 2) * TILE;
      const r = (x - x0) * TILE * 0.5 + 60;
      const gg = lg.createRadialGradient(cx, y * TILE + 4, 4, cx, y * TILE + 4, r);
      gg.addColorStop(0, 'rgba(57,208,255,0.32)');
      gg.addColorStop(1, 'rgba(57,208,255,0)');
      lg.fillStyle = gg;
      lg.fillRect(cx - r, y * TILE + 4 - r, r * 2, r + 14);
    }
  }
  if (ch === 3) {
    const gg = lg.createLinearGradient(0, VIEW_H * 0.5, 0, VIEW_H);
    gg.addColorStop(0, 'rgba(255,140,60,0)');
    gg.addColorStop(1, 'rgba(255,140,60,0.06)');
    lg.fillStyle = gg;
    lg.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  return { base: c, light: lc, lamps };
}

// ---------------------------------------------------------------- hazards

export function drawHazards(ctx: Ctx, w: World, t: number): void {
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      const tile = w.tileAt(x, y);
      if (tile !== 'E' && tile !== 'T' && tile !== 'X') {
        x++;
        continue;
      }
      const x0 = x;
      while (x < COLS && w.tileAt(x, y) === tile) x++;
      drawHazardRun(ctx, tile, x0 * TILE, x * TILE, y * TILE, t);
    }
  }
}

/** One hazard run from x0 to x1 with its surface at row top y (also used by the How to Play board). */
export function drawHazardRun(ctx: Ctx, tile: string, x0: number, x1: number, y: number, t: number): void {
  if (tile === 'E') liveWire(ctx, x0, x1, y, t);
  else if (tile === 'T') thorns(ctx, x0, x1, y, t);
  else tar(ctx, x0, x1, y, t);
}

function basinPath(x0: number, x1: number, y: number, top: (x: number) => number): Path2D {
  const p = new Path2D();
  p.moveTo(x0, top(x0));
  for (let x = x0; x <= x1; x += 4) p.lineTo(x, top(x));
  p.lineTo(x1, top(x1));
  p.lineTo(x1, y + 18);
  p.quadraticCurveTo(x1, y + 22, x1 - 4, y + 22);
  p.lineTo(x0 + 4, y + 22);
  p.quadraticCurveTo(x0, y + 22, x0, y + 18);
  p.closePath();
  return p;
}

function liveWire(ctx: Ctx, x0: number, x1: number, y: number, t: number): void {
  ctx.fillStyle = '#20282a';
  ctx.fillRect(x0, y, x1 - x0, 8);
  const pool = basinPath(x0, x1, y, (x) => y + 5 + Math.sin(x * 0.3 + t * 3) * 1.2);
  painted(ctx, pool, '#8aeaff', '#1060a0', x0, y + 4, x0, y + 22);
  ctx.save();
  ctx.clip(pool);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = x0 + 4; x < x1; x += 22) ctx.fillRect(x + Math.sin(t * 2 + x) * 3, y + 8, 9, 1.4);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(pool);
  // crackling sparks, redrawn every 3 frames
  const frame = Math.floor(t * 20);
  const r = rng(frame * 131 + x0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const n = Math.max(2, Math.round((x1 - x0) / 28));
  for (let k = 0; k < n; k++) {
    ctx.strokeStyle = k % 2 ? PAL.spark : '#d8f8ff';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    let px = x0 + 6 + r() * (x1 - x0 - 12);
    let py = y + 6 + r() * 8;
    ctx.moveTo(px, py);
    for (let i = 0; i < 4; i++) {
      px += (r() - 0.5) * 12;
      py += (r() - 0.65) * 8;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function thorns(ctx: Ctx, x0: number, x1: number, y: number, t: number): void {
  ctx.fillStyle = '#2a1a30';
  ctx.fillRect(x0, y, x1 - x0, 20);
  const r = rng(x0 * 7 + y);
  const canes = Math.round((x1 - x0) / 7);
  ctx.lineCap = 'round';
  for (let i = 0; i < canes; i++) {
    const bx = x0 + 3 + r() * (x1 - x0 - 6);
    const by = y + 10 + r() * 10;
    const sway = Math.sin(t * 1.6 + bx * 0.1) * 1.4;
    const cx = bx + (r() - 0.5) * 22;
    const cy = by - 10 - r() * 10;
    const ex = bx + (r() - 0.5) * 18 + sway;
    const ey = by - 4 - r() * 8;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(bx, by + 6);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = r() < 0.5 ? PAL.bramble : '#5a2a7a';
    ctx.lineWidth = 1.9;
    ctx.stroke();
    // pale thorns along the cane
    for (let k = 1; k < 4; k++) {
      const s = k / 4;
      const u = 1 - s;
      const tx = u * u * bx + 2 * u * s * cx + s * s * ex;
      const ty = u * u * (by + 6) + 2 * u * s * cy + s * s * ey;
      const a = r() * Math.PI * 2;
      ctx.fillStyle = PAL.thorn;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a + 1.5) * 1.6, ty + Math.sin(a + 1.5) * 1.6);
      ctx.lineTo(tx + Math.cos(a) * 5, ty + Math.sin(a) * 5);
      ctx.lineTo(tx + Math.cos(a - 1.5) * 1.6, ty + Math.sin(a - 1.5) * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  for (let i = 0; i < Math.max(1, Math.round((x1 - x0) / 48)); i++) {
    ctx.fillStyle = r() < 0.5 ? '#7a5a3a' : '#8a6a2a';
    ctx.strokeStyle = 'rgba(20,10,0,0.6)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(x0 + r() * (x1 - x0), y + 2 + r() * 10, 4, 1.8, r() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function tar(ctx: Ctx, x0: number, x1: number, y: number, t: number): void {
  const pool = basinPath(x0, x1, y, (x) => y + 4 + Math.sin(x * 0.12 + t * 1.2) * 0.9);
  painted(ctx, pool, '#2a1a34', PAL.tar, x0, y + 3, x0, y + 22);
  ctx.save();
  ctx.clip(pool);
  const sh = ctx.createLinearGradient(x0, y, x1, y);
  const ph = (t * 0.15) % 1;
  sh.addColorStop(Math.max(0, ph - 0.15), 'rgba(106,90,122,0)');
  sh.addColorStop(ph, 'rgba(106,90,122,0.55)');
  sh.addColorStop(Math.min(1, ph + 0.15), 'rgba(106,90,122,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(x0, y + 4, x1 - x0, 4);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(pool);
  for (let x = x0; x < x1; x += TILE) {
    const ph2 = (t * 0.45 + hash(x, y, 9)) % 1;
    if (ph2 > 0.6) continue;
    const r = 1.2 + ph2 * 6;
    const bx = x + 8 + hash(x, y, 7) * 16;
    const b = new Path2D();
    b.arc(bx, y + 5, r, Math.PI, 0);
    b.closePath();
    painted(ctx, b, '#4a3a5a', '#1a1024', bx, y + 5 - r, bx, y + 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke(b);
    ctx.fillStyle = 'rgba(200,180,220,0.6)';
    ctx.fillRect(bx - r * 0.45, y + 5 - r * 0.7, Math.max(0.8, r * 0.25), Math.max(0.8, r * 0.2));
  }
}

// ---------------------------------------------------------------- doors home

/** Volt's transformer cabinet and Moss's arched greenhouse door; lit 0..1 glows while occupied. */
export function drawExit(ctx: Ctx, who: Who, x: number, y: number, lit: number, t: number): void {
  const w = TILE + 6;
  const h = TILE * 2 + 2;
  const bx = x - 3;
  const by = y - 2;
  if (who === 'volt') {
    plate(ctx, bx, by, w, h, { base: '#46525c', seed: 11, m: 4, line: 2, rust: 2 });
    // cooling fins
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < 4; i++) ctx.fillRect(bx + 5, by + 40 + i * 5, w - 10, 2);
    // warning plate with a lightning bolt
    const wp = new Path2D();
    wp.roundRect(bx + 8, by + 8, w - 16, 12, 1.5);
    ctx.fillStyle = PAL.cream;
    ctx.fill(wp);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke(wp);
    ctx.fillStyle = PAL.enamelRed;
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + 9.5);
    ctx.lineTo(bx + w / 2 + 6, by + 18.5);
    ctx.lineTo(bx + w / 2 - 6, by + 18.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.spark;
    ctx.fill(boltSmall(bx + w / 2, by + 15, 6.5));
    // the glowing slot
    const slot = new Path2D();
    slot.roundRect(bx + w / 2 - 4, by + 24, 8, 14, 2);
    painted(ctx, slot, lit > 0.3 ? '#eaffff' : '#7ae4ff', '#1a5a8a', bx, by + 24, bx, by + 38);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke(slot);
    glow(ctx, bx + w / 2, by + 31, 22 + lit * 26 + Math.sin(t * 5) * 2, PAL.live, 0.35 + lit * 0.45);
  } else {
    const p = new Path2D();
    p.moveTo(bx, by + h);
    p.lineTo(bx, by + 14);
    p.quadraticCurveTo(bx + w / 2, by - 8, bx + w, by + 14);
    p.lineTo(bx + w, by + h);
    p.closePath();
    painted(ctx, p, '#e0ece0', '#7a9a8a', bx, by, bx + w, by + h);
    ctx.save();
    ctx.clip(p);
    const glass = ctx.createLinearGradient(0, by, 0, by + h);
    glass.addColorStop(0, lit > 0.3 ? 'rgba(220,255,180,0.9)' : 'rgba(60,90,80,0.85)');
    glass.addColorStop(1, lit > 0.3 ? 'rgba(140,220,110,0.9)' : 'rgba(30,50,40,0.9)');
    ctx.fillStyle = glass;
    ctx.fillRect(bx + 4, by + 4, w - 8, h - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(bx + 6, by + h - 8);
    ctx.lineTo(bx + 12, by + h - 8);
    ctx.lineTo(bx + 26, by + 16);
    ctx.lineTo(bx + 20, by + 16);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#d8dcd4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + 3);
    ctx.lineTo(bx + w / 2, by + h);
    ctx.moveTo(bx + 2, by + 30);
    ctx.lineTo(bx + w - 2, by + 30);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke(p);
    ctx.fillStyle = PAL.brass;
    ctx.beginPath();
    ctx.arc(bx + w / 2 + 5, by + 44, 2, 0, Math.PI * 2);
    ctx.fill();
    const r = rng(17);
    for (let i = 0; i < 20; i++) {
      const side = r() < 0.55;
      const px = side ? bx + r() * 7 : bx + w - r() * 9;
      const py = by + 8 + r() * (h - 10) * (side ? 1 : 0.6) + (side ? 0 : (h - 10) * 0.4);
      ctx.fillStyle = r() < 0.5 ? PAL.leafDark : PAL.leaf;
      ctx.beginPath();
      ctx.ellipse(px, py, 3.4, 2, r() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
    glow(ctx, bx + w / 2, by + h / 2, 26 + lit * 28 + Math.sin(t * 4) * 2, '#8cff78', 0.18 + lit * 0.5);
  }
}

function boltSmall(cx: number, cy: number, h: number): Path2D {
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

// ---------------------------------------------------------------- gems and mechanisms

export function drawGem(ctx: Ctx, who: Who, x: number, y: number, t: number): void {
  const bob = Math.sin(t * 3 + x * 0.05) * 2.5;
  const yy = y + bob;
  glow(ctx, x, yy, 18 + Math.sin(t * 5 + x) * 2, who === 'volt' ? '#ffe878' : '#a8ff78', 0.5);
  ctx.save();
  ctx.translate(x, yy);
  ctx.rotate(Math.sin(t * 2.2 + x) * 0.15);
  gemIcon(ctx, who, 0, 0, 20);
  ctx.restore();
  if (Math.sin(t * 3.3 + x * 1.7) > 0.93) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 5, yy - 12);
    ctx.lineTo(x + 5, yy - 4);
    ctx.moveTo(x + 1, yy - 8);
    ctx.lineTo(x + 9, yy - 8);
    ctx.stroke();
    ctx.restore();
  }
}

/** A knife switch on a porcelain base: the copper blade drops into the jaw when on. */
export function drawLever(ctx: Ctx, x: number, y: number, ch: number, on: boolean, flip: number): void {
  const cx = x * TILE + TILE / 2;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const slab = new Path2D();
  slab.roundRect(cx - 14, base - 7, 28, 7, 2);
  painted(ctx, slab, '#f0ead8', '#a8a090', cx - 14, base - 7, cx - 14, base);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(slab);
  // jaw on the right, hinge on the left
  const jaw = new Path2D();
  jaw.rect(cx + 7, base - 15, 5, 8);
  painted(ctx, jaw, '#e0a060', '#8a4a22', cx + 7, base - 15, cx + 12, base - 7);
  ctx.stroke(jaw);
  const hinge = new Path2D();
  hinge.rect(cx - 12, base - 15, 5, 8);
  painted(ctx, hinge, '#e0a060', '#8a4a22', cx - 12, base - 15, cx - 7, base - 7);
  ctx.stroke(hinge);
  const ang = on ? -0.12 : -1.25 + flip * 0.3;
  ctx.save();
  ctx.translate(cx - 9.5, base - 12);
  ctx.rotate(ang);
  ctx.fillStyle = INK;
  ctx.fillRect(-1, -2.2, 22, 4.4);
  const blade = ctx.createLinearGradient(0, -2, 0, 2);
  blade.addColorStop(0, '#f0b070');
  blade.addColorStop(1, '#9a5424');
  ctx.fillStyle = blade;
  ctx.fillRect(0, -1.4, 20, 2.8);
  const grip = new Path2D();
  grip.roundRect(18, -3.5, 9, 7, 2);
  painted(ctx, grip, lerpc(col, '#ffffff', 0.3), lerpc(col, '#000000', 0.35), 18, -3.5, 18, 3.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(grip);
  ctx.restore();
  rivet(ctx, cx - 9.5, base - 12, 1.6);
  lamp(ctx, cx, base - 3.5, 2.2, col, on, '#4a4a40');
  if (on && Math.random() < 0.08) glow(ctx, cx + 9, base - 12, 8, PAL.live, 0.5);
}

/** A brass floor pressure plate with an enamel inset in its signal colour. */
export function drawPlate(ctx: Ctx, x: number, y: number, ch: number, down: boolean): void {
  const px = x * TILE;
  const base = (y + 1) * TILE;
  const col = channelColor(ch);
  const h = down ? 2.5 : 6;
  const cap = new Path2D();
  cap.roundRect(px + 4, base - h - 3, TILE - 8, h + 3, 2);
  painted(ctx, cap, '#f0d080', '#8a6420', px, base - h - 3, px, base);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke(cap);
  ctx.fillStyle = col;
  ctx.fillRect(px + 9, base - h - 1.5, TILE - 18, 2);
  ctx.fillStyle = 'rgba(255,255,230,0.6)';
  ctx.fillRect(px + 6, base - h - 2, 3, 1);
  rivet(ctx, px + 7, base - h / 2 - 1.5, 1.1);
  rivet(ctx, px + TILE - 7, base - h / 2 - 1.5, 1.1);
  if (down) glow(ctx, px + TILE / 2, base - 3, 14, col, 0.35);
}

/** A rolling iron shutter that slides up into the ceiling, with signal lamps on its head. */
export function drawDoor(ctx: Ctx, d: Door, active: boolean): void {
  if (d.h < 1) return;
  const col = channelColor(d.ch[0]);
  const off = d.fullH - d.h;
  const top = d.y - off;
  ctx.save();
  ctx.beginPath();
  ctx.rect(d.x - 4, d.y - 2, d.w + 8, d.h + 2);
  ctx.clip();
  const body = new Path2D();
  body.rect(d.x + 2, top, d.w - 4, d.fullH);
  painted(ctx, body, '#7a868e', '#3a4248', d.x, top, d.x + d.w, top);
  ctx.save();
  ctx.clip(body);
  for (let yy = top + 4; yy < top + d.fullH; yy += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(d.x + 2, yy, d.w - 4, 1.6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(d.x + 2, yy + 1.6, d.w - 4, 1);
  }
  const foot = top + d.fullH - 10;
  ctx.fillStyle = col;
  ctx.fillRect(d.x, foot, d.w, 10);
  ctx.fillStyle = INK;
  for (let i = -1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(d.x + i * 10, foot + 10);
    ctx.lineTo(d.x + 6 + i * 10, foot);
    ctx.lineTo(d.x + 10 + i * 10, foot);
    ctx.lineTo(d.x + 4 + i * 10, foot + 10);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(body);
  const lamps = d.ch.length > 1 ? d.ch : [d.ch[0]];
  lamps.forEach((c, i) => lamp(ctx, d.x + d.w / 2 + (lamps.length > 1 ? (i - 0.5) * 11 : 0), top + 10, 4, channelColor(c), active));
  if (d.invert) {
    const cy = top + d.fullH / 2;
    ctx.fillStyle = PAL.cream;
    ctx.beginPath();
    ctx.arc(d.x + d.w / 2, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.strokeStyle = PAL.enamelRed;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(d.x + d.w / 2 - 4, cy + 4);
    ctx.lineTo(d.x + d.w / 2 + 4, cy - 4);
    ctx.stroke();
  }
  ctx.restore();
}

const anchors = new WeakMap<Platform, { ceil: number; rail: boolean }>();

/** Where a lift's chains meet the ceiling, found once per lift by scanning up its track. */
function liftAnchor(w: World, p: Platform): { ceil: number; rail: boolean } {
  const hit = anchors.get(p);
  if (hit) return hit;
  const x0 = Math.floor(Math.min(p.ax, p.bx) / TILE);
  const x1 = Math.floor((Math.max(p.ax, p.bx) + p.w - 1) / TILE);
  let row = Math.floor(Math.min(p.ay, p.by) / TILE) - 1;
  while (row > 0) {
    let any = false;
    for (let x = x0; x <= x1; x++) if (isWall(w, x, row)) any = true;
    if (any) break;
    row--;
  }
  const out = { ceil: (row + 1) * TILE, rail: p.ax !== p.bx };
  anchors.set(p, out);
  return out;
}

/** Rails for gliding lifts (drawn before the world props). */
export function drawTrack(ctx: Ctx, w: World, p: Platform): void {
  const a = liftAnchor(w, p);
  if (!a.rail) return;
  const xa = Math.min(p.ax, p.bx) - 6;
  const xb = Math.max(p.ax, p.bx) + p.w + 6;
  const y = a.ceil;
  const rail = new Path2D();
  rail.rect(xa, y, xb - xa, 7);
  painted(ctx, rail, '#7a868e', '#2e363c', 0, y, 0, y + 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(rail);
  for (let x = xa + 8; x < xb; x += 40) rivet(ctx, x, y + 3.5, 1.4);
}

/** An iron cage lift hanging on chains from a pulley (or a trolley on a rail). */
export function drawPlatform(ctx: Ctx, w: World, p: Platform, x: number, y: number): void {
  const a = liftAnchor(w, p);
  const col = channelColor(p.ch);
  const frameTop = Math.max(a.ceil + 10, y - 44);
  const cx = x + p.w / 2;
  // chains from the yoke to the ceiling
  if (frameTop > a.ceil + 2) {
    chain(ctx, cx - 8, a.ceil + (a.rail ? 7 : 6), cx - 8, frameTop, 8, 0.8);
    chain(ctx, cx + 8, a.ceil + (a.rail ? 7 : 6), cx + 8, frameTop, 8, 0.8);
  }
  const pul = a.ceil + (a.rail ? 7 : 4);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, pul, 7, 0, Math.PI * 2);
  ctx.fill();
  const pg = ctx.createRadialGradient(cx - 2, pul - 2, 0.5, cx, pul, 6);
  pg.addColorStop(0, '#c8d0d4');
  pg.addColorStop(1, '#4a545c');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(cx, pul, 5.5, 0, Math.PI * 2);
  ctx.fill();
  rivet(ctx, cx, pul, 1.6);
  // side rods and yoke
  ctx.lineCap = 'round';
  for (const rx of [x + 3, x + p.w - 3]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(rx, frameTop);
    ctx.stroke();
    ctx.strokeStyle = '#7a868e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const yoke = new Path2D();
  yoke.rect(x + 1, frameTop - 3, p.w - 2, 6);
  painted(ctx, yoke, '#8a949a', '#3a4248', 0, frameTop - 3, 0, frameTop + 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke(yoke);
  // floor slab with hazard stripes
  const slab = new Path2D();
  slab.rect(x, y, p.w, PLATFORM_H);
  painted(ctx, slab, '#8a949a', '#3a4248', x, y, x, y + PLATFORM_H);
  ctx.save();
  ctx.clip(slab);
  ctx.fillStyle = '#e0a81e';
  for (let sx = x - 10; sx < x + p.w; sx += 10) {
    ctx.beginPath();
    ctx.moveTo(sx, y + PLATFORM_H);
    ctx.lineTo(sx + 5, y + PLATFORM_H);
    ctx.lineTo(sx + 10, y + 9);
    ctx.lineTo(sx + 5, y + 9);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(x, y + 1, p.w, 1);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(slab);
  for (let rx = x + 7; rx < x + p.w - 4; rx += 14) rivet(ctx, rx, y + 4.5, 1.4);
  if (p.ch !== null) lamp(ctx, cx, frameTop, 3, col, p.moving);
}

/** A wooden crate stencilled FRAGILE / THIS SIDE UP; odd crates are stored upside down. */
export function drawCrate(ctx: Ctx, c: Crate, x: number, y: number): void {
  const s = c.w;
  const body = new Path2D();
  body.rect(x, y, s, s);
  painted(ctx, body, '#c8904a', '#7a4a22', x, y, x + s, y + s);
  ctx.save();
  ctx.clip(body);
  ctx.strokeStyle = 'rgba(60,30,10,0.55)';
  ctx.lineWidth = 1;
  for (const yy of [y + s / 3, y + (s * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + s, yy);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  if (c.id % 2) ctx.rotate(Math.PI);
  ctx.fillStyle = 'rgba(40,20,8,0.75)';
  ctx.font = '900 5.5px "Arial Black","Arial",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRAGILE', 0, -6);
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(4, 3);
  ctx.lineTo(1.5, 3);
  ctx.lineTo(1.5, 8);
  ctx.lineTo(-1.5, 8);
  ctx.lineTo(-1.5, 3);
  ctx.lineTo(-4, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(body);
  ctx.strokeStyle = '#5a3418';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
  ctx.strokeStyle = 'rgba(230,180,120,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3.5, y + 3.5, s - 7, s - 7);
  for (const [ox, oy] of [[4, 4], [s - 4, 4], [4, s - 4], [s - 4, s - 4]]) {
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(x + ox - 1, y + oy - 1, 2, 2);
  }
}

