import {
  BALL_R, FLOOR, GOAL_BOTTOM, GOAL_DEPTH, H, PLAYER_R, W,
  type Ball, type Player, type Side,
} from './physics';

export const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';

export interface Palette {
  name: string;
  body: string;
  light: string;
  dark: string;
  petal: string;
}

export const PALETTES: [Palette, Palette] = [
  { name: 'FERN', body: '#58d6a0', light: '#b4f5d6', dark: '#1d7a58', petal: '#3fc48c' },
  { name: 'POPPY', body: '#ff8a6e', light: '#ffd0bf', dark: '#a8382e', petal: '#ff6f5a' },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Sky, hills, hedge and lawn, painted once into an offscreen canvas. */
export function paintBackdrop(scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);

  const sky = g.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, '#26306b');
  sky.addColorStop(0.45, '#7a4f9e');
  sky.addColorStop(0.8, '#f08a6a');
  sky.addColorStop(1, '#ffc78a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, FLOOR);

  const rand = mulberry(7);
  g.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) {
    const y = rand() * 200;
    g.globalAlpha = (1 - y / 220) * (0.3 + rand() * 0.6);
    const s = rand() < 0.15 ? 2 : 1.2;
    g.fillRect(rand() * W, y, s, s);
  }
  g.globalAlpha = 1;

  const sunX = W * 0.5;
  const sunY = 330;
  const glow = g.createRadialGradient(sunX, sunY, 20, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,236,170,0.75)');
  glow.addColorStop(1, 'rgba(255,200,150,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, FLOOR);
  g.fillStyle = '#ffe9a8';
  g.beginPath();
  g.arc(sunX, sunY, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(240,130,110,0.5)';
  for (let i = 0; i < 4; i++) g.fillRect(sunX - 80, sunY + 8 + i * 14, 160, 4 + i);

  hills(g, 360, 46, '#6b4f8f', 0.006, 1);
  hills(g, 392, 34, '#4a5f8c', 0.011, 2);
  hills(g, 420, 26, '#2f6c5d', 0.017, 3);

  // Hedge with round shrubs and a picket fence.
  g.fillStyle = '#255a3f';
  for (let x = -20; x < W + 40; x += 38) {
    const r = 26 + ((x * 13) % 11);
    g.beginPath();
    g.arc(x, 440, r, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f4e3c8';
  for (let x = 90; x < W - 80; x += 22) {
    if (Math.abs(x - W / 2) < 30) continue;
    g.beginPath();
    g.moveTo(x, 452);
    g.lineTo(x, 428);
    g.lineTo(x + 5, 422);
    g.lineTo(x + 10, 428);
    g.lineTo(x + 10, 452);
    g.fill();
  }
  g.fillRect(84, 434, W - 168, 4);
  g.fillRect(84, 446, W - 168, 4);

  // Lawn with mown stripes.
  const lawn = g.createLinearGradient(0, FLOOR - 16, 0, H);
  lawn.addColorStop(0, '#6fcf5a');
  lawn.addColorStop(1, '#2f8a3a');
  g.fillStyle = lawn;
  g.fillRect(0, FLOOR - 14, W, H - FLOOR + 14);
  g.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = 0; x < W; x += 120) {
    g.beginPath();
    g.moveTo(x, FLOOR - 14);
    g.lineTo(x + 60, FLOOR - 14);
    g.lineTo(x + 50, H);
    g.lineTo(x - 30, H);
    g.fill();
  }
  // Centre line and chalk circle.
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W / 2, FLOOR - 12);
  g.lineTo(W / 2, H);
  g.stroke();
  g.beginPath();
  g.ellipse(W / 2, FLOOR + 18, 90, 16, 0, 0, Math.PI * 2);
  g.stroke();
  // Grass tufts along the edge.
  g.fillStyle = '#86e06a';
  for (let x = 0; x < W; x += 9) {
    const h = 6 + rand() * 8;
    g.beginPath();
    g.moveTo(x, FLOOR - 12);
    g.lineTo(x + 3, FLOOR - 12 - h);
    g.lineTo(x + 6, FLOOR - 12);
    g.fill();
  }
  // Daisies scattered on the lawn.
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    const y = FLOOR + 6 + rand() * (H - FLOOR - 12);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.beginPath();
      g.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 2, 2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ffd24a';
    g.beginPath();
    g.arc(x, y, 1.6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function hills(g: CanvasRenderingContext2D, base: number, amp: number, color: string, freq: number, seed: number): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, FLOOR);
  for (let x = 0; x <= W; x += 8) {
    const y = base - amp * (0.6 * Math.sin(x * freq + seed) + 0.4 * Math.sin(x * freq * 2.3 + seed * 3));
    g.lineTo(x, y);
  }
  g.lineTo(W, FLOOR);
  g.closePath();
  g.fill();
}

function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tulip-cup goal on the given wall. `side` is the defender (0 = left wall). */
export function drawGoal(ctx: CanvasRenderingContext2D, side: Side, top: number, pal: Palette, flash: number, time: number): void {
  ctx.save();
  if (side === 1) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  // Stem and leaves.
  ctx.strokeStyle = '#2d7a3a';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(26, GOAL_BOTTOM + 6);
  ctx.quadraticCurveTo(40, (GOAL_BOTTOM + FLOOR) / 2, 22, FLOOR - 4);
  ctx.stroke();
  ctx.fillStyle = '#3f9c48';
  leaf(ctx, 30, GOAL_BOTTOM + 50, 34, -0.5);
  leaf(ctx, 30, GOAL_BOTTOM + 70, 28, 0.6 + Math.PI);

  // Cup interior with a woven net of vines.
  const depth = GOAL_DEPTH;
  const inner = ctx.createLinearGradient(0, 0, depth, 0);
  inner.addColorStop(0, 'rgba(20,10,40,0.85)');
  inner.addColorStop(1, 'rgba(60,30,80,0.35)');
  ctx.fillStyle = inner;
  ctx.fillRect(0, top, depth, GOAL_BOTTOM - top);
  ctx.strokeStyle = 'rgba(160,230,150,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let y = top + 8; y < GOAL_BOTTOM; y += 14) {
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(depth / 2, y + 5, depth, y);
  }
  for (let x = 10; x < depth; x += 14) {
    ctx.moveTo(x, top);
    ctx.lineTo(x - 4, GOAL_BOTTOM);
  }
  ctx.stroke();
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,240,180,${flash * 0.7})`;
    ctx.fillRect(0, top, depth, GOAL_BOTTOM - top);
  }

  // Back petal on the wall.
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(0, top - 20);
  ctx.quadraticCurveTo(18, (top + GOAL_BOTTOM) / 2, 0, GOAL_BOTTOM + 16);
  ctx.lineTo(0, top - 20);
  ctx.fill();

  // The two lips the puffball bounces off: fat petals with curled tips.
  lip(ctx, top, -1, pal, time);
  lip(ctx, GOAL_BOTTOM, 1, pal, time);
  ctx.restore();
}

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.35, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.35, 0, 0);
  ctx.fill();
  ctx.restore();
}

function lip(ctx: CanvasRenderingContext2D, y: number, dir: number, pal: Palette, time: number): void {
  const wob = Math.sin(time * 2 + y) * 1.5;
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(-4, y - 9);
  ctx.quadraticCurveTo(GOAL_DEPTH * 0.6, y - 12 - dir * 4, GOAL_DEPTH + 8, y + wob - dir * 6);
  ctx.quadraticCurveTo(GOAL_DEPTH * 0.6, y + 12 - dir * 2, -4, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.petal;
  ctx.beginPath();
  ctx.moveTo(-4, y - 6);
  ctx.quadraticCurveTo(GOAL_DEPTH * 0.6, y - 9 - dir * 4, GOAL_DEPTH + 4, y + wob - dir * 5);
  ctx.quadraticCurveTo(GOAL_DEPTH * 0.6, y + 7 - dir * 2, -4, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(GOAL_DEPTH * 0.4, y - 3, GOAL_DEPTH * 0.3, 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const h = Math.max(0, FLOOR - y);
  const k = Math.max(0.25, 1 - h / 360);
  ctx.fillStyle = `rgba(20,40,20,${0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(x, FLOOR - 2, r * k * 1.1, r * 0.25 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A round, fluffy puffer. `look` is the point its eyes follow. */
export function drawPuffer(
  ctx: CanvasRenderingContext2D,
  p: Pick<Player, 'side' | 'facing' | 'squash' | 'puffAge' | 'blink' | 'stun' | 'onGround' | 'vy'>,
  x: number,
  y: number,
  pal: Palette,
  lookX: number,
  lookY: number,
  time: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y + PLAYER_R * scale);
  const s = p.squash;
  const air = p.onGround ? 0 : Math.max(-0.12, Math.min(0.12, -p.vy / 6000));
  const sx = (1 + s * 0.22 - air) * scale;
  const sy = (1 - s * 0.22 + air) * scale;
  ctx.scale(sx, sy);
  ctx.translate(0, -PLAYER_R);
  const r = PLAYER_R;
  const puffing = p.puffAge < 0.28;
  const bulge = puffing ? Math.sin((p.puffAge / 0.28) * Math.PI) * 4 : 0;

  // Feet.
  ctx.fillStyle = pal.dark;
  const step = p.onGround ? Math.sin(time * 14) * 2 : 0;
  ctx.beginPath();
  ctx.ellipse(-11 + step, r - 3, 9, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(11 - step, r - 3, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy silhouette: dark rim, then body bumps, then a soft highlight.
  const bumps = 14;
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? pal.dark : pal.body;
    const grow = pass === 0 ? 2.5 : 0;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4 + grow + bulge * 0.5, 0, Math.PI * 2);
    for (let i = 0; i < bumps; i++) {
      const a = (i / bumps) * Math.PI * 2 + Math.sin(time * 3 + i) * 0.03;
      const bx = Math.cos(a) * (r - 6);
      const by = Math.sin(a) * (r - 6);
      ctx.moveTo(bx + 8 + grow, by);
      ctx.arc(bx, by, 8 + grow, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  const hi = ctx.createRadialGradient(-9, -12, 2, -4, -6, r);
  hi.addColorStop(0, pal.light);
  hi.addColorStop(0.6, 'rgba(255,255,255,0)');
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
  ctx.fill();

  // Head sprout: a leaf for Fern, a petal pair for Poppy.
  ctx.fillStyle = p.side === 0 ? '#2f9e5a' : '#e2475a';
  ctx.save();
  ctx.translate(2, -r + 1);
  ctx.rotate(Math.sin(time * 4) * 0.15);
  leaf(ctx, 0, 0, 18, -1.2);
  if (p.side === 1) leaf(ctx, 0, 0, 15, -2.1);
  ctx.restore();

  // Face, turned towards the facing direction.
  const f = p.facing;
  const ex = f * 6;
  const dx = lookX - x;
  const dy = lookY - y;
  const dl = Math.hypot(dx, dy) || 1;
  const pupX = (dx / dl) * 2.6;
  const pupY = (dy / dl) * 2.6;
  const blinking = p.blink < 0;
  const dizzy = p.stun > 0;
  for (const off of [-9, 9]) {
    const cx = ex + off;
    const cy = -5;
    if (blinking) {
      ctx.strokeStyle = '#21142a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 6.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#21142a';
    if (dizzy) {
      ctx.strokeStyle = '#21142a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, time * 12, time * 12 + 4.5);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx + pupX, cy + pupY, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + pupX + 1.2, cy + pupY - 1.4, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Cheeks puff out on a gust.
  ctx.fillStyle = 'rgba(255,120,140,0.55)';
  const cheek = 4.5 + bulge;
  ctx.beginPath();
  ctx.ellipse(ex - 15, 6, cheek, cheek * 0.7, 0, 0, Math.PI * 2);
  ctx.ellipse(ex + 15, 6, cheek, cheek * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#21142a';
  if (puffing) {
    ctx.beginPath();
    ctx.ellipse(ex + f * 4, 9, 4, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#21142a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(ex, 6, 5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/** The puffball: a dandelion-like seed head with spinning fluff spokes. */
export function drawBall(ctx: CanvasRenderingContext2D, b: Pick<Ball, 'angle' | 'lastTouch'>, x: number, y: number, time: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const r = BALL_R;
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.2);
  glow.addColorStop(0, 'rgba(255,250,220,0.55)');
  glow.addColorStop(1, 'rgba(255,250,220,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(b.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.2;
  const spokes = 18;
  ctx.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const len = r + 4 + Math.sin(time * 6 + i * 1.7) * 1.2;
    ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const len = r + 4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * len, Math.sin(a) * len, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.lastTouch === 0 ? '#9cf0c8' : b.lastTouch === 1 ? '#ffc0ae' : '#ffe7a0';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,80,40,0.45)';
  ctx.beginPath();
  ctx.arc(1.5, 1.5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  opts: { align?: CanvasTextAlign; stroke?: string; weight?: string; line?: number } = {},
): void {
  ctx.font = `${opts.weight ?? 'bold'} ${size}px ${FONT}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = 'middle';
  if (opts.stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.line ?? Math.max(3, size / 6);
    ctx.strokeStyle = opts.stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Wooden garden sign used for panels and the scoreboard. */
export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, x + 3, y + 5, w, h, 14);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#fff6df');
  g.addColorStop(1, '#f1dcb4');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#7a5235';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** Wobbly two-tone logo text. */
export function logo(ctx: CanvasRenderingContext2D, str: string, cx: number, y: number, size: number, time: number, colors: [string, string]): void {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const widths = [...str].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + (str.length - 1) * 2;
  let x = cx - total / 2;
  [...str].forEach((ch, i) => {
    const wy = y + Math.sin(time * 2.4 + i * 0.55) * 4;
    const rot = Math.sin(time * 1.8 + i) * 0.04;
    ctx.save();
    ctx.translate(x + widths[i] / 2, wy);
    ctx.rotate(rot);
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.26;
    ctx.strokeStyle = '#2a1540';
    ctx.strokeText(ch, -widths[i] / 2, 4);
    ctx.lineWidth = size * 0.18;
    ctx.strokeText(ch, -widths[i] / 2, 0);
    const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    const c = colors[i % 2];
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(0.55, c);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.fillText(ch, -widths[i] / 2, 0);
    ctx.restore();
    x += widths[i] + 2;
  });
}

export { lerp };
