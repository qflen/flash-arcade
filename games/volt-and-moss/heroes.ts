/** Volt and Moss: small in-play sprites (silhouette first) and large painted key art. */
import { INK, PAL, noise1, painted, rgba, rng, type Ctx } from './art';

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
  /** 0..1 pleased (at the exit). */
  happy: number;
  /** 0..1 alarmed (partner just got zapped). */
  shock: number;
  /** -1..1 gaze. */
  lookX: number;
  lookY: number;
  /** Pushing a crate. */
  push?: boolean;
}

export const POSE: HeroPose = { squash: 0, facing: 1, run: 0, air: false, vy: 0, blink: 0, happy: 0, shock: 0, lookX: 0, lookY: 0 };

/**
 * Heavier-on-the-bottom-right ink: an offset ink fill, a wide ink stroke, the fill on top,
 * then a thin crisp edge.
 */
function heavy(ctx: Ctx, p: Path2D, fill: () => void, lw: number): void {
  ctx.save();
  ctx.translate(lw * 0.55, lw * 0.7);
  ctx.fillStyle = INK;
  ctx.fill(p);
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw * 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke(p);
  fill();
  ctx.lineWidth = lw * 0.55;
  ctx.strokeStyle = INK;
  ctx.stroke(p);
}

/** Draws a hero in play with its feet centred at (x, y). scale 1 = in-game (about 38 px tall). */
export function drawHero(ctx: Ctx, who: 'volt' | 'moss', x: number, y: number, pose: HeroPose, t: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 1.1, scale * 1.1);
  ctx.fillStyle = 'rgba(10,8,6,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const sq = Math.max(-0.4, Math.min(0.4, pose.squash));
  ctx.scale(1 / (1 + sq), 1 + sq);
  const running = !pose.air && pose.run > 0;
  const cyc = pose.run * 16;
  const bob = running ? Math.abs(Math.sin(cyc)) * 1.4 : 0;
  ctx.translate(0, -bob);
  const lean = running ? 0.07 + Math.sin(cyc) * 0.04 : pose.air ? Math.max(-0.1, Math.min(0.1, pose.vy * 0.0002)) : 0;
  ctx.rotate(lean * pose.facing);
  ctx.scale(pose.facing < 0 ? -1 : 1, 1);
  if (who === 'volt') voltSprite(ctx, pose, t);
  else mossSprite(ctx, pose, t);
  ctx.restore();
}

// ---------------------------------------------------------------- Volt, in play

function spring(ctx: Ctx, x: number, top: number, bottom: number): void {
  ctx.beginPath();
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const yy = top + ((bottom - top) * i) / n;
    ctx.lineTo(x + (i % 2 ? 2.2 : -2.2) * (i === 0 || i === n ? 0 : 1), yy);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = '#b8c0c6';
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

function voltSprite(ctx: Ctx, pose: HeroPose, t: number): void {
  const run = !pose.air && pose.run > 0;
  const cyc = pose.run * 16;
  const lw = 1.5;
  // springy legs: they compress alternately when running and stretch in the air
  const legs: [number, number][] = [[-4.5, run ? Math.sin(cyc) : 0], [4.5, run ? -Math.sin(cyc) : 0]];
  for (const [lx, k] of legs) {
    const foot = pose.air ? -1.5 - (lx < 0 ? 1 : 0) : -Math.max(0, k) * 2.2;
    spring(ctx, lx + k * 1.2, -9, foot - 1.6);
    const f = new Path2D();
    f.roundRect(lx + k * 1.2 - 3.8 + 1, foot - 2.4, 7.4, 3, 1.4);
    heavy(ctx, f, () => { ctx.fillStyle = '#3a3238'; ctx.fill(f); }, 1.1);
  }
  // arm cables with clips; the back one first
  const swing = run ? Math.sin(cyc) * 2.4 : pose.air ? -3.5 : 0;
  const arm = (x0: number, y0: number, x1: number, y1: number, col: string) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + (x1 > x0 ? 2 : -2), y1 - 2, x1, y1);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x1, y1, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c0c8cc';
    ctx.beginPath();
    ctx.arc(x1 - 0.3, y1 - 0.3, 0.9, 0, Math.PI * 2);
    ctx.fill();
  };
  if (pose.push) arm(7, -17, 13, -15, '#2b2b2b');
  else arm(8, -17, 12 + swing * 0.3, -11 - swing, '#2b2b2b');
  // terminals on top: a square snap and a bent hex one (the one that sparks)
  const t1 = new Path2D();
  t1.rect(-7, -33.5, 5, 4);
  heavy(ctx, t1, () => painted(ctx, t1, '#eef2f4', '#7a868e', -7, -33, -2, -29), 1.1);
  ctx.save();
  ctx.translate(4.5, -29.5);
  ctx.rotate(0.42);
  const t2 = new Path2D();
  t2.moveTo(-3, 0);
  t2.lineTo(-3.4, -3);
  t2.lineTo(-1.6, -5);
  t2.lineTo(1.6, -5);
  t2.lineTo(3.4, -3);
  t2.lineTo(3, 0);
  t2.closePath();
  heavy(ctx, t2, () => painted(ctx, t2, '#f4f6f7', '#6e7a82', -3, -5, 3, 0), 1.1);
  ctx.restore();
  // body: copper-yellow casing with a black band
  const body = new Path2D();
  body.roundRect(-9, -30, 18, 22, 2.5);
  heavy(ctx, body, () => {
    painted(ctx, body, '#ffd55a', '#c07a12', -9, -30, 9, -8);
    ctx.save();
    ctx.clip(body);
    ctx.fillStyle = '#1e1e22';
    ctx.fillRect(-10, -14.5, 20, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-10, -14.5, 20, 1);
    ctx.fillStyle = 'rgba(255,255,240,0.6)';
    ctx.fillRect(-7.5, -28, 1.8, 11);
    // the dent and the tape patch
    ctx.strokeStyle = 'rgba(110,60,10,0.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(6.5, -25, 3, 1.9, 3.6);
    ctx.stroke();
    ctx.save();
    ctx.translate(-6.5, -16);
    ctx.rotate(-0.55);
    ctx.fillStyle = 'rgba(205,210,214,0.95)';
    ctx.fillRect(-4, -1.8, 8, 3.6);
    ctx.restore();
    ctx.restore();
  }, lw);
  // visor with two mismatched lamp lenses; it narrows when Volt is alarmed
  const narrow = pose.shock > 0.5 ? 0.45 : pose.blink > 0.5 ? 0.25 : 1;
  const vh = 7 * narrow + 1;
  const vy = -23 - vh / 2;
  const vis = new Path2D();
  vis.roundRect(-7.5, vy, 15.5, vh, Math.min(3, vh / 2));
  heavy(ctx, vis, () => painted(ctx, vis, '#2a3036', '#0e1114', 0, vy, 0, vy + vh), 0.9);
  if (narrow > 0.3) {
    ctx.save();
    ctx.clip(vis);
    const lx = pose.lookX * pose.facing * 0.9;
    const ly = pose.lookY * 0.7;
    for (const [cx, r] of [[-3.1, 2.9], [3.3, 2.2]] as const) {
      const g = ctx.createRadialGradient(cx - r * 0.3 + lx * 0.3, -23 - r * 0.3, 0.2, cx, -23, r);
      g.addColorStop(0, '#eaffff');
      g.addColorStop(0.45, '#5fe0ff');
      g.addColorStop(1, '#0f6f9a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, -23, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(cx + lx, -23 + ly, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#5fe0ff';
    ctx.fillRect(-6, -23.4, 12, 0.9);
  }
  // speaker-grille mouth: wide when pleased, a round O when alarmed
  const mw = pose.happy > 0.5 ? 8 : pose.shock > 0.5 ? 3.4 : 5.5;
  const mh = pose.shock > 0.5 ? 3.4 : 2.4;
  const m = new Path2D();
  m.roundRect(-mw / 2 + 0.8, -18.2, mw, mh, 1);
  ctx.fillStyle = INK;
  ctx.fill(m);
  ctx.fillStyle = '#9aa2a6';
  for (let i = 0; i < 2; i++) ctx.fillRect(-mw / 2 + 1.6, -17.6 + i * 1.1, mw - 1.6, 0.5);
  // front arm
  if (pose.push) arm(-7, -16, 13, -14, '#c0392b');
  else arm(-8, -16, -11 - swing * 0.3, -10 + swing, '#c0392b');
  // the bent terminal sparks now and then
  const fr = Math.floor(t * 20);
  if (pose.happy > 0.5 || fr % 23 < 3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(6, -35, 0, 6, -35, 7);
    g.addColorStop(0, 'rgba(120,220,255,0.7)');
    g.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -42, 14, 14);
    const r = rng(fr);
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = k ? PAL.live : PAL.spark;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      let px = 6;
      let py = -34;
      ctx.moveTo(px, py);
      for (let i = 0; i < 3; i++) {
        px += (r() - 0.3) * 4;
        py -= 1 + r() * 2.5;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- Moss, in play

const MOSS_BODY = (() => {
  const n = noise1(21);
  const pts: [number, number][] = [];
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    let rad = 11 * (1 + 0.09 * n(k * 1.3)) + (k % 2 ? 0.9 : 0);
    let px = Math.cos(a) * rad * 1.08;
    let py = Math.sin(a) * rad * 0.95;
    if (py < 0 && px < 0) py *= 1 + 0.42 * (-px / 12);
    if (py > 0) py *= 0.82;
    rad = 0;
    pts.push([px, -12.5 + py + rad]);
  }
  return pts;
})();

function clumpPath(bristle: number, seed: number): Path2D {
  const p = new Path2D();
  const r = rng(seed);
  const P = MOSS_BODY;
  for (let i = 0; i < P.length; i++) {
    const [x, y] = P[i];
    const [nx, ny] = P[(i + 1) % P.length];
    if (i === 0) p.moveTo(x, y);
    const mx = (x + nx) / 2;
    const my = (y + ny) / 2;
    const ox = mx * 0.09 + (bristle ? (mx / 12) * bristle * (1.4 + r() * 1.6) : 0);
    const oy = (my + 12.5) * 0.09 + (bristle ? ((my + 12.5) / 12) * bristle * (1.4 + r() * 1.6) : 0);
    p.quadraticCurveTo(mx + ox, my + oy, nx, ny);
  }
  p.closePath();
  return p;
}

const SPECKS = (() => {
  const r = rng(7);
  const out: [number, number, number, string][] = [];
  for (let i = 0; i < 26; i++) {
    const d = r();
    out.push([-12 + r() * 24, -26 + r() * 24, 0.5 + r() * 0.9, d < 0.5 ? rgba('#b6e07a', 0.6) : d < 0.8 ? rgba('#1f4a1f', 0.55) : rgba('#d8c25a', 0.6)]);
  }
  return out;
})();

function mossSprite(ctx: Ctx, pose: HeroPose, t: number): void {
  const run = !pose.air && pose.run > 0;
  const cyc = pose.run * 16;
  const lw = 1.5;
  // root feet, shuffling
  ctx.lineCap = 'round';
  const roots: [number, number][] = [[-7, 0.6], [-3, 0.15], [3, -0.2], [7, -0.6]];
  roots.forEach(([rx, a], i) => {
    const k = run ? Math.sin(cyc + i * 1.6) * 1.6 : 0;
    const lift = pose.air ? -1.5 : 0;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(rx * 0.8, -5);
    ctx.quadraticCurveTo(rx + a * 2, -2 + lift, rx + a * 4.5 + k, -0.2 + lift - Math.max(0, k) * 0.6);
    ctx.stroke();
    ctx.strokeStyle = '#7a5434';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  });
  // twig arms; the back one holds a leaf up
  const swing = run ? Math.sin(cyc) * 2.2 : pose.air ? -3 : 0;
  const twig = (pts: [number, number][], w: number) => {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 1.8;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    ctx.strokeStyle = '#8a6038';
    ctx.lineWidth = w;
    ctx.stroke();
  };
  if (pose.push) twig([[9, -13], [14, -14], [15.5, -16]], 1.2);
  else {
    twig([[9, -14], [13.5, -17 - swing], [15, -21 - swing]], 1.2);
    const lf = new Path2D();
    const lx = 15;
    const ly = -21 - swing;
    lf.moveTo(lx, ly);
    lf.quadraticCurveTo(lx + 6, ly - 4, lx + 3, ly - 9);
    lf.quadraticCurveTo(lx - 2, ly - 5, lx, ly);
    heavy(ctx, lf, () => painted(ctx, lf, '#9ad45a', '#3f8a2a', lx, ly - 9, lx + 5, ly), 0.9);
  }
  // body: a lopsided fuzzy clump, taller on the left; it bristles when alarmed
  const bristle = pose.shock > 0.5 ? 1 : 0;
  const body = clumpPath(bristle, Math.floor(t * 12));
  heavy(ctx, body, () => {
    painted(ctx, body, '#86c84e', '#2c6a2a', -10, -30, 8, -2);
    ctx.save();
    ctx.clip(body);
    for (const [sx, sy, r, c] of SPECKS) {
      ctx.fillStyle = c;
      ctx.fillRect(sx, sy, r * 1.6, r * 1.6);
    }
    const sh = ctx.createLinearGradient(-6, -26, 8, -2);
    sh.addColorStop(0.5, 'rgba(10,30,20,0)');
    sh.addColorStop(1, 'rgba(10,30,20,0.5)');
    ctx.fillStyle = sh;
    ctx.fillRect(-16, -32, 32, 32);
    ctx.fillStyle = '#fff8e0';
    ctx.fillRect(-8, -9, 1.6, 1.6);
    ctx.restore();
  }, lw);
  // the tilted mushroom on top: it bobs when Moss is pleased
  const bounce = pose.happy > 0.5 ? Math.abs(Math.sin(t * 9)) * 1.6 : 0;
  ctx.save();
  ctx.translate(3.5, -21.5 - bounce);
  ctx.rotate(0.38 + (run ? Math.sin(cyc) * 0.08 : 0));
  const stem = new Path2D();
  stem.rect(-1.3, -5.5, 2.6, 6);
  heavy(ctx, stem, () => { ctx.fillStyle = '#efe6cf'; ctx.fill(stem); }, 0.9);
  const cap = new Path2D();
  cap.moveTo(-5.8, -4.5);
  cap.quadraticCurveTo(-4.8, -10.5, 0.6, -10.6);
  cap.quadraticCurveTo(6, -10, 6, -4.5);
  cap.quadraticCurveTo(0, -3.2, -5.8, -4.5);
  cap.closePath();
  heavy(ctx, cap, () => {
    painted(ctx, cap, '#d8884a', '#7a3a1e', -5, -10, 5, -4);
    ctx.fillStyle = 'rgba(255,240,210,0.75)';
    ctx.beginPath();
    ctx.ellipse(-1.8, -8, 1.5, 0.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }, 1);
  ctx.restore();
  // seed eyes under heavy brow tufts
  const lx = pose.lookX * pose.facing * 0.8;
  const ly = pose.lookY * 0.5;
  const eye = (cx: number, cy: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(16,40,16,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.3, w + 1.2, h + 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pose.blink > 0.5) {
      ctx.strokeStyle = '#f2eebc';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - w, cy + 0.5);
      ctx.lineTo(cx + w, cy + 0.5);
      ctx.stroke();
      return;
    }
    if (pose.happy > 0.5 && pose.shock < 0.5) {
      ctx.strokeStyle = '#f2eebc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 1.2, w * 0.8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      return;
    }
    const big = pose.shock > 0.5 ? 1.25 : 1;
    ctx.fillStyle = '#f2eebc';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * big, h * big, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14140c';
    ctx.beginPath();
    ctx.arc(cx + lx * w * 0.45, cy + ly + 0.2, h * (pose.shock > 0.5 ? 0.45 : 0.7), 0, Math.PI * 2);
    ctx.fill();
  };
  eye(-4.2, -16.5, 2.5, 2);
  eye(2.4, -17.2, 2.1, 1.7);
  const brow = (pts: [number, number][]) => {
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) p.lineTo(q[0], q[1]);
    p.closePath();
    ctx.fillStyle = '#2f6a28';
    ctx.fill(p);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke(p);
  };
  const up = pose.shock > 0.5 ? -1.4 : 0;
  brow([[-8, -19 + up], [-5, -21.4 + up], [-1, -19.8 + up], [-2.5, -18.7], [-5.6, -19.2]]);
  brow([[0, -20 + up], [3, -22 + up], [6, -20.7 + up], [5, -19.4], [2, -19.5]]);
}

// ---------------------------------------------------------------- key art (title, results, finale)

export interface ArtOpts {
  look?: [number, number];
  blink?: boolean;
  spark?: number;
  grin?: boolean;
}

/** Large painted Volt with feet at (0, 0); about 140 units tall. */
export function voltArt(ctx: Ctx, o: ArtOpts = {}): void {
  const lw = 2.2;
  const bx = -28, by = -104, bw = 56, bh = 74;
  for (const lx of [-14, 13]) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const s = i / 24;
      ctx.lineTo(lx + Math.sin(s * Math.PI * 6) * 5, -30 + s * 24);
    }
    ctx.stroke();
    ctx.strokeStyle = '#b8c0c6';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
    const f = new Path2D();
    f.roundRect(lx - 9, -7, 18, 8, 3);
    heavy(ctx, f, () => { painted(ctx, f, '#4a4248', '#1e1a1e', lx - 9, -7, lx - 9, 1); }, lw);
  }
  ctx.save();
  ctx.lineCap = 'round';
  const arm = (pts: number[], col: string) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    ctx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  };
  arm([bx + 2, by + 44, bx - 14, by + 50, bx - 18, by + 62, bx - 12, by + 74], '#c0392b');
  arm([bx + bw - 2, by + 40, bx + bw + 16, by + 34, bx + bw + 20, by + 20, bx + bw + 18, by + 8], '#2b2b2b');
  ctx.restore();
  const clip = (cx: number, cy: number, a: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const j1 = new Path2D();
    j1.moveTo(0, -2); j1.lineTo(14, -5); j1.lineTo(15, -1); j1.lineTo(0, 1); j1.closePath();
    const j2 = new Path2D();
    j2.moveTo(0, 1); j2.lineTo(14, 6); j2.lineTo(13, 9); j2.lineTo(0, 4); j2.closePath();
    const h = new Path2D();
    h.roundRect(-8, -4, 10, 9, 2);
    for (const p of [j1, j2]) heavy(ctx, p, () => { ctx.fillStyle = '#b8c0c6'; ctx.fill(p); }, 1.4);
    heavy(ctx, h, () => { ctx.fillStyle = col; ctx.fill(h); }, 1.4);
    ctx.fillStyle = INK;
    for (let i = 0; i < 4; i++) ctx.fillRect(3 + i * 3, -3 + i * 0.3, 1, 1.6);
    ctx.restore();
  };
  clip(bx - 12, by + 76, 1.9, '#c0392b');
  clip(bx + bw + 18, by + 6, -1.3, '#2b2b2b');
  const t1 = new Path2D();
  t1.roundRect(-20, by - 12, 14, 14, 2);
  heavy(ctx, t1, () => painted(ctx, t1, '#e9eef0', '#7a868e', -20, by - 12, -6, by + 2), lw);
  ctx.save();
  ctx.translate(12, by);
  ctx.rotate(0.38);
  const t2 = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    t2.lineTo(Math.cos(a) * 8, -9 + Math.sin(a) * 6);
  }
  t2.closePath();
  const st = new Path2D();
  st.rect(-4, -6, 8, 7);
  heavy(ctx, st, () => { ctx.fillStyle = '#8a949a'; ctx.fill(st); }, 1.6);
  heavy(ctx, t2, () => painted(ctx, t2, '#f4f6f7', '#6e7a82', -8, -15, 8, -3), lw);
  ctx.restore();
  if (o.spark !== undefined) {
    const r = rng(o.spark);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(18, by - 20, 0, 18, by - 20, 30);
    sg.addColorStop(0, 'rgba(120,220,255,0.6)');
    sg.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(-12, by - 50, 60, 60);
    ctx.restore();
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = k ? PAL.live : PAL.spark;
      ctx.lineWidth = k ? 1.2 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      let px = 18;
      let py = by - 18;
      ctx.moveTo(px, py);
      const ang = -1.2 + k * 0.9 + (r() - 0.5) * 0.6;
      for (let i = 0; i < 4; i++) {
        px += Math.cos(ang) * 5 + (r() - 0.5) * 7;
        py += Math.sin(ang) * 5 + (r() - 0.5) * 7;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  const body = new Path2D();
  body.roundRect(bx, by, bw, bh, 7);
  heavy(ctx, body, () => {
    painted(ctx, body, '#ffd55a', '#c07a12', bx, by, bx + bw, by + bh);
    ctx.save();
    ctx.clip(body);
    const band = new Path2D();
    band.rect(bx, by + bh * 0.66, bw, bh * 0.34);
    painted(ctx, band, '#4a4a50', '#151518', bx, by + bh * 0.66, bx + bw, by + bh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx, by + bh * 0.66, bw, 2);
    ctx.fillStyle = 'rgba(255,255,240,0.55)';
    ctx.beginPath();
    ctx.roundRect(bx + 5, by + 6, 6, bh * 0.5, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,10,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx + bw - 10, by + 18, 9, 1.9, 3.6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,220,0.6)';
    ctx.beginPath();
    ctx.arc(bx + bw - 9, by + 19, 9, 0.2, 1.6);
    ctx.stroke();
    const r = rng(9);
    ctx.strokeStyle = 'rgba(90,50,10,0.35)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 9; i++) {
      const sx = bx + 8 + r() * 40;
      const sy = by + 8 + r() * 40;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 4 + r() * 6, sy + r() * 3);
      ctx.stroke();
    }
    // grime at the seams
    const gg = ctx.createLinearGradient(0, by + bh * 0.4, 0, by + bh * 0.66);
    gg.addColorStop(0, 'rgba(90,50,10,0)');
    gg.addColorStop(1, 'rgba(90,50,10,0.3)');
    ctx.fillStyle = gg;
    ctx.fillRect(bx, by + bh * 0.4, bw, bh * 0.26);
    ctx.save();
    ctx.translate(bx + 12, by + bh * 0.56);
    ctx.rotate(-0.5);
    ctx.fillStyle = 'rgba(200,206,210,0.92)';
    ctx.fillRect(-14, -5, 28, 10);
    ctx.strokeStyle = 'rgba(60,60,60,0.5)';
    ctx.lineWidth = 0.6;
    for (let i = -12; i < 14; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, -5);
      ctx.lineTo(i + 1, 5);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-14, -5, 28, 10);
    ctx.restore();
    ctx.fillStyle = 'rgba(239,230,207,0.9)';
    ctx.font = '900 11px "Arial Black","Arial",sans-serif';
    ctx.fillText('9V', bx + bw - 24, by + bh - 8);
    ctx.fillRect(bx + 8, by + bh - 12, 8, 2.4);
    ctx.restore();
  }, lw);
  const vis = new Path2D();
  const vh = o.blink ? 6 : 22;
  vis.roundRect(bx + 5, by + 27 - vh / 2, bw - 8, vh, Math.min(9, vh / 2));
  heavy(ctx, vis, () => painted(ctx, vis, '#2a3036', '#0e1114', bx, by + 16, bx, by + 38), 1.6);
  const look = o.look ?? [1, 0];
  if (!o.blink) {
    ctx.save();
    ctx.clip(vis);
    for (const [cx, cy, r] of [[bx + 19, by + 27, 8.5], [bx + 40, by + 28, 6.5]]) {
      const g2 = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0.5, cx, cy, r);
      g2.addColorStop(0, '#eaffff');
      g2.addColorStop(0.45, '#5fe0ff');
      g2.addColorStop(1, '#0f6f9a');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(cx + look[0] * r * 0.35, cy + look[1] * r * 0.35, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx - r * 0.35, cy - r * 0.4, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy, r] of [[bx + 19, by + 27, 8.5], [bx + 40, by + 28, 6.5]]) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
      g.addColorStop(0, 'rgba(57,208,255,0.45)');
      g.addColorStop(1, 'rgba(57,208,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(95,224,255,0.8)';
    ctx.fillRect(bx + 10, by + 26.5, bw - 18, 1.4);
  }
  const mw = o.grin ? 26 : 18;
  const m = new Path2D();
  m.roundRect(bx + 29 - mw / 2, by + 44, mw, 9, 3);
  heavy(ctx, m, () => {
    ctx.fillStyle = '#3a3a40';
    ctx.fill(m);
    ctx.fillStyle = '#a8b0b4';
    for (let i = 0; i < 3; i++) ctx.fillRect(bx + 32 - mw / 2, by + 46 + i * 2.4, mw - 6, 1);
  }, 1.2);
}

/** Large painted Moss with feet at (0, 0); about 130 units tall. */
export function mossArt(ctx: Ctx, o: ArtOpts = {}): void {
  const r = rng(21);
  const lw = 2.2;
  ctx.lineCap = 'round';
  for (const [rx, a] of [[-16, 0.5], [-8, 0.1], [10, -0.2], [18, -0.6]]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(rx, -14);
    ctx.quadraticCurveTo(rx + a * 6, -4, rx + a * 14, 0);
    ctx.stroke();
    ctx.strokeStyle = '#7a5434';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  const twig = (pts: [number, number][], w: number) => {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 2.4;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    ctx.strokeStyle = '#8a6038';
    ctx.lineWidth = w;
    ctx.stroke();
  };
  twig([[-26, -46], [-40, -52], [-48, -66], [-46, -74]], 3);
  twig([[-44, -62], [-54, -62]], 2);
  const leaf = new Path2D();
  leaf.moveTo(-46, -74);
  leaf.quadraticCurveTo(-62, -92, -48, -104);
  leaf.quadraticCurveTo(-36, -90, -46, -74);
  heavy(ctx, leaf, () => {
    painted(ctx, leaf, '#9ad45a', '#3f8a2a', -60, -104, -40, -74);
    ctx.strokeStyle = 'rgba(30,60,20,0.6)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-46, -76);
    ctx.lineTo(-49, -100);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,60,20,0.55)';
    ctx.beginPath();
    ctx.arc(-51, -92, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }, 1.4);
  twig([[24, -40], [38, -36], [46, -26]], 3);
  twig([[40, -36], [44, -44]], 2);
  const body = new Path2D();
  const n = noise1(21);
  const pts: [number, number][] = [];
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const base = 34 + (Math.cos(a + 0.8) < 0 ? 6 : 0);
    const rad = base * (1 + 0.08 * n(k * 0.9)) + (k % 3 === 0 ? 3 : 0);
    const px = Math.cos(a) * rad * 1.05;
    let py = Math.sin(a) * rad;
    if (py < 0 && px < 0) py *= 1 + 0.35 * (-px / 36);
    pts.push([px, -44 + py]);
  }
  body.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    body.quadraticCurveTo(mx + mx * 0.06, my + (my + 44) * 0.06, bx, by);
  }
  body.closePath();
  heavy(ctx, body, () => {
    painted(ctx, body, '#7fc24a', '#2c6a2a', -30, -84, 30, -8);
    ctx.save();
    ctx.clip(body);
    for (let i = 0; i < 300; i++) {
      const px = -40 + r() * 80;
      const py = -88 + r() * 82;
      const d = r();
      ctx.fillStyle = d < 0.5 ? rgba('#b6e07a', 0.45) : d < 0.8 ? rgba('#1f4a1f', 0.45) : rgba('#d8c25a', 0.5);
      ctx.beginPath();
      ctx.arc(px, py, 0.8 + r() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // lichen crusts
    for (let i = 0; i < 4; i++) {
      const lx = -24 + r() * 44;
      const ly = -70 + r() * 50;
      ctx.fillStyle = rgba('#c8c090', 0.55);
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.arc(lx + (r() - 0.5) * 7, ly + (r() - 0.5) * 5, 1.2 + r() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const sh = ctx.createLinearGradient(-30, -80, 30, -10);
    sh.addColorStop(0.55, 'rgba(10,30,20,0)');
    sh.addColorStop(1, 'rgba(10,30,20,0.45)');
    ctx.fillStyle = sh;
    ctx.fillRect(-50, -100, 100, 100);
    ctx.restore();
  }, lw);
  for (const [fx, fy] of [[-18, -70], [20, -58], [-26, -30]]) {
    ctx.fillStyle = '#fff8e0';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 2.2, fy + Math.sin(a) * 2.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e0a81e';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(8, -80);
  ctx.rotate(0.35);
  const stem = new Path2D();
  stem.roundRect(-4, -16, 8, 18, 3);
  heavy(ctx, stem, () => painted(ctx, stem, '#f4ead0', '#b8a888', -4, -16, 4, 2), 1.4);
  const cap = new Path2D();
  cap.moveTo(-15, -14);
  cap.quadraticCurveTo(-12, -32, 2, -32);
  cap.quadraticCurveTo(16, -30, 16, -14);
  cap.quadraticCurveTo(0, -10, -15, -14);
  heavy(ctx, cap, () => {
    painted(ctx, cap, '#c07a4a', '#6a3a1e', -15, -32, 16, -12);
    ctx.fillStyle = 'rgba(255,240,210,0.7)';
    ctx.beginPath();
    ctx.ellipse(-4, -25, 4, 2, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,220,180,0.6)';
    for (const [sx, sy] of [[6, -24], [10, -18], [-8, -18]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1.6);
  ctx.restore();
  const look = o.look?.[0] ?? -1;
  const eye = (cx: number, cy: number, w: number, h: number, rot: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(16,40,16,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 1, w + 3, h + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (o.blink) {
      ctx.strokeStyle = '#f2eebc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-w, 1);
      ctx.quadraticCurveTo(0, 2.5, w, 1);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const p = new Path2D();
    p.moveTo(-w, 0);
    p.quadraticCurveTo(0, -h * 1.4, w, 0);
    p.quadraticCurveTo(0, h * 1.2, -w, 0);
    ctx.fillStyle = '#f2eebc';
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = '#1a1a10';
    ctx.beginPath();
    ctx.arc(look * w * 0.35, 0.5, h * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(look * w * 0.35 - 1.2, -1.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke(p);
    ctx.restore();
  };
  eye(-12, -50, 6.5, 5.2, 0.18);
  eye(8, -52, 5.6, 4.6, -0.12);
  const brow = (pts: [number, number][]) => {
    ctx.fillStyle = '#2f6a28';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    const p = new Path2D();
    p.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) p.lineTo(q[0], q[1]);
    p.closePath();
    ctx.fill(p);
    ctx.stroke(p);
  };
  brow([[-23, -55], [-15, -61], [-3, -57], [-7, -53], [-16, -55]]);
  brow([[0, -57], [9, -62], [18, -59], [15, -55], [6, -55]]);
  ctx.fillStyle = 'rgba(16,30,12,0.9)';
  ctx.beginPath();
  if (o.grin) {
    ctx.moveTo(-10, -38);
    ctx.quadraticCurveTo(0, -27, 11, -39);
    ctx.quadraticCurveTo(1, -33, -10, -38);
  } else {
    ctx.moveTo(-7, -37);
    ctx.quadraticCurveTo(0, -31, 8, -38);
    ctx.quadraticCurveTo(1, -34, -7, -37);
  }
  ctx.fill();
  ctx.fillStyle = '#e8e0b0';
  ctx.fillRect(1, -36, 2, 2);
}

/** Pre-renders key art into a canvas at the given scale. Returns the canvas and the feet anchor. */
export function bakeArt(who: 'volt' | 'moss', scale: number, dpr: number, o: ArtOpts = {}): { c: HTMLCanvasElement; ax: number; ay: number } {
  const w = 140 * scale;
  const h = 175 * scale;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const ax = w / 2;
  const ay = h - 6 * scale;
  g.translate(ax, ay);
  g.scale(scale, scale);
  if (who === 'volt') voltArt(g, o);
  else mossArt(g, o);
  return { c, ax, ay };
}

