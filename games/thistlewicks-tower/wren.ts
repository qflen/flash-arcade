import { INK, LAMP, type Pt, RUST, SHEET, cached, ellipsePath, inkCircle, inkLine, inkPoly, pathOf, wash } from './ink';
import { shade } from './room-kit';

export type WrenPose = 'stand' | 'wave' | 'sit';

const SKIN = '#e8b48a';
const HAIR = '#7a3f22';
const SHIRT = '#7f8fa6';
const APRON = '#b8a27a';
const BOOT = '#4a3020';

const cache = new Map<string, HTMLCanvasElement>();

function L(g: CanvasRenderingContext2D, pts: Pt[], w = 1.6, seed = 1, taper = 0.25): void {
  inkLine(g, pts, { w, seed, taper, wob: 0.4 });
}

function fill(g: CanvasRenderingContext2D, pts: Pt[], color: string, seed: number, alpha = 0.75): void {
  wash(g, pathOf(pts), color, { alpha, seed, gran: 0.15 });
}

/**
 * Wren in ink, about 200 px tall at scale 1 (origin at her feet, centre).
 * Long arms, big boots, an oversized patched apron, a pencil behind one ear, hair tied up crooked.
 */
function wrenArt(g: CanvasRenderingContext2D, pose: WrenPose): void {
  const sit = pose === 'sit';
  const hipY = sit ? -64 : -92;
  // legs and boots
  if (sit) {
    fill(g, [[-14, -64], [30, -66], [34, -50], [-10, -46]], '#5a4a3a', 2);
    L(g, [[-14, -64], [30, -66], [34, -50]], 1.6, 3);
    L(g, [[-10, -46], [34, -50]], 1.4, 4);
    for (const [x, s] of [[30, 5], [22, 6]] as Pt[]) {
      L(g, [[x, -52], [x + 4, -22]], 5.5, s, 0.05);
      L(g, [[x, -52], [x + 4, -22]], 3, s + 10, 0.05);
    }
    const b1: Pt[] = [[22, -24], [40, -26], [48, -18], [47, -10], [20, -10]];
    const b2: Pt[] = [[14, -20], [32, -22], [40, -14], [39, -6], [12, -6]];
    for (const [i, b] of [b2, b1].entries()) {
      fill(g, b, BOOT, 7 + i, 0.9);
      inkPoly(g, b, { w: 1.5, seed: 9 + i });
    }
  } else {
    for (const [x, s] of [[-9, 11], [7, 12]] as Pt[]) L(g, [[x, hipY + 10], [x + (x < 0 ? -2 : 3), -18]], 2.4, s, 0.05);
    const bl: Pt[] = [[-22, -20], [-6, -22], [-4, -8], [-2, 0], [-30, 0], [-28, -8]];
    const br: Pt[] = [[4, -22], [20, -20], [24, -10], [36, -6], [36, 0], [4, 0]];
    for (const [i, b] of [bl, br].entries()) {
      fill(g, b, BOOT, 13 + i, 0.9);
      inkPoly(g, b, { w: 1.6, seed: 15 + i });
      L(g, [[b[0][0] + 2, -14], [b[1][0] - 2, -15]], 0.7, 17 + i);
    }
  }
  // body: shirt, long apron with a patch
  const shoulderY = hipY - 58;
  const shirt: Pt[] = [[-16, shoulderY], [16, shoulderY - 2], [18, hipY + 6], [-17, hipY + 8]];
  fill(g, shirt, SHIRT, 20);
  inkPoly(g, shirt, { w: 1.5, seed: 21, open: true });
  const apron: Pt[] = sit
    ? [[-12, shoulderY + 10], [12, shoulderY + 9], [18, hipY + 4], [36, -50], [-10, -44], [-16, hipY + 6]]
    : [[-12, shoulderY + 10], [12, shoulderY + 9], [18, hipY - 6], [22, -26], [-22, -24], [-18, hipY - 4]];
  fill(g, apron, APRON, 22, 0.8);
  shade(g, apron, { angle: 1.2, spacing: 6, w: 0.5, alpha: 0.35, seed: 23 });
  inkPoly(g, apron, { w: 1.7, seed: 24 });
  const patch: Pt[] = sit ? [[0, -60], [12, -61], [12, -51], [0, -50]] : [[-10, -54], [2, -55], [3, -42], [-9, -41]];
  fill(g, patch, RUST, 25, 0.75);
  inkPoly(g, patch, { w: 0.8, seed: 26 });
  for (let i = 0; i < 4; i++) L(g, [[patch[0][0] - 1 + i * 4, patch[0][1] - 1], [patch[0][0] + 1 + i * 4, patch[0][1] + 2]], 0.5, 27 + i);
  // pocket with a ruler
  L(g, [[-8, hipY - 20], [8, hipY - 21], [8, hipY - 8], [-8, hipY - 7], [-8, hipY - 20]], 0.9, 31);
  L(g, [[4, hipY - 30], [6, hipY - 18]], 1.4, 32);
  // apron straps
  L(g, [[-12, shoulderY + 10], [-10, shoulderY]], 1, 33);
  L(g, [[12, shoulderY + 9], [10, shoulderY - 1]], 1, 34);

  // arms: long and gangly
  const armL: Pt[] = pose === 'wave' ? [[-16, shoulderY + 3], [-34, shoulderY - 16], [-40, shoulderY - 48]] : sit ? [[-16, shoulderY + 3], [-24, shoulderY + 34], [-6, hipY - 4]] : [[-16, shoulderY + 3], [-26, shoulderY + 38], [-28, shoulderY + 74]];
  const armR: Pt[] = sit ? [[16, shoulderY + 2], [26, shoulderY + 30], [10, hipY - 8]] : [[16, shoulderY + 2], [26, shoulderY + 34], [30, shoulderY + 66]];
  for (const [i, a] of [armL, armR].entries()) {
    inkLine(g, a, { w: 7, taper: 0.05, wob: 0.3, seed: 40 + i });
    inkLine(g, a, { w: 4.4, taper: 0.05, wob: 0.3, seed: 40 + i, color: '#9aa6b8' });
    const h = a[a.length - 1];
    wash(g, ellipsePath(h[0], h[1] + 2, 4, 4.6), SKIN, { alpha: 0.9, seed: 42 + i, gran: 0 });
    inkCircle(g, h[0], h[1] + 2, 4.2, { w: 1.1, seed: 44 + i, sy: 1.1 });
  }
  if (pose === 'stand') {
    // a candle in a dish
    const h = armR[armR.length - 1];
    L(g, [[h[0] - 8, h[1] + 4], [h[0] + 8, h[1] + 4]], 2, 46);
    const c: Pt[] = [[h[0] - 3, h[1] + 3], [h[0] - 3, h[1] - 14], [h[0] + 3, h[1] - 14], [h[0] + 3, h[1] + 3]];
    fill(g, c, SHEET, 47, 0.95);
    inkPoly(g, c, { w: 1, seed: 48 });
    const fl: Pt[] = [[h[0], h[1] - 26], [h[0] + 3, h[1] - 18], [h[0], h[1] - 15], [h[0] - 3, h[1] - 18]];
    fill(g, fl, LAMP, 49, 0.95);
    inkPoly(g, fl, { w: 0.7, seed: 50 });
  }
  if (sit) {
    // the letter in her hands
    const p: Pt[] = [[-10, hipY - 16], [16, hipY - 20], [18, hipY - 2], [-8, hipY + 2]];
    g.fillStyle = SHEET;
    g.fill(pathOf(p));
    inkPoly(g, p, { w: 1, seed: 51 });
    L(g, [[-10, hipY - 16], [3, hipY - 6], [16, hipY - 20]], 0.7, 52);
    wash(g, ellipsePath(3, hipY - 6, 2.4, 2.4), RUST, { alpha: 0.95, seed: 53, gran: 0 });
  }

  // neck and head: long face, small ink-dot eyes under expressive brows, one-line mouth
  L(g, [[-3, shoulderY], [-3, shoulderY - 8]], 1.2, 60);
  L(g, [[4, shoulderY - 1], [4, shoulderY - 8]], 1.2, 61);
  const hy = shoulderY - 26;
  const head: Pt[] = [[-14, hy - 10], [-8, hy - 20], [6, hy - 21], [14, hy - 12], [15, hy + 4], [9, hy + 15], [0, hy + 19], [-9, hy + 14], [-14, hy + 2]];
  fill(g, head, SKIN, 62, 0.8);
  inkPoly(g, head, { w: 1.6, seed: 63, overshoot: 1 });
  // ear with the pencil behind it
  L(g, [[14, hy - 3], [18, hy - 2], [17, hy + 5], [14, hy + 5]], 1.1, 64);
  const pen: Pt[] = [[8, hy - 12], [28, hy - 22], [30, hy - 18], [10, hy - 8]];
  fill(g, pen, '#d9a83a', 65, 0.9);
  inkPoly(g, pen, { w: 0.9, seed: 66 });
  L(g, [[28, hy - 22], [33, hy - 22], [30, hy - 18]], 0.9, 67);
  // hair: tied up crooked, a topknot leaning off to one side, strands loose
  const hair: Pt[] = [[-15, hy - 4], [-15, hy - 16], [-8, hy - 24], [6, hy - 25], [14, hy - 18], [15, hy - 10], [8, hy - 15], [-2, hy - 14], [-9, hy - 10]];
  fill(g, hair, HAIR, 68, 0.9);
  inkPoly(g, hair, { w: 1.3, seed: 69 });
  const knot = ellipsePath(-12, hy - 31, 8, 7);
  wash(g, knot, HAIR, { alpha: 0.9, seed: 70, gran: 0.2 });
  inkCircle(g, -12, hy - 31, 7.5, { w: 1.4, seed: 71, sy: 0.9 });
  L(g, [[-14, hy - 30], [-6, hy - 34]], 0.7, 72);
  L(g, [[-18, hy - 26], [-20, hy - 14], [-17, hy - 6]], 0.9, 73);
  L(g, [[-5, hy - 39], [0, hy - 46], [4, hy - 44]], 0.8, 74);
  L(g, [[-17, hy - 36], [-22, hy - 42]], 0.8, 75);
  // face
  g.fillStyle = INK;
  for (const ex of [-6, 5]) {
    g.beginPath();
    g.arc(ex, hy - 2, 1.5, 0, 7);
    g.fill();
  }
  L(g, [[-9, hy - 8], [-3, hy - 9]], 1.3, 76, 0.4);
  L(g, [[2, hy - 10], [9, hy - 7]], 1.3, 77, 0.4);
  L(g, [[0, hy - 1], [-1, hy + 5], [1, hy + 6]], 0.8, 78);
  L(g, sit ? [[-4, hy + 10], [0, hy + 11], [5, hy + 9]] : [[-4, hy + 10], [4, hy + 10]], 1, 79);
  // freckles
  for (const [x, y] of [[-8, hy + 3], [-6, hy + 5], [7, hy + 3]] as Pt[]) {
    g.fillStyle = 'rgba(122,63,34,0.6)';
    g.fillRect(x, y, 1, 1);
  }
}

export function drawWren(g: CanvasRenderingContext2D, x: number, footY: number, s: number, pose: WrenPose): void {
  let c = cache.get(pose);
  if (!c) {
    c = cached(160, 240, (cg) => {
      cg.translate(80, 232);
      wrenArt(cg, pose);
    });
    cache.set(pose, c);
  }
  g.drawImage(c, x - 80 * s, footY - 232 * s, 160 * s, 240 * s);
}

/** Odo Thistlewick, sketched: very tall and stooped, one shoulder higher, a loupe in one eye. */
export function odoSketch(g: CanvasRenderingContext2D, x: number, y: number, s: number, seed = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const LL = (pts: Pt[], w = 1.4, k = 0) => inkLine(g, pts, { w, seed: seed + k, taper: 0.25, wob: 0.5 });
  // stooped coat
  const coat: Pt[] = [[-18, 0], [-14, -60], [-6, -96], [14, -104], [26, -92], [24, -60], [22, 0]];
  wash(g, pathOf(coat), '#5a4a3a', { alpha: 0.7, seed, gran: 0.2 });
  inkPoly(g, coat, { w: 1.5, seed: seed + 1 });
  shade(g, [[6, 0], [10, -60], [24, -60], [22, 0]], { angle: 1, spacing: 4, w: 0.5, seed: seed + 2 });
  // head, pushed forward, long nose
  const head: Pt[] = [[14, -104], [10, -120], [16, -132], [28, -132], [32, -122], [40, -114], [32, -112], [30, -104]];
  wash(g, pathOf(head), SKIN, { alpha: 0.75, seed: seed + 3, gran: 0 });
  inkPoly(g, head, { w: 1.3, seed: seed + 4 });
  inkCircle(g, 27, -122, 3.5, { w: 1.3, seed: seed + 5 });
  LL([[30, -122], [36, -126]], 1, 6);
  LL([[12, -132], [8, -138], [14, -140], [20, -136], [26, -142], [30, -134]], 1, 7);
  g.fillStyle = INK;
  g.beginPath();
  g.arc(21, -122, 1, 0, 7);
  g.fill();
  LL([[20, -110], [26, -111]], 0.8, 8);
  g.restore();
}

