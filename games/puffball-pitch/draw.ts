import {
  BALL_R, FLOOR, GOAL_BOTTOM, GOAL_DEPTH, H, PLAYER_R, W,
  type Ball, type Player, type Side,
} from './physics';
import {
  cloud, ellipsePath, eyes, grass, hills, hudText, inked, lightOf, mix, mouth, rng, shadowOf, silhouette, sky,
  wobblyRect, type Box,
} from './flash-art';

/** One ink for the whole garden: characters, props, letters and UI. */
export const INK = '#2b1508';
export const SUN = '#ffcf2e';
export const CREAM = '#fff3cf';
export const WOOD = '#d98b45';
export const LIME = '#7bd23a';

export interface Palette {
  name: string;
  /** Puffer body. */
  body: string;
  /** Lit tone for labels on dark. */
  light: string;
  /** Deep tone for text on cream. */
  dark: string;
  /** Tulip petal colour of the goal this puffer defends. */
  petal: string;
}

export const PALETTES: [Palette, Palette] = [
  { name: 'FERN', body: '#2fd3b4', light: '#b9f6e8', dark: '#127a6a', petal: '#3cc8e6' },
  { name: 'POPPY', body: '#ff7a3d', light: '#ffd2b8', dark: '#b33a12', petal: '#ff4f86' },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function canvas(scale: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  return [c, g];
}

/** The sky alone (one gradient), cached. Clouds, sun and sunburst go on top of it each frame. */
export function paintSky(scale: number): HTMLCanvasElement {
  const [c, g] = canvas(scale);
  sky(g, W, FLOOR, '#2fb2ff', '#d8f6ff');
  return c;
}

/** Hills, trees, hedge, picket fence and the mown lawn, cached on a transparent canvas. */
export function paintGarden(scale: number, pitch: boolean): HTMLCanvasElement {
  const [c, g] = canvas(scale);
  hills(g, W, H, 360, 30, mix('#a6e36b', '#d8f6ff', 0.35), { seed: 4, ink: null, rim: false });
  // Lollipop trees peeking over the far hills.
  for (const [x, y, s] of [[120, 352, 34], [190, 362, 26], [790, 350, 36], [858, 364, 24], [520, 372, 22]] as const) {
    g.lineWidth = 3;
    g.strokeStyle = '#7a4a22';
    g.fillStyle = '#a0642d';
    g.fillRect(x - 4, y, 8, 40);
    inked(g, ellipsePath(x, y - s * 0.6, s, s), '#58b83a', { b: { x: x - s, y: y - s * 1.6, w: s * 2, h: s * 2 }, ink: '#2f6a1e', line: 3, shade: 0.16, gloss: false });
  }
  hills(g, W, H, 404, 18, '#8fd94e', { seed: 11, ink: '#3f8a22', tufts: true });

  // Round hedge bushes along the back of the pitch.
  const rnd = rng(31);
  const hedge = new Path2D();
  for (let x = -20; x < W + 40; x += 34) {
    const r = 22 + rnd() * 8;
    hedge.moveTo(x + r, 432);
    hedge.arc(x, 432, r, 0, Math.PI * 2);
  }
  hedge.rect(-20, 432, W + 40, 40);
  g.save();
  g.lineWidth = 5;
  g.strokeStyle = '#1f5a1a';
  g.lineJoin = 'round';
  g.stroke(hedge);
  g.fillStyle = '#3f9e2e';
  g.fill(hedge);
  g.clip(hedge);
  g.fillStyle = '#58b83a';
  g.translate(-4, -8);
  g.fill(hedge);
  g.restore();

  if (pitch) picketFence(g, 84, W - 84, 424, 462);

  // Lawn: scalloped grass edge, then mown stripes in two greens.
  grass(g, W, FLOOR - 10, H - FLOOR + 20, LIME, '#2a5a14');
  g.save();
  const lawn = new Path2D();
  lawn.rect(0, FLOOR + 4, W, H - FLOOR);
  g.clip(lawn);
  g.fillStyle = '#69c93b';
  for (let x = -40; x < W + 40; x += 120) {
    g.beginPath();
    g.moveTo(x, FLOOR + 2);
    g.lineTo(x + 60, FLOOR + 2);
    g.lineTo(x + 40, H);
    g.lineTo(x - 30, H);
    g.fill();
  }
  if (pitch) {
    g.strokeStyle = '#ffffff';
    g.globalAlpha = 0.85;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(W / 2, FLOOR + 6);
    g.lineTo(W / 2, H);
    g.stroke();
    g.beginPath();
    g.ellipse(W / 2, FLOOR + 30, 96, 18, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  }
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = '#2a5a14';
  g.beginPath();
  g.moveTo(0, FLOOR + 4);
  g.stroke();
  // Daisies on the lawn: flat white petals with ink.
  const r2 = rng(77);
  for (let i = 0; i < 16; i++) {
    const x = 20 + r2() * (W - 40);
    const y = FLOOR + 16 + r2() * (H - FLOOR - 26);
    daisy(g, x, y, 4 + r2() * 1.5);
  }
  return c;
}

function daisy(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const p = new Path2D();
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    p.moveTo(x + Math.cos(a) * s + s * 0.55, y + Math.sin(a) * s * 0.7);
    p.ellipse(x + Math.cos(a) * s, y + Math.sin(a) * s * 0.7, s * 0.55, s * 0.45, a, 0, Math.PI * 2);
  }
  g.lineWidth = 2;
  g.strokeStyle = '#2a5a14';
  g.stroke(p);
  g.fillStyle = '#ffffff';
  g.fill(p);
  g.fillStyle = SUN;
  g.beginPath();
  g.arc(x, y, s * 0.45, 0, Math.PI * 2);
  g.fill();
}

function picketFence(g: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number): void {
  const wood = '#fff6e0';
  const ink = '#6a4a3a';
  g.save();
  g.lineJoin = 'round';
  for (const ry of [top + 12, bottom - 16]) {
    const rail = wobblyRect(x0 - 4, ry, x1 - x0 + 8, 7, 3);
    inked(g, rail, wood, { b: { x: x0, y: ry, w: x1 - x0, h: 7 }, ink, line: 2.5, shade: 0.3, gloss: false });
  }
  for (let x = x0; x < x1; x += 24) {
    if (Math.abs(x + 6 - W / 2) < 26) continue;
    const p = new Path2D();
    p.moveTo(x, bottom);
    p.lineTo(x, top + 6);
    p.lineTo(x + 6, top - 2);
    p.lineTo(x + 12, top + 6);
    p.lineTo(x + 12, bottom);
    p.closePath();
    inked(g, p, wood, { b: { x, y: top, w: 12, h: bottom - top }, ink, line: 2.5, shade: 0.22, gloss: false });
  }
  g.restore();
}

/** A flat cartoon sun with a solid halo ring (no glow). */
export function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, time: number): void {
  ctx.save();
  ctx.fillStyle = '#fff6b0';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.35 + Math.sin(time * 2) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  inked(ctx, ellipsePath(x, y, r, r), SUN, { b: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, ink: '#d98a14', line: 4, shade: 0.1 });
  ctx.restore();
}

const CLOUDS: [number, number, number, number][] = [[140, 90, 46, 1], [520, 58, 34, 2], [760, 150, 40, 3], [330, 180, 28, 4]];

/** Puffy clouds drifting slowly across the sky. */
export function drawClouds(ctx: CanvasRenderingContext2D, time: number): void {
  for (const [x, y, s, seed] of CLOUDS) {
    const span = W + s * 4;
    const cx = ((x + time * (6 + seed * 2)) % span + span) % span - s * 2;
    cloud(ctx, cx, y, s, { seed });
  }
}

/* ------------------------------------------------------------------ goals */

/** A tulip-cup goal on the given wall. side is the defender (0 = left wall). */
export function drawGoal(ctx: CanvasRenderingContext2D, side: Side, top: number, pal: Palette, flash: number, time: number): void {
  ctx.save();
  if (side === 1) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  const petal = pal.petal;
  // Stem and two leaves.
  const stem = new Path2D();
  stem.moveTo(24, GOAL_BOTTOM + 10);
  stem.quadraticCurveTo(42, (GOAL_BOTTOM + FLOOR) / 2, 22, FLOOR + 4);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.stroke(stem);
  ctx.strokeStyle = '#4fb52a';
  ctx.lineWidth = 8;
  ctx.stroke(stem);
  leaf(ctx, 32, GOAL_BOTTOM + 58, 46, -0.55);
  leaf(ctx, 28, GOAL_BOTTOM + 78, 36, Math.PI + 0.7);

  // The cup: shadowy inside with veins, and the back petal pointing out of it.
  const mid = (top + GOAL_BOTTOM) / 2;
  const inside = new Path2D();
  inside.moveTo(-10, top);
  inside.lineTo(34, top);
  inside.quadraticCurveTo(GOAL_DEPTH + 8, mid, 34, GOAL_BOTTOM);
  inside.lineTo(-10, GOAL_BOTTOM);
  inside.closePath();
  ctx.fillStyle = mix(petal, INK, 0.55);
  ctx.fill(inside);
  ctx.save();
  ctx.clip(inside);
  ctx.strokeStyle = mix(petal, INK, 0.38);
  ctx.lineWidth = 3;
  for (let x = 14; x < GOAL_DEPTH; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + 6, (top + GOAL_BOTTOM) / 2, x, GOAL_BOTTOM);
    ctx.stroke();
  }
  if (flash > 0) {
    ctx.globalAlpha = Math.min(1, flash * 1.2);
    ctx.fillStyle = lightOf(petal, 0.6);
    ctx.fillRect(-10, top, GOAL_DEPTH + 10, GOAL_BOTTOM - top);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke(inside);
  const back = new Path2D();
  back.moveTo(-8, top + 6);
  back.bezierCurveTo(18, top + 14, 34, mid - 18, 44, mid);
  back.bezierCurveTo(34, mid + 18, 18, GOAL_BOTTOM - 14, -8, GOAL_BOTTOM - 6);
  back.closePath();
  inked(ctx, back, shadowOf(petal, 0.22), { b: { x: -8, y: top, w: 52, h: GOAL_BOTTOM - top }, ink: INK, line: 3, shade: 0.18, gloss: false });

  // The two lips the puffball bounces off: fat petals curling outward.
  lip(ctx, top, -1, petal, time);
  lip(ctx, GOAL_BOTTOM, 1, petal, time);
  ctx.restore();
}

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const p = new Path2D();
  p.moveTo(0, 0);
  p.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0);
  p.quadraticCurveTo(len * 0.5, len * 0.3, 0, 0);
  inked(ctx, p, '#58c03a', { b: { x: 0, y: -len * 0.25, w: len, h: len * 0.4 }, ink: INK, line: 3, shade: 0.25, gloss: false });
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#2f7a1e';
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -1);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.08, len * 0.82, -1);
  ctx.stroke();
  ctx.restore();
}

function lip(ctx: CanvasRenderingContext2D, y: number, dir: number, petal: string, time: number): void {
  const wob = Math.sin(time * 2 + y) * 1.5;
  const inner = y - dir * 10;
  const tipX = GOAL_DEPTH + 14;
  const p = new Path2D();
  p.moveTo(-8, inner);
  p.bezierCurveTo(GOAL_DEPTH * 0.5, inner, GOAL_DEPTH * 0.9, y, tipX, y + dir * 14 + wob);
  p.bezierCurveTo(GOAL_DEPTH * 0.7, y + dir * 26, 10, y + dir * 32, -8, y + dir * 26);
  p.closePath();
  const y0 = Math.min(inner, y + dir * 32), y1 = Math.max(inner, y + dir * 32);
  inked(ctx, p, petal, { b: { x: -8, y: y0, w: GOAL_DEPTH + 22, h: y1 - y0 }, ink: INK, line: 3.5, shade: 0.2 });
}

/** Small tulip head on a stem, for icons. */
export function tulipIcon(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + s * 1.1);
  ctx.stroke();
  ctx.strokeStyle = '#4fb52a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const p = new Path2D();
  p.moveTo(x - s * 0.8, y - s * 0.8);
  p.lineTo(x - s * 0.4, y - s * 0.35);
  p.lineTo(x, y - s * 0.95);
  p.lineTo(x + s * 0.4, y - s * 0.35);
  p.lineTo(x + s * 0.8, y - s * 0.8);
  p.quadraticCurveTo(x + s * 0.9, y + s * 0.5, x, y + s * 0.45);
  p.quadraticCurveTo(x - s * 0.9, y + s * 0.5, x - s * 0.8, y - s * 0.8);
  p.closePath();
  inked(ctx, p, color, { b: { x: x - s, y: y - s, w: s * 2, h: s * 1.5 }, ink: INK, line: 2.5, shade: 0.18 });
  ctx.restore();
}

/** Flat cast shadow on the lawn: ink at 22% alpha, shrinking with height. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const h = Math.max(0, FLOOR - y);
  const k = Math.max(0.3, 1 - h / 360);
  ctx.save();
  ctx.globalAlpha = 0.22 * k + 0.04;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, FLOOR + 2, r * k * 1.05, r * 0.24 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ puffers */

/** Scalloped fluffy outline: a ring of bumps, so the silhouette reads as fur, not a ball. */
function fluffPath(r: number, bumps: number, phase: number, puff: number): Path2D {
  const p = new Path2D();
  const R = r - 3 + puff;
  for (let i = 0; i <= bumps; i++) {
    const a = (i / bumps) * Math.PI * 2 + phase;
    const x = Math.cos(a) * R;
    const y = Math.sin(a) * R * 0.96;
    if (i === 0) {
      p.moveTo(x, y);
      continue;
    }
    const am = a - Math.PI / bumps;
    const out = R + 7.5 + puff * 0.4;
    p.quadraticCurveTo(Math.cos(am) * out, Math.sin(am) * out * 0.96, x, y);
  }
  p.closePath();
  return p;
}

export type Mood = 'play' | 'happy' | 'sad';

export type PufferPose = Pick<Player, 'side' | 'facing' | 'squash' | 'puffAge' | 'blink' | 'stun' | 'onGround' | 'vy'> & { vx?: number; mood?: Mood };

/** A round, fluffy puffer. lookX/lookY is the point its eyes follow. */
export function drawPuffer(
  ctx: CanvasRenderingContext2D,
  p: PufferPose,
  x: number,
  y: number,
  pal: Palette,
  lookX: number,
  lookY: number,
  time: number,
  scale = 1,
): void {
  const r = PLAYER_R;
  const moving = p.onGround && Math.abs(p.vx ?? 0) > 40;
  const bob = p.onGround && !moving ? Math.sin(time * Math.PI * 4 + p.side * 1.3) * 1.6 : 0;
  const wobble = moving ? Math.sin(time * 18) * 0.08 : 0;
  const s = p.squash;
  const air = p.onGround ? 0 : Math.max(-0.14, Math.min(0.16, -p.vy / 5000));
  const stretch = -s * 0.3 + air;
  ctx.save();
  ctx.translate(x, y + r * scale);
  ctx.scale(scale / (1 + stretch), scale * (1 + stretch));
  ctx.rotate(wobble);
  ctx.translate(0, -r + bob);

  const f = p.facing;
  const puffing = p.puffAge < 0.28;
  const puffT = puffing ? Math.sin((p.puffAge / 0.28) * Math.PI) : 0;
  const line = 3.2;

  const step = moving ? Math.sin(time * 18) * 3 : 0;
  const feet = [ellipsePath(-12 + step, r - 1, 10, 7), ellipsePath(12 - step, r - 1, 10, 7)];
  const handY = puffing ? -2 : 8;
  const hands = [
    ellipsePath(-f * (r + 1), 8 + Math.sin(time * 5) * 1, 7, 6.5),
    ellipsePath(f * (r + 2 + puffT * 4), handY, 7, 6.5),
  ];
  const body = fluffPath(r, 11, Math.sin(time * 2.5) * 0.04, puffT * 3);
  const sprout = sproutPath(p.side, time);
  silhouette(ctx, [...feet, ...hands, body, ...sprout.parts], INK, line);
  const footFill = shadowOf(pal.body, 0.4);
  for (const ft of feet) inked(ctx, ft, footFill, { b: { x: -20, y: r - 8, w: 40, h: 14 }, ink: INK, line: line * 0.8, shade: 0, gloss: false });
  sprout.draw(ctx, line);
  inked(ctx, body, pal.body, { b: { x: -r - 4, y: -r - 4, w: r * 2 + 8, h: r * 2 + 8 }, ink: INK, line: line * 0.8, shade: 0.13 });
  for (const h of hands) inked(ctx, h, pal.body, { b: { x: -7, y: 0, w: 14, h: 13 }, ink: INK, line: line * 0.8, shade: 0.2, gloss: false });

  // Face, turned toward the facing direction.
  const ex = f * 5;
  const dx = lookX - x;
  const dy = lookY - (y + r * scale * 0.2);
  const dl = Math.hypot(dx, dy) || 1;
  const blink = p.blink < 0 ? 1 : 0;
  const mood = p.mood ?? 'play';
  ctx.fillStyle = '#ff5fa2';
  ctx.globalAlpha = 0.45;
  const cheek = 4.5 + puffT * 3;
  ctx.beginPath();
  ctx.ellipse(ex - 15, 7, cheek, cheek * 0.65, 0, 0, Math.PI * 2);
  ctx.ellipse(ex + 15, 7, cheek, cheek * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (p.stun > 0 || mood === 'sad') {
    dizzyEyes(ctx, ex, -5, time, p.stun > 0);
  } else if (mood === 'happy' && Math.sin(time * 3) > 0.3) {
    happyEyes(ctx, ex, -4);
  } else {
    eyes(ctx, ex, -5, 6.4, { lookX: dx / dl, lookY: dy / dl, blink, ink: INK, line: 2 });
  }
  if (puffing) {
    ctx.fillStyle = '#5a1430';
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.ellipse(ex + f * 6, 11, 3.5 + puffT * 1.5, 4 + puffT * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'happy') {
    mouth(ctx, ex, 8, 14, 0.8, INK, 2);
  } else if (mood === 'sad' || p.stun > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 6, 13);
    ctx.quadraticCurveTo(ex - 3, 9, ex, 12);
    ctx.quadraticCurveTo(ex + 3, 15, ex + 6, 11);
    ctx.stroke();
  } else if (!p.onGround) {
    mouth(ctx, ex, 8, 11, 0.6, INK, 2);
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, 7, 5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/** Fern wears a curly two-leaf sprout; Poppy a big poppy flower. Their silhouette features. */
function sproutPath(side: Side, time: number): { parts: Path2D[]; draw: (ctx: CanvasRenderingContext2D, line: number) => void } {
  const r = PLAYER_R;
  const sway = Math.sin(time * 4 + side) * 0.12;
  if (side === 0) {
    const ox = 2, oy = -r - 2;
    const rot = (px: number, py: number): [number, number] => [ox + px * Math.cos(sway) - py * Math.sin(sway), oy + px * Math.sin(sway) + py * Math.cos(sway)];
    const stem = new Path2D();
    const [a0, a1] = rot(0, 4);
    const [b0, b1] = rot(1, -12);
    stem.moveTo(a0, a1);
    stem.lineTo(b0, b1);
    const leafA = new Path2D();
    const leafB = new Path2D();
    const mk = (p: Path2D, dir: number, len: number) => {
      const [s0, s1] = rot(1, -11);
      const [t0, t1] = rot(dir * len, -11 - len * 0.55);
      const [c0, c1] = rot(dir * len * 0.2, -11 - len * 0.75);
      const [d0, d1] = rot(dir * len * 0.85, -11 - len * 0.05);
      p.moveTo(s0, s1);
      p.quadraticCurveTo(c0, c1, t0, t1);
      p.quadraticCurveTo(d0, d1, s0, s1);
      p.closePath();
    };
    mk(leafA, 1, 20);
    mk(leafB, -1, 14);
    return {
      parts: [leafA, leafB],
      draw(ctx, line) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = line * 2.6;
        ctx.stroke(stem);
        ctx.strokeStyle = '#4fb52a';
        ctx.lineWidth = line;
        ctx.stroke(stem);
        for (const l of [leafA, leafB]) inked(ctx, l, LIME, { b: { x: -16, y: oy - 24, w: 34, h: 20 }, ink: INK, line: line * 0.8, shade: 0.22, gloss: false });
      },
    };
  }
  const cx = 12 + Math.sin(sway) * 4, cy = -r + 2;
  const petals: Path2D[] = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + sway - 0.3;
    petals.push(ellipsePath(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 8.5, 7, a));
  }
  const centre = ellipsePath(cx, cy, 5, 5);
  return {
    parts: [...petals, centre],
    draw(ctx, line) {
      for (const pt of petals) inked(ctx, pt, '#ff5f7e', { b: { x: cx - 16, y: cy - 16, w: 32, h: 32 }, ink: INK, line: line * 0.7, shade: 0.14, gloss: false });
      inked(ctx, centre, INK, { b: { x: cx - 5, y: cy - 5, w: 10, h: 10 }, ink: INK, line: 1, shade: 0, gloss: true });
    },
  };
}

function happyEyes(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * 6.5, cy + 3, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
}

function dizzyEyes(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number, spin: boolean): void {
  for (const side of [-1, 1]) {
    const ex = cx + side * 6.2;
    const white = ellipsePath(ex, cy, 6.2, 7.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill(white);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke(white);
    ctx.beginPath();
    if (spin) {
      for (let t = 0; t < 1; t += 0.05) {
        const a = time * 10 + t * Math.PI * 4;
        const rr = 0.5 + t * 4;
        const px = ex + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    } else {
      ctx.moveTo(ex - 4, cy + 1);
      ctx.quadraticCurveTo(ex, cy + 4, ex + 4, cy + 1);
    }
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ the puffball */

/** The puffball: a dandelion clock with a ring of fluff tufts and a seed-head centre. */
export function drawBall(ctx: CanvasRenderingContext2D, b: Pick<Ball, 'angle' | 'lastTouch'>, x: number, y: number, time: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const r = BALL_R;
  ctx.rotate(b.angle);
  const fluff = new Path2D();
  const n = 11;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const R = r + 1;
    const px = Math.cos(a) * R, py = Math.sin(a) * R;
    if (i === 0) { fluff.moveTo(px, py); continue; }
    const am = a - Math.PI / n;
    const out = R + 6 + Math.sin(time * 7 + i * 1.9) * 0.8;
    fluff.quadraticCurveTo(Math.cos(am) * out, Math.sin(am) * out, px, py);
  }
  fluff.closePath();
  ctx.rotate(-b.angle);
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.save();
  ctx.rotate(b.angle);
  ctx.stroke(fluff);
  ctx.restore();
  ctx.save();
  ctx.rotate(b.angle);
  ctx.fillStyle = '#ffffff';
  ctx.fill(fluff);
  ctx.clip(fluff);
  ctx.rotate(-b.angle);
  ctx.fillStyle = '#dcd4f2';
  ctx.beginPath();
  ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3, -4, r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(b.angle);
  ctx.strokeStyle = '#c9bfe6';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
    ctx.lineTo(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1));
  }
  ctx.stroke();
  ctx.restore();
  const seed = b.lastTouch === 0 ? PALETTES[0].body : b.lastTouch === 1 ? PALETTES[1].body : SUN;
  inked(ctx, ellipsePath(0, 0, 6, 6), seed, { b: { x: -6, y: -6, w: 12, h: 12 }, ink: INK, line: 2, shade: 0.2, gloss: false });
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-7, -8, 4.5, 2.6, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Short white speed lines behind a fast puffball. */
export function drawSpeedLines(ctx: CanvasRenderingContext2D, x: number, y: number, vx: number, vy: number): void {
  const sp = Math.hypot(vx, vy);
  if (sp < 380) return;
  const ux = vx / sp, uy = vy / sp;
  const len = Math.min(46, (sp - 300) * 0.06);
  ctx.save();
  ctx.lineCap = 'round';
  for (const off of [-9, 0, 9]) {
    const sx = x - ux * (BALL_R + 10) - uy * off;
    const sy = y - uy * (BALL_R + 10) + ux * off;
    const l = len * (off === 0 ? 1 : 0.65);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - ux * l, sy - uy * l);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ UI objects */

/** A wooden garden plank (scoreboard, signs): planks with a lit top edge and nail dots. */
export function plank(ctx: CanvasRenderingContext2D, b: Box, seed = 1, color = WOOD): void {
  const p = wobblyRect(b.x, b.y, b.w, b.h, 10, 1.6, seed);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.3;
  ctx.translate(5, 6);
  ctx.fill(p);
  ctx.restore();
  inked(ctx, p, color, { b, ink: INK, line: 4, shade: 0.12, gloss: false });
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = lightOf(color, 0.35);
  ctx.fillRect(b.x, b.y + 4, b.w, 5);
  ctx.strokeStyle = shadowOf(color, 0.3);
  ctx.lineWidth = 2.5;
  const rows = Math.max(1, Math.round(b.h / 34));
  for (let i = 1; i < rows; i++) {
    const yy = b.y + (b.h * i) / rows;
    ctx.beginPath();
    ctx.moveTo(b.x, yy);
    ctx.lineTo(b.x + b.w, yy + 1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = shadowOf(color, 0.55);
  for (const nx of [b.x + 12, b.x + b.w - 12]) {
    for (const ny of [b.y + 14, b.y + b.h - 12]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Yellow coin-disc icon button with an ink glyph. */
export function coinButton(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, glyph: 'sound' | 'mute' | 'pause', hover = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + hover * 0.1;
  ctx.scale(sc, sc);
  ctx.fillStyle = shadowOf(SUN, 0.45);
  ctx.beginPath();
  ctx.arc(0, r * 0.14, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  inked(ctx, ellipsePath(0, 0, r, r), SUN, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: 3.5, shade: 0.12 });
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glyph === 'pause') {
    ctx.fillRect(-r * 0.32, -r * 0.4, r * 0.22, r * 0.8);
    ctx.fillRect(r * 0.1, -r * 0.4, r * 0.22, r * 0.8);
  } else {
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.18);
    ctx.lineTo(-r * 0.26, -r * 0.18);
    ctx.lineTo(r * 0.06, -r * 0.46);
    ctx.lineTo(r * 0.06, r * 0.46);
    ctx.lineTo(-r * 0.26, r * 0.18);
    ctx.lineTo(-r * 0.5, r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = r * 0.12;
    if (glyph === 'sound') {
      ctx.beginPath();
      ctx.arc(r * 0.1, 0, r * 0.28, -0.8, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.1, 0, r * 0.5, -0.8, 0.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(r * 0.22, -r * 0.2);
      ctx.lineTo(r * 0.58, r * 0.2);
      ctx.moveTo(r * 0.58, -r * 0.2);
      ctx.lineTo(r * 0.22, r * 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A drawn keyboard key cap with a letter or an arrow glyph. */
export function keyCap(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, size = 34): void {
  const w = Math.max(size, label.length > 1 && !label.startsWith('arrow') ? size * (0.5 + label.length * 0.26) : size);
  const h = size;
  const lip = 5;
  ctx.save();
  const base = wobblyRect(cx - w / 2, cy - h / 2 + lip, w, h - lip, 7, 0.6, label.length);
  ctx.fillStyle = '#b9ab90';
  ctx.fill(base);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke(base);
  const top = wobblyRect(cx - w / 2, cy - h / 2, w, h - lip, 7, 0.6, label.length + 3);
  inked(ctx, top, '#ffffff', { b: { x: cx - w / 2, y: cy - h / 2, w, h: h - lip }, ink: INK, line: 3, shade: 0.12, gloss: false, shadow: '#e2dccd' });
  const gy = cy - lip / 2;
  if (label.startsWith('arrow')) {
    const dir = label.slice(5);
    const a = dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2;
    ctx.translate(cx, gy);
    ctx.rotate(a);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(size * 0.26, 0);
    ctx.lineTo(-size * 0.16, -size * 0.22);
    ctx.lineTo(-size * 0.16, size * 0.22);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = '900 ' + Math.round(size * (label.length > 1 ? 0.4 : 0.52)) + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.fillText(label, cx, gy + 1);
  }
  ctx.restore();
}

/** Round pip on the scoreboard: a flower when won, an empty seed slot otherwise. */
export function pip(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, filled: boolean, color: string, pop = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  const sc = 1 + pop * 0.5;
  ctx.scale(sc, sc);
  if (!filled) {
    inked(ctx, ellipsePath(0, 0, r * 0.8, r * 0.8), '#d9cdb0', { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: 2.5, shade: 0.18, gloss: false });
  } else {
    const p = new Path2D();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      p.moveTo(Math.cos(a) * r * 0.55 + r * 0.5, Math.sin(a) * r * 0.55);
      p.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.42, a, 0, Math.PI * 2);
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke(p);
    ctx.fillStyle = color;
    ctx.fill(p);
    inked(ctx, ellipsePath(0, 0, r * 0.32, r * 0.32), SUN, { b: { x: -r * 0.32, y: -r * 0.32, w: r * 0.64, h: r * 0.64 }, ink: INK, line: 2, shade: 0, gloss: false });
  }
  ctx.restore();
}

export { hudText, lerp };
