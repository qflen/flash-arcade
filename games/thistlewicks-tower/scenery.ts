/** Outdoor scenes: the title (Lowmarsh at dusk under the tower) and the ending (the roof at sunrise). */
import { BRASS, CREAM, INK, ball, cloud, ellipsePath, eyes, flat, inked, mix, poly, rng, shadowOf, sky, slab, wobblyRect } from './flash-art';
import { cached, gear } from './art';

const W = 960;
const H = 600;

/** A row of Lowmarsh houses: pointy roofs, chimneys and flat lit windows. */
function rooftops(g: CanvasRenderingContext2D, baseY: number, seed: number, walls: string[], roofs: string[], line: number, minH: number, maxH: number, lit = 0.5): void {
  const r = rng(seed);
  let x = -20;
  while (x < W + 20) {
    const w = 70 + r() * 60;
    const h = minH + r() * (maxH - minH);
    const top = baseY - h;
    const wallC = walls[Math.floor(r() * walls.length)];
    const roofC = roofs[Math.floor(r() * roofs.length)];
    const roofH = 34 + r() * 30;
    if (r() < 0.5) slab(g, x + w * 0.62, top - roofH - 4, 16, roofH, shadowOf(wallC, 0.15), { r: 2, line, shade: 0.2 });
    const body = wobblyRect(x, top, w, h + 40, 3, 1, Math.floor(x));
    inked(g, body, wallC, { b: { x, y: top, w, h }, ink: line ? INK : mix(wallC, INK, 0.3), line: line || 0.01, shade: line ? 0.12 : 0, gloss: false });
    const roof = poly([x - 8, top + 2, x + w / 2, top - roofH, x + w + 8, top + 2]);
    inked(g, roof, roofC, { b: { x: x - 8, y: top - roofH, w: w + 16, h: roofH }, ink: line ? INK : mix(roofC, INK, 0.3), line: line || 0.01, shade: line ? 0.18 : 0, gloss: false });
    const cols = Math.max(1, Math.floor(w / 36));
    for (let c = 0; c < cols; c++) {
      for (let row = 0; row < 2; row++) {
        const wx = x + (w / cols) * (c + 0.5) - 8;
        const wy = top + 16 + row * 40;
        if (wy + 22 > baseY) continue;
        const on = r() < lit;
        flat(g, wobblyRect(wx, wy, 16, 22, 4, 0.5, c + row), on ? '#ffe36b' : shadowOf(wallC, 0.35), line ? 2.5 : 0);
      }
    }
    x += w + 4 + r() * 10;
  }
}

/** The cobbled street. */
function cobbles(g: CanvasRenderingContext2D, y: number, h: number): void {
  g.fillStyle = '#d9a36a';
  g.fillRect(0, y, W, h);
  const r = rng(77);
  for (let row = 0; row < 3; row++) {
    for (let x = -20 + (row % 2) * 24; x < W + 20; x += 48) {
      const cx = x + r() * 6, cy = y + 14 + row * 18;
      flat(g, ellipsePath(cx, cy, 20, 7), shadowOf('#d9a36a', 0.12), 2.5, mix('#d9a36a', INK, 0.55));
    }
  }
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(W, y);
  g.stroke();
}

let titleSky: HTMLCanvasElement | null = null;
let titleFront: HTMLCanvasElement | null = null;

export function titleSkyLayer(): HTMLCanvasElement {
  titleSky ??= cached(W, H, (g) => {
    sky(g, W, H, '#8e7cff', '#ffcf9e');
  });
  return titleSky;
}

/** Moon, clouds, the far town and the near street (everything that never moves). */
export function titleFrontLayer(): HTMLCanvasElement {
  titleFront ??= cached(W, H, (g) => {
    cloud(g, 250, 120, 44, { seed: 3, ink: '#8e7cd8' });
    cloud(g, 800, 150, 36, { seed: 8, ink: '#8e7cd8' });
    rooftops(g, 520, 5, ['#c6b4ff', '#b7a3fa'], ['#a58cf0', '#9d87f5'], 0, 70, 140, 0.3);
    rooftops(g, 560, 12, ['#ffe0b0', '#ffd08a', '#bdf0d6', '#ffc0cf'], ['#ff6b3d', '#e2553a', '#4fc3ff', '#7bd23a'], 3.5, 40, 90, 0.7);
    cobbles(g, 556, 44);
    clockTowerStatic(g);
  });
  return titleFront;
}

const TOWER = { x: 100, baseY: 560, w: 130, top: 196 };

/** Odo's clock tower, the parts that never move: stone, windows, tiled cone roof, clock rim. */
function clockTowerStatic(g: CanvasRenderingContext2D): void {
  const { x, baseY, w, top } = TOWER;
  const stone = '#f0d9a8';
  const body = poly([x - w / 2, baseY, x - w / 2 + 8, top, x + w / 2 - 8, top, x + w / 2, baseY]);
  inked(g, body, stone, { b: { x: x - w / 2, y: top, w, h: baseY - top }, ink: INK, line: 5, shade: 0.14, gloss: false });
  g.save();
  g.clip(body);
  const r = rng(4);
  for (let y = top + 22; y < baseY; y += 26) {
    for (let k = 0; k < 2; k++) {
      const bx = x - w / 2 + 6 + r() * (w - 40);
      flat(g, wobblyRect(bx, y, 28 + r() * 10, 14, 4, 1, y + k), shadowOf(stone, 0.12), 2.5);
    }
  }
  g.restore();
  // windows
  for (const [wx, wy] of [[x - 30, 360], [x + 14, 440]]) flat(g, wobblyRect(wx, wy, 18, 30, 9, 1, wx), '#ffe36b', 3);
  // balcony band
  slab(g, x - w / 2 - 12, top - 8, w + 24, 22, '#ff6b3d', { r: 4, line: 4, shade: 0.2 });
  // cone roof
  const cone = poly([x - w / 2 - 6, top - 6, x, top - 150, x + w / 2 + 6, top - 6]);
  inked(g, cone, '#ff6b3d', { b: { x: x - w / 2, y: top - 150, w, h: 150 }, ink: INK, line: 5, shade: 0.16, gloss: false });
  g.save();
  g.clip(cone);
  g.strokeStyle = shadowOf('#ff6b3d', 0.3);
  g.lineWidth = 3;
  for (let y = top - 120; y < top; y += 22) {
    g.beginPath();
    for (let xx = x - 80; xx < x + 80; xx += 16) {
      g.moveTo(xx, y);
      g.arc(xx + 8, y, 8, Math.PI, 0, true);
    }
    g.stroke();
  }
  g.restore();
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.stroke(cone);
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, top - 150);
  g.lineTo(x, top - 186);
  g.stroke();
  const cy = top + 66;
  ball(g, x, cy, 52, 52, BRASS, { line: 5, shade: 0.12 });
  flat(g, ellipsePath(x, cy, 42, 42), CREAM, 4);
}

/** The tower's moving parts: weathervane, the clock face's eyes and moustache hands, a turning gear. */
export function clockTower(g: CanvasRenderingContext2D, t: number, lookX: number, blink: number): void {
  const { x, baseY, w, top } = TOWER;
  // weathervane
  g.lineWidth = 5;
  const vane = Math.sin(t * 0.8) * 0.2;
  g.save();
  g.translate(x, top - 180);
  g.rotate(vane);
  flat(g, poly([-24, 0, 18, -4, 26, 0, 18, 4]), BRASS, 3);
  g.restore();
  ball(g, x, top - 190, 7, 7, BRASS, { line: 3, gloss: false });
  // the clock face, which is also a face
  const cy = top + 66;
  eyes(g, x, cy - 10, 13, { lookX, lookY: 0.3, blink, ink: INK, line: 3 });
  // moustache hands at ten-to-two
  g.save();
  g.lineCap = 'round';
  for (const sx of [-1, 1]) {
    const a = sx < 0 ? Math.PI + 0.45 : -0.45;
    const wig = Math.sin(t * 2) * 0.05 * sx;
    g.lineWidth = 11;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(x, cy + 16);
    g.lineTo(x + Math.cos(a + wig) * 30, cy + 16 + Math.sin(a + wig) * 30);
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = '#7a3e1c';
    g.stroke();
  }
  g.restore();
  ball(g, x, cy + 16, 6, 6, BRASS, { line: 3, gloss: false });
  // a turning gear peeking out of the stone
  gear(g, x + w / 2 - 4, baseY - 70, 30, 9, t * 0.6, BRASS, 4);
}

let wonSky: HTMLCanvasElement | null = null;
let wonFront: HTMLCanvasElement | null = null;

export function wonSkyLayer(): HTMLCanvasElement {
  wonSky ??= cached(W, H, (g) => sky(g, W, H, '#3fb6ff', '#ffe7b3'));
  return wonSky;
}

/** Sunrise over Lowmarsh, seen from the top of the tower. */
export function wonFrontLayer(): HTMLCanvasElement {
  wonFront ??= cached(W, H, (g) => {
    cloud(g, 640, 70, 40, { seed: 4 });
    cloud(g, 880, 130, 32, { seed: 9 });
    rooftops(g, 560, 31, ['#c8e9ff', '#b8e0ff'], ['#9fd2f5', '#a7d8ff'], 0, 50, 120, 0);
    rooftops(g, 600, 17, ['#ffe0b0', '#ffd08a', '#bdf0d6', '#ffc0cf'], ['#ff6b3d', '#e2553a', '#4fc3ff', '#7bd23a'], 3.5, 30, 70, 0);
    // the tower roof Wren stands on: a red tiled ledge with a brass rail
    const roof = poly([-20, 600, -20, 520, 320, 500, 340, 600]);
    inked(g, roof, '#ff6b3d', { b: { x: -20, y: 500, w: 360, h: 100 }, ink: INK, line: 5, shade: 0.16, gloss: false });
    g.save();
    g.clip(roof);
    g.strokeStyle = shadowOf('#ff6b3d', 0.3);
    g.lineWidth = 3;
    for (let y = 530; y < 600; y += 20) {
      g.beginPath();
      for (let xx = -20; xx < 340; xx += 18) { g.moveTo(xx, y); g.arc(xx + 9, y, 9, Math.PI, 0, true); }
      g.stroke();
    }
    g.restore();
  });
  return wonFront;
}

/** A striped hot-air airship drifting south (Odo, waving goodbye from the basket). */
export function airship(g: CanvasRenderingContext2D, x: number, y: number, s: number, t: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(Math.sin(t * 0.9) * 0.04);
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-40, 30); g.lineTo(-18, 70);
  g.moveTo(40, 30); g.lineTo(18, 70);
  g.stroke();
  const env = ellipsePath(0, 0, 80, 40);
  inked(g, env, '#ff9f1c', { b: { x: -80, y: -40, w: 160, h: 80 }, ink: INK, line: 4, shade: 0.16 });
  g.save();
  g.clip(env);
  g.fillStyle = CREAM;
  for (const sx of [-48, 0, 48]) {
    g.beginPath();
    g.ellipse(sx, 0, 10, 42, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.lineWidth = 4;
  g.stroke(env);
  flat(g, poly([70, -6, 100, -24, 100, 24, 70, 6]), '#4fc3ff', 3);
  slab(g, -24, 64, 48, 26, '#c98a4b', { r: 4, line: 3, shade: 0.2 });
  // a tiny Odo: grey puff of hair and round spectacles
  ball(g, 0, 56, 12, 12, '#ffd0a6', { line: 3, gloss: false, shade: 0.1 });
  flat(g, ellipsePath(-10, 50, 7, 6), '#ffffff', 2.5);
  flat(g, ellipsePath(10, 50, 7, 6), '#ffffff', 2.5);
  const wave = Math.sin(t * 7) * 0.5;
  g.save();
  g.translate(18, 62);
  g.rotate(-1 + wave);
  flat(g, ellipsePath(0, -14, 5, 12), '#8a5cff', 2.5);
  g.restore();
  g.restore();
}
