/** Wren Ashby, the apprentice: drawn with the Flash cel recipe (thick silhouette, one shadow, gloss, big eyes). */
import { BRASS, CREAM, INK, ball, ellipsePath, eyes, flat, inked, mouth, silhouette, squash, wobblyRect } from './flash-art';

const SKIN = '#ffd0a6';
const HAIR = '#ff7a2e';
const DRESS = '#8a5cff';
const BOOT = '#a0642d';
const LENS = '#4fc3ff';

export interface WrenPose {
  t: number;
  /** 0 = open, 1 = shut. */
  blink?: number;
  lookX?: number;
  lookY?: number;
  /** 0..1 mouth open. */
  mouth?: number;
  /** Squash-and-stretch amount about the feet (> 0 tall, < 0 flat). */
  squash?: number;
  /** Raise the right arm holding the big brass key. */
  key?: boolean;
  /** Wave the raised arm instead (no key). */
  wave?: boolean;
  /** Holding a letter (the ending). */
  letter?: boolean;
  /** Skip the eyes (the cached sprite draws them live). */
  noEyes?: boolean;
}

/** A rounded limb from (x1, y1) to (x2, y2). */
function capsule(x1: number, y1: number, x2: number, y2: number, r: number): Path2D {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = new Path2D();
  p.arc(x1, y1, r, a + Math.PI / 2, a - Math.PI / 2);
  p.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
  p.closePath();
  return p;
}

/** The big brass key (the tower's key), centred on its shaft middle, pointing up. */
export function bigKey(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  const bow = new Path2D();
  bow.arc(0, -62, 26, 0, Math.PI * 2);
  bow.moveTo(11, -62);
  bow.arc(0, -62, 11, 0, Math.PI * 2, true);
  const shaft = wobblyRect(-7, -40, 14, 92, 5);
  const bit = new Path2D();
  bit.moveTo(7, 26); bit.lineTo(30, 26); bit.lineTo(30, 36); bit.lineTo(22, 36); bit.lineTo(22, 44); bit.lineTo(30, 44); bit.lineTo(30, 54); bit.lineTo(7, 54); bit.closePath();
  silhouette(g, [bow, shaft, bit], INK, 3);
  inked(g, shaft, BRASS, { b: { x: -7, y: -40, w: 14, h: 92 }, ink: INK, line: 3, shade: 0.3, gloss: false });
  inked(g, bit, BRASS, { b: { x: 7, y: 26, w: 23, h: 28 }, ink: INK, line: 3, shade: 0.2, gloss: false });
  g.save();
  g.fillStyle = BRASS;
  g.fill(bow, 'evenodd');
  g.restore();
  inked(g, bow, BRASS, { b: { x: -26, y: -88, w: 52, h: 52 }, ink: INK, line: 3, shade: 0.14, gloss: true });
  g.restore();
}

/** Draws Wren standing with her feet at (x, footY); s = 1 is about 310 px tall. */
export function drawWren(g: CanvasRenderingContext2D, x: number, footY: number, s: number, p: WrenPose): void {
  const t = p.t;
  g.save();
  g.translate(x, footY);
  g.scale(s, s);
  const bob = Math.sin(t * Math.PI * 2 * 1.1) * 3;
  squash(g, 0, 0, (p.squash ?? 0) + Math.sin(t * Math.PI * 2 * 1.1) * 0.015);
  const L = 6;

  const legL = ellipsePath(-30, -22, 24, 26);
  const legR = ellipsePath(30, -22, 24, 26);
  const body = new Path2D();
  body.moveTo(-58, -40);
  body.bezierCurveTo(-70, -100, -50, -150, 0, -152);
  body.bezierCurveTo(50, -150, 70, -100, 58, -40);
  body.bezierCurveTo(40, -28, -40, -28, -58, -40);
  body.closePath();
  const armL = ellipsePath(-66, -92 + bob * 0.3, 20, 38, 0.35);
  const handL = ellipsePath(-80, -58 + bob * 0.3, 19, 17);
  const raise = p.key || p.wave;
  const wav = p.wave ? Math.sin(t * 9) * 0.25 : 0;
  const hx = raise ? 124 + wav * 40 : 80, hy = raise ? -214 + Math.abs(wav) * 10 : -58 + bob * 0.3;
  const armR = raise ? capsule(50, -136, hx - 6, hy + 10, 18) : ellipsePath(66, -92 + bob * 0.3, 20, 38, -0.35);
  const handR = ellipsePath(hx, hy, 19, 17);
  const hy0 = -218 + bob;
  const head = ellipsePath(0, hy0, 92, 84);
  const hairBack = ellipsePath(0, hy0 - 14, 98, 84);
  const tailL = ellipsePath(-104, hy0 + 18, 30, 38, 0.4);
  const tailR = ellipsePath(104, hy0 + 18, 30, 38, -0.4);
  const gogL = ellipsePath(-34, hy0 - 70, 26, 24);
  const gogR = ellipsePath(34, hy0 - 70, 26, 24);

  const parts = [legL, legR, armL, armR, handL, handR, body, hairBack, tailL, tailR, head, gogL, gogR];
  silhouette(g, parts, INK, L);

  for (const leg of [legL, legR]) inked(g, leg, BOOT, { b: { x: -54, y: -48, w: 108, h: 52 }, ink: INK, line: L * 0.8, shade: 0.12, gloss: false });
  inked(g, armL, DRESS, { b: { x: -86, y: -130, w: 40, h: 76 }, ink: INK, line: L * 0.8, gloss: false });
  if (!raise) inked(g, armR, DRESS, { b: { x: 52, y: -166, w: 40, h: 76 }, ink: INK, line: L * 0.8, gloss: false });
  inked(g, body, DRESS, { b: { x: -66, y: -152, w: 132, h: 124 }, ink: INK, line: L * 0.8, shade: 0.12, gloss: false });
  // apron with a pocket and a little screwdriver
  g.save();
  g.clip(body);
  const apron = wobblyRect(-42, -128, 84, 120, 18, 1, 4);
  flat(g, apron, CREAM, L * 0.6);
  flat(g, wobblyRect(-24, -82, 48, 30, 8, 1, 6), '#f4dfa6', L * 0.5);
  g.restore();
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(10, -84); g.lineTo(16, -104);
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#ff5fa2';
  g.beginPath();
  g.moveTo(10, -84); g.lineTo(14, -96);
  g.stroke();
  // apron straps
  g.lineWidth = L * 0.6;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-36, -126); g.lineTo(-26, -150);
  g.moveTo(36, -126); g.lineTo(26, -150);
  g.stroke();

  for (const h of raise ? [handL] : [handL, handR]) inked(g, h, SKIN, { b: { x: -20, y: -20, w: 40, h: 36 }, ink: INK, line: L * 0.8, shade: 0, gloss: false });
  if (p.letter) {
    g.save();
    g.translate(-92, -78);
    g.rotate(-0.25);
    flat(g, wobblyRect(-26, -18, 52, 36, 4, 1, 2), '#ffffff', 4);
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(-26, -16); g.lineTo(0, 4); g.lineTo(26, -16);
    g.stroke();
    ball(g, 0, 6, 7, 7, '#ff5fa2', { line: 2.5, gloss: false, shade: 0 });
    g.restore();
    inked(g, handL, SKIN, { b: { x: -100, y: -76, w: 40, h: 36 }, ink: INK, line: L * 0.8, shade: 0, gloss: false });
  }

  // hair behind, pigtails with bands
  for (const tail of [tailL, tailR]) inked(g, tail, HAIR, { b: { x: -30, y: hy0 - 20, w: 60, h: 76 }, ink: INK, line: L * 0.8, shade: 0.16, gloss: false });
  inked(g, hairBack, HAIR, { b: { x: -98, y: hy0 - 98, w: 196, h: 168 }, ink: INK, line: L * 0.8, shade: 0.1, gloss: false });
  for (const sx of [-1, 1]) ball(g, sx * 84, hy0 + 4, 11, 9, '#7bd23a', { line: 3, gloss: false, shade: 0 });
  // face
  inked(g, head, SKIN, { b: { x: -92, y: hy0 - 84, w: 184, h: 168 }, ink: INK, line: L * 0.8, shade: 0.1, gloss: false });
  // fringe
  const fringe = new Path2D();
  fringe.moveTo(-92, hy0 - 8);
  fringe.bezierCurveTo(-96, hy0 - 70, -50, hy0 - 92, 0, hy0 - 90);
  fringe.bezierCurveTo(50, hy0 - 92, 96, hy0 - 70, 92, hy0 - 8);
  fringe.quadraticCurveTo(70, hy0 - 52, 40, hy0 - 44);
  fringe.quadraticCurveTo(24, hy0 - 60, 4, hy0 - 46);
  fringe.quadraticCurveTo(-20, hy0 - 62, -40, hy0 - 44);
  fringe.quadraticCurveTo(-70, hy0 - 52, -92, hy0 - 8);
  fringe.closePath();
  inked(g, fringe, HAIR, { b: { x: -96, y: hy0 - 92, w: 192, h: 84 }, ink: INK, line: L * 0.8, shade: 0.16, gloss: false });
  // goggles on the forehead: strap, brass rims, sky lenses with a glint
  g.lineWidth = 12;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-90, hy0 - 54); g.quadraticCurveTo(0, hy0 - 84, 90, hy0 - 54);
  g.stroke();
  g.lineWidth = 6;
  g.strokeStyle = '#7a3e1c';
  g.stroke();
  for (const gp of [gogL, gogR]) inked(g, gp, BRASS, { b: { x: -26, y: hy0 - 94, w: 52, h: 48 }, ink: INK, line: L * 0.8, shade: 0.12, gloss: false });
  for (const sx of [-34, 34]) ball(g, sx, hy0 - 70, 16, 15, LENS, { line: 3, shade: 0.2, gloss: true });
  // eyes, blush, nose, mouth
  const blink = p.blink ?? 0;
  if (!p.noEyes) eyes(g, 0, hy0 + 6, 27, { lookX: p.lookX ?? 0, lookY: p.lookY ?? 0, blink, ink: INK, line: 4 });
  g.fillStyle = 'rgba(255,95,162,0.45)';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.ellipse(sx * 60, hy0 + 40, 15, 9, 0, 0, Math.PI * 2);
    g.fill();
  }
  mouth(g, 0, hy0 + 52, 36, p.mouth ?? 0.35, INK, 4);
  if (raise) {
    // the raised arm sits in front of the pigtail, gripping the tower key
    if (p.key) bigKey(g, hx + 4, hy - 8, 0.95, 0.35);
    silhouette(g, [armR, handR], INK, L);
    if (p.key) bigKey(g, hx + 4, hy - 8, 0.95, 0.35);
    inked(g, armR, DRESS, { b: { x: 74, y: -210, w: 40, h: 76 }, ink: INK, line: L * 0.8, gloss: false });
    inked(g, handR, SKIN, { b: { x: hx - 19, y: hy - 17, w: 38, h: 34 }, ink: INK, line: L * 0.8, shade: 0, gloss: false });
  }
  g.restore();
}

/** Blink amount at time t: shuts for ~120 ms every 2-5 s (deterministic). */
export function blinkAt(t: number, seed = 0): number {
  const period = 3.1 + Math.sin(seed * 7.3) * 1.2;
  const ph = (t + seed) % period;
  return ph < 0.12 ? Math.sin((ph / 0.12) * Math.PI) : 0;
}

/** Head-and-shoulders portrait in a round brass badge (used by the dialogue bar). */
export function wrenBadge(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number, mood: number): void {
  const clip = ellipsePath(cx, cy, r, r);
  ball(g, cx, cy, r + 5, r + 5, BRASS, { line: 4, gloss: false, shade: 0.12 });
  g.save();
  g.clip(clip);
  g.fillStyle = '#4fc3ff';
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  drawWren(g, cx, cy + r * 3.55, r / 92, { t, blink: blinkAt(t, 1.7), mouth: mood, lookX: 0.3 });
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.stroke(clip);
}

const spriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Same Wren, but the body is rendered once to an offscreen canvas; only the squash, bob and eyes
 * are live. Used on the title, where she is big and drawn every frame.
 */
export function drawWrenCached(g: CanvasRenderingContext2D, x: number, footY: number, s: number, p: WrenPose): void {
  const key = `${s}:${p.key ? 1 : 0}:${p.mouth ?? 0.35}`;
  let c = spriteCache.get(key);
  const cw = Math.ceil(360 * s), ch = Math.ceil(380 * s);
  if (!c) {
    c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    drawWren(c.getContext('2d')!, cw / 2, ch - 12 * s, s, { ...p, t: 0, noEyes: true, squash: 0 });
    spriteCache.set(key, c);
  }
  const t = p.t;
  g.save();
  g.translate(x, footY);
  squash(g, 0, 0, (p.squash ?? 0) + Math.sin(t * Math.PI * 2 * 1.1) * 0.02);
  g.drawImage(c, -cw / 2, -ch + 12 * s);
  g.scale(s, s);
  eyes(g, 0, -218 + 6, 27, { lookX: p.lookX ?? 0, lookY: p.lookY ?? 0, blink: p.blink ?? 0, ink: INK, line: 4 });
  g.restore();
}
