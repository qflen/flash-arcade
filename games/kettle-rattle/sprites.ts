/** Cached doodles: the kettle kart, pram wheels, Stickley's bobble hat, steam curls, margin doodles and the title scrawl. */
import {
  BLUE, FELT_BLACK, GREEN, ORANGE, PAPER, PENCIL, RED, ballpoint, boxPts, canvas, circlePts, felt, feltFill, hash, noise,
  pencil, pencilHatch, resample, rng, textStrokes, textWidth, write, type Pt,
} from './ink';

type Ctx = CanvasRenderingContext2D;

export interface Sprite {
  c: HTMLCanvasElement;
  /** Local origin inside the bitmap, in sprite px (before `scale`). */
  ox: number;
  oy: number;
  scale: number;
}

function sprite(w: number, h: number, ox: number, oy: number, scale: number, draw: (g: Ctx) => void): Sprite {
  const c = canvas(w * scale, h * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(ox, oy);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  draw(g);
  return { c, ox, oy, scale };
}

export function blit(ctx: Ctx, s: Sprite, x: number, y: number, rot = 0, k = 1): void {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  const f = k / s.scale;
  ctx.drawImage(s.c, -s.ox * k, -s.oy * k, s.c.width * f, s.c.height * f);
  ctx.restore();
}

function quad(p: Path2D | Ctx, pts: number[]): void {
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 4) p.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
}

function flatten(pts: number[], steps = 8): Pt[] {
  const out: Pt[] = [[pts[0], pts[1]]];
  let lx = pts[0];
  let ly = pts[1];
  for (let i = 2; i < pts.length; i += 4) {
    const [cx, cy, x, y] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push([u * u * lx + 2 * u * t * cx + t * t * x, u * u * ly + 2 * u * t * cy + t * t * y]);
    }
    lx = x;
    ly = y;
  }
  return out;
}

// --------------------------------------------------------------- kettle kart

/** Body outline of the kettle in kart-local space (rear wheel hub at 0,0, nose to +x). The dent is the kink at the right shoulder. */
const BODY = [4, -9, 24, -8.6, 40, -9, 46, -10, 44, -20, 43, -27, 39.5, -29.5, 37.5, -29.4, 36.5, -32.5, 33, -36.2, 29, -37, 21, -39.2, 13, -37, 2, -33, 1, -20, 0, -10, 4, -9];
const SPOUT = [41, -23, 50, -24, 56.5, -31.5, 58.5, -29.5, 60.5, -27, 52, -16.5, 43, -13.5];

export function kettleSprite(): Sprite {
  return sprite(84, 64, 16, 56, 2.5, (g) => {
    // pram chassis: bent struts and leaf-spring curls down to the hubs
    for (const [a, b, s] of [[[7, -9], [0, 0], 1], [[37, -9], [46, 3], 2]] as [Pt, Pt, number][]) {
      ballpoint(g, [a, [(a[0] + b[0]) / 2 + (s === 1 ? -3 : 3), (a[1] + b[1]) / 2], b], { w: 1.6, seed: 40 + s });
      ballpoint(g, [[a[0] + 2.5, a[1]], [(a[0] + b[0]) / 2 + (s === 1 ? -0.5 : 5.5), (a[1] + b[1]) / 2 + 0.5], [b[0] + 2, b[1] - 1]], { w: 1.2, seed: 50 + s });
      const sx = (a[0] + b[0]) / 2 + (s === 1 ? 4 : -3);
      const sp: Pt[] = [];
      for (let i = 0; i < 22; i++) sp.push([sx + Math.cos(i * 0.6) * (1 + i * 0.12), -5 + Math.sin(i * 0.6) * (0.6 + i * 0.07)]);
      ballpoint(g, sp, { w: 1, seed: 60 + s, blob: false });
    }

    // rear handle (behind the body)
    ballpoint(g, flatten([4, -30.5, -9.5, -31, -7.5, -20.5, -5.5, -12.5, 2.5, -12.8]), { w: 1.8, seed: 71 });
    ballpoint(g, flatten([2.5, -26.6, -4.6, -26.4, -3.6, -20.3, -2.6, -16.2, 2.4, -16.4]), { w: 1.4, seed: 72 });
    pencilHatch(g, (() => { const p = new Path2D(); quad(p, [4, -30.5, -9.5, -31, -7.5, -20.5, -5.5, -12.5, 2.5, -12.8]); p.lineTo(2.4, -16.4); quad(p, [2.4, -16.4, -2.6, -16.2, -3.6, -20.3, -4.6, -26.4, 2.5, -26.6]); p.closePath(); return p; })(), [-10, -32, 4, -12], { spacing: 1.8, angle: 0.5, alpha: 0.75 });

    // spout
    const spout = new Path2D();
    quad(spout, SPOUT.slice(0, 6));
    spout.lineTo(SPOUT[6], SPOUT[7]);
    quad(spout, SPOUT.slice(6));
    spout.closePath();
    g.fillStyle = PAPER;
    g.fill(spout);
    feltFill(g, spout, [40, -33, 62, -12], ORANGE, { angle: -0.6, spacing: 2.4, seed: 81, overshoot: 1.2 });
    ballpoint(g, flatten(SPOUT.slice(0, 6)), { w: 1.7, seed: 82 });
    ballpoint(g, flatten([58.5, -29.5, 60.5, -27, 52, -16.5, 43, -13.5]), { w: 1.7, seed: 83 });
    ballpoint(g, circlePts(57.6, -30.4, 2, 84, 0.1, 0.7), { w: 1.1, seed: 85, blob: false });

    // body: orange felt streaks, then the ballpoint outline over it
    const body = new Path2D();
    quad(body, BODY);
    body.closePath();
    g.fillStyle = PAPER;
    g.fill(body);
    feltFill(g, body, [0, -40, 46, -8], ORANGE, { angle: -1.05, spacing: 2.6, seed: 91, overshoot: 1.8 });
    feltFill(g, body, [0, -40, 46, -8], '#e8701a', { angle: -1.05, spacing: 7.5, seed: 92, overshoot: 0, alpha: 0.35, width: 2 });
    // paper showing through where the shine is
    for (const [ax, ay, bx, by] of [[6, -27, 11, -33], [8.5, -24, 13.5, -30.5], [7, -18, 8.5, -20.5]]) {
      g.globalAlpha = 0.85;
      g.strokeStyle = PAPER;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    }
    g.globalAlpha = 1;
    ballpoint(g, flatten(BODY), { w: 2, seed: 93 });
    ballpoint(g, flatten([31, -33.5, 33.5, -31.2, 35, -28.5]), { w: 1, seed: 94, blob: false });
    pencilHatch(g, null, [33, -33, 38, -27], { spacing: 1.4, angle: 2.2, alpha: 0.6 });
    // base rim
    ballpoint(g, [[2, -12.5], [22, -11.5], [43.5, -12.6]], { w: 1.5, seed: 95 });
    pencilHatch(g, (() => { const p = new Path2D(); p.rect(3, -12, 40, 3); return p; })(), [3, -12, 43, -9], { spacing: 1.6, angle: 1.2, alpha: 0.7 });

    // lid and knob
    const lid = new Path2D();
    quad(lid, [13.5, -37.4, 21, -44.5, 28.5, -37.4]);
    lid.closePath();
    g.fillStyle = PAPER;
    g.fill(lid);
    pencilHatch(g, lid, [13, -44, 29, -37], { spacing: 1.7, angle: 0.8, alpha: 0.55 });
    ballpoint(g, flatten([12.5, -37.2, 21, -45, 29.5, -37.2]), { w: 1.6, seed: 96 });
    ballpoint(g, circlePts(21, -44.3, 1.8, 97, 0.2), { w: 1.4, seed: 98, blob: false });

    // pencilled pressure gauge
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(14, -22, 6.2, 0, Math.PI * 2);
    g.fill();
    pencil(g, circlePts(14, -22, 6.2, 101, 0.25), { w: 1.1, alpha: 0.95, seed: 102 });
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (0.8 + (1.4 * i) / 6);
      pencil(g, [[14 + Math.cos(a) * 4.4, -22 + Math.sin(a) * 4.4], [14 + Math.cos(a) * 5.6, -22 + Math.sin(a) * 5.6]], { w: 0.8, alpha: 0.9, seed: 110 + i });
    }

    // the bike handlebar the kid stuck on the lid
    ballpoint(g, [[28.5, -34], [34.6, -47.5]], { w: 1.6, seed: 121 });
    ballpoint(g, [[30.6, -34.6], [36.2, -46.6]], { w: 1.1, seed: 122, blob: false });
    ballpoint(g, [[31, -49.2], [36.5, -45.8], [39.5, -46.6]], { w: 2, seed: 123 });
    pencilHatch(g, (() => { const p = new Path2D(); p.ellipse(39.5, -46.6, 2.6, 1.8, 0, 0, Math.PI * 2); return p; })(), [36, -49, 43, -44], { spacing: 1, alpha: 0.9 });
    ballpoint(g, circlePts(39.5, -46.6, 2.4, 124, 0.15, 0.75), { w: 1, seed: 125, blob: false });
  });
}

export function wheelSprite(r: number, seed: number): Sprite {
  const s = r + 4;
  return sprite(s * 2, s * 2, s, s, 2.5, (g) => {
    const ring = new Path2D();
    ring.arc(0, 0, r, 0, Math.PI * 2);
    ring.arc(0, 0, r - 2.6, 0, Math.PI * 2, true);
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    pencilHatch(g, ring, [-r, -r, r, r], { spacing: 1.3, angle: 0.7, alpha: 0.9, seed });
    ballpoint(g, circlePts(0, 0, r, seed, 0.12), { w: 1.7, seed: seed + 1, blob: false });
    ballpoint(g, circlePts(0, 0, r - 2.6, seed + 2, 0.1), { w: 1, seed: seed + 3, blob: false });
    const n = r > 11 ? 12 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(seed + i) * 0.08;
      ballpoint(g, [[Math.cos(a) * 1.8, Math.sin(a) * 1.8], [Math.cos(a) * (r - 2.8), Math.sin(a) * (r - 2.8)]], { w: 0.7, seed: seed + 10 + i, blob: false, wob: 0.2 });
    }
    g.fillStyle = BLUE;
    g.beginPath();
    g.arc(0, 0, 2.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PAPER;
    g.beginPath();
    g.arc(-0.6, -0.6, 0.7, 0, Math.PI * 2);
    g.fill();
  });
}

/** Stickley's bobble hat; origin is the middle of the cuff, crown points up (-y), bobble flops back. */
export function hatSprite(goo: boolean): Sprite {
  return sprite(30, 30, 14, 22, 3, (g) => {
    const dome = new Path2D();
    quad(dome, [-8.4, 0.5, -8.6, -10.5, -1.5, -12, 6.5, -11.5, 8.6, 0.5]);
    dome.closePath();
    g.fillStyle = PAPER;
    g.fill(dome);
    for (const [y0, y1] of [[-12.5, -8.6], [-5.6, -2.2]]) {
      const band = new Path2D();
      band.rect(-10, y0, 20, y1 - y0);
      g.save();
      g.clip(band);
      feltFill(g, dome, [-9, -13, 9, 1], RED, { angle: -0.35, spacing: 2, seed: 130 + y0, overshoot: 0.8 });
      g.restore();
    }
    ballpoint(g, flatten([-8.4, 0.5, -8.6, -10.5, -1.5, -12, 6.5, -11.5, 8.6, 0.5]), { w: 1.5, seed: 141 });
    // rolled cuff
    ballpoint(g, [[-9.6, 0.4], [0, -0.4], [9.6, 0.6]], { w: 1.3, seed: 142 });
    ballpoint(g, [[-9.4, 3.6], [0, 3.2], [9.4, 3.8]], { w: 1.3, seed: 143 });
    for (let x = -7.5; x < 9; x += 3) ballpoint(g, [[x, 0.8], [x + 0.4, 3]], { w: 0.6, seed: 150 + x, blob: false });
    // tangle of a bobble
    const r = rng(161);
    const bob: Pt[] = [];
    for (let i = 0; i < 40; i++) {
      const a = i * 1.9;
      const rad = 1.2 + r() * 2.8;
      bob.push([-4.5 + Math.cos(a) * rad, -15.2 + Math.sin(a) * rad]);
    }
    felt(g, bob.slice(0, 18), { w: 1.8, color: RED, seed: 162 });
    ballpoint(g, bob, { w: 0.7, seed: 163, blob: false, wob: 0.2 });
    if (goo) {
      felt(g, [[-6, -3], [-1, -7], [4, -4], [7, -8]], { w: 4.5, color: GREEN, seed: 171, alpha: 0.85 });
      felt(g, [[-3, 1], [2, -2]], { w: 3, color: GREEN, seed: 172, alpha: 0.7 });
    }
  });
}

/** Three doodle-cloud steam puffs. */
export function puffSprites(): Sprite[] {
  return [0, 1, 2].map((v) => sprite(34, 34, 17, 17, 2, (g) => {
    const pts: Pt[] = [];
    const bumps = 5 + v;
    const st = hash(v * 9.1) * 6;
    for (let b = 0; b < bumps; b++) {
      const a0 = st + (b / bumps) * Math.PI * 2;
      const a1 = st + ((b + 1) / bumps) * Math.PI * 2;
      const cx = Math.cos((a0 + a1) / 2) * 8.5;
      const cy = Math.sin((a0 + a1) / 2) * 7;
      const br = 4.2 + hash(v * 3 + b) * 1.6;
      const base = Math.atan2(cy, cx);
      for (let k = 0; k <= 6; k++) {
        const t = base - 1.5 + (k / 6) * 3;
        pts.push([cx + Math.cos(t) * br, cy + Math.sin(t) * br]);
      }
    }
    pts.push(pts[0]);
    g.fillStyle = PAPER;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
    ballpoint(g, pts, { w: 1.2, seed: 180 + v, blob: false });
    const curl: Pt[] = [];
    for (let i = 0; i < 16; i++) curl.push([Math.cos(i * 0.55) * (0.6 + i * 0.28) - 1, Math.sin(i * 0.55) * (0.5 + i * 0.22)]);
    ballpoint(g, curl, { w: 0.9, seed: 190 + v, blob: false });
  }));
}

export function dropletSprite(): Sprite {
  return sprite(26, 30, 13, 16, 2.5, (g) => {
    const pts = flatten([0, -12, 3, -5, 7, 0, 9, 7, 0, 9, -9, 7, -7, 0, -3, -5, 0, -12]);
    const path = new Path2D();
    pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    g.fillStyle = PAPER;
    g.fill(path);
    g.save();
    g.clip(path);
    for (let i = -2; i < 6; i++) ballpoint(g, [[-10, i * 3.2], [10, i * 3.2 - 6]], { w: 0.8, seed: 200 + i, blob: false, alpha: 0.55 });
    g.restore();
    ballpoint(g, pts, { w: 1.7, seed: 210 });
    g.strokeStyle = PAPER;
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-3.4, 0);
    g.quadraticCurveTo(-4, 3.5, -1.6, 5.4);
    g.stroke();
  });
}

// ---------------------------------------------------------------- doodles

export type Doodle = 'rocket' | 'teacher' | 'sum' | 'tictactoe' | 'cube' | 'spiral' | 'star' | 'teacup' | 'biscuit';

export function drawDoodle(g: Ctx, kind: Doodle, x: number, y: number, seed = 1): void {
  g.save();
  g.translate(x, y);
  g.lineCap = 'round';
  if (kind === 'cube') {
    const f: Pt[] = [[-12, -4], [6, -4], [6, 14], [-12, 14], [-12, -4]];
    pencil(g, f, { w: 1.2, seed, alpha: 0.9 });
    pencil(g, [[-12, -4], [-4, -12], [14, -12], [6, -4]], { w: 1.1, seed: seed + 1, alpha: 0.9 });
    pencil(g, [[14, -12], [14, 6], [6, 14]], { w: 1.1, seed: seed + 2, alpha: 0.9 });
    const side = new Path2D();
    side.moveTo(6, -4);
    side.lineTo(14, -12);
    side.lineTo(14, 6);
    side.lineTo(6, 14);
    side.closePath();
    pencilHatch(g, side, [6, -12, 14, 14], { spacing: 2, angle: 1.3, alpha: 0.7, seed });
  } else if (kind === 'spiral') {
    const pts: Pt[] = [];
    for (let i = 0; i < 70; i++) pts.push([Math.cos(i * 0.32) * i * 0.26, Math.sin(i * 0.32) * i * 0.24]);
    ballpoint(g, pts, { w: 1.3, seed, blob: true });
  } else if (kind === 'star') {
    const pts: Pt[] = [];
    for (let i = 0; i <= 5; i++) {
      const a = -Math.PI / 2 + i * ((Math.PI * 4) / 5);
      pts.push([Math.cos(a) * 11, Math.sin(a) * 11]);
    }
    ballpoint(g, pts, { w: 1.4, seed });
  } else if (kind === 'rocket') {
    g.rotate(-0.5);
    const body = flatten([0, -26, 9, -12, 7, 10, 0, 12, -7, 10, -9, -12, 0, -26]);
    ballpoint(g, body, { w: 1.5, seed });
    ballpoint(g, circlePts(0, -8, 3.6, seed + 1, 0.15), { w: 1.2, seed: seed + 2, blob: false });
    ballpoint(g, [[-7, 4], [-13, 14], [-6, 11]], { w: 1.3, seed: seed + 3 });
    ballpoint(g, [[7, 4], [13, 14], [6, 11]], { w: 1.3, seed: seed + 4 });
    felt(g, [[-4, 13], [-2, 22], [0, 15], [2, 25], [4, 13]], { w: 2.6, color: ORANGE, seed: seed + 5 });
    felt(g, [[-1.5, 14], [0, 19], [1.5, 14]], { w: 2, color: RED, seed: seed + 6 });
  } else if (kind === 'teacher') {
    ballpoint(g, circlePts(0, 0, 14, seed, 0.12, 1.1), { w: 1.4, seed: seed + 1 });
    for (const ex of [-5.5, 5.5]) ballpoint(g, circlePts(ex, -2, 4, seed + ex, 0.1), { w: 1.1, seed: seed + 3 + ex, blob: false });
    ballpoint(g, [[-1.5, -2], [1.5, -2]], { w: 1, seed: seed + 9, blob: false });
    for (const ex of [-5.5, 5.5]) g.fillStyle = BLUE, g.fillRect(ex - 0.8, -2.4, 1.6, 1.6);
    ballpoint(g, [[0, 0], [-2.5, 6], [1, 6.4]], { w: 1, seed: seed + 10, blob: false });
    ballpoint(g, [[-6, 10], [0, 8], [6, 10.5]], { w: 1.2, seed: seed + 11 });
    for (const hx of [-4, 0, 3.5]) ballpoint(g, [[hx, -14.5], [hx + 1.5, -20], [hx + 3, -16]], { w: 0.9, seed: seed + 12 + hx, blob: false });
    ballpoint(g, [[-8, -4.5], [-2, -7.5]], { w: 1.3, seed: seed + 20 });
    ballpoint(g, [[8, -4.5], [2, -7.5]], { w: 1.3, seed: seed + 21 });
    write(g, 'sir', 15, 18, { size: 7, pen: 'pencil', seed: seed + 22 });
    pencil(g, [[14, 12], [9, 8]], { w: 0.9, seed: seed + 23 });
  } else if (kind === 'sum') {
    write(g, '7 x 8 = 54', -28, 0, { size: 10, pen: 'ball', seed });
    ballpoint(g, [[14, -6], [28, 1]], { w: 1.3, seed: seed + 1 });
    ballpoint(g, [[13, -1], [27, -7]], { w: 1.2, seed: seed + 2 });
    write(g, '56?', 10, 15, { size: 9, pen: 'pencil', seed: seed + 3 });
  } else if (kind === 'tictactoe') {
    for (const k of [-5, 5]) {
      pencil(g, [[k, -16], [k + 1, 16]], { w: 1.1, seed: seed + k, alpha: 0.9 });
      pencil(g, [[-16, k], [16, k + 1]], { w: 1.1, seed: seed + k + 20, alpha: 0.9 });
    }
    const X = (cx: number, cy: number, s: number) => {
      ballpoint(g, [[cx - 3, cy - 3], [cx + 3, cy + 3]], { w: 1.2, seed: s, blob: false });
      ballpoint(g, [[cx + 3, cy - 3], [cx - 3, cy + 3]], { w: 1.2, seed: s + 1, blob: false });
    };
    const O = (cx: number, cy: number, s: number) => pencil(g, circlePts(cx, cy, 3.4, s, 0.2), { w: 1.1, seed: s, alpha: 0.95 });
    X(-10, -10, seed + 40);
    O(0, -10, seed + 41);
    X(0, 0, seed + 42);
    O(10, 10, seed + 43);
    X(-10, 10, seed + 44);
    ballpoint(g, [[-14, 14], [14, -14]], { w: 1.2, seed: seed + 50, alpha: 0.8 });
  } else if (kind === 'teacup') {
    ballpoint(g, flatten([-12, -6, -11, 8, 0, 9, 11, 8, 12, -6]), { w: 1.4, seed });
    ballpoint(g, circlePts(0, -6, 12, seed + 1, 0.08, 0.25), { w: 1.2, seed: seed + 2, blob: false });
    ballpoint(g, flatten([11.5, -3, 19, -2, 11, 4]), { w: 1.3, seed: seed + 3 });
    ballpoint(g, circlePts(0, 10, 17, seed + 4, 0.05, 0.18), { w: 1.1, seed: seed + 5, blob: false });
    for (const sx of [-4, 3]) ballpoint(g, [[sx, -12], [sx - 2, -17], [sx + 1, -21], [sx - 1, -26]], { w: 0.9, seed: seed + 6 + sx, blob: false });
  } else if (kind === 'biscuit') {
    pencil(g, circlePts(0, 0, 11, seed, 0.15), { w: 1.2, seed: seed + 1, alpha: 0.95 });
    pencil(g, circlePts(0, 0, 8.5, seed + 2, 0.1), { w: 0.8, seed: seed + 3, alpha: 0.6 });
    for (const [dx, dy] of [[-3, -3], [3, -2], [0, 3], [-4, 3], [4, 3]]) {
      g.fillStyle = PENCIL;
      g.globalAlpha = 0.7;
      g.fillRect(dx - 0.6, dy - 0.6, 1.3, 1.3);
    }
    g.globalAlpha = 1;
  }
  g.restore();
}

export function doodleSprite(kind: Doodle, seed: number): Sprite {
  return sprite(80, 80, 40, 40, 2, (g) => drawDoodle(g, kind, 0, 0, seed));
}

/** A grumpy storm cloud with a face, ballpoint scallops and pencil shading. */
export function stormSprite(seed: number): Sprite {
  return sprite(150, 80, 75, 44, 1.5, (g) => {
    const r = rng(seed);
    const pts: Pt[] = [];
    const bumps = 6;
    for (let b = 0; b < bumps; b++) {
      const t0 = Math.PI + (b / bumps) * Math.PI;
      const cx = Math.cos(t0 + Math.PI / bumps) * 52;
      const cy = Math.sin(t0 + Math.PI / bumps) * 22 + 4;
      const br = 14 + r() * 8;
      const base = Math.atan2(cy, cx * 0.4);
      for (let k = 0; k <= 7; k++) {
        const t = base - 1.4 + (k / 7) * 2.8;
        pts.push([cx + Math.cos(t) * br, cy + Math.sin(t) * br * 0.9]);
      }
    }
    pts.push([58, 16], [20, 22], [-20, 20], [-58, 16], pts[0]);
    const path = new Path2D();
    pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    g.fillStyle = PAPER;
    g.fill(path);
    pencilHatch(g, path, [-70, -40, 70, 24], { spacing: 3, angle: 0.6, alpha: 0.45, seed });
    pencilHatch(g, path, [-70, 0, 70, 24], { spacing: 2.4, angle: 2.4, alpha: 0.35, seed: seed + 1 });
    ballpoint(g, pts, { w: 1.8, seed: seed + 2 });
    // grumpy face
    ballpoint(g, [[-20, -6], [-9, -1]], { w: 2, seed: seed + 3 });
    ballpoint(g, [[20, -6], [9, -1]], { w: 2, seed: seed + 4 });
    g.fillStyle = BLUE;
    for (const ex of [-12, 12]) {
      g.beginPath();
      g.arc(ex, 3, 2, 0, Math.PI * 2);
      g.fill();
    }
    ballpoint(g, [[-8, 13], [0, 9], [8, 13]], { w: 1.6, seed: seed + 5 });
  });
}

// ------------------------------------------------------------- title scrawl

interface Letter { polys: Pt[][]; size: number }

function letters(word: string, x: number, y: number, base: number, climb: number, seed: number): Letter[] {
  const out: Letter[] = [];
  let cx = x;
  for (let i = 0; i < word.length; i++) {
    const size = base * (0.86 + hash(seed + i * 4.3) * 0.3);
    const by = y - i * climb + (hash(seed + i * 9.7) - 0.5) * 6;
    const polys = textStrokes(word[i], cx, by, { size, slant: 0.1, seed: seed + i });
    out.push({ polys, size });
    cx += textWidth(word[i], size, 0) + base * 0.16;
  }
  return out;
}

function wobble(poly: Pt[], amt: number, seed: number): Pt[] {
  const P = resample(poly, 3);
  return P.map(([x, y], i) => [x + noise(i * 0.35, seed) * amt, y + noise(i * 0.35, seed + 5) * amt] as Pt);
}

/** Red marker capitals with streaks, an off-register double ballpoint outline, speed lines and a double underline. */
export function drawTitle(g: Ctx, w: number, h: number, words: { text: string; x: number; y: number; size: number; climb: number }[], seed = 7): void {
  const all: Letter[] = [];
  words.forEach((wd, i) => all.push(...letters(wd.text, wd.x, wd.y, wd.size, wd.climb, seed + i * 50)));

  // speed lines to the left of each word
  words.forEach((wd, i) => {
    for (let k = 0; k < 3; k++) {
      const y = wd.y - wd.size * (0.25 + k * 0.28) - 0;
      const x1 = wd.x - 10 - k * 4;
      ballpoint(g, [[x1 - 40 + k * 9 - hash(i + k) * 16, y + 1.5], [x1, y]], { w: 1.6, seed: seed + 300 + i * 10 + k });
    }
  });

  const lw = (l: Letter) => l.size * 0.21;
  const red = canvas(w, h);
  const rg = red.getContext('2d')!;
  rg.lineCap = 'round';
  rg.lineJoin = 'round';
  rg.strokeStyle = RED;
  all.forEach((l, li) => {
    rg.lineWidth = lw(l);
    for (const [pi, p] of l.polys.entries()) {
      const q = wobble(p, 0.9, seed + li * 13 + pi);
      rg.beginPath();
      q.forEach(([x, y], i) => (i ? rg.lineTo(x + 2.2, y + 1.6) : rg.moveTo(x + 2.2, y + 1.6)));
      rg.stroke();
    }
  });
  rg.globalCompositeOperation = 'source-atop';
  const r = rng(seed + 1);
  for (let s = -h; s < w + h; s += 2.6 + r() * 1.4) {
    rg.strokeStyle = r() < 0.55 ? '#a8150f' : '#ff7a66';
    rg.globalAlpha = 0.18 + r() * 0.22;
    rg.lineWidth = 0.8 + r() * 1.2;
    rg.beginPath();
    rg.moveTo(s, 0);
    rg.lineTo(s + h * 0.55, h);
    rg.stroke();
  }
  rg.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) {
    rg.globalAlpha = 0.25 + r() * 0.3;
    rg.lineWidth = 1 + r() * 1.5;
    const x = r() * w;
    const y = r() * h;
    rg.beginPath();
    rg.moveTo(x, y);
    rg.lineTo(x + 5 + r() * 8, y + 8 + r() * 10);
    rg.stroke();
  }
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.95;
  g.drawImage(red, 0, 0);
  g.restore();

  // outline: a ring around the marker stroke, drawn twice, slightly off-register
  for (const pass of [0, 1]) {
    const o = canvas(w, h);
    const og = o.getContext('2d')!;
    og.lineCap = 'round';
    og.lineJoin = 'round';
    const paths = all.map((l, li) => ({ l, qs: l.polys.map((p, pi) => wobble(p, 1.1, seed + 700 + pass * 97 + li * 13 + pi)) }));
    const strokeAll = (extra: number, color: string) => {
      og.strokeStyle = color;
      for (const { l, qs } of paths) {
        og.lineWidth = lw(l) + extra;
        for (const q of qs) {
          og.beginPath();
          q.forEach(([x, y], i) => (i ? og.lineTo(x, y) : og.moveTo(x, y)));
          og.stroke();
        }
      }
    };
    strokeAll(pass ? 4.4 : 5.2, BLUE);
    og.globalCompositeOperation = 'destination-out';
    strokeAll(pass ? 2.2 : 1.6, '#000');
    g.save();
    g.globalAlpha = pass ? 0.5 : 0.92;
    g.drawImage(o, pass ? 1.4 : 0, pass ? -1.1 : 0);
    g.restore();
  }

  // underlined twice, climbing with the last word
  const last = words[words.length - 1];
  const x0 = last.x - 6;
  const x1 = last.x + textWidth(last.text, last.size, 1.6) + 8;
  const y0 = last.y + 12;
  const rise = (last.text.length - 1) * last.climb;
  ballpoint(g, [[x0, y0], [(x0 + x1) / 2, y0 - rise / 2 + 1.5], [x1, y0 - rise - 1]], { w: 2.2, seed: seed + 900 });
  ballpoint(g, [[x0 + 14, y0 + 7], [(x0 + x1) / 2 + 6, y0 - rise / 2 + 8], [x1 - 10, y0 - rise + 6]], { w: 2, seed: seed + 901 });
}

/** A doodled speaker with sound-wave arcs, or a cross when muted. */
export function drawSpeaker(g: Ctx, x: number, y: number, muted: boolean, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  ballpoint(g, [[-8, -4], [-4, -4], [2, -10], [2, 10], [-4, 4], [-8, 4], [-8, -4]], { w: 1.6, seed: 400 });
  if (muted) {
    ballpoint(g, [[6, -5], [14, 5]], { w: 1.8, seed: 401 });
    ballpoint(g, [[14, -5], [6, 5]], { w: 1.8, seed: 402 });
  } else {
    for (let i = 0; i < 3; i++) {
      const r = 6 + i * 4.5;
      const pts: Pt[] = [];
      for (let k = 0; k <= 8; k++) {
        const a = -0.8 + (k / 8) * 1.6;
        pts.push([2 + Math.cos(a) * r, Math.sin(a) * r]);
      }
      ballpoint(g, pts, { w: 1.3, seed: 403 + i, blob: false });
    }
  }
  g.restore();
}

export function drawPadlock(g: Ctx, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const shackle: Pt[] = [];
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI + (k / 10) * Math.PI;
    shackle.push([Math.cos(a) * 4.6, -3 + Math.sin(a) * 5.6]);
  }
  shackle.unshift([-4.6, 0]);
  shackle.push([4.6, 0]);
  ballpoint(g, shackle, { w: 1.5, seed: 410, blob: false });
  const body = new Path2D();
  body.rect(-7, -1, 14, 11);
  g.fillStyle = PAPER;
  g.fill(body);
  pencilHatch(g, body, [-7, -1, 7, 10], { spacing: 1.8, alpha: 0.65 });
  for (const seg of boxPts(-7, -1, 14, 11, 411)) ballpoint(g, seg.map(([a, b]) => [a * 0.92 + 0, b] as Pt), { w: 1.4, seed: 412, blob: false });
  g.fillStyle = BLUE;
  g.beginPath();
  g.arc(0, 3.5, 1.5, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-0.6, 3.5, 1.2, 3.5);
  g.restore();
}

export function drawSmiley(g: Ctx, x: number, y: number, mood: 1 | 0 | -1, seed = 500): void {
  ballpoint(g, circlePts(x, y, 14, seed, 0.15), { w: 1.7, seed: seed + 1 });
  g.fillStyle = BLUE;
  for (const ex of [-5, 5]) {
    g.beginPath();
    g.ellipse(x + ex, y - 4, 1.5, 2.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  const m: Pt[] = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const mx = x - 7 + t * 14;
    const my = y + 5 + (mood === 0 ? 0.5 - t * 1 : mood * (4 * Math.sin(t * Math.PI) - 2) * -1 * -1);
    m.push([mx, mood === -1 ? y + 9 - 4 * Math.sin(t * Math.PI) : my]);
  }
  ballpoint(g, m, { w: 1.6, seed: seed + 2, blob: false });
}

export { FELT_BLACK };
