import { INK, cached, page, type Pt, SEPIA, SHEET, VERD, ellipsePath, hatch, inkCircle, inkLine, inkPoly, pathOf, rgba, rng, wash, type HatchOpts, type InkOpts } from './ink';
import { nibText, nibWidth } from './letters';

/** The room picture sits on the page inside this plate (screen px). */
export const PLATE = { x: 22, y: 54, w: 916, h: 414 };

/**
 * One-point perspective box. The back wall is the rectangle B; every other plane is found by scaling
 * B about the vanishing point V by f = 1 + (k - 1) * depth (depth 0 = back wall, 1 = picture plane).
 */
export class Persp {
  constructor(
    readonly x0: number,
    readonly y0: number,
    readonly x1: number,
    readonly y1: number,
    readonly vx: number,
    readonly vy: number,
    readonly k = 2.1,
  ) {}
  private f(d: number): number {
    return 1 + (this.k - 1) * d;
  }
  /** Back wall point, u across and v down (0..1). */
  back(u: number, v: number): Pt {
    return [this.x0 + (this.x1 - this.x0) * u, this.y0 + (this.y1 - this.y0) * v];
  }
  private sc(p: Pt, d: number): Pt {
    const f = this.f(d);
    return [this.vx + (p[0] - this.vx) * f, this.vy + (p[1] - this.vy) * f];
  }
  left(d: number, v: number): Pt {
    return this.sc([this.x0, this.y0 + (this.y1 - this.y0) * v], d);
  }
  right(d: number, v: number): Pt {
    return this.sc([this.x1, this.y0 + (this.y1 - this.y0) * v], d);
  }
  floor(u: number, d: number): Pt {
    return this.sc([this.x0 + (this.x1 - this.x0) * u, this.y1], d);
  }
  ceil(u: number, d: number): Pt {
    return this.sc([this.x0 + (this.x1 - this.x0) * u, this.y0], d);
  }
  /** A point in the room: u across the back wall, v down it, at depth d. */
  at(u: number, v: number, d: number): Pt {
    return this.sc(this.back(u, v), d);
  }
  /** Scale factor at depth d (things nearer are bigger). */
  scale(d: number): number {
    return this.f(d);
  }
}

export interface ShellStyle {
  back: string;
  side: string;
  floor: string;
  ceil: string;
  /** 'planks' (vertical boards), 'plaster' (cracked plaster) or 'paper' (striped wallpaper). */
  walls: 'planks' | 'plaster' | 'paper' | 'stone';
  seed: number;
  /** Height of the wainscot (fraction of the wall from the floor), 0 for none. */
  wainscot?: number;
  beams?: boolean;
}

function quad(a: Pt, b: Pt, c: Pt, d: Pt): Path2D {
  return pathOf([a, b, c, d]);
}

/** Walls, ceiling and floorboards of a room, washed and hatched, with the corner lines inked. */
export function drawShell(g: CanvasRenderingContext2D, P: Persp, st: ShellStyle): void {
  const r = rng(st.seed);
  const backP = quad(P.back(0, 0), P.back(1, 0), P.back(1, 1), P.back(0, 1));
  const leftP = quad(P.left(1, 0), P.left(0, 0), P.left(0, 1), P.left(1, 1));
  const rightP = quad(P.right(0, 0), P.right(1, 0), P.right(1, 1), P.right(0, 1));
  const floorP = quad(P.floor(0, 0), P.floor(1, 0), P.floor(1, 1), P.floor(0, 1));
  const ceilP = quad(P.ceil(0, 1), P.ceil(1, 1), P.ceil(1, 0), P.ceil(0, 0));
  wash(g, ceilP, st.ceil, { alpha: 0.55, seed: st.seed + 1, dx: 0, dy: 0 });
  wash(g, backP, st.back, { alpha: 0.42, seed: st.seed + 2, dx: 0, dy: 0 });
  wash(g, leftP, st.side, { alpha: 0.5, seed: st.seed + 3, dx: 0, dy: 0 });
  wash(g, rightP, st.side, { alpha: 0.46, seed: st.seed + 4, dx: 0, dy: 0 });
  wash(g, floorP, st.floor, { alpha: 0.55, seed: st.seed + 5, dx: 0, dy: 0 });
  const L = (pts: Pt[], o: InkOpts = {}) => inkLine(g, pts, { seed: Math.floor(r() * 1e6), ...o });

  // wall surface
  const wallLines = (wall: 'back' | 'left' | 'right') => {
    if (st.walls === 'planks') {
      if (wall === 'back') {
        for (let u = 0.035; u < 1; u += 0.045 + r() * 0.02) L([P.back(u, 0.01), P.back(u + (r() - 0.5) * 0.004, 0.99)], { w: 0.7, taper: 0.1, color: rgba(INK, 0.55) });
      } else {
        const side = wall === 'left' ? P.left.bind(P) : P.right.bind(P);
        for (let d = 0.04; d < 1; d += 0.035 + d * 0.06 + r() * 0.015) L([side(d, 0), side(d, 1)], { w: 0.8 + d, taper: 0.08, color: rgba(INK, 0.55) });
      }
    } else if (st.walls === 'paper') {
      if (wall === 'back') {
        for (let u = 0.02; u < 1; u += 0.06) {
          L([P.back(u, 0.01), P.back(u, 0.99)], { w: 0.5, taper: 0.1, color: rgba(INK, 0.28), wob: 0.4 });
          L([P.back(u + 0.012, 0.01), P.back(u + 0.012, 0.99)], { w: 0.4, taper: 0.1, color: rgba(INK, 0.2), wob: 0.4 });
        }
        for (let u = 0.05; u < 1; u += 0.06) for (let v = 0.08; v < 0.95; v += 0.12) {
          const [x, y] = P.back(u, v + ((u * 10) % 2 ? 0.06 : 0));
          L([[x - 2, y], [x, y - 3], [x + 2, y], [x, y + 3], [x - 2, y]], { w: 0.6, taper: 0.1, color: rgba(INK, 0.35), wob: 0.2 });
        }
      } else {
        const side = wall === 'left' ? P.left.bind(P) : P.right.bind(P);
        for (let d = 0.05; d < 1; d += 0.05 + d * 0.05) L([side(d, 0), side(d, 1)], { w: 0.5 + d * 0.6, taper: 0.1, color: rgba(INK, 0.25), wob: 0.4 });
      }
    } else if (st.walls === 'stone') {
      const rows = 9;
      if (wall === 'back') {
        for (let i = 1; i < rows; i++) {
          const v = i / rows + (r() - 0.5) * 0.01;
          L([P.back(0, v), P.back(1, v)], { w: 0.7, taper: 0.05, color: rgba(INK, 0.45), wob: 1.2 });
          for (let u = (i % 2) * 0.05 + 0.03; u < 1; u += 0.08 + r() * 0.04) L([P.back(u, v), P.back(u + (r() - 0.5) * 0.01, v - 1 / rows)], { w: 0.7, taper: 0.1, color: rgba(INK, 0.45) });
        }
      } else {
        const side = wall === 'left' ? P.left.bind(P) : P.right.bind(P);
        for (let i = 1; i < rows; i++) {
          const v = i / rows;
          L([side(0, v), side(1, v)], { w: 0.9, taper: 0.05, color: rgba(INK, 0.45), wob: 1.4 });
          for (let d = (i % 2) * 0.05 + 0.04; d < 1; d += 0.09 + d * 0.08 + r() * 0.03) L([side(d, v), side(d, v - 1 / rows)], { w: 0.6 + d, taper: 0.1, color: rgba(INK, 0.45) });
        }
      }
    } else {
      // plaster: a few cracks and patches
      if (wall === 'back') {
        for (let i = 0; i < 3; i++) {
          let [x, y] = P.back(r(), r() * 0.5);
          const pts: Pt[] = [[x, y]];
          for (let k = 0; k < 5; k++) {
            x += (r() - 0.5) * 16;
            y += 6 + r() * 8;
            pts.push([x, y]);
          }
          L(pts, { w: 0.6, taper: 0.4, color: rgba(INK, 0.5) });
        }
      }
    }
  };
  wallLines('back');
  wallLines('left');
  wallLines('right');

  // wainscot rail
  if (st.wainscot) {
    const v = 1 - st.wainscot;
    L([P.back(0, v), P.back(1, v)], { w: 1.6, taper: 0.03 });
    L([P.back(0, v + 0.02), P.back(1, v + 0.02)], { w: 0.7, taper: 0.03 });
    L([P.left(0, v), P.left(1, v)], { w: 2.2, taper: 0.03 });
    L([P.right(0, v), P.right(1, v)], { w: 2.2, taper: 0.03 });
  }
  // skirting boards
  L([P.back(0, 0.96), P.back(1, 0.96)], { w: 1.1, taper: 0.03 });
  L([P.left(0, 0.95), P.left(1, 0.93)], { w: 1.4, taper: 0.03 });
  L([P.right(0, 0.95), P.right(1, 0.93)], { w: 1.4, taper: 0.03 });

  // floorboards converging on the vanishing point, with nail dots and one loose board
  const boards = 14;
  for (let i = 1; i < boards; i++) {
    const u = -0.6 + (i / boards) * 2.2;
    L([P.floor(u, 0), P.floor(u, 1)], { w: 0.9, taper: 0.06, wob: 1, color: rgba(INK, 0.7), overshoot: 0 });
  }
  for (let d = 0.12; d < 1; d += 0.14 + d * 0.2) {
    for (let i = 0; i < boards; i++) {
      if (r() < 0.45) continue;
      const u = -0.6 + ((i + 0.5) / boards) * 2.2;
      const [x, y] = P.floor(u, d + r() * 0.05);
      L([[x - 1, y], [x + 1, y]], { w: 1.4 * P.scale(d) * 0.6, taper: 0.4 });
    }
  }
  // seams across boards
  for (let i = 0; i < 10; i++) {
    const bi = Math.floor(r() * boards);
    const u0 = -0.6 + (bi / boards) * 2.2, u1 = -0.6 + ((bi + 1) / boards) * 2.2;
    const d = 0.1 + r() * 0.8;
    L([P.floor(u0, d), P.floor(u1, d)], { w: 0.7, taper: 0.1, color: rgba(INK, 0.6) });
  }
  // grain hatching on the near floor
  hatch(g, floorP, [PLATE.x, P.y1, PLATE.x + PLATE.w, PLATE.y + PLATE.h], { angle: 0.12, spacing: 9, w: 0.5, alpha: 0.35, seed: st.seed + 9 });

  // corners: thick on the shadow side
  L([P.back(0, 0), P.back(0, 1)], { w: 2.2, taper: 0.06, overshoot: 4 });
  L([P.back(1, 0), P.back(1, 1)], { w: 1.8, taper: 0.06, overshoot: 4 });
  L([P.back(0, 1), P.back(1, 1)], { w: 2, taper: 0.04, overshoot: 4 });
  L([P.back(0, 0), P.back(1, 0)], { w: 1.6, taper: 0.04, overshoot: 4 });
  L([P.back(0, 1), P.floor(0, 1)], { w: 2.4, taper: 0.1, overshoot: 3 });
  L([P.back(1, 1), P.floor(1, 1)], { w: 2.4, taper: 0.1, overshoot: 3 });
  L([P.back(0, 0), P.ceil(0, 1)], { w: 2, taper: 0.1, overshoot: 3 });
  L([P.back(1, 0), P.ceil(1, 1)], { w: 2, taper: 0.1, overshoot: 3 });

  // ceiling beams
  if (st.beams !== false) {
    for (const d of [0.18, 0.42, 0.72]) {
      const a = P.ceil(-0.2, d), b = P.ceil(1.2, d);
      const h = 9 * P.scale(d);
      const beam = pathOf([a, b, [b[0], b[1] + h], [a[0], a[1] + h]]);
      wash(g, beam, SEPIA, { alpha: 0.6, seed: st.seed + d * 100 });
      hatch(g, beam, [PLATE.x, a[1] - 2, PLATE.x + PLATE.w, a[1] + h + 2], { angle: 0.05, spacing: 3.5, w: 0.5, alpha: 0.5, seed: st.seed + d * 77 });
      L([a, b], { w: 1.2, taper: 0.02 });
      L([[a[0], a[1] + h], [b[0], b[1] + h]], { w: 2.2, taper: 0.02 });
    }
  }
}

/** A wash-filled, ink-outlined shape. */
export function inked(g: CanvasRenderingContext2D, pts: Pt[], color: string, o: { alpha?: number; w?: number; seed?: number; open?: boolean; gran?: number; line?: string } = {}): Path2D {
  const p = pathOf(pts);
  wash(g, p, color, { alpha: o.alpha ?? 0.7, seed: o.seed ?? 1, gran: o.gran });
  inkPoly(g, pts, { w: o.w ?? 1.6, seed: (o.seed ?? 1) + 3, open: o.open, color: o.line ?? INK });
  return p;
}

/** Hatch the given polygon. */
export function shade(g: CanvasRenderingContext2D, pts: Pt[], o: HatchOpts = {}): void {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  hatch(g, pathOf(pts), [x0, y0, x1, y1], { spacing: 6, w: 0.7, alpha: 0.7, ...o });
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export interface FaceOpts {
  seed?: number;
  roman?: boolean;
  /** Case colour behind the face ring. */
  rim?: string;
  face?: string;
}

/** A clock face without hands: paper dial, ring, and hand-drawn Roman numerals or ticks. */
export function clockFace(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, o: FaceOpts = {}): void {
  const seed = o.seed ?? 3;
  if (o.rim) wash(g, ellipsePath(cx, cy, r * 1.14, r * 1.14), o.rim, { alpha: 0.75, seed });
  wash(g, ellipsePath(cx, cy, r, r), o.face ?? SHEET, { alpha: 0.95, seed: seed + 1, gran: 0.06 });
  inkCircle(g, cx, cy, r, { w: Math.max(1, r * 0.05), seed: seed + 2 });
  if (o.rim) inkCircle(g, cx, cy, r * 1.14, { w: Math.max(1, r * 0.06), seed: seed + 3 });
  if (o.roman && r > 26) {
    inkCircle(g, cx, cy, r * 0.9, { w: Math.max(0.6, r * 0.012), seed: seed + 4 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const n = ROMAN[i];
      const size = r * 0.19;
      const tw = nibWidth(n, size, 1);
      g.save();
      g.translate(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
      g.rotate(a + Math.PI / 2);
      nibText(g, n, -tw / 2, size / 2, { size, nib: size * 0.17, track: 1, seed: seed + i * 7, serif: size > 20 });
      g.restore();
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const q = i % 5 === 0 ? 0.86 : 0.88;
      inkLine(g, [[cx + Math.cos(a) * r * q, cy + Math.sin(a) * r * q], [cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9]], { w: Math.max(0.5, r * 0.012), taper: 0.1, wob: 0, seed: seed + i });
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const q = i % 3 === 0 ? 0.66 : 0.78;
      inkLine(g, [[cx + Math.cos(a) * r * q, cy + Math.sin(a) * r * q], [cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9]], { w: Math.max(0.6, r * (i % 3 === 0 ? 0.1 : 0.05)), taper: 0.2, wob: 0, seed: seed + i });
    }
  }
}

/** Clock hands (verdigris brass), angle from the hour and minute. */
export function clockHands(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, hour: number, minute = 0, seed = 1): void {
  const ha = ((hour % 12) + minute / 60) / 12 * Math.PI * 2 - Math.PI / 2;
  const ma = (minute / 60) * Math.PI * 2 - Math.PI / 2;
  const col = '#2f4a40';
  inkLine(g, [[cx - Math.cos(ma) * r * 0.12, cy - Math.sin(ma) * r * 0.12], [cx + Math.cos(ma) * r * 0.8, cy + Math.sin(ma) * r * 0.8]], { w: Math.max(1, r * 0.05), taper: 0.5, wob: 0, color: col, seed });
  inkLine(g, [[cx - Math.cos(ha) * r * 0.1, cy - Math.sin(ha) * r * 0.1], [cx + Math.cos(ha) * r * 0.52, cy + Math.sin(ha) * r * 0.52]], { w: Math.max(1.4, r * 0.1), taper: 0.45, wob: 0, color: col, seed: seed + 1 });
  if (r > 30) {
    const tip: Pt = [cx + Math.cos(ha) * r * 0.48, cy + Math.sin(ha) * r * 0.48];
    g.fillStyle = VERD;
    g.fill(ellipsePath(tip[0], tip[1], r * 0.07, r * 0.07));
    inkCircle(g, tip[0], tip[1], r * 0.07, { w: 1, seed: seed + 2 });
  }
  g.fillStyle = INK;
  g.beginPath();
  g.arc(cx, cy, Math.max(1.5, r * 0.06), 0, 7);
  g.fill();
}

/** A brass gear seen at an angle (sy squashes it). */
export function gear(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, sy = 1, color = '#c9a04a'): void {
  const teeth = Math.max(6, Math.round(r * 0.9));
  wash(g, ellipsePath(x, y, r, r * sy), color, { alpha: 0.7, seed, gran: 0.1 });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    inkLine(g, [[x + Math.cos(a) * r, y + Math.sin(a) * r * sy], [x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3) * sy]], { w: 2.2, taper: 0.02, wob: 0, seed: seed + i });
  }
  inkCircle(g, x, y, r, { w: 1.1, seed, sy });
  inkCircle(g, x, y, r * 0.3, { w: 0.8, seed: seed + 50, sy });
}

/** Rain on glass as short ink ticks; t animates it. */
export function rain(g: CanvasRenderingContext2D, clip: Path2D, x: number, y: number, w: number, h: number, t: number, seed: number, n = 30): void {
  g.save();
  g.clip(clip);
  g.strokeStyle = rgba(INK, 0.45);
  g.lineWidth = 0.9;
  g.lineCap = 'round';
  const r = rng(seed);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const px = x + r() * w;
    const py = y + ((r() * h + t * (140 + r() * 60)) % (h + 12)) - 6;
    g.moveTo(px, py);
    g.lineTo(px - 1.5, py + 6 + r() * 4);
  }
  g.stroke();
  g.restore();
}

/** Lamplight: warms the paper around a light source (multiply wash, no glow). */
export function lampPool(g: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.4): void {
  g.save();
  g.globalCompositeOperation = 'multiply';
  const gr = g.createRadialGradient(x, y, r * 0.05, x, y, r);
  gr.addColorStop(0, 'rgba(242,184,75,' + a + ')');
  gr.addColorStop(0.6, 'rgba(242,184,75,' + a * 0.35 + ')');
  gr.addColorStop(1, 'rgba(242,184,75,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

/** A paper note pinned or taped up, with lines of typewriter-ish scribble or nothing. */
export function noteCard(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number, seed: number, pin = '#a5432f'): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const pts: Pt[] = [[0, 0], [w, 1.5], [w - 1, h], [1, h - 1]];
  g.fillStyle = SHEET;
  g.fill(pathOf(pts));
  inkPoly(g, pts, { w: 0.8, seed, color: rgba(INK, 0.65) });
  if (pin) {
    wash(g, ellipsePath(w / 2, 3, 3, 3), pin, { alpha: 0.95, seed, gran: 0 });
    inkCircle(g, w / 2, 3, 3, { w: 0.8, seed: seed + 1 });
  }
  g.restore();
}


/** A room's static picture: the page, the room drawn inside the plate, and the plate's inked edge. */
export function roomCanvas(seed: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  return cached(960, 600, (g) => {
    g.drawImage(page(), 0, 0);
    const { x, y, w, h } = PLATE;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    draw(g);
    g.restore();
    inkPoly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { w: 2.2, seed, overshoot: 6, wob: 1 });
    inkLine(g, [[x + 4, y + h + 4], [x + w + 3, y + h + 3]], { w: 0.8, seed: seed + 9, color: rgba(INK, 0.5) });
  });
}
