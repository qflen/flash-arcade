/** Tiny Verlet physics: particles, distance constraints, and collision against a polyline track. */

export type SegKind = 'ground' | 'spring' | 'goo';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Unit normal pointing out of the solid (towards open air). */
  nx: number;
  ny: number;
  kind: SegKind;
}

export interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  r: number;
  /** Inverse mass. */
  im: number;
  /** Tangential friction on contact, 0..1. */
  fr: number;
  /** Wheel spin in rad/s; only used when `wheel` is set. */
  omega: number;
  wheel: boolean;
  angle: number;
  contact: boolean;
  cnx: number;
  cny: number;
  contactKind: SegKind | null;
  /** Largest normal impact speed (px/step) seen this step. */
  impact: number;
  collide: boolean;
}

export interface Constraint {
  a: Particle;
  b: Particle;
  len: number;
  stiff: number;
  /** 0: exact length, 1: never shorter than len, 2: never longer than len. */
  mode: 0 | 1 | 2;
  attach: boolean;
}

export interface SegmentSource {
  query(x: number, out: Segment[]): void;
}

export function particle(x: number, y: number, r: number, mass: number, fr = 0.3): Particle {
  return {
    x, y, px: x, py: y, r, im: 1 / mass, fr, omega: 0, wheel: false, angle: 0,
    contact: false, cnx: 0, cny: -1, contactKind: null, impact: 0, collide: true,
  };
}

export function link(a: Particle, b: Particle, stiff = 1, mode: 0 | 1 | 2 = 0, attach = false, scale = 1): Constraint {
  return { a, b, len: Math.hypot(a.x - b.x, a.y - b.y) * scale, stiff, mode, attach };
}

const ITERATIONS = 10;
const near: Segment[] = [];

export class World {
  particles: Particle[] = [];
  constraints: Constraint[] = [];
  gravity = 1000;
  damping = 0.998;
  grip = 0.55;

  constructor(private readonly track: SegmentSource) {}

  step(dt: number): void {
    const g = this.gravity * dt * dt;
    for (const p of this.particles) {
      const vx = (p.x - p.px) * this.damping;
      const vy = (p.y - p.py) * this.damping;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      p.contact = false;
      p.contactKind = null;
      p.impact = 0;
    }
    for (let i = 0; i < ITERATIONS; i++) {
      for (const c of this.constraints) solve(c);
      for (const p of this.particles) if (p.collide) this.collide(p);
    }
    for (const p of this.particles) if (p.contact) this.surface(p, dt);
    for (const p of this.particles) if (p.wheel) p.angle += p.omega * dt;
  }

  private collide(p: Particle): void {
    near.length = 0;
    this.track.query(p.x, near);
    for (const s of near) {
      const ex = s.x2 - s.x1;
      const ey = s.y2 - s.y1;
      const l2 = ex * ex + ey * ey;
      let t = l2 > 0 ? ((p.x - s.x1) * ex + (p.y - s.y1) * ey) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s.x1 + ex * t;
      const qy = s.y1 + ey * t;
      const dx = p.x - qx;
      const dy = p.y - qy;
      const side = dx * s.nx + dy * s.ny;
      const prevSide = (p.px - qx) * s.nx + (p.py - qy) * s.ny;
      const dist = Math.hypot(dx, dy);
      let nx: number;
      let ny: number;
      if (side < 0 && t > 0 && t < 1 && prevSide > -p.r - 2 && -side < p.r + 24) {
        // Tunnelled through from the open side: push back out along the face normal.
        nx = s.nx;
        ny = s.ny;
      } else if (dist < p.r && dist > 1e-6 && side >= -1e-3) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        continue;
      }
      p.x = qx + nx * p.r;
      p.y = qy + ny * p.r;
      const vn = -((p.x - p.px) * nx + (p.y - p.py) * ny);
      if (vn > p.impact) p.impact = vn;
      if (!p.contact || s.kind !== 'ground') p.contactKind = s.kind;
      p.contact = true;
      p.cnx = nx;
      p.cny = ny;
    }
  }

  private surface(p: Particle, dt: number): void {
    const nx = p.cnx;
    const ny = p.cny;
    const tx = -ny;
    const ty = nx;
    let vx = p.x - p.px;
    let vy = p.y - p.py;
    let vt = vx * tx + vy * ty;
    let vn = vx * nx + vy * ny;
    if (p.contactKind === 'goo') {
      vt *= 0.6;
      vn *= 0.4;
    } else if (p.wheel) {
      const surf = p.omega * p.r * dt;
      const slip = surf - vt;
      vt += slip * this.grip;
      p.omega -= (slip * this.grip * 0.35) / (p.r * dt);
    } else {
      vt *= 1 - p.fr;
    }
    if (vn < 0) vn = 0;
    if (p.contactKind === 'spring') vn = Math.max(vn, 11.5);
    vx = tx * vt + nx * vn;
    vy = ty * vt + ny * vn;
    p.px = p.x - vx;
    p.py = p.y - vy;
  }
}

function solve(c: Constraint): void {
  const { a, b } = c;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  if (c.mode === 1 && d >= c.len) return;
  if (c.mode === 2 && d <= c.len) return;
  const w = a.im + b.im;
  if (w === 0) return;
  const diff = ((d - c.len) / d) * c.stiff;
  const ka = (a.im / w) * diff;
  const kb = (b.im / w) * diff;
  a.x += dx * ka;
  a.y += dy * ka;
  b.x -= dx * kb;
  b.y -= dy * kb;
}
