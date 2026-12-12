/** All drawing for Kettle Rattle: painted backdrops, track, kart, effects, HUD and menus in the Flash cel style. */
import type { Kart } from './rig';
import { PX_PER_M, TIERS, type Tier } from './track';
import type { Run, Save } from './game';
import {
  button, cloud, easeOutBack, easeOutElastic, ellipsePath, hills, hudText, inked, letters, lightOf, panel, playButton,
  shadowOf, spring, sunburst, wobblyRect, type Box,
} from './flash-art';
import {
  C, INK, coinIcon, droplet, drawRig, keyCap, log, padlock, plankSign, springPad, star, sugarCube, teacup,
  type Mood, type Pose, type RigLook,
} from './sprites';

export interface Puff { x: number; y: number; vx: number; vy: number; size: number; life: number; max: number }
export interface Toast { text: string; color: string; life: number; max: number; big: boolean }
export interface Burst { x: number; y: number; text: string; t: number }

export type Scene = 'title' | 'playing' | 'paused' | 'lost';

export interface Frame {
  scene: Scene;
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
  throttle: boolean;
  howto: boolean;
}

interface Confetto { x: number; y: number; vx: number; vy: number; rot: number; vr: number; color: string; life: number }
interface Pop { x: number; y: number; t: number }
interface Spark { x: number; y: number; vx: number; vy: number; t: number; color: string }
interface Hot extends Box { id: string }

interface Theme {
  sky: [string, string];
  far: string;
  near: string;
  top: string;
  soil: string;
  goo: string;
  cloud: string;
  cloudInk: string;
  night: boolean;
  prop: 'cup' | 'biscuit' | 'peak';
}

/** One painted world per track; tier gameplay data stays in track.ts. */
const THEMES: Theme[] = [
  {
    sky: ['#2fb2ff', '#d8f6ff'], far: '#b8e986', near: '#7bd23a', top: '#69c93b', soil: '#d79a55', goo: '#ffd84a',
    cloud: '#ffffff', cloudInk: '#6aa6d8', night: false, prop: 'cup',
  },
  {
    sky: ['#ff9f4a', '#ffe9b8'], far: '#f8d08f', near: '#eaa95c', top: '#f9d68a', soil: '#d48c46', goo: '#8a4f2c',
    cloud: '#fff8e8', cloudInk: '#e0965c', night: false, prop: 'biscuit',
  },
  {
    sky: ['#4b38c0', '#b493ff'], far: '#8f7ae8', near: '#6b5ad0', top: '#f4f1ff', soil: '#3fb0bf', goo: '#9dff9a',
    cloud: '#cbbcff', cloudInk: '#5a44b8', night: true, prop: 'peak',
  },
];

const ZOOM = 1.15;
const CONFETTI = ['#ffcf2e', '#ff6b3d', '#ff5fa2', '#4fc3ff', '#7bd23a'];
const HEADS: Record<string, string> = { bonk: 'BONK!', splosh: 'SPLOSH!', topple: 'KER-FLUMP!', eject: 'WHOOPS!', dry: 'PFFFT...' };

const LINES: Record<string, string[]> = {
  bonk: ['Stickley tried to headbutt the landscape.', 'The ground won that argument.', 'Helmet? Stickley prefers a bobble hat.'],
  splosh: ['Stickley went for a swim in the {goo}.', 'A dip in the {goo}. Delicious, but wet.', 'Kettle + {goo} = a very odd tea.'],
  topple: ['The kettle is now a turtle.', 'Wheels up! Stickley down.', 'Technically still parked.'],
  eject: ['Stickley left the kart. The kart did not notice.', 'Unplanned dismount, perfect ten.', 'Seatbelts are for kettles, apparently.'],
  dry: ['The kettle ran dry. Time for a refill.', 'Out of steam. Out of puff. Out of luck.'],
};

/** Rest pose of the rig (same offsets as rig.ts), used to draw the big title hero. */
const REST: Record<string, [number, number]> = {
  hip: [14, -41], neck: [18, -67], head: [20, -79], hat: [20, -89],
  e0: [26, -57], e1: [24, -55], h0: [35, -47], h1: [34, -46], k0: [29, -31], k1: [26, -30], f0: [30, -12], f1: [28, -12],
};

export class Renderer {
  camX = 0;
  camY = 0;
  /** Pointer position in canvas pixels, or null when outside. */
  pointer: { x: number; y: number } | null = null;
  readonly reduced: boolean;
  private time = 0;
  private sceneTime = 0;
  private lastScene: Scene = 'title';
  private iris = 1;
  private irisX = 0;
  private irisY = 0;
  private flash = 0;
  private nextBolt = 4;
  private bolt: { x: number; y: number }[] = [];
  private readonly confettiList: Confetto[] = [];
  private readonly pops: Pop[] = [];
  private readonly sparks: Spark[] = [];
  private readonly floaters: { x: number; y: number; t: number; text: string }[] = [];
  private lineSeed = 0;
  private hot: Hot[] = [];
  private readonly focus = new Set<string>();
  private readonly springs = new Map<string, { v: number; x: number }>();
  private hoverId: string | null = null;
  private hoverBlip = false;
  private blinkAt = 2;
  private blinkT = 1;
  private landT = 9;
  private landAmt = 0;
  private prevAir = 0;
  private readonly skies = new Map<number, HTMLCanvasElement>();

  constructor(private readonly ctx: CanvasRenderingContext2D, private readonly w: number, private readonly h: number) {
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private get vw(): number {
    return this.w / ZOOM;
  }

  private get vh(): number {
    return this.h / ZOOM;
  }

  resetCamera(run: Run): void {
    this.camX = run.kart.x - this.vw * 0.32;
    this.camY = run.kart.y - this.vh * 0.6;
    this.lineSeed = Math.floor(Math.random() * 1000);
    this.prevAir = 0;
  }

  confetti(x: number, y: number): void {
    for (let i = 0; i < 70; i++) {
      this.confettiList.push({
        x, y, vx: (Math.random() - 0.5) * 420, vy: -150 - Math.random() * 380, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        color: CONFETTI[i % CONFETTI.length], life: 2.5 + Math.random(),
      });
    }
  }

  /** A water drop was collected at world (x, y). */
  pickup(x: number, y: number): void {
    this.pops.push({ x, y, t: 0 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 90 + Math.random() * 60;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, t: 0, color: i % 2 ? C.water : '#ffffff' });
    }
    this.floaters.push({ x, y: y - 16, t: 0, text: '+STEAM' });
  }

  /** The kart touched down after a jump: squash the kettle. */
  landed(strength: number): void {
    this.landT = 0;
    this.landAmt = Math.min(0.32, 0.12 + strength * 0.2);
  }

  /** Topmost clickable region under canvas point (x, y). */
  hitTest(x: number, y: number): string | null {
    for (let i = this.hot.length - 1; i >= 0; i--) {
      const b = this.hot[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  /** True once each time the pointer moves onto a new button (for a hover blip). */
  takeHoverBlip(): boolean {
    const b = this.hoverBlip;
    this.hoverBlip = false;
    return b;
  }

  tick(dt: number, run: Run, scene: Scene): void {
    this.time += dt;
    this.sceneTime += dt;
    const title = scene === 'title';
    const lost = scene === 'lost';
    const k = run.kart;
    let tx: number;
    let ty: number;
    if (title) {
      tx = k.x - this.vw * 0.62;
      ty = k.y - this.vh * 0.6;
    } else {
      const focus = k.attached ? { x: k.x, y: k.y } : { x: k.hip.x, y: k.hip.y };
      const look = k.attached ? Math.max(-60, Math.min(150, k.speed * 0.35)) : 0;
      tx = focus.x - this.vw * (lost && run.endTimer > 0.6 ? 0.16 : 0.34) + look;
      ty = focus.y - this.vh * 0.58;
    }
    this.camX += (tx - this.camX) * 0.12;
    this.camY += (ty - this.camY) * 0.1;
    for (const c of this.confettiList) {
      c.vy += 500 * dt;
      c.vx *= 0.99;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    while (this.confettiList.length && this.confettiList[0].life <= 0) this.confettiList.shift();
    for (const p of this.pops) p.t += dt;
    while (this.pops.length && this.pops[0].t > 0.3) this.pops.shift();
    for (const s of this.sparks) {
      s.t += dt;
      s.vy += 300 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    while (this.sparks.length && this.sparks[0].t > 0.5) this.sparks.shift();
    for (const f of this.floaters) f.t += dt;
    while (this.floaters.length && this.floaters[0].t > 0.9) this.floaters.shift();

    if (THEMES[run.tier].night && !title) {
      this.flash *= 0.85;
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 5 + Math.random() * 7;
        this.flash = 1;
        const pts = [{ x: 80 + Math.random() * (this.w - 160), y: 0 }];
        while (pts[pts.length - 1].y < this.h * 0.4) {
          const p = pts[pts.length - 1];
          pts.push({ x: p.x + (Math.random() - 0.5) * 60, y: p.y + 22 + Math.random() * 18 });
        }
        this.bolt = pts;
      }
    } else this.flash = 0;

    // blink every 2-5 s for about 120 ms
    this.blinkT += dt;
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) {
      this.blinkT = 0;
      this.blinkAt = 2 + Math.random() * 3;
    }
    // landing squash: watch the air counter as a fallback for landings game.ts does not report
    if (k.attached && this.prevAir > 25 && k.airSteps === 0 && this.landT > 0.2) this.landed(0.5);
    this.prevAir = k.airSteps;
    this.landT += dt;

    if (scene !== this.lastScene) {
      if (!this.reduced && (scene === 'playing' && this.lastScene !== 'paused' || scene === 'title')) {
        this.iris = 0;
        const sx = scene === 'title' ? this.w / 2 : (k.x - this.camX) * ZOOM;
        const sy = scene === 'title' ? this.h / 2 : (k.y - 30 - this.camY) * ZOOM;
        this.irisX = Math.max(0, Math.min(this.w, sx));
        this.irisY = Math.max(0, Math.min(this.h, sy));
      }
      if (scene !== 'paused' && this.lastScene !== 'paused') this.sceneTime = 0;
      if (scene === 'lost') this.sceneTime = 0;
      this.lastScene = scene;
    }
    this.iris = Math.min(1, this.iris + dt / 0.45);

    // hover springs for every button drawn last frame
    const hit = this.pointer ? this.hitTest(this.pointer.x, this.pointer.y) : null;
    if (hit !== this.hoverId) {
      if (hit) this.hoverBlip = true;
      this.hoverId = hit;
    }
    for (const b of this.hot) {
      let s = this.springs.get(b.id);
      if (!s) this.springs.set(b.id, (s = { v: 0, x: 0 }));
      spring(s, b.id === this.hoverId || this.focus.has(b.id) ? 1 : 0, dt);
    }
  }

  private hov(id: string): number {
    return this.springs.get(id)?.x ?? 0;
  }

  private addHot(id: string, x: number, y: number, w: number, h: number): void {
    this.hot.push({ id, x, y, w, h });
  }

  private enter(delay: number, dur = 0.35): number {
    if (this.reduced) return 1;
    return Math.max(0, Math.min(1, (this.sceneTime - delay) / dur));
  }

  draw(f: Frame): void {
    const { ctx } = this;
    this.hot = [];
    this.focus.clear();
    ctx.save();
    if (f.scene === 'title') {
      this.title(f);
    } else {
      const tier = TIERS[f.run.tier];
      const theme = THEMES[f.run.tier];
      const sh = this.reduced ? 0 : f.shake;
      const sx = sh > 0.3 ? (Math.random() - 0.5) * sh : 0;
      const sy = sh > 0.3 ? (Math.random() - 0.5) * sh : 0;
      this.backdrop(f.run.tier);
      ctx.save();
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-this.camX + sx, -this.camY + sy);
      this.trackLayer(f, tier, theme);
      this.puffLayer(f.puffs);
      this.rig(f);
      this.effectLayer(f);
      ctx.restore();
      this.hud(f, tier);
      if (f.scene === 'paused') this.paused();
      if (f.scene === 'lost') this.results(f, tier);
    }
    this.toastLayer(f.toasts);
    this.irisLayer();
    ctx.restore();
  }

  // ------------------------------------------------------------- backdrop

  private skyCanvas(tier: number, withSun: boolean): HTMLCanvasElement {
    const key = tier * 2 + (withSun ? 1 : 0);
    let c = this.skies.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d')!;
    const th = THEMES[tier];
    const grad = g.createLinearGradient(0, 0, 0, this.h * 0.8);
    grad.addColorStop(0, th.sky[0]);
    grad.addColorStop(1, th.sky[1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, this.w, this.h);
    const cx = this.w * 0.6;
    const cy = 112;
    if (!withSun) {
      // the title uses a sunburst instead
    } else if (th.night) {
      g.fillStyle = 'rgba(255,243,207,0.25)';
      g.beginPath();
      g.arc(cx, cy, 52, 0, Math.PI * 2);
      g.fill();
      inked(g, ellipsePath(cx, cy, 38, 38), '#fff3cf', { b: { x: cx - 38, y: cy - 38, w: 76, h: 76 }, ink: '#3a2a7a', line: 3, shade: 0.12, gloss: false });
      g.fillStyle = '#ead9a8';
      g.strokeStyle = '#3a2a7a';
      g.lineWidth = 2;
      for (const [dx, dy, r] of [[-12, -8, 7], [10, 12, 5], [14, -14, 3.5]] as const) {
        g.beginPath();
        g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    } else {
      g.fillStyle = 'rgba(255,246,190,0.55)';
      g.beginPath();
      g.arc(cx, cy, 46, 0, Math.PI * 2);
      g.fill();
      inked(g, ellipsePath(cx, cy, 32, 32), '#ffe14d', { b: { x: cx - 32, y: cy - 32, w: 64, h: 64 }, ink: '#e8a21a', line: 3, shade: 0.1, gloss: false, shadow: '#ffcf2e' });
    }
    this.skies.set(key, c);
    return c;
  }

  private backdrop(tier: number, titleMode = false): void {
    const { ctx, w, h } = this;
    const th = THEMES[tier];
    ctx.drawImage(this.skyCanvas(tier, !titleMode), 0, 0);
    const camX = titleMode ? 0 : this.camX;
    const camY = titleMode ? 0 : this.camY;
    if (titleMode) sunburst(ctx, w / 2, h * 0.56, w, 20, '#ffffff', this.reduced ? 0 : this.time * 0.15, th.night ? 0.12 : 0.22);

    const drift = camX * 0.06 + this.time * 8;
    for (let i = 0; i < 4; i++) {
      const span = w + 260;
      const x = (((i * 233 - drift) % span) + span) % span - 130;
      const y = 46 + ((i * 61) % 100);
      cloud(ctx, x, y, 30 + ((i * 37) % 4) * 6, { fill: th.cloud, ink: th.cloudInk, seed: i + 3 });
    }

    if (th.night && this.flash > 0.4 && this.bolt.length) {
      const p = new Path2D();
      this.bolt.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3a2a7a';
      ctx.lineWidth = 11;
      ctx.stroke(p);
      ctx.strokeStyle = C.sun;
      ctx.lineWidth = 6;
      ctx.stroke(p);
    }

    const vy = titleMode ? 0 : Math.max(-60, Math.min(60, -camY * 0.08));
    const farY = h * (titleMode ? 0.62 : 0.52) + vy;
    if (th.prop === 'peak') this.peaks(camX * 0.15, farY, th);
    else hills(ctx, w, h, farY, 34, th.far, { seed: 11 + tier, scroll: camX * 0.15, ink: shadowOf(th.far, 0.25) });
    this.farProps(th, camX * 0.3, h * (titleMode ? 0.72 : 0.62) + vy * 1.3);
    hills(ctx, w, h, h * (titleMode ? 0.76 : 0.66) + vy * 1.6, 26, th.near, { seed: 21 + tier, scroll: camX * 0.35, ink: shadowOf(th.near, 0.35), tufts: !titleMode });

    if (th.night && this.flash > 0.05) {
      ctx.fillStyle = 'rgba(255,250,220,' + (this.flash * 0.22).toFixed(3) + ')';
      ctx.fillRect(0, 0, w, h);
    }
  }

  private peaks(scroll: number, baseY: number, th: Theme): void {
    const { ctx, w, h } = this;
    const step = 150;
    const first = Math.floor(scroll / step) - 1;
    const p = new Path2D();
    p.moveTo(-20, h + 10);
    const tops: [number, number][] = [];
    for (let i = first; i < first + w / step + 3; i++) {
      const x = i * step - scroll;
      const hsh = Math.abs(Math.sin(i * 91.7) * 1000) % 1;
      const top = baseY - 40 - hsh * 50;
      p.lineTo(x - step / 2, baseY + 10);
      p.lineTo(x, top);
      tops.push([x, top]);
    }
    p.lineTo(w + 20, baseY + 10);
    p.lineTo(w + 20, h + 10);
    p.closePath();
    ctx.fillStyle = th.far;
    ctx.fill(p);
    ctx.fillStyle = '#f4f1ff';
    for (const [x, t] of tops) {
      ctx.beginPath();
      ctx.moveTo(x, t);
      ctx.lineTo(x + 18, t + 22);
      ctx.lineTo(x + 8, t + 18);
      ctx.lineTo(x, t + 26);
      ctx.lineTo(x - 9, t + 18);
      ctx.lineTo(x - 18, t + 22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = shadowOf(th.far, 0.35);
    ctx.stroke(p);
  }

  private farProps(th: Theme, scroll: number, y: number): void {
    const { ctx, w } = this;
    const span = 620;
    const first = Math.floor(scroll / span);
    for (let i = first; i < first + w / span + 2; i++) {
      const x = i * span - scroll + 180 + (Math.abs(Math.sin(i * 7.3)) * 200);
      if (th.prop === 'cup') teacup(ctx, x, y + 8, 0.9, i % 2 ? '#ffd1e3' : '#fff3cf', shadowOf(th.far, 0.4));
      else if (th.prop === 'biscuit') {
        for (let s = 0; s < 3 + (i % 2); s++) {
          const by = y + 6 - s * 13;
          const p = ellipsePath(x + (s % 2) * 4, by, 34, 9);
          inked(ctx, p, '#f2bd72', { b: { x: x - 34, y: by - 9, w: 68, h: 18 }, ink: shadowOf('#e0a050', 0.4), line: 2.5, shade: 0.3, gloss: false });
        }
      }
    }
  }

  // ---------------------------------------------------------------- track

  private trackLayer(f: Frame, tier: Tier, th: Theme): void {
    const { ctx } = this;
    const track = f.run.track;
    const pts = track.points;
    const x0 = this.camX - 60;
    const x1 = this.camX + this.vw + 60;
    const bottom = this.camY + this.vh + 80;
    const i0 = track.indexAt(x0);
    let i1 = i0;
    while (i1 < pts.length - 1 && pts[i1].x < x1) i1++;

    const surface = new Path2D();
    surface.moveTo(pts[i0].x, pts[i0].y);
    for (let i = i0 + 1; i <= i1; i++) surface.lineTo(pts[i].x, pts[i].y);
    const ground = new Path2D();
    ground.moveTo(pts[i0].x, bottom);
    for (let i = i0; i <= i1; i++) ground.lineTo(pts[i].x, pts[i].y);
    ground.lineTo(pts[i1].x, bottom);
    ground.closePath();

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.fillStyle = shadowOf(th.soil, 0.22);
    ctx.fill(ground);
    ctx.clip(ground);
    ctx.strokeStyle = th.soil;
    ctx.lineWidth = 64;
    ctx.stroke(surface);
    // pebbles / biscuit docking holes / sugar crystals
    const cell = 40;
    for (let c = Math.floor(x0 / cell); c < x1 / cell; c++) {
      const hsh = Math.sin(c * 12.9898) * 43758.5453;
      const fr = hsh - Math.floor(hsh);
      const px = c * cell + fr * cell;
      const gy = track.heightAt(px);
      const py = gy + 22 + fr * 60;
      if (th.prop === 'biscuit') {
        ctx.fillStyle = shadowOf(th.soil, 0.4);
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.arc(px + 14, py + 4, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const r = 3.5 + fr * 4;
        ctx.fillStyle = th.prop === 'peak' ? lightOf(th.soil, 0.35) : shadowOf(th.soil, 0.38);
        ctx.strokeStyle = shadowOf(th.soil, 0.55);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * 0.7, fr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // goo pools fill the bottom of each pit
    for (let i = i0; i < i1; i++) {
      const a = pts[i];
      if (a.kind !== 'goo') continue;
      const b = pts[i + 1];
      const wave = new Path2D();
      wave.moveTo(a.x, a.y - 6);
      for (let x = a.x; x <= b.x; x += 6) wave.lineTo(x, a.y - 6 + Math.sin(x * 0.08 + this.time * 3) * 3);
      wave.lineTo(b.x, a.y - 6);
      const pool = new Path2D(wave);
      pool.lineTo(b.x, bottom);
      pool.lineTo(a.x, bottom);
      pool.closePath();
      ctx.fillStyle = th.goo;
      ctx.fill(pool);
      ctx.save();
      ctx.clip(pool);
      ctx.fillStyle = shadowOf(th.goo, 0.2);
      ctx.fillRect(a.x, a.y + 14, b.x - a.x, bottom - a.y);
      ctx.restore();
      ctx.strokeStyle = lightOf(th.goo, 0.5);
      ctx.lineWidth = 3;
      ctx.save();
      ctx.translate(0, 4);
      ctx.stroke(wave);
      ctx.restore();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke(wave);
      for (let k = 0; k < 4; k++) {
        const bx = a.x + 8 + ((k * 53 + this.time * 20) % Math.max(10, b.x - a.x - 16));
        const by = a.y + 18 + ((k * 31 + this.time * 30) % 40) * 0.8;
        const r = 3 + (k % 2) * 2;
        ctx.fillStyle = lightOf(th.goo, 0.4);
        ctx.strokeStyle = shadowOf(th.goo, 0.45);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // ink edge on every face, then the grass / crust / frost band on walkable faces
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.stroke(surface);
    const band = new Path2D();
    for (let i = i0; i < i1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (a.kind === 'goo' || Math.abs(b.x - a.x) < 1) continue;
      band.moveTo(a.x, a.y + 5);
      band.lineTo(b.x, b.y + 5);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.stroke(band);
    ctx.strokeStyle = shadowOf(th.top, 0.18);
    ctx.lineWidth = 9.5;
    ctx.stroke(band);
    ctx.save();
    ctx.translate(-0.5, -1.6);
    ctx.strokeStyle = th.top;
    ctx.lineWidth = 6.4;
    ctx.stroke(band);
    ctx.translate(-0.5, -1.4);
    ctx.strokeStyle = lightOf(th.top, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke(band);
    ctx.restore();
    if (th.prop === 'cup') this.tufts(f, x0, x1, th);

    for (const pr of track.props) {
      if (pr.x > x1 || pr.x + pr.w < x0) continue;
      if (pr.kind === 'cube') sugarCube(ctx, pr.x, pr.y, pr.w, pr.h);
      else log(ctx, pr.x + pr.h, pr.y, pr.h);
    }
    for (let i = i0; i < i1; i++) if (pts[i].kind === 'spring') springPad(ctx, pts[i].x, pts[i].y, pts[i + 1].x, f.run.ticks);

    const run = f.run;
    const label = (t: string, x: number, y: number) => hudText(ctx, t, x, y, 13, '#fff3cf', INK, 'center');
    const signStart = Math.max(100, Math.ceil(x0 / PX_PER_M / 100) * 100);
    for (let m = signStart; m * PX_PER_M < x1; m += 100) {
      if (m !== tier.goal) plankSign(ctx, m * PX_PER_M, track.heightAt(m * PX_PER_M), m + ' M', label);
    }
    const goalX = tier.goal * PX_PER_M;
    if (goalX > x0 - 100 && goalX < x1 + 100) this.goalArch(goalX, track.heightAt(goalX), tier.goal, f.save.cleared[run.tier]);
    const best = f.save.best[run.tier] ?? 0;
    const bestX = best * PX_PER_M;
    if (best > 0 && bestX > x0 && bestX < x1) this.bestFlag(bestX, track.heightAt(bestX));

    for (const d of track.droplets) {
      if (d.taken || d.x < x0 || d.x > x1) continue;
      const bl = Math.sin(this.time * 1.3 + d.x) > 0.985 ? 1 : 0;
      droplet(ctx, d.x, d.y + Math.sin(this.time * 3 + d.x) * 3, 1, bl);
    }
  }

  private tufts(f: Frame, x0: number, x1: number, th: Theme): void {
    const { ctx } = this;
    const track = f.run.track;
    const cell = 34;
    ctx.fillStyle = th.top;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (let c = Math.floor(x0 / cell); c < x1 / cell; c++) {
      const hsh = Math.sin(c * 78.233) * 43758.5453;
      const fr = hsh - Math.floor(hsh);
      if (fr < 0.45) continue;
      const x = c * cell + fr * cell;
      const i = track.indexAt(x);
      const a = track.points[i];
      const b = track.points[i + 1];
      if (!b || a.kind !== 'ground' || Math.abs(b.y - a.y) > Math.abs(b.x - a.x)) continue;
      const y = track.heightAt(x) - 1;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x - 4, y - 7);
      ctx.lineTo(x - 1, y - 2);
      ctx.lineTo(x + 1, y - 9);
      ctx.lineTo(x + 3, y - 2);
      ctx.lineTo(x + 6, y - 6);
      ctx.lineTo(x + 5, y);
      ctx.fill();
      ctx.stroke();
    }
  }

  private goalArch(x: number, y: number, goal: number, cleared: boolean): void {
    const { ctx } = this;
    for (const px of [x - 72, x + 72]) {
      ctx.fillStyle = INK;
      ctx.fillRect(px - 6, y - 152, 12, 152);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 ? '#ffffff' : C.gum;
        ctx.fillRect(px - 4, y - 150 + k * 19, 8, 19);
      }
    }
    // bunting
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 72, y - 140);
    ctx.quadraticCurveTo(x, y - 110, x + 72, y - 140);
    ctx.stroke();
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const bx = x - 72 + 144 * t;
      const by = y - 140 + 4 * 30 * t * (1 - t) * 1;
      ctx.fillStyle = CONFETTI[i % CONFETTI.length];
      ctx.beginPath();
      ctx.moveTo(bx - 6, by);
      ctx.lineTo(bx + 6, by);
      ctx.lineTo(bx, by + 12);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    const plank = wobblyRect(x - 88, y - 190, 176, 40, 8, 2, 77);
    inked(ctx, plank, cleared ? C.lime : C.kettle, { b: { x: x - 88, y: y - 190, w: 176, h: 40 }, ink: INK, line: 3.4, shade: 0.18, gloss: true });
    letters(ctx, 'GOAL ' + goal + ' M', x, y - 170, { size: 20, fill: '#ffffff', ink: INK, weight: 24, outline: 8, depth: 6, seed: 5, tracking: -2 });
  }

  private bestFlag(x: number, y: number): void {
    const { ctx } = this;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x, y - 66);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    const wave = Math.sin(this.time * 6) * 2;
    const p = new Path2D();
    p.moveTo(x + 2, y - 66);
    p.quadraticCurveTo(x + 22, y - 66 + wave, x + 44, y - 58);
    p.quadraticCurveTo(x + 22, y - 50 - wave, x + 2, y - 46);
    p.closePath();
    inked(ctx, p, C.sun, { b: { x, y: y - 66, w: 44, h: 20 }, ink: INK, line: 2.4, shade: 0.2, gloss: false });
    hudText(ctx, 'BEST', x + 6, y - 56, 13, '#ffffff', INK, 'left');
  }

  // ----------------------------------------------------------------- kart

  private faceFor(f: Frame, k: Kart): { mood: Mood; lookX: number; lookY: number } {
    const steam = f.run.steam / f.steamMax;
    const air = k.airSteps > 12;
    let mood: Mood = 'smile';
    if (!k.attached) mood = 'dizzy';
    else if (air) mood = 'whee';
    else if (steam < 0.2) mood = 'worried';
    else if (f.throttle) mood = 'grin';
    if (k.attached && f.run.clearedNow && f.run.distance - TIERS[f.run.tier].goal < 40) mood = 'yay';
    return { mood, lookX: Math.max(-1, Math.min(1, k.speed / 220)), lookY: air ? -0.6 : 0.15 };
  }

  private rig(f: Frame): void {
    const k = f.run.kart;
    const face = this.faceFor(f, k);
    const blink = this.blinkT < 0.12 ? 1 : 0;
    const sq = this.reduced ? 0 : -this.landAmt * Math.exp(-this.landT * 9) * Math.cos(this.landT * 26);
    const look: RigLook = {
      steam: f.run.steam / f.steamMax, time: this.time, mood: face.mood, lookX: face.lookX, lookY: face.lookY, blink, squash: sq,
      rumble: k.attached ? Math.sin(f.run.ticks * 0.9) * 0.6 : 0, speed: k.speed,
    };
    drawRig(this.ctx, k, look);
    if (!k.attached) {
      for (let i = 0; i < 3; i++) {
        const t = this.time * 4 + (i * Math.PI * 2) / 3;
        star(this.ctx, k.head.x + Math.cos(t) * 15, k.head.y - 16 + Math.sin(t) * 4, 4.4, C.sun, t);
      }
    }
  }

  // -------------------------------------------------------------- effects

  private puffLayer(puffs: Puff[]): void {
    const { ctx } = this;
    for (const p of puffs) {
      const t = p.life / p.max;
      const r = p.size * (1.8 - t) * (t < 0.2 ? t / 0.2 : 1);
      if (r < 0.5) continue;
      ctx.fillStyle = '#cfe6f7';
      ctx.strokeStyle = '#8fb9da';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x - r * 0.15, p.y - r * 0.2, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private effectLayer(f: Frame): void {
    const { ctx } = this;
    for (const p of this.pops) {
      const t = p.t / 0.3;
      const s = t < 0.4 ? 1 + t : 1.4 * (1 - (t - 0.4) / 0.6);
      if (s > 0.05) droplet(ctx, p.x, p.y, s);
    }
    for (const s of this.sparks) {
      const r = 3.5 * (1 - s.t / 0.5);
      if (r <= 0.3) continue;
      if (s.color === '#ffffff') star(ctx, s.x, s.y, r + 1.5, C.sun, s.t * 6);
      else {
        ctx.fillStyle = s.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    for (const fl of this.floaters) {
      ctx.globalAlpha = fl.t > 0.6 ? 1 - (fl.t - 0.6) / 0.3 : 1;
      const s = easeOutBack(Math.min(1, fl.t / 0.2), 2.2);
      ctx.save();
      ctx.translate(fl.x, fl.y - fl.t * 40);
      ctx.scale(s, s);
      hudText(ctx, fl.text, 0, 0, 14, C.water, INK, 'center');
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    for (const b of f.bursts) {
      if (b.t > 1.8) continue;
      const s = this.reduced ? 1 : easeOutBack(Math.min(1, b.t / 0.22), 2.4);
      ctx.globalAlpha = b.t > 1.4 ? 1 - (b.t - 1.4) / 0.4 : 1;
      ctx.save();
      ctx.translate(b.x + 20, b.y - 72 - b.t * 8);
      ctx.scale(s, s);
      ctx.rotate(-0.1);
      const p = new Path2D();
      for (let i = 0; i < 22; i++) {
        const r = i % 2 ? 34 : 52 + (i % 4) * 4;
        const t = (i / 22) * Math.PI * 2;
        if (i === 0) p.moveTo(Math.cos(t) * r * 1.5, Math.sin(t) * r * 0.8);
        else p.lineTo(Math.cos(t) * r * 1.5, Math.sin(t) * r * 0.8);
      }
      p.closePath();
      inked(ctx, p, C.sun, { b: { x: -80, y: -44, w: 160, h: 88 }, ink: INK, line: 4, shade: 0.1, gloss: false });
      letters(ctx, b.text, 0, 0, { size: 26, fill: C.kettle, ink: INK, weight: 26, outline: 9, depth: 8, seed: 3, tracking: -4 });
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    for (const c of this.confettiList) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-4.5, -2.5, 9, 5);
      ctx.strokeRect(-4.5, -2.5, 9, 5);
      ctx.restore();
    }
  }

  private toastLayer(toasts: Toast[]): void {
    const { ctx } = this;
    toasts.forEach((t, i) => {
      const age = t.max - t.life;
      const pop = this.reduced ? 1 : easeOutBack(Math.min(1, age / 0.25), 2.4);
      ctx.globalAlpha = Math.min(1, t.life / 0.3);
      ctx.save();
      ctx.translate(this.w / 2, 112 + i * 34);
      ctx.scale(pop, pop);
      if (t.big) letters(ctx, t.text, 0, 0, { size: 30, fill: t.color, ink: INK, weight: 26, outline: 9, depth: 10, seed: 8, tracking: -4 });
      else hudText(ctx, t.text, 0, 0, 20, t.color, INK, 'center');
      ctx.restore();
      ctx.globalAlpha = 1;
    });
  }

  private irisLayer(): void {
    if (this.iris >= 1) return;
    const { ctx, w, h } = this;
    const maxR = Math.hypot(Math.max(this.irisX, w - this.irisX), Math.max(this.irisY, h - this.irisY));
    const r = maxR * easeOutBack(this.iris, 1.2) + 1;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(this.irisX, this.irisY, Math.max(1, r), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
  }

  // ------------------------------------------------------------------ HUD

  private hud(f: Frame, tier: Tier): void {
    const { ctx, w } = this;
    const run = f.run;
    const best = f.save.best[run.tier] ?? 0;
    const e = easeOutBack(this.enter(0.1), 2);

    // distance plank, top-left
    ctx.save();
    ctx.translate(0, (e - 1) * 80);
    const plank = wobblyRect(10, 8, 168, 62, 10, 1.5, 21);
    ctx.fillStyle = 'rgba(43,21,8,0.3)';
    ctx.save();
    ctx.translate(4, 5);
    ctx.fill(plank);
    ctx.restore();
    inked(ctx, plank, '#e4a65e', { b: { x: 10, y: 8, w: 168, h: 62 }, ink: INK, line: 3.5, shade: 0.16, gloss: false });
    ctx.strokeStyle = shadowOf('#e4a65e', 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 47);
    ctx.lineTo(168, 47);
    ctx.stroke();
    hudText(ctx, run.distance + ' M', 22, 29, 26, '#ffffff', INK, 'left');
    hudText(ctx, 'BEST ' + Math.max(best, run.distance), 22, 58, 13, C.sun, INK, 'left');
    this.flipIcon(130, 58);
    hudText(ctx, String(run.flips), 144, 58, 13, '#ffffff', INK, 'left');
    ctx.restore();

    // goal ruler, top-centre
    const bx = 250;
    const bw = 300;
    const cleared = f.save.cleared[run.tier];
    const prog = Math.min(1, run.distance / tier.goal);
    ctx.save();
    ctx.translate(0, (e - 1) * 80);
    const bar = wobblyRect(bx, 18, bw, 18, 9, 0.8, 31);
    ctx.fillStyle = C.cream;
    ctx.fill(bar);
    ctx.save();
    ctx.clip(bar);
    ctx.fillStyle = cleared ? C.lime : C.sun;
    ctx.fillRect(bx, 18, bw * (cleared ? 1 : prog), 18);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(bx, 21, bw, 4);
    ctx.strokeStyle = shadowOf(C.cream, 0.35);
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + (bw * i) / 5, 28);
      ctx.lineTo(bx + (bw * i) / 5, 36);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.stroke(bar);
    // little flag at the goal and a kettle marker
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + bw + 4, 40);
    ctx.lineTo(bx + bw + 4, 8);
    ctx.stroke();
    const flag = new Path2D();
    flag.moveTo(bx + bw + 5, 8);
    flag.lineTo(bx + bw + 24, 13);
    flag.lineTo(bx + bw + 5, 19);
    flag.closePath();
    inked(ctx, flag, C.gum, { b: { x: bx + bw, y: 8, w: 20, h: 12 }, ink: INK, line: 2, shade: 0.2, gloss: false });
    const mx = bx + bw * prog;
    inked(ctx, ellipsePath(mx, 27, 9, 8), C.kettle, { b: { x: mx - 9, y: 19, w: 18, h: 16 }, ink: INK, line: 2.4, shade: 0.18, gloss: true });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(mx, 18, 2.4, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, tier.name.toUpperCase(), bx + 4, 52, 13, '#ffffff', INK, 'left');
    hudText(ctx, cleared ? 'ENDLESS' : 'GOAL ' + tier.goal + ' M', bx + bw, 52, 13, cleared ? C.lime : C.sun, INK, 'right');
    ctx.restore();

    this.gauge(f, w - 52, 50, (e - 1) * 90);

    // coins: pause + sound
    const ce = this.reduced ? 1 : easeOutElastic(this.enter(0.25, 0.6));
    for (const [id, cy, glyph] of [['pause', 26, 'pause'], ['sound', 70, f.muted ? 'muted' : 'sound']] as const) {
      if (f.scene !== 'playing' && id === 'pause') continue;
      ctx.save();
      ctx.translate(w - 124, cy);
      ctx.scale(ce, ce);
      coinIcon(ctx, 0, 0, 17, glyph, this.hov(id));
      ctx.restore();
      this.addHot(id, w - 143, cy - 19, 38, 38);
    }

    if (f.scene === 'playing' && run.ticks < 60 * 6) {
      const fade = Math.min(1, (60 * 6 - run.ticks) / 40);
      const y = this.h - 46 + (1 - easeOutBack(Math.min(1, run.ticks / 25))) * 60 + (1 - fade) * 60;
      this.keyStrip(w / 2, y);
    }
  }

  private flipIcon(x: number, y: number, s = 1): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-x, -y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, -0.4, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = C.gum;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(x + 7.5, y - 6.5);
    ctx.lineTo(x + 2, y - 8);
    ctx.lineTo(x + 6, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private gauge(f: Frame, cx: number, cy: number, dy: number): void {
    const { ctx } = this;
    const ratio = Math.max(0, f.run.steam / f.steamMax);
    const low = ratio < 0.2;
    ctx.save();
    ctx.translate(cx, cy + dy);
    if (low && f.scene === 'playing' && !this.reduced) ctx.rotate(Math.sin(this.time * 40) * 0.04);
    ctx.fillStyle = 'rgba(43,21,8,0.3)';
    ctx.beginPath();
    ctx.arc(4, 5, 40, 0, Math.PI * 2);
    ctx.fill();
    // brass bezel + cream face
    inked(ctx, ellipsePath(0, 0, 40, 40), '#e8b53a', { b: { x: -40, y: -40, w: 80, h: 80 }, ink: INK, line: 3.6, shade: 0.1, gloss: true });
    inked(ctx, ellipsePath(0, 0, 31, 31), C.cream, { b: { x: -31, y: -31, w: 62, h: 62 }, ink: INK, line: 2.6, shade: 0.08, gloss: false });
    // filled steam arc
    ctx.lineCap = 'butt';
    ctx.lineWidth = 8;
    ctx.strokeStyle = shadowOf(C.cream, 0.25);
    ctx.beginPath();
    ctx.arc(0, 0, 23, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    ctx.strokeStyle = low ? (Math.sin(this.time * 14) > 0 ? '#ff3d5a' : '#ffb3bd') : ratio < 0.5 ? C.sun : C.water;
    if (ratio > 0.005) {
      ctx.beginPath();
      ctx.arc(0, 0, 23, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * ratio));
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (0.75 + (1.5 * i) / 6);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 27, Math.sin(a) * 27);
      ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.stroke();
    }
    const na = Math.PI * (0.75 + 1.5 * ratio) + (low ? Math.sin(this.time * 30) * 0.05 : 0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(na) * 21, Math.sin(na) * 21);
    ctx.stroke();
    ctx.strokeStyle = '#e0303a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    hudText(ctx, 'STEAM', 0, 17, 13, '#ffffff', INK, 'center');
    ctx.restore();
    if (low && f.scene === 'playing') {
      const s = 1 + Math.sin(this.time * 10) * 0.06;
      ctx.save();
      ctx.translate(cx - 36, cy + 66 + dy);
      ctx.scale(s, s);
      droplet(ctx, -50, 0, 0.8);
      hudText(ctx, 'LOW STEAM!', -36, 0, 15, '#ff8a9a', INK, 'left');
      ctx.restore();
    }
  }

  private keyStrip(cx: number, y: number): void {
    const { ctx } = this;
    const label = (t: string, x: number, yy: number, s: number) => hudText(ctx, t, x, yy, s, INK, C.cream, 'center');
    const items: [string[], string][] = [[['up'], 'STEAM'], [['down'], 'BRAKE'], [['left', 'right'], 'LEAN'], [['SPACE'], 'HOP'], [['P'], 'PAUSE']];
    let total = 0;
    const widths = items.map(([keys, word]) => {
      ctx.font = '900 15px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
      const kw = keys.reduce((s, k) => s + (k.length > 1 && k !== 'up' && k !== 'down' && k !== 'left' && k !== 'right' ? 62 : 30) + 4, 0);
      const ww = kw + ctx.measureText(word).width + 18;
      total += ww;
      return ww;
    });
    let x = cx - total / 2;
    items.forEach(([keys, word], i) => {
      let kx = x;
      for (const k of keys) {
        const kw = k.length > 1 && !['up', 'down', 'left', 'right'].includes(k) ? 62 : 30;
        keyCap(ctx, kx, y, kw, k, label);
        kx += kw + 4;
      }
      hudText(ctx, word, kx + 2, y + 12, 15, '#ffffff', INK, 'left');
      x += widths[i];
    });
  }

  // ---------------------------------------------------------------- menus

  private dim(): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(43,21,8,0.32)';
    ctx.fillRect(0, 0, w, h);
  }

  private paused(): void {
    const { ctx, w, h } = this;
    this.dim();
    const e = easeOutBack(this.enter(0, 0.3), 2);
    ctx.save();
    ctx.translate(w / 2, h / 2 + (1 - e) * -300);
    panel(ctx, { x: -170, y: -110, w: 340, h: 220 }, { color: C.cream, ink: INK, tilt: -0.02, seed: 12 });
    letters(ctx, 'PAUSED', 0, -58, { size: 44, fill: C.sky, ink: INK, seed: 4, tracking: -4 });
    ctx.restore();
    const oy = (1 - e) * -300;
    this.menuButton('resume', 'RESUME', w / 2 - 150, h / 2 + 4 + oy, 150, 54, C.lime, 'P');
    this.menuButton('tracks', 'TRACKS', w / 2 + 10, h / 2 + 4 + oy, 140, 54, C.kettle, 'ESC');
    this.focus.add('resume');
  }

  private menuButton(id: string, label: string, x: number, y: number, bw: number, bh: number, color: string, key: string | null, enter = 1): void {
    const { ctx } = this;
    if (enter <= 0) return;
    const s = this.reduced ? 1 : easeOutElastic(enter);
    ctx.save();
    ctx.translate(x + bw / 2, y + bh / 2);
    ctx.scale(s, s);
    button(ctx, { x: -bw / 2, y: -bh / 2, w: bw, h: bh }, label, { color, ink: INK, hover: this.hov(id), seed: label.length * 3 + 1, labelSize: Math.min(bh * 0.4, 20) });
    ctx.restore();
    if (key) {
      const kw = key.length > 1 ? 54 : 30;
      keyCap(ctx, x + bw / 2 - kw / 2, y + bh + 6, kw, key, (t, kx, ky, sz) => hudText(ctx, t, kx, ky, sz, INK, C.cream, 'center'));
    }
    this.addHot(id, x, y, bw, bh);
  }

  private results(f: Frame, tier: Tier): void {
    const run = f.run;
    const t = run.endTimer;
    if (t < 0.9) return;
    const { ctx, w } = this;
    const local = t - 0.9;
    const e = this.reduced ? 1 : easeOutBack(Math.min(1, local / 0.4), 1.8);
    const pw = 430;
    const ph = 312;
    const cx = w * 0.62;
    const px = cx - pw / 2 + (1 - e) * 600;
    const py = 52;
    const pcx = px + pw / 2;
    ctx.save();
    panel(ctx, { x: px, y: py, w: pw, h: ph }, { color: C.cream, ink: INK, tilt: 0.015, seed: 6 });
    const cause = run.cause ?? 'bonk';
    letters(ctx, cause === 'dry' ? 'OUT OF STEAM' : HEADS[cause], pcx, py + 46, {
      size: cause === 'dry' ? 34 : 42, fill: cause === 'dry' ? C.sky : C.kettle, ink: INK, seed: 9, tracking: -4,
      appear: this.reduced ? undefined : Math.min(1, local / 0.5),
    });
    const pool = LINES[cause];
    const line = pool[(this.lineSeed + run.distance) % pool.length].replace('{goo}', tier.gooName);
    hudText(ctx, line, pcx, py + 96, 15, '#ffffff', INK, 'center');
    letters(ctx, run.distance + ' M', pcx, py + 142, { size: 46, fill: C.sun, ink: INK, seed: 2, tracking: -4 });

    const best = f.save.best[run.tier] ?? 0;
    const sy = py + 192;
    hudText(ctx, 'BEST ' + best + ' M', pcx - 150, sy, 15, '#ffffff', INK, 'left');
    this.flipIcon(pcx + 34, sy);
    hudText(ctx, String(run.flips), pcx + 48, sy, 15, '#ffffff', INK, 'left');
    droplet(ctx, pcx + 108, sy + 1, 0.65);
    hudText(ctx, String(run.water), pcx + 120, sy, 15, '#ffffff', INK, 'left');

    let msg: string;
    if (run.clearedNow) {
      const next = TIERS[run.tier + 1];
      msg = next ? 'TRACK CLEARED! ' + next.name.toUpperCase() + ' IS OPEN' : 'EVERY TRACK CLEARED!';
    } else if (f.save.cleared[run.tier]) msg = 'ENDLESS MODE: BEAT YOUR BEST';
    else msg = Math.max(0, tier.goal - run.distance) + ' M TO THE GOAL';
    hudText(ctx, msg, pcx, py + 222, 15, run.clearedNow ? C.lime : C.sun, INK, 'center');
    ctx.restore();

    if (run.newBest && run.distance === best && run.distance > 0) {
      const st = Math.min(1, Math.max(0, (local - 0.45) / 0.3));
      if (st > 0) {
        const s = this.reduced ? 1 : 2.2 - 1.2 * easeOutBack(st, 2.6);
        ctx.save();
        ctx.translate(px + pw - 52, py + 150);
        ctx.rotate(0.22);
        ctx.scale(s, s);
        const stamp = wobblyRect(-56, -20, 112, 40, 10, 2, 44);
        inked(ctx, stamp, C.gum, { b: { x: -56, y: -20, w: 112, h: 40 }, ink: INK, line: 3.5, shade: 0.15, gloss: true });
        letters(ctx, 'NEW BEST!', 0, 0, { size: 17, fill: '#ffffff', ink: INK, weight: 24, outline: 8, depth: 5, seed: 1, tracking: -3 });
        ctx.restore();
      }
    }

    const by = py + ph - 76;
    this.menuButton('again', 'RIDE AGAIN', pcx - 186, by, 196, 52, C.lime, 'SPACE', this.reduced ? 1 : Math.min(1, (local - 0.3) / 0.5));
    this.menuButton('tracks', 'TRACKS', pcx + 30, by, 150, 52, C.kettle, 'ESC', this.reduced ? 1 : Math.min(1, (local - 0.4) / 0.5));
    this.focus.add('again');
  }

  // ---------------------------------------------------------------- title

  private titlePose(t: number): Pose {
    const P = (k: string) => ({ x: REST[k][0], y: REST[k][1] });
    const wave = Math.sin(t * 7);
    const elbow = { x: 35, y: -64 };
    const ha = -1.25 + wave * 0.4;
    const hand = { x: elbow.x + Math.cos(ha) * 13, y: elbow.y + Math.sin(ha) * 13 };
    return {
      rw: { x: 0, y: 0, r: 13, angle: t * 1.2 },
      fw: { x: 46, y: 3, r: 10, angle: t * 1.6 },
      hip: P('hip'), neck: P('neck'), head: { x: 21, y: -79 }, hat: P('hat'),
      elbows: [elbow, P('e1')], hands: [hand, P('h1')], knees: [P('k0'), P('k1')], feet: [P('f0'), P('f1')],
      attached: true, hatOn: true,
    };
  }

  private title(f: Frame): void {
    const { ctx, w, h } = this;
    const t = this.time;
    const st = this.reduced ? 9 : this.sceneTime;
    this.backdrop(f.selected, true);

    // ground strip in the selected track's colours
    const th = THEMES[f.selected];
    const gy = 436;
    ctx.fillStyle = shadowOf(th.soil, 0.22);
    ctx.fillRect(0, gy, w, h - gy);
    ctx.fillStyle = th.soil;
    ctx.fillRect(0, gy, w, 30);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(-10, gy + 5);
    ctx.lineTo(w + 10, gy + 5);
    ctx.stroke();
    ctx.strokeStyle = shadowOf(th.top, 0.18);
    ctx.lineWidth = 9.5;
    ctx.stroke();
    ctx.strokeStyle = th.top;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, gy + 3);
    ctx.lineTo(w + 10, gy + 3);
    ctx.stroke();

    // the hero: Stickley on the kettle kart, popping a wheelie in the centre square
    const S = 2.27;
    const bob = this.reduced ? 0 : Math.sin(t * Math.PI * 4) * 1.5;
    const tilt = -0.2 + (this.reduced ? 0 : Math.sin(t * 2.2) * 0.03);
    const rwx = 400 - 30 * S;
    const rwy = gy - 13 * S + 2;
    ctx.fillStyle = 'rgba(43,21,8,0.22)';
    ctx.beginPath();
    ctx.ellipse(400, gy + 4, 90, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // steam puffs from the spout, drawn in hero space
    ctx.save();
    ctx.translate(rwx, rwy + bob);
    ctx.scale(S, S);
    ctx.rotate(tilt);
    for (let i = 0; i < 5; i++) {
      const u = ((t * 0.7 + i / 5) % 1);
      const px = 60 + u * 12 - Math.sin(u * 6 + i) * 3;
      const py = -34 - u * 46;
      const r = 3 + u * 7;
      ctx.globalAlpha = u > 0.75 ? (1 - u) / 0.25 : 1;
      ctx.fillStyle = '#cfe6f7';
      ctx.strokeStyle = '#8fb9da';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - r * 0.15, py - r * 0.2, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const blink = this.blinkT < 0.12 ? 1 : 0;
    drawRig(ctx, this.titlePose(t), {
      steam: 0.8, time: t, mood: 'grin', lookX: 0.35, lookY: 0.1, blink, squash: 0, rumble: Math.sin(t * 50) * 0.25, speed: 120,
    });
    ctx.restore();

    // title, top of the centre square
    const appear = this.reduced ? undefined : Math.min(1, st / 0.6);
    letters(ctx, 'KETTLE', 400, 52, { size: 50, fill: C.sun, ink: INK, seed: 14, tracking: -6, depth: 14, appear, time: t });
    letters(ctx, 'RATTLE', 400, 105, { size: 50, fill: C.kettle, ink: INK, seed: 27, tracking: -6, depth: 14, appear: appear === undefined ? undefined : Math.max(0, Math.min(1, (st - 0.12) / 0.6)), time: t + 0.5 });

    this.trackSigns(f, st);

    // right third: PLAY, how to play, sound
    const locked = f.selected >= f.save.unlocked;
    const pe = this.reduced ? 1 : easeOutElastic(Math.min(1, Math.max(0, (st - 0.2) / 0.55)));
    const pcx = 708;
    const pcy = 214;
    if (pe > 0) {
      ctx.save();
      ctx.translate(pcx, pcy);
      ctx.scale(pe, pe);
      const pulse = locked || this.reduced ? 0 : Math.max(0, Math.sin(t * 4)) * 0.25;
      playButton(ctx, 0, 0, 52, locked ? '#b9b0a4' : C.lime, Math.max(this.hov('play'), pulse), INK);
      if (locked) padlock(ctx, 30, 30, 1);
      ctx.restore();
    }
    this.addHot('play', pcx - 56, pcy - 56, 112, 116);
    const label = (s: string, x: number, y: number, sz: number) => hudText(ctx, s, x, y, sz, INK, C.cream, 'center');
    if (pe > 0.5) keyCap(ctx, pcx - 31, pcy + 66, 62, 'SPACE', label);
    this.menuButton('howto', 'HOW TO', pcx - 70, 318, 140, 50, C.sky, 'H', this.reduced ? 1 : Math.min(1, Math.max(0, (st - 0.35) / 0.5)));
    coinIcon(ctx, w - 30, 30, 20, f.muted ? 'muted' : 'sound', this.hov('sound'));
    this.addHot('sound', w - 52, 8, 44, 44);

    if (f.howto) this.howto();
  }

  private trackSigns(f: Frame, st: number): void {
    const { ctx } = this;
    // signpost
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(30, 440);
    ctx.lineTo(30, 70);
    ctx.stroke();
    ctx.strokeStyle = '#a86e36';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = lightOf('#a86e36', 0.35);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(28, 434);
    ctx.lineTo(28, 76);
    ctx.stroke();
    const label = (s: string, x: number, y: number, sz: number) => hudText(ctx, s, x, y, sz, INK, C.cream, 'center');
    TIERS.forEach((tier, i) => {
      const id = 'track' + i;
      const y = 92 + i * 92;
      const e = this.reduced ? 1 : easeOutBack(Math.min(1, Math.max(0, (st - 0.1 - i * 0.07) / 0.35)), 2);
      const locked = i >= f.save.unlocked;
      const sel = i === f.selected;
      if (sel) this.focus.add(id);
      const hv = this.hov(id);
      ctx.save();
      ctx.translate(12 + (e - 1) * 220 + 78, y + 34);
      ctx.scale(1 + hv * 0.07, 1 + hv * 0.07);
      ctx.rotate((i % 2 ? 0.03 : -0.03) + hv * 0.02);
      const board = new Path2D();
      board.moveTo(-74, -30);
      board.lineTo(62, -30);
      board.lineTo(80, 0);
      board.lineTo(62, 30);
      board.lineTo(-74, 30);
      board.closePath();
      ctx.fillStyle = 'rgba(43,21,8,0.3)';
      ctx.save();
      ctx.translate(4, 5);
      ctx.fill(board);
      ctx.restore();
      const wood = locked ? '#c8bba8' : sel ? '#f2b56a' : '#e0a05a';
      inked(ctx, board, wood, { b: { x: -74, y: -30, w: 154, h: 60 }, ink: INK, line: sel ? 4.2 : 3.4, shade: 0.16, gloss: false });
      ctx.strokeStyle = shadowOf(wood, 0.18);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-66, 2);
      ctx.lineTo(60, 2);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-66, -22, 1.8, 0, Math.PI * 2);
      ctx.arc(-66, 22, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // number medallion in the track's colours
      const th = THEMES[i];
      inked(ctx, ellipsePath(-46, 0, 17, 17), locked ? '#b9b0a4' : th.near, { b: { x: -63, y: -17, w: 34, h: 34 }, ink: INK, line: 3, shade: 0.14, gloss: true });
      if (locked) padlock(ctx, -46, -1, 0.72);
      else letters(ctx, String(i + 1), -46, 0, { size: 20, fill: '#ffffff', ink: INK, weight: 26, outline: 9, depth: 6, seed: i + 2 });
      const [a, b] = tier.name.toUpperCase().split(' ');
      hudText(ctx, a, 10, -15, 14, '#ffffff', INK, 'center');
      hudText(ctx, b, 10, 2, 14, '#ffffff', INK, 'center');
      if (locked) hudText(ctx, 'CLEAR TRACK ' + i, 10, 19, 13, C.cream, INK, 'center');
      else if (f.save.cleared[i]) {
        star(ctx, -12, 19, 6);
        hudText(ctx, (f.save.best[i] ?? 0) + ' M', 18, 19, 13, C.sun, INK, 'center');
      } else hudText(ctx, 'BEST ' + (f.save.best[i] ?? 0) + ' M', 10, 19, 13, C.sun, INK, 'center');
      ctx.restore();
      this.addHot(id, 12, y + 2, 164, 64);
      if (sel && e >= 1) {
        const ax = 180 + (this.reduced ? 0 : Math.sin(this.time * 8) * 4);
        const tri = new Path2D();
        tri.moveTo(ax, y + 34);
        tri.lineTo(ax + 16, y + 24);
        tri.lineTo(ax + 16, y + 44);
        tri.closePath();
        inked(ctx, tri, C.sun, { b: { x: ax, y: y + 24, w: 16, h: 20 }, ink: INK, line: 3, shade: 0.15, gloss: false });
      }
    });
    keyCap(ctx, 46, 380, 30, 'up', label);
    keyCap(ctx, 80, 380, 30, 'down', label);
  }

  private howto(): void {
    const { ctx, w } = this;
    this.dim();
    const e = this.reduced ? 1 : easeOutBack(Math.min(1, this.howtoT() / 0.3), 1.8);
    ctx.save();
    ctx.translate(0, (1 - e) * -400);
    const b = { x: w / 2 - 290, y: 26, w: 580, h: 398 };
    panel(ctx, b, { color: C.cream, ink: INK, tilt: -0.01, seed: 31 });
    letters(ctx, 'HOW TO PLAY', w / 2, 70, { size: 36, fill: C.sky, ink: INK, seed: 3, tracking: -4 });
    const label = (s: string, x: number, y: number, sz: number) => hudText(ctx, s, x, y, sz, INK, C.cream, 'center');
    const rows: [string[], string][] = [[['up'], 'STEAM AHEAD'], [['down'], 'BRAKE / REVERSE'], [['left', 'right'], 'LEAN BACK / FORWARD'], [['SPACE'], 'STEAM HOP'], [['R'], 'RESTART'], [['P'], 'PAUSE'], [['M'], 'SOUND']];
    rows.forEach(([keys, word], i) => {
      const y = 104 + i * 38;
      let x = b.x + 40;
      for (const k of keys) {
        const kw = k.length > 1 && !['up', 'down', 'left', 'right'].includes(k) ? 62 : 30;
        keyCap(ctx, x, y, kw, k, label);
        x += kw + 4;
      }
      hudText(ctx, word, b.x + 116, y + 12, 15, '#ffffff', INK, 'left');
    });
    // right column: the three rules as little drawings
    const rx = b.x + 400;
    droplet(ctx, rx - 40, 122, 1.2);
    hudText(ctx, '= STEAM', rx - 20, 124, 16, C.water, INK, 'left');
    this.flipIcon(rx - 40, 190, 2);
    hudText(ctx, 'FLIP =', rx - 20, 180, 16, C.gum, INK, 'left');
    hudText(ctx, '+STEAM', rx - 20, 200, 16, C.water, INK, 'left');
    ctx.save();
    ctx.translate(rx - 40, 258);
    inked(ctx, ellipsePath(0, 0, 13, 13), C.head, { b: { x: -13, y: -13, w: 26, h: 26 }, ink: INK, line: 2.6, shade: 0.12, gloss: false });
    star(ctx, -12, -14, 6, C.sun, 0.3);
    star(ctx, 12, -16, 5, C.sun, 0.8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    for (const ex of [-4, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, -4);
      ctx.lineTo(ex + 2.5, 1);
      ctx.moveTo(ex + 2.5, -4);
      ctx.lineTo(ex - 2.5, 1);
      ctx.stroke();
    }
    ctx.restore();
    hudText(ctx, 'NO HEAD', rx - 20, 250, 16, C.kettle, INK, 'left');
    hudText(ctx, 'BONKS!', rx - 20, 270, 16, C.kettle, INK, 'left');
    ctx.restore();
    this.menuButton('close', 'GOT IT!', w / 2 + 70, 352 + (1 - e) * -400, 150, 50, C.lime, null);
    this.focus.add('close');
  }

  private howtoOpenedAt = -1;
  private howtoT(): number {
    if (this.howtoOpenedAt < 0) this.howtoOpenedAt = this.time;
    return this.time - this.howtoOpenedAt;
  }

  /** Call when the how-to panel closes so it pops in again next time. */
  resetHowto(): void {
    this.howtoOpenedAt = -1;
  }
}
