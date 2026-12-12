/** Kettle Rattle sprites: the kettle kart, Stickley, props, pickups and icons, drawn in the Flash cel style. */
import { ellipsePath, eyes, inked, lightOf, mix, mouth, shadowOf, silhouette, wobblyRect } from './flash-art';

type Ctx = CanvasRenderingContext2D;

/** One warm dark-brown ink for everything: kart, rider, props, UI and letters. */
export const INK = '#2b1508';
export const C = {
  kettle: '#ff6b3d',
  cream: '#fff3cf',
  sun: '#ffcf2e',
  sky: '#4fc3ff',
  gum: '#ff5fa2',
  lime: '#7bd23a',
  wood: '#c98a4b',
  head: '#fffaf0',
  tyre: '#4a3238',
  water: '#4fc3ff',
};

export interface Pt { x: number; y: number }
export interface WheelPt extends Pt { r: number; angle: number }

/** Everything the rig drawing needs; the physics Kart satisfies it, and the title builds one by hand. */
export interface Pose {
  rw: WheelPt;
  fw: WheelPt;
  hip: Pt;
  neck: Pt;
  head: Pt;
  hat: Pt;
  elbows: Pt[];
  hands: Pt[];
  knees: Pt[];
  feet: Pt[];
  attached: boolean;
  hatOn: boolean;
}

export type Mood = 'smile' | 'grin' | 'whee' | 'worried' | 'dizzy' | 'yay';

export interface RigLook {
  steam: number;
  time: number;
  mood: Mood;
  lookX: number;
  lookY: number;
  blink: number;
  /** Landing squash of the kettle body, -0.3..0.3. */
  squash: number;
  /** Rumble offset of the kettle body in px. */
  rumble: number;
  /** Horizontal speed (px/s), for the scarf and pompom flutter. */
  speed: number;
}

const FRAME_TILT = Math.atan2(3, 46);

/** The whole kart and rider, back to front. Pose positions are in the current ctx space. */
export function drawRig(ctx: Ctx, k: Pose, look: RigLook): void {
  const ang = Math.atan2(k.fw.y - k.rw.y, k.fw.x - k.rw.x) - FRAME_TILT;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // far limbs sit behind the kettle in a softer ink
  limb(ctx, k.hip, k.knees[1], k.feet[1], '#6b4434', 4.4);
  limb(ctx, k.neck, k.elbows[1], k.hands[1], '#6b4434', 4.4);
  mitten(ctx, k.hands[1], '#e9dcc4');
  boot(ctx, k.feet[1], k.attached ? ang : Math.atan2(k.feet[1].y - k.knees[1].y, k.feet[1].x - k.knees[1].x) - Math.PI / 2, '#6b4434');

  ctx.save();
  ctx.translate(k.rw.x, k.rw.y);
  ctx.rotate(ang);
  kettle(ctx, look, k.attached);
  ctx.restore();

  wheel(ctx, k.rw);
  wheel(ctx, k.fw);

  // Stickley
  scarf(ctx, k, look);
  limb(ctx, k.hip, k.knees[0], k.feet[0], INK, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(k.hip.x, k.hip.y);
  ctx.lineTo(k.neck.x, k.neck.y);
  ctx.lineTo(k.head.x, k.head.y);
  ctx.stroke();
  boot(ctx, k.feet[0], k.attached ? ang : Math.atan2(k.feet[0].y - k.knees[0].y, k.feet[0].x - k.knees[0].x) - Math.PI / 2, INK);
  head(ctx, k, look);
  limb(ctx, k.neck, k.elbows[0], k.hands[0], INK, 5);
  mitten(ctx, k.hands[0], C.head);
  hat(ctx, k, look);
}

function limb(ctx: Ctx, a: Pt, b: Pt, c: Pt, color: string, w: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}

function mitten(ctx: Ctx, p: Pt, fill: string): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function boot(ctx: Ctx, p: Pt, ang: number, fill: string): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(2, 0.5, 5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(0.5, -1, 2, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Kettle body in the kart frame: rear wheel at the origin, x forward, y down. */
function kettle(ctx: Ctx, look: RigLook, attached: boolean): void {
  // wooden trolley plank and axle forks
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6, -9);
  ctx.moveTo(46, 3);
  ctx.lineTo(40, -9);
  ctx.stroke();
  const plank = wobblyRect(-5, -12, 56, 7, 3, 0.6, 4);
  inked(ctx, plank, C.wood, { b: { x: -5, y: -12, w: 56, h: 7 }, ink: INK, line: 2, shade: 0.3, gloss: false });

  ctx.save();
  ctx.translate(0, look.rumble);
  // squash about the plank line
  const sy = 1 + look.squash;
  ctx.translate(22, -10);
  ctx.scale(1 / sy, sy);
  ctx.translate(-22, 10);

  const spout = new Path2D();
  spout.moveTo(34, -31);
  spout.quadraticCurveTo(50, -29, 56, -36);
  spout.lineTo(62, -31);
  spout.quadraticCurveTo(55, -16, 36, -15);
  spout.closePath();
  const handle = new Path2D();
  handle.moveTo(5, -35);
  handle.bezierCurveTo(-12, -40, -12, -14, 3, -15);
  const body = blob(22, -26, 42, 31);
  const lid = new Path2D();
  lid.ellipse(22, -40, 11, 6, 0, Math.PI, 0);
  lid.closePath();

  // expand-fill silhouette behind the parts
  ctx.save();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = INK;
  ctx.stroke(handle);
  ctx.restore();
  silhouette(ctx, [spout, body, lid], INK, 2.2);

  ctx.lineWidth = 2.6;
  ctx.strokeStyle = shadowOf(C.kettle, 0.25);
  ctx.stroke(handle);
  inked(ctx, spout, C.kettle, { b: { x: 34, y: -36, w: 28, h: 21 }, ink: INK, line: 2, shade: 0.22, gloss: false });
  inked(ctx, body, C.kettle, { b: { x: 1, y: -42, w: 42, h: 31 }, ink: INK, line: 2, shade: 0.16, gloss: true });
  // cream enamel polka dots
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = C.cream;
  for (const [dx, dy, r] of [[6, -18, 3.2], [18, -14, 2.4], [13, -33, 2]] as const) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  inked(ctx, lid, lightOf(C.kettle, 0.25), { b: { x: 11, y: -46, w: 22, h: 6 }, ink: INK, line: 2, shade: 0.25, gloss: false });
  inked(ctx, ellipsePath(22, -47.5, 3.3, 3.3), C.sun, { b: { x: 18.7, y: -50.8, w: 6.6, h: 6.6 }, ink: INK, line: 1.6, shade: 0.2, gloss: false });

  // brass pressure gauge = the in-world steam meter
  ctx.fillStyle = C.cream;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(9, -26, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const needle = Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, look.steam)));
  ctx.strokeStyle = '#e0303a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(9, -26);
  ctx.lineTo(9 + Math.cos(needle) * 4.2, -26 + Math.sin(needle) * 4.2);
  ctx.stroke();

  // the kettle's own face
  const crashed = !attached;
  if (crashed) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const ex of [29.5, 36.5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, -28);
      ctx.lineTo(ex + 2, -24);
      ctx.moveTo(ex + 2, -28);
      ctx.lineTo(ex - 2, -24);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a1430';
    ctx.beginPath();
    ctx.ellipse(33.5, -17.5, 2.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    eyes(ctx, 33, -26, 3.3, { lookX: look.lookX, lookY: look.lookY, blink: look.blink, ink: INK, line: 1.3 });
    if (look.mood === 'worried') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(34, -14, 3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else mouth(ctx, 34, -19, 7, look.mood === 'whee' || look.mood === 'grin' || look.mood === 'yay' ? 0.6 : 0.2, INK, 1.4);
  }
  ctx.restore();

  // handlebar
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(30, -34);
  ctx.lineTo(35, -47);
  ctx.stroke();
}

function blob(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  const l = cx - w / 2, r = cx + w / 2, t = cy - h / 2, b = cy + h / 2;
  p.moveTo(cx, t);
  p.bezierCurveTo(r - 4, t, r + 2, cy, r, b - 3);
  p.quadraticCurveTo(r, b, r - 4, b);
  p.lineTo(l + 4, b);
  p.quadraticCurveTo(l, b, l, b - 3);
  p.bezierCurveTo(l - 2, cy, l + 4, t, cx, t);
  p.closePath();
  return p;
}

export function wheel(ctx: Ctx, p: WheelPt): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, p.r + 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.tyre;
  ctx.beginPath();
  ctx.arc(0, 0, p.r - 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.rotate(p.angle);
  ctx.strokeStyle = lightOf(C.tyre, 0.25);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    ctx.moveTo(Math.cos(t) * (p.r - 3), Math.sin(t) * (p.r - 3));
    ctx.lineTo(Math.cos(t) * (p.r - 0.8), Math.sin(t) * (p.r - 0.8));
  }
  ctx.stroke();
  const hr = p.r * 0.56;
  ctx.fillStyle = C.cream;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(t) * hr, Math.sin(t) * hr);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = C.sun;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, p.r * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, p.r - 1.8, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

function headAngle(k: Pose): number {
  return Math.atan2(k.head.y - k.neck.y, k.head.x - k.neck.x) + Math.PI / 2;
}

function head(ctx: Ctx, k: Pose, look: RigLook): void {
  const h = k.head;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(headAngle(k));
  const r = 12;
  inked(ctx, ellipsePath(0, 0, r, r), C.head, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: 2.6, shade: 0.12, gloss: false, shadow: '#f1d9c0' });
  // blush
  ctx.fillStyle = 'rgba(255,95,162,0.45)';
  ctx.beginPath();
  ctx.ellipse(-3.4, 6.6, 2.8, 1.7, 0, 0, Math.PI * 2);
  ctx.ellipse(11.2, 6.4, 1.6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (look.mood === 'dizzy') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    for (const ex of [0.8, 8.4]) {
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4; a += 0.4) {
        const rr = 0.3 + a * 0.22;
        const t = a + look.time * 8;
        if (a === 0) ctx.moveTo(ex + Math.cos(t) * rr, Math.sin(t) * rr);
        else ctx.lineTo(ex + Math.cos(t) * rr, Math.sin(t) * rr);
      }
      ctx.stroke();
    }
    mouth(ctx, 5, 6.6, 6.5, 0.6, INK, 1.4);
  } else {
    eyes(ctx, 4.6, 0.2, 3.8, { lookX: look.lookX, lookY: look.lookY, blink: look.blink, ink: INK, line: 1.3 });
    if (look.mood === 'worried') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(5.5, 10.5, 2.8, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
      // sweat drop
      ctx.fillStyle = C.water;
      ctx.beginPath();
      ctx.ellipse(-6.5, -4, 1.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const open = look.mood === 'whee' ? 1 : look.mood === 'grin' || look.mood === 'yay' ? 0.55 : 0.2;
      mouth(ctx, 5.6, 6.6, look.mood === 'whee' ? 6 : 8, open, INK, 1.4);
    }
  }
  ctx.restore();
}

function hat(ctx: Ctx, k: Pose, look: RigLook): void {
  const h = k.head;
  const up = headAngle(k);
  const ha = k.hatOn ? up : Math.atan2(k.hat.y - h.y, k.hat.x - h.x) + Math.PI / 2;
  const hx = k.hatOn ? h.x + Math.sin(up) * 10.5 : k.hat.x;
  const hy = k.hatOn ? h.y - Math.cos(up) * 10.5 : k.hat.y;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ha);
  const dome = new Path2D();
  dome.moveTo(-11.5, 2);
  dome.bezierCurveTo(-11.5, -12, 11.5, -12, 11.5, 2);
  dome.closePath();
  const flop = Math.max(-1, Math.min(1, look.speed / 300));
  const px = -3 - flop * 5 + Math.sin(look.time * 9) * 0.6 * Math.abs(flop);
  const py = -11 + Math.abs(flop) * 1.5;
  const pom = ellipsePath(px, py, 3.8, 3.8);
  const band = wobblyRect(-12.5, -1, 25, 5.5, 2, 0.3, 9);
  silhouette(ctx, [dome, pom, band], INK, 1.2);
  inked(ctx, dome, C.gum, { b: { x: -11.5, y: -9, w: 23, h: 11 }, ink: INK, line: 1.8, shade: 0.2, gloss: true });
  ctx.save();
  ctx.clip(dome);
  ctx.strokeStyle = lightOf(C.gum, 0.6);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, -3.5);
  ctx.lineTo(12, -3.5);
  ctx.stroke();
  ctx.restore();
  inked(ctx, band, C.cream, { b: { x: -12.5, y: -1, w: 25, h: 5.5 }, ink: INK, line: 1.6, shade: 0.3, gloss: false });
  inked(ctx, pom, C.sun, { b: { x: px - 3.8, y: py - 3.8, w: 7.6, h: 7.6 }, ink: INK, line: 1.6, shade: 0.2, gloss: false });
  ctx.restore();
}

function scarf(ctx: Ctx, k: Pose, look: RigLook): void {
  const n = k.neck;
  const sp = Math.max(0, Math.min(1, Math.abs(look.speed) / 260));
  const dir = look.speed >= 0 ? -1 : 1;
  const len = 9 + sp * 9;
  const t = look.time * (6 + sp * 10);
  const pts: Pt[] = [];
  for (let i = 0; i <= 4; i++) {
    const u = i / 4;
    pts.push({ x: n.x + dir * u * len, y: n.y + 1 + u * (5 - sp * 4) + Math.sin(t - u * 4) * u * (1.5 + sp * 2) });
  }
  const p = new Path2D();
  p.moveTo(pts[0].x, pts[0].y - 2.2);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x, pts[i].y - 2 + i * 0.2);
  for (let i = pts.length - 1; i >= 0; i--) p.lineTo(pts[i].x, pts[i].y + 2.2 - i * 0.2);
  p.closePath();
  inked(ctx, p, C.sky, { b: { x: Math.min(n.x, pts[4].x), y: n.y - 3, w: len, h: 10 }, ink: INK, line: 1.6, shade: 0.2, gloss: false });
  inked(ctx, ellipsePath(n.x, n.y + 0.5, 4.4, 3.2), C.sky, { b: { x: n.x - 4.4, y: n.y - 2.7, w: 8.8, h: 6.4 }, ink: INK, line: 1.6, shade: 0.2, gloss: false });
}

/* ------------------------------------------------------------------ props */

/** A fat five-point star with an ink outline and cel shadow. */
export function star(ctx: Ctx, x: number, y: number, r: number, fill = C.sun, rot = 0): void {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.48 : r;
    const t = (i / 10) * Math.PI * 2 - Math.PI / 2 + rot;
    if (i === 0) p.moveTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
    else p.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
  }
  p.closePath();
  inked(ctx, p, fill, { b: { x: x - r, y: y - r, w: r * 2, h: r * 2 }, ink: INK, line: Math.max(1.4, r * 0.22), shade: 0.16, gloss: false });
}

/** Water drop pickup with a tiny face. */
export function droplet(ctx: Ctx, x: number, y: number, s = 1, blink = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const p = new Path2D();
  p.moveTo(0, -13);
  p.bezierCurveTo(4, -7, 9, -2, 9, 3);
  p.arc(0, 3, 9, 0, Math.PI);
  p.bezierCurveTo(-9, -2, -4, -7, 0, -13);
  p.closePath();
  inked(ctx, p, C.water, { b: { x: -9, y: -13, w: 18, h: 25 }, ink: INK, line: 2, shade: 0.16, gloss: true });
  ctx.fillStyle = INK;
  const ey = 3 * (1 - blink * 0.8);
  ctx.beginPath();
  ctx.ellipse(-2.8, 2.5, 1.3, Math.max(0.4, ey * 0.55), 0, 0, Math.PI * 2);
  ctx.ellipse(2.8, 2.5, 1.3, Math.max(0.4, ey * 0.55), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 5.5, 2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

export function sugarCube(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const p = wobblyRect(x - 1, y - h - 3, w + 2, h + 6, 4, 1, Math.round(x));
  inked(ctx, p, '#fbfaff', { b: { x: x - 1, y: y - h - 3, w: w + 2, h: h + 6 }, ink: INK, line: 2.6, shade: 0.2, gloss: false, shadow: '#c9c3f0' });
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.28, y - h + 3, w * 0.16, 2, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d6d0f5';
  for (let i = 0; i < 5; i++) {
    const sx = x + 6 + ((i * 13) % Math.max(6, w - 12));
    const sy = y - h + 7 + ((i * 7) % Math.max(4, h - 10));
    ctx.fillRect(sx, sy, 2.4, 2.4);
  }
}

export function log(ctx: Ctx, cx: number, cy: number, r: number): void {
  inked(ctx, ellipsePath(cx, cy, r + 1, r + 1), '#e0a86a', { b: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 }, ink: INK, line: 2.4, shade: 0.18, gloss: false });
  ctx.strokeStyle = shadowOf('#e0a86a', 0.35);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx - 0.6, cy - 0.6, r * 0.6, 0, Math.PI * 2);
  ctx.moveTo(cx + r * 0.24, cy - 0.6);
  ctx.arc(cx - 0.6, cy - 0.6, r * 0.24, 0, Math.PI * 2);
  ctx.stroke();
}

export function springPad(ctx: Ctx, x1: number, y: number, x2: number, ticks: number): void {
  const sq = Math.sin(ticks * 0.3) * 1.5;
  const base = wobblyRect(x1 + 1, y - 4, x2 - x1 - 2, 7, 3, 0.4, 2);
  inked(ctx, base, '#8a7fb0', { b: { x: x1, y: y - 4, w: x2 - x1, h: 7 }, ink: INK, line: 2, shade: 0.3, gloss: false });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  const zig = () => {
    ctx.beginPath();
    for (let x = x1 + 7; x < x2 - 6; x += 10) {
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x + 5, y - 11 - sq);
      ctx.lineTo(x + 10, y - 3);
    }
    ctx.stroke();
  };
  zig();
  ctx.strokeStyle = '#e8e4f5';
  ctx.lineWidth = 2;
  zig();
  const top = wobblyRect(x1, y - 17 - sq, x2 - x1, 7, 3.5, 0.4, 3);
  inked(ctx, top, C.gum, { b: { x: x1, y: y - 17 - sq, w: x2 - x1, h: 7 }, ink: INK, line: 2.2, shade: 0.3, gloss: true });
  ctx.fillStyle = C.sun;
  for (let x = x1 + 8; x < x2 - 4; x += 12) {
    ctx.beginPath();
    ctx.arc(x, y - 13.5 - sq, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Wooden distance plank on a post. */
export function plankSign(ctx: Ctx, x: number, y: number, label: string, labelFn: (t: string, x: number, y: number) => void): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x, y - 44);
  ctx.stroke();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  const p = wobblyRect(x - 27, y - 64, 54, 22, 5, 1.2, Math.round(x));
  inked(ctx, p, '#e4a65e', { b: { x: x - 27, y: y - 64, w: 54, h: 22 }, ink: INK, line: 2.6, shade: 0.22, gloss: false });
  ctx.fillStyle = INK;
  for (const nx of [x - 21, x + 21]) {
    ctx.beginPath();
    ctx.arc(nx, y - 57, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  labelFn(label, x, y - 53);
}

export function padlock(ctx: Ctx, x: number, y: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -6, 7, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#c9c3d6';
  ctx.lineWidth = 3;
  ctx.stroke();
  const body = wobblyRect(-11, -6, 22, 17, 4, 0.5, 5);
  inked(ctx, body, C.sun, { b: { x: -11, y: -6, w: 22, h: 17 }, ink: INK, line: 2.6, shade: 0.2, gloss: true });
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1.2, 1, 2.4, 5);
  ctx.restore();
}

/** Yellow coin-disc icon button with an ink glyph. */
export function coinIcon(ctx: Ctx, cx: number, cy: number, r: number, glyph: 'sound' | 'muted' | 'pause' | 'back', hover = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = 1 + hover * 0.1;
  ctx.scale(s, s);
  ctx.rotate(hover * 0.08);
  ctx.fillStyle = shadowOf(C.sun, 0.45);
  ctx.beginPath();
  ctx.arc(0, r * 0.14, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  inked(ctx, ellipsePath(0, 0, r, r), C.sun, { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line: 3, shade: 0.1 });
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = r / 24;
  if (glyph === 'sound' || glyph === 'muted') {
    ctx.beginPath();
    ctx.moveTo(-11 * u, -5 * u);
    ctx.lineTo(-5 * u, -5 * u);
    ctx.lineTo(2 * u, -12 * u);
    ctx.lineTo(2 * u, 12 * u);
    ctx.lineTo(-5 * u, 5 * u);
    ctx.lineTo(-11 * u, 5 * u);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    if (glyph === 'sound') {
      ctx.arc(3 * u, 0, 7 * u, -0.8, 0.8);
      ctx.moveTo(3 * u + Math.cos(-0.8) * 12 * u, Math.sin(-0.8) * 12 * u);
      ctx.arc(3 * u, 0, 12 * u, -0.8, 0.8);
    } else {
      ctx.moveTo(7 * u, -6 * u);
      ctx.lineTo(15 * u, 6 * u);
      ctx.moveTo(15 * u, -6 * u);
      ctx.lineTo(7 * u, 6 * u);
    }
    ctx.stroke();
  } else if (glyph === 'pause') {
    ctx.fillRect(-8 * u, -10 * u, 6 * u, 20 * u);
    ctx.fillRect(2 * u, -10 * u, 6 * u, 20 * u);
  } else {
    ctx.beginPath();
    ctx.moveTo(-12 * u, 0);
    ctx.lineTo(0, -11 * u);
    ctx.lineTo(0, -5 * u);
    ctx.lineTo(11 * u, -5 * u);
    ctx.lineTo(11 * u, 5 * u);
    ctx.lineTo(0, 5 * u);
    ctx.lineTo(0, 11 * u);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export type KeyGlyph = 'up' | 'down' | 'left' | 'right' | string;

/** A drawn key cap: rounded cream block with a lip and an ink glyph or label. */
export function keyCap(ctx: Ctx, x: number, y: number, w: number, label: KeyGlyph, labelFn: (t: string, x: number, y: number, size: number) => void): void {
  const h = 30;
  const lip = 5;
  const base = wobblyRect(x, y + lip, w, h - lip, 6, 0.5, w);
  ctx.fillStyle = shadowOf(C.cream, 0.4);
  ctx.fill(base);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke(base);
  const top = wobblyRect(x, y, w, h - lip, 6, 0.5, w + 1);
  inked(ctx, top, C.cream, { b: { x, y, w, h: h - lip }, ink: INK, line: 2.6, shade: 0.1, gloss: false });
  const cx = x + w / 2;
  const cy = y + (h - lip) / 2;
  const arrow: Record<string, number> = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };
  if (label in arrow) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(arrow[label]);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -7);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else labelFn(label, cx, cy, 13);
}

/** Tiny cartoon teacup/biscuit/peak decorations for track planks and the background. */
export function teacup(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string | null): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const cup = new Path2D();
  cup.moveTo(-30, -36);
  cup.lineTo(30, -36);
  cup.quadraticCurveTo(28, -2, 0, -2);
  cup.quadraticCurveTo(-28, -2, -30, -36);
  cup.closePath();
  const handle = new Path2D();
  handle.ellipse(32, -24, 10, 9, 0, 0, Math.PI * 2);
  const saucer = ellipsePath(0, -2, 42, 7);
  ctx.lineJoin = 'round';
  if (ink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3 / s;
  }
  ctx.lineWidth = (ink ? 3 : 0) / s;
  ctx.strokeStyle = ink ?? 'transparent';
  ctx.fillStyle = mix(fill, '#2a1660', 0.12);
  ctx.fill(saucer);
  if (ink) ctx.stroke(saucer);
  ctx.lineWidth = 7 / s;
  ctx.strokeStyle = ink ?? fill;
  ctx.stroke(handle);
  ctx.lineWidth = 3 / s;
  ctx.strokeStyle = fill;
  ctx.stroke(handle);
  ctx.fillStyle = fill;
  ctx.fill(cup);
  ctx.save();
  ctx.clip(cup);
  ctx.fillStyle = mix(fill, '#2a1660', 0.14);
  ctx.fillRect(8, -40, 40, 40);
  ctx.fillStyle = mix(fill, '#fffbe6', 0.5);
  ctx.fillRect(-30, -30, 60, 5);
  ctx.restore();
  if (ink) {
    ctx.lineWidth = 3 / s;
    ctx.strokeStyle = ink;
    ctx.stroke(cup);
  }
  ctx.restore();
}
