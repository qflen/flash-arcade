/**
 * Ember Errand physics: a tiny, deterministic, DOM-free simulation.
 *
 * The ember is a Verlet particle (circle). Each rope is an inextensible
 * max-distance constraint from its anchor to the ember, plus a light Verlet
 * chain that is only drawn. Solids are convex boxes (optionally rotated).
 * Everything steps at a fixed 60 Hz, so a list of (tick, action) pairs replays
 * identically in the browser and in the Playwright solver.
 */

export const STEP = 1 / 60;
export const WORLD_W = 960;
export const WORLD_H = 600;
export const EMBER_R = 14;
export const HEARTH_R = 24;
export const SPARK_R = 11;

const GRAVITY = 1250;
const AIR_DAMPING = 0.999;
const VENT_LIFT = 3000;
const VENT_MAX_RISE = 360;
const SPRING_SPEED = 760;

/** [cx, cy, w, h, angleDeg?] */
export type BoxDef = [number, number, number, number, number?];
/** [x, y, w, h] axis-aligned zone */
export type ZoneDef = [number, number, number, number];
export type Action = 'cut' | 'ice';
/** [tick, action, index] */
export type Move = [number, Action, number];

export interface LevelDef {
  name: string;
  hint?: string;
  ember: [number, number];
  hearth: [number, number];
  /** Anchor x, y and optional extra length as a fraction (0.2 = 20 % slack). */
  ropes?: Array<[number, number, number?]>;
  walls?: BoxDef[];
  ice?: BoxDef[];
  springs?: BoxDef[];
  pools?: ZoneDef[];
  thorns?: ZoneDef[];
  vents?: ZoneDef[];
  sparks?: Array<[number, number]>;
  /** A known winning input sequence, replayed by the test suite. */
  solution: Move[];
}

export interface Vec {
  x: number;
  y: number;
}

export type SolidKind = 'wall' | 'ice' | 'spring' | 'hearth';

export interface Solid {
  kind: SolidKind;
  index: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  angle: number;
  /** Corners, clockwise on screen (y down). */
  pts: Vec[];
  /** Outward edge normals, matching pts[i] -> pts[i+1]. */
  normals: Vec[];
  alive: boolean;
}

export interface Rope {
  index: number;
  anchor: Vec;
  length: number;
  attached: boolean;
  nodes: Vec[];
  prev: Vec[];
  segLen: number;
  /** Segment index that was severed (-1 while intact). */
  cutAt: number;
}

export type WorldEvent =
  | { type: 'cut'; x: number; y: number }
  | { type: 'shatter'; x: number; y: number; w: number; h: number; angle: number }
  | { type: 'spark'; x: number; y: number }
  | { type: 'bounce'; x: number; y: number; speed: number }
  | { type: 'thud'; x: number; y: number; speed: number }
  | { type: 'win'; x: number; y: number }
  | { type: 'lose'; x: number; y: number; reason: LoseReason };

export type LoseReason = 'water' | 'thorns' | 'fell' | 'stuck';
export type Outcome = 'running' | 'won' | 'lost';

function makeSolid(kind: SolidKind, index: number, def: BoxDef): Solid {
  const [cx, cy, w, h, deg = 0] = def;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const local: Array<[number, number]> = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
  const pts = local.map(([x, y]) => ({ x: cx + x * c - y * s, y: cy + x * s + y * c }));
  const normals = pts.map((p, i) => {
    const q = pts[(i + 1) % 4];
    const ex = q.x - p.x;
    const ey = q.y - p.y;
    const len = Math.hypot(ex, ey) || 1;
    return { x: ey / len, y: -ex / len };
  });
  return { kind, index, cx, cy, w, h, angle: a, pts, normals, alive: true };
}

/** Pushes a circle out of a convex box. Returns the contact normal or null. */
function collideCircle(p: Vec, r: number, s: Solid): Vec | null {
  let maxD = -Infinity;
  let maxI = 0;
  for (let i = 0; i < 4; i++) {
    const n = s.normals[i];
    const d = (p.x - s.pts[i].x) * n.x + (p.y - s.pts[i].y) * n.y;
    if (d > maxD) {
      maxD = d;
      maxI = i;
    }
  }
  if (maxD < 0) {
    const n = s.normals[maxI];
    p.x += n.x * (r - maxD);
    p.y += n.y * (r - maxD);
    return { x: n.x, y: n.y };
  }
  if (maxD > r) return null;
  let best = Infinity;
  let bx = 0;
  let by = 0;
  for (let i = 0; i < 4; i++) {
    const a = s.pts[i];
    const b = s.pts[(i + 1) % 4];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    let t = ((p.x - a.x) * ex + (p.y - a.y) * ey) / (ex * ex + ey * ey);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a.x + ex * t;
    const qy = a.y + ey * t;
    const d2 = (p.x - qx) * (p.x - qx) + (p.y - qy) * (p.y - qy);
    if (d2 < best) {
      best = d2;
      bx = qx;
      by = qy;
    }
  }
  if (best >= r * r) return null;
  const d = Math.sqrt(best) || 1e-6;
  const nx = (p.x - bx) / d;
  const ny = (p.y - by) / d;
  p.x = bx + nx * r;
  p.y = by + ny * r;
  return { x: nx, y: ny };
}

/** The brazier is solid: a base and two flared lips that catch the ember. */
export function hearthSolids(hx: number, hy: number): Solid[] {
  return [
    makeSolid('hearth', 0, [hx, hy + 27, 70, 14]),
    makeSolid('hearth', 1, [hx - 38, hy + 6, 10, 46, -20]),
    makeSolid('hearth', 2, [hx + 38, hy + 6, 10, 46, 20]),
  ];
}

function inZone(p: Vec, z: ZoneDef, pad = 0): boolean {
  return p.x > z[0] - pad && p.x < z[0] + z[2] + pad && p.y > z[1] - pad && p.y < z[1] + z[3] + pad;
}

/** Distance from point p to segment ab. */
export function segDist(p: Vec, a: Vec, b: Vec): number {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const l2 = ex * ex + ey * ey || 1;
  let t = ((p.x - a.x) * ex + (p.y - a.y) * ey) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p.x - (a.x + ex * t), p.y - (a.y + ey * t));
}

/** True if segments ab and cd intersect. */
export function segCross(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const o = (p: Vec, q: Vec, r: Vec) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = o(c, d, a);
  const d2 = o(c, d, b);
  const d3 = o(a, b, c);
  const d4 = o(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export class World {
  readonly def: LevelDef;
  readonly ember: Vec;
  readonly prev: Vec;
  readonly hearth: Vec;
  readonly ropes: Rope[];
  readonly solids: Solid[];
  readonly sparks: Array<Vec & { taken: boolean }>;
  tick = 0;
  outcome: Outcome = 'running';
  loseReason: LoseReason | null = null;
  sparksTaken = 0;
  actionsUsed = 0;
  /** Distance rolled, for drawing the ember's spin. */
  roll = 0;
  private still = 0;
  /** Tick of the most recent cut or shatter. */
  lastAction = 0;
  events: WorldEvent[] = [];

  constructor(def: LevelDef) {
    this.def = def;
    this.ember = { x: def.ember[0], y: def.ember[1] };
    this.prev = { x: def.ember[0], y: def.ember[1] };
    this.hearth = { x: def.hearth[0], y: def.hearth[1] };
    this.solids = [
      ...(def.walls ?? []).map((b, i) => makeSolid('wall', i, b)),
      ...(def.ice ?? []).map((b, i) => makeSolid('ice', i, b)),
      ...(def.springs ?? []).map((b, i) => makeSolid('spring', i, b)),
      ...hearthSolids(def.hearth[0], def.hearth[1]),
    ];
    this.sparks = (def.sparks ?? []).map(([x, y]) => ({ x, y, taken: false }));
    this.ropes = (def.ropes ?? []).map(([ax, ay, slack = 0], index) => {
      const length = Math.hypot(this.ember.x - ax, this.ember.y - ay) * (1 + slack);
      const count = Math.max(4, Math.round(length / 16));
      const nodes: Vec[] = [];
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const sag = Math.sin(t * Math.PI) * length * slack * 0.6;
        nodes.push({ x: ax + (this.ember.x - ax) * t, y: ay + (this.ember.y - ay) * t + sag });
      }
      return {
        index,
        anchor: { x: ax, y: ay },
        length,
        attached: true,
        nodes,
        prev: nodes.map((n) => ({ ...n })),
        segLen: length / count,
        cutAt: -1,
      };
    });
  }

  /** Ropes still holding the ember. */
  get liveRopes(): Rope[] {
    return this.ropes.filter((r) => r.attached);
  }

  get liveIce(): Solid[] {
    return this.solids.filter((s) => s.kind === 'ice' && s.alive);
  }

  get canAct(): boolean {
    return this.liveRopes.length > 0 || this.liveIce.length > 0;
  }

  /** Severs rope `index`, at segment `seg` (defaults to the middle). */
  cut(index: number, seg?: number): boolean {
    const rope = this.ropes[index];
    if (!rope || !rope.attached || this.outcome !== 'running') return false;
    const last = rope.nodes.length - 1;
    const at = Math.max(0, Math.min(last - 1, seg ?? Math.floor(last / 2)));
    rope.attached = false;
    rope.cutAt = at;
    this.actionsUsed++;
    this.lastAction = this.tick;
    const a = rope.nodes[at];
    const b = rope.nodes[at + 1];
    this.events.push({ type: 'cut', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    return true;
  }

  /** Shatters ice block `index`. */
  shatter(index: number): boolean {
    const s = this.solids.find((x) => x.kind === 'ice' && x.index === index);
    if (!s || !s.alive || this.outcome !== 'running') return false;
    s.alive = false;
    this.actionsUsed++;
    this.lastAction = this.tick;
    this.events.push({ type: 'shatter', x: s.cx, y: s.cy, w: s.w, h: s.h, angle: s.angle });
    return true;
  }

  apply(move: Move): boolean {
    return move[1] === 'cut' ? this.cut(move[2]) : this.shatter(move[2]);
  }

  /** Set false to skip the purely visual rope chains (used by the solver). */
  visualRopes = true;

  step(): void {
    this.tick++;
    if (this.visualRopes) this.stepRopes();
    if (this.outcome !== 'running') return;

    const e = this.ember;
    const p = this.prev;
    let vx = (e.x - p.x) * AIR_DAMPING;
    let vy = (e.y - p.y) * AIR_DAMPING;
    let ay = GRAVITY;
    for (const v of this.def.vents ?? []) {
      if (inZone(e, v)) {
        ay -= VENT_LIFT;
        vx *= 0.985;
        if (vy < -VENT_MAX_RISE * STEP) vy = -VENT_MAX_RISE * STEP;
      }
    }
    p.x = e.x;
    p.y = e.y;
    e.x += vx;
    e.y += vy + ay * STEP * STEP;

    const contacts: Array<{ n: Vec; s: Solid }> = [];
    const live = this.liveRopes;
    for (let iter = 0; iter < 6; iter++) {
      for (const r of live) {
        const dx = e.x - r.anchor.x;
        const dy = e.y - r.anchor.y;
        const d = Math.hypot(dx, dy);
        if (d > r.length) {
          e.x = r.anchor.x + (dx / d) * r.length;
          e.y = r.anchor.y + (dy / d) * r.length;
        }
      }
      for (const s of this.solids) {
        if (!s.alive) continue;
        const n = collideCircle(e, EMBER_R, s);
        if (n) {
          const c = contacts.find((k) => k.s === s);
          if (c) c.n = n;
          else contacts.push({ n, s });
        }
      }
    }

    for (const { n, s } of contacts) {
      let ux = e.x - p.x;
      let uy = e.y - p.y;
      const vn = ux * n.x + uy * n.y;
      if (vn >= 0) continue;
      const tx = ux - vn * n.x;
      const ty = uy - vn * n.y;
      const speed = -vn / STEP;
      let out: number;
      let fr: number;
      if (s.kind === 'spring') {
        out = Math.max(-vn * 0.9, SPRING_SPEED * STEP);
        fr = 0.02;
        this.events.push({ type: 'bounce', x: e.x, y: e.y, speed: out / STEP });
      } else {
        const rest = s.kind === 'ice' ? 0.15 : 0.3;
        out = speed > 90 ? -vn * rest : 0;
        fr = s.kind === 'ice' ? 0.002 : 0.012;
        if (speed > 160) this.events.push({ type: 'thud', x: e.x, y: e.y, speed });
      }
      ux = tx * (1 - fr) + n.x * out;
      uy = ty * (1 - fr) + n.y * out;
      p.x = e.x - ux;
      p.y = e.y - uy;
    }

    const mvx = e.x - p.x;
    this.roll += mvx;

    for (const sp of this.sparks) {
      if (!sp.taken && Math.hypot(sp.x - e.x, sp.y - e.y) < EMBER_R + SPARK_R) {
        sp.taken = true;
        this.sparksTaken++;
        this.events.push({ type: 'spark', x: sp.x, y: sp.y });
      }
    }

    if (Math.hypot(e.x - this.hearth.x, e.y - this.hearth.y) < HEARTH_R) {
      this.outcome = 'won';
      this.events.push({ type: 'win', x: this.hearth.x, y: this.hearth.y });
      return;
    }
    for (const z of this.def.pools ?? []) if (inZone(e, z, -4)) return this.lose('water');
    for (const z of this.def.thorns ?? []) if (inZone(e, z, EMBER_R * 0.6)) return this.lose('thorns');
    if (e.y > WORLD_H + 60 || e.x < -60 || e.x > WORLD_W + 60) return this.lose('fell');

    const speed = Math.hypot(e.x - p.x, e.y - p.y) / STEP;
    this.still = speed < 6 ? this.still + 1 : 0;
    if (!this.canAct && (this.still > 150 || this.tick - this.lastAction > 720)) this.lose('stuck');
  }

  private lose(reason: LoseReason): void {
    this.outcome = 'lost';
    this.loseReason = reason;
    this.events.push({ type: 'lose', x: this.ember.x, y: this.ember.y, reason });
  }

  private stepRopes(): void {
    const g = GRAVITY * 0.7 * STEP * STEP;
    for (const r of this.ropes) {
      const n = r.nodes;
      const last = n.length - 1;
      for (let i = 1; i <= last; i++) {
        if (r.attached && i === last) continue;
        const cur = n[i];
        const pr = r.prev[i];
        const vx = (cur.x - pr.x) * 0.985;
        const vy = (cur.y - pr.y) * 0.985;
        pr.x = cur.x;
        pr.y = cur.y;
        cur.x += vx;
        cur.y += vy + g;
      }
      if (r.attached) {
        n[last].x = this.ember.x;
        n[last].y = this.ember.y;
      }
      for (let iter = 0; iter < 10; iter++) {
        for (let i = 0; i < last; i++) {
          if (i === r.cutAt) continue;
          const a = n[i];
          const b = n[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1e-6;
          const diff = (d - r.segLen) / d;
          const aFixed = i === 0;
          const bFixed = r.attached && i + 1 === last;
          if (aFixed && bFixed) continue;
          const wa = aFixed ? 0 : bFixed ? 1 : 0.5;
          const wb = bFixed ? 0 : aFixed ? 1 : 0.5;
          a.x += dx * diff * wa;
          a.y += dy * diff * wa;
          b.x -= dx * diff * wb;
          b.y -= dy * diff * wb;
        }
        n[0].x = r.anchor.x;
        n[0].y = r.anchor.y;
      }
      if (r.attached) {
        const span = Math.hypot(this.ember.x - r.anchor.x, this.ember.y - r.anchor.y);
        const taut = Math.max(0, Math.min(1, (span / r.length - 0.94) / 0.05));
        if (taut > 0) {
          for (let i = 1; i < last; i++) {
            const t = i / last;
            n[i].x += (r.anchor.x + (this.ember.x - r.anchor.x) * t - n[i].x) * taut;
            n[i].y += (r.anchor.y + (this.ember.y - r.anchor.y) * t - n[i].y) * taut;
          }
        }
      }
    }
  }
}

/** Replays `moves` from a fresh world; returns the finished world. */
export function simulate(def: LevelDef, moves: Move[], maxTicks = 1800): World {
  const w = new World(def);
  w.visualRopes = false;
  const queue = [...moves].sort((a, b) => a[0] - b[0]);
  let qi = 0;
  while (w.outcome === 'running' && w.tick < maxTicks) {
    while (qi < queue.length && queue[qi][0] <= w.tick) w.apply(queue[qi++]);
    w.step();
    w.events.length = 0;
  }
  return w;
}
