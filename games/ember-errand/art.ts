/**
 * Ember Errand art: a snowy cut-paper diorama. Static layers (the sheet, ledges, thorns,
 * vent grates, pool basins) are painted once per level into an offscreen canvas; the ember,
 * cords, ice, fungus, braziers and sparks are drawn every frame, mostly from cached sprites.
 */
import { EMBER_R, SPARK_R, WORLD_H, WORLD_W, type LevelDef, type Solid, type ZoneDef } from './physics';
import {
  blob,
  canvas,
  clamp,
  cutOutline,
  cutRect,
  grain,
  INK,
  inset,
  paperPiece,
  pencil,
  pencilText,
  polyPath,
  rng,
  snowflake,
  stitch,
  tape,
  tack,
  wash,
  withShadow,
  type Ctx,
  type Pt,
} from './paper';

export { INK };

// ---------------------------------------------------------------- shapes

/** A paper flame tongue: round bottom, bulging sides, a curled tip leaning by `lean`. */
export function flamePts(r: number, h: number, lean: number, seed: number): Pt[] {
  const q = rng(seed);
  const j = () => (q() - 0.5) * r * 0.22;
  const pts: Pt[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    pts.push([Math.cos(a) * r + j() * 0.4, Math.sin(a) * r * 0.85]);
  }
  pts.push([-r * 1.02 + j(), -h * 0.22]);
  pts.push([-r * 0.8 + lean * 0.3 + j(), -h * 0.48]);
  pts.push([-r * 0.38 + lean * 0.65 + j(), -h * 0.74]);
  pts.push([lean - r * 0.1, -h]);
  pts.push([lean + r * 0.3, -h * 0.86]);
  pts.push([lean * 0.7 + r * 0.05, -h * 0.66]);
  pts.push([lean * 0.55 + r * 0.42 + j(), -h * 0.6]);
  pts.push([lean * 0.35 + r * 0.72 + j(), -h * 0.4]);
  pts.push([r * 0.98 + j(), -h * 0.16]);
  return pts;
}

/** Three stacked paper flames (red back, orange, yellow heart). */
export function paperFire(ctx: Ctx, x: number, y: number, r: number, h: number, lean: number, seed: number, shadow = true): void {
  const layers: Array<[string, number, number]> = [
    ['#cf3b1c', 1, 1],
    [INK.ember, 0.74, 0.78],
    [INK.emberHeart, 0.45, 0.5],
  ];
  ctx.save();
  ctx.translate(x, y);
  layers.forEach(([c, kr, kh], i) => {
    const pts = flamePts(r * kr, h * kh, lean * kh, seed + i * 7);
    const p = new Path2D();
    polyPath(p, pts);
    if (i === 0 && shadow) {
      withShadow(ctx, () => {
        ctx.fillStyle = c;
        ctx.fill(p);
      }, 2.5, 3, 0.22);
    } else {
      ctx.fillStyle = c;
      ctx.fill(p);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 0.7;
    ctx.stroke(p);
  });
  ctx.restore();
}

// ---------------------------------------------------------------- the sheet

/** Soft cut-paper hill line, shared by the level sheet, title and hearth list. */
function hillLine(x0: number, x1: number, base: number, amp: number, seed: number): Pt[] {
  const q = rng(seed);
  const pts: Pt[] = [];
  const f1 = 0.004 + q() * 0.004;
  const f2 = 0.011 + q() * 0.006;
  const p1 = q() * 6;
  const p2 = q() * 6;
  for (let x = x0; x <= x1 + 1; x += 16) pts.push([x, base - Math.sin(x * f1 + p1) * amp - Math.sin(x * f2 + p2) * amp * 0.35 + (q() - 0.5) * 1.4]);
  return pts;
}

/** A felt pine: three stacked felt tiers with a stitched edge and a felt trunk. */
export function feltTree(ctx: Ctx, x: number, y: number, h: number, seed: number, muted = 0): void {
  const q = rng(seed);
  const w = h * (0.52 + q() * 0.12);
  const colA = muted ? '#5d8476' : INK.pineLight;
  const colB = muted ? '#4a6d61' : INK.pine;
  const trunk = cutRect(h * 0.1, h * 0.2, seed + 3, 0.6).map(([a, b]) => [a + x, b + y - h * 0.08] as Pt);
  paperPiece(ctx, trunk, INK.bark, { grain: 0.6, shadow: 0.6 });
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const bw = w * (1 - t * 0.38);
    const top = y - h * 0.15 - h * (0.32 + t * 0.26) - h * 0.24;
    const bot = y - h * 0.15 - h * t * 0.27;
    const lean = (q() - 0.5) * h * 0.06;
    const pts: Pt[] = [
      [x + lean, top],
      [x + bw * 0.18, top + (bot - top) * 0.42],
      [x + bw * 0.5 + (q() - 0.5) * 4, bot],
      [x + bw * 0.12, bot - 3],
      [x - bw * 0.14, bot - 1],
      [x - bw * 0.5 + (q() - 0.5) * 4, bot + 1],
      [x - bw * 0.2, top + (bot - top) * 0.45],
    ];
    const cut = cutOutline(pts, seed + i * 11, 1, 10);
    paperPiece(ctx, cut, i % 2 ? colA : colB, { grain: 1, shadow: 0.8, edge: 'rgba(255,255,255,0.12)' });
    stitch(ctx, inset(cut, 4), muted ? 'rgba(232,226,200,0.75)' : 'rgba(236,228,196,0.85)', true, [3, 3], 1);
    if (q() < 0.7) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x - bw * 0.25, bot - 3, bw * 0.16, 2.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A paper fox peeking out from the right side of something at (x, y). */
export function paperFox(ctx: Ctx, x: number, y: number, s: number, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  const head: Pt[] = [[-4, -10], [2, -22], [8, -12], [16, -14], [18, -25], [24, -10], [30, -2], [26, 8], [14, 14], [0, 10], [-4, 2]];
  paperPiece(ctx, cutOutline(head, 41, 0.6, 6), '#b8744a', { grain: 0.8, shadow: 0.7 });
  paperPiece(ctx, cutOutline([[12, 4], [28, -1], [31, 4], [24, 10], [14, 12]], 42, 0.5, 5), '#f4ece0', { grain: 0.5, shadow: 0.3 });
  paperPiece(ctx, cutOutline([[4, -16], [7, -9], [2, -11]], 43, 0.3, 4), '#5a3020', { shadow: 0, grain: 0 });
  paperPiece(ctx, cutOutline([[18, -21], [21, -11], [16, -12]], 44, 0.3, 4), '#5a3020', { shadow: 0, grain: 0 });
  ctx.fillStyle = '#2a1a14';
  ctx.beginPath();
  ctx.arc(31, 3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a1a14';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(15, -4);
  ctx.lineTo(19, -5);
  ctx.moveTo(8, -3);
  ctx.lineTo(10, -1);
  ctx.stroke();
  ctx.restore();
}

/** A small felt pine (one tier) for the far treeline. */
function feltPine(ctx: Ctx, x: number, y: number, h: number, seed: number, color: string): void {
  const q = rng(seed);
  const w = h * (0.5 + q() * 0.15);
  const pts = cutOutline([[x + (q() - 0.5) * 3, y - h], [x + w * 0.22, y - h * 0.55], [x + w / 2, y], [x - w / 2, y + 1], [x - w * 0.2, y - h * 0.5]], seed, 0.8, 8);
  paperPiece(ctx, pts, color, { grain: 0.9, shadow: 0.7, edge: 'rgba(255,255,255,0.1)' });
  stitch(ctx, inset(pts, 3.5), 'rgba(226,220,190,0.7)', true, [2.5, 2.5], 0.8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.12, y - h * 0.5, w * 0.14, 2, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

/** A cut-paper cabin with a snowy roof, a felt door and one warm window. */
export function paperCabin(ctx: Ctx, x: number, y: number, s: number, seed: number): void {
  const q = rng(seed * 13 + 5);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const wall = q() < 0.5 ? '#8a6a52' : '#7a5a46';
  paperPiece(ctx, cutOutline([[16, -56], [24, -56], [24, -38], [16, -38]], seed + 1, 0.4, 6), '#6d5a4c', { grain: 0.8, shadow: 0.6 });
  paperPiece(ctx, cutOutline([[-28, -30], [28, -30], [28, 0], [-28, 0]], seed + 2, 0.7, 10), wall, { grain: 1, shadow: 1 });
  ctx.strokeStyle = 'rgba(40,24,14,0.35)';
  ctx.lineWidth = 0.8;
  for (let yy = -24; yy < 0; yy += 6) {
    ctx.beginPath();
    ctx.moveTo(-27, yy);
    ctx.lineTo(27, yy + (q() - 0.5));
    ctx.stroke();
  }
  paperPiece(ctx, cutOutline([[-36, -28], [0, -54], [36, -28], [30, -24], [0, -46], [-30, -24]], seed + 3, 0.8, 10), '#5e4536', { grain: 1, shadow: 0.9 });
  paperPiece(ctx, cutOutline([[-38, -29], [0, -57], [38, -29], [33, -26], [16, -36], [8, -33], [0, -48], [-12, -38], [-33, -26]], seed + 4, 0.8, 10), '#ffffff', { grain: 0.3, shadow: 0.6, edge: 'rgba(160,180,200,0.6)' });
  paperPiece(ctx, cutOutline([[-20, -22], [-8, -22], [-8, -10], [-20, -10]], seed + 5, 0.3, 6), '#ffd25a', { grain: 0.4, shadow: 0.3 });
  ctx.strokeStyle = '#5e4536';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.lineTo(-14, -10);
  ctx.moveTo(-20, -16);
  ctx.lineTo(-8, -16);
  ctx.stroke();
  const glow = ctx.createRadialGradient(-14, -16, 2, -14, -16, 26);
  glow.addColorStop(0, 'rgba(255,190,100,0.35)');
  glow.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-40, -42, 52, 52);
  paperPiece(ctx, cutOutline([[6, -20], [18, -20], [18, 0], [6, 0]], seed + 6, 0.3, 6), INK.pine, { grain: 1, shadow: 0.4 });
  stitch(ctx, [[8, -18], [16, -18], [16, -2], [8, -2]], 'rgba(230,220,190,0.8)', true, [2, 2], 0.7);
  ctx.restore();
}

/** A sagging twine of paper pennants pinned across a corner of the sheet. */
export function bunting(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number): void {
  const q = rng(seed * 7 + 1);
  const sag = 34 + q() * 16;
  const at = (t: number): Pt => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag];
  ctx.strokeStyle = 'rgba(30,30,40,0.18)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const [x, y] = at(i / 20);
    if (i) ctx.lineTo(x + 1.5, y + 2);
    else ctx.moveTo(x + 1.5, y + 2);
  }
  ctx.stroke();
  ctx.strokeStyle = '#8c7a62';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const [x, y] = at(i / 20);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  const cols = ['#e9d9a6', '#5f82a0', '#f6f0de', '#3f7a5e', '#d9b45a'];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const [ax, ay] = at((i - 0.32) / n);
    const [bx, by] = at((i + 0.32) / n);
    const mx = (ax + bx) / 2 + (q() - 0.5) * 3;
    const my = (ay + by) / 2 + 24 + q() * 4;
    paperPiece(ctx, cutOutline([[ax, ay], [bx, by], [mx, my]], seed * 31 + i, 0.4, 8), cols[(i + seed) % cols.length], { grain: 0.9, shadow: 0.8 });
  }
  if (x0 > 0) tack(ctx, x0, y0, 4.5);
  if (x1 < WORLD_W) tack(ctx, x1, y1, 4.5);
}

/** The snowy sheet behind a level: watercolour sky, one layer of paper hills, felt trees, details. */
export function paintSheet(ctx: Ctx, def: LevelDef, index: number, total: number): void {
  const q = rng(index * 97 + 13);
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#9db7cc');
  sky.addColorStop(0.55, '#dfe7ec');
  sky.addColorStop(1, INK.paper);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  for (let band = 0; band < 3; band++) {
    const p = new Path2D();
    const top = -20 + band * 40;
    const bottom = 170 + band * 70 + q() * 40;
    p.moveTo(-20, top);
    p.lineTo(WORLD_W + 20, top);
    for (let x = WORLD_W + 20; x >= -20; x -= 30) p.lineTo(x, bottom + Math.sin(x * 0.012 + band * 2 + index) * 22 + (q() - 0.5) * 10);
    p.closePath();
    wash(ctx, p, band === 0 ? '#5f82a0' : INK.washDeep, index * 7 + band, band === 0 ? 0.42 : 0.26);
  }
  for (let i = 0; i < 5; i++) {
    const bloom = new Path2D();
    const bx = q() * WORLD_W;
    const by = 40 + q() * 240;
    const pts = blob(60 + q() * 90, 26 + q() * 30, index * 11 + i, 0.12, 26);
    bloom.moveTo(bx + pts[0][0], by + pts[0][1]);
    for (const [px, py] of pts) bloom.lineTo(bx + px, by + py);
    bloom.closePath();
    wash(ctx, bloom, i % 2 ? '#56789a' : '#c3d3df', index * 3 + i + 40, i % 2 ? 0.22 : 0.4);
  }
  for (let i = 0; i < 4; i++) {
    const x = q() * WORLD_W;
    const y = 30 + q() * 160;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 40 + q() * 60);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 110, y - 110, 220, 220);
  }

  // far hill with a felt treeline and, on some sheets, a paper cabin or a little village
  const far = hillLine(-20, WORLD_W + 20, 372 + q() * 24, 22, index * 7 + 4);
  const farY = (x: number) => far[Math.max(0, Math.min(far.length - 1, Math.round((x + 20) / 16)))][1];
  const housing = index % 3;
  const houseX = 120 + q() * (WORLD_W - 240);
  for (let x = -10 + q() * 20; x < WORLD_W + 20; x += 34 + q() * 30) {
    if (housing !== 1 && Math.abs(x - houseX) < 70) continue;
    const h = 36 + q() * 34;
    feltPine(ctx, x, farY(x) + 10, h, index * 41 + Math.round(x), q() < 0.5 ? '#3d6a59' : '#4c7a68');
  }
  paperPiece(ctx, [...far, [WORLD_W + 20, WORLD_H + 20], [-20, WORLD_H + 20]] as Pt[], '#c6d5e1', { grain: 1, shadow: 0.9 });
  if (housing === 0) paperCabin(ctx, houseX, farY(houseX) + 6, 1, index);
  else if (housing === 2) {
    paperCabin(ctx, houseX - 34, farY(houseX - 34) + 8, 0.75, index + 1);
    paperCabin(ctx, houseX + 10, farY(houseX + 10) + 4, 0.95, index + 2);
    paperCabin(ctx, houseX + 52, farY(houseX + 52) + 9, 0.7, index + 3);
  }

  const hill = hillLine(-20, WORLD_W + 20, 440 + q() * 30, 26, index * 3 + 1);
  const hp = [...hill, [WORLD_W + 20, WORLD_H + 20], [-20, WORLD_H + 20]] as Pt[];
  paperPiece(ctx, hp, '#9fb7cb', { grain: 1, shadow: 1 });

  if (index % 2 === 0) {
    const busy = (a: number, b: number) =>
      (def.ropes ?? []).some(([x, y]) => x > a - 30 && x < b + 30 && y < 150) ||
      [...(def.walls ?? []), ...(def.ice ?? [])].some(([x, y, w, h]) => x + w / 2 > a && x - w / 2 < b && y - h / 2 < 120);
    const len = 320 + q() * 60;
    const lift = q() * 20;
    const opts = [-10, WORLD_W - len + 10].filter((x0) => !busy(x0, x0 + len));
    if (opts.length) bunting(ctx, opts[0], 22 + lift, opts[0] + len, 34 + lift, index);
  }

  const trees = 2 + Math.floor(q() * 3);
  const spots: number[] = [];
  for (let i = 0; i < trees; i++) spots.push(40 + q() * (WORLD_W - 80));
  spots.sort((a, b) => a - b);
  const foxAt = index % 4 === 2 ? Math.floor(q() * trees) : -1;
  spots.forEach((tx, i) => {
    const hx = Math.round(tx / 16);
    const gy = hill[Math.max(0, Math.min(hill.length - 1, hx + 1))][1];
    const h = 70 + q() * 50;
    if (i === foxAt) paperFox(ctx, tx + h * 0.2, gy - 8, 0.85);
    feltTree(ctx, tx, gy + 22, h, index * 31 + i, 1);
  });

  const bank = hillLine(-20, WORLD_W + 20, 530 + q() * 20, 14, index * 5 + 2);
  const bp = [...bank, [WORLD_W + 20, WORLD_H + 20], [-20, WORLD_H + 20]] as Pt[];
  paperPiece(ctx, bp, '#fbfaf6', { grain: 0.7, shadow: 1.2 });

  if (index % 3 !== 1) {
    let fx = 60 + q() * 200;
    const dir = q() < 0.5 ? 1 : -1;
    if (dir < 0) fx = WORLD_W - fx;
    for (let i = 0; i < 9; i++) {
      const px = fx + dir * i * 26;
      const k = Math.round((px + 20) / 16);
      const gy = bank[Math.max(0, Math.min(bank.length - 1, k))][1] + 18 + (i % 2) * 7;
      ctx.fillStyle = 'rgba(120,140,160,0.22)';
      ctx.beginPath();
      ctx.ellipse(px, gy, 4.5, 2.4, dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(px + 0.6, gy + 0.8, 3.4, 1.4, dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  pencilText(ctx, `${index + 1}/${total}`, WORLD_W - 28, WORLD_H - 18, 15, -0.05, 'right');
  pencil(ctx, [[WORLD_W - 70, WORLD_H - 8], [WORLD_W - 26, WORLD_H - 9]], index + 5, 0.8);
  grain(ctx, 0, 0, WORLD_W, WORLD_H, 0.5);
}

// ---------------------------------------------------------------- solids (cached)

/** Card ledges and stone-paper blocks, each with a drop shadow, snow cap and maybe tape. */
export function paintWall(ctx: Ctx, s: Solid, seed: number): void {
  const q = rng(seed);
  const thin = Math.min(s.w, s.h) <= 26;
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  if (thin) {
    const pts = cutRect(s.w, s.h, seed, 1.1);
    const g = ctx.createLinearGradient(0, -s.h / 2, 0, s.h / 2);
    g.addColorStop(0, '#7d5a40');
    g.addColorStop(1, '#5c3f2b');
    paperPiece(ctx, pts, g, { grain: 1, shadow: 1, edge: 'rgba(255,220,180,0.3)' });
    ctx.strokeStyle = 'rgba(40,24,14,0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const long = s.w >= s.h;
    for (let i = 0; i < 2; i++) {
      const o = (q() - 0.5) * Math.min(s.w, s.h) * 0.5;
      if (long) {
        ctx.moveTo(-s.w / 2 + 4, o);
        ctx.lineTo(s.w / 2 - 4 - q() * s.w * 0.4, o + (q() - 0.5));
      } else {
        ctx.moveTo(o, -s.h / 2 + 4);
        ctx.lineTo(o + (q() - 0.5), s.h / 2 - 4 - q() * s.h * 0.4);
      }
    }
    ctx.stroke();
  } else {
    const pts = cutRect(s.w, s.h, seed, 1.6);
    paperPiece(ctx, pts, '#8c9eac', { grain: 1, shadow: 1.3 });
    const strata = Math.max(1, Math.floor(s.h / 36));
    for (let i = 0; i < strata; i++) {
      const y0 = -s.h / 2 + ((i + 0.55) * s.h) / (strata + 0.4);
      const pts2: Pt[] = [];
      for (let x = -s.w / 2 + 2; x <= s.w / 2 - 2; x += 9) pts2.push([x, y0 + (q() - 0.5) * 3 + Math.sin(x * 0.08 + i) * 2]);
      pts2.push([s.w / 2 - 2, s.h / 2 - 2], [-s.w / 2 + 2, s.h / 2 - 2]);
      paperPiece(ctx, pts2, i % 2 ? '#7a8d9c' : '#9aa9b5', { grain: 0.9, shadow: 0.6, edge: 'rgba(255,255,255,0.5)' });
    }
    ctx.strokeStyle = 'rgba(60,75,90,0.28)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 3; i++) {
      const x0 = (q() - 0.5) * s.w * 0.7;
      const y0 = (q() - 0.5) * s.h * 0.7;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (q() - 0.5) * 14, y0 + 6 + q() * 8);
      ctx.lineTo(x0 + (q() - 0.5) * 14, y0 + 14 + q() * 8);
      ctx.stroke();
    }
  }
  const capped = Math.abs(Math.cos(s.angle)) > 0.6 && s.w > 24;
  if (capped) {
    const top = -s.h / 2;
    const cap: Pt[] = [[-s.w / 2 - 2, top + 3]];
    for (let x = -s.w / 2; x <= s.w / 2; x += 10) cap.push([x, top - 3 - Math.abs(Math.sin(x * 0.21 + seed)) * 3.2 - q()]);
    cap.push([s.w / 2 + 2, top + 3]);
    for (let x = s.w / 2 - 6; x >= -s.w / 2 + 6; x -= 14) cap.push([x, top + 3 + (q() < 0.3 ? 4 + q() * 3 : q())]);
    paperPiece(ctx, cap, '#ffffff', { grain: 0.4, shadow: 0.6, edge: 'rgba(170,190,205,0.5)' });
    if (q() < 0.55) snowflake(ctx, (q() - 0.5) * s.w * 0.7, top - 1, 4 + q() * 2, q() * 6);
  } else if (!thin && q() < 0.6) {
    snowflake(ctx, (q() - 0.5) * s.w * 0.5, (q() - 0.5) * s.h * 0.5, 4, q());
  }
  if (thin && s.w > 60 && q() < 0.55) {
    const end = q() < 0.5 ? -1 : 1;
    tape(ctx, end * (s.w / 2 - 14 - q() * 10), 0, 30 + q() * 8, Math.PI / 2 + (q() - 0.5) * 0.5, seed + 9, 13);
  } else if (!thin && q() < 0.4) {
    tape(ctx, (q() < 0.5 ? -1 : 1) * s.w * 0.5, -s.h / 2 + 10, 28, 0.7 * (q() < 0.5 ? -1 : 1), seed + 4, 13);
  }
  ctx.restore();
}

/** Frost thorns: pale cut-paper icicle teeth on a dark-blue backing strip. */
export function paintThorns(ctx: Ctx, z: ZoneDef, seed: number): void {
  const [x, y, w, h] = z;
  const vertical = h > w;
  const q = rng(seed);
  const strip: Pt[] = vertical
    ? [[x + 6, y], [x + w + 2, y], [x + w + 2, y + h], [x + 6, y + h]]
    : [[x, y + Math.min(10, h * 0.5)], [x + w, y + Math.min(10, h * 0.5)], [x + w, y + h + 4], [x, y + h + 4]];
  paperPiece(ctx, cutOutline(strip, seed, 1, 12), '#3e5d78', { grain: 1, shadow: 0.8 });
  const back: Pt[] = [];
  const front: Pt[] = [];
  if (!vertical) {
    const n = Math.max(2, Math.round(w / 15));
    const step = w / n;
    back.push([x, y + 14]);
    front.push([x, y + 14]);
    for (let i = 0; i < n; i++) {
      const bx = x + i * step;
      const tip = y - 7 - q() * 7;
      back.push([bx + step * 0.1, y + 10], [bx + step * 0.5 + 1.5, tip - 2], [bx + step * 0.92, y + 10]);
      front.push([bx + step * 0.14, y + 11], [bx + step * 0.48 + (q() - 0.5) * 3, tip + 1], [bx + step * 0.86, y + 11]);
    }
    back.push([x + w, y + 14]);
    front.push([x + w, y + 14]);
  } else {
    const n = Math.max(2, Math.round(h / 15));
    const step = h / n;
    back.push([x + 12, y]);
    front.push([x + 12, y]);
    for (let i = 0; i < n; i++) {
      const by = y + i * step;
      const tip = x - 7 - q() * 7;
      back.push([x + 9, by + step * 0.1], [tip - 2, by + step * 0.5 + 1.5], [x + 9, by + step * 0.92]);
      front.push([x + 10, by + step * 0.14], [tip + 1, by + step * 0.48 + (q() - 0.5) * 3], [x + 10, by + step * 0.86]);
    }
    back.push([x + 12, y + h]);
    front.push([x + 12, y + h]);
  }
  paperPiece(ctx, back, '#5f86a6', { grain: 0.6, shadow: 0.7 });
  const g = ctx.createLinearGradient(0, y - 12, 0, y + 12);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfe3f0');
  paperPiece(ctx, front, vertical ? '#e4f1f8' : g, { grain: 0.5, shadow: 0, edge: 'rgba(120,160,190,0.6)' });
}

/** Vent grate (a stone-paper chimney mouth) and a faint pencilled updraft. */
export function paintVent(ctx: Ctx, z: ZoneDef, seed: number): void {
  const [x, y, w, h] = z;
  const q = rng(seed);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255,240,222,0)');
  g.addColorStop(0.3, 'rgba(255,240,222,0.38)');
  g.addColorStop(0.7, 'rgba(255,240,222,0.38)');
  g.addColorStop(1, 'rgba(255,240,222,0)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 4, y, w + 8, h - 12);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(x - 4, y + h * 0.3, w + 8, h * 0.7);
  ctx.globalAlpha = 0.45;
  ctx.fillRect(x - 4, y, w + 8, h * 0.3);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const px = x + w * (0.22 + i * 0.28);
    const pts: Pt[] = [];
    for (let py = y + h - 20; py > y + 20 + q() * 40; py -= 10) pts.push([px + Math.sin(py / 22 + i * 2) * 5, py]);
    if (pts.length > 2) {
      pencil(ctx, pts, seed + i, 0.9, 'rgba(110,120,135,0.45)');
      const [ax, ay] = pts[pts.length - 1];
      pencil(ctx, [[ax - 5, ay + 6], [ax, ay], [ax + 5, ay + 6]], seed + i + 20, 0.9, 'rgba(110,120,135,0.5)');
    }
  }
  const body: Pt[] = [[x - 8, y + h - 16], [x + w + 8, y + h - 16], [x + w + 4, y + h + 2], [x - 4, y + h + 2]];
  paperPiece(ctx, cutOutline(body, seed + 2, 1, 10), '#8b9aa7', { grain: 1, shadow: 1 });
  const slots = Math.max(3, Math.round(w / 18));
  for (let i = 0; i < slots; i++) {
    const sx = x + 2 + ((i + 0.5) * (w - 4)) / slots;
    const slot = cutRect(Math.max(4, (w - 4) / slots - 6), 6, seed + 30 + i, 0.4).map(([a, b]) => [a + sx, b + y + h - 7] as Pt);
    paperPiece(ctx, slot, '#3b2a24', { grain: 0, shadow: 0 });
    ctx.fillStyle = 'rgba(255,140,60,0.6)';
    ctx.fillRect(sx - 2, y + h - 6, 4, 2);
  }
}

/** The part of a meltwater pool below its moving surface. */
export function paintPoolBasin(ctx: Ctx, z: ZoneDef, seed: number): void {
  const [x, y, w, h] = z;
  const pts = cutOutline([[x, y + 7], [x + w, y + 7], [x + w, y + h + 6], [x, y + h + 6]], seed, 1, 14);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#4f8ec6');
  g.addColorStop(1, '#3a6f9f');
  paperPiece(ctx, pts, g, { grain: 1, shadow: 0.6 });
  const q = rng(seed);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < w / 50; i++) {
    const px = x + 10 + q() * (w - 30);
    const py = y + 14 + q() * Math.max(2, h - 18);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 8 + q() * 10, py);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- dynamic pieces

/** Moving meltwater surface: two paper layers whose cut edge changes every 6 frames. */
export function drawPoolSurface(ctx: Ctx, z: ZoneDef, frame: number, seed: number): void {
  const [x, y, w] = z;
  const step = Math.floor(frame / 8);
  for (let layer = 0; layer < 2; layer++) {
    const q = rng(seed * 13 + step * 3 + layer);
    const pts: Pt[] = [];
    const amp = layer ? 2 : 3;
    const phase = step * 0.9 + layer * 1.7;
    for (let px = x; px <= x + w; px += 12) pts.push([Math.min(px, x + w), y - (layer ? 0 : 3) + Math.sin(px / 19 + phase) * amp + (q() - 0.5)]);
    pts.push([x + w, y + 10], [x, y + 10]);
    ctx.fillStyle = layer ? INK.melt : '#3f78ad';
    ctx.beginPath();
    polyPath(ctx, pts);
    ctx.fill();
    if (layer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < pts.length - 2; i += 3) {
        ctx.moveTo(pts[i][0] + 2, pts[i][1] + 3);
        ctx.lineTo(pts[i][0] + 9, pts[i][1] + 3);
      }
      ctx.stroke();
    }
  }
}

const crackCache = new Map<string, Pt[][]>();
function cracks(s: Solid): Pt[][] {
  const key = `${s.index}:${s.w}:${s.h}`;
  let c = crackCache.get(key);
  if (c) return c;
  const q = rng(s.index * 71 + Math.round(s.w + s.h));
  c = [];
  const ox = (q() - 0.5) * s.w * 0.4;
  const oy = (q() - 0.5) * s.h * 0.3;
  const n = 4;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + q();
    let px = ox;
    let py = oy;
    const line: Pt[] = [[px, py]];
    const reach = Math.max(s.w, s.h) * (0.25 + q() * 0.3);
    for (let k = 0; k < 4; k++) {
      a += (q() - 0.5) * 0.9;
      px = clamp(px + Math.cos(a) * (reach / 4), -s.w / 2 + 1, s.w / 2 - 1);
      py = clamp(py + Math.sin(a) * (reach / 4), -s.h / 2 + 1, s.h / 2 - 1);
      line.push([px, py]);
    }
    c.push(line);
  }
  crackCache.set(key, c);
  return c;
}

/** Glossy ice: the one shiny thing. `sel` 0..1 deepens the cracks and adds a marching stitch. */
export function drawIce(ctx: Ctx, s: Solid, sel: number, t: number): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  const w = s.w;
  const h = s.h;
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2 * 0.4, h / 2);
  g.addColorStop(0, '#f4fbff');
  g.addColorStop(0.45, INK.ice);
  g.addColorStop(1, '#a6d0e6');
  ctx.save();
  ctx.shadowColor = 'rgba(30,50,70,0.25)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2.8;
  ctx.shadowOffsetY = 3.5;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 2.5);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK.iceEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const long = w >= h;
  const L = long ? w : h;
  const S = long ? h : w;
  for (const [o, k] of [[-0.3, 0.14], [-0.12, 0.06]] as const) {
    ctx.beginPath();
    if (long) {
      const x0 = o * w;
      ctx.moveTo(x0, -h / 2);
      ctx.lineTo(x0 + k * L, -h / 2);
      ctx.lineTo(x0 + k * L - S * 0.8, h / 2);
      ctx.lineTo(x0 - S * 0.8, h / 2);
    } else {
      const y0 = o * h;
      ctx.moveTo(-w / 2, y0);
      ctx.lineTo(-w / 2, y0 + k * L);
      ctx.lineTo(w / 2, y0 + k * L - S * 0.8);
      ctx.lineTo(w / 2, y0 - S * 0.8);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.55;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  if (long) ctx.fillRect(-w / 2 + 3, -h / 2 + 2, w - 6, 1.6);
  else ctx.fillRect(-w / 2 + 2, -h / 2 + 3, 1.6, h - 6);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const deep = sel;
  for (const [i, line] of cracks(s).entries()) {
    if (i > 1 && deep < 0.05) continue;
    ctx.strokeStyle = `rgba(70,120,150,${0.35 + deep * 0.5})`;
    ctx.lineWidth = 0.8 + deep * 0.8;
    ctx.beginPath();
    line.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.6;
    ctx.translate(0.7, 0.7);
    ctx.stroke();
    ctx.translate(-0.7, -0.7);
  }
  ctx.restore();
  if (sel > 0) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -t * 30;
    ctx.strokeStyle = `rgba(232,96,30,${0.6 + sel * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Drum fungus: a felt cap with a stitched rim and cross-stitch spots on a paper stalk. */
export function drawSpring(ctx: Ctx, s: Solid, squash: number): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  const k = 1 - squash * 0.35;
  const stalk = [[-s.w * 0.12, 0], [s.w * 0.12, 0], [s.w * 0.15, 26], [-s.w * 0.1, 27]] as Pt[];
  withShadow(ctx, () => {
    ctx.fillStyle = '#efe7d6';
    ctx.beginPath();
    polyPath(ctx, stalk);
    ctx.fill();
  }, 2.5, 3);
  ctx.strokeStyle = 'rgba(120,100,80,0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-s.w * 0.04, 4);
  ctx.lineTo(-s.w * 0.02, 22);
  ctx.moveTo(s.w * 0.06, 6);
  ctx.lineTo(s.w * 0.07, 20);
  ctx.stroke();
  const rx = s.w / 2 + 4;
  const ry = (s.h + 12) * k;
  const by = s.h / 2 - 2;
  const cap: Pt[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    const wob = i % 3 === 1 ? 1.04 : 1;
    cap.push([Math.cos(a) * rx * wob, by + Math.sin(a) * ry * wob]);
  }
  cap.push([rx * 0.7, by + 3], [-rx * 0.7, by + 3]);
  const g = ctx.createLinearGradient(0, by - ry, 0, by);
  g.addColorStop(0, INK.pineLight);
  g.addColorStop(1, INK.pine);
  withShadow(ctx, () => {
    ctx.fillStyle = g;
    ctx.beginPath();
    polyPath(ctx, cap);
    ctx.fill();
  }, 3, 4);
  const rim: Pt[] = [];
  for (let i = 1; i < 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    rim.push([Math.cos(a) * (rx - 5), by + Math.sin(a) * (ry - 5)]);
  }
  stitch(ctx, rim, '#f0e6c8', false, [3, 3], 1.1);
  for (const [x, y, r] of [[-0.28, -0.4, 4.2], [0.06, -0.7, 5], [0.3, -0.3, 3.4]] as const) {
    const cx = x * s.w;
    const cy = by + y * ry;
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b2a688';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([1.6, 1.4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.35, by - ry * 0.62, rx * 0.25, ry * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Brass tack holding a cord, with a little wool knot. */
export function drawAnchor(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = INK.woolDark;
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 5, 4, 3, 0.4, 0, Math.PI * 2);
  ctx.fill();
  tack(ctx, x, y, 6);
}

const fuzzCache = new Map<number, number[]>();

/** Red wool cord: a twisted double strand with stray fibres along `pts`. */
export function drawCord(ctx: Ctx, pts: Array<{ x: number; y: number }>, from: number, to: number, selected: number, seed = 1, scale = 1): void {
  if (to - from < 1) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[from].x, pts[from].y);
    for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i].x, pts[i].y);
  };
  if (selected > 0) {
    ctx.strokeStyle = `rgba(255,214,140,${0.35 + selected * 0.35})`;
    ctx.lineWidth = 11 * scale;
    trace();
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40,30,40,0.18)';
  ctx.lineWidth = 3.6 * scale;
  ctx.translate(2, 2.5);
  trace();
  ctx.stroke();
  ctx.translate(-2, -2.5);
  ctx.strokeStyle = INK.wool;
  ctx.lineWidth = 3.4 * scale;
  trace();
  ctx.stroke();
  let fz = fuzzCache.get(seed);
  if (!fz) {
    const q = rng(seed * 17 + 3);
    fz = [];
    for (let i = 0; i < 400; i++) fz.push(q());
    fuzzCache.set(seed, fz);
  }
  ctx.strokeStyle = INK.woolDark;
  ctx.lineWidth = 1.1 * scale;
  ctx.beginPath();
  let fi = 0;
  for (let i = from; i < to; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const n = Math.max(1, Math.round(len / (4 * scale)));
    for (let k = 0; k < n; k++) {
      const px = a.x + (dx * (k + 0.5)) / n;
      const py = a.y + (dy * (k + 0.5)) / n;
      const w = 1.6 * scale;
      ctx.moveTo(px - uy * w - ux * w * 0.7, py + ux * w - uy * w * 0.7);
      ctx.lineTo(px + uy * w + ux * w * 0.7, py - ux * w + uy * w * 0.7);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,90,80,0.9)';
  ctx.lineWidth = 0.7 * scale;
  ctx.beginPath();
  for (let i = from; i < to; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    for (let k = 0; k < 2; k++) {
      const r1 = fz[fi++ % fz.length];
      const r2 = fz[fi++ % fz.length];
      const r3 = fz[fi++ % fz.length];
      if (r3 < 0.35) continue;
      const px = a.x + (b.x - a.x) * r1;
      const py = a.y + (b.y - a.y) * r1;
      const ang = r2 * Math.PI * 2;
      const l = (2 + r3 * 3) * scale;
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * l, py + Math.sin(ang) * l);
    }
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- ember

interface EmberSprites {
  k: number;
  body: HTMLCanvasElement;
  hearts: HTMLCanvasElement[];
  glow: HTMLCanvasElement;
}

let emberSprites: EmberSprites | null = null;

export function getEmberSprites(): EmberSprites {
  if (emberSprites) return emberSprites;
  const k = 4;
  const R = EMBER_R + 2;
  const S = Math.ceil((R * 2 + 14) * k);
  const body = canvas(S, S);
  const b = body.getContext('2d')!;
  b.translate(S / 2, S / 2);
  b.scale(k, k);
  const back = blob(R, R - 1, 9, 0.12, 15).map(([x, y]) => [x + 1.2, y + 1.6] as Pt);
  paperPiece(b, back, INK.coalDark, { grain: 0.7, shadow: 0.9 });
  const face = blob(R - 1, R - 2, 4, 0.13, 15);
  const g = b.createRadialGradient(-3, -4, 2, 0, 0, R);
  g.addColorStop(0, '#a8361f');
  g.addColorStop(1, INK.coal);
  paperPiece(b, face, g, { grain: 1, shadow: 0, edge: 'rgba(255,170,120,0.5)' });
  const hearts: HTMLCanvasElement[] = [];
  for (let v = 0; v < 4; v++) {
    const hc = canvas(S, S);
    const h = hc.getContext('2d')!;
    h.translate(S / 2, S / 2);
    h.scale(k, k);
    const outer = blob(R * 0.5, R * 0.42, 100 + v * 7, 0.26, 8).map(([x, y]) => [x + 2.5, y + 5] as Pt);
    h.fillStyle = INK.ember;
    h.beginPath();
    polyPath(h, outer);
    h.fill();
    const inner = blob(R * 0.26, R * 0.2, 200 + v * 5, 0.3, 7).map(([x, y]) => [x + 2, y + 6] as Pt);
    h.fillStyle = INK.emberHeart;
    h.beginPath();
    polyPath(h, inner);
    h.fill();
    const q = rng(300 + v);
    h.strokeStyle = INK.ember;
    h.lineWidth = 1.1;
    h.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = q() * Math.PI * 2;
      h.beginPath();
      h.moveTo(2.5 + Math.cos(a) * R * 0.4, 5 + Math.sin(a) * R * 0.35);
      h.lineTo(2.5 + Math.cos(a + 0.35) * R * 0.8, 3 + Math.sin(a + 0.35) * R * 0.75);
      h.stroke();
    }
    hearts.push(hc);
  }
  const glow = canvas(256, 256);
  const gg = glow.getContext('2d')!;
  const rad = gg.createRadialGradient(128, 128, 6, 128, 128, 128);
  rad.addColorStop(0, 'rgba(255,160,70,0.7)');
  rad.addColorStop(0.35, 'rgba(255,165,80,0.34)');
  rad.addColorStop(0.7, 'rgba(255,180,110,0.1)');
  rad.addColorStop(1, 'rgba(255,190,120,0)');
  gg.fillStyle = rad;
  gg.fillRect(0, 0, 256, 256);
  emberSprites = { k, body, hearts, glow };
  return emberSprites;
}

/** The warm light the ember throws on nearby paper: a tint (30 %) plus a small additive core. */
export function drawGlow(ctx: Ctx, x: number, y: number, radius: number, strength = 1): void {
  const sp = getEmberSprites();
  ctx.save();
  ctx.globalAlpha = 0.8 * strength;
  ctx.drawImage(sp.glow, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.35 * strength;
  ctx.drawImage(sp.glow, x - radius * 0.4, y - radius * 0.4, radius * 0.8, radius * 0.8);
  ctx.restore();
}

export type Mood = 'brave' | 'wince' | 'worried' | 'happy';

/** The paper-cut ember. `frame` drives the 6-frame stop-motion flicker. */
export function drawEmber(ctx: Ctx, x: number, y: number, vx: number, vy: number, frame: number, roll: number, mood: Mood, scale = 1): void {
  const sp = getEmberSprites();
  const S = sp.body.width / sp.k;
  const step = Math.floor(frame / 6);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const lean = clamp(-vx * 0.09, -0.8, 0.8);
  const sw = clamp(Math.hypot(vx, vy) * 0.03, 0, 0.35);
  ctx.save();
  ctx.translate(2, -EMBER_R + 6);
  ctx.rotate(lean + 0.12);
  paperFire(ctx, 0, 0, 7.5, 24 + sw * 10, 4 - sw * 4, 500 + (step % 4) * 11, true);
  ctx.restore();
  ctx.save();
  ctx.rotate(roll / EMBER_R);
  ctx.drawImage(sp.body, -S / 2, -S / 2, S, S);
  ctx.drawImage(sp.hearts[step % 4], -S / 2, -S / 2, S, S);
  ctx.restore();
  const speed = Math.hypot(vx, vy);
  const lx = speed > 0.5 ? clamp(vx * 0.25, -2.5, 2.5) : 0;
  const ly = speed > 0.5 ? clamp(vy * 0.2, -2, 2) : 0;
  ctx.translate(lx, ly - 1);
  ctx.strokeStyle = '#2b0a06';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  if (mood === 'wince') {
    ctx.moveTo(-8, -5.5);
    ctx.lineTo(-4, -3);
    ctx.lineTo(-8, -0.5);
    ctx.moveTo(7.5, -6);
    ctx.lineTo(3.5, -3.5);
    ctx.lineTo(7.5, -1);
  } else if (mood === 'worried') {
    ctx.moveTo(-5.5, -5);
    ctx.lineTo(-5.5, -1.5);
    ctx.moveTo(5, -5);
    ctx.lineTo(5, -1.5);
    ctx.moveTo(-8, -7);
    ctx.lineTo(-3.5, -9);
    ctx.moveTo(8, -7.5);
    ctx.lineTo(3.5, -9);
  } else if (mood === 'happy') {
    ctx.moveTo(-8, -2);
    ctx.quadraticCurveTo(-5.5, -6.5, -3, -2);
    ctx.moveTo(3, -2.5);
    ctx.quadraticCurveTo(5.5, -7, 8, -2.5);
  } else {
    ctx.moveTo(-5.5, -5.5);
    ctx.lineTo(-5.2, -1.5);
    ctx.moveTo(5, -6);
    ctx.lineTo(5.3, -2);
    ctx.moveTo(1.8, -10);
    ctx.lineTo(8.5, -8);
  }
  ctx.translate(0.5, 0.7);
  ctx.stroke();
  ctx.translate(-0.5, -0.7);
  ctx.strokeStyle = '#ffe1a6';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = '#2b0a06';
  ctx.lineWidth = 2;
  ctx.setLineDash([2.4, 1.7]);
  ctx.beginPath();
  if (mood === 'wince') {
    ctx.moveTo(-4.5, 5);
    ctx.lineTo(-2, 3.5);
    ctx.lineTo(0, 5);
    ctx.lineTo(2, 3.5);
    ctx.lineTo(4.5, 5);
  } else if (mood === 'worried') {
    ctx.moveTo(-3.5, 6.5);
    ctx.quadraticCurveTo(0, 2.5, 3.5, 6);
  } else if (mood === 'happy') {
    ctx.moveTo(-5, 2.5);
    ctx.quadraticCurveTo(0, 8.5, 5.5, 2);
  } else {
    ctx.moveTo(-4, 4.5);
    ctx.quadraticCurveTo(1, 7, 5, 2.5);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ---------------------------------------------------------------- brazier

interface BrazierSprites {
  k: number;
  back: HTMLCanvasElement;
  sleep: HTMLCanvasElement;
  awake: HTMLCanvasElement;
  frost: HTMLCanvasElement;
}
let brazier: BrazierSprites | null = null;

const BW = 130;
const BH = 118;
const BY = 70;

function bowlPts(): Pt[] {
  const pts: Pt[] = [[-54, -14]];
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push([Math.cos(Math.PI - a) * 52, -14 + Math.sin(a) * 42]);
  }
  pts.push([54, -14]);
  return pts;
}

function brazierBack(c: Ctx): void {
  const mouth: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    mouth.push([Math.cos(a) * 50, -20 + Math.sin(a) * 7]);
  }
  c.fillStyle = '#3d4850';
  c.beginPath();
  polyPath(c, mouth);
  c.fill();
}

function brazierFront(c: Ctx, face: 'sleep' | 'awake' | 'frost'): void {
  for (const fx of [-26, 0, 24]) {
    const foot: Pt[] = [[fx - 9, 22], [fx + 9, 22], [fx + 7 + (fx > 0 ? 3 : 0), 38], [fx - 8, 38]];
    paperPiece(c, cutOutline(foot, 62 + fx, 0.6, 8), '#6f7f8b', { grain: 1, shadow: 0.9 });
  }
  const g = c.createLinearGradient(-50, -14, 40, 30);
  g.addColorStop(0, '#c3cfd8');
  g.addColorStop(0.6, '#a2b2be');
  g.addColorStop(1, '#8496a3');
  const bowl = cutOutline(bowlPts(), 63, 1, 10);
  paperPiece(c, bowl, g, { grain: 1, shadow: 1.2 });
  const band: Pt[] = [[-48, 4], [48, 4], [43, 13], [-43, 13]];
  paperPiece(c, cutOutline(band, 66, 0.6, 9), '#7f93a3', { grain: 1, shadow: 0.4, edge: 'rgba(255,255,255,0.45)' });
  c.strokeStyle = 'rgba(240,245,250,0.85)';
  c.lineWidth = 1.1;
  c.beginPath();
  for (let x = -42; x < 40; x += 8) {
    c.moveTo(x, 5.5);
    c.lineTo(x + 4, 11.5);
    c.lineTo(x + 8, 5.5);
  }
  c.stroke();
  const rim: Pt[] = [[-60, -25], [-20, -27], [-12, -23], [-6, -27], [60, -24], [56, -12], [-56, -12]];
  const rg = c.createLinearGradient(0, -27, 0, -12);
  rg.addColorStop(0, '#dbe4ea');
  rg.addColorStop(1, '#9cadba');
  paperPiece(c, cutOutline(rim, 64, 0.8, 12), rg, { grain: 1, shadow: 1, edge: 'rgba(255,255,255,0.7)' });
  paperPiece(c, cutOutline([[-60, -27], [-36, -30], [-28, -25], [-58, -22]], 65, 0.6, 8), '#ffffff', { grain: 0.3, shadow: 0.5 });
  c.strokeStyle = 'rgba(60,70,85,0.45)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(30, 16);
  c.lineTo(34, 22);
  c.lineTo(31, 28);
  c.moveTo(-36, -8);
  c.lineTo(-31, -3);
  c.stroke();
  snowflake(c, 42, 20, 4.2, 0.4);
  c.strokeStyle = '#33281f';
  c.fillStyle = '#33281f';
  c.lineCap = 'round';
  c.lineWidth = 2;
  if (face === 'awake') {
    c.beginPath();
    c.ellipse(-13, -4, 2.6, 3.4, 0, 0, Math.PI * 2);
    c.ellipse(12, -4.5, 2.6, 3.6, 0.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(-12.2, -5.4, 0.9, 0, Math.PI * 2);
    c.arc(12.8, -6, 0.9, 0, Math.PI * 2);
    c.fill();
    c.setLineDash([2.8, 1.9]);
    c.beginPath();
    c.moveTo(-12, 19);
    c.quadraticCurveTo(0, 30, 13, 18);
    c.stroke();
  } else {
    c.setLineDash([2.6, 1.8]);
    c.beginPath();
    c.moveTo(-18, -5);
    c.quadraticCurveTo(-13, -0.5, -8, -5);
    c.moveTo(7, -5.5);
    c.quadraticCurveTo(12, -1, 17, -5.5);
    c.moveTo(-3, 21);
    c.lineTo(4, 20.5);
    c.stroke();
  }
  c.setLineDash([]);
  if (face === 'frost') {
    c.fillStyle = 'rgba(235,245,252,0.7)';
    c.beginPath();
    polyPath(c, bowl);
    c.fill();
    c.beginPath();
    polyPath(c, rim);
    c.fill();
    snowflake(c, -28, 14, 7, 0.2);
    snowflake(c, 18, 2, 5, 1.2);
  }
}

function getBrazier(): BrazierSprites {
  if (brazier) return brazier;
  const k = 2;
  const mk = (fn: (c: Ctx) => void) => {
    const cv = canvas(BW * k, BH * k);
    const c = cv.getContext('2d')!;
    c.scale(k, k);
    c.translate(BW / 2, BY);
    fn(c);
    return cv;
  };
  brazier = {
    k,
    back: mk(brazierBack),
    sleep: mk((c) => brazierFront(c, 'sleep')),
    awake: mk((c) => brazierFront(c, 'awake')),
    frost: mk((c) => {
      brazierBack(c);
      brazierFront(c, 'frost');
    }),
  };
  return brazier;
}

function coals(ctx: Ctx, lit: number): void {
  const cold = ['#6d7882', '#848f98', '#5e6973', '#7a858e', '#6a747d'];
  const hot = ['#c2401f', '#ff8a3c', '#a83418', '#ffb35c', '#c84a22'];
  for (let i = -2; i <= 2; i++) {
    const pts = blob(9, 6, 70 + i, 0.2, 7).map(([x, y]) => [x + i * 13, y - 24 + Math.abs(i) * 1.5] as Pt);
    ctx.fillStyle = lit > 0 ? hot[i + 2] : cold[i + 2];
    ctx.beginPath();
    polyPath(ctx, pts);
    ctx.fill();
  }
}

/** Stone-paper brazier with a sleepy face; `lit` 0..1 grows paper flames and wakes it up. */
export function drawHearth(ctx: Ctx, hx: number, hy: number, lit: number, frame: number, scale = 1, frosted = false): void {
  const b = getBrazier();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(scale, scale);
  if (frosted) {
    ctx.drawImage(b.frost, -BW / 2, -BY, BW, BH);
    ctx.restore();
    return;
  }
  if (lit > 0) drawGlow(ctx, 0, -18, 150 * Math.min(1, lit) * (1 + Math.sin(frame * 0.2) * 0.03), 1);
  ctx.drawImage(b.back, -BW / 2, -BY, BW, BH);
  coals(ctx, lit);
  ctx.drawImage(lit > 0 ? b.awake : b.sleep, -BW / 2, -BY, BW, BH);
  if (lit > 0) {
    const step = Math.floor(frame / 6);
    const h = 52 * Math.min(1, lit);
    paperFire(ctx, -18, -20, 12, h * 0.75, -3, 900 + (step % 5) * 3, false);
    paperFire(ctx, 17, -20, 12, h * 0.85, 4, 950 + ((step + 2) % 5) * 3, false);
    paperFire(ctx, 0, -18, 16, h * 1.1, (step % 2) * 3 - 1, 990 + (step % 5) * 3, false);
  }
  if (!lit && !frosted) {
    const z = (frame / 60) % 3;
    if (z < 2) {
      ctx.globalAlpha = Math.min(1, 2 - z) * 0.8;
      pencilText(ctx, 'z', 22 + z * 6, -28 - z * 12, 12 + z * 3, -0.2, 'left');
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- sparks, puffs, needle

const sparkSprites: HTMLCanvasElement[] = [];
export function drawSpark(ctx: Ctx, x: number, y: number, frame: number, phase: number): void {
  if (!sparkSprites.length) {
    for (let v = 0; v < 3; v++) {
      const k = 3;
      const S = 40;
      const c = canvas(S * k, S * k);
      const g = c.getContext('2d')!;
      g.scale(k, k);
      paperFire(g, S / 2, S / 2 + 9, SPARK_R * 0.62, SPARK_R * 2.1, v - 1, 700 + v * 9, true);
      sparkSprites.push(c);
    }
  }
  const step = Math.floor((frame + phase * 7) / 6);
  const bob = Math.sin(frame * 0.06 + phase) * 2;
  drawGlow(ctx, x, y, 34, 0.55);
  ctx.drawImage(sparkSprites[step % 3], x - 20, y - 20 + bob, 40, 40);
}

const puffSprites: HTMLCanvasElement[] = [];
/** A white paper cloud puff (steam, snow poofs). */
export function drawPuff(ctx: Ctx, x: number, y: number, size: number, alpha: number, variant: number): void {
  if (!puffSprites.length) {
    for (let v = 0; v < 3; v++) {
      const S = 64;
      const c = canvas(S, S);
      const g = c.getContext('2d')!;
      g.translate(S / 2, S / 2);
      const pts = blob(22, 18, 400 + v * 3, 0.22, 9);
      paperPiece(g, pts, '#ffffff', { grain: 0.4, shadow: 0.7, edge: 'rgba(170,190,210,0.6)' });
      puffSprites.push(c);
    }
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(puffSprites[variant % 3], x - size, y - size, size * 2, size * 2);
  ctx.globalAlpha = 1;
}

/** The cursor: a sewing needle trailing a bit of red wool. */
export function drawNeedle(ctx: Ctx, x: number, y: number, t: number, down: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.75 + (down ? 0.15 : 0));
  ctx.fillStyle = 'rgba(20,30,40,0.25)';
  ctx.beginPath();
  ctx.moveTo(2, 3);
  ctx.lineTo(4, 31);
  ctx.lineTo(0, 31);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(-2, 0, 2, 0);
  g.addColorStop(0, '#8a96a2');
  g.addColorStop(0.5, '#f4f8fb');
  g.addColorStop(1, '#6d7986');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(2, 26);
  ctx.quadraticCurveTo(0, 30, -2, 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4c5660';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = '#3a3f46';
  ctx.beginPath();
  ctx.ellipse(0, 23.5, 0.7, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK.wool;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 23.5);
  ctx.bezierCurveTo(7, 30, -6 + Math.sin(t * 3) * 3, 36, 4, 44);
  ctx.stroke();
  ctx.restore();
}

export { paperPiece, tack, tape, snowflake, pencilText, grain, cutRect, cutOutline, blob, polyPath, stitch, inset, wash, hillLine };
