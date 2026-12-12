/** The Kettle Kart and its rider, Stickley: a jointed Verlet rig that turns into a ragdoll on a crash. */
import { link, particle, type Constraint, type Particle, type World } from './physics';

export interface Controls {
  throttle: boolean;
  brake: boolean;
  /** -1 lean back, 1 lean forward. */
  lean: number;
  hop: boolean;
}

export type CrashCause = 'bonk' | 'splosh' | 'topple' | 'eject';

const MAX_OMEGA = 28;
const REVERSE_OMEGA = -12;
const ACCEL = 55;
const HOP_SPEED = 6.6;

export class Kart {
  readonly rw: Particle;
  readonly fw: Particle;
  readonly b1: Particle;
  readonly b2: Particle;
  readonly lid: Particle;
  readonly spout: Particle;
  readonly seat: Particle;
  readonly bar: Particle;
  readonly peg: Particle;
  readonly chassis: Particle[];

  readonly head: Particle;
  readonly neck: Particle;
  readonly hip: Particle;
  readonly elbows: Particle[];
  readonly hands: Particle[];
  readonly knees: Particle[];
  readonly feet: Particle[];
  readonly hat: Particle;
  readonly rider: Particle[];

  private readonly attach: Constraint[] = [];
  private readonly poseBack: Constraint;
  private readonly poseFront: Constraint;
  private readonly poseBackLen: number;
  private readonly poseFrontLen: number;
  attached = true;
  hatOn = true;
  lean = 0;
  airSteps = 0;
  groundSteps = 0;
  flipAccum = 0;
  private lastAngle: number;
  private toppleSteps = 0;

  constructor(private readonly world: World, x: number, y: number) {
    const P = (lx: number, ly: number, r: number, m: number, fr = 0.4) => particle(x + lx, y + ly, r, m, fr);
    this.rw = P(0, 0, 13, 3);
    this.fw = P(46, 3, 10, 2);
    this.rw.wheel = this.fw.wheel = true;
    this.b1 = P(6, -12, 6, 5);
    this.b2 = P(38, -12, 6, 5);
    this.lid = P(21, -36, 7, 2);
    this.spout = P(58, -26, 3, 0.6);
    this.seat = P(14, -41, 3, 1);
    this.bar = P(35, -47, 3, 0.8);
    this.peg = P(30, -12, 2, 0.8);
    this.seat.collide = this.bar.collide = this.peg.collide = false;
    this.chassis = [this.rw, this.fw, this.b1, this.b2, this.lid, this.spout, this.seat, this.bar, this.peg];

    this.hip = P(14, -41, 4, 0.9, 0.5);
    this.neck = P(18, -67, 4, 0.6, 0.5);
    this.head = P(20, -79, 7, 0.5, 0.5);
    this.hat = P(20, -89, 4, 0.25, 0.6);
    this.elbows = [P(26, -57, 3, 0.35), P(24, -55, 3, 0.35)];
    this.hands = [P(35, -47, 3, 0.3), P(34, -46, 3, 0.3)];
    this.knees = [P(29, -31, 3, 0.45), P(26, -30, 3, 0.45)];
    this.feet = [P(30, -12, 3, 0.35), P(28, -12, 3, 0.35)];
    this.rider = [this.hip, this.neck, this.head, ...this.elbows, ...this.hands, ...this.knees, ...this.feet];

    world.particles.push(...this.chassis, ...this.rider, this.hat);

    const ch = this.chassis;
    for (let i = 0; i < ch.length; i++) for (let j = i + 1; j < ch.length; j++) world.constraints.push(link(ch[i], ch[j]));

    const bones: [Particle, Particle][] = [[this.hip, this.neck], [this.neck, this.head]];
    for (let i = 0; i < 2; i++) {
      bones.push([this.neck, this.elbows[i]], [this.elbows[i], this.hands[i]], [this.hip, this.knees[i]], [this.knees[i], this.feet[i]]);
    }
    for (const [a, b] of bones) world.constraints.push(link(a, b));
    // Ragdoll stops: keep the figure from folding through itself.
    const stops: [Particle, Particle, number][] = [[this.head, this.hip, 0.85]];
    for (let i = 0; i < 2; i++) {
      stops.push([this.head, this.hands[i], 0.4], [this.hip, this.feet[i], 0.55], [this.head, this.knees[i], 0.7], [this.neck, this.knees[i], 0.6]);
    }
    for (const [a, b, s] of stops) world.constraints.push(link(a, b, 0.5, 1, false, s));

    const att = (a: Particle, b: Particle, stiff = 1) => {
      const c = link(a, b, stiff, 0, true);
      this.attach.push(c);
      world.constraints.push(c);
      return c;
    };
    att(this.hip, this.seat);
    for (const h of this.hands) att(h, this.bar, 0.8);
    for (const f of this.feet) att(f, this.peg, 0.6);
    this.poseBack = att(this.neck, this.rw, 0.25);
    this.poseFront = att(this.neck, this.fw, 0.25);
    this.poseBackLen = this.poseBack.len;
    this.poseFrontLen = this.poseFront.len;
    att(this.head, this.lid, 0.2);
    att(this.hat, this.head, 1);
    this.lastAngle = this.angle;
  }

  /** Frame angle in radians (0 = level, positive = nose down). */
  get angle(): number {
    return Math.atan2(this.fw.y - this.rw.y, this.fw.x - this.rw.x) - Math.atan2(3, 46);
  }

  get x(): number {
    return (this.rw.x + this.fw.x) / 2;
  }

  get y(): number {
    return (this.rw.y + this.fw.y) / 2;
  }

  /** Horizontal speed in px per second. */
  get speed(): number {
    return ((this.rw.x - this.rw.px + this.fw.x - this.fw.px) / 2) * 60;
  }

  get grounded(): boolean {
    return this.rw.contact || this.fw.contact;
  }

  /** Applies input before the physics step; returns true when a hop fired. */
  drive(c: Controls, dt: number, canHop: boolean): boolean {
    const { rw, fw } = this;
    if (c.throttle) {
      rw.omega = Math.min(MAX_OMEGA, rw.omega + ACCEL * dt);
    } else if (c.brake) {
      if (this.speed > 30) {
        rw.omega *= 0.86;
        fw.omega *= 0.86;
      } else {
        rw.omega = Math.max(REVERSE_OMEGA, rw.omega - ACCEL * 0.6 * dt);
      }
    } else {
      rw.omega *= 0.995;
    }

    this.lean += (c.lean - this.lean) * 0.2;
    const ax = fw.x - rw.x;
    const ay = fw.y - rw.y;
    const al = Math.hypot(ax, ay) || 1;
    const ux = ay / al;
    const uy = -ax / al;
    let spin = this.angle - this.lastAngle;
    if (spin > Math.PI) spin -= Math.PI * 2;
    if (spin < -Math.PI) spin += Math.PI * 2;
    // Air: a little gyroscopic damping keeps flips deliberate instead of random.
    const damp = this.grounded || !this.attached ? 0 : spin * 23 * 0.07;
    const k = (this.grounded ? 0.12 : 0.24) * -c.lean + damp;
    fw.x += ux * k;
    fw.y += uy * k;
    rw.x -= ux * k;
    rw.y -= uy * k;
    this.poseFront.len = this.poseFrontLen * (1 - 0.14 * this.lean);
    this.poseBack.len = this.poseBackLen * (1 + 0.1 * this.lean);

    if (c.hop && canHop && this.attached && this.groundSteps > 0) {
      const hx = ux * 0.35;
      const hy = -0.65 + uy * 0.35;
      const hl = Math.hypot(hx, hy);
      for (const p of [...this.chassis, ...this.rider, this.hat]) {
        p.px -= (hx / hl) * HOP_SPEED;
        p.py -= (hy / hl) * HOP_SPEED;
      }
      this.groundSteps = 0;
      return true;
    }
    return false;
  }

  /** Bookkeeping after the physics step. Returns a crash cause, landed flips, or nothing. */
  afterStep(): { crash?: CrashCause; flips?: number } {
    const result: { crash?: CrashCause; flips?: number } = {};
    const touching = this.rw.contact || this.fw.contact || this.b1.contact || this.b2.contact || this.lid.contact || this.spout.contact;
    const a = this.angle;
    let da = a - this.lastAngle;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    this.lastAngle = a;

    if (touching) {
      // A flip counts once a wheel touches down after a real jump, whichever wheel lands first.
      if (this.airSteps > 20 && (this.rw.contact || this.fw.contact)) {
        const turns = Math.floor((Math.abs(this.flipAccum) + 1.1) / (Math.PI * 2));
        if (turns > 0) result.flips = turns * Math.sign(this.flipAccum);
      }
      if (this.rw.contact || this.fw.contact || this.airSteps > 20) this.flipAccum = 0;
      this.airSteps = 0;
      this.groundSteps = Math.min(this.groundSteps + 1, 8);
    } else {
      this.airSteps++;
      this.flipAccum += da;
      if (this.groundSteps > 0) this.groundSteps--;
    }

    if (!this.attached) return result;
    const all = [...this.chassis, ...this.rider];
    if (all.some((p) => p.contactKind === 'goo')) result.crash = 'splosh';
    else if (this.head.contact || this.neck.contact || this.hat.contact) result.crash = 'bonk';
    else if (Math.hypot(this.hip.x - this.seat.x, this.hip.y - this.seat.y) > 11) result.crash = 'eject';
    else {
      const upside = Math.cos(a) < -0.2;
      const stuck = Math.cos(a) < 0.45 && Math.abs(this.speed) < 25;
      this.toppleSteps = (upside || stuck) && touching ? this.toppleSteps + 1 : 0;
      if (this.toppleSteps > (upside ? 30 : 75)) result.crash = 'topple';
    }
    return result;
  }

  /** Lets go of everything: Stickley becomes a ragdoll and the hat flies off. */
  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.hatOn = false;
    const keep = new Set(this.attach);
    this.world.constraints = this.world.constraints.filter((c) => !keep.has(c));
    this.hat.py += 5;
    this.hat.px += 1.5;
    this.rw.omega *= 0.5;
  }
}
