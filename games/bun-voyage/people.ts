import type { DishId } from './data';
import type { Customer } from './logic';
import { C, INK, SpriteCache, cel, curve, ell, line, poly, rr, type Ctx, type Pt } from './ink';

/**
 * Juno and the townsfolk. Cartoon proportions with real anatomy: almond eyes with lids and
 * brows, noses and snouts, hands with fingers, clothes and one prop each. No blob mascots.
 */

const LW = 1.75;

// ------------------------------------------------------------------ shared parts

/** Almond eye with an upper lid. `lid` 0 open .. 1 shut; `look` shifts the iris. */
export function eye(
  ctx: Ctx, x: number, y: number, w: number, h: number,
  o: { lid?: number; look?: number; skin?: string; iris?: string; tilt?: number; happy?: boolean } = {},
): void {
  if (o.happy) {
    const p = new Path2D();
    p.moveTo(x - w / 2, y + h * 0.2);
    p.quadraticCurveTo(x, y - h * 0.8, x + w / 2, y + h * 0.2);
    line(ctx, p, 2);
    return;
  }
  const lid = o.lid ?? 0.25;
  const tilt = o.tilt ?? 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const al = new Path2D();
  al.moveTo(-w / 2, 0);
  al.bezierCurveTo(-w * 0.25, -h * 0.75, w * 0.3, -h * 0.7, w / 2, -h * 0.05);
  al.bezierCurveTo(w * 0.25, h * 0.6, -w * 0.3, h * 0.55, -w / 2, 0);
  ctx.fillStyle = '#fffdf6';
  ctx.fill(al);
  ctx.save();
  ctx.clip(al);
  ctx.fillStyle = o.iris ?? '#2a1810';
  ctx.beginPath();
  ctx.ellipse((o.look ?? 0) * w * 0.22, h * 0.02, h * 0.42, h * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc((o.look ?? 0) * w * 0.22 - h * 0.14, -h * 0.14, h * 0.12, 0, Math.PI * 2);
  ctx.fill();
  if (lid > 0) {
    ctx.fillStyle = o.skin ?? '#c4542a';
    ctx.fillRect(-w, -h, w * 2, h * (0.25 + lid * 1.2));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 1, -h + h * (0.25 + lid * 1.2));
    ctx.lineTo(w / 2 + 1, -h + h * (0.25 + lid * 1.2));
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke(al);
  // heavier upper lash line
  const top = new Path2D();
  top.moveTo(-w / 2 - 1, 0.5);
  top.bezierCurveTo(-w * 0.25, -h * 0.75, w * 0.3, -h * 0.7, w / 2 + 1, -h * 0.05);
  line(ctx, top, 2.4);
  ctx.restore();
}

export function brow(ctx: Ctx, x: number, y: number, w: number, angle: number, thick = 2.6): void {
  const p = new Path2D();
  p.moveTo(x - w / 2, y + Math.sin(angle) * w * 0.5);
  p.quadraticCurveTo(x, y - 2, x + w / 2, y - Math.sin(angle) * w * 0.5);
  line(ctx, p, thick);
}

/** A hand with a palm, four fingers and a thumb. Rotated so fingers point along `a`. */
export function hand(ctx: Ctx, x: number, y: number, a: number, s: number, fill: string, shade: string, pose: 'open' | 'rest' | 'fist' = 'rest', tap = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const fingers: Pt[] = pose === 'open'
    ? [[s * 0.9, -s * 0.5], [s * 1.05, -s * 0.15], [s * 1.0, s * 0.2], [s * 0.8, s * 0.48]]
    : pose === 'fist'
      ? [[s * 0.5, -s * 0.35], [s * 0.55, -s * 0.1], [s * 0.55, s * 0.15], [s * 0.5, s * 0.38]]
      : [[s * 0.85, -s * 0.38], [s * 0.95, -s * 0.12], [s * 0.92, s * 0.14], [s * 0.78, s * 0.38]];
  fingers.forEach(([fx, fy], i) => {
    const lift = i === 1 ? tap : i === 2 ? tap * 0.6 : 0;
    const p = rr(0, fy - s * 0.13 - lift, fx + s * 0.1, s * 0.26, s * 0.13);
    cel(ctx, p, fill, { shade, dx: 0, dy: -s * 0.06, lw: 1.4 });
  });
  const palm = ell(s * 0.15, 0, s * 0.5, s * 0.48);
  cel(ctx, palm, fill, { shade, dx: s * 0.06, dy: -s * 0.1, lw: 1.5 });
  const th = rr(-s * 0.05, -s * 0.72, s * 0.24, s * 0.5, s * 0.12);
  cel(ctx, th, fill, { shade, lw: 1.4 });
  ctx.restore();
}

function mouth(ctx: Ctx, x: number, y: number, w: number, mood: number, open = false): void {
  const p = new Path2D();
  if (open) {
    p.moveTo(x - w / 2, y - 1);
    p.quadraticCurveTo(x, y + w * 0.9, x + w / 2, y - 1);
    p.closePath();
    cel(ctx, p, '#7a2a22', { lw: 1.6 });
    ctx.fillStyle = '#e8737a';
    ctx.beginPath();
    ctx.ellipse(x, y + w * 0.32, w * 0.22, w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (mood >= 2) {
    p.moveTo(x - w / 2, y - 1);
    p.quadraticCurveTo(x, y + w * 0.4, x + w / 2, y - 2);
  } else if (mood === 1) {
    p.moveTo(x - w / 2, y + 1);
    p.quadraticCurveTo(x, y, x + w / 2, y - 1);
  } else {
    p.moveTo(x - w / 2, y + 3);
    p.quadraticCurveTo(x, y - w * 0.3, x + w / 2, y + 2);
  }
  line(ctx, p, 2);
}

// ------------------------------------------------------------------ Juno

export interface JunoPose {
  hop?: number;
  serving?: number;
  facing?: number;
  /** Title pose: leaning out of the hatch waving a spatula. */
  wave?: boolean;
  /** Seconds since the hat was last pushed back (drives the slide). */
  hatT?: number;
}

const RP = '#c9572b';
const RP_SH = '#9c3d1c';
const RP_DARK = '#4a2416';
const RP_DARK_SH = '#2f160c';
const RP_WHITE = '#fff4e4';

/** Juno, head centre at (x, y). Her body runs ~170 px below; the counter usually hides the legs. */
export function drawJuno(ctx: Ctx, x: number, y: number, t: number, o: JunoPose = {}): void {
  const facing = o.facing ?? 1;
  const bob = Math.sin(t * 3) * 1.2 - Math.sin((o.hop ?? 0) * Math.PI) * 9;
  const p: JunoFrame = {
    serve: Math.round(Math.min(1, (o.serving ?? 0) * 4) * 3) / 3,
    tail: Math.round(Math.sin(t * 2.2) * 3) / 3,
    blink: (t % 4.3) < 0.12,
    slip: Math.round(Math.min(1, (o.hatT ?? t % 7) / 6) * 10) / 10,
    wave: o.wave ? Math.round(Math.sin(t * 6) * 3) / 3 : 0,
  };
  const key = `${facing}|${p.serve}|${p.tail}|${p.blink}|${p.slip}|${o.wave ? 1 : 0}|${p.wave}`;
  const img = junoSprites.get(key, JS_W, JS_H, (g) => {
    g.translate(JS_W / 2, JS_OY);
    g.scale(facing, 1);
    junoBody(g, p, !!o.wave);
  });
  ctx.drawImage(img, x - JS_W / 2, y + bob - JS_OY);
}

interface JunoFrame { serve: number; tail: number; blink: boolean; slip: number; wave: number }
const JS_W = 200;
const JS_H = 290;
const JS_OY = 100;
const junoSprites = new SpriteCache(48);

function junoBody(ctx: Ctx, f: JunoFrame, wave: boolean): void {
  const serve = f.serve;
  const o = { wave };

  // striped tail, behind everything
  if (!o.wave) {
  ctx.save();
  ctx.translate(-20, 120);
  ctx.rotate(-0.5 + f.tail * 0.1);
  const tail = curve([[0, 0], [-28, -18], [-44, -58], [-34, -96], [-14, -104], [-10, -84], [-22, -56], [-6, -22], [12, -6]], true);
  ctx.fillStyle = RP;
  ctx.fill(tail);
  ctx.save();
  ctx.clip(tail);
  ctx.fillStyle = '#7a2c12';
  for (const by of [-18, -44, -70, -96]) ctx.fillRect(-60, by, 90, 11);
  ctx.fillStyle = 'rgba(58,20,8,0.25)';
  ctx.fillRect(-12, -120, 40, 140);
  ctx.restore();
  line(ctx, tail, LW);
  ctx.restore();
  }

  // body: slim cream shirt, teal bib apron
  const torso = curve([[-20, 24], [20, 24], [26, 40], [22, 92], [24, 150], [-24, 150], [-22, 92], [-26, 40]], true);
  cel(ctx, torso, C.cream, { shade: C.creamSh, dx: 4, dy: -2, lw: LW });
  const apron = poly([[-14, 52], [14, 52], [16, 88], [26, 96], [26, 160], [-26, 160], [-26, 96], [-16, 88]]);
  cel(ctx, apron, C.teal, { shade: C.tealSh, dx: 4, dy: -3, lw: LW });
  line(ctx, poly([[-13, 52], [-9, 28]], false), 2, C.tealSh);
  line(ctx, poly([[13, 52], [8, 28]], false), 2, C.tealSh);
  // pocket and the old burn mark
  cel(ctx, rr(-14, 106, 18, 16, 3), C.tealSh, { lw: 1.4 });
  const burn = curve([[8, 70], [15, 66], [19, 72], [16, 79], [10, 80], [6, 76]], true);
  ctx.fillStyle = 'rgba(70,40,20,0.75)';
  ctx.fill(burn);
  ctx.fillStyle = 'rgba(40,20,10,0.9)';
  ctx.beginPath();
  ctx.ellipse(12.5, 73.5, 3, 2.4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // neckerchief
  const nk = poly([[-12, 24], [12, 24], [4, 40], [0, 36], [-5, 42]]);
  cel(ctx, nk, C.tomato, { shade: C.tomatoSh, lw: 1.5 });

  // arms
  const armBack = (sx: number, raise: number) => {
    const sh: Pt = [sx * 22, 34];
    const el: Pt = o.wave && raise > 0 ? [sx * 44, 36] : [sx * 30, 70 - raise * 46];
    const hd: Pt = o.wave && raise > 0 ? [sx * 52, 14 - raise * 6] : [sx * 18 + (raise > 0 ? sx * 18 : 0), 96 - raise * 96];
    const upper = rr(-7, 0, 14, Math.hypot(el[0] - sh[0], el[1] - sh[1]) + 4, 7);
    ctx.save();
    ctx.translate(sh[0], sh[1]);
    ctx.rotate(Math.atan2(el[1] - sh[1], el[0] - sh[0]) - Math.PI / 2);
    cel(ctx, upper, C.cream, { shade: C.creamSh, lw: LW });
    ctx.restore();
    ctx.save();
    ctx.translate(el[0], el[1]);
    ctx.rotate(Math.atan2(hd[1] - el[1], hd[0] - el[0]) - Math.PI / 2);
    const fore = rr(-6, -2, 12, Math.hypot(hd[0] - el[0], hd[1] - el[1]), 6);
    cel(ctx, fore, RP_DARK, { shade: RP_DARK_SH, lw: LW });
    cel(ctx, rr(-8, -4, 16, 7, 3), C.cream, { lw: 1.4 });
    ctx.restore();
    return hd;
  };
  const left = armBack(-1, o.wave ? 0 : 0);
  const right = armBack(1, o.wave ? 0.9 + f.wave * 0.1 : serve);
  hand(ctx, left[0], left[1], Math.PI / 2 + 0.3, 8, RP_DARK, RP_DARK_SH, 'rest');
  if (o.wave) {
    // spatula
    ctx.save();
    ctx.translate(right[0], right[1]);
    ctx.rotate(-0.4 + f.wave * 0.35);
    cel(ctx, rr(-2.5, -30, 5, 26, 2), "#6b4a2e", { lw: 1.4 });
    cel(ctx, rr(-10, -54, 20, 26, 3), C.steel, { shade: C.steelSh, lw: 1.5 });
    for (let k = -1; k <= 1; k++) line(ctx, poly([[k * 5, -50], [k * 5, -34]], false), 1.3);
    ctx.restore();
    hand(ctx, right[0], right[1], -Math.PI / 2 - 0.2, 8, RP_DARK, RP_DARK_SH, 'fist');
  } else hand(ctx, right[0], right[1], serve > 0.5 ? -Math.PI / 2 : Math.PI / 2 - 0.3, 8, RP_DARK, RP_DARK_SH, serve > 0.5 ? 'open' : 'rest');

  // head
  junoHead(ctx, f);
}

function junoHead(ctx: Ctx, f: JunoFrame): void {
  // ears with pale rims
  for (const s of [-1, 1]) {
    const ear = curve([[s * 12, -18], [s * 22, -36], [s * 34, -34], [s * 33, -16], [s * 26, -8]], true);
    cel(ctx, ear, RP_WHITE, { lw: LW });
    const inner = curve([[s * 17, -18], [s * 23, -30], [s * 29, -28], [s * 28, -15]], true);
    ctx.fillStyle = RP_DARK;
    ctx.fill(inner);
  }
  // pen tucked behind the near ear
  ctx.save();
  ctx.translate(-27, -22);
  ctx.rotate(-0.9);
  cel(ctx, rr(-2.5, -16, 5, 28, 2), '#3d6fb6', { lw: 1.3 });
  cel(ctx, rr(-2.5, -19, 5, 5, 1.5), '#f5f0e6', { lw: 1.2 });
  ctx.restore();
  // skull: a little wider at the cheeks, fur tufts at the jaw
  const head = curve([[0, -24], [18, -21], [27, -8], [31, 6], [26, 12], [30, 16], [20, 22], [0, 25], [-20, 22], [-30, 16], [-26, 12], [-31, 6], [-27, -8], [-18, -21]], true);
  cel(ctx, head, RP, { shade: RP_SH, dx: -3, dy: -3, lw: LW });
  // white cheeks and muzzle
  const muzzle = curve([[-14, 6], [-6, 2], [6, 2], [16, 7], [12, 18], [0, 21], [-11, 18]], true);
  cel(ctx, muzzle, RP_WHITE, { lw: 1.4 });
  for (const s of [-1, 1]) {
    const cheek = curve([[s * 18, 4], [s * 28, 6], [s * 28, 14], [s * 20, 16]], true);
    ctx.fillStyle = RP_WHITE;
    ctx.fill(cheek);
  }
  // tear marks
  ctx.fillStyle = '#7a2c12';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 9, 0);
    ctx.quadraticCurveTo(s * 12, 8, s * 7, 14);
    ctx.quadraticCurveTo(s * 14, 8, s * 15, 1);
    ctx.fill();
  }
  // brow spots
  ctx.fillStyle = RP_WHITE;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 11, -10, 5, 2.6, s * -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const blink = f.blink;
  eye(ctx, -11, -2, 11, 7, { lid: blink ? 1 : 0.3, look: 0.4, skin: RP, tilt: -0.1 });
  eye(ctx, 11, -2, 11, 7, { lid: blink ? 1 : 0.3, look: 0.4, skin: RP, tilt: 0.1 });
  // nose and mouth
  const nose = curve([[-4, 7], [4, 7], [2, 11], [-2, 11]], true);
  cel(ctx, nose, '#2a1810', { lw: 1.2 });
  const m = new Path2D();
  m.moveTo(0, 11);
  m.lineTo(0, 14);
  m.moveTo(-5, 15);
  m.quadraticCurveTo(0, 18, 1, 14);
  m.quadraticCurveTo(3, 18, 7, 14);
  line(ctx, m, 1.5);

  // the too-big chef hat: it slips down and to the side, then she shoves it back
  const slip = f.slip;
  ctx.save();
  ctx.translate(2 + slip * 3, -14 + slip * 4);
  ctx.rotate(-0.12 - slip * 0.12);
  const band = rr(-26, -14, 52, 16, 4);
  const puff = curve([[-24, -12], [-34, -30], [-26, -52], [-8, -58], [6, -64], [24, -56], [36, -38], [26, -12]], true);
  cel(ctx, puff, '#ffffff', { shade: '#dfe3e6', dx: -5, dy: -4, lw: LW });
  line(ctx, poly([[-6, -40], [-8, -18]], false), 1.3, '#b8bfc5');
  line(ctx, poly([[12, -44], [10, -18]], false), 1.3, '#b8bfc5');
  cel(ctx, band, '#ffffff', { shade: '#dfe3e6', dx: 0, dy: -4, lw: LW });
  ctx.restore();
}

// ------------------------------------------------------------------ guests

export interface Species {
  name: string;
  who: string;
  fav: DishId;
  lines: string[];
  draw: (ctx: Ctx, g: GuestState) => void;
  shirt: string;
  shirtSh: string;
  fur: string;
  furSh: string;
}

export interface GuestState {
  t: number;
  mood: number;
  happy: boolean;
  blink: boolean;
  variant: number;
}

const torsoPath = (wide = 1): Path2D =>
  curve([[-28 * wide, -96], [28 * wide, -96], [40 * wide, -80], [46 * wide, -20], [48 * wide, 20], [-48 * wide, 20], [-46 * wide, -20], [-40 * wide, -80]], true);

function torso(ctx: Ctx, fill: string, shade: string, wide = 1): void {
  cel(ctx, torsoPath(wide), fill, { shade, dx: 6, dy: -2, lw: LW });
}

type Arms = 'rest' | 'tap' | 'crossed' | 'cheer';

function arms(ctx: Ctx, pose: Arms, sleeve: string, sleeveSh: string, skin: string, skinSh: string, t: number, wide = 1): void {
  const sx = 40 * wide;
  if (pose === 'crossed') {
    const band = curve([[-sx, -62], [-10, -48], [sx, -60], [sx + 2, -40], [0, -30], [-sx - 2, -42]], true);
    cel(ctx, band, sleeve, { shade: sleeveSh, dx: 0, dy: -5, lw: LW });
    hand(ctx, 22, -50, 0.4, 7, skin, skinSh, 'fist');
    hand(ctx, -22, -44, Math.PI - 0.4, 7, skin, skinSh, 'fist');
    line(ctx, poly([[-8, -50], [6, -38]], false), 1.5);
    return;
  }
  if (pose === 'cheer') {
    for (const s of [-1, 1]) {
      const a = rr(-8, -50, 16, 52, 8);
      ctx.save();
      ctx.translate(s * (sx - 6), -82);
      ctx.rotate(s * (0.5 + Math.sin(t * 14) * 0.08));
      cel(ctx, a, sleeve, { shade: sleeveSh, lw: LW });
      hand(ctx, 0, -52, -Math.PI / 2, 8, skin, skinSh, 'open');
      ctx.restore();
    }
    return;
  }
  for (const s of [-1, 1]) {
    const up = curve([[s * (sx - 12), -86], [s * (sx + 2), -76], [s * (sx + 8), -30], [s * (sx + 2), -10], [s * (sx - 12), -16], [s * (sx - 14), -50]], true);
    cel(ctx, up, sleeve, { shade: sleeveSh, dx: s * -4, dy: 0, lw: LW });
    const fore = rr(14, -21, sx - 6, 17, 8);
    ctx.save();
    ctx.scale(s, 1);
    cel(ctx, fore, sleeve, { shade: sleeveSh, dx: 0, dy: -4, lw: LW });
    ctx.restore();
    const tap = pose === 'tap' && s === 1 ? Math.max(0, Math.sin(t * 16)) * 4 : 0;
    hand(ctx, s * 16, -12, s === 1 ? Math.PI : 0, 11, skin, skinSh, 'rest', tap);
  }
}

function speciesFace(ctx: Ctx, g: GuestState, ex: number, ey: number, ew: number, eh: number, skin: string, browY: number): void {
  const angry = g.mood === 0;
  const worried = g.mood === 1;
  for (const s of [-1, 1]) {
    eye(ctx, s * ex, ey, ew, eh, { lid: g.blink ? 1 : angry ? 0.45 : 0.2, look: 0.1, skin, happy: g.happy, tilt: s * (angry ? 0.15 : 0) });
    brow(ctx, s * ex, ey - browY, ew * 1.1, s * (angry ? 0.45 : worried ? -0.28 : -0.05));
  }
}

/** Little grumble cloud over an impatient guest. */
function fume(ctx: Ctx, x: number, y: number, t: number): void {
  for (let k = 0; k < 2; k++) {
    const f = (t * 1.2 + k * 0.5) % 1;
    ctx.globalAlpha = (1 - f) * 0.8;
    cel(ctx, ell(x + k * 10 + f * 6, y - f * 22, 5 + f * 5, 4 + f * 4), '#f4f4f4', { lw: 1.2 });
  }
  ctx.globalAlpha = 1;
}

// each species draws its torso, arms, head and prop around (0, 0) = middle of the ledge edge.

const heron: Species = {
  name: 'Wade', who: 'heron fisherman', fav: 'fries', fur: '#b9c6d2', furSh: '#8a99a8', shirt: '#6f7f3a', shirtSh: '#55632a',
  lines: ['Salt on those?', 'Long night at the pier.', 'Smells like the harbour, in a good way.'],
  draw(ctx, g) {
    torso(ctx, '#e8e2d0', '#cfc6ae', 0.8);
    // waders' bib
    cel(ctx, poly([[-22, -70], [22, -70], [30, 20], [-30, 20]]), this.shirt, { shade: this.shirtSh, dx: 4, dy: 0, lw: LW });
    line(ctx, poly([[-18, -70], [-24, -94]], false), 3, this.shirtSh);
    line(ctx, poly([[18, -70], [24, -94]], false), 3, this.shirtSh);
    // bucket with a tail sticking out, on the ledge
    cel(ctx, poly([[46, -30], [78, -30], [74, 4], [50, 4]]), '#c9d0d6', { shade: '#9aa4ad', dx: 4, dy: 0, lw: LW });
    const tail = poly([[58, -30], [52, -46], [62, -40], [70, -48], [66, -30]]);
    cel(ctx, tail, '#7fa7c4', { lw: 1.4 });
    line(ctx, ell(62, -30, 16, 4), 1.4);
    arms(ctx, armPose(g), '#e8e2d0', '#cfc6ae', '#d9a43a', '#b8862a', g.t, 0.8);
    // long neck, small head, long beak
    cel(ctx, rr(-7, -150, 14, 60, 7), this.fur, { shade: this.furSh, lw: LW });
    const head = curve([[-14, -160], [10, -168], [20, -152], [10, -140], [-12, -142]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    const beak = poly([[14, -156], [56, -146], [14, -146]]);
    cel(ctx, beak, '#e8b33a', { shade: '#c08a22', lw: LW });
    line(ctx, poly([[16, -150], [44, -147]], false), 1.2);
    // crest feathers and bucket hat
    const hat = curve([[-22, -160], [-14, -178], [10, -180], [18, -164], [26, -158], [-28, -156]], true);
    cel(ctx, hat, '#a9a35a', { shade: '#857f3e', lw: LW });
    eye(ctx, 6, -154, 9, 5, { lid: g.blink ? 1 : 0.3, skin: this.fur, happy: g.happy, look: 0.5 });
    brow(ctx, 6, -160, 9, g.mood === 0 ? 0.5 : -0.1, 2.2);
  },
};

const badger: Species = {
  name: 'Barry', who: 'badger on the road crew', fav: 'classic', fur: '#8e8f93', furSh: '#6b6c70', shirt: '#f2a82a', shirtSh: '#d0861a',
  lines: ['Two sugars. In the fizz.', 'On my break, chef.', 'Make it a big one.'],
  draw(ctx, g) {
    torso(ctx, '#4f5d6e', '#3c4756', 1.1);
    cel(ctx, poly([[-40, -86], [-12, -96], [-6, 20], [-46, 20]]), this.shirt, { shade: this.shirtSh, lw: LW });
    cel(ctx, poly([[40, -86], [12, -96], [6, 20], [46, 20]]), this.shirt, { shade: this.shirtSh, lw: LW });
    ctx.fillStyle = '#e8eef2';
    ctx.fillRect(-44, -44, 36, 6);
    ctx.fillRect(8, -44, 36, 6);
    arms(ctx, armPose(g), '#4f5d6e', '#3c4756', '#3a3330', '#221c1a', g.t, 1.1);
    const head = curve([[0, -152], [24, -146], [32, -124], [24, -104], [0, -98], [-24, -104], [-32, -124], [-24, -146]], true);
    cel(ctx, head, '#f4f1ea', { shade: '#d6d0c4', lw: LW });
    // the black stripes over the eyes
    for (const s of [-1, 1]) {
      const st = curve([[s * 6, -150], [s * 16, -148], [s * 22, -118], [s * 16, -104], [s * 10, -118]], true);
      ctx.fillStyle = '#2b2624';
      ctx.fill(st);
    }
    ctx.fillStyle = '#2b2624';
    ctx.beginPath();
    ctx.ellipse(0, -108, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    speciesFace(ctx, g, 13, -124, 9, 6, '#2b2624', 8);
    mouth(ctx, 0, -100, 10, g.mood, g.happy);
    // hard hat
    const hat = curve([[-30, -136], [-26, -158], [0, -168], [26, -158], [30, -136]], true);
    cel(ctx, hat, '#ffd23a', { shade: '#e0a81e', dx: -4, dy: -3, lw: LW });
    cel(ctx, rr(-36, -140, 72, 7, 3), '#ffd23a', { shade: '#e0a81e', lw: LW });
  },
};

const tortoise: Species = {
  name: 'Mr Ambrose', who: 'retired tortoise with his paper', fav: 'garden', fur: '#9db36a', furSh: '#7a8f4a', shirt: '#8d6e9e', shirtSh: '#6d527d',
  lines: ['No rush, dear. Well... some rush.', 'In my day buns were square.', 'Is there a pensioner price?'],
  draw(ctx, g) {
    // shell rim peeking behind
    cel(ctx, curve([[-52, -70], [-30, -100], [30, -100], [52, -70], [54, 20], [-54, 20]], true), '#8a6a3a', { shade: '#6a4e28', lw: LW });
    torso(ctx, this.shirt, this.shirtSh, 0.95);
    for (let k = 0; k < 3; k++) cel(ctx, ell(0, -70 + k * 22, 3, 3), '#e8d9a6', { lw: 1 });
    // newspaper held up on the ledge
    ctx.save();
    ctx.translate(-36, -24);
    ctx.rotate(-0.12);
    cel(ctx, rr(-26, -26, 46, 34, 2), '#f2eee2', { shade: '#d9d2bf', dx: 0, dy: -3, lw: LW });
    ctx.fillStyle = '#8a8478';
    ctx.fillRect(-22, -21, 38, 5);
    for (let k = 0; k < 4; k++) ctx.fillRect(-22, -12 + k * 5, k === 3 ? 20 : 38, 2);
    ctx.restore();
    arms(ctx, armPose(g), this.fur, this.furSh, this.fur, this.furSh, g.t, 0.95);
    cel(ctx, rr(-12, -112, 24, 24, 10), this.fur, { shade: this.furSh, lw: LW });
    const head = curve([[-4, -156], [20, -150], [28, -130], [20, -112], [-2, -108], [-22, -116], [-26, -136], [-20, -150]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    // wrinkles
    line(ctx, poly([[-16, -148], [-6, -150]], false), 1.2, this.furSh);
    line(ctx, poly([[-14, -144], [-4, -146]], false), 1.2, this.furSh);
    speciesFace(ctx, g, 11, -130, 8, 5, this.fur, 7);
    // round spectacles
    for (const s of [-1, 1]) line(ctx, ell(s * 11, -130, 8, 7), 1.5);
    line(ctx, poly([[-3, -131], [3, -131]], false), 1.5);
    mouth(ctx, 2, -116, 12, g.mood, g.happy);
  },
};

const goat: Species = {
  name: 'Nell', who: 'teenage goat on headphones', fav: 'shake', fur: '#f1ece0', furSh: '#d2c9b4', shirt: '#7a5bb5', shirtSh: '#5d4290',
  lines: ['Whatever, just extra chili.', 'Can I get a selfie with the bun?', 'Is this vegan? Kidding.'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 0.9);
    // hoodie strings and pocket
    line(ctx, poly([[-6, -92], [-8, -64]], false), 1.5);
    line(ctx, poly([[6, -92], [8, -66]], false), 1.5);
    cel(ctx, rr(-24, -40, 48, 22, 6), this.shirtSh, { lw: 1.4 });
    // phone in hand on the ledge
    cel(ctx, rr(14, -30, 14, 24, 3), '#2d2d36', { lw: LW });
    ctx.fillStyle = '#7fd0e8';
    ctx.fillRect(16, -27, 10, 16);
    arms(ctx, armPose(g), this.shirt, this.shirtSh, this.fur, this.furSh, g.t, 0.9);
    // long face, small horns, floppy ears
    for (const s of [-1, 1]) {
      const horn = curve([[s * 8, -154], [s * 14, -172], [s * 22, -176], [s * 16, -160]], true);
      cel(ctx, horn, '#c8b892', { shade: '#a8966c', lw: LW });
      const ear = curve([[s * 18, -146], [s * 38, -140], [s * 40, -132], [s * 22, -134]], true);
      cel(ctx, ear, this.fur, { shade: this.furSh, lw: LW });
    }
    const head = curve([[0, -158], [18, -150], [20, -124], [12, -100], [0, -96], [-12, -100], [-20, -124], [-18, -150]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    // fringe of hair
    const fringe = curve([[-16, -152], [4, -160], [18, -150], [6, -146], [-2, -140], [-10, -146]], true);
    cel(ctx, fringe, '#3a2a40', { lw: 1.4 });
    speciesFace(ctx, g, 9, -128, 8, 5, this.fur, 7);
    cel(ctx, ell(0, -106, 6, 3.5), '#d8a0a0', { lw: 1.3 });
    // little beard tuft
    cel(ctx, poly([[-4, -98], [4, -98], [0, -86]]), this.fur, { lw: 1.4 });
    // headphones
    const band = new Path2D();
    band.arc(0, -134, 24, Math.PI * 1.05, Math.PI * 1.95);
    line(ctx, band, 6);
    line(ctx, band, 3, '#e0483a');
    for (const s of [-1, 1]) cel(ctx, rr(s * 24 - 6, -138, 12, 18, 5), '#e0483a', { shade: '#b53327', lw: LW });
  },
};

const fox: Species = {
  name: 'Pip', who: 'fox who delivers the post', fav: 'tangy', fur: '#e07a32', furSh: '#b85c1e', shirt: '#3e6ea8', shirtSh: '#2d5384',
  lines: ['Three more streets after this!', 'Parcel for you, chef. Kidding.', 'Hold the pickles. No, keep them.'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 0.95);
    // satchel strap and bag with letters
    line(ctx, poly([[-34, -88], [30, -20]], false), 6);
    line(ctx, poly([[-34, -88], [30, -20]], false), 3.5, '#a8642e');
    cel(ctx, rr(18, -36, 34, 30, 4), '#a8642e', { shade: '#7f4a20', lw: LW });
    cel(ctx, rr(22, -44, 14, 12, 1), '#fffaf0', { lw: 1.2 });
    arms(ctx, armPose(g), this.shirt, this.shirtSh, '#2e1c14', '#1a0f0a', g.t, 0.95);
    for (const s of [-1, 1]) {
      const ear = poly([[s * 10, -146], [s * 26, -172], [s * 30, -138]]);
      cel(ctx, ear, this.fur, { shade: this.furSh, lw: LW });
      ctx.fillStyle = '#2e1c14';
      ctx.fill(poly([[s * 17, -150], [s * 25, -165], [s * 27, -146]]));
    }
    const head = curve([[0, -152], [22, -146], [30, -128], [16, -112], [0, -102], [-16, -112], [-30, -128], [-22, -146]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    const muzzle = curve([[-14, -118], [0, -124], [14, -118], [4, -102], [-4, -102]], true);
    ctx.fillStyle = '#fff4e4';
    ctx.fill(muzzle);
    speciesFace(ctx, g, 12, -130, 9, 5.5, this.fur, 7);
    cel(ctx, ell(0, -110, 4.5, 3.5), '#2e1c14', { lw: 1 });
    mouth(ctx, 0, -104, 8, g.mood, g.happy);
    // post cap
    const cap = curve([[-24, -144], [-18, -160], [10, -164], [22, -148]], true);
    cel(ctx, cap, this.shirt, { shade: this.shirtSh, lw: LW });
    cel(ctx, poly([[-6, -146], [30, -146], [26, -140], [-6, -141]]), '#23406a', { lw: 1.4 });
    cel(ctx, rr(-4, -158, 8, 6, 1), '#f2b632', { lw: 1 });
  },
};

const bear: Species = {
  name: 'Big Otto', who: 'bear on lifeguard duty', fav: 'fizz', fur: '#8a5a36', furSh: '#6a4224', shirt: '#e0483a', shirtSh: '#b53327',
  lines: ['Something cold. Something cold now.', 'I can see the beach from here.', 'Lemon fizz, two ice.'],
  draw(ctx, g) {
    torso(ctx, this.fur, this.furSh, 1.2);
    cel(ctx, curve([[-30, -76], [30, -76], [40, 20], [-40, 20]], true), this.shirt, { shade: this.shirtSh, lw: LW });
    // white cross on the tank top
    ctx.fillStyle = '#fff';
    ctx.fillRect(-4, -54, 8, 20);
    ctx.fillRect(-10, -48, 20, 8);
    // whistle on a cord
    line(ctx, poly([[-14, -92], [0, -66], [14, -92]], false), 1.4, '#2d2d36');
    cel(ctx, rr(-6, -70, 14, 8, 3), '#f2b632', { lw: 1.3 });
    arms(ctx, armPose(g), this.fur, this.furSh, this.fur, this.furSh, g.t, 1.2);
    for (const s of [-1, 1]) {
      cel(ctx, ell(s * 26, -152, 10, 10), this.fur, { shade: this.furSh, lw: LW });
      ctx.fillStyle = '#5a3a20';
      ctx.beginPath();
      ctx.arc(s * 26, -151, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const head = curve([[0, -160], [26, -152], [34, -126], [24, -104], [0, -98], [-24, -104], [-34, -126], [-26, -152]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    cel(ctx, ell(0, -112, 16, 11), '#d8b48a', { lw: 1.4 });
    cel(ctx, ell(0, -118, 6, 4), '#2a1810', { lw: 1 });
    // sun visor
    cel(ctx, poly([[-30, -142], [30, -142], [44, -132], [-20, -134]]), '#3fb2c9', { shade: '#2a8ea3', lw: LW });
    speciesFace(ctx, g, 13, -128, 9, 5.5, this.fur, 6);
    mouth(ctx, 0, -106, 10, g.mood, g.happy);
  },
};

const mouse: Species = {
  name: 'Odile', who: 'mouse who paints the harbour', fav: 'cocoa', fur: '#b7aaa0', furSh: '#93857a', shirt: '#f0e6d2', shirtSh: '#d4c6aa',
  lines: ['Something sweet for the artist?', 'The light is perfect today.', 'Could you draw a little heart on it?'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 0.82);
    // paint dabs on the smock
    for (const [px, py, c] of [[-16, -60, '#e0483a'], [12, -40, '#2f9c95'], [-4, -26, '#f2b632'], [18, -70, '#7a5bb5']] as const) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(px, py, 4, 3, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // paintbrush tucked in her hand
    ctx.save();
    ctx.translate(26, -18);
    ctx.rotate(-0.9);
    cel(ctx, rr(-2, -36, 4, 36, 2), '#b07a4a', { lw: 1.3 });
    cel(ctx, rr(-3, -46, 6, 12, 3), '#2f9c95', { lw: 1.3 });
    ctx.restore();
    arms(ctx, armPose(g), this.shirt, this.shirtSh, '#e8b8b0', '#c99890', g.t, 0.82);
    for (const s of [-1, 1]) {
      cel(ctx, ell(s * 26, -144, 16, 16), this.fur, { shade: this.furSh, lw: LW });
      ctx.fillStyle = '#e8b8b0';
      ctx.beginPath();
      ctx.arc(s * 26, -143, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    const head = curve([[0, -150], [18, -142], [24, -122], [10, -104], [0, -100], [-10, -104], [-24, -122], [-18, -142]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    speciesFace(ctx, g, 9, -126, 8, 5, this.fur, 6);
    cel(ctx, ell(0, -108, 4, 3.5), '#d47a8a', { lw: 1.2 });
    for (const s of [-1, 1]) {
      line(ctx, poly([[s * 6, -106], [s * 22, -110]], false), 1);
      line(ctx, poly([[s * 6, -104], [s * 22, -102]], false), 1);
    }
    // beret, worn sideways
    const beret = curve([[-24, -140], [-14, -156], [12, -158], [26, -146], [10, -140]], true);
    cel(ctx, beret, '#2c3a5c', { shade: '#1d2740', lw: LW });
    line(ctx, poly([[2, -158], [4, -164]], false), 2.5);
  },
};

const owl: Species = {
  name: 'Mrs Hoot', who: 'owl from the library', fav: 'classic', fur: '#9a7452', furSh: '#76563a', shirt: '#5f8a5a', shirtSh: '#476a43',
  lines: ['Quietly, please. And quickly.', 'Overdue: one Harbor Bao.', 'I have read about this bun.'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 1.0);
    // cardigan buttons and the stack of books
    for (let k = 0; k < 3; k++) cel(ctx, ell(0, -74 + k * 20, 2.5, 2.5), '#e8d9a6', { lw: 1 });
    const books: [string, number][] = [['#b53327', 0], ['#2f9c95', 7], ['#f2b632', 14]];
    books.forEach(([c, i]) => cel(ctx, rr(-64 + (i % 4), -10 - i * 1.4, 40, 8, 1.5), c, { lw: 1.4 }));
    arms(ctx, armPose(g), this.shirt, this.shirtSh, '#e0b048', '#b88a2a', g.t, 1.0);
    const head = curve([[0, -152], [24, -160], [32, -136], [26, -108], [0, -98], [-26, -108], [-32, -136], [-24, -160]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    // ear tufts
    for (const s of [-1, 1]) cel(ctx, poly([[s * 16, -156], [s * 28, -172], [s * 30, -150]]), this.fur, { shade: this.furSh, lw: LW });
    // facial discs
    for (const s of [-1, 1]) cel(ctx, ell(s * 12, -130, 13, 12), '#e8d9c0', { lw: 1.4 });
    speciesFace(ctx, g, 12, -130, 10, 7, '#e8d9c0', 9);
    cel(ctx, poly([[-5, -122], [5, -122], [0, -110]]), '#e0a23a', { lw: 1.4 });
    // half-moon reading glasses
    for (const s of [-1, 1]) {
      const gl = new Path2D();
      gl.moveTo(s * 12 - 8, -127);
      gl.lineTo(s * 12 + 8, -127);
      gl.quadraticCurveTo(s * 12, -116, s * 12 - 8, -127);
      line(ctx, gl, 1.5);
    }
  },
};

const pig: Species = {
  name: 'Rosa', who: 'pig with her allotment', fav: 'garden', fur: '#f0a8a0', furSh: '#d08880', shirt: '#4f7fb0', shirtSh: '#3a628c',
  lines: ['Are those greens local?', 'I grew a pickle this big!', 'Greens on everything, please.'],
  draw(ctx, g) {
    torso(ctx, '#f6e6c8', '#ddc9a4', 1.1);
    // overall bib with a patch
    cel(ctx, poly([[-26, -66], [26, -66], [34, 20], [-34, 20]]), this.shirt, { shade: this.shirtSh, lw: LW });
    cel(ctx, rr(-10, -54, 16, 14, 2), '#e8b84a', { lw: 1.3 });
    for (const s of [-1, 1]) cel(ctx, ell(s * 22, -64, 3, 3), '#e8d9a6', { lw: 1 });
    // flower pot on the ledge
    cel(ctx, poly([[-70, -22], [-44, -22], [-48, 4], [-66, 4]]), '#c86a3a', { shade: '#9a4c22', lw: LW });
    line(ctx, poly([[-57, -22], [-57, -44]], false), 2, '#3f8f2c');
    for (const s of [-1, 1]) cel(ctx, ell(-57 + s * 6, -36, 6, 3, s * 0.5), '#6cbf3f', { lw: 1.2 });
    cel(ctx, ell(-57, -48, 6, 6), '#f2b632', { lw: 1.3 });
    arms(ctx, armPose(g), '#f6e6c8', '#ddc9a4', this.fur, this.furSh, g.t, 1.1);
    for (const s of [-1, 1]) cel(ctx, poly([[s * 12, -150], [s * 30, -160], [s * 28, -138]]), this.fur, { shade: this.furSh, lw: LW });
    const head = curve([[0, -154], [24, -146], [30, -124], [22, -104], [0, -98], [-22, -104], [-30, -124], [-24, -146]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    cel(ctx, ell(0, -114, 11, 8), '#f6c0b8', { lw: 1.5 });
    for (const s of [-1, 1]) cel(ctx, ell(s * 4, -114, 2, 3), '#a85a5a', { lw: 0 });
    speciesFace(ctx, g, 12, -130, 9, 5.5, this.fur, 7);
    mouth(ctx, 0, -102, 10, g.mood, g.happy);
    // straw hat
    cel(ctx, ell(0, -144, 44, 9), '#e8c870', { shade: '#c8a650', lw: LW });
    cel(ctx, curve([[-22, -146], [-18, -164], [18, -164], [22, -146]], true), '#e8c870', { shade: '#c8a650', lw: LW });
    ctx.fillStyle = C.tomato;
    ctx.fillRect(-21, -152, 42, 5);
  },
};

const rabbit: Species = {
  name: 'Gus', who: 'rabbit on holiday', fav: 'ember', fur: '#efe4d4', furSh: '#cfbea6', shirt: '#2f9c95', shirtSh: '#237872',
  lines: ['What do the locals order?', 'Extra chili? Extra chili.', 'Say "bun"! *click*'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 0.9);
    // holiday shirt print
    ctx.save();
    ctx.clip(torsoPath(0.9));
    for (const [px, py] of [[-24, -70], [10, -80], [-6, -44], [24, -50], [-28, -20], [16, -14]]) {
      ctx.fillStyle = '#ffd23a';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * 4, py + Math.sin(a) * 4, 3, 2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = C.tomato;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    line(ctx, torsoPath(0.9), LW);
    // camera on a strap
    line(ctx, poly([[-22, -92], [0, -40], [22, -92]], false), 2, '#2d2d36');
    cel(ctx, rr(-14, -48, 28, 18, 3), '#3a3a44', { lw: LW });
    cel(ctx, ell(0, -39, 6, 6), '#7fa7c4', { lw: 1.4 });
    arms(ctx, armPose(g), this.shirt, this.shirtSh, this.fur, this.furSh, g.t, 0.9);
    // tall ears, one folded
    cel(ctx, curve([[-14, -146], [-20, -190], [-10, -198], [-4, -150]], true), this.fur, { shade: this.furSh, lw: LW });
    cel(ctx, curve([[6, -148], [18, -184], [36, -178], [16, -146]], true), this.fur, { shade: this.furSh, lw: LW });
    const head = curve([[0, -152], [20, -144], [26, -122], [14, -104], [0, -100], [-14, -104], [-26, -122], [-20, -144]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    speciesFace(ctx, g, 10, -126, 8, 5, this.fur, 6);
    cel(ctx, poly([[-4, -114], [4, -114], [0, -109]]), '#e07a8a', { lw: 1.2 });
    mouth(ctx, 0, -104, 8, g.mood, g.happy);
    // sunglasses pushed up on his head
    for (const s of [-1, 1]) cel(ctx, rr(s * 10 - 9, -152, 18, 9, 3), '#2d2d36', { lw: 1.4 });
  },
};

const walrus: Species = {
  name: 'Captain Ruff', who: 'walrus who skippers the ferry', fav: 'grand', fur: '#a98068', furSh: '#86604a', shirt: '#2c3a5c', shirtSh: '#1d2740',
  lines: ['All aboard the Grand Tour!', 'Ferry leaves in five, chef.', 'Hearty portions, please.'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 1.25);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) cel(ctx, ell(s * 12, -76 + k * 20, 3, 3), '#f2b632', { lw: 1 });
    // rolled sea chart
    cel(ctx, rr(-80, -16, 44, 12, 6), '#f2e6c8', { shade: '#d6c6a0', lw: LW });
    line(ctx, poly([[-62, -16], [-62, -4]], false), 1.3, C.tomato);
    arms(ctx, armPose(g), this.shirt, this.shirtSh, this.fur, this.furSh, g.t, 1.25);
    const head = curve([[0, -150], [28, -142], [36, -118], [26, -96], [0, -92], [-26, -96], [-36, -118], [-28, -142]], true);
    cel(ctx, head, this.fur, { shade: this.furSh, lw: LW });
    // tusks and whiskered moustache
    for (const s of [-1, 1]) cel(ctx, poly([[s * 8, -104], [s * 12, -78], [s * 3, -102]]), '#fff8e6', { lw: 1.4 });
    for (const s of [-1, 1]) cel(ctx, ell(s * 10, -110, 13, 9), '#c9a088', { lw: 1.5 });
    cel(ctx, ell(0, -118, 5, 4), '#3a2418', { lw: 0 });
    speciesFace(ctx, g, 13, -128, 8, 5, this.fur, 6);
    // captain's cap
    cel(ctx, curve([[-28, -136], [-24, -154], [0, -160], [26, -154], [30, -136]], true), '#fafafa', { shade: '#d6dadf', lw: LW });
    cel(ctx, rr(-30, -140, 60, 8, 2), this.shirt, { lw: LW });
    cel(ctx, poly([[-20, -134], [22, -134], [16, -126], [-14, -126]]), '#1d2740', { lw: 1.4 });
    cel(ctx, ell(0, -146, 5, 4), '#f2b632', { lw: 1.2 });
  },
};

const sheep: Species = {
  name: 'Agnes', who: 'sheep who knits on the bench', fav: 'cocoa', fur: '#f6f1e6', furSh: '#d8d0c0', shirt: '#c25a7c', shirtSh: '#9a405e',
  lines: ['Knit one, wait one.', 'Something warm, love.', 'A cocoa cloud for my nerves.'],
  draw(ctx, g) {
    torso(ctx, this.shirt, this.shirtSh, 1.0);
    // cable stitches
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) line(ctx, poly([[s * 18 - 3, -80 + k * 16], [s * 18, -72 + k * 16], [s * 18 + 3, -80 + k * 16]], false), 1.2, this.shirtSh);
    // knitting needles and yarn ball
    cel(ctx, ell(56, -12, 12, 11), '#6cbfd0', { shade: '#4a9cad', lw: LW });
    line(ctx, poly([[50, -18], [62, -8]], false), 1.1);
    line(ctx, poly([[40, -40], [64, -4]], false), 2.5, '#b07a4a');
    line(ctx, poly([[70, -40], [46, -4]], false), 2.5, '#b07a4a');
    arms(ctx, armPose(g), this.shirt, this.shirtSh, '#3a3330', '#221c1a', g.t, 1.0);
    // woolly fleece around a dark face
    const wool: Pt[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = i % 2 ? 30 : 36;
      wool.push([Math.cos(a) * r, -128 + Math.sin(a) * r * 0.9]);
    }
    cel(ctx, curve(wool, true), this.fur, { shade: this.furSh, lw: LW });
    for (const s of [-1, 1]) cel(ctx, ell(s * 26, -120, 10, 5, s * 0.4), '#3a3330', { lw: LW });
    const face = curve([[0, -142], [14, -136], [16, -116], [8, -100], [0, -98], [-8, -100], [-16, -116], [-14, -136]], true);
    cel(ctx, face, '#3a3330', { shade: '#221c1a', lw: LW });
    for (const s of [-1, 1]) {
      eye(ctx, s * 7, -124, 8, 5, { lid: g.blink ? 1 : g.mood === 0 ? 0.5 : 0.25, skin: '#3a3330', happy: g.happy });
      brow(ctx, s * 7, -132, 7, s * (g.mood === 0 ? 0.45 : g.mood === 1 ? -0.28 : -0.05), 2);
    }
    const m = new Path2D();
    m.moveTo(-4, -106);
    m.quadraticCurveTo(0, g.mood >= 2 || g.happy ? -102 : -108, 4, -106);
    line(ctx, m, 1.6, '#f6f1e6');
    // woolly scarf
    cel(ctx, curve([[-24, -98], [24, -98], [26, -88], [-26, -88]], true), '#f2b632', { shade: '#c4861b', lw: LW });
    cel(ctx, rr(10, -92, 12, 30, 3), '#f2b632', { shade: '#c4861b', lw: LW });
  },
};

export const CAST: Species[] = [heron, badger, tortoise, goat, fox, bear, mouse, owl, pig, rabbit, walrus, sheep];

export function speciesOf(c: Customer): Species {
  return CAST[Math.floor(c.look.hue / 30) % CAST.length];
}

function armPose(g: GuestState): Arms {
  if (g.happy) return 'cheer';
  return g.mood >= 2 ? 'rest' : g.mood === 1 ? 'tap' : 'crossed';
}

export function moodOf(c: Customer): number {
  const frac = c.patience / c.maxPatience;
  return frac > 0.55 ? 2 : frac > 0.28 ? 1 : 0;
}

/** A guest at the hatch, standing so their forearms rest on the ledge at (x, baseY). */
export function drawGuest(ctx: Ctx, c: Customer, x: number, baseY: number, t: number): void {
  const sp = speciesOf(c);
  let dy = 0;
  let alpha = 1;
  if (c.phase === 'in') dy = (1 - Math.min(1, c.t / 0.6)) * 80;
  if (c.phase === 'out') {
    dy = Math.max(0, c.t - 0.3) * 160;
    alpha = 1 - Math.min(1, Math.max(0, c.t - 0.3) / 0.5);
  }
  const mood = c.phase === 'out' ? (c.happy ? 2 : 0) : moodOf(c);
  const bounce = c.bounce > 0 ? -Math.sin((c.bounce / 0.35) * Math.PI) * 8 : 0;
  const breathe = Math.sin(t * 2 + c.id) * 1.2;
  const fidget = mood === 0 && c.phase === 'wait' ? Math.sin(t * 30) * 1 : 0;
  const sc = Math.round((0.92 + (c.look.size - 0.9) * 0.6) * 50) / 50;
  const flip = c.id % 2 ? 1 : -1;
  const happy = c.phase === 'out' && c.happy;
  const blink = ((t + c.id * 1.3) % 4.1) < 0.12;
  const tap = mood === 1 && !happy ? (Math.sin((t + c.id) * 16) > 0 ? 1 : 0) : 0;
  const key = `${CAST.indexOf(sp)}|${mood}|${happy}|${blink}|${flip}|${sc}|${tap}`;
  const img = guestSprites.get(key, GS_W, GS_H, (g) => {
    g.translate(GS_W / 2, GS_OY);
    g.scale(sc * flip, sc);
    sp.draw(g, { t: tap ? Math.PI / 32 : 0, mood, happy, blink, variant: c.look.hat });
  });
  ctx.save();
  ctx.globalAlpha = alpha;
  const gy = baseY + dy + bounce + breathe * 0.4 * sc;
  ctx.drawImage(img, x + fidget - GS_W / 2, gy - GS_OY);
  if (mood === 0 && c.phase === 'wait') fume(ctx, x + 30 * flip * sc, gy - 168 * sc, t + c.id);
  ctx.restore();
}

const GS_W = 220;
const GS_H = 250;
const GS_OY = 220;
const guestSprites = new SpriteCache(70);

/** Free-standing guest for the title queue: draws the species with legs and feet below. */
export function drawStandingGuest(ctx: Ctx, idx: number, x: number, footY: number, scale: number, t: number, mood = 2, flip = 1): void {
  const tap = mood === 1 ? (Math.sin(t * 10) > 0.3 ? 1 : 0) : 0;
  const blink = (t % 4) < 0.1;
  const key = `${idx}|${mood}|${tap}|${blink}|${flip}|${scale}`;
  const img = standSprites.get(key, 220, 360, (g) => {
    g.translate(110, 340);
    g.scale(scale * flip, scale);
    for (const s of [-1, 1]) {
      const lift = tap && s === 1 ? 4 : 0;
      cel(g, rr(s * 14 - 9, -96, 18, 90, 6), '#4a4f6a', { shade: '#363a50', lw: LW });
      cel(g, curve([[s * 14 - 12, -8 - lift], [s * 14 + 4 + s * 8, -12 - lift], [s * 14 + 14 * s, -2 - lift], [s * 14 - 12, 0 - lift]], true), '#3a2418', { lw: LW });
    }
    g.translate(0, -78);
    CAST[idx % CAST.length].draw(g, { t: 0, mood, happy: false, blink, variant: 0 });
  });
  ctx.drawImage(img, x - 110, footY - 340);
}

const standSprites = new SpriteCache(24);
