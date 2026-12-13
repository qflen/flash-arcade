import {
  BLUE, CORAL, GOLD, GOLD_DARK, INK, MINT, NAVY, PUFF, PUFF_SHADE, UI_FONT, bevelBar, ellipsePts, inkStroke, makeCanvas, mix,
  noise1, polyPath, rgba, rng, smoothLine, smoothLoop, type Pt,
} from './art';
import { FLOOR, GOAL_BOTTOM, GOAL_DEPTH, H, W, type Side } from './physics';

export { lerp } from './art';

/* ================================================================ weather */

export type Weather = 'sunny' | 'overcast' | 'golden';
export const WEATHERS: Weather[] = ['sunny', 'overcast', 'golden'];

interface Sky {
  top: string;
  bottom: string;
  tint: string;
  tintA: number;
  cloud: string;
  sun: string | null;
}
const SKIES: Record<Weather, Sky> = {
  sunny: { top: '#6ec3f0', bottom: '#d6f0ff', tint: '#ffffff', tintA: 0, cloud: '#ffffff', sun: '#fff6c0' },
  overcast: { top: '#8fa3b6', bottom: '#d9e1e6', tint: '#6c7f92', tintA: 0.22, cloud: '#eef2f4', sun: null },
  golden: { top: '#f19a52', bottom: '#ffe3a6', tint: '#ff9a3c', tintA: 0.2, cloud: '#ffe9c9', sun: '#fff1b0' },
};

export const LAWN_TOP = 434;
const STAND_TOP = 214;

/* ==================================================== background: the sky */

function cloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, seed: number): void {
  const r = rng(seed);
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) blobs.push([x + (i - 2.5) * 22 * s + r() * 8, y - Math.sin((i / 5) * Math.PI) * 14 * s + r() * 6, (16 + r() * 14) * s]);
  g.save();
  g.fillStyle = rgba(mix(col, '#7f9fc0', 0.45), 0.55);
  for (const [bx, by, br] of blobs) {
    g.beginPath();
    g.arc(bx + 3, by + 5, br, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = col;
  for (const [bx, by, br] of blobs) {
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (const [bx, by, br] of blobs.slice(1, 4)) {
    g.beginPath();
    g.arc(bx - br * 0.25, by - br * 0.35, br * 0.45, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function marquee(g: CanvasRenderingContext2D, x: number, w: number, base: number, peak: number, a: string): void {
  const stripes = 7;
  g.save();
  g.lineJoin = 'round';
  const roof = new Path2D();
  roof.moveTo(x, base - 36);
  roof.lineTo(x + w / 2, peak);
  roof.lineTo(x + w, base - 36);
  roof.closePath();
  const wall = new Path2D();
  wall.rect(x + 6, base - 36, w - 12, 40);
  g.fillStyle = '#f4f1e6';
  g.fill(wall);
  g.save();
  g.clip(wall);
  for (let i = 0; i < stripes * 2; i += 2) {
    g.fillStyle = a;
    g.fillRect(x + 6 + (i * (w - 12)) / (stripes * 2), base - 36, (w - 12) / (stripes * 2), 40);
  }
  g.restore();
  g.save();
  g.clip(roof);
  g.fillStyle = '#fbf8ee';
  g.fill(roof);
  for (let i = 0; i < stripes; i++) {
    g.beginPath();
    g.moveTo(x + w / 2, peak);
    g.lineTo(x + (i / stripes) * w, base - 36);
    g.lineTo(x + ((i + 0.5) / stripes) * w, base - 36);
    g.closePath();
    g.fillStyle = a;
    g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(40,30,50,0.6)';
  g.lineWidth = 1.5;
  g.stroke(roof);
  g.stroke(wall);
  for (let i = 0; i < stripes; i++) {
    g.beginPath();
    g.arc(x + ((i + 0.5) / stripes) * w, base - 36, (w / stripes) / 2, 0, Math.PI);
    g.fillStyle = i % 2 ? a : '#fbf8ee';
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x + w / 2, peak);
  g.lineTo(x + w / 2, peak - 16);
  g.stroke();
  g.fillStyle = a;
  g.beginPath();
  g.moveTo(x + w / 2, peak - 16);
  g.lineTo(x + w / 2 + 14, peak - 12);
  g.lineTo(x + w / 2, peak - 8);
  g.fill();
  g.restore();
}

function tree(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, seed: number): void {
  const r = rng(seed);
  g.save();
  g.fillStyle = '#6b4a30';
  g.fillRect(x - 3 * s, y - 30 * s, 6 * s, 30 * s);
  for (let i = 0; i < 7; i++) {
    const bx = x + (r() - 0.5) * 40 * s, by = y - 40 * s - r() * 30 * s, br = (14 + r() * 10) * s;
    g.fillStyle = mix(col, '#0e3a1a', 0.15 + r() * 0.2);
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = rgba('#ffffff', 0.12);
  g.beginPath();
  g.arc(x - 8 * s, y - 62 * s, 12 * s, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Sky, clouds, distant trees, show marquees and bunting. Cached per weather. */
export function paintSky(scale: number, weather: Weather): HTMLCanvasElement {
  const c = makeCanvas(W * scale, H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const sky = SKIES[weather];
  const grad = g.createLinearGradient(0, 0, 0, 260);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  if (sky.sun) {
    const sx = weather === 'golden' ? 170 : 820, sy = weather === 'golden' ? 196 : 74;
    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, 150);
    halo.addColorStop(0, rgba(sky.sun, 0.9));
    halo.addColorStop(0.25, rgba(sky.sun, 0.35));
    halo.addColorStop(1, rgba(sky.sun, 0));
    g.fillStyle = halo;
    g.fillRect(sx - 160, sy - 160, 320, 320);
    g.fillStyle = sky.sun;
    g.beginPath();
    g.arc(sx, sy, 26, 0, Math.PI * 2);
    g.fill();
  }
  const cl = weather === 'overcast'
    ? [[120, 60, 1.6], [360, 42, 1.3], [600, 70, 1.8], [860, 48, 1.4], [250, 120, 1.1], [740, 130, 1.2], [960, 110, 1.3], [0, 130, 1.2]]
    : [[110, 64, 1], [330, 120, 0.7], [640, 48, 0.85], [900, 140, 0.75], [520, 150, 0.6]];
  cl.forEach(([x, y, s], i) => cloud(g, x, y, s, sky.cloud, 40 + i));
  for (let i = 0; i < 14; i++) tree(g, 20 + i * 72 + ((i * 37) % 23), 214, 0.85 + ((i * 13) % 5) / 10, '#4f8f45', 90 + i);
  marquee(g, 34, 150, 222, 140, '#3f9a55');
  marquee(g, 770, 170, 224, 132, '#d84a4a');
  g.fillStyle = '#3d7a37';
  g.beginPath();
  g.moveTo(0, 230);
  for (let x = 0; x <= W; x += 16) g.lineTo(x, 200 + Math.sin(x * 0.07) * 4 + Math.sin(x * 0.23) * 3);
  g.lineTo(W, 240);
  g.lineTo(0, 240);
  g.fill();
  const flags = ['#ff6a5a', '#ffcc22', '#5fd6a0', '#6aa0ff', '#ffffff', '#ff9ad0'];
  for (const [x0, x1, y0, sag] of [[0, 470, 150, 40], [470, 960, 156, 46]] as const) {
    g.strokeStyle = 'rgba(60,40,40,0.8)';
    g.lineWidth = 1.2;
    g.beginPath();
    const yAt = (t: number) => y0 + Math.sin(t * Math.PI) * sag;
    for (let t = 0; t <= 1.0001; t += 0.02) g.lineTo(x0 + (x1 - x0) * t, yAt(t));
    g.stroke();
    let k = 0;
    for (let t = 0.03; t < 0.98; t += 0.045) {
      const fx = x0 + (x1 - x0) * t, fy = yAt(t);
      g.fillStyle = flags[k++ % flags.length];
      g.beginPath();
      g.moveTo(fx - 7, fy);
      g.lineTo(fx + 7, fy + 1);
      g.lineTo(fx + 1, fy + 17);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(60,40,40,0.5)';
      g.stroke();
    }
  }
  return c;
}

/* ======================================================== crowd creatures */

export type Critter = 'snail' | 'beetle' | 'frog' | 'ladybird' | 'bee' | 'worm' | 'hedgehog' | 'mole';
const CRITTERS: Critter[] = ['snail', 'beetle', 'frog', 'ladybird', 'bee', 'worm', 'hedgehog', 'mole'];

function blob(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: string, line = 1.4): void {
  const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 1, x, y, Math.max(rx, ry) * 1.1);
  gr.addColorStop(0, mix(col, '#ffffff', 0.4));
  gr.addColorStop(0.55, col);
  gr.addColorStop(1, mix(col, '#000000', 0.35));
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = INK;
  g.stroke();
}

function dotEye(g: CanvasRenderingContext2D, x: number, y: number, r: number, look = 0): void {
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x + look * r * 0.35, y + r * 0.1, r * 0.5, 0, Math.PI * 2);
  g.fill();
}

/** One spectator, sitting with its base at (x, y). s ~ 1 is about 30 px tall. */
export function drawCritter(g: CanvasRenderingContext2D, kind: Critter, x: number, y: number, s: number, team: Side, seed: number, mouthOpen = 0): void {
  const r = rng(seed);
  const scarf = team === 0 ? MINT : CORAL;
  const look = r() < 0.5 ? -1 : 1;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const mouth = (mx: number, my: number, w: number) => {
    g.strokeStyle = INK;
    g.lineWidth = 1.3;
    if (mouthOpen > 0.2) {
      g.fillStyle = '#5a1020';
      g.beginPath();
      g.ellipse(mx, my + 1, w * 0.5, w * 0.45 * mouthOpen + 1, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.arc(mx, my - w * 0.3, w * 0.5, 0.3, Math.PI - 0.3);
      g.stroke();
    }
  };
  switch (kind) {
    case 'snail': {
      blob(g, 4, -14, 10, 12, '#d9894a');
      g.strokeStyle = '#7a3e16';
      g.lineWidth = 1.6;
      g.beginPath();
      for (let a = 0; a < 9; a += 0.3) g.lineTo(4 + Math.cos(a) * a * 1.0, -14 + Math.sin(a) * a * 1.1);
      g.stroke();
      blob(g, -7, -10, 6, 11, '#c9d58a');
      g.strokeStyle = INK;
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(-9, -19);
      g.lineTo(-12, -28);
      g.moveTo(-5, -19);
      g.lineTo(-3, -28);
      g.stroke();
      dotEye(g, -12, -29, 2.4, look);
      dotEye(g, -3, -29, 2.4, look);
      mouth(-7, -9, 5);
      g.fillStyle = scarf;
      g.fillRect(-13, -5, 13, 4);
      g.fillRect(-4, -5, 4, 9);
      g.strokeStyle = INK;
      g.lineWidth = 1;
      g.strokeRect(-13, -5, 13, 4);
      break;
    }
    case 'beetle': {
      blob(g, 0, -11, 11, 11, r() < 0.5 ? '#2e5b8a' : '#3f7a3a');
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.beginPath();
      g.moveTo(0, -20);
      g.lineTo(0, -1);
      g.stroke();
      blob(g, 0, -22, 7, 5.5, '#2a2a3a');
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-3, -26);
      g.quadraticCurveTo(-8, -34, -12, -32);
      g.moveTo(3, -26);
      g.quadraticCurveTo(8, -36, 12, -33);
      g.stroke();
      dotEye(g, -3, -23, 2, look);
      dotEye(g, 3, -23, 2, look);
      g.fillStyle = scarf;
      g.fillRect(-8, -18, 16, 3.5);
      break;
    }
    case 'frog': {
      blob(g, 0, -10, 13, 10, '#6cbf3a');
      blob(g, -6, -19, 4.5, 4.5, '#6cbf3a');
      blob(g, 6, -19, 4.5, 4.5, '#6cbf3a');
      dotEye(g, -6, -19, 3, look);
      dotEye(g, 6, -19, 3, look);
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      if (mouthOpen > 0.2) mouth(0, -8, 12);
      else {
        g.beginPath();
        g.moveTo(-9, -10);
        g.quadraticCurveTo(0, -5, 9, -11);
        g.stroke();
      }
      g.fillStyle = scarf;
      g.fillRect(-10, -3, 20, 3.5);
      break;
    }
    case 'ladybird': {
      blob(g, 0, -10, 11, 10, '#d8302a');
      g.fillStyle = INK;
      for (const [dx, dy] of [[-5, -12], [5, -8], [-3, -4], [6, -15]]) {
        g.beginPath();
        g.arc(dx, dy, 2, 0, Math.PI * 2);
        g.fill();
      }
      blob(g, 0, -21, 7, 6, '#22202a');
      dotEye(g, -3, -22, 2.1, look);
      dotEye(g, 3, -22, 2.1, look);
      break;
    }
    case 'bee': {
      blob(g, 0, -12, 11, 12, '#ffc928');
      g.save();
      g.beginPath();
      g.ellipse(0, -12, 11, 12, 0, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = '#2a2230';
      g.fillRect(-12, -10, 24, 4);
      g.fillRect(-12, -2, 24, 4);
      g.restore();
      g.fillStyle = 'rgba(220,240,255,0.8)';
      g.strokeStyle = INK;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(-12, -24, 6, 4, -0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(12, -24, 6, 4, 0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      dotEye(g, -4, -17, 2.6, look);
      dotEye(g, 4, -17, 2.6, look);
      mouth(0, -11, 5);
      break;
    }
    case 'worm': {
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(-6, 0);
      g.quadraticCurveTo(-8, -14, 0, -22);
      g.stroke();
      g.strokeStyle = '#f29aa0';
      g.lineWidth = 8.4;
      g.stroke();
      g.strokeStyle = 'rgba(160,60,70,0.5)';
      g.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(-10 + i * 0.6, -4 - i * 5);
        g.lineTo(-2 + i * 0.6, -6 - i * 5);
        g.stroke();
      }
      g.fillStyle = '#4a3a6a';
      g.fillRect(-7, -31, 14, 3);
      g.fillRect(-4, -37, 8, 6);
      dotEye(g, -2, -23, 2, look);
      dotEye(g, 3, -24, 2, look);
      break;
    }
    case 'hedgehog': {
      g.fillStyle = '#5a4030';
      g.beginPath();
      for (let a = Math.PI; a <= Math.PI * 2.001; a += Math.PI / 9) {
        g.lineTo(Math.cos(a) * 15, -6 + Math.sin(a) * 16);
        g.lineTo(Math.cos(a + Math.PI / 18) * 10, -6 + Math.sin(a + Math.PI / 18) * 11);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.stroke();
      blob(g, 2, -8, 9, 8, '#e8c49a');
      g.fillStyle = INK;
      g.beginPath();
      g.arc(10, -8, 2.2, 0, Math.PI * 2);
      g.fill();
      dotEye(g, 0, -11, 2.2, look);
      dotEye(g, 6, -12, 2, look);
      mouth(4, -5, 4);
      break;
    }
    case 'mole': {
      blob(g, 0, -11, 11, 12, '#45404f');
      g.fillStyle = '#ff9ab0';
      g.beginPath();
      g.ellipse(0, -10, 4, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 1.1;
      g.stroke();
      g.lineWidth = 1.3;
      g.strokeStyle = '#d8d8e0';
      g.beginPath();
      g.arc(-4, -16, 3, 0, Math.PI * 2);
      g.moveTo(7, -16);
      g.arc(4, -16, 3, 0, Math.PI * 2);
      g.moveTo(-1, -16);
      g.lineTo(1, -16);
      g.stroke();
      g.fillStyle = scarf;
      g.fillRect(-9, -3, 18, 3.5);
      break;
    }
  }
  g.restore();
}

/* ============================================================ the stand */

export interface CrowdHead {
  x: number;
  y: number;
  s: number;
  kind: Critter;
  team: Side;
  seed: number;
  phase: number;
}

function flowerpot(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  const p = new Path2D();
  p.moveTo(x - w / 2, y - h);
  p.lineTo(x + w / 2, y - h);
  p.lineTo(x + w * 0.38, y);
  p.lineTo(x - w * 0.38, y);
  p.closePath();
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  const base = mix('#c8643a', '#a84c2c', r() * 0.6);
  gr.addColorStop(0, mix(base, '#ffffff', 0.18));
  gr.addColorStop(0.6, base);
  gr.addColorStop(1, mix(base, '#000000', 0.3));
  g.fillStyle = gr;
  g.fill(p);
  g.strokeStyle = 'rgba(40,20,20,0.75)';
  g.lineWidth = 1.2;
  g.stroke(p);
  g.fillStyle = mix(base, '#ffffff', 0.1);
  g.fillRect(x - w / 2 - 2, y - h - 2, w + 4, Math.max(4, h * 0.22));
  g.strokeRect(x - w / 2 - 2, y - h - 2, w + 4, Math.max(4, h * 0.22));
  if (r() < 0.35) {
    g.strokeStyle = 'rgba(60,30,20,0.6)';
    g.beginPath();
    g.moveTo(x + w * 0.1, y - h * 0.6);
    g.lineTo(x + w * 0.2, y - h * 0.4);
    g.lineTo(x + w * 0.12, y - h * 0.2);
    g.stroke();
  }
}

function deckchair(g: CanvasRenderingContext2D, x: number, y: number, s: number, a: string, b: string): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = '#7a5532';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-12, 0);
  g.lineTo(-6, -32);
  g.moveTo(12, 0);
  g.lineTo(8, -32);
  g.moveTo(-14, -8);
  g.lineTo(14, -10);
  g.stroke();
  const p = new Path2D();
  p.moveTo(-8, -31);
  p.lineTo(8, -31);
  p.quadraticCurveTo(10, -16, 11, -8);
  p.lineTo(-11, -7);
  p.quadraticCurveTo(-9, -16, -8, -31);
  g.fillStyle = a;
  g.fill(p);
  g.save();
  g.clip(p);
  g.fillStyle = b;
  for (let i = -12; i < 12; i += 6) g.fillRect(i, -32, 3, 26);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.stroke(p);
  g.restore();
}

const BRANDS: { text: string; sub?: string; bg: string; fg: string; font: string; size: number }[] = [
  { text: 'SLUGGO', sub: 'PELLETS', bg: '#1d6b34', fg: '#ffe14a', font: 'italic 900 {s}px ' + UI_FONT, size: 20 },
  { text: "Doris's Prize Marrows", bg: '#fff6d8', fg: '#8a2a1a', font: 'italic bold {s}px Georgia, "Times New Roman", "Liberation Serif", serif', size: 17 },
  { text: 'MULCHMORE', sub: 'COMPOST', bg: '#5a3820', fg: '#ffffff', font: '900 {s}px ' + UI_FONT, size: 19 },
  { text: 'Trugwell Trowels', bg: '#1f4fa0', fg: '#ffffff', font: 'italic bold {s}px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif', size: 17 },
  { text: "BERTIE'S", sub: 'BIRDSEED', bg: '#ffcc22', fg: '#1d1726', font: '900 {s}px ' + UI_FONT, size: 18 },
  { text: 'HOSE-O-MATIC', bg: '#d8302a', fg: '#fff6d8', font: 'italic 900 {s}px ' + UI_FONT, size: 18 },
];

function adBoards(g: CanvasRenderingContext2D, y: number, h: number): void {
  const widths = [170, 184, 150, 166, 140, 150];
  let x = -26;
  let i = 0;
  while (x < W) {
    const b = BRANDS[i % BRANDS.length];
    const w = widths[i % widths.length];
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, mix(b.bg, '#ffffff', 0.18));
    gr.addColorStop(0.5, b.bg);
    gr.addColorStop(1, mix(b.bg, '#000000', 0.22));
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(20,20,30,0.8)';
    g.lineWidth = 1.5;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(x + 2, y + 2, w - 4, 3);
    g.fillStyle = b.fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (b.sub) {
      g.font = b.font.replace('{s}', String(b.size));
      g.fillText(b.text, x + w / 2, y + h / 2 - 6, w - 14);
      g.font = '900 ' + (b.size * 0.5) + 'px ' + UI_FONT;
      g.fillText(b.sub.split('').join(' '), x + w / 2, y + h / 2 + 10, w - 14);
    } else {
      g.font = b.font.replace('{s}', String(b.size));
      g.fillText(b.text, x + w / 2, y + h / 2 + 1, w - 14);
    }
    x += w;
    i++;
  }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0, y + h, W, 3);
}

function sign(g: CanvasRenderingContext2D, x: number, y: number, text: string, rot: number, bg: string, fg: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.strokeStyle = '#7a5532';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 26);
  g.stroke();
  g.font = 'italic 900 13px ' + UI_FONT;
  const w = g.measureText(text).width + 14;
  g.fillStyle = bg;
  g.fillRect(-w / 2, -18, w, 22);
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.strokeRect(-w / 2, -18, w, 22);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 1, -7);
  g.restore();
}

/** Tiers of stacked flowerpots and deckchairs full of garden creatures, plus the ad boards. */
export function paintStand(scale: number, weather: Weather): { layer: HTMLCanvasElement; heads: CrowdHead[] } {
  const c = makeCanvas(W * scale, H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const heads: CrowdHead[] = [];
  const r = rng(777);
  const wall = g.createLinearGradient(0, STAND_TOP, 0, 400);
  wall.addColorStop(0, '#4e7f3e');
  wall.addColorStop(1, '#2f5a2a');
  g.fillStyle = wall;
  g.fillRect(0, STAND_TOP, W, 400 - STAND_TOP);
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 22) {
    g.beginPath();
    g.moveTo(x, STAND_TOP);
    g.lineTo(x, 400);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 4; x < W; x += 22) g.fillRect(x, STAND_TOP, 3, 400 - STAND_TOP);
  const tiers = [
    { y: 268, s: 0.62, gap: 26, kind: 'pot' as const },
    { y: 322, s: 0.8, gap: 32, kind: 'chair' as const },
    { y: 384, s: 0.98, gap: 40, kind: 'pot' as const },
  ];
  const teamAt = (x: number): Side => (x + r() * 200 - 100 < W / 2 ? 0 : 1);
  tiers.forEach((t, ti) => {
    g.fillStyle = mix('#8a6a48', '#000000', 0.15 * (2 - ti));
    g.fillRect(0, t.y - 4, W, 10);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, t.y + 6, W, 3);
    let k = 0;
    for (let x = 6 + r() * 10; x < W + 10; x += t.gap * (0.85 + r() * 0.35)) {
      const kind = CRITTERS[Math.floor(r() * CRITTERS.length)];
      const team = teamAt(x);
      const seed = Math.floor(r() * 1e6);
      const live = (ti === 1 && k % 4 === 1) || (ti === 2 && k % 5 === 2);
      if (t.kind === 'chair') deckchair(g, x, t.y, t.s, k % 2 ? '#e94f4f' : '#2e7dd1', '#fdf6e0');
      else flowerpot(g, x, t.y, 22 * t.s + 6, 18 * t.s, seed);
      const cy = t.y - (t.kind === 'chair' ? 9 * t.s : 15 * t.s);
      if (live) heads.push({ x, y: cy, s: t.s, kind, team, seed, phase: r() * Math.PI * 2 });
      else drawCritter(g, kind, x, cy, t.s, team, seed);
      k++;
    }
  });
  sign(g, 150, 252, 'FERN 4 PREZ', -0.08, '#fffdf2', '#1f7a4a');
  sign(g, 806, 250, 'POPPY!!', 0.07, '#fff0ea', '#c8302a');
  sign(g, 492, 300, 'PUFF PUFF HOORAY', 0.03, '#ffcc22', '#1d1726');
  sign(g, 330, 354, 'MINTY MAGIC', -0.05, '#e8fff3', '#1f7a4a');
  sign(g, 676, 352, 'GO PETALS', 0.06, '#ffffff', '#c8302a');
  const sh = g.createLinearGradient(0, STAND_TOP, 0, STAND_TOP + 24);
  sh.addColorStop(0, 'rgba(0,0,0,0.3)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(0, STAND_TOP, W, 24);
  adBoards(g, 396, LAWN_TOP - 396);
  const sky = SKIES[weather];
  if (sky.tintA > 0) {
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = sky.tintA;
    g.fillStyle = sky.tint;
    g.fillRect(0, STAND_TOP, W, LAWN_TOP - STAND_TOP);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  return { layer: c, heads };
}

/** The crowd members that move: bob, jump on goals and do a wave. */
export function drawCrowdHeads(ctx: CanvasRenderingContext2D, heads: CrowdHead[], time: number, cheer: number, waveT: number): void {
  for (const h of heads) {
    let dy = Math.sin(time * 3 + h.phase) * 1.2;
    let open = 0;
    if (cheer > 0) {
      dy -= Math.abs(Math.sin(time * 11 + h.phase)) * 9 * cheer;
      open = cheer;
    }
    if (waveT >= 0) {
      const d = waveT * 1300 - h.x;
      if (d > 0 && d < 160) {
        const k = Math.sin((d / 160) * Math.PI);
        dy -= k * 16;
        open = Math.max(open, k);
      }
    }
    const key = h.seed + ':' + (open > 0.3 ? 1 : 0);
    let c = critterCache.get(key);
    if (!c) {
      c = makeCanvas(48 * CRIT_RES, 48 * CRIT_RES);
      const g = c.getContext('2d')!;
      g.scale(CRIT_RES, CRIT_RES);
      drawCritter(g, h.kind, 24, 40, h.s, h.team, h.seed, open > 0.3 ? 1 : 0);
      critterCache.set(key, c);
    }
    ctx.drawImage(c, h.x - 24, h.y + dy - 40, 48, 48);
  }
}
const CRIT_RES = 2;
const critterCache = new Map<string, HTMLCanvasElement>();

const hazeCache = new Map<Weather, [string, string]>();
/** Atmospheric haze over the stand so the players read in front of the crowd. */
export function drawHaze(ctx: CanvasRenderingContext2D, weather: Weather): void {
  let c = hazeCache.get(weather);
  if (!c) {
    c = [rgba(SKIES[weather].bottom, 0.4), rgba(SKIES[weather].bottom, 0.12)];
    hazeCache.set(weather, c);
  }
  const g = ctx.createLinearGradient(0, STAND_TOP, 0, 396);
  g.addColorStop(0, c[0]);
  g.addColorStop(1, c[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, STAND_TOP, W, 396 - STAND_TOP);
}

/* ================================================================== lawn */

export const LAWN_EXT = 80;

/** Mown lawn stripes (wider than the stage so they can shift each round). */
export function paintLawn(scale: number, weather: Weather): HTMLCanvasElement {
  const ext = LAWN_EXT;
  const c = makeCanvas((W + ext * 2) * scale, (H - LAWN_TOP) * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  const hgt = H - LAWN_TOP;
  g.fillStyle = '#5aa83a';
  g.fillRect(0, 0, W + ext * 2, hgt);
  const vx = (W + ext * 2) / 2;
  for (let i = -12; i < 14; i++) {
    if (i % 2 === 0) continue;
    const xb0 = vx + i * 92, xb1 = vx + (i + 1) * 92;
    const k = 0.7;
    g.fillStyle = '#6cbc46';
    g.beginPath();
    g.moveTo(vx + (xb0 - vx) * k, 0);
    g.lineTo(vx + (xb1 - vx) * k, 0);
    g.lineTo(xb1, hgt);
    g.lineTo(xb0, hgt);
    g.closePath();
    g.fill();
  }
  const r = rng(31);
  for (let i = 0; i < 1600; i++) {
    const x = r() * (W + ext * 2), y = r() * hgt;
    g.strokeStyle = r() < 0.5 ? 'rgba(20,70,20,0.28)' : 'rgba(210,255,170,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2, y - 2 - r() * 3);
    g.stroke();
  }
  const fade = g.createLinearGradient(0, 0, 0, 30);
  fade.addColorStop(0, 'rgba(0,40,0,0.3)');
  fade.addColorStop(1, 'rgba(0,40,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W + ext * 2, 30);
  for (let i = 0; i < 40; i++) {
    const x = r() * (W + ext * 2), y = 10 + r() * (hgt - 10);
    g.fillStyle = '#ffffff';
    for (let a = 0; a < 5; a++) {
      g.beginPath();
      g.arc(x + Math.cos(a * 1.26) * 2.2, y + Math.sin(a * 1.26) * 1.4, 1.4, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ffcc22';
    g.beginPath();
    g.arc(x, y, 1.1, 0, Math.PI * 2);
    g.fill();
  }
  const sky = SKIES[weather];
  if (sky.tintA > 0) {
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = sky.tintA * 0.8;
    g.fillStyle = sky.tint;
    g.fillRect(0, 0, W + ext * 2, hgt);
  }
  return c;
}

/** Chalk markings: touchline, halfway line, centre circle (slightly uneven, as if painted by hand). */
export function drawChalk(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, LAWN_TOP + 5);
  ctx.lineTo(W + 4, LAWN_TOP + 4);
  ctx.moveTo(W / 2 + 1, LAWN_TOP + 5);
  ctx.lineTo(W / 2 - 1, H);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(W / 2, 494, 92, 26, -0.01, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(W / 2, 494, 5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ================================================================= goals */

export const GOAL_COLORS: [string, string] = ['#3fbf8a', '#ff5a4a'];

/** A giant sideways tulip on its wall; its two petals are the posts (lips at top and GOAL_BOTTOM). */
const goalCache = new Map<string, HTMLCanvasElement>();
export function drawGoal(ctx: CanvasRenderingContext2D, side: Side, top: number, flash: number, res: number): void {
  const key = side + ':' + Math.round(top) + ':' + res;
  let c = goalCache.get(key);
  if (!c) {
    c = makeCanvas(140 * res, H * res);
    const g = c.getContext('2d')!;
    g.scale(res, res);
    if (side === 1) g.translate(140 - W, 0);
    paintGoal(g, side, top);
    goalCache.set(key, c);
  }
  ctx.drawImage(c, side === 0 ? 0 : W - 140, 0, 140, H);
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, flash) * 0.8;
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(side === 0 ? 0 : W - GOAL_DEPTH, top + 6, GOAL_DEPTH, GOAL_BOTTOM - top - 12);
    ctx.restore();
  }
}

function paintGoal(ctx: CanvasRenderingContext2D, side: Side, top: number): void {
  const flash = 0;
  const time = 0;
  const col = GOAL_COLORS[side];
  ctx.save();
  if (side === 1) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const stem = smoothLine([[14, GOAL_BOTTOM + 14], [30, GOAL_BOTTOM + 44], [22, FLOOR - 10], [26, FLOOR + 8]], 10);
  inkStroke(ctx, stem, { w: 13, taper: 0.05, vary: 0.15, seed: 3 + side, color: INK });
  inkStroke(ctx, stem, { w: 8, taper: 0.05, vary: 0.1, seed: 5 + side, color: '#4aa03a' });
  for (const [lx, ly, len, ang] of [[24, GOAL_BOTTOM + 52, 54, -0.75], [24, FLOOR - 14, 44, -2.5]] as const) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    const leaf = smoothLoop([[0, 0], [len * 0.45, -len * 0.22], [len, -2], [len * 0.5, len * 0.12]], 8);
    const lg = ctx.createLinearGradient(0, -len * 0.2, 0, len * 0.12);
    lg.addColorStop(0, '#7fd456');
    lg.addColorStop(1, '#2f7a2a');
    ctx.fillStyle = lg;
    ctx.fill(polyPath(leaf));
    inkStroke(ctx, leaf, { w: 2.4, closed: true, seed: 7 });
    ctx.strokeStyle = 'rgba(20,60,20,0.6)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -1);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.06, len * 0.9, -2);
    ctx.stroke();
    ctx.restore();
  }
  const mid = (top + GOAL_BOTTOM) / 2;
  const cup = new Path2D();
  cup.moveTo(-10, top);
  cup.lineTo(GOAL_DEPTH - 14, top);
  cup.quadraticCurveTo(GOAL_DEPTH + 12, mid, GOAL_DEPTH - 14, GOAL_BOTTOM);
  cup.lineTo(-10, GOAL_BOTTOM);
  cup.closePath();
  const ig = ctx.createLinearGradient(0, 0, GOAL_DEPTH, 0);
  ig.addColorStop(0, mix(col, '#1d0a14', 0.75));
  ig.addColorStop(1, mix(col, '#1d0a14', 0.4));
  ctx.fillStyle = ig;
  ctx.fill(cup);
  ctx.save();
  ctx.clip(cup);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  for (let x = -6; x < GOAL_DEPTH + 10; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + 4, mid, x, GOAL_BOTTOM);
    ctx.stroke();
  }
  for (let y = top + 9; y < GOAL_BOTTOM; y += 11) {
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.quadraticCurveTo(GOAL_DEPTH * 0.5, y + 3, GOAL_DEPTH + 10, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2a1830';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const sy = mid - 16 + i * 16;
    ctx.beginPath();
    ctx.moveTo(-6, sy);
    ctx.lineTo(16, sy + (i - 1) * 4);
    ctx.stroke();
    ctx.fillStyle = '#ffcc22';
    ctx.beginPath();
    ctx.ellipse(17, sy + (i - 1) * 4, 4, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (flash > 0) {
    ctx.globalAlpha = Math.min(1, flash);
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(-10, top, GOAL_DEPTH + 20, GOAL_BOTTOM - top);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  const lip = (y: number, dir: number, seed: number) => {
    const wob = Math.sin(time * 1.7 + seed) * 1.5;
    const inner = y - dir * 12;
    const tip: Pt = [GOAL_DEPTH + 28, y + dir * 6 + wob];
    const pts = [
      ...smoothLine([[-12, inner], [GOAL_DEPTH * 0.55, inner - dir * 2], [GOAL_DEPTH + 12, y - dir * 3 + wob * 0.5], tip], 7),
      ...smoothLine([tip, [GOAL_DEPTH + 4, y + dir * 22], [GOAL_DEPTH * 0.45, y + dir * 32], [8, y + dir * 34], [-12, y + dir * 28]], 7).slice(1),
    ];
    const p = polyPath(pts);
    const lg = ctx.createLinearGradient(0, y - dir * 12, 0, y + dir * 34);
    lg.addColorStop(0, mix(col, '#ffffff', 0.45));
    lg.addColorStop(0.45, col);
    lg.addColorStop(1, mix(col, '#2a0a20', 0.4));
    ctx.fillStyle = lg;
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    ctx.strokeStyle = rgba(mix(col, '#2a0a20', 0.5), 0.45);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-6, y + dir * (4 + i * 7));
      ctx.quadraticCurveTo(GOAL_DEPTH * 0.6, y + dir * (2 + i * 6), GOAL_DEPTH + 14 - i * 6, y + dir * (10 + i * 4));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(GOAL_DEPTH * 0.45, y + dir * 6, 20, 3.5, 0.05 * dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    inkStroke(ctx, pts, { w: 3, closed: true, seed });
  };
  lip(top, -1, 11 + side);
  lip(GOAL_BOTTOM, 1, 21 + side);
  ctx.restore();
}

/* ================================================================ shadow */

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const h = Math.max(0, FLOOR - y);
  const k = Math.max(0.3, 1 - h / 360);
  ctx.save();
  ctx.fillStyle = 'rgba(16,50,14,' + (0.32 * k + 0.05) + ')';
  ctx.beginPath();
  ctx.ellipse(x + 3, FLOOR + 1, r * k * 1.05, r * 0.2 * k + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ============================================================== captains */

export type Mood = 'play' | 'happy' | 'sad';

export interface CaptainPose {
  side: Side;
  facing: 1 | -1;
  squash: number;
  puffAge: number;
  blink: number;
  stun: number;
  onGround: boolean;
  vy: number;
  vx?: number;
  mood?: Mood;
}

interface Kit {
  name: string;
  skin: string;
  skinShade: string;
  jersey: string;
  num: string;
  hair: string;
}
export const KITS: [Kit, Kit] = [
  { name: 'FERN', skin: '#b4efc9', skinShade: '#62b98c', jersey: MINT, num: '1', hair: '#2f8a46' },
  { name: 'POPPY', skin: '#ffd6b8', skinShade: '#dc9474', jersey: CORAL, num: '2', hair: CORAL },
];
export const TEAM: [string, string] = [MINT, CORAL];

const HEAD: [Pt[], Pt[]] = [
  smoothLoop([[-2, -31], [14, -29.5], [25, -21], [29, -8], [30.5, 3], [30.5, 11], [24.5, 17], [8, 18.5], [-10, 17.5], [-22, 12], [-28, 1], [-29, -12], [-22, -25], [-12, -30]], 8),
  smoothLoop([[0, -31], [15, -28.5], [26, -18], [29, -5], [28, 6], [21, 15], [7, 18], [-9, 17], [-21, 11], [-28, -2], [-26, -17], [-16, -28]], 8),
];

const BASE_BOX = { x: -64, y: -80, w: 128, h: 116 };
const baseCache = new Map<string, HTMLCanvasElement>();

function shadeFill(g: CanvasRenderingContext2D, path: Path2D, base: string, shade: string, dx: number, dy: number, hl?: [number, number, number, number]): void {
  g.save();
  g.clip(path);
  g.fillStyle = shade;
  g.fill(path);
  g.translate(dx, dy);
  g.fillStyle = base;
  g.fill(path);
  g.translate(-dx, -dy);
  if (hl) {
    const [hx, hy, rx, ry] = hl;
    const gr = g.createRadialGradient(hx, hy, 0, hx, hy, Math.max(rx, ry));
    gr.addColorStop(0, 'rgba(255,255,255,0.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(hx, hy, rx, ry, -0.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawTorso(g: CanvasRenderingContext2D, side: Side): void {
  const k = KITS[side];
  const pts = smoothLoop([[-15, 12], [0, 10], [15, 13], [17, 22], [10, 27.5], [-10, 27.5], [-17, 22]], 6);
  const p = polyPath(pts);
  shadeFill(g, p, k.jersey, mix(k.jersey, '#0a1830', 0.35), -3, -2, [-4, 15, 10, 5]);
  g.save();
  g.clip(p);
  g.fillStyle = '#ffffff';
  g.fillRect(-18, 24.5, 36, 3.5);
  g.restore();
  inkStroke(g, pts, { w: 2.4, closed: true, seed: 50 + side });
  g.save();
  g.font = 'italic 900 9px ' + UI_FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 2;
  g.strokeStyle = mix(k.jersey, '#0a1830', 0.55);
  g.strokeText(k.num, 7, 20);
  g.fillStyle = '#ffffff';
  g.fillText(k.num, 7, 20);
  g.restore();
}

function fernFrond(g: CanvasRenderingContext2D, pts: Pt[], leaf: number, seed: number): void {
  const col = KITS[0].hair;
  inkStroke(g, pts, { w: 4.2, taper: 0.3, seed, color: INK });
  inkStroke(g, pts, { w: 2.2, taper: 0.3, seed: seed + 1, color: col });
  for (let i = 2; i < pts.length * 0.6; i += 3) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    const a = Math.atan2(ny - y, nx - x);
    for (const s of [-1, 1]) {
      const l = leaf * (1 - i / pts.length) + 2;
      g.save();
      g.translate(x, y);
      g.rotate(a + s * 1.1);
      const lp = smoothLoop([[0, 0], [l * 0.5, -l * 0.22], [l, 0], [l * 0.5, l * 0.2]], 5);
      g.fillStyle = mix(col, '#9fe08a', s > 0 ? 0.35 : 0);
      g.fill(polyPath(lp));
      inkStroke(g, lp, { w: 1.3, closed: true, seed: seed + i, vary: 0.2 });
      g.restore();
    }
  }
}

function poppyPetal(g: CanvasRenderingContext2D, cx: number, cy: number, ang: number, len: number, wid: number, seed: number): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(ang);
  const n = noise1(seed);
  const ctrl: Pt[] = [[0, -wid * 0.18]];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI;
    const rr = 1 + n(i * 1.3) * 0.12;
    ctrl.push([len * 0.55 + Math.cos(a) * len * 0.48 * rr, Math.sin(a) * wid * 0.55 * rr]);
  }
  ctrl.push([0, wid * 0.18]);
  const pts = smoothLoop(ctrl, 5);
  const p = polyPath(pts);
  const gr = g.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, '#2a1020');
  gr.addColorStop(0.16, '#b8282a');
  gr.addColorStop(0.5, CORAL);
  gr.addColorStop(1, mix(CORAL, '#ffffff', 0.25));
  g.fillStyle = gr;
  g.fill(p);
  g.save();
  g.clip(p);
  g.strokeStyle = 'rgba(140,20,30,0.4)';
  g.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(len * 0.18, 0);
    g.quadraticCurveTo(len * 0.6, i * wid * 0.12, len * 0.98, i * wid * 0.22);
    g.stroke();
  }
  g.restore();
  inkStroke(g, pts, { w: 2.4, closed: true, seed });
  g.restore();
}

/** Static parts of a captain (hair, head, kit) facing right, cached at `res` px per unit. */
function captainBase(side: Side, res: number): HTMLCanvasElement {
  const key = side + ':' + res;
  const hit = baseCache.get(key);
  if (hit) return hit;
  const c = makeCanvas(BASE_BOX.w * res, BASE_BOX.h * res);
  const g = c.getContext('2d')!;
  g.scale(res, res);
  g.translate(-BASE_BOX.x, -BASE_BOX.y);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const k = KITS[side];
  const head = HEAD[side];
  const hp = polyPath(head);
  if (side === 0) {
    fernFrond(g, smoothLine([[-3, -29], [-5, -42], [-13, -50], [-23, -50], [-28, -44], [-25, -38], [-20, -40], [-21, -44]], 6), 7, 61);
  } else {
    poppyPetal(g, -8, -16, -2.25, 34, 30, 71);
    poppyPetal(g, -8, -16, -2.95, 33, 28, 72);
    poppyPetal(g, -6, -14, 2.6, 30, 26, 73);
    poppyPetal(g, -2, -20, -1.55, 30, 30, 74);
  }
  drawTorso(g, side);
  shadeFill(g, hp, k.skin, k.skinShade, -4, -5, [-8, -20, 13, 9]);
  if (side === 0) {
    g.save();
    g.clip(hp);
    g.fillStyle = rgba(k.skinShade, 0.55);
    g.beginPath();
    g.moveTo(-26, 9);
    g.quadraticCurveTo(4, 13, 32, 6);
    g.lineTo(32, 22);
    g.lineTo(-26, 22);
    g.fill();
    g.restore();
    inkStroke(g, [[19, 13.5], [20, 16.5]], { w: 1.4, taper: 0.4, seed: 81 });
    const band = new Path2D();
    band.moveTo(-32, -22);
    band.quadraticCurveTo(0, -28, 34, -21);
    band.lineTo(34, -13);
    band.quadraticCurveTo(0, -20, -32, -14);
    band.closePath();
    g.save();
    g.clip(hp);
    g.fillStyle = '#fbfbf4';
    g.fill(band);
    g.fillStyle = MINT;
    g.beginPath();
    g.moveTo(-32, -19);
    g.quadraticCurveTo(0, -25, 34, -18.5);
    g.lineTo(34, -16);
    g.quadraticCurveTo(0, -22.5, -32, -16.5);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 1;
    g.stroke(band);
    g.restore();
    for (const [ex, ey] of [[-44, -25], [-42, -12]] as const) {
      const tail = smoothLoop([[-26, -20], [(ex - 26) / 2 - 3, (ey - 18) / 2 - 2], [ex, ey], [(ex - 26) / 2, (ey - 16) / 2 + 3], [-26, -16]], 5);
      g.fillStyle = '#fbfbf4';
      g.fill(polyPath(tail));
      inkStroke(g, tail, { w: 1.6, closed: true, seed: 90 });
    }
    inkStroke(g, head, { w: 3.2, closed: true, seed: 11 });
    const nose = smoothLoop([[27, -5], [33, -6], [35.5, -1], [33, 3], [27, 2]], 5);
    shadeFill(g, polyPath(nose), k.skin, k.skinShade, -1.5, -1.5);
    inkStroke(g, nose.slice(2, nose.length - 2), { w: 2.2, seed: 13, taper: 0.3 });
  } else {
    inkStroke(g, head, { w: 3.2, closed: true, seed: 12 });
    g.fillStyle = 'rgba(150,70,40,0.75)';
    for (const [fx, fy] of [[3, 3], [6, 0.5], [8.5, 3.5], [21.5, 2.5], [24.5, 0], [26, 3.5]] as const) {
      g.beginPath();
      g.arc(fx, fy, 0.95, 0, Math.PI * 2);
      g.fill();
    }
    const cap = smoothLoop([[-21, -22], [-15, -32], [0, -36], [14, -32], [19, -24], [0, -26]], 6);
    const capP = polyPath(cap);
    shadeFill(g, capP, '#ffffff', '#c8c4d8', -2, -2);
    g.save();
    g.clip(capP);
    g.fillStyle = CORAL;
    g.beginPath();
    g.moveTo(-2, -38);
    g.lineTo(6, -38);
    g.lineTo(4, -24);
    g.lineTo(-1, -24);
    g.fill();
    g.restore();
    inkStroke(g, cap, { w: 2.4, closed: true, seed: 33 });
    const brim = smoothLoop([[-18, -27], [-34, -29], [-40, -25], [-33, -22], [-18, -23]], 5);
    shadeFill(g, polyPath(brim), CORAL, '#b8282a', -1, -1.5);
    inkStroke(g, brim, { w: 2.2, closed: true, seed: 34 });
    g.fillStyle = CORAL;
    g.beginPath();
    g.arc(2, -36, 2.4, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = INK;
    g.stroke();
    const nose = smoothLoop([[26, -4], [31, -5], [32.5, -1], [30, 1.5], [26, 1]], 5);
    shadeFill(g, polyPath(nose), k.skin, k.skinShade, -1, -1);
    inkStroke(g, nose.slice(2, nose.length - 1), { w: 1.8, seed: 14, taper: 0.3 });
  }
  baseCache.set(key, c);
  return c;
}

function limb(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, col: string): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.stroke();
}

function hand(ctx: CanvasRenderingContext2D, x: number, y: number, col: string, r = 4.2): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/**
 * A big-head captain. (x, y) is the physics centre; the feet touch y + 30 * scale.
 * Faces are caricatures: Fern is lantern-jawed with a gap tooth, Poppy smug with freckles.
 */
export function drawCaptain(ctx: CanvasRenderingContext2D, p: CaptainPose, x: number, y: number, lookX: number, lookY: number, time: number, scale = 1, res = 3): void {
  const side = p.side;
  const k = KITS[side];
  const f = p.facing;
  const moving = p.onGround && Math.abs(p.vx ?? 0) > 40;
  const bob = p.onGround && !moving ? Math.sin(time * 5 + side * 1.3) * 0.8 : 0;
  const air = p.onGround ? 0 : Math.max(-0.12, Math.min(0.14, -p.vy / 5000));
  const stretch = -p.squash * 0.22 + air;
  const mood = p.mood ?? 'play';
  const puffing = p.puffAge < 0.28;
  const puffT = puffing ? Math.sin((p.puffAge / 0.28) * Math.PI) : 0;
  ctx.save();
  ctx.translate(x, y + 30 * scale);
  ctx.scale((scale / (1 + stretch)) * f, scale * (1 + stretch));
  ctx.rotate(moving ? Math.sin(time * 16) * 0.05 : 0);
  ctx.translate(0, -30 + bob);
  ctx.lineJoin = 'round';

  const step = moving ? Math.sin(time * 18) : 0;
  const tuck = p.onGround ? 0 : 3;
  for (const [lx, ph] of [[-7, 1], [6, -1]] as const) {
    const lift = Math.max(0, step * ph) * 3 + tuck;
    const fx = lx + step * ph * 3;
    limb(ctx, lx, 25, fx, 29 - lift, 5.5, '#ffffff');
    ctx.strokeStyle = k.jersey;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(lx + (fx - lx) * 0.5 - 3, 27 - lift * 0.5);
    ctx.lineTo(lx + (fx - lx) * 0.5 + 3, 27 - lift * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#26202e';
    ctx.beginPath();
    ctx.ellipse(fx + 2.5, 30 - lift, 6.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx - 1, 29 - lift);
    ctx.lineTo(fx + 5, 28.5 - lift);
    ctx.stroke();
  }
  const cheer = mood === 'happy';
  const swing = moving ? Math.sin(time * 18) * 4 : 0;
  if (cheer) {
    limb(ctx, -12, 16, -19, 2 + Math.sin(time * 14) * 2, 5, k.jersey);
    hand(ctx, -20, 1 + Math.sin(time * 14) * 2, k.skin);
  } else {
    limb(ctx, -12, 17, -17 - swing, 22, 5, k.jersey);
    hand(ctx, -18 - swing, 23, k.skin);
  }

  const base = captainBase(side, res);
  ctx.drawImage(base, BASE_BOX.x, BASE_BOX.y, BASE_BOX.w, BASE_BOX.h);

  if (puffT > 0.01) {
    ctx.fillStyle = k.skin;
    ctx.beginPath();
    ctx.arc(24, 2, 5 + puffT * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(24, 2, 5 + puffT * 5, -1.2, 1.6);
    ctx.stroke();
  }

  drawFace(ctx, p, lookX, lookY, x, y, scale, puffT, time);

  if (cheer) {
    const wave = Math.sin(time * 14 + 1) * 2;
    limb(ctx, 12, 16, 20, 1 + wave, 5, k.jersey);
    hand(ctx, 21, wave, k.skin);
  } else if (puffT > 0) {
    limb(ctx, 11, 16, 20 + puffT * 4, 13 - puffT * 3, 5, k.jersey);
    hand(ctx, 21 + puffT * 4, 12 - puffT * 3, k.skin);
  } else {
    limb(ctx, 11, 17, 16 + swing, 22, 5, k.jersey);
    hand(ctx, 17 + swing, 23, k.skin);
  }
  if (p.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 20, sy = -36 + Math.sin(a) * 5;
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? 1.6 : 4;
        ctx.lineTo(sx + Math.cos((j * Math.PI) / 5) * r, sy + Math.sin((j * Math.PI) / 5) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, p: CaptainPose, lookX: number, lookY: number, x: number, y: number, scale: number, puffT: number, time: number): void {
  const side = p.side;
  const k = KITS[side];
  const f = p.facing;
  const mood = p.mood ?? 'play';
  const dx = (lookX - x) * f, dy = lookY - (y - 8 * scale);
  const dl = Math.hypot(dx, dy) || 1;
  const lx = (dx / dl) * 1.8, ly = (dy / dl) * 1.6;
  const closed = p.blink < 0 || mood === 'happy';
  const stunned = p.stun > 0;
  const eyes: [number, number, number][] = side === 0 ? [[7, -8, 1], [21, -8, 0.88]] : [[8, -7, 1], [21.5, -7.5, 0.9]];
  ctx.lineCap = 'round';
  for (const [ex, ey, s] of eyes) {
    const rx = 4.8 * s, ry = 5.4 * s;
    if (closed && !stunned) {
      inkStroke(ctx, mood === 'happy' ? [[ex - rx, ey + 1], [ex, ey - 3], [ex + rx, ey + 1]] : [[ex - rx, ey + 1], [ex, ey + 2.5], [ex + rx, ey + 1]], { w: 2.4, taper: 0.3, seed: 5 });
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (stunned) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let a = 0; a < 10; a += 0.4) ctx.lineTo(ex + Math.cos(a + time * 10) * a * 0.42, ey + Math.sin(a + time * 10) * a * 0.42);
      ctx.stroke();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + lx * s, ey + ly * s + 0.6, 2.3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lx * s - 0.8, ey + ly * s - 0.4, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    const lid = side === 0 ? (mood === 'sad' ? 0.35 : 0.42) : mood === 'sad' ? 0.3 : 0.55;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx + 0.4, ry + 0.4, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = k.skinShade;
    const tilt = side === 0 ? -1.6 : mood === 'sad' ? 1.4 : 0.6;
    ctx.beginPath();
    ctx.moveTo(ex - rx - 1, ey - ry - 1);
    ctx.lineTo(ex + rx + 1, ey - ry - 1);
    ctx.lineTo(ex + rx + 1, ey - ry + ry * 2 * lid - tilt);
    ctx.lineTo(ex - rx - 1, ey - ry + ry * 2 * lid + tilt);
    ctx.fill();
    ctx.restore();
    inkStroke(ctx, [[ex - rx - 0.5, ey - ry + ry * 2 * lid + tilt], [ex + rx + 0.5, ey - ry + ry * 2 * lid - tilt]], { w: 2, taper: 0.25, seed: 7 });
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  const browCol = side === 0 ? '#1f4a2a' : '#5a1a1a';
  if (side === 0) {
    const worried = mood === 'sad';
    const up = mood === 'happy' ? -3 : 0;
    inkStroke(ctx, worried ? [[1, -17], [7, -18.5], [12, -16]] : [[0.5, -18.5 + up], [7, -16.5 + up], [12.5, -13.5 + up]], { w: 3.6, taper: 0.2, seed: 21, color: browCol });
    inkStroke(ctx, worried ? [[16, -16], [21, -18.5], [27, -17]] : [[15.5, -13.5 + up], [21, -16 + up], [27, -17.5 + up]], { w: 3.2, taper: 0.2, seed: 22, color: browCol });
  } else {
    const sad = mood === 'sad';
    inkStroke(ctx, sad ? [[3, -15.5], [8, -17], [13, -16.5]] : [[3, -15.5], [8, -18.5], [13, -16]], { w: 2.2, taper: 0.3, seed: 23, color: browCol });
    inkStroke(ctx, sad ? [[17, -16.5], [22, -17], [27, -15]] : [[16.5, -18], [22, -23], [27.5, -19.5]], { w: 2.2, taper: 0.3, seed: 24, color: browCol });
  }
  if (puffT > 0.01) {
    ctx.fillStyle = '#5a1020';
    ctx.beginPath();
    ctx.ellipse(29, 5, 2.2 + puffT * 1.4, 2.6 + puffT * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    return;
  }
  if (mood === 'happy') {
    const m = smoothLoop([[7, 3], [18, 2], [28, 0], [25, 10], [16, 14], [9, 9]], 5);
    ctx.fillStyle = '#6a1424';
    ctx.fill(polyPath(m));
    ctx.save();
    ctx.clip(polyPath(m));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, -1, 26, 4.5);
    ctx.fillStyle = '#ff7a8a';
    ctx.beginPath();
    ctx.ellipse(17, 13, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (side === 0) {
      ctx.fillStyle = '#6a1424';
      ctx.fillRect(15, -1, 2.6, 4.5);
    }
    ctx.restore();
    inkStroke(ctx, m, { w: 2.2, closed: true, seed: 31 });
    return;
  }
  if (mood === 'sad') {
    inkStroke(ctx, side === 0 ? [[9, 11], [16, 7.5], [25, 9.5]] : [[10, 10], [18, 7], [26, 8.5]], { w: 2.4, taper: 0.25, seed: 32 });
    return;
  }
  if (side === 0) {
    const m = smoothLoop([[7, 4], [17, 3.5], [27.5, 2], [26, 8.5], [17, 11], [9, 9]], 5);
    const mp = polyPath(m);
    ctx.fillStyle = '#ffffff';
    ctx.fill(mp);
    ctx.save();
    ctx.clip(mp);
    ctx.strokeStyle = 'rgba(60,60,70,0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6, 6.8);
    ctx.lineTo(29, 5.6);
    for (const tx of [11, 19.5, 23.5]) {
      ctx.moveTo(tx, 2);
      ctx.lineTo(tx, 12);
    }
    ctx.stroke();
    ctx.fillStyle = '#3a1020';
    ctx.fillRect(14.6, 2, 3, 5);
    ctx.restore();
    inkStroke(ctx, m, { w: 2.2, closed: true, seed: 35 });
  } else {
    const m = smoothLine([[8, 6.5], [14, 9], [21, 8.5], [27, 3.5], [28.5, 1]], 6);
    const lower = smoothLine([[14, 9], [21, 8.5], [25, 5.5]], 4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(14, 9);
    ctx.quadraticCurveTo(20, 7.2, 25, 5.2);
    ctx.quadraticCurveTo(20, 10.6, 14, 9);
    ctx.fill();
    inkStroke(ctx, m, { w: 2.4, taper: 0.3, seed: 36 });
    inkStroke(ctx, lower, { w: 1, taper: 0.3, seed: 37 });
    inkStroke(ctx, [[27.5, -0.5], [29.5, 1.5]], { w: 1.4, taper: 0.4, seed: 38 });
  }
}

/* ================================================================== ball */

const ballCache = new Map<number, { disk: HTMLCanvasElement; gloss: HTMLCanvasElement }>();
function ballSprites(res: number): { disk: HTMLCanvasElement; gloss: HTMLCanvasElement } {
  const hit = ballCache.get(res);
  if (hit) return hit;
  const R = 16;
  const S = (R + 6) * 2;
  const disk = makeCanvas(S * res, S * res);
  const g = disk.getContext('2d')!;
  g.scale(res, res);
  g.translate(S / 2, S / 2);
  g.fillStyle = PUFF;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fill();
  const centres: Pt[] = [[0, 0], ...Array.from({ length: 5 }, (_, i) => [Math.cos((i * Math.PI * 2) / 5) * 11, Math.sin((i * Math.PI * 2) / 5) * 11] as Pt)];
  g.save();
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.clip();
  centres.forEach(([cx, cy], i) => {
    const r = i === 0 ? 5 : 4;
    g.fillStyle = PUFF_SHADE;
    g.beginPath();
    for (let j = 0; j < 5; j++) {
      const a = (j * Math.PI * 2) / 5 - Math.PI / 2 + i;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = '#a89c80';
    g.lineWidth = 0.8;
    for (let j = 0; j < 7; j++) {
      const a = (j * Math.PI * 2) / 7 + i;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * (r + 2.5), cy + Math.sin(a) * (r + 2.5));
      g.stroke();
    }
    g.fillStyle = '#8a7a5a';
    g.beginPath();
    g.arc(cx, cy, 1.1, 0, Math.PI * 2);
    g.fill();
  });
  g.restore();
  g.strokeStyle = PUFF;
  g.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * (R - 1), Math.sin(a) * (R - 1));
    g.lineTo(Math.cos(a + 0.05) * (R + 3), Math.sin(a + 0.05) * (R + 3));
    g.stroke();
  }
  const gloss = makeCanvas(S * res, S * res);
  const h = gloss.getContext('2d')!;
  h.scale(res, res);
  h.translate(S / 2, S / 2);
  const sh = h.createRadialGradient(-5, -6, 2, 0, 0, R + 1);
  sh.addColorStop(0, 'rgba(255,255,255,0.65)');
  sh.addColorStop(0.45, 'rgba(255,255,255,0)');
  sh.addColorStop(0.8, 'rgba(120,100,70,0.18)');
  sh.addColorStop(1, 'rgba(90,70,40,0.45)');
  h.fillStyle = sh;
  h.beginPath();
  h.arc(0, 0, R, 0, Math.PI * 2);
  h.fill();
  inkStroke(h, ellipsePts(0, 0, R, R, 40, 0.7), { w: 2.2, closed: true, seed: 41, vary: 0.4, color: '#4a3a30' });
  const out = { disk, gloss };
  ballCache.set(res, out);
  return out;
}

export function drawBall(ctx: CanvasRenderingContext2D, angle: number, x: number, y: number, scale = 1, res = 3): void {
  const { disk, gloss } = ballSprites(res);
  const S = 44 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.rotate(angle);
  ctx.drawImage(disk, -S / 2, -S / 2, S, S);
  ctx.restore();
  ctx.drawImage(gloss, -S / 2, -S / 2, S, S);
  ctx.restore();
}

/** Air streaks behind a fast ball. */
export function drawSpeedLines(ctx: CanvasRenderingContext2D, x: number, y: number, vx: number, vy: number): void {
  const sp = Math.hypot(vx, vy);
  if (sp < 520) return;
  const ux = -vx / sp, uy = -vy / sp;
  const a = Math.min(0.7, (sp - 520) / 600);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
  ctx.lineCap = 'round';
  for (const off of [-9, 0, 9]) {
    const px = x - uy * off, py = y + ux * off;
    ctx.lineWidth = off === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px + ux * 20, py + uy * 20);
    ctx.lineTo(px + ux * (50 - Math.abs(off)), py + uy * (50 - Math.abs(off)));
    ctx.stroke();
  }
  ctx.restore();
}

/* ======================================================= referee & snail */

/** The gnome referee on his deckchair. coin: 0..1 progress of a coin toss, or -1. */
export function drawGnome(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, coin: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  deckchair(ctx, 0, 0, 1.25, '#2f8a4a', '#fdf6e0');
  const body = new Path2D();
  body.ellipse(0, -16, 10, 10, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-12, -28, 24, 24);
  ctx.fillStyle = '#1d1726';
  for (let i = -12; i < 12; i += 5) ctx.fillRect(i, -28, 2.5, 24);
  ctx.restore();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke(body);
  ctx.fillStyle = '#ffd2b0';
  ctx.beginPath();
  ctx.arc(0, -30, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-7, -30);
  ctx.quadraticCurveTo(-8, -15, 0, -12);
  ctx.quadraticCurveTo(8, -15, 7, -30);
  ctx.quadraticCurveTo(0, -25, -7, -30);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9a8a';
  ctx.beginPath();
  ctx.arc(1, -29, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(-4, -33, 2, 2);
  ctx.fillRect(3, -33, 2, 2);
  ctx.fillStyle = '#d8302a';
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.quadraticCurveTo(-2, -50, 9 + Math.sin(time * 2) * 1.5, -54);
  ctx.quadraticCurveTo(4, -44, 8, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const up = coin >= 0 && coin < 1;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -20);
  ctx.lineTo(15, up ? -28 : -14);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (coin >= 0) {
    const t = Math.min(1, coin);
    const cy = -30 - Math.sin(t * Math.PI) * 46;
    const w = Math.abs(Math.cos(t * 18)) * 4 + 0.6;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.ellipse(16, cy, w, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = GOLD_DARK;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSnail(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x - 80, y + 0.5);
  ctx.stroke();
  ctx.translate(x, y);
  const stretch = 1 + Math.sin(time * 1.4) * 0.06;
  ctx.fillStyle = '#c9d58a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9 * stretch, 0);
  ctx.quadraticCurveTo(0, -4, 9 * stretch, -2);
  ctx.quadraticCurveTo(13 * stretch, -8, 10 * stretch, -10);
  ctx.quadraticCurveTo(7, -5, 7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10 * stretch, -9);
  ctx.lineTo(12 * stretch, -15);
  ctx.moveTo(11 * stretch, -9);
  ctx.lineTo(15 * stretch, -14);
  ctx.stroke();
  blob(ctx, -1, -7, 7, 6.5, '#d9894a', 1.2);
  ctx.strokeStyle = '#7a3e16';
  ctx.beginPath();
  for (let a = 0; a < 8; a += 0.4) ctx.lineTo(-1 + Math.cos(a) * a * 0.7, -7 + Math.sin(a) * a * 0.7);
  ctx.stroke();
  ctx.fillStyle = MINT;
  ctx.fillRect(5, -6, 5, 2.4);
  ctx.restore();
}

/* ============================================================== widgets */

export type IconGlyph = 'sound' | 'mute' | 'pause' | 'back';

/** Square bevelled icon button: gold face, blue glyph. */
export function iconButton(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, glyph: IconGlyph, hover = 0): void {
  bevelBar(ctx, x, y - hover * 2, s, s, { r: 7, top: '#ffd84a', bottom: '#f0a800', bevel: '#fff0a0', outline: '#7a4a00', glow: hover });
  const cx = x + s / 2, cy = y + s / 2 - hover * 2;
  ctx.save();
  ctx.fillStyle = BLUE;
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (glyph === 'pause') {
    ctx.fillRect(cx - 7, cy - 8, 5, 16);
    ctx.fillRect(cx + 2, cy - 8, 5, 16);
  } else if (glyph === 'back') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy);
    ctx.lineTo(cx + 1, cy - 9);
    ctx.lineTo(cx + 1, cy - 4);
    ctx.lineTo(cx + 9, cy - 4);
    ctx.lineTo(cx + 9, cy + 4);
    ctx.lineTo(cx + 1, cy + 4);
    ctx.lineTo(cx + 1, cy + 9);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 4);
    ctx.lineTo(cx - 5, cy - 4);
    ctx.lineTo(cx + 1, cy - 9);
    ctx.lineTo(cx + 1, cy + 9);
    ctx.lineTo(cx - 5, cy + 4);
    ctx.lineTo(cx - 10, cy + 4);
    ctx.closePath();
    ctx.fill();
    if (glyph === 'sound') {
      ctx.beginPath();
      ctx.arc(cx + 2, cy, 5, -0.8, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 2, cy, 9.5, -0.8, 0.8);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#d8302a';
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 5);
      ctx.lineTo(cx + 11, cy + 5);
      ctx.moveTo(cx + 11, cy - 5);
      ctx.lineTo(cx + 4, cy + 5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Grey keyboard key with a label (or an arrow). */
export function keyCap(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, size = 30): void {
  const w = label.length > 2 && !label.startsWith('arrow') ? Math.max(size, label.length * size * 0.32 + 14) : size;
  const h = size * 0.86;
  const x = cx - w / 2, y = cy - h / 2;
  ctx.save();
  ctx.fillStyle = '#5a6070';
  ctx.beginPath();
  ctx.roundRect(x, y + 3, w, h, 5);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfd4de');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#3a4050';
  ctx.stroke();
  ctx.fillStyle = '#1d1726';
  if (label.startsWith('arrow')) {
    const dir = label.slice(5);
    const a = dir === 'left' ? Math.PI : dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : 0;
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(size * 0.2, 0);
    ctx.lineTo(-size * 0.12, -size * 0.18);
    ctx.lineTo(-size * 0.12, size * 0.18);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = '900 ' + Math.round(size * (label.length > 2 ? 0.34 : 0.46)) + 'px ' + UI_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 1);
  }
  ctx.restore();
}

/** A round score pip: an inset socket that fills with a glossy team-colour ball. */
export function pip(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, filled: boolean, color: string, pop = 0): void {
  const rr = r * (1 + pop * 0.4);
  ctx.save();
  ctx.fillStyle = 'rgba(5,16,45,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.stroke();
  if (filled) {
    const g = ctx.createRadialGradient(cx - rr * 0.35, cy - rr * 0.4, 0.5, cx, cy, rr);
    g.addColorStop(0, mix(color, '#ffffff', 0.7));
    g.addColorStop(0.5, color);
    g.addColorStop(1, mix(color, '#000000', 0.35));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rr - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.stroke();
  }
  ctx.restore();
}

/** The golden watering-can trophy. (x, y) is the bottom centre of its plinth. */
export function drawTrophy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  const pg = ctx.createLinearGradient(-26, 0, 26, 0);
  pg.addColorStop(0, '#5a3a24');
  pg.addColorStop(0.5, '#8a5a34');
  pg.addColorStop(1, '#4a2a18');
  ctx.fillStyle = pg;
  ctx.fillRect(-26, -16, 52, 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-26, -16, 52, 16);
  ctx.fillStyle = '#e8d090';
  ctx.fillRect(-18, -12, 36, 8);
  ctx.fillStyle = '#5a3a24';
  ctx.font = '900 6px ' + UI_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PITCH CUP', 0, -8);
  const gold = (x0: number, y0: number, x1: number, y1: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#fff6b0');
    g.addColorStop(0.35, GOLD);
    g.addColorStop(1, GOLD_DARK);
    return g;
  };
  ctx.fillStyle = gold(0, -60, 0, -20);
  ctx.beginPath();
  ctx.moveTo(14, -32);
  ctx.lineTo(42, -62);
  ctx.lineTo(46, -58);
  ctx.lineTo(18, -24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6a4800';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(46, -62, 5, 8, -0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const body = new Path2D();
  body.moveTo(-20, -18);
  body.lineTo(-18, -54);
  body.quadraticCurveTo(0, -60, 18, -54);
  body.lineTo(20, -18);
  body.closePath();
  ctx.fillStyle = gold(-20, -60, 20, -18);
  ctx.fill(body);
  ctx.stroke(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-13, -56, 5, 40);
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = GOLD_DARK;
  ctx.beginPath();
  ctx.moveTo(-16, -54);
  ctx.quadraticCurveTo(-4, -80, 14, -54);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  const tw = (Math.sin(time * 5) + 1) / 2;
  ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + tw * 0.6) + ')';
  ctx.beginPath();
  const sx = -6, sy = -44, r = 3 + tw * 4;
  ctx.moveTo(sx, sy - r);
  ctx.lineTo(sx + r * 0.25, sy - r * 0.25);
  ctx.lineTo(sx + r, sy);
  ctx.lineTo(sx + r * 0.25, sy + r * 0.25);
  ctx.lineTo(sx, sy + r);
  ctx.lineTo(sx - r * 0.25, sy + r * 0.25);
  ctx.lineTo(sx - r, sy);
  ctx.lineTo(sx - r * 0.25, sy - r * 0.25);
  ctx.fill();
  ctx.restore();
}

export function padlock(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#7a8090';
  ctx.beginPath();
  ctx.arc(0, -6, 6, Math.PI, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(-6, 0);
  ctx.lineTo(-6, -6);
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -2, 0, 12);
  g.addColorStop(0, '#ffe680');
  g.addColorStop(1, GOLD_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-9, -2, 18, 14, 3);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#5a3a00';
  ctx.stroke();
  ctx.fillStyle = '#5a3a00';
  ctx.beginPath();
  ctx.arc(0, 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1, 4, 2, 4);
  ctx.restore();
}
