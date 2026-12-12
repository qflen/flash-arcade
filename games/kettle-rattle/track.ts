/** Procedural track: an endless left-to-right polyline built from hand-tuned pieces. */
import type { Segment, SegKind, SegmentSource } from './physics';

export const PX_PER_M = 20;
const CELL = 64;

export interface TrackPoint {
  x: number;
  y: number;
  /** Kind of the segment that starts at this point. */
  kind: SegKind;
}

export interface Droplet {
  x: number;
  y: number;
  taken: boolean;
}

export interface Prop {
  kind: 'cube' | 'log';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Tier {
  name: string;
  tagline: string;
  /** Distance in metres that clears the tier and unlocks the next. */
  goal: number;
  /** Difficulty at the start line, 0..1. */
  base: number;
  /** Metres of track until difficulty is maxed. */
  ramp: number;
  sky: [string, string];
  hills: [string, string];
  ground: string;
  soil: string;
  edge: string;
  goo: string;
  gooName: string;
  stars: boolean;
}

export const TIERS: Tier[] = [
  {
    name: 'Teacup Meadows', tagline: 'Gentle hills, small hops, plenty of water.', goal: 500, base: 0, ramp: 1400,
    sky: ['#7ec8f0', '#e9f7ff'], hills: ['#9fd7a2', '#7fc285'], ground: '#5fb35a', soil: '#8a5a35', edge: '#3f8a3c',
    goo: '#f3d36b', gooName: 'custard', stars: false,
  },
  {
    name: 'Biscuit Quarry', tagline: 'Crumbly cliffs, wide gaps, steep ramps.', goal: 600, base: 0.3, ramp: 1600,
    sky: ['#f39a5c', '#ffe3b8'], hills: ['#d9a76a', '#c48d52'], ground: '#e0b46f', soil: '#a8743f', edge: '#b9874b',
    goo: '#7a4a2b', gooName: 'cocoa', stars: false,
  },
  {
    name: 'Thunderpot Peaks', tagline: 'Night storms, sugar cubes, huge launches.', goal: 700, base: 0.55, ramp: 1800,
    sky: ['#1d1846', '#5b4a8f'], hills: ['#3a3470', '#2c2759'], ground: '#6f7fa6', soil: '#3e4767', edge: '#a9b8de',
    goo: '#6fe0b0', gooName: 'mint jelly', stars: true,
  },
];

/** Deterministic PRNG so a seed always rebuilds the same track. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Piece = 'flat' | 'hills' | 'gap' | 'stairs' | 'cube' | 'spring' | 'valley' | 'logs' | 'climb' | 'cliff';

export class Track implements SegmentSource {
  readonly points: TrackPoint[] = [];
  readonly droplets: Droplet[] = [];
  readonly props: Prop[] = [];
  /** Start x of each generated piece, for debugging and analytics. */
  readonly pieces: { x: number; piece: string }[] = [];
  private readonly cells = new Map<number, Segment[]>();
  private readonly rand: () => number;
  private cx = 0;
  private cy = 0;
  private last: Piece = 'flat';

  constructor(readonly seed: number, readonly tier: Tier) {
    this.rand = rng(seed);
    this.point(-600.01, -700);
    this.point(-600, 0);
    this.cx = -600;
    this.line(1000, 0, 'ground');
    this.flat(300);
  }

  /** Difficulty 0..1 at track x. */
  difficulty(x: number): number {
    return Math.min(1, this.tier.base + Math.max(0, x / PX_PER_M) / this.tier.ramp);
  }

  get end(): number {
    return this.cx;
  }

  ensure(x: number): void {
    while (this.cx < x) this.piece();
  }

  /** Drops pickups far behind the kart. Terrain is kept so reversing never runs off the world. */
  prune(x: number): void {
    while (this.droplets.length && this.droplets[0].x < x) this.droplets.shift();
    while (this.pieces.length > 1 && this.pieces[1].x < x) this.pieces.shift();
  }

  /** Index of the last point at or left of x (binary search; points are sorted by x). */
  indexAt(x: number): number {
    const pts = this.points;
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pts[mid].x <= x) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  query(x: number, out: Segment[]): void {
    const list = this.cells.get(Math.floor(x / CELL));
    if (list) for (const s of list) out.push(s);
  }

  /** Ground height under x (top surface), for cameras and decorations. */
  heightAt(x: number): number {
    const pts = this.points;
    const i = this.indexAt(x);
    const a = pts[i];
    const b = pts[i + 1];
    if (!b || x < a.x) return a.y;
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
  }

  // ---------------------------------------------------------------- building

  private point(x: number, y: number, kind: SegKind = 'ground'): void {
    const prev = this.points[this.points.length - 1];
    if (prev) {
      prev.kind = kind;
      this.segment(prev.x, prev.y, x, y, kind);
    }
    this.points.push({ x, y, kind: 'ground' });
    this.cx = x;
    this.cy = y;
  }

  private line(dx: number, dy: number, kind: SegKind = 'ground'): void {
    this.point(this.cx + dx, this.cy + dy, kind);
  }

  private segment(x1: number, y1: number, x2: number, y2: number, kind: SegKind): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1e-6) return;
    const s: Segment = { x1, y1, x2, y2, nx: (y2 - y1) / len, ny: -(x2 - x1) / len, kind };
    const pad = 28;
    const c0 = Math.floor((Math.min(x1, x2) - pad) / CELL);
    const c1 = Math.floor((Math.max(x1, x2) + pad) / CELL);
    for (let c = c0; c <= c1; c++) {
      let list = this.cells.get(c);
      if (!list) this.cells.set(c, (list = []));
      list.push(s);
    }
  }

  private r(a: number, b: number): number {
    return a + (b - a) * this.rand();
  }

  private water(x: number, y: number): void {
    this.droplets.push({ x, y, taken: false });
  }

  private piece(): void {
    const d = this.difficulty(this.cx);
    const options: [Piece, number][] = [
      ['flat', 0.6],
      ['hills', 2],
      ['valley', 1.2],
      ['logs', 1],
      ['climb', 0.8],
      ['gap', 0.6 + 2.2 * d],
      ['stairs', 0.4 + 1.2 * d],
      ['cube', d > 0.15 ? 0.3 + 1.6 * d : 0],
      ['spring', 0.5 + 0.8 * d],
      ['cliff', 0.2 + 1.2 * d],
    ];
    let total = 0;
    for (const [p, w] of options) if (p !== this.last) total += w;
    let pick = this.rand() * total;
    let chosen: Piece = 'flat';
    for (const [p, w] of options) {
      if (p === this.last) continue;
      pick -= w;
      if (pick <= 0) {
        chosen = p;
        break;
      }
    }
    this.last = chosen;
    this.pieces.push({ x: this.cx, piece: chosen });
    this[chosen](d);
    // Every obstacle is followed by a breather so landings are fair.
    if (chosen !== 'flat' && chosen !== 'hills') this.flat(this.r(90, 170) * (1.2 - d * 0.4));
  }

  private flat(len: number): void {
    const n = Math.max(1, Math.round(len / 60));
    for (let i = 0; i < n; i++) this.line(len / n, this.r(-3, 3));
    if (this.rand() < 0.35) this.water(this.cx - len / 2, this.cy - 34);
  }

  private hills(d: number): void {
    const bumps = 1 + Math.floor(this.r(1, 3));
    for (let b = 0; b < bumps; b++) {
      const len = this.r(260, 420);
      const amp = this.r(18, 30 + 50 * d) * (this.rand() < 0.5 ? 1 : -0.7);
      const steps = Math.round(len / 20);
      const y0 = this.cy;
      const x0 = this.cx;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        this.point(x0 + len * t, y0 - amp * (1 - Math.cos(t * Math.PI * 2)) * 0.5);
      }
      if (this.rand() < 0.6) this.water(x0 + len / 2, y0 - Math.max(0, amp) - 40);
    }
  }

  private valley(d: number): void {
    const len = this.r(360, 520);
    const depth = this.r(50, 90 + 90 * d);
    const steps = Math.round(len / 20);
    const y0 = this.cy;
    const x0 = this.cx;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.point(x0 + len * t, y0 + depth * (1 - Math.cos(t * Math.PI * 2)) * 0.5);
    }
    this.water(x0 + len / 2, y0 + depth - 36);
  }

  private climb(d: number): void {
    const up = this.rand() < 0.55;
    const len = this.r(300, 460);
    const rise = this.r(50, 80 + 80 * d) * (up ? -1 : 1);
    const steps = Math.round(len / 30);
    const y0 = this.cy;
    const x0 = this.cx;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.point(x0 + len * t, y0 + rise * (t * t * (3 - 2 * t)));
    }
  }

  private logs(d: number): void {
    const n = 2 + Math.floor(this.r(0, 2 + 2 * d));
    for (let k = 0; k < n; k++) {
      const rad = this.r(6, 8 + 4 * d);
      const x0 = this.cx;
      const y0 = this.cy;
      this.props.push({ kind: 'log', x: x0, y: y0, w: rad * 2, h: rad });
      for (let i = 1; i <= 8; i++) {
        const a = Math.PI - (i / 8) * Math.PI;
        this.point(x0 + rad + Math.cos(a) * rad, y0 - Math.sin(a) * rad);
      }
      this.line(this.r(50, 90), 0);
    }
  }

  private gap(d: number): void {
    this.flat(110);
    const kick = this.r(22, 30 + 26 * d);
    const rampLen = this.r(90, 120);
    const steps = 6;
    const x0 = this.cx;
    const y0 = this.cy;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.point(x0 + rampLen * t, y0 - kick * t * t);
    }
    const width = this.r(60, 80 + 120 * d);
    const fall = this.r(0, 20 + 40 * d);
    const lipX = this.cx;
    const lipY = this.cy;
    const pit = 150;
    this.line(0.01, pit);
    this.line(width - 0.02, 0, 'goo');
    const landY = lipY + kick + fall;
    this.point(lipX + width, landY);
    this.water(lipX + width / 2, lipY - 60);
    for (let i = 1; i <= 4; i++) this.line(40, 6 - i);
  }

  private stairs(d: number): void {
    const up = this.rand() < 0.5;
    const n = 3 + Math.floor(this.r(0, 3));
    const h = this.r(7, 9 + 7 * d);
    for (let i = 0; i < n; i++) {
      this.line(h * 1.3, up ? -h : h);
      this.line(this.r(55, 85), 0);
    }
  }

  private cube(d: number): void {
    const n = 1 + (this.rand() < d ? 1 : 0);
    for (let i = 0; i < n; i++) {
      this.line(this.r(70, 110), 0);
      const h = this.r(16, 20 + 12 * d);
      const w = this.r(34, 48);
      this.props.push({ kind: 'cube', x: this.cx, y: this.cy, w: w + 8, h });
      this.line(4, -h);
      this.line(w, 0);
      this.line(4, h);
      this.water(this.cx - w / 2, this.cy - h - 46);
    }
  }

  private spring(d: number): void {
    this.flat(60);
    this.line(54, 0, 'spring');
    this.water(this.cx + 60, this.cy - 200);
    this.water(this.cx + 130, this.cy - 210);
    if (d > 0.25 && this.rand() < 0.7) {
      const pit = 150;
      const width = this.r(90, 120 + 100 * d);
      const lipY = this.cy;
      const lipX = this.cx + 30;
      this.line(30, 0);
      this.line(0.01, pit);
      this.line(width - 0.02, 0, 'goo');
      this.point(lipX + width, lipY);
    }
    this.flat(260);
  }

  private cliff(d: number): void {
    const height = this.r(50, 80 + 90 * d);
    this.line(this.r(40, 70), 0);
    this.line(0.01, height);
    const x0 = this.cx;
    const y0 = this.cy;
    for (let i = 1; i <= 6; i++) this.point(x0 + i * 30, y0 + i * 4);
  }
}
