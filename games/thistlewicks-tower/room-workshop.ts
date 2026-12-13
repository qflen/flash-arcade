import type { RoomDef, RoomState } from './types';
import { INK, LAMP, NIGHT, type Pt, RUST, SEPIA, SHEET, VERD, coffeeRing, ellipsePath, hatch, inkCircle, inkLine, inkPoly, pathOf, rectPts, rgba, rng, sprite, stain, wash } from './ink';
import { nibText, pencil, typeText } from './letters';
import { Persp, clockFace, clockHands, drawShell, gear, inked, lampPool, noteCard, rain, roomCanvas, shade } from './room-kit';

const TARGET_HOUR = 4;
const P = new Persp(262, 108, 712, 360, 487, 250, 2.15);

/** The stair door on the left wall, between these depths. */
const DOOR = { d0: 0.1, d1: 0.48, v0: 0.16 };
const doorPts = (): Pt[] => [P.left(DOOR.d0, DOOR.v0), P.left(DOOR.d1, DOOR.v0 - 0.02), P.left(DOOR.d1, 1), P.left(DOOR.d0, 1)];
const GRATE: Pt[] = [P.floor(0.56, 0.5), P.floor(0.82, 0.5), P.floor(0.84, 0.78), P.floor(0.54, 0.78)];
const CLOCK = { x0: 282, x1: 338, top: 124, base: 372, cx: 310, cy: 168, r: 21 };
const WIN = { x0: 560, y0: 132, x1: 690, y1: 262 };
const BENCH = { x0: 404, x1: 646, top: 300 };
const SHELF = [P.right(0.14, 0.28), P.right(0.62, 0.28), P.right(0.62, 0.62), P.right(0.14, 0.62)];

function bbox(pts: Pt[], pad = 0): { x: number; y: number; w: number; h: number } {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...xs) + pad - x), h: Math.round(Math.max(...ys) + pad - y) };
}

const L = (g: CanvasRenderingContext2D, pts: Pt[], w = 1.6, seed = 1, o: { taper?: number; color?: string; overshoot?: number } = {}) => inkLine(g, pts, { w, seed, taper: o.taper ?? 0.15, color: o.color, overshoot: o.overshoot });

let bg: HTMLCanvasElement | null = null;

function background(): HTMLCanvasElement {
  bg ??= roomCanvas(11, (g) => {
    drawShell(g, P, { back: '#b89a6a', side: '#a8895c', floor: SEPIA, ceil: '#8a6a48', walls: 'planks', seed: 12, wainscot: 0.3 });
    lampPool(g, 520, 170, 330, 0.42);

    // spider and web in the top-left corner
    {
      const c = P.ceil(0, 0.95);
      const cx = Math.max(26, c[0]), cy = 58;
      for (let i = 0; i < 6; i++) {
        const a = (i / 5) * (Math.PI / 2);
        L(g, [[cx, cy], [cx + Math.cos(a) * 78, cy + Math.sin(a) * 78]], 0.5, 20 + i, { color: rgba(INK, 0.6) });
      }
      for (let rr = 14; rr < 78; rr += 12) {
        const pts: Pt[] = [];
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * (Math.PI / 2);
          pts.push([cx + Math.cos(a) * rr * (1 - 0.07 * Math.sin(i * 3.1)), cy + Math.sin(a) * rr * (1 - 0.07 * Math.sin(i * 3.1))]);
        }
        L(g, pts, 0.5, 30 + rr, { color: rgba(INK, 0.6) });
      }
      L(g, [[cx + 40, cy + 26], [cx + 40, cy + 40]], 0.5, 40);
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(cx + 40, cy + 43, 3, 3.6, 0, 0, 7);
      g.fill();
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) L(g, [[cx + 40, cy + 42 + k * 1.5], [cx + 40 + s * 6, cy + 39 + k * 3], [cx + 40 + s * 8, cy + 44 + k * 3]], 0.5, 41 + k + s);
    }

    // the stair door on the left wall, and Odo's pencil height chart of Wren beside it
    {
      const d = doorPts();
      inked(g, d, '#5a3a22', { alpha: 0.8, seed: 50, w: 2.4 });
      shade(g, d, { angle: 1.45, spacing: 4.5, w: 0.6, alpha: 0.55, seed: 51 });
      const pin = (u: number, v: number): Pt => {
        const a = P.left(DOOR.d0 + (DOOR.d1 - DOOR.d0) * u, DOOR.v0 + (1 - DOOR.v0) * v);
        return a;
      };
      for (const v of [0.18, 0.8]) L(g, [pin(0.06, v), pin(0.94, v - 0.01)], 2.4, 52 + v * 10);
      for (const u of [0.33, 0.66]) L(g, [pin(u, 0.02), pin(u, 0.99)], 0.7, 54 + u * 10, { color: rgba(INK, 0.6) });
      const kh = pin(0.78, 0.55);
      wash(g, pathOf([[kh[0] - 5, kh[1] - 12], [kh[0] + 4, kh[1] - 13], [kh[0] + 4, kh[1] + 13], [kh[0] - 5, kh[1] + 14]]), '#c9a04a', { alpha: 0.85, seed: 56 });
      inkPoly(g, [[kh[0] - 5, kh[1] - 12], [kh[0] + 4, kh[1] - 13], [kh[0] + 4, kh[1] + 13], [kh[0] - 5, kh[1] + 14]], { w: 1, seed: 57 });
      g.fillStyle = INK;
      g.beginPath();
      g.arc(kh[0], kh[1] - 3, 2.4, 0, 7);
      g.fill();
      g.fillRect(kh[0] - 1, kh[1] - 2, 2.2, 8);
      const plate = pin(0.3, 0.1);
      typeText(g, 'STAIRS', plate[0] - 4, plate[1] + 4, { size: 9, seed: 58, color: '#e8dcc0' });
      // height chart
      const marks: Array<[number, string]> = [[0.5, 'W. 8'], [0.44, 'W. 9'], [0.39, 'W. 10'], [0.35, 'W. 11'], [0.31, 'W. 12!']];
      for (const [v, lab] of marks) {
        const a = P.left(0.56, v), b = P.left(0.64, v);
        pencil(g, [a, b], v * 100, 1);
        typeText(g, lab, b[0] - 34, b[1] - 3, { size: 8, seed: v * 99, color: '#5a5048' });
      }
      const t1 = P.left(0.75, 0.5);
      for (let i = 0; i < 6; i++) pencil(g, [[t1[0] + i * 4, t1[1]], [t1[0] + i * 4 + 1, t1[1] + 12]], 70 + i, 0.9);
      pencil(g, [[t1[0] - 2, t1[1] + 9], [t1[0] + 22, t1[1] + 3]], 77, 0.9);
    }

    // shop-hours board with a coffee ring
    {
      const x0 = 352, y0 = 152, x1 = 442, y1 = 224;
      const b: Pt[] = [[x0, y0], [x1, y0 + 2], [x1 - 1, y1], [x0 + 1, y1 - 1]];
      wash(g, pathOf(b), '#2e3a30', { alpha: 0.88, seed: 60, gran: 0.35 });
      inkPoly(g, b, { w: 2, seed: 61 });
      L(g, [[x0 + 18, y0 + 1], [397, y0 - 18], [x1 - 18, y0 + 2]], 0.9, 62);
      g.fillStyle = INK;
      g.beginPath();
      g.arc(397, y0 - 18, 2, 0, 7);
      g.fill();
      nibText(g, 'OPEN 9', x0 + 15, y0 + 30, { size: 17, nib: 2.4, track: 2, seed: 63, color: 'rgba(236,232,218,0.9)', serif: false });
      nibText(g, 'CLOSED 4', x0 + 8, y0 + 58, { size: 17, nib: 2.4, track: 2, seed: 64, color: 'rgba(236,232,218,0.9)', serif: false });
      coffeeRing(g, x0 + 70, y0 + 48, 13, 65);
    }

    // pegboard with tools, one missing and outlined in chalk
    {
      const x0 = 456, y0 = 142, x1 = 538, y1 = 244;
      wash(g, pathOf(rectPts(x0, y0, x1 - x0, y1 - y0)), '#b89868', { alpha: 0.6, seed: 70 });
      inkPoly(g, rectPts(x0, y0, x1 - x0, y1 - y0), { w: 1.4, seed: 71 });
      g.fillStyle = rgba(INK, 0.5);
      for (let y = y0 + 8; y < y1; y += 10) for (let x = x0 + 6; x < x1; x += 10) {
        g.beginPath();
        g.arc(x, y, 0.9, 0, 7);
        g.fill();
      }
      inked(g, [[x0 + 8, y0 + 14], [x0 + 30, y0 + 14], [x0 + 30, y0 + 62], [x0 + 8, y0 + 52]], '#9aa4ad', { alpha: 0.6, seed: 72, w: 1.1 });
      for (let k = 0; k < 8; k++) L(g, [[x0 + 8, y0 + 18 + k * 4.5], [x0 + 5, y0 + 20 + k * 4.5]], 0.6, 73 + k);
      L(g, [[x0 + 48, y0 + 14], [x0 + 48, y0 + 58]], 2.6, 81);
      inked(g, [[x0 + 39, y0 + 10], [x0 + 59, y0 + 10], [x0 + 59, y0 + 18], [x0 + 39, y0 + 18]], '#6f7a80', { alpha: 0.8, seed: 82, w: 1.1 });
      g.save();
      g.setLineDash([3, 3]);
      g.strokeStyle = 'rgba(240,236,220,0.8)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x0 + 14, y0 + 96);
      g.lineTo(x0 + 28, y0 + 72);
      g.lineTo(x0 + 32, y0 + 66);
      g.moveTo(x0 + 30, y0 + 96);
      g.lineTo(x0 + 22, y0 + 72);
      g.lineTo(x0 + 18, y0 + 66);
      g.stroke();
      g.restore();
      typeText(g, '?', x0 + 42, y0 + 90, { size: 14, seed: 83 });
      inkCircle(g, x0 + 68, y0 + 80, 8, { w: 1.2, seed: 84 });
      L(g, [[x0 + 68, y0 + 72], [x0 + 68, y0 + 64]], 0.8, 85);
    }

    // window: the town at night in cool wash, moon, bars outside (rain is animated)
    {
      const { x0, y0, x1, y1 } = WIN;
      const glass = pathOf(rectPts(x0, y0, x1 - x0, y1 - y0));
      wash(g, glass, NIGHT, { alpha: 0.75, seed: 90, gran: 0.45, dx: 0, dy: 0 });
      g.save();
      g.clip(glass);
      const r = rng(91);
      let x = x0 - 6;
      while (x < x1) {
        const w = 14 + r() * 16, h = 30 + r() * 50;
        const roof: Pt[] = [[x, y1], [x, y1 - h], [x + w / 2, y1 - h - 10 - r() * 8], [x + w, y1 - h], [x + w, y1]];
        wash(g, pathOf(roof), '#3a4656', { alpha: 0.75, seed: 92 + x, gran: 0.2, edge: 0 });
        inkPoly(g, roof, { w: 0.8, seed: 93 + x, open: true });
        for (let k = 0; k < 3; k++) if (r() < 0.4) {
          g.fillStyle = rgba(LAMP, 0.85);
          g.fillRect(x + 4 + r() * (w - 10), y1 - h + 10 + k * 14, 3, 4);
        }
        x += w + 1;
      }
      const m = ellipsePath(x1 - 34, y0 + 30, 15, 15);
      g.fillStyle = rgba(SHEET, 0.85);
      g.fill(m);
      inkCircle(g, x1 - 34, y0 + 30, 15, { w: 1, seed: 94 });
      g.restore();
      // bars outside
      for (let k = 1; k < 5; k++) L(g, [[x0 + k * 26, y0 + 2], [x0 + k * 26 + 1, y1 - 2]], 1.6, 95 + k, { color: rgba(INK, 0.7) });
      // frame
      const fr: Pt[] = rectPts(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
      inkPoly(g, fr, { w: 2.6, seed: 100, overshoot: 4 });
      inkPoly(g, rectPts(x0, y0, x1 - x0, y1 - y0), { w: 1.6, seed: 101 });
      L(g, [[(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]], 2.8, 102);
      L(g, [[x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]], 2.8, 103);
      L(g, [[x0 - 14, y1 + 10], [x1 + 14, y1 + 10]], 3.6, 104, { overshoot: 3 });
      // a jar on the sill with a clock upside down for repair
      inked(g, [[x0 + 6, y1 + 8], [x0 + 6, y1 - 6], [x0 + 18, y1 - 6], [x0 + 18, y1 + 8]], VERD, { alpha: 0.5, seed: 105, w: 1 });
      const ux = x1 - 22, uy = y1 - 6;
      clockFace(g, ux, uy, 11, { seed: 106, rim: SEPIA });
      clockHands(g, ux, uy, 11, 9, 25, 107);
      typeText(g, 'IIX', ux - 6, uy + 9, { size: 6, seed: 108 });
    }

    // grandfather clock body (face, hands and pendulum animate on top)
    {
      const { x0, x1, top, base, cx, cy, r } = CLOCK;
      const head: Pt[] = [[x0 - 2, top + 16], [cx, top - 2], [x1 + 2, top + 16], [x1 + 2, top + 72], [x0 - 2, top + 72]];
      const body: Pt[] = [[x0 + 6, top + 72], [x1 - 6, top + 72], [x1 - 4, base - 20], [x0 + 4, base - 20]];
      const foot: Pt[] = [[x0, base - 20], [x1, base - 20], [x1 + 2, base], [x0 - 2, base]];
      inked(g, body, '#6a4024', { alpha: 0.8, seed: 110, w: 2 });
      inked(g, foot, '#5a3420', { alpha: 0.85, seed: 111, w: 2 });
      inked(g, head, '#6a4024', { alpha: 0.85, seed: 112, w: 2.2 });
      shade(g, [[x1 - 18, top + 72], [x1 - 6, top + 72], [x1 - 4, base - 20], [x1 - 16, base - 20]], { angle: 1.25, spacing: 3.5, w: 0.6, seed: 113, cross: true });
      shade(g, [[x1 - 14, top + 16], [x1 + 2, top + 16], [x1 + 2, top + 72], [x1 - 14, top + 72]], { angle: 1.1, spacing: 4, w: 0.6, seed: 114 });
      // pendulum window
      const pw: Pt[] = [[cx - 12, top + 92], [cx + 12, top + 92], [cx + 12, base - 36], [cx - 12, base - 36]];
      wash(g, pathOf(pw), '#2a2420', { alpha: 0.8, seed: 115 });
      inkPoly(g, pw, { w: 1.2, seed: 116 });
      // cuckoo door above the face
      inkPoly(g, rectPts(cx - 7, top + 14, 14, 12), { w: 1, seed: 117 });
      clockFace(g, cx, cy, r, { seed: 118, rim: '#c9a04a' });
      typeText(g, 'OT', x1 - 22, base - 26, { size: 8, seed: 119, color: '#e8dcc0' });
      L(g, [[x0 - 4, base + 2], [x1 + 8, base + 2]], 1, 120, { color: rgba(INK, 0.5) });
    }

    // workbench with clutter
    {
      const { x0, x1, top } = BENCH;
      const tp: Pt[] = [[x0 - 10, top], [x1 + 10, top], [x1 + 22, top + 20], [x0 - 22, top + 20]];
      inked(g, tp, '#8a5a32', { alpha: 0.78, seed: 130, w: 2 });
      hatch(g, pathOf(tp), [x0 - 22, top, x1 + 22, top + 20], { angle: 0.04, spacing: 3.5, w: 0.5, alpha: 0.45, seed: 131 });
      const front: Pt[] = [[x0 - 22, top + 20], [x1 + 22, top + 20], [x1 + 22, top + 34], [x0 - 22, top + 34]];
      inked(g, front, '#6a4024', { alpha: 0.82, seed: 132, w: 1.6 });
      for (const lx of [x0 - 12, x1 + 12, x0 + 20, x1 - 20]) {
        const back = lx === x0 + 20 || lx === x1 - 20;
        const lp: Pt[] = [[lx - 5, top + 34], [lx + 5, top + 34], [lx + 6, top + (back ? 64 : 94)], [lx - 4, top + (back ? 64 : 94)]];
        inked(g, lp, '#5a3420', { alpha: back ? 0.6 : 0.85, seed: 133 + lx, w: 1.4, open: true });
      }
      L(g, [[x0 - 12, top + 76], [x1 + 12, top + 76]], 1.4, 134);
      typeText(g, 'O.T. 1871', x0 + 126, top + 30, { size: 9, seed: 135, color: '#e0cfa8' });
      L(g, [[x0 + 124, top + 32], [x0 + 176, top + 31]], 0.5, 136, { color: rgba('#e0cfa8', 0.8) });
      // vice
      inked(g, [[x0, top - 22], [x0 + 26, top - 22], [x0 + 26, top], [x0, top]], '#6f7a80', { alpha: 0.7, seed: 137, w: 1.6 });
      L(g, [[x0 + 13, top - 22], [x0 + 13, top - 34]], 2, 138);
      L(g, [[x0 + 1, top - 34], [x0 + 25, top - 34]], 2, 139);
      // gears scattered
      gear(g, x0 + 116, top + 4, 9, 140, 0.5);
      gear(g, x0 + 136, top + 6, 6, 141, 0.5, '#9aa4ad');
      gear(g, x0 + 192, top + 5, 7, 142, 0.5);
      // magnifier and oil can
      inkCircle(g, x0 + 160, top + 6, 7, { w: 1.3, seed: 143, sy: 0.55 });
      L(g, [[x0 + 166, top + 8], [x0 + 180, top + 14]], 2.2, 144);
      inked(g, [[x1 - 30, top + 2], [x1 - 28, top - 20], [x1 - 14, top - 20], [x1 - 12, top + 2]], VERD, { alpha: 0.65, seed: 145, w: 1.3 });
      L(g, [[x1 - 21, top - 20], [x1 - 2, top - 36]], 1.3, 146);
      // a dismantled cuckoo clock that the note leans against
      const cu: Pt[] = [[x0 + 50, top + 2], [x0 + 50, top - 42], [x0 + 72, top - 60], [x0 + 94, top - 42], [x0 + 94, top + 2]];
      inked(g, cu, '#7a4a2a', { alpha: 0.7, seed: 147, w: 1.7 });
      inkCircle(g, x0 + 72, top - 28, 9, { w: 1.1, seed: 148 });
      L(g, [[x0 + 72, top - 28], [x0 + 72, top - 34]], 0.8, 149);
      stain(g, x0 + 90, top + 10, 14, 150, '#5a3a22', 0.12);
    }

    // shelves on the right wall with clocks that disagree
    {
      for (const v of [0.34, 0.6]) {
        const a = P.right(0.12, v), b = P.right(0.66, v);
        L(g, [a, b], 3.4, 160 + v * 10);
        L(g, [[a[0], a[1] + 5], [b[0], b[1] + 7]], 1, 161 + v * 10);
        for (const d of [0.2, 0.58]) {
          const p = P.right(d, v);
          L(g, [[p[0], p[1] + 2], [p[0] - 6, p[1] + 14]], 1, 162 + d * 10 + v);
        }
      }
      const spots: Array<[number, number, number, number, number]> = [[0.2, 0.34, 11, 1, 10], [0.33, 0.34, 9, 7, 40], [0.46, 0.34, 13, 12, 5], [0.58, 0.34, 8, 3, 20], [0.24, 0.6, 14, 6, 30], [0.42, 0.6, 10, 2, 50], [0.56, 0.6, 12, 9, 15]];
      spots.forEach(([d, v, rr, h, m], i) => {
        const [x, y] = P.right(d, v);
        const s = P.scale(d) * 0.8;
        const cy = y - rr * s - 3;
        const cs: Pt[] = [[x - rr * s - 3, y], [x - rr * s - 3, cy - 2], [x, cy - rr * s - 6], [x + rr * s + 3, cy - 2], [x + rr * s + 3, y]];
        if (i % 2 === 0) inked(g, cs, i % 4 === 0 ? '#7a4a2a' : '#c9a04a', { alpha: 0.7, seed: 170 + i, w: 1.2 });
        clockFace(g, x, cy, rr * s, { seed: 180 + i, rim: i % 2 ? '#c9a04a' : undefined });
        clockHands(g, x, cy, rr * s, h, m, 190 + i);
      });
    }

    // broom leaning on the right wall, a stool with a pocket watch, the mouse hole
    {
      const top = P.right(0.66, 0.16), bot = P.floor(1.06, 0.62);
      L(g, [top, [bot[0], bot[1] - 40]], 2.6, 200);
      const br: Pt[] = [[bot[0] - 14, bot[1] - 42], [bot[0] + 12, bot[1] - 38], [bot[0] + 8, bot[1] + 4], [bot[0] - 26, bot[1] - 4]];
      wash(g, pathOf(br), '#b89848', { alpha: 0.7, seed: 201 });
      for (let i = 0; i < 9; i++) L(g, [[bot[0] - 12 + i * 2.6, bot[1] - 40], [bot[0] - 24 + i * 3.8, bot[1] - 2]], 0.7, 202 + i);
      inkPoly(g, br, { w: 1.3, seed: 212, open: true });
      const s = P.floor(0.94, 0.42);
      const sx = s[0] - 40, sy = s[1];
      const seat: Pt[] = [[sx - 24, sy - 40], [sx + 24, sy - 40], [sx + 28, sy - 31], [sx - 28, sy - 31]];
      inked(g, seat, '#8a5a32', { alpha: 0.75, seed: 213, w: 1.5 });
      L(g, [[sx - 22, sy - 31], [sx - 30, sy + 10]], 2.2, 214);
      L(g, [[sx + 22, sy - 31], [sx + 30, sy + 10]], 2.6, 215);
      L(g, [[sx - 6, sy - 31], [sx - 8, sy + 4]], 1.8, 216);
      L(g, [[sx - 26, sy - 6], [sx + 26, sy - 6]], 1.2, 217);
      wash(g, ellipsePath(sx + 4, sy - 45, 6, 3.4), '#c9a04a', { alpha: 0.85, seed: 218, gran: 0 });
      inkCircle(g, sx + 4, sy - 45, 6.5, { w: 1.1, seed: 219, sy: 0.55 });
      L(g, [[sx + 10, sy - 45], [sx + 20, sy - 38], [sx + 16, sy - 30]], 0.6, 220);
      const mh = P.back(0.88, 1);
      const hole = new Path2D();
      hole.moveTo(mh[0] - 11, mh[1]);
      hole.quadraticCurveTo(mh[0], mh[1] - 22, mh[0] + 11, mh[1]);
      hole.closePath();
      g.fillStyle = rgba(INK, 0.88);
      g.fill(hole);
    }

    // drain grate in the floor
    {
      wash(g, pathOf(GRATE), '#2a2420', { alpha: 0.85, seed: 230 });
      for (let i = 1; i < 8; i++) {
        const u = 0.56 + (0.26 * i) / 8, u2 = 0.54 + (0.3 * i) / 8;
        L(g, [P.floor(u, 0.5), P.floor(u2, 0.78)], 2.2, 231 + i, { color: '#4a4440' });
      }
      inkPoly(g, GRATE, { w: 2.6, seed: 240 });
    }

    // one loose floorboard, lifted at its far end
    {
      const u0 = -0.6 + (4 / 14) * 2.2, u1 = -0.6 + (5 / 14) * 2.2;
      const b: Pt[] = [P.floor(u0, 0.56), P.floor(u1, 0.56), P.floor(u1, 0.8), P.floor(u0, 0.8)];
      const lifted: Pt[] = [[b[0][0], b[0][1] - 5], [b[1][0], b[1][1] - 6], b[2], b[3]];
      wash(g, pathOf([b[0], b[1], [b[1][0], b[1][1] - 6], [b[0][0], b[0][1] - 5]]), INK, { alpha: 0.9, seed: 245, gran: 0, edge: 0 });
      wash(g, pathOf(lifted), '#a87a4a', { alpha: 0.5, seed: 246 });
      inkPoly(g, lifted, { w: 1.4, seed: 247 });
      L(g, [b[0], [b[0][0], b[0][1] - 5]], 1.2, 248);
      L(g, [b[1], [b[1][0], b[1][1] - 6]], 1.2, 249);
    }

    // pencil construction lines left under the bench, as an illustrator would
    pencil(g, [[BENCH.x0 - 30, BENCH.top + 108], [BENCH.x1 + 40, BENCH.top + 106]], 250, 0.7);
    pencil(g, [[P.vx - 4, P.vy], [P.vx + 4, P.vy]], 251, 0.7);
    pencil(g, [[P.vx, P.vy - 4], [P.vx, P.vy + 4]], 252, 0.7);
  });
  return bg;
}

function hourOf(s: RoomState): number {
  return s.nums.hour[0];
}

function cuckoo(g: CanvasRenderingContext2D, x: number, y: number, out: number, s: number, t: number): void {
  if (out <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.translate(0, -out * 10);
  g.rotate(Math.sin(t * 10) * 0.12 * out);
  const bird: Pt[] = [[-9, 2], [-6, -6], [2, -8], [8, -4], [14, -3], [8, 0], [6, 6], [-4, 7]];
  wash(g, pathOf(bird), RUST, { alpha: 0.8, seed: 300, gran: 0, edge: 0 });
  inkPoly(g, bird, { w: 1.3, seed: 301, overshoot: 0.5 });
  g.fillStyle = INK;
  g.beginPath();
  g.arc(3, -4, 1.2, 0, 7);
  g.fill();
  g.restore();
}

/** Clickable rectangles, from the drawing. */
const R = {
  window: bbox([[WIN.x0, WIN.y0], [WIN.x1, WIN.y1]], 10),
  shelf: bbox(SHELF, 4),
  board: { x: 350, y: 132, w: 94, h: 94 },
  clock: { x: CLOCK.x0 - 4, y: CLOCK.top - 6, w: CLOCK.x1 - CLOCK.x0 + 8, h: CLOCK.base - CLOCK.top + 10 },
  bench: { x: BENCH.x0 - 24, y: BENCH.top - 64, w: BENCH.x1 - BENCH.x0 + 48, h: 160 },
  note: { x: BENCH.x0 + 94, y: BENCH.top - 46, w: 62, h: 52 },
  spool: { x: BENCH.x1 - 74, y: BENCH.top - 36, w: 40, h: 42 },
  grate: bbox(GRATE, 6),
  door: bbox(doorPts(), 2),
};

export const workshop: RoomDef = {
  id: 'workshop',
  name: 'The Workshop',
  intro:
    'Midnight in the town of Lowmarsh. You are Wren Ashby, apprentice to the old clockmaker Odo Thistlewick.\n\n' +
    'His message said to come at once. But the shop is dark, the master is nowhere, and as you stepped inside you heard the street door bolt behind you, from the outside.\n\n' +
    'The only other way is the stair door, up into the tower.',
  outro: 'The iron key turns with a satisfying clunk. A narrow stair spirals up into the dark, and somewhere above you, a clock is ticking.',
  views: {
    main: [
      { id: 'window', ...R.window, label: 'Rain-streaked window' },
      { id: 'shelf', ...R.shelf, label: 'Shelf of little clocks' },
      { id: 'board', ...R.board, label: 'Shop-hours board' },
      { id: 'clock', ...R.clock, label: 'Grandfather clock' },
      { id: 'bench', ...R.bench, label: 'Workbench' },
      { id: 'note', ...R.note, label: 'Note from the master' },
      { id: 'spool', ...R.spool, label: 'Spool of thread', when: (s) => !s.flags.spool },
      { id: 'grate', ...R.grate, label: 'Floor grate' },
      { id: 'door', ...R.door, label: 'Stair door' },
    ],
    clockface: [
      { id: 'hour-down', x: 182, y: 176, w: 120, h: 120, label: 'Turn the hour hand back' },
      { id: 'hour-up', x: 658, y: 176, w: 120, h: 120, label: 'Turn the hour hand forward' },
      { id: 'face', x: 352, y: 112, w: 256, h: 256, label: 'Clock face' },
    ],
  },
  initial: () => ({ flags: {}, nums: { hour: [10] } }),
  interact(a, id, item) {
    const s = a.s;
    switch (id) {
      case 'window':
        if (item) return false;
        a.say('Rain, and iron bars beyond the glass. The street door is bolted from outside. The only way on is up the tower stairs.');
        return true;
      case 'shelf':
        if (item) return false;
        a.say('Little clocks the master is mending, every one stopped at a different time. Only the big one looks like it means something.');
        return true;
      case 'board':
        if (item) return false;
        a.say('The shop-hours board, in the master\'s chalk: "THISTLEWICK, clocks mended. Open at 9 o\'clock, closed at 4."');
        return true;
      case 'note':
        if (item) return false;
        a.solve('note');
        a.say('"Wren, set the old clock to the hour I close up shop and she\'ll hand you what you need. Then go fishing. Yours, O.T."');
        return true;
      case 'bench':
        if (item) return false;
        a.say('Gears, springs, tweezers and a vise. The master\'s workbench, tidy as ever.');
        return true;
      case 'spool':
        a.give('spool');
        a.solve('spool');
        a.say('A spool of strong waxed thread. It could hold a fair bit of weight.');
        return true;
      case 'clock':
        if (item) return false;
        a.goto('clockface');
        a.say(s.flags.cuckoo ? 'The old clock rests at four o\'clock. The cuckoo looks rather pleased with itself.' : 'The glass is open and the hands turn freely. The master\'s note said to set the hour.');
        return true;
      case 'face':
      case 'hour-up':
      case 'hour-down': {
        if (item) return false;
        if (s.flags.cuckoo) {
          a.say('Better leave it at four. The cuckoo has done its job.');
          return true;
        }
        const h = hourOf(s);
        s.nums.hour[0] = id === 'hour-down' ? (h + 10) % 12 + 1 : (h % 12) + 1;
        if (hourOf(s) === TARGET_HOUR) {
          a.solve('cuckoo');
          a.sfx('cuckoo');
          a.give('magnet');
          a.say('Cuckoo! Cuckoo! Cuckoo! Cuckoo! A wooden bird pops out at four o\'clock and drops a horseshoe magnet into your hand.');
        } else {
          a.sfx('tick');
          a.say(`The hour hand clicks round to ${hourOf(s)} o'clock. Nothing happens.`);
        }
        return true;
      }
      case 'grate':
        if (item === 'magnet-string') {
          a.remove('magnet-string');
          a.give('iron-key');
          a.solve('key');
          a.say('You lower the magnet through the bars... clack! Up comes a heavy iron key, dripping.');
          return true;
        }
        if (item === 'magnet') {
          a.say('The magnet would grab it, but my arm isn\'t nearly long enough. If only I could lower it on something.');
          return true;
        }
        if (item === 'spool') {
          a.say('Thread alone won\'t pick anything up. It needs something sticky... or magnetic, on the end.');
          return true;
        }
        if (item) return false;
        a.say(s.flags.key ? 'Just the old drain now. Nothing else glints down there.' : 'A floor grate over the old drain. Something iron glints far below, well out of reach of my fingers.');
        return true;
      case 'door':
        if (item === 'iron-key') {
          a.remove('iron-key');
          a.solve('door');
          a.sfx('unlock');
          a.complete();
          return true;
        }
        if (item) return false;
        a.say('The door to the tower stairs. Locked, with a big old-fashioned keyhole. An iron key, I\'d bet.');
        return true;
    }
    return false;
  },
  hints: [
    { done: (s) => !!s.flags.note || !!s.flags.cuckoo, text: 'Read the master\'s note on the workbench.' },
    { done: (s) => !!s.flags.cuckoo, text: 'The note says to set the grandfather clock to the hour the shop closes. The board by the window says when that is: 4 o\'clock.' },
    { done: (s) => !!s.flags.spool, text: 'Pick up the spool of thread on the right of the workbench.' },
    { done: (s) => !!s.flags.key || s.inv.includes('magnet-string'), text: 'Select the magnet, then click the thread in your inventory to tie them together.' },
    { done: (s) => !!s.flags.key, text: 'Use the magnet on a string on the floor grate to fish out what glints down there.' },
    { done: () => false, text: 'Use the iron key on the stair door.' },
  ],
  draw(g, s, t) {
    g.drawImage(background(), 0, 0);
    const glass = pathOf(rectPts(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0));
    rain(g, glass, WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, t, 9, 34);
    // grandfather clock: hands, cuckoo, pendulum
    const { cx, cy, r, top, base } = CLOCK;
    clockHands(g, cx, cy, r, hourOf(s), 0, 7);
    const out = s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) * (0.8 + 0.2 * Math.sin(t * 3)) : 0;
    cuckoo(g, cx, top + 24, out, 0.9, t);
    const swing = s.flags.cuckoo ? Math.sin(t * 2.6) * 0.16 : Math.sin(t * 1.3) * 0.03;
    g.save();
    g.beginPath();
    g.rect(cx - 12, top + 92, 24, base - 36 - top - 92);
    g.clip();
    g.translate(cx, top + 90);
    g.rotate(swing);
    inkLine(g, [[0, 0], [0, 118]], { w: 1.4, taper: 0.05, wob: 0, seed: 8, color: '#2f4a40' });
    wash(g, ellipsePath(0, 128, 8, 8), '#c9a04a', { alpha: 0.9, seed: 9, gran: 0, edge: 0 });
    inkCircle(g, 0, 128, 8, { w: 1.2, seed: 10 });
    g.restore();
    // the propped note and the spool on the bench
    sprite(g, 'ws-note', 0, 0, [R.note.x - 6, R.note.y - 6, R.note.w + 12, R.note.h + 12], (c) => {
      noteCard(c, R.note.x + 8, R.note.y + 6, 46, 40, 0.08, 310);
      typeText(c, 'Wren -', R.note.x + 13, R.note.y + 22, { size: 8, seed: 311 });
      typeText(c, 'the old', R.note.x + 13, R.note.y + 31, { size: 7, seed: 312 });
      typeText(c, 'clock..', R.note.x + 13, R.note.y + 39, { size: 7, seed: 313 });
    });
    if (!s.flags.spool) {
      sprite(g, 'ws-spool', 0, 0, [R.spool.x, R.spool.y, R.spool.w, R.spool.h + 4], (c) => {
        const x = R.spool.x + 20, y = R.spool.y + 24;
        const sp: Pt[] = [[x - 8, y - 11], [x + 8, y - 11], [x + 8, y + 11], [x - 8, y + 11]];
        wash(c, pathOf(sp), '#5f7fa8', { alpha: 0.8, seed: 320 });
        for (let k = -10; k < 11; k += 3) inkLine(c, [[x - 8, y + k], [x + 8, y + k + 1]], { w: 0.5, seed: 321 + k, color: rgba(INK, 0.6) });
        inkPoly(c, [[x - 12, y - 14], [x + 12, y - 14], [x + 12, y - 11], [x - 12, y - 11]], { w: 1.2, seed: 330 });
        inkPoly(c, [[x - 12, y + 11], [x + 12, y + 11], [x + 12, y + 14], [x - 12, y + 14]], { w: 1.2, seed: 331 });
        inkLine(c, [[x + 8, y + 2], [x + 16, y + 8], [x + 13, y + 14]], { w: 0.7, seed: 332 });
      });
    }
    // glint in the drain
    if (!s.flags.key) {
      const a = Math.max(0, Math.sin(t * 2.2));
      if (a > 0.1) {
        const [gx, gy] = P.floor(0.7, 0.64);
        g.fillStyle = rgba('#fff3c0', a);
        g.beginPath();
        g.arc(gx, gy, 2, 0, 7);
        g.fill();
        inkLine(g, [[gx - 7 * a, gy], [gx + 7 * a, gy]], { w: 0.8, wob: 0, seed: 340, color: rgba('#fff3c0', a) });
        inkLine(g, [[gx, gy - 7 * a], [gx, gy + 7 * a]], { w: 0.8, wob: 0, seed: 341, color: rgba('#fff3c0', a) });
      }
    }
    // hanging oil lamp
    const lx = 600;
    inkLine(g, [[lx, P.ceil(0.7, 0.3)[1]], [lx, 104]], { w: 1, wob: 0.3, seed: 350 });
    sprite(g, 'ws-lamp', lx, 104, [-16, -4, 32, 40], (c) => {
      const lp: Pt[] = [[-9, 0], [9, 0], [13, 20], [-13, 20]];
      wash(c, pathOf(lp), LAMP, { alpha: 0.85, seed: 351, gran: 0 });
      inkPoly(c, lp, { w: 1.4, seed: 352 });
      inkCircle(c, 0, 24, 5, { w: 1.1, seed: 353 });
    });
  },
  drawCloseup(g, s, t) {
    if (s.view !== 'clockface') return;
    const cx = 480, cy = 240, r = 116;
    sprite(g, 'ws-face', 0, 0, [150, 50, 660, 400], (c) => {
      // carved hood with the cuckoo's door
      const hood: Pt[] = [[cx - 150, cy - 60], [cx - 150, cy - 100], [cx, cy - 176], [cx + 150, cy - 100], [cx + 150, cy - 60]];
      inked(c, hood, '#6a4024', { alpha: 0.75, seed: 360, w: 2.4 });
      shade(c, [[cx, cy - 176], [cx + 150, cy - 100], [cx + 150, cy - 60], [cx + 90, cy - 60], [cx + 90, cy - 130]], { angle: 1.1, spacing: 4, w: 0.6, seed: 361 });
      inked(c, rectPts(cx - 16, cy - 150, 32, 26), '#3a2414', { alpha: 0.9, seed: 362, w: 1.4 });
      clockFace(c, cx, cy, r, { roman: true, rim: '#c9a04a', seed: 363 });
      inkCircle(c, cx, cy, r * 1.28, { w: 2.6, seed: 364 });
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        const [x, y] = [cx + Math.cos(a) * r * 1.22, cy + Math.sin(a) * r * 1.22];
        inkCircle(c, x, y, 4, { w: 1, seed: 365 + i });
      }
      // the two winding keys, drawn as big curved arrows
      for (const [x, dir, label] of [[242, -1, 'back'], [718, 1, 'forward']] as Array<[number, number, string]>) {
        const pts: Pt[] = [];
        for (let i = 0; i <= 20; i++) {
          const a = -2.6 + (i / 20) * 4.2;
          pts.push([x + Math.cos(a) * 38 * dir, cy + Math.sin(a) * 38]);
        }
        inkLine(c, pts, { w: 5, taper: 0.3, seed: 370 + x });
        const e = pts[pts.length - 1], f = pts[pts.length - 3];
        const dx = e[0] - f[0], dy = e[1] - f[1];
        const l = Math.hypot(dx, dy) || 1;
        const ux = dx / l, uy = dy / l;
        const head: Pt[] = [[e[0] + ux * 14, e[1] + uy * 14], [e[0] - uy * 11, e[1] + ux * 11], [e[0] + uy * 11, e[1] - ux * 11]];
        wash(c, pathOf(head), INK, { alpha: 0.95, seed: 372 + x, gran: 0, edge: 0 });
        inkPoly(c, head, { w: 1.2, seed: 373 + x });
        typeText(c, label, x, cy + 74, { size: 16, seed: 374 + x, align: 'center' });
      }
    });
    clockHands(g, cx, cy, r, hourOf(s), 0, 380);
    const out = s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) : 0;
    cuckoo(g, cx, cy - 128, out, 2.4, t);
    typeText(g, s.flags.cuckoo ? 'four o\'clock. cuckoo!' : 'set the hour', cx, 408, { size: 16, seed: 390, align: 'center', color: s.flags.cuckoo ? RUST : INK });
  },
};
