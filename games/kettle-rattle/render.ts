/** All drawing for Kettle Rattle: a maths-book page that scrolls, ballpoint track, felt-tip kettle kart, Stickley, HUD and menus. */
import type { Kart } from './rig';
import { PX_PER_M, TIERS, type Tier, type Track } from './track';
import type { Run, Save } from './game';
import {
  BLUE, FEINT, FELT_BLACK, GREEN, HILITE, MARGIN, ORANGE, PAPER, PENCIL, RED, ballpoint, boxPts, canvas, circlePts, felt,
  feltFill, hash, highlighter, noise, pencil, pencilHatch, ribbon, rng, textWidth, write, type Pt, type TextStyle,
} from './ink';
import {
  blit, doodleSprite, drawDoodle, drawPadlock, drawSmiley, drawSpeaker, drawTitle, dropletSprite, hatSprite, kettleSprite,
  puffSprites, stormSprite, wheelSprite, type Doodle, type Sprite,
} from './sprites';

export interface Puff { x: number; y: number; vx: number; vy: number; size: number; life: number; max: number }
export interface Toast { text: string; color: string; life: number; max: number; big: boolean }
export interface Burst { x: number; y: number; text: string; t: number }
export type Menu = 'main' | 'tracks' | 'howto';

export interface Frame {
  scene: 'title' | 'playing' | 'paused' | 'lost';
  run: Run;
  save: Save;
  selected: number;
  puffs: Puff[];
  toasts: Toast[];
  bursts: Burst[];
  shake: number;
  titleTime: number;
  muted: boolean;
  steamMax: number;
  menu: Menu;
  menuIndex: number;
  menuTime: number;
  resultChoice: number;
  hover: string | null;
}

export interface Hit { id: string; x: number; y: number; w: number; h: number }

interface Confetto { x: number; y: number; vx: number; vy: number; rot: number; vr: number; color: string; life: number }
interface P { x: number; y: number; angle?: number }
interface Rider {
  rw: P; fw: P; head: P; neck: P; hip: P; hat: P;
  elbows: P[]; hands: P[]; knees: P[]; feet: P[];
  attached: boolean;
}

const ZOOM = 1.15;
const PAGE = 600;
const RULE = 18;
const FELTS = [RED, GREEN, ORANGE];
const MENU = ['Ride', 'Tracks', 'How to', 'More games'];
const TAB_NAMES = ['Teacup', 'Biscuit', 'Thunder'];
const TAB_COLORS = ['#ffe45c', '#ff9fc2', '#a6e88f'];
const DOODLES: Doodle[][] = [
  ['rocket', 'teacup', 'tictactoe', 'teacher', 'sum', 'spiral'],
  ['biscuit', 'sum', 'rocket', 'cube', 'teacher', 'tictactoe'],
  ['rocket', 'teacher', 'star', 'sum', 'tictactoe', 'spiral'],
];

const LINES: Record<string, string[]> = {
  bonk: ['Stickley tried to headbutt the landscape.', 'The ground won that argument.', 'Helmet? He prefers a bobble hat.'],
  splosh: ['Went for a swim in the {goo}.', 'A dip in the {goo}. Delicious, but wet.', 'Kettle + {goo} = a very odd tea.'],
  topple: ['The kettle is now a turtle.', 'Wheels up! Stickley down.', 'Technically still parked.'],
  eject: ['Stickley left. The kart did not notice.', 'Unplanned dismount, perfect ten.', 'Seatbelts are for kettles, apparently.'],
  dry: ['The kettle ran dry. Time for a refill.', 'Out of steam. Out of puff. Out of luck.'],
};

export class Renderer {
  camX = 0;
  camY = 0;
  hits: Hit[] = [];
  private time = 0;
  private flash = 0;
  private nextBolt = 6;
  private bolt: Pt[] = [];
  private readonly confettiList: Confetto[] = [];
  private lineSeed = 0;
  private scarf: { x: number; y: number; px: number; py: number }[] = [];
  private hatSpin = 0;

  private readonly kettle: Sprite;
  private readonly wheels: [Sprite, Sprite];
  private readonly hats: [Sprite, Sprite];
  private readonly puffs: Sprite[];
  private readonly drop: Sprite;
  private readonly doodles = new Map<string, Sprite>();
  private readonly storms: Sprite[];
  private readonly hatchPat: CanvasPattern;
  private readonly grainPat: CanvasPattern;
  private gauge: HTMLCanvasElement | null = null;
  private desk: HTMLCanvasElement | null = null;
  private book: HTMLCanvasElement | null = null;

  constructor(private readonly ctx: CanvasRenderingContext2D, private readonly w: number, private readonly h: number) {
    this.kettle = kettleSprite();
    this.wheels = [wheelSprite(13, 600), wheelSprite(10, 620)];
    this.hats = [hatSprite(false), hatSprite(true)];
    this.puffs = puffSprites();
    this.drop = dropletSprite();
    this.storms = [stormSprite(701), stormSprite(733)];
    this.hatchPat = ctx.createPattern(hatchTile(), 'repeat')!;
    this.grainPat = ctx.createPattern(grainTile(), 'repeat')!;
  }

  private get vw(): number {
    return this.w / ZOOM;
  }

  private get vh(): number {
    return this.h / ZOOM;
  }

  hitAt(x: number, y: number): Hit | null {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const b = this.hits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }

  private hit(id: string, x: number, y: number, w: number, h: number): void {
    this.hits.push({ id, x, y, w, h });
  }

  resetCamera(run: Run): void {
    this.camX = run.kart.x - this.vw * 0.32;
    this.camY = run.kart.y - this.vh * 0.6;
    this.lineSeed = Math.floor(Math.random() * 1000);
    this.scarf = [];
    this.hatSpin = 0;
  }

  confetti(x: number, y: number): void {
    for (let i = 0; i < 60; i++) {
      this.confettiList.push({
        x, y, vx: (Math.random() - 0.5) * 420, vy: -150 - Math.random() * 380, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        color: FELTS[i % FELTS.length], life: 2.5 + Math.random(),
      });
    }
  }

  tick(dt: number, run: Run, title: boolean, lost = false): void {
    this.time += dt;
    const k = run.kart;
    if (!title) {
      const focus = k.attached ? { x: k.x, y: k.y } : { x: k.hip.x, y: k.hip.y };
      const look = k.attached ? Math.max(-60, Math.min(150, k.speed * 0.35)) : 0;
      const tx = focus.x - this.vw * (lost && run.endTimer > 0.6 ? 0.2 : 0.34) + look;
      const ty = focus.y - this.vh * 0.58;
      this.camX += (tx - this.camX) * 0.12;
      this.camY += (ty - this.camY) * 0.1;
    }
    for (const c of this.confettiList) {
      c.vy += 500 * dt;
      c.vx *= 0.99;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    while (this.confettiList.length && this.confettiList[0].life <= 0) this.confettiList.shift();
    if (!k.attached) this.hatSpin += dt * 9;
    this.stepScarf(k, dt);
    if (TIERS[run.tier].stars && !title) {
      this.flash *= 0.9;
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 5 + Math.random() * 7;
        this.flash = 1;
        const pts: Pt[] = [[120 + Math.random() * (this.w - 240), 70]];
        while (pts[pts.length - 1][1] < this.h * 0.42) {
          const p = pts[pts.length - 1];
          pts.push([p[0] + (Math.random() - 0.5) * 46, p[1] + 16 + Math.random() * 18]);
        }
        this.bolt = pts;
      }
    }
  }

  /** A five-link scarf that trails off Stickley's neck in the wind. */
  private stepScarf(k: Kart, dt: number): void {
    const n = k.neck;
    const s = this.scarf;
    if (!s.length || Math.hypot(s[0].x - n.x, s[0].y - n.y) > 80) {
      this.scarf = [];
      for (let i = 0; i < 6; i++) this.scarf.push({ x: n.x - i * 5, y: n.y + 2, px: n.x - i * 5, py: n.y + 2 });
      return;
    }
    s[0].px = s[0].x;
    s[0].py = s[0].y;
    s[0].x = n.x;
    s[0].y = n.y + 2;
    const wind = -Math.max(-1, Math.min(1, k.speed / 260)) * 0.9 * dt * 60;
    for (let i = 1; i < s.length; i++) {
      const p = s[i];
      const vx = (p.x - p.px) * 0.86;
      const vy = (p.y - p.py) * 0.86;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + wind + Math.sin(this.time * 11 + i) * 0.25;
      p.y += vy + 0.35;
    }
    for (let it = 0; it < 2; it++) {
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1];
        const b = s[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - 5) / d;
        b.x -= dx * f;
        b.y -= dy * f;
      }
    }
  }

  draw(f: Frame): void {
    const { ctx } = this;
    this.hits = [];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (f.scene === 'title') {
      this.title(f);
    } else {
      const tier = TIERS[f.run.tier];
      const sx = f.shake > 0.3 ? (Math.random() - 0.5) * f.shake : 0;
      const sy = f.shake > 0.3 ? (Math.random() - 0.5) * f.shake : 0;
      ctx.save();
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-this.camX + sx, -this.camY + sy);
      this.paper(f);
      ctx.restore();
      if (tier.stars) this.storm();
      ctx.save();
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-this.camX + sx, -this.camY + sy);
      this.trackLayer(f, tier);
      this.puffLayer(f.puffs);
      this.rider(f.run.kart, f.run.steam / f.steamMax, f.run.ticks, f.run.cause === 'splosh');
      this.burstLayer(f.bursts);
      this.confettiLayer();
      ctx.restore();
      this.hud(f, tier);
      if (f.scene === 'paused') this.paused(f);
      if (f.scene === 'lost') this.results(f, tier);
      this.toastLayer(f.toasts);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- paper

  private paper(f: Frame): void {
    const { ctx } = this;
    const x0 = this.camX - 20;
    const x1 = this.camX + this.vw + 20;
    const y0 = this.camY - 20;
    const y1 = this.camY + this.vh + 20;
    const ti = f.run.tier;
    ctx.fillStyle = PAPER;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = this.grainPat;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

    ctx.strokeStyle = FEINT;
    ctx.lineWidth = 1 / ZOOM;
    ctx.beginPath();
    for (let y = Math.ceil(y0 / RULE) * RULE; y < y1; y += RULE) {
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
    }
    ctx.stroke();
    if (ti === 1) {
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (let x = Math.ceil(x0 / RULE) * RULE; x < x1; x += RULE) {
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const track = f.run.track;
    for (let p = Math.floor(x0 / PAGE) - 1; p <= Math.floor(x1 / PAGE); p++) {
      const px = p * PAGE;
      const seed = p * 13 + ti * 101;
      const ground = (x: number) => track.heightAt(x);
      if (hash(seed * 7.7) < 0.55) this.rubbedOut(px, ground, seed);
      if (hash(seed * 3.3) < 0.2) this.coffeeRing(px + 260 + hash(seed) * 220, Math.min(ground(px + 300), ground(px + 450)) - 150, seed);
      const kind = DOODLES[ti][((p % 6) + 6) % 6];
      const dx = px + 150 + hash(seed * 2.1) * 300;
      const top = Math.min(ground(dx - 40), ground(dx), ground(dx + 40));
      this.doodle(kind, dx, top - 92 - hash(seed * 5.3) * 40, seed);

      if (px + 70 < x0 || px - 20 > x1) continue;
      ctx.strokeStyle = MARGIN;
      ctx.lineWidth = 1.2 / ZOOM;
      ctx.beginPath();
      ctx.moveTo(px + 56, y0);
      ctx.lineTo(px + 56, y1);
      ctx.stroke();
      const sh = ctx.createLinearGradient(px - 9, 0, px, 0);
      sh.addColorStop(0, 'rgba(70,60,40,0)');
      sh.addColorStop(1, 'rgba(70,60,40,0.13)');
      ctx.fillStyle = sh;
      ctx.fillRect(px - 9, y0, 9, y1 - y0);
      ctx.strokeStyle = '#d6cfbd';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, y0);
      ctx.lineTo(px, y1);
      ctx.stroke();
      for (const fy of [0.2, 0.5, 0.8]) {
        const hy = this.camY + this.vh * fy;
        ctx.fillStyle = '#ddd6c4';
        ctx.beginPath();
        ctx.arc(px + 20, hy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90,80,60,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px + 20, hy, 6.4, Math.PI * 0.8, Math.PI * 1.8);
        ctx.stroke();
      }
      if (hash(seed * 5.1) < 0.18) {
        const cx = px + 330 + hash(seed * 9) * 150;
        ctx.strokeStyle = 'rgba(120,110,90,0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, y0);
        ctx.lineTo(cx + 26, y1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 1.5, y0);
        ctx.lineTo(cx + 27.5, y1);
        ctx.stroke();
      }
    }
  }

  private doodle(kind: Doodle, x: number, y: number, seed: number): void {
    const key = `${kind}`;
    let s = this.doodles.get(key);
    if (!s) this.doodles.set(key, (s = doodleSprite(kind, 801 + this.doodles.size * 17)));
    blit(this.ctx, s, x, y, (hash(seed) - 0.5) * 0.3);
  }

  private rubbedOut(px: number, ground: (x: number) => number, seed: number): void {
    const { ctx } = this;
    const pts: Pt[] = [];
    const a = px + 120 + hash(seed) * 120;
    for (let x = a; x < a + 260; x += 20) pts.push([x, ground(x) - 34 - 22 * Math.sin((x - a) / 70 + seed)]);
    pencil(ctx, pts, { w: 1.4, alpha: 0.28, seed });
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 7;
    const r = rng(seed);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const x = a + 30 + r() * 200;
      const y = ground(x) - 40 - 22 * Math.sin((x - a) / 70 + seed);
      ctx.moveTo(x - 12, y + 9);
      ctx.lineTo(x + 12, y - 9);
    }
    ctx.stroke();
    ctx.restore();
  }

  private coffeeRing(x: number, y: number, seed: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(x, y, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ribbon(ctx, circlePts(x, y, 37, seed, 0.6), { w: 3, vary: 0.9, wob: 1.2, color: '#9a6a3a', alpha: 0.3, seed });
    ribbon(ctx, circlePts(x + 3, y - 2, 34, seed + 1, 0.3), { w: 1.4, vary: 0.9, wob: 1, color: '#9a6a3a', alpha: 0.2, seed: seed + 1 });
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#9a6a3a';
    ctx.beginPath();
    ctx.ellipse(x + 30, y + 30, 4, 3, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private storm(): void {
    const { ctx, w } = this;
    const off = this.camX * 0.12;
    for (let i = 0; i < 4; i++) {
      const span = w + 300;
      const x = ((((i * 260 - off) % span) + span) % span) - 150;
      blit(ctx, this.storms[i % 2], x, 138 + (i % 2) * 22 + Math.sin(this.time + i) * 2, 0, 0.8);
    }
    ctx.save();
    ctx.strokeStyle = PENCIL;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const x = ((i * 97 + this.time * 160 - off * 2) % (w + 40)) - 20;
      const y = 160 + ((i * 53 + this.time * 420) % (this.h - 160));
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 10);
    }
    ctx.stroke();
    ctx.restore();
    if (this.flash > 0.05 && this.bolt.length) {
      ctx.save();
      ctx.globalAlpha = this.flash;
      felt(ctx, this.bolt, { w: 6, color: ORANGE, seed: 3 });
      ballpoint(ctx, this.bolt, { w: 1.4, seed: 4 });
      ctx.globalAlpha = this.flash * 0.25;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = HILITE;
      ctx.fillRect(0, 0, w, this.h);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- track

  private trackLayer(f: Frame, tier: Tier): void {
    const { ctx } = this;
    const track = f.run.track;
    const pts = track.points;
    const x0 = this.camX - 60;
    const x1 = this.camX + this.vw + 60;
    const i0 = track.indexAt(x0);
    let i1 = i0;
    while (i1 < pts.length - 1 && pts[i1].x < x1) i1++;
    const ti = f.run.tier;

    // logs sit half-buried: draw them first so the ground line runs over their tops
    for (const pr of track.props) if (pr.kind === 'log' && pr.x < x1 && pr.x + pr.w > x0) this.log(pr.x + pr.h, pr.y, pr.h, pr.x);

    // pencil shading under the line, fading downward
    const bands: [number, number, number][] = [[0, 24, 0.85], [24, 50, 0.5], [50, 80, 0.26], [80, 118, 0.1]];
    const edge = (x: number, d: number) => (d === 0 ? 0 : d + 7 * noise(x / 38, d));
    ctx.fillStyle = this.hatchPat;
    for (const [a, b, alpha] of bands) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(pts[i0].x, pts[i0].y + edge(pts[i0].x, a));
      for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y + edge(pts[i].x, a));
      for (let i = i1; i >= i0; i--) ctx.lineTo(pts[i].x, pts[i].y + edge(pts[i].x, b));
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // goo pits: green felt-tip scribble with a pencilled label
    for (let i = i0; i < i1; i++) {
      const a = pts[i];
      if (a.kind !== 'goo') continue;
      this.goo(a.x, pts[i + 1].x, a.y, i, tier);
    }

    // the line itself, in ballpoint
    const line: Pt[] = [];
    for (let i = i0; i <= i1; i++) line.push([pts[i].x, pts[i].y]);
    ballpoint(ctx, line, { w: 2.3, world: true, taper: 0, blob: false, wob: 0.7, seed: 77, step: 4 });

    // tier dressing along the ground
    const cell = 34;
    for (let c = Math.floor(x0 / cell); c < x1 / cell; c++) {
      const hsh = hash(c * 1.37 + ti * 11);
      const gx = c * cell + hsh * cell;
      const pi = track.indexAt(gx);
      const pt = pts[pi];
      const nxt = pts[pi + 1];
      if (!nxt || pt.kind !== 'ground' || Math.abs(nxt.y - pt.y) > Math.abs(nxt.x - pt.x) * 0.6) continue;
      const gy = track.heightAt(gx);
      if (ti === 0 && hsh < 0.5) {
        for (let k = -1; k <= 1; k++) ballpoint(ctx, [[gx + k * 3, gy - 0.5], [gx + k * 3 + k * 1.5 + 0.5, gy - 5 - (k === 0 ? 2 : 0)]], { w: 1, seed: c * 3 + k, blob: false, wob: 0.2 });
        if (hsh < 0.07) this.daisy(gx + 8, gy - 12, c);
      } else if (ti === 1 && hsh < 0.35) {
        pencil(ctx, circlePts(gx, gy + 9 + hsh * 20, 3 + hsh * 6, c, 0.15, 0.7), { w: 1, alpha: 0.8, seed: c });
      } else if (ti === 2 && hsh < 0.25) {
        ballpoint(ctx, [[gx - 4, gy], [gx, gy - 7], [gx + 4, gy]], { w: 1, seed: c, blob: false });
      }
    }

    for (const pr of track.props) {
      if (pr.kind !== 'cube' || pr.x > x1 || pr.x + pr.w < x0) continue;
      this.cube(pr.x, pr.y, pr.w, pr.h, Math.round(pr.x));
    }
    for (let i = i0; i < i1; i++) if (pts[i].kind === 'spring') this.spring(pts[i].x, pts[i].y, pts[i + 1].x, f.run.ticks, i);

    const run = f.run;
    const signStart = Math.max(100, Math.ceil(x0 / PX_PER_M / 100) * 100);
    for (let m = signStart; m * PX_PER_M < x1; m += 100) if (m !== tier.goal) this.sign(m * PX_PER_M, track.heightAt(m * PX_PER_M), `${m} m`, m);
    const goalX = tier.goal * PX_PER_M;
    if (goalX > x0 - 100 && goalX < x1 + 100) this.goalArch(goalX, track.heightAt(goalX), tier.goal);
    const best = f.save.best[run.tier] ?? 0;
    const bestX = best * PX_PER_M;
    if (best > 0 && bestX > x0 && bestX < x1) this.bestFlag(bestX, track.heightAt(bestX));

    for (const d of track.droplets) {
      if (d.taken || d.x < x0 || d.x > x1) continue;
      blit(ctx, this.drop, d.x, d.y + Math.sin(this.time * 3 + d.x) * 3, Math.sin(this.time * 2 + d.x) * 0.08);
    }
  }

  private daisy(x: number, y: number, seed: number): void {
    const { ctx } = this;
    pencil(ctx, [[x, y], [x - 1, y + 12]], { w: 1, seed });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ballpoint(ctx, circlePts(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 2.4, seed + k, 0.1), { w: 0.9, seed: seed + k, blob: false });
    }
    felt(ctx, [[x - 1, y], [x + 1, y + 0.5]], { w: 3.5, color: ORANGE, seed });
  }

  private goo(xa: number, xb: number, y: number, i: number, tier: Tier): void {
    const { ctx } = this;
    const pts: Pt[] = [];
    let up = true;
    for (let x = xa + 2; x < xb - 1; x += 4.5) {
      pts.push([x, up ? y - 13 + noise(x / 9, i) * 2 + Math.sin(this.time * 2 + x * 0.1) : y + 1]);
      up = !up;
    }
    felt(ctx, pts, { w: 4.2, color: GREEN, seed: i, world: true });
    felt(ctx, pts.map(([px, py]) => [px + 2.2, py + 1.5] as Pt), { w: 3, color: GREEN, seed: i + 1, alpha: 0.6, world: true });
    for (let k = 0; k < 3; k++) {
      const span = Math.max(10, xb - xa - 20);
      const bx = xa + 10 + ((k * 47 + this.time * 14) % span);
      const by = y - 16 - ((this.time * 12 + k * 9) % 18);
      ballpoint(ctx, circlePts(bx, by, 2 + (k % 2), i * 5 + k, 0.1), { w: 0.9, seed: k, blob: false });
    }
    const mid = (xa + xb) / 2;
    write(ctx, `${tier.gooName}!`, mid - 4, y - 58, { size: 9, pen: 'pencil', seed: i });
    pencil(ctx, [[mid + 2, y - 46], [mid - 4, y - 32], [mid - 8, y - 20]], { w: 1, seed: i + 3 });
    pencil(ctx, [[mid - 12, y - 25], [mid - 8, y - 19], [mid - 3, y - 23]], { w: 1, seed: i + 4 });
  }

  private spring(x1: number, y: number, x2: number, ticks: number, seed: number): void {
    const { ctx } = this;
    const squash = Math.sin(ticks * 0.3) * 1.5;
    ballpoint(ctx, [[x1, y + 0.5], [x2, y + 0.5]], { w: 1.8, seed, blob: false });
    const coil: Pt[] = [];
    const L = x2 - x1 - 12;
    const top = y - 14 - squash;
    for (let t = 0; t <= 1.0001; t += 1 / 90) {
      const th = t * Math.PI * 2 * 5;
      coil.push([x1 + 6 + t * L - 3.6 * Math.sin(th), (y + top) / 2 + ((y - top) / 2 - 1) * Math.cos(th)]);
    }
    ballpoint(ctx, coil, { w: 1.3, seed: seed + 1, blob: false, wob: 0.3 });
    const board = new Path2D();
    board.rect(x1 - 1, top - 4, x2 - x1 + 2, 4);
    ctx.fillStyle = PAPER;
    ctx.fill(board);
    pencilHatch(ctx, board, [x1, top - 4, x2, top], { spacing: 2, alpha: 0.7, seed });
    for (const s of boxPts(x1 - 1, top - 4, x2 - x1 + 2, 4, seed)) ballpoint(ctx, s, { w: 1.4, seed: seed + 3, blob: false });
    write(ctx, 'boing', (x1 + x2) / 2, top - 9, { size: 8, pen: 'pencil', seed }, 'center');
  }

  private cube(x: number, y: number, w: number, h: number, seed: number): void {
    const { ctx } = this;
    const d = 7;
    const front = new Path2D();
    front.rect(x, y - h, w, h);
    const side = new Path2D();
    side.moveTo(x + w, y - h);
    side.lineTo(x + w + d, y - h - d * 0.7);
    side.lineTo(x + w + d, y - d * 0.7);
    side.lineTo(x + w, y);
    side.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill(front);
    ctx.fill(side);
    pencilHatch(ctx, side, [x + w, y - h - d, x + w + d, y], { spacing: 1.8, angle: 1.35, alpha: 0.75, seed });
    pencilHatch(ctx, front, [x, y - h, x + w, y], { spacing: 7, angle: 0.4, alpha: 0.18, seed: seed + 1 });
    const pw = { w: 1.4, alpha: 0.95 };
    pencil(ctx, [[x, y], [x, y - h], [x + w, y - h], [x + w, y]], { ...pw, seed });
    pencil(ctx, [[x, y - h], [x + d, y - h - d * 0.7], [x + w + d, y - h - d * 0.7], [x + w, y - h]], { ...pw, seed: seed + 2 });
    pencil(ctx, [[x + w + d, y - h - d * 0.7], [x + w + d, y - d * 0.7], [x + w, y]], { ...pw, seed: seed + 3 });
    const r = rng(seed);
    ctx.fillStyle = PENCIL;
    for (let i = 0; i < 7; i++) ctx.fillRect(x + 4 + r() * (w - 8), y - h + 4 + r() * (h - 8), 1.2, 1.2);
    write(ctx, 'sugar', x + w / 2, y - h / 2 + 3, { size: 6, pen: 'pencil', seed }, 'center');
  }

  private log(cx: number, cy: number, r: number, seed: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - r - 4, cy - r - 4, r * 2 + 8, r + 5);
    ctx.clip();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2);
    ctx.fill();
    const ring = new Path2D();
    ring.arc(cx, cy, r, 0, Math.PI * 2);
    ring.arc(cx, cy, r * 0.78, 0, Math.PI * 2, true);
    pencilHatch(ctx, ring, [cx - r, cy - r, cx + r, cy], { spacing: 1.6, angle: 1.9, alpha: 0.8, seed });
    const sp: Pt[] = [];
    for (let i = 0; i < 46; i++) sp.push([cx + 0.6 + Math.cos(i * 0.42) * i * r * 0.016, cy + Math.sin(i * 0.42) * i * r * 0.015]);
    ballpoint(ctx, sp, { w: 0.9, seed, blob: false, wob: 0.2 });
    ballpoint(ctx, circlePts(cx, cy, r * 0.78, seed + 1, 0.1), { w: 1, seed: seed + 2, blob: false });
    ballpoint(ctx, [[cx + r * 0.2, cy - r * 0.15], [cx + r * 0.7, cy - r * 0.6]], { w: 0.8, seed: seed + 3, blob: false });
    ctx.restore();
  }

  private sign(x: number, y: number, label: string, m: number): void {
    const { ctx } = this;
    pencil(ctx, [[x, y + 2], [x + 1, y - 46]], { w: 1.6, alpha: 0.95, seed: m });
    ballpoint(ctx, [[x + 1, y - 46], [x + 22, y - 41], [x + 1, y - 35]], { w: 1.4, seed: m + 1 });
    write(ctx, label, x + 4, y - 50, { size: 9, seed: m });
  }

  private goalArch(x: number, y: number, goal: number): void {
    const { ctx } = this;
    for (const [px, s] of [[x - 64, 1], [x + 62, 2]]) {
      pencil(ctx, [[px, y + 2], [px + s - 1.5, y - 140]], { w: 2.2, alpha: 1, seed: 900 + s });
      pencil(ctx, [[px + 3, y + 2], [px + s + 1.5, y - 140]], { w: 1.2, alpha: 0.8, seed: 910 + s });
    }
    const top: Pt[] = [];
    const bot: Pt[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const bx = x - 64 + t * 127;
      const sag = Math.sin(t * Math.PI) * 8;
      const flap = Math.sin(this.time * 3 + t * 5) * 1.6;
      top.push([bx, y - 140 + sag + flap]);
      bot.push([bx, y - 108 + sag + flap * 1.3]);
    }
    const cloth = new Path2D();
    top.forEach(([px, py], i) => (i ? cloth.lineTo(px, py) : cloth.moveTo(px, py)));
    for (let i = bot.length - 1; i >= 0; i--) cloth.lineTo(bot[i][0], bot[i][1]);
    cloth.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill(cloth);
    feltFill(ctx, cloth, [x - 66, y - 142, x + 66, y - 98], ORANGE, { angle: -0.25, spacing: 3, seed: 920 });
    ballpoint(ctx, top, { w: 1.8, seed: 921 });
    ballpoint(ctx, bot, { w: 1.8, seed: 922 });
    write(ctx, `${goal} m!!`, x, y - 115, { size: 16, seed: 923, climb: 0.6 }, 'center');
  }

  private bestFlag(x: number, y: number): void {
    const { ctx } = this;
    pencil(ctx, [[x, y + 2], [x + 1, y - 62]], { w: 1.6, alpha: 1, seed: 950 });
    highlighter(ctx, x + 2, y - 62, 36, 16, 951);
    ballpoint(ctx, [[x + 1, y - 62], [x + 38, y - 58], [x + 36, y - 47], [x + 1, y - 46]], { w: 1.3, seed: 952 });
    write(ctx, 'best', x + 6, y - 50, { size: 9, seed: 953 });
  }

  // ----------------------------------------------------------------- rider

  private rider(k: Rider, steamRatio: number, ticks: number, goo: boolean, kettleScale = 1): void {
    const { ctx } = this;
    const ang = Math.atan2(k.fw.y - k.rw.y, k.fw.x - k.rw.x) - Math.atan2(3, 46);
    this.limb(k.hip, k.knees[1], k.feet[1], 0.45, 31);
    this.limb(k.neck, k.elbows[1], k.hands[1], 0.45, 32);
    this.drawScarf();

    const rumble = k.attached ? Math.sin(ticks * 0.9) * 0.6 : 0;
    ctx.save();
    ctx.translate(k.rw.x, k.rw.y);
    ctx.rotate(ang);
    ctx.translate(0, rumble);
    blit(ctx, this.kettle, 0, 0, 0, kettleScale);
    const na = Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, steamRatio))) + Math.sin(this.time * 31) * 0.06;
    ballpoint(ctx, [[14, -22], [14 + Math.cos(na) * 4.8, -22 + Math.sin(na) * 4.8]], { w: 1.1, color: RED, seed: 5, blob: false, wob: 0 });
    ctx.restore();

    blit(ctx, this.wheels[0], k.rw.x, k.rw.y, k.rw.angle ?? 0);
    blit(ctx, this.wheels[1], k.fw.x, k.fw.y, k.fw.angle ?? 0);

    this.limb(k.hip, k.knees[0], k.feet[0], 1, 33);
    const torso: Pt[] = [[k.hip.x, k.hip.y], [k.neck.x, k.neck.y]];
    const hx = k.head.x - k.neck.x;
    const hy = k.head.y - k.neck.y;
    const hl = Math.hypot(hx, hy) || 1;
    torso.push([k.head.x - (hx / hl) * 7.5, k.head.y - (hy / hl) * 7.5]);
    felt(ctx, torso, { w: 2.8, color: FELT_BLACK, seed: 34, taper: 0.05 });
    this.limb(k.neck, k.elbows[0], k.hands[0], 1, 35);
    this.head(k, goo);
  }

  private limb(a: P, b: P, c: P, alpha: number, seed: number): void {
    felt(this.ctx, [[a.x, a.y], [b.x, b.y], [c.x, c.y]], { w: 2.6, color: FELT_BLACK, seed, alpha, taper: 0.06, wob: 0.3 });
  }

  private drawScarf(): void {
    const s = this.scarf;
    if (s.length < 2) return;
    const { ctx } = this;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i < s.length; i++) {
      const a = s[Math.max(0, i - 1)];
      const b = s[Math.min(s.length - 1, i + 1)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / d;
      const ny = (b.x - a.x) / d;
      const wd = 2.6 - i * 0.15;
      left.push([s[i].x + nx * wd, s[i].y + ny * wd]);
      right.push([s[i].x - nx * wd, s[i].y - ny * wd]);
    }
    const strip = new Path2D();
    left.forEach(([x, y], i) => (i ? strip.lineTo(x, y) : strip.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) strip.lineTo(right[i][0], right[i][1]);
    strip.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill(strip);
    for (let i = 1; i < s.length; i += 2) pencil(ctx, [left[i], right[i]], { w: 2.2, alpha: 0.8, seed: 40 + i });
    ballpoint(ctx, left, { w: 1.1, seed: 47, blob: false, wob: 0.2 });
    ballpoint(ctx, right, { w: 1.1, seed: 48, blob: false, wob: 0.2 });
    const e = s[s.length - 1];
    const p = s[s.length - 2];
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    for (let k = -1; k <= 1; k++) ballpoint(ctx, [[e.x + k * 1.6, e.y], [e.x + dx * 0.7 + k * 2.2, e.y + dy * 0.7 + 1]], { w: 0.8, seed: 49 + k, blob: false, wob: 0.1 });
  }

  private head(k: Rider, goo: boolean): void {
    const { ctx } = this;
    const h = k.head;
    const up = Math.atan2(h.y - k.neck.y, h.x - k.neck.x) + Math.PI / 2;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(up);
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    felt(ctx, circlePts(0, 0, 8, 61, 0.12), { w: 2.2, color: FELT_BLACK, seed: 62, taper: 0.1, step: 2 });
    // the "7" nose sticks out of the front of the head
    felt(ctx, [[5.5, -2.5], [11, -2], [7.2, 2.4]], { w: 1.7, color: FELT_BLACK, seed: 63, taper: 0.1, step: 1.5 });
    ctx.fillStyle = FELT_BLACK;
    if (k.attached) {
      for (const [ex, ey] of [[1.2, -3], [4.6, -3.4]]) {
        ctx.beginPath();
        ctx.arc(ex, ey, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      felt(ctx, [[1.5, 3.8], [3.5, 4.6], [5.4, 4]], { w: 1.2, color: FELT_BLACK, seed: 64, step: 1 });
    } else {
      for (const [ex, ey, s] of [[1.2, -3, 0], [4.8, -3.4, 1]]) {
        if ((this.lineSeed + s) % 3 === 0) {
          const sp: Pt[] = [];
          for (let i = 0; i < 14; i++) sp.push([ex + Math.cos(i * 0.9) * i * 0.14, ey + Math.sin(i * 0.9) * i * 0.14]);
          ballpoint(ctx, sp, { w: 0.7, color: FELT_BLACK, seed: 66, blob: false, wob: 0 });
        } else {
          felt(ctx, [[ex - 1.4, ey - 1.4], [ex + 1.4, ey + 1.4]], { w: 1, color: FELT_BLACK, seed: 67, step: 1 });
          felt(ctx, [[ex + 1.4, ey - 1.4], [ex - 1.4, ey + 1.4]], { w: 1, color: FELT_BLACK, seed: 68, step: 1 });
        }
      }
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = FELT_BLACK;
      ctx.beginPath();
      ctx.ellipse(3.6, 4.4, 1.4, 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (!k.attached) {
      for (let i = 0; i < 3; i++) {
        const t = this.time * 4 + (i * Math.PI * 2) / 3;
        const sx = h.x + Math.cos(t) * 14;
        const sy = h.y - 15 + Math.sin(t) * 4;
        const pts: Pt[] = [];
        for (let j = 0; j <= 5; j++) {
          const a = -Math.PI / 2 + j * ((Math.PI * 4) / 5) + t * 0.3;
          pts.push([sx + Math.cos(a) * 4, sy + Math.sin(a) * 4]);
        }
        ballpoint(ctx, pts, { w: 1, seed: 70 + i, blob: false, wob: 0.1 });
      }
    }

    if (k.attached) {
      blit(ctx, this.hats[goo ? 1 : 0], h.x + Math.sin(up) * 6, h.y - Math.cos(up) * 6, up);
    } else {
      blit(ctx, this.hats[goo ? 1 : 0], k.hat.x, k.hat.y, this.hatSpin);
    }
  }

  // -------------------------------------------------------------- effects

  private puffLayer(puffs: Puff[]): void {
    const { ctx } = this;
    puffs.forEach((p, i) => {
      const t = p.life / p.max;
      if (i % 3 && p.size < 5) return;
      ctx.globalAlpha = Math.min(1, t * 1.6) * 0.75;
      blit(ctx, this.puffs[i % 3], p.x, p.y, i * 0.7, (p.size * (1.8 - t)) / 9);
    });
    ctx.globalAlpha = 1;
  }

  private burstLayer(bursts: Burst[]): void {
    const { ctx } = this;
    for (const b of bursts) {
      if (b.t > 1.8) continue;
      const s = b.t < 0.12 ? (b.t / 0.12) * 1.15 : 1 + Math.sin(b.t * 10) * 0.025;
      const alpha = b.t > 1.4 ? 1 - (b.t - 1.4) / 0.4 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(b.x, b.y - 34 - b.t * 10);
      ctx.scale(s, s);
      ctx.rotate(-0.1);
      const pts: Pt[] = [];
      const n = 18;
      for (let i = 0; i <= n; i++) {
        const r = i % 2 ? 26 : 40 + hash(i * 3.3) * 10;
        const t = (i / n) * Math.PI * 2;
        pts.push([Math.cos(t) * r * 1.5, Math.sin(t) * r * 0.82]);
      }
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
      ballpoint(ctx, pts, { w: 1.8, seed: 81 });
      write(ctx, b.text, 0, 10, { size: 22, pen: 'felt', color: RED, seed: 82, slant: 0.15, climb: 0.8 }, 'center');
      ctx.restore();
    }
  }

  private confettiLayer(): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineWidth = 3;
    for (const c of this.confettiList) {
      ctx.strokeStyle = c.color;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(c.x - Math.cos(c.rot) * 4, c.y - Math.sin(c.rot) * 4);
      ctx.lineTo(c.x + Math.cos(c.rot) * 4, c.y + Math.sin(c.rot) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private toastLayer(toasts: Toast[]): void {
    const { ctx } = this;
    toasts.forEach((t, i) => {
      const age = t.max - t.life;
      const pop = age < 0.12 ? age / 0.12 : 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life / 0.4);
      ctx.translate(this.w / 2, 118 + i * 30 - (1 - pop) * 8);
      ctx.rotate((hash(t.text.length * 3.7 + i) - 0.5) * 0.08);
      if (t.big) {
        write(ctx, t.text, 0, 0, { size: 26, pen: 'felt', color: RED, seed: 91, climb: 0.5 }, 'center');
        const w2 = textWidth(t.text, 26) / 2;
        ballpoint(ctx, [[-w2, 9], [w2, 5]], { w: 1.8, seed: 92 });
      } else write(ctx, t.text, 0, 0, { size: 15, seed: 93 }, 'center');
      ctx.restore();
    });
  }

  // ------------------------------------------------------------------ HUD

  private hud(f: Frame, tier: Tier): void {
    const { ctx, w, h } = this;
    const run = f.run;
    const best = f.save.best[run.tier] ?? 0;
    const dist = `${run.distance} m`;
    const dw = textWidth(dist, 26);
    highlighter(ctx, 16, 22, dw + 18, 34, 7);
    write(ctx, dist, 24, 52, { size: 26, seed: 8 });
    write(ctx, `best: ${Math.max(best, run.distance)} m`, 26, 78, { size: 11, pen: 'pencil', seed: 9 });
    write(ctx, `flips: ${run.flips}`, 26, 96, { size: 10, pen: 'pencil', seed: 10 });

    // pencilled ruler from start to goal
    const cleared = f.save.cleared[run.tier];
    const bx = 270;
    const bw = 260;
    write(ctx, cleared ? `${tier.name} (done! now just go far)` : tier.name, bx + bw / 2, 26, { size: 11, pen: 'pencil', seed: 11 + run.tier }, 'center');
    pencil(ctx, [[bx, 40], [bx + bw, 39]], { w: 1.2, alpha: 0.9, seed: 12 });
    for (let i = 0; i <= 10; i++) pencil(ctx, [[bx + (bw * i) / 10, 40 - (i % 5 ? 3 : 6)], [bx + (bw * i) / 10, 40]], { w: 0.9, alpha: 0.85, seed: 13 + i });
    write(ctx, '0', bx - 3, 56, { size: 8, pen: 'pencil', seed: 30 });
    write(ctx, `${tier.goal}`, bx + bw, 56, { size: 8, pen: 'pencil', seed: 31 }, 'center');
    const prog = Math.min(1, run.distance / tier.goal);
    const mx = bx + bw * prog;
    ballpoint(ctx, [[mx - 3.5, 36], [mx + 3.5, 43]], { w: 1.5, color: RED, seed: 32, blob: false });
    ballpoint(ctx, [[mx + 3.5, 36], [mx - 3.5, 43]], { w: 1.5, color: RED, seed: 33, blob: false });

    this.steamGauge(w - 62, 60, run.steam / f.steamMax, f.scene === 'playing');

    if (f.scene === 'playing' && run.ticks < 60 * 6) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (60 * 6 - run.ticks) / 60);
      write(ctx, '↑ steam   ↓ brake   ← → lean   space hop   P pause', w / 2, h - 20, { size: 12, seed: 40 }, 'center');
      ctx.restore();
    }
    drawSpeaker(ctx, w - 34, h - 26, f.muted, 0.9);
    this.hit('sound', w - 52, h - 44, 40, 36);
  }

  private steamGauge(cx: number, cy: number, ratio: number, live: boolean): void {
    const { ctx } = this;
    const R = 40;
    if (!this.gauge) {
      const c = canvas(120, 120);
      const g = c.getContext('2d')!;
      g.translate(60, 60);
      g.lineCap = 'round';
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(0, 0, R, 0, Math.PI * 2);
      g.fill();
      const zone: Pt[] = [];
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI * (0.75 + 0.3 * (k / 10));
        zone.push([Math.cos(a) * (R - 6), Math.sin(a) * (R - 6)]);
      }
      felt(g, zone, { w: 7, color: RED, seed: 501 });
      ballpoint(g, circlePts(0, 0, R, 502, 0.14), { w: 2, seed: 503 });
      ballpoint(g, circlePts(0, 0, R - 3, 504, 0.08), { w: 1, seed: 505, blob: false });
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI * (0.75 + 1.5 * (i / 20));
        const r0 = i % 4 === 0 ? R - 12 : R - 9;
        ballpoint(g, [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * (R - 5), Math.sin(a) * (R - 5)]], { w: i % 4 ? 0.8 : 1.3, seed: 510 + i, blob: false, wob: 0.1 });
        if (i % 4 === 0) {
          const n = `${i * 5}`;
          write(g, n, Math.cos(a) * (R - 20), Math.sin(a) * (R - 20) + 3.5, { size: 7, seed: 530 + i, w: 1 }, 'center');
        }
      }
      write(g, 'steam', 0, 31, { size: 7, pen: 'pencil', seed: 540 }, 'center');
      this.gauge = c;
    }
    ctx.drawImage(this.gauge, cx - 60, cy - 60);
    const wob = live ? noise(this.time * 9, 3) * 0.05 + Math.sin(this.time * 47) * 0.015 : 0;
    const a = Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, ratio))) + wob;
    ballpoint(ctx, [[cx - Math.cos(a) * 5, cy - Math.sin(a) * 5], [cx + Math.cos(a) * (R - 10), cy + Math.sin(a) * (R - 10)]], { w: 2, seed: 550, blob: false, wob: 0 });
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    if (ratio < 0.2 && live && Math.sin(this.time * 9) > -0.3) {
      write(ctx, 'LOW!', cx - 70, cy + 34, { size: 14, pen: 'felt', color: RED, seed: 560 }, 'center');
      write(ctx, 'grab water', cx - 70, cy + 52, { size: 9, pen: 'pencil', seed: 561 }, 'center');
    }
  }

  private option(id: string, label: string, x: number, y: number, size: number, selected: boolean, seed: number, boxed = true): void {
    const { ctx } = this;
    const tw = textWidth(label, size);
    if (boxed) for (const s of boxPts(x - 10, y - size - 9, tw + 20, size + 18, seed)) ballpoint(ctx, s, { w: 1.4, seed: seed + s.length, blob: false });
    write(ctx, label, x, y, { size, seed });
    if (selected) {
      ballpoint(ctx, circlePts(x + tw / 2, y - size / 2, tw / 2 + 18, seed + 9, 0.22, (size + 18) / (tw + 36)), { w: 1.8, color: RED, seed: seed + 10 });
      ballpoint(ctx, [[x - 30, y - size * 0.45], [x - 24, y - 2], [x - 14, y - size - 6]], { w: 2, color: RED, seed: seed + 11 });
    }
    this.hit(id, x - 14, y - size - 12, tw + 28, size + 24);
  }

  private paused(f: Frame): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(251,250,243,0.78)';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2 - 50;
    for (let k = 0; k < 3; k++) pencil(ctx, circlePts(cx, cy, 52 + k * 1.5, 600 + k, 0.2), { w: 1.6, alpha: 0.9, seed: 610 + k });
    for (const bx of [-16, 8]) {
      const bar = new Path2D();
      bar.rect(cx + bx, cy - 24, 10, 48);
      pencilHatch(ctx, bar, [cx + bx, cy - 24, cx + bx + 10, cy + 24], { spacing: 1.8, alpha: 0.9, seed: 620 + bx });
      pencil(ctx, [[cx + bx, cy - 24], [cx + bx + 10, cy - 24], [cx + bx + 10, cy + 24], [cx + bx, cy + 24], [cx + bx, cy - 25]], { w: 1.4, alpha: 1, seed: 630 + bx });
    }
    write(ctx, 'paused', cx, cy + 92, { size: 28, seed: 640, climb: 0.4 }, 'center');
    this.option('resume', 'carry on (P)', w / 2 - 230, h - 50, 16, f.hover === 'resume', 650);
    this.option('tracks', 'tracks (Esc)', w / 2 - 40, h - 50, 16, f.hover === 'tracks', 660);
    this.option('more', 'more games', w / 2 + 130, h - 50, 16, f.hover === 'more', 670);
  }

  private results(f: Frame, tier: Tier): void {
    const run = f.run;
    const t = run.endTimer - 0.9;
    if (t < 0) return;
    const { ctx, w, h } = this;
    const best = f.save.best[run.tier] ?? 0;
    const nw = 290;
    const nh = 262;
    const s = t < 0.1 ? 1.3 - 0.3 * (t / 0.1) : 1 + Math.max(0, Math.sin((t - 0.1) * 30) * 0.02 * Math.exp(-(t - 0.1) * 10));
    const rot = -0.04 + (hash(this.lineSeed) - 0.5) * 0.03;
    const cx = w * 0.68;
    const cy = h * 0.53;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.translate(-nw / 2, -nh / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(60,50,20,0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fdf07c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(nw, 0);
    ctx.lineTo(nw, nh - 22);
    ctx.lineTo(nw - 24, nh);
    ctx.lineTo(0, nh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(200,170,40,0.18)';
    ctx.fillRect(0, 0, nw, 26);
    ctx.fillStyle = '#efd95a';
    ctx.beginPath();
    ctx.moveTo(nw, nh - 22);
    ctx.lineTo(nw - 24, nh);
    ctx.lineTo(nw - 20, nh - 19);
    ctx.closePath();
    ctx.fill();

    const pb = run.newBest && run.distance === best && run.distance > 0;
    const verdict = run.clearedNow ? 'Made it!!' : pb ? 'New best!!' : run.distance >= tier.goal * 0.5 ? 'Not bad.' : run.distance >= 40 ? 'Meh.' : 'Ouch.';
    const mood: 1 | 0 | -1 = run.clearedNow || pb ? 1 : run.distance >= 40 ? 0 : -1;
    write(ctx, `${run.distance} m.`, 24, 66, { size: 32, seed: 700 + run.distance, climb: 0.5 });
    const dw = textWidth(`${run.distance} m.`, 32);
    felt(ctx, [[22, 76], [24 + dw * 0.5, 74], [26 + dw, 71]], { w: 3, color: RED, seed: 701 });
    write(ctx, verdict, 26, 104, { size: 19, seed: 702 });
    write(ctx, `Flips: ${run.flips}`, 26, 132, { size: 15, seed: 703 });
    write(ctx, `water: ${run.water}`, 132, 132, { size: 10, pen: 'pencil', seed: 704 });
    drawSmiley(ctx, nw - 46, 50, mood, 710);
    if (pb) for (let k = 0; k < 2; k++) felt(ctx, circlePts(nw - 46, 50, 22 + k * 2, 720 + k, 0.2), { w: 1.6, color: ORANGE, seed: 721 + k });

    const pool = LINES[run.cause ?? 'bonk'];
    const line = pool[(this.lineSeed + run.distance) % pool.length].replace('{goo}', tier.gooName);
    let y = 158;
    for (const l of wrap(line, 10, nw - 48)) {
      write(ctx, l, 26, y, { size: 10, pen: 'pencil', seed: 730 });
      y += 16;
    }
    let msg: string;
    if (run.clearedNow) {
      const next = TIERS[run.tier + 1];
      msg = next ? `${next.name} is open now!` : 'Every track done. Respect.';
    } else if (f.save.cleared[run.tier]) msg = 'Track done. Beat your best.';
    else msg = `${Math.max(0, tier.goal - run.distance)} m to go till ${tier.goal} m`;
    write(ctx, msg, 26, y + 2, { size: 10, pen: run.clearedNow ? 'ball' : 'pencil', color: run.clearedNow ? GREEN : undefined, seed: 740 });

    ctx.restore();
    // options sit on the note; their hit boxes are kept unrotated, which is close enough at this angle
    const ox = cx - nw / 2;
    const oy = cy + nh / 2 - 26;
    const ready = run.endTimer > 0.7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.translate(-cx, -cy);
    this.option('again', 'Again?', ox + 40, oy, 18, ready && f.resultChoice === 0, 750, false);
    this.option('tracks', 'Tracks', ox + 160, oy, 18, ready && f.resultChoice === 1, 760, false);
    ctx.restore();
    write(ctx, 'more games', cx + nw / 2 - 6, cy + nh / 2 + 26, { size: 10, pen: 'pencil', seed: 770 }, 'right');
    this.hit('more', cx + nw / 2 - 80, cy + nh / 2 + 10, 80, 22);
  }

  // ---------------------------------------------------------------- title

  private buildBook(): void {
    const { w, h } = this;
    const L = 16;
    const S = 520;
    const R = 772;
    const T = 26;
    const desk = canvas(w, h);
    const d = desk.getContext('2d')!;
    d.fillStyle = '#6f5a45';
    d.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 34; i++) {
      const y = r() * h;
      d.strokeStyle = r() < 0.5 ? 'rgba(40,25,10,0.22)' : 'rgba(255,230,190,0.08)';
      d.lineWidth = 1 + r() * 2;
      d.beginPath();
      d.moveTo(0, y);
      for (let x = 0; x <= w; x += 40) d.lineTo(x, y + Math.sin(x / 90 + i) * 3 + (r() - 0.5));
      d.stroke();
    }
    // compass-scratched initials in the desk
    d.strokeStyle = 'rgba(30,18,8,0.35)';
    d.lineWidth = 1;
    d.beginPath();
    d.moveTo(784, 380);
    d.lineTo(792, 372);
    d.moveTo(786, 372);
    d.lineTo(791, 384);
    d.stroke();
    d.save();
    d.shadowColor = 'rgba(0,0,0,0.45)';
    d.shadowBlur = 14;
    d.shadowOffsetX = 4;
    d.shadowOffsetY = 6;
    d.fillStyle = '#e9e4d6';
    d.fillRect(L - 4, T - 2, R - L + 9, h);
    d.restore();
    for (let k = 0; k < 4; k++) {
      d.strokeStyle = 'rgba(120,110,90,0.5)';
      d.lineWidth = 0.8;
      d.beginPath();
      d.moveTo(L - 3 + k * 0.8, T + 2);
      d.lineTo(L - 3 + k * 0.8, h);
      d.moveTo(R + 4 - k * 0.8, T + 2);
      d.lineTo(R + 4 - k * 0.8, h);
      d.stroke();
    }
    this.desk = desk;

    const book = canvas(w, h);
    const b = book.getContext('2d')!;
    b.lineCap = 'round';
    b.lineJoin = 'round';
    b.fillStyle = PAPER;
    b.fillRect(L, T, R - L, h - T);
    b.fillStyle = b.createPattern(grainTile(), 'repeat')!;
    b.fillRect(L, T, R - L, h - T);
    b.strokeStyle = FEINT;
    b.lineWidth = 1;
    b.beginPath();
    for (let y = T + 40; y < h; y += RULE) {
      b.moveTo(L, y + 0.5);
      b.lineTo(R, y + 0.5);
    }
    b.stroke();
    b.strokeStyle = MARGIN;
    b.beginPath();
    b.moveTo(L + 56.5, T);
    b.lineTo(L + 56.5, h);
    b.moveTo(S + 44.5, T);
    b.lineTo(S + 44.5, h);
    b.stroke();
    for (const [x0, x1, a0, a1] of [[S - 34, S, 0, 0.22], [S, S + 26, 0.28, 0]]) {
      const gr = b.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, `rgba(80,65,40,${a0})`);
      gr.addColorStop(1, `rgba(80,65,40,${a1})`);
      b.fillStyle = gr;
      b.fillRect(x0, T, x1 - x0, h - T);
    }
    b.strokeStyle = 'rgba(90,80,60,0.35)';
    b.beginPath();
    b.moveTo(S, T);
    b.lineTo(S, h);
    b.stroke();
    // staples in the spine
    for (const sy of [120, 330]) {
      b.strokeStyle = '#9aa0a8';
      b.lineWidth = 2;
      b.beginPath();
      b.moveTo(S, sy);
      b.lineTo(S, sy + 26);
      b.stroke();
    }

    // coffee ring on the right page
    b.save();
    b.globalCompositeOperation = 'multiply';
    b.globalAlpha = 0.1;
    b.fillStyle = '#c9a06a';
    b.beginPath();
    b.arc(728, 214, 33, 0, Math.PI * 2);
    b.fill();
    b.restore();
    ribbon(b, circlePts(728, 214, 34, 77, 0.55), { w: 3, vary: 0.9, wob: 1.2, color: '#9a6a3a', alpha: 0.32, seed: 78 });
    ribbon(b, circlePts(731, 211, 31, 79, 0.3), { w: 1.3, vary: 0.9, wob: 1, color: '#9a6a3a', alpha: 0.2, seed: 80 });

    drawTitle(b, w, h, [
      { text: 'KETTLE', x: 196, y: 118, size: 60, climb: 3.2 },
      { text: 'RATTLE', x: 236, y: 198, size: 62, climb: 3.6 },
    ], 17);

    // margin doodles of a bored student
    drawDoodle(b, 'cube', 44, 248, 201);
    drawDoodle(b, 'spiral', 46, 318, 202);
    drawDoodle(b, 'star', 44, 158, 203);
    write(b, 'Mr Hobbs is a', 92, 436, { size: 11, seed: 204 });
    const hw = textWidth('Mr Hobbs is a', 11);
    for (let k = 0; k < 5; k++) ballpoint(b, [[90 + k * 2, 431 - (k % 2) * 6], [94 + hw - k * 3, 426 + (k % 2) * 6]], { w: 1.4, seed: 205 + k, blob: false });
    drawDoodle(b, 'tictactoe', 466, 412, 206);
    write(b, 'Stickley', 112, 250, { size: 10, pen: 'pencil', seed: 207 });
    pencil(b, [[160, 246], [196, 238], [226, 240]], { w: 1, seed: 208 });
    pencil(b, [[219, 235], [226, 240], [219, 245]], { w: 1, seed: 209 });

    // the pencil ramp he has just left, and the dotted arc of the jump
    const ramp: Pt[] = [[74, 426], [140, 420], [190, 404], [228, 378]];
    pencil(b, ramp, { w: 2, alpha: 1, seed: 210 });
    pencil(b, [[228, 378], [230, 430]], { w: 1.6, alpha: 1, seed: 211 });
    const rp = new Path2D();
    rp.moveTo(74, 426);
    ramp.forEach(([x, y]) => rp.lineTo(x, y));
    rp.lineTo(230, 434);
    rp.lineTo(74, 434);
    rp.closePath();
    pencilHatch(b, rp, [74, 376, 232, 434], { spacing: 3, alpha: 0.55, seed: 212 });
    for (let k = 0; k < 7; k++) {
      const t = k / 7;
      const x = 236 + t * 60;
      const y = 372 - Math.sin(t * 1.4) * 40;
      pencil(b, [[x, y], [x + 4, y - 2]], { w: 1.1, alpha: 0.9, seed: 220 + k });
    }

    write(b, 'drawn in maths by', 600, 418, { size: 8, pen: 'pencil', seed: 230 });
    write(b, 'Back Row Games  2009', 600, 434, { size: 9, pen: 'pencil', seed: 231 });
    this.book = book;
  }

  private title(f: Frame): void {
    const { ctx, w } = this;
    if (!this.book) this.buildBook();
    ctx.drawImage(this.desk!, 0, 0);
    const t = f.titleTime;
    const unlocked = f.save.unlocked;

    // sticky tabs: the picked one sits in front of the page and pokes up higher
    const tab = (i: number) => {
      const x = 548 + i * 76;
      const sel = i === f.selected;
      const top = sel ? 2 : 9;
      ctx.save();
      ctx.fillStyle = TAB_COLORS[i];
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x + 1, top + 2);
      ctx.lineTo(x + 70, top);
      ctx.lineTo(x + 71, 40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const locked = i >= unlocked;
      write(ctx, TAB_NAMES[i], x + 6, top + 17, { size: 10, pen: locked ? 'pencil' : 'ball', seed: 300 + i });
      if (locked) drawPadlock(ctx, x + 60, top + 10, 0.62);
      if (f.save.cleared[i]) ballpoint(ctx, [[x + 55, top + 9], [x + 59, top + 14], [x + 66, top + 3]], { w: 1.4, color: RED, seed: 310 + i });
      this.hit(`tab:${i}`, x, top, 71, 30);
    };
    for (let i = 0; i < TIERS.length; i++) if (i !== f.selected) tab(i);
    ctx.drawImage(this.book!, 0, 0);
    tab(f.selected);

    // Stickley and the kettle kart, doodled mid-jump
    const bob = Math.sin(t * 2.2) * 3;
    const pose = posed(f.run.kart, -0.3 + Math.sin(t * 1.4) * 0.03);
    ctx.save();
    ctx.translate(306, 378 + bob);
    ctx.scale(1.75, 1.75);
    for (let i = 0; i < 3; i++) {
      const y = -30 + i * 12;
      ballpoint(ctx, [[-48 - i * 6, y + 6], [-22 - i * 3, y + 2]], { w: 1.2, seed: 340 + i });
    }
    for (let i = 0; i < 4; i++) {
      const life = (t * 0.7 + i / 4) % 1;
      ctx.globalAlpha = 1 - life;
      blit(ctx, this.puffs[i % 3], 52 + life * 26 - i * 2, -58 - life * 46, i, 0.5 + life * 0.6);
    }
    ctx.globalAlpha = 1;
    const saved = this.scarf;
    this.scarf = [];
    for (let i = 0; i < 6; i++) {
      const x = pose.neck.x - i * 5;
      const y = pose.neck.y + 2 + i * 0.8 + Math.sin(t * 7 - i * 0.9) * i * 0.6;
      this.scarf.push({ x, y, px: x, py: y });
    }
    this.rider(pose, 0.7, Math.floor(t * 60), false);
    this.scarf = saved;
    ctx.restore();

    if (f.menu === 'main') this.mainMenu(f);
    else if (f.menu === 'tracks') this.trackPages(f);
    else this.howTo();

    drawSpeaker(ctx, w - 50, 386, f.muted, 1);
    this.hit('sound', w - 72, 364, 46, 42);
  }

  private mainMenu(f: Frame): void {
    MENU.forEach((label, i) => {
      const y = 112 + i * 62;
      const x = 590 + [0, 8, -4, 4][i];
      this.option(`menu:${i}`, label, x, y, 22, f.menuIndex === i, 1000 + i * 20);
    });
    const tier = TIERS[f.selected];
    const locked = f.selected >= f.save.unlocked;
    const { ctx } = this;
    write(ctx, `track: ${tier.name}`, 582, 360, { size: 10, pen: 'pencil', seed: 1100 + f.selected });
    write(ctx, locked ? 'locked!' : `best: ${f.save.best[f.selected] ?? 0} m   goal: ${tier.goal} m`, 582, 378, { size: 9, pen: 'pencil', seed: 1110 + f.selected });
    if (locked) drawPadlock(ctx, 632, 372, 0.6);
  }

  private trackPages(f: Frame): void {
    const { ctx } = this;
    write(ctx, 'Tracks', 586, 80, { size: 24, seed: 1200, climb: 0.5 });
    ballpoint(ctx, [[582, 88], [672, 84]], { w: 1.8, seed: 1201 });
    TIERS.forEach((tier, i) => {
      const x = 584;
      const y = 104 + i * 80;
      const locked = i >= f.save.unlocked;
      const sel = i === f.selected;
      for (const s of boxPts(x, y, 168, 64, 1210 + i)) ballpoint(ctx, s, { w: 1.3, seed: 1220 + i, blob: false });
      write(ctx, `${i + 1}.`, x + 8, y + 22, { size: 14, seed: 1230 + i });
      write(ctx, tier.name, x + 28, y + 22, { size: 12, pen: locked ? 'pencil' : 'ball', seed: 1240 + i });
      if (locked) {
        drawPadlock(ctx, x + 18, y + 44, 0.85);
        write(ctx, `get ${TIERS[i - 1].goal} m on`, x + 34, y + 41, { size: 8, pen: 'pencil', seed: 1250 + i });
        write(ctx, TIERS[i - 1].name, x + 34, y + 56, { size: 8, pen: 'pencil', seed: 1260 + i });
      } else {
        write(ctx, `goal ${tier.goal} m   best ${f.save.best[i] ?? 0} m`, x + 28, y + 42, { size: 9, pen: 'pencil', seed: 1270 + i });
        if (f.save.cleared[i]) {
          write(ctx, 'done!', x + 28, y + 57, { size: 9, color: RED, seed: 1280 + i });
          ballpoint(ctx, [[x + 66, y + 50], [x + 71, y + 56], [x + 80, y + 44]], { w: 1.6, color: RED, seed: 1290 + i });
        } else write(ctx, tier.tagline.split(',')[0].toLowerCase(), x + 28, y + 57, { size: 8, pen: 'pencil', seed: 1295 + i });
      }
      if (sel) {
        ballpoint(ctx, circlePts(x + 84, y + 32, 98, 1300 + i, 0.18, 0.43), { w: 1.8, color: RED, seed: 1310 + i });
        if (!locked) ballpoint(ctx, [[x - 22, y + 28], [x - 15, y + 37], [x - 4, y + 18]], { w: 2, color: RED, seed: 1320 + i });
      }
      this.hit(`track:${i}`, x, y, 168, 64);
    });
    write(ctx, '← → pick   space ride   esc back', 584, 352, { size: 8, pen: 'pencil', seed: 1330 });
    this.option('back', 'back', 596, 386, 12, f.hover === 'back', 1340);
  }

  private howTo(): void {
    const { ctx } = this;
    write(ctx, 'How to', 586, 80, { size: 24, seed: 1400, climb: 0.5 });
    ballpoint(ctx, [[582, 88], [676, 85]], { w: 1.8, seed: 1401 });
    const rows: [string, string][] = [
      ['↑', 'steam ahead'], ['↓', 'brake / reverse'], ['← →', 'lean back / fwd'], ['space', 'hop (uses steam)'],
      ['P', 'pause'], ['R', 'start again'], ['M', 'sound'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 116 + i * 22;
      write(ctx, k, 588, y, { size: 11, seed: 1410 + i });
      write(ctx, v, 640, y, { size: 10, pen: 'pencil', seed: 1420 + i });
    });
    write(ctx, 'grab water = more steam', 588, 286, { size: 10, seed: 1430 });
    write(ctx, 'land a flip = +20 steam', 588, 306, { size: 10, seed: 1431 });
    write(ctx, "don't land on your head!!", 588, 328, { size: 10, color: RED, seed: 1432 });
    this.option('back', 'back', 596, 386, 12, true, 1440);
  }
}

/** The title pose: the resting rig, tipped nose-up as if mid-jump, with one arm thrown in the air. */
function posed(k: Kart, tilt: number): Rider {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const ox = k.rw.x;
  const oy = k.rw.y;
  const m = (p: P): P => ({ x: (p.x - ox) * c - (p.y - oy) * s, y: (p.x - ox) * s + (p.y - oy) * c, angle: p.angle });
  const neck = m(k.neck);
  const hands = k.hands.map(m);
  const elbows = k.elbows.map(m);
  elbows[1] = { x: neck.x - 8, y: neck.y - 8 };
  hands[1] = { x: neck.x - 12, y: neck.y - 20 };
  return {
    rw: m(k.rw), fw: m(k.fw), head: m(k.head), neck, hip: m(k.hip), hat: m(k.hat),
    elbows, hands, knees: k.knees.map(m), feet: k.feet.map(m), attached: true,
  };
}

function wrap(text: string, size: number, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && textWidth(next, size) > max) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

function hatchTile(): HTMLCanvasElement {
  const c = canvas(160, 160);
  const g = c.getContext('2d')!;
  const r = rng(61);
  g.strokeStyle = PENCIL;
  g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    const ang = pass ? 2.2 : 0.85;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    for (let s = -120; s < 120; s += 4.2 + r() * 2.4) {
      if (pass && r() < 0.55) continue;
      g.globalAlpha = 0.25 + r() * 0.35;
      g.lineWidth = 0.6 + r() * 0.7;
      const px = 80 - dy * s;
      const py = 80 + dx * s;
      g.beginPath();
      for (const ox of [-160, 0, 160]) {
        for (const oy of [-160, 0, 160]) {
          g.moveTo(px + ox - dx * 260, py + oy - dy * 260);
          g.lineTo(px + ox + dx * 260, py + oy + dy * 260);
        }
      }
      g.stroke();
    }
  }
  return c;
}

function grainTile(): HTMLCanvasElement {
  const c = canvas(180, 180);
  const g = c.getContext('2d')!;
  const r = rng(91);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(120,110,90,0.06)' : 'rgba(255,255,255,0.35)';
    g.fillRect(r() * 180, r() * 180, 1 + r() * 1.5, 1);
  }
  g.strokeStyle = 'rgba(140,130,110,0.08)';
  g.lineWidth = 0.6;
  for (let i = 0; i < 24; i++) {
    const x = r() * 180;
    const y = r() * 180;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r() * 6, y + r() * 6, x + r() * 10 - 2, y + r() * 10);
    g.stroke();
  }
  return c;
}

export type { TextStyle, Track };
