import { INK, LAMP, NIGHT, type Pt, RUST, SEPIA, SHEET, VERD, cached, coffeeRing, ellipsePath, hatch, page, inkCircle, inkLine, inkPoly, pathOf, rgba, rng, stain, wash, wobbly } from './ink';
import { nibText, typeText } from './letters';
import { clockFace, clockHands, lampPool, shade } from './room-kit';

const W = 960;
const H = 600;

/** The tower's geometry on the title (before its lean). */
export const TOWER = { cx: 606, base: 548, lean: 0.042, clockX: 606, clockY: 196, clockR: 56, winX: 588, winY: 312 };

/** A ragged-edged wash region, like a brush that stopped short of the edge. */
function raggedRect(x0: number, y0: number, x1: number, y1: number, seed: number, amp = 10): Path2D {
  const r = rng(seed);
  const pts: Pt[] = [];
  const step = 14;
  for (let x = x0; x <= x1; x += step) pts.push([x, y0 + (r() - 0.5) * amp]);
  for (let y = y0; y <= y1; y += step) pts.push([x1 + (r() - 0.5) * amp, y]);
  for (let x = x1; x >= x0; x -= step) pts.push([x, y1 + (r() - 0.5) * amp * 1.6]);
  for (let y = y1; y >= y0; y -= step) pts.push([x0 + (r() - 0.5) * amp, y]);
  return pathOf(pts);
}

function moon(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number): void {
  // the moon is paper left unpainted; we lift the sky and give it a faint warm wash
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.filter = 'blur(2px)';
  g.fillStyle = 'rgba(0,0,0,0.85)';
  g.beginPath();
  g.arc(x, y, r + 3, 0, 7);
  g.fill();
  g.filter = 'none';
  g.restore();
  wash(g, ellipsePath(x + 2, y + 2, r * 0.95, r * 0.95), '#e8cf8f', { alpha: 0.3, seed, gran: 0.3, edge: 3 });
  for (const [dx, dy, cr] of [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.12], [-0.05, 0.38, 0.1], [0.35, -0.35, 0.07]]) {
    wash(g, ellipsePath(x + dx * r, y + dy * r, cr * r, cr * r), SEPIA, { alpha: 0.25, seed: seed + dx * 10, gran: 0 });
    inkCircle(g, x + dx * r, y + dy * r, cr * r, { w: 0.7, seed: seed + cr * 100 });
  }
  inkCircle(g, x, y, r, { w: 1.6, seed: seed + 9 });
}

interface HouseOpts {
  wash: string;
  alpha: number;
  roof: string;
  lit: number;
  line: number;
  far?: boolean;
}

/** An ink town house: crooked walls, a roof, a chimney, rows of tiny hand-drawn windows. */
function house(g: CanvasRenderingContext2D, x: number, base: number, w: number, h: number, seed: number, o: HouseOpts): void {
  const r = rng(seed);
  const lean = (r() - 0.5) * 6;
  const top = base - h;
  const kind = Math.floor(r() * 3);
  const roofH = kind === 0 ? w * 0.55 : kind === 1 ? w * 0.3 : w * 0.18;
  const body: Pt[] = [[x, base], [x + lean, top], [x + w + lean, top], [x + w, base]];
  const roof: Pt[] = kind === 2
    ? [[x - 3 + lean, top], [x + w * 0.2 + lean, top - roofH], [x + w * 0.8 + lean, top - roofH], [x + w + 3 + lean, top]]
    : [[x - 4 + lean, top + 2], [x + w * (0.4 + r() * 0.2) + lean, top - roofH], [x + w + 4 + lean, top + 2]];
  wash(g, pathOf(body), o.wash, { alpha: o.alpha, seed, gran: 0.25 });
  wash(g, pathOf(roof), o.roof, { alpha: Math.min(0.95, o.alpha + 0.15), seed: seed + 1, gran: 0.3 });
  // chimney
  if (r() < 0.75) {
    const cx = x + w * (0.2 + r() * 0.6) + lean;
    const cTop = top - roofH * 0.7 - 10 - r() * 8;
    const ch: Pt[] = [[cx - 4, top - roofH * 0.25], [cx - 4, cTop], [cx + 5, cTop], [cx + 5, top - roofH * 0.25]];
    wash(g, pathOf(ch), o.roof, { alpha: o.alpha + 0.1, seed: seed + 2, gran: 0 });
    inkPoly(g, ch, { w: o.line * 0.8, seed: seed + 3, open: true });
    inkLine(g, [[cx - 6, cTop], [cx + 7, cTop]], { w: o.line * 1.2, seed: seed + 4 });
  }
  // roof tiles hatching
  hatch(g, pathOf(roof), [x - 6, top - roofH - 2, x + w + 10, top + 4], { angle: kind === 0 ? 1.1 : 0.2, spacing: o.far ? 4 : 5, w: o.far ? 0.4 : 0.55, alpha: 0.55, seed: seed + 5 });
  inkPoly(g, roof, { w: o.line, seed: seed + 6, open: true, overshoot: 3 });
  inkPoly(g, body, { w: o.line, seed: seed + 7, open: true, overshoot: 2 });
  // windows: rows, each one drawn by hand
  const ww = o.far ? 4 : 6 + r() * 2, wh = o.far ? 5 : 8 + r() * 2;
  const cols = Math.max(1, Math.floor((w - 8) / (ww + (o.far ? 5 : 8))));
  const rows = Math.max(1, Math.floor((h - 12) / (wh + (o.far ? 7 : 12))));
  const gx = (w - cols * ww) / (cols + 1), gy = (h - 8 - rows * wh) / (rows + 1);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (r() < 0.12) continue;
      const wx = x + gx + i * (ww + gx) + lean * (1 - (j + 0.5) / rows) + (r() - 0.5) * 1.5;
      const wy = top + 6 + gy + j * (wh + gy) + (r() - 0.5) * 1.5;
      const win: Pt[] = [[wx, wy], [wx + ww, wy], [wx + ww, wy + wh], [wx, wy + wh]];
      const lit = r() < o.lit;
      if (lit) {
        wash(g, pathOf(win), LAMP, { alpha: 0.75, seed: seed + i + j * 7, gran: 0, edge: 1.5 });
      } else {
        wash(g, pathOf(win), INK, { alpha: o.far ? 0.35 : 0.5, seed: seed + i + j * 7, gran: 0, edge: 0 });
      }
      inkPoly(g, win, { w: o.far ? 0.5 : 0.7, seed: seed + 40 + i + j * 9, overshoot: 1 });
      if (!o.far && ww > 5) inkLine(g, [[wx + ww / 2, wy], [wx + ww / 2, wy + wh]], { w: 0.5, seed: seed + i * 3 + j });
    }
  }
  if (!o.far && r() < 0.5) {
    const dx = x + w * (0.3 + r() * 0.4);
    const door: Pt[] = [[dx, base], [dx, base - 16], [dx + 9, base - 16], [dx + 9, base]];
    wash(g, pathOf(door), SEPIA, { alpha: 0.7, seed: seed + 50 });
    inkPoly(g, door, { w: 0.9, seed: seed + 51, open: true });
  }
}

function washingLine(g: CanvasRenderingContext2D, a: Pt, b: Pt, seed: number): void {
  const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 12];
  const pts: Pt[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * mid[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * mid[1] + t * t * b[1]]);
  }
  inkLine(g, pts, { w: 0.6, taper: 0.05, seed });
  const r = rng(seed);
  const cols = [RUST, SHEET, VERD, SHEET, '#7f8fa6'];
  for (let i = 0; i < 5; i++) {
    const p = pts[2 + i * 3];
    const w = 7 + r() * 5, h = 8 + r() * 8;
    const cloth: Pt[] = [[p[0] - w / 2, p[1]], [p[0] + w / 2, p[1] + 1], [p[0] + w / 2 - 1, p[1] + h], [p[0] - w / 2 + 1, p[1] + h - 2]];
    wash(g, pathOf(cloth), cols[i], { alpha: 0.75, seed: seed + i, gran: 0 });
    inkPoly(g, cloth, { w: 0.6, seed: seed + 10 + i });
  }
}

/** Rows of town houses between x0 and x1 on the baseline. */
function town(g: CanvasRenderingContext2D, x0: number, x1: number, base: number, seed: number, o: HouseOpts & { hMin: number; hMax: number; wMin: number; wMax: number }): Pt[] {
  const r = rng(seed);
  let x = x0;
  const tops: Pt[] = [];
  while (x < x1) {
    const w = o.wMin + r() * (o.wMax - o.wMin);
    const h = o.hMin + r() * (o.hMax - o.hMin);
    house(g, x, base + r() * 4, w, h, seed + Math.floor(x), o);
    tops.push([x + w / 2, base - h]);
    x += w - 2 + r() * 6;
  }
  return tops;
}

/** The leaning clock tower (static part). Drawn in tower-local coords: origin at the base centre. */
function towerBody(g: CanvasRenderingContext2D): void {
  const L = (pts: Pt[], w = 1.6, seed = 1, o: Record<string, number | string> = {}) => inkLine(g, pts, { w, seed, taper: 0.08, ...o });
  // stone base: -56..56, 0..-150
  const base: Pt[] = [[-60, 0], [-55, -150], [55, -150], [62, 0]];
  wash(g, pathOf(base), '#a89880', { alpha: 0.55, seed: 301 });
  const r = rng(302);
  for (let row = 0; row < 11; row++) {
    const y0 = -row * 13.6;
    let x = -58 + (row % 2) * 9 + r() * 4;
    while (x < 56) {
      const w = 14 + r() * 10;
      const stone: Pt[] = wobbly([[x, y0 - 1], [Math.min(x + w, 58), y0 - 1], [Math.min(x + w, 58), y0 - 13], [x, y0 - 13]], 1.2, 303 + row * 31 + Math.floor(x), 6);
      if (r() < 0.3) wash(g, pathOf(stone), r() < 0.5 ? SEPIA : '#7a7466', { alpha: 0.25, seed: row + x, gran: 0.3, edge: 0 });
      inkPoly(g, stone, { w: 0.6, seed: 305 + row * 17 + Math.floor(x), overshoot: 0.5, color: rgba(INK, 0.8) });
      x += w + 1;
    }
  }
  // arched door
  const door: Pt[] = [[-15, 0], [-15, -40]];
  for (let i = 0; i <= 10; i++) door.push([-15 + 15 - Math.cos((i / 10) * Math.PI) * 15, -40 - Math.sin((i / 10) * Math.PI) * 15]);
  door.push([15, 0]);
  wash(g, pathOf(door), '#6a4024', { alpha: 0.85, seed: 310 });
  shade(g, door, { angle: 1.3, spacing: 3.5, w: 0.5, seed: 311 });
  inkPoly(g, door, { w: 2, seed: 312, open: true });
  L([[0, -54], [0, 0]], 0.8, 313);
  g.fillStyle = INK;
  g.beginPath();
  g.arc(8, -22, 1.8, 0, 7);
  g.fill();
  // right side in hatched shadow
  shade(g, [[30, 0], [32, -150], [55, -150], [62, 0]], { angle: 0.9, spacing: 5, w: 0.6, alpha: 0.7, seed: 314 });
  shade(g, [[44, 0], [46, -150], [55, -150], [62, 0]], { angle: 2.1, spacing: 5, w: 0.5, alpha: 0.6, seed: 315 });
  L([[-60, 0], [-55, -150]], 2.6, 316);
  L([[62, 0], [55, -150]], 3, 317);
  // ledge
  const ledge: Pt[] = [[-64, -150], [62, -150], [60, -158], [-62, -158]];
  wash(g, pathOf(ledge), '#8a7a62', { alpha: 0.7, seed: 318 });
  inkPoly(g, ledge, { w: 1.4, seed: 319 });

  // timber-framed middle: -158 .. -300
  const mid: Pt[] = [[-56, -158], [-52, -300], [52, -300], [57, -158]];
  wash(g, pathOf(mid), '#e8d6a8', { alpha: 0.6, seed: 320 });
  // timbers
  const beam = (pts: Pt[], w = 6, seed = 330) => {
    const [a, b] = pts;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
    const q: Pt[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
    wash(g, pathOf(q), '#5a3a22', { alpha: 0.85, seed, gran: 0.1, edge: 1 });
    inkPoly(g, q, { w: 0.9, seed: seed + 1, overshoot: 1.5 });
  };
  beam([[-54, -162], [-51, -298]], 7, 331);
  beam([[54, -162], [51, -298]], 7, 333);
  beam([[-1, -162], [0, -298]], 6, 335);
  beam([[-54, -230], [54, -231]], 6, 337);
  beam([[-50, -232], [-4, -296]], 5, 339);
  beam([[4, -164], [50, -228]], 5, 341);
  // windows: left lit (Wren's candle), right dark with a cracked pane
  const lw: Pt[] = [[-42, -248], [-12, -248], [-12, -284], [-42, -284]];
  wash(g, pathOf(lw), LAMP, { alpha: 0.85, seed: 343, gran: 0.1 });
  inkPoly(g, lw, { w: 1.8, seed: 344 });
  L([[-27, -248], [-27, -284]], 1.1, 345);
  L([[-42, -266], [-12, -266]], 1.1, 346);
  const rw: Pt[] = [[14, -248], [42, -248], [42, -284], [14, -284]];
  wash(g, pathOf(rw), NIGHT, { alpha: 0.85, seed: 347, gran: 0.3 });
  inkPoly(g, rw, { w: 1.8, seed: 348 });
  L([[28, -248], [28, -284]], 1.1, 349);
  L([[14, -266], [42, -266]], 1.1, 350);
  L([[31, -270], [36, -276], [34, -282]], 0.6, 351);
  // lower window, small, dark
  const sw: Pt[] = [[-40, -178], [-20, -178], [-20, -210], [-40, -210]];
  wash(g, pathOf(sw), NIGHT, { alpha: 0.7, seed: 352 });
  inkPoly(g, sw, { w: 1.4, seed: 353 });
  shade(g, [[24, -158], [26, -300], [52, -300], [57, -158]], { angle: 0.95, spacing: 5.5, w: 0.6, alpha: 0.6, seed: 354 });
  L([[-56, -158], [-52, -300]], 2.4, 355);
  L([[57, -158], [52, -300]], 2.8, 356);
  // the bent stove pipe out of the right side
  const pipe: Pt[] = [[52, -270], [74, -272], [76, -310], [90, -328], [90, -350]];
  inkLine(g, pipe, { w: 5.5, taper: 0.02, wob: 0.4, seed: 357 });
  inkLine(g, pipe, { w: 3, taper: 0.02, wob: 0.4, seed: 357, color: '#6f6a60' });
  L([[85, -352], [95, -352]], 2.2, 358);

  // overhanging floor + clock stage: -300 .. -400
  const over: Pt[] = [[-64, -300], [64, -300], [62, -308], [-62, -308]];
  wash(g, pathOf(over), SEPIA, { alpha: 0.8, seed: 359 });
  inkPoly(g, over, { w: 1.5, seed: 360 });
  for (let x = -56; x < 60; x += 10) L([[x, -300], [x - 2, -294]], 1.4, 361 + x);
  const stage: Pt[] = [[-58, -308], [-56, -400], [56, -400], [58, -308]];
  wash(g, pathOf(stage), '#cdb88f', { alpha: 0.6, seed: 362 });
  // vertical boards
  for (let x = -50; x < 56; x += 9) L([[x, -309], [x + 1, -399]], 0.6, 363 + x, { color: rgba(INK, 0.5) });
  shade(g, [[30, -308], [30, -400], [56, -400], [58, -308]], { angle: 0.9, spacing: 4.5, w: 0.6, alpha: 0.65, seed: 364 });
  L([[-58, -308], [-56, -400]], 2.4, 365);
  L([[58, -308], [56, -400]], 2.8, 366);

  // roof: a steep crooked spire with a patched section
  const roof: Pt[] = [[-76, -396], [-4, -520], [8, -524], [74, -394]];
  wash(g, pathOf(roof), '#7a5a48', { alpha: 0.7, seed: 370 });
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const a: Pt = [-76 + (72) * t, -396 - 124 * t];
    const b: Pt = [74 - (66) * t, -394 - 130 * t];
    L([a, b], 0.7, 371 + i, { wob: 1.2, color: rgba(INK, 0.6) });
    for (let k = 0; k < 7; k++) {
      const u = (k + (i % 2) * 0.5) / 7;
      const p: Pt = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      L([p, [p[0] + 1, p[1] + 124 / 9]], 0.5, 380 + i * 7 + k, { color: rgba(INK, 0.5) });
    }
  }
  // patch: nailed boards of another colour
  const patch: Pt[] = [[-46, -440], [-20, -446], [-14, -418], [-42, -412]];
  wash(g, pathOf(patch), '#b08a5a', { alpha: 0.85, seed: 390 });
  inkPoly(g, patch, { w: 1.1, seed: 391 });
  for (const [x, y] of [[-43, -437], [-21, -442], [-17, -420], [-40, -415]] as Pt[]) {
    g.fillStyle = INK;
    g.beginPath();
    g.arc(x, y, 1.1, 0, 7);
    g.fill();
  }
  shade(g, [[8, -524], [74, -394], [40, -394], [2, -500]], { angle: 1.05, spacing: 4.5, w: 0.7, alpha: 0.75, seed: 392, cross: true });
  inkPoly(g, roof, { w: 2.2, seed: 393, open: true, overshoot: 5 });
  L([[-76, -396], [74, -394]], 1.8, 394);
  // dormer with the clock face (face is drawn on top, separately)
  const gable: Pt[] = [[-62, -318], [-62, -420], [0, -486], [62, -420], [62, -318]];
  wash(g, pathOf(gable), '#6a4a34', { alpha: 0.85, seed: 395 });
  shade(g, [[0, -486], [62, -420], [62, -318], [36, -318], [36, -450]], { angle: 1.1, spacing: 4, w: 0.6, alpha: 0.6, seed: 396 });
  inkPoly(g, gable, { w: 2, seed: 397, open: true, overshoot: 4 });
  // weathervane
  L([[2, -522], [2, -566]], 1.6, 398);
  const cock: Pt[] = [[-16, -560], [-6, -566], [4, -564], [10, -572], [14, -566], [22, -560], [10, -558], [-4, -556]];
  wash(g, pathOf(cock), VERD, { alpha: 0.7, seed: 399, gran: 0.2 });
  inkPoly(g, cock, { w: 1, seed: 400 });
  L([[-12, -546], [16, -546]], 1, 401);
  typeText(g, 'N', -2, -575, { size: 9, seed: 402 });
  g.fillStyle = INK;
  g.beginPath();
  g.arc(2, -522, 2.5, 0, 7);
  g.fill();
}

/** Things leaning against or sitting on the tower. */
function towerProps(g: CanvasRenderingContext2D): void {
  // ladder against the left side of the base
  const rails: Pt[][] = [[[-96, 2], [-62, -190]], [[-80, 4], [-48, -186]]];
  for (const [i, rail] of rails.entries()) inkLine(g, rail, { w: 2.2, taper: 0.05, seed: 410 + i });
  for (let k = 1; k < 12; k++) {
    const t = k / 12;
    const a: Pt = [-96 + 34 * t, 2 - 192 * t], b: Pt = [-80 + 32 * t, 4 - 190 * t];
    if (k === 7) inkLine(g, [a, [b[0] - 6, b[1] + 3]], { w: 1.3, seed: 420 + k });
    else inkLine(g, [a, b], { w: 1.3, seed: 420 + k });
  }
  // sign on a bracket: CLOCKS & REPAIRS
  inkLine(g, [[-56, -214], [-102, -214], [-56, -184]], { w: 1.6, seed: 430, taper: 0.05 });
  const sign: Pt[] = [[-112, -210], [-62, -208], [-64, -178], [-110, -180]];
  inkLine(g, [[-104, -214], [-106, -210]], { w: 0.8, seed: 431 });
  inkLine(g, [[-70, -214], [-68, -209]], { w: 0.8, seed: 432 });
  wash(g, pathOf(sign), '#c9a46a', { alpha: 0.85, seed: 433 });
  inkPoly(g, sign, { w: 1.3, seed: 434 });
  nibText(g, 'CLOCKS', -106, -194, { size: 11, nib: 1.8, track: 1, seed: 435, serif: false });
  typeText(g, '& repairs', -106, -184, { size: 7, seed: 436 });
  // the cat on the ledge, right side, tail hanging
  const cat: Pt[] = [[38, -158], [40, -172], [44, -178], [46, -186], [49, -180], [53, -180], [56, -187], [58, -178], [60, -170], [58, -158]];
  wash(g, pathOf(cat), INK, { alpha: 0.9, seed: 437, gran: 0, edge: 0 });
  inkPoly(g, cat, { w: 1, seed: 438 });
  inkLine(g, [[58, -160], [66, -156], [68, -146], [64, -136]], { w: 2, taper: 0.4, seed: 439 });
  g.fillStyle = LAMP;
  g.fillRect(47, -180, 2, 1.4);
  g.fillRect(53, -180, 2, 1.4);
  // thistles by the door
  for (const [x, s] of [[-34, 1], [30, 0.8], [40, 1.1]] as Pt[]) {
    inkLine(g, [[x, 0], [x + 2, -24 * s]], { w: 1, seed: 440 + x });
    inkLine(g, [[x + 1, -12 * s], [x - 6, -18 * s]], { w: 0.7, seed: 441 + x });
    const head = ellipsePath(x + 2, -28 * s, 4 * s, 5 * s);
    wash(g, head, '#7a5a8a', { alpha: 0.8, seed: 442 + x, gran: 0 });
    for (let i = 0; i < 6; i++) inkLine(g, [[x + 2, -31 * s], [x + 2 + (i - 2.5) * 2 * s, -38 * s]], { w: 0.6, seed: 443 + i + x });
    inkCircle(g, x + 2, -28 * s, 4 * s, { w: 0.7, seed: 444 + x, sy: 1.2 });
  }
}

/** Static title background: page, night wash, moon, town, tower. */
export function titleLayer(): HTMLCanvasElement {
  return cached(W, H, (g) => {
    g.drawImage(page(), 0, 0);
    // the night sky: one granulated midnight wash that stops raggedly before the page edge
    const sky = raggedRect(26, 24, 934, 470, 61, 18);
    wash(g, sky, NIGHT, { alpha: 0.5, seed: 62, gran: 0.12, edge: 4, dx: 0, dy: 0 });
    // second, darker pass at the top, blotchy
    const top = raggedRect(30, 26, 930, 220, 63, 40);
    wash(g, top, NIGHT, { alpha: 0.18, seed: 64, gran: 0.1, edge: 5, dx: 0, dy: 0 });
    // layered cloud banks, each a darker wash with a soft pooled lower edge
    const r = rng(65);
    for (let i = 0; i < 5; i++) {
      const y = 130 + i * 62 + r() * 20;
      const c: Pt[] = [[20, y + 40]];
      for (let x = 20; x <= 940; x += 24) c.push([x, y + Math.sin(x / (50 + i * 13) + i) * 12 + Math.sin(x / 23 + i * 3) * 5]);
      c.push([940, y + 60], [20, y + 60]);
      wash(g, pathOf(c), '#40556b', { alpha: 0.1 + i * 0.015, seed: 66 + i, gran: 0.15, edge: 5, dx: 0, dy: 0 });
    }
    // ground mist behind the near houses
    wash(g, raggedRect(20, 430, 940, 560, 69, 8), '#6f7f8f', { alpha: 0.28, seed: 70, gran: 0.2, edge: 3, dx: 0, dy: 0 });
    moon(g, 750, 98, 33, 67);
    // stars: tiny ink crosses
    for (let i = 0; i < 22; i++) {
      const x = 40 + r() * 880, y = 36 + r() * 200;
      if (Math.hypot(x - 750, y - 98) < 55) continue;
      if (x < 460 && y < 220) continue;
      inkLine(g, [[x - 2.5, y], [x + 2.5, y]], { w: 0.7, seed: 70 + i, wob: 0 });
      inkLine(g, [[x, y - 2.5], [x, y + 2.5]], { w: 0.7, seed: 90 + i, wob: 0 });
    }
    // far town and a church spire, in cold wash
    const spire: Pt[] = [[214, 420], [222, 300], [230, 420]];
    wash(g, pathOf(spire), '#4a5a6c', { alpha: 0.5, seed: 72 });
    inkPoly(g, spire, { w: 0.9, seed: 73, open: true });
    inkLine(g, [[222, 300], [222, 286]], { w: 0.8, seed: 74 });
    inkLine(g, [[217, 292], [227, 292]], { w: 0.8, seed: 75 });
    town(g, 20, 940, 446, 80, { wash: '#6f8196', alpha: 0.45, roof: '#4a5a6c', lit: 0.12, line: 0.8, far: true, hMin: 34, hMax: 76, wMin: 26, wMax: 46 });
    // near town, warmer
    const tops = town(g, 14, 500, 560, 81, { wash: '#a89478', alpha: 0.5, roof: '#6a4a3a', lit: 0.28, line: 1.3, hMin: 60, hMax: 112, wMin: 44, wMax: 74 });
    town(g, 700, 960, 560, 82, { wash: '#a89478', alpha: 0.5, roof: '#6a4a3a', lit: 0.28, line: 1.3, hMin: 60, hMax: 104, wMin: 44, wMax: 74 });
    if (tops.length > 3) washingLine(g, [tops[1][0] + 10, tops[1][1] + 26], [tops[2][0] - 4, tops[2][1] + 30], 83);
    // the tower
    g.save();
    g.translate(TOWER.cx, TOWER.base);
    g.rotate(TOWER.lean);
    towerBody(g);
    towerProps(g);
    clockFace(g, 0, -386, TOWER.clockR, { roman: true, rim: '#9a7a4a', seed: 502 });
    g.restore();
    // cobbles
    const cob = rng(84);
    for (let i = 0; i < 70; i++) {
      const x = 20 + cob() * 920, y = 562 + cob() * 22;
      inkCircle(g, x, y, 3 + cob() * 3, { w: 0.6, sy: 0.45, seed: 85 + i, color: rgba(INK, 0.6) });
    }
    inkLine(g, [[16, 560], [944, 558]], { w: 1.6, seed: 86, taper: 0.02 });
    // the page itself: a coffee ring and a stain near the corner
    coffeeRing(g, 880, 520, 34, 87);
    stain(g, 70, 40, 30, 88);
  });
}

/** The clock face and hands (two minutes to midnight), at its place on the leaning tower. */
export function titleClock(g: CanvasRenderingContext2D, minuteJitter: number): void {
  g.save();
  g.translate(TOWER.cx, TOWER.base);
  g.rotate(TOWER.lean);
  g.translate(0, -386);
  clockHands(g, 0, 0, TOWER.clockR, 11, 58 + minuteJitter, 501);
  g.restore();
}

/** The lit window's flicker: a candle pool on the paper. */
export function titleCandle(g: CanvasRenderingContext2D, t: number): void {
  g.save();
  g.translate(TOWER.cx, TOWER.base);
  g.rotate(TOWER.lean);
  const f = 0.5 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23);
  lampPool(g, -27, -266, 70, f * 0.5);
  // Wren's silhouette at the window, with her crooked topknot
  const w: Pt[] = [[-34, -248], [-33, -258], [-30, -264], [-30, -270], [-27, -274], [-24, -278], [-22, -276], [-23, -272], [-21, -268], [-21, -262], [-18, -256], [-17, -248]];
  g.fillStyle = rgba(INK, 0.85);
  g.fill(pathOf(w));
  g.restore();
}

/** Smoke curling from the bent stove pipe. */
export function smoke(g: CanvasRenderingContext2D, t: number): void {
  g.save();
  g.translate(TOWER.cx, TOWER.base);
  g.rotate(TOWER.lean);
  const pts: Pt[] = [];
  for (let i = 0; i < 18; i++) {
    const y = -356 - i * 7;
    pts.push([90 + Math.sin(i * 0.5 - t * 1.6) * (3 + i * 0.9) + i * 2.2, y]);
  }
  inkLine(g, pts, { w: 1, taper: 0.5, wob: 0.6, seed: 600, color: rgba(INK, 0.55) });
  g.restore();
}

/** The roof at the end: night over Lowmarsh, the weathervane, the town far below. */
export function wonLayer(): HTMLCanvasElement {
  return cached(W, H, (g) => {
    g.drawImage(page(), 0, 0);
    const sky = raggedRect(24, 22, 936, 560, 91, 16);
    wash(g, sky, NIGHT, { alpha: 0.48, seed: 92, gran: 0.12, edge: 4, dx: 0, dy: 0 });
    moon(g, 150, 110, 46, 93);
    const r = rng(94);
    for (let i = 0; i < 30; i++) {
      const x = 40 + r() * 880, y = 36 + r() * 260;
      if (Math.hypot(x - 150, y - 110) < 70) continue;
      inkLine(g, [[x - 2, y], [x + 2, y]], { w: 0.6, seed: 95 + i, wob: 0 });
      inkLine(g, [[x, y - 2], [x, y + 2]], { w: 0.6, seed: 135 + i, wob: 0 });
    }
    town(g, 20, 940, 470, 96, { wash: '#6f8196', alpha: 0.4, roof: '#4a5a6c', lit: 0.2, line: 0.7, far: true, hMin: 20, hMax: 50, wMin: 18, wMax: 34 });
    // the town hall with its green flag
    const hall: Pt[] = [[700, 470], [702, 380], [728, 380], [730, 470]];
    wash(g, pathOf(hall), '#8a8070', { alpha: 0.6, seed: 97 });
    inkPoly(g, hall, { w: 0.9, seed: 98, open: true });
    inkLine(g, [[715, 380], [715, 350]], { w: 0.8, seed: 99 });
    const flag: Pt[] = [[715, 350], [732, 354], [715, 360]];
    wash(g, pathOf(flag), VERD, { alpha: 0.9, seed: 100 });
    inkPoly(g, flag, { w: 0.7, seed: 101 });
    // the tower roof in the foreground, bottom-left
    const roof: Pt[] = [[-10, 600], [40, 470], [300, 452], [380, 600]];
    wash(g, pathOf(roof), '#7a5a48', { alpha: 0.78, seed: 102 });
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      inkLine(g, [[-10 + 50 * t, 600 - 130 * t], [380 - 80 * t, 600 - 148 * t]], { w: 0.8, seed: 103 + i, color: rgba(INK, 0.6), wob: 1.4 });
    }
    hatch(g, pathOf([[300, 452], [380, 600], [250, 600], [230, 470]]), [220, 450, 390, 600], { angle: 1.1, spacing: 5, w: 0.7, alpha: 0.7, seed: 111 });
    inkPoly(g, roof, { w: 2.4, seed: 112, open: true, overshoot: 5 });
    // weathervane, with an envelope tied on
    inkLine(g, [[168, 462], [170, 330]], { w: 2.4, seed: 113 });
    const cock: Pt[] = [[136, 336], [154, 326], [172, 330], [182, 316], [190, 326], [204, 336], [180, 340], [156, 342]];
    wash(g, pathOf(cock), VERD, { alpha: 0.75, seed: 114 });
    inkPoly(g, cock, { w: 1.4, seed: 115 });
    inkLine(g, [[140, 360], [200, 358]], { w: 1.4, seed: 116 });
    typeText(g, 'N', 202, 362, { size: 11, seed: 117 });
    typeText(g, 'S', 128, 364, { size: 11, seed: 118 });
  });
}

