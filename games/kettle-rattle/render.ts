/** All drawing for Kettle Rattle: parallax backdrop, track, kart, Stickley, effects, HUD and menus. */
import type { Particle } from './physics';
import type { Kart } from './rig';
import { PX_PER_M, TIERS, type Tier } from './track';
import type { Run, Save } from './game';

export interface Puff { x: number; y: number; vx: number; vy: number; size: number; life: number; max: number }
export interface Toast { text: string; color: string; life: number; max: number; big: boolean }
export interface Burst { x: number; y: number; text: string; t: number }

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
}

interface Confetto { x: number; y: number; vx: number; vy: number; rot: number; vr: number; color: string; life: number }

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const INK = '#1d1b2b';
const ZOOM = 1.15;
const CONFETTI = ['#ff5d73', '#ffd84a', '#5ee0a0', '#6cc7ff', '#c08cff'];

const LINES: Record<string, string[]> = {
  bonk: ['Stickley tried to headbutt the landscape.', 'The ground won that argument.', 'Helmet? Stickley prefers a bobble hat.'],
  splosh: ['Stickley went for a swim in the {goo}.', 'A dip in the {goo}. Delicious, but wet.', 'Kettle + {goo} = a very odd tea.'],
  topple: ['The kettle is now a turtle.', 'Wheels up! Stickley down.', 'Technically still parked.'],
  eject: ['Stickley left the kart. The kart did not notice.', 'Unplanned dismount, perfect ten.', 'Seatbelts are for kettles, apparently.'],
  dry: ['The kettle ran dry. Time for a refill.', 'Out of steam. Out of puff. Out of luck.'],
};

export class Renderer {
  camX = 0;
  camY = 0;
  private time = 0;
  private flash = 0;
  private nextBolt = 6;
  private bolt: { x: number; y: number }[] = [];
  private readonly confettiList: Confetto[] = [];
  private readonly stars: { x: number; y: number; r: number }[] = [];
  private lineSeed = 0;

  constructor(private readonly ctx: CanvasRenderingContext2D, private readonly w: number, private readonly h: number) {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) this.stars.push({ x: rnd() * w, y: rnd() * h * 0.6, r: 0.6 + rnd() * 1.4 });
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
  }

  confetti(x: number, y: number): void {
    for (let i = 0; i < 70; i++) {
      this.confettiList.push({
        x, y, vx: (Math.random() - 0.5) * 420, vy: -150 - Math.random() * 380, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        color: CONFETTI[i % CONFETTI.length], life: 2.5 + Math.random(),
      });
    }
  }

  tick(dt: number, run: Run, title: boolean, lost = false): void {
    this.time += dt;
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
    if (TIERS[run.tier].stars) {
      this.flash *= 0.9;
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 5 + Math.random() * 7;
        this.flash = 1;
        const pts = [{ x: 80 + Math.random() * (this.w - 160), y: 0 }];
        while (pts[pts.length - 1].y < this.h * 0.45) {
          const p = pts[pts.length - 1];
          pts.push({ x: p.x + (Math.random() - 0.5) * 50, y: p.y + 18 + Math.random() * 22 });
        }
        this.bolt = pts;
      }
    }
  }

  draw(f: Frame): void {
    const { ctx } = this;
    const tier = TIERS[f.run.tier];
    ctx.save();
    const sx = f.shake > 0.3 ? (Math.random() - 0.5) * f.shake : 0;
    const sy = f.shake > 0.3 ? (Math.random() - 0.5) * f.shake : 0;
    this.backdrop(tier);
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-this.camX + sx, -this.camY + sy);
    this.trackLayer(f, tier);
    this.puffLayer(f.puffs);
    this.kart(f.run.kart, f.run.steam / f.steamMax, f.run.ticks);
    this.burstLayer(f.bursts);
    this.confettiLayer();
    ctx.restore();

    if (f.scene === 'title') this.title(f);
    else {
      this.hud(f, tier);
      if (f.scene === 'paused') this.paused();
      if (f.scene === 'lost') this.results(f, tier);
    }
    this.toastLayer(f.toasts);
  }

  // ------------------------------------------------------------- backdrop

  private backdrop(tier: Tier): void {
    const { ctx, w, h } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, tier.sky[0]);
    sky.addColorStop(1, tier.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    if (tier.stars) {
      ctx.fillStyle = '#fff';
      for (const s of this.stars) {
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(this.time * 2 + s.x);
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f4f1d0';
      ctx.beginPath();
      ctx.arc(w * 0.8, 70, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tier.sky[0];
      ctx.beginPath();
      ctx.arc(w * 0.8 + 11, 62, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,250,210,0.35)';
      ctx.beginPath();
      ctx.arc(w * 0.82, 78, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(w * 0.82, 78, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    const cloudShift = this.camX * 0.08 + this.time * 6;
    ctx.fillStyle = tier.stars ? 'rgba(120,110,180,0.45)' : 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 6; i++) {
      const span = w + 240;
      const x = (((i * 197 - cloudShift) % span) + span) % span - 120;
      const y = 40 + ((i * 53) % 90);
      this.cloud(x, y, 0.8 + ((i * 37) % 5) / 8);
    }

    if (tier.stars && this.flash > 0.05) {
      ctx.strokeStyle = `rgba(255,255,220,${this.flash})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      this.bolt.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }

    const vy = Math.max(-60, Math.min(60, -this.camY * 0.08));
    this.hillLayer(tier.hills[0], 0.15, h * 0.52 + vy, 46, 0.0045, 1.3);
    this.hillLayer(tier.hills[1], 0.35, h * 0.64 + vy * 1.6, 36, 0.008, 4.1);

    if (tier.stars && this.flash > 0.05) {
      ctx.fillStyle = `rgba(230,230,255,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private cloud(x: number, y: number, s: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 20 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 44 * s, y, 17 * s, 0, Math.PI * 2);
    ctx.rect(x, y, 44 * s, 16 * s);
    ctx.fill();
  }

  private hillLayer(color: string, parallax: number, base: number, amp: number, freq: number, phase: number): void {
    const { ctx, w, h } = this;
    const off = this.camX * parallax;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 16; x += 16) {
      const wx = x + off;
      const y = base - amp * (0.6 * Math.sin(wx * freq + phase) + 0.4 * Math.sin(wx * freq * 2.3 + phase * 2));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // ---------------------------------------------------------------- track

  private trackLayer(f: Frame, tier: Tier): void {
    const { ctx } = this;
    const pts = f.run.track.points;
    const x0 = this.camX - 60;
    const x1 = this.camX + this.vw + 60;
    const bottom = this.camY + this.vh + 80;
    let i0 = 0;
    while (i0 < pts.length - 1 && pts[i0 + 1].x < x0) i0++;
    let i1 = i0;
    while (i1 < pts.length - 1 && pts[i1].x < x1) i1++;

    ctx.fillStyle = tier.soil;
    ctx.beginPath();
    ctx.moveTo(pts[i0].x, bottom);
    for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i1].x, bottom);
    ctx.closePath();
    ctx.fill();

    // Goo pools fill the bottom of each pit.
    for (let i = i0; i < i1; i++) {
      const a = pts[i];
      if (a.kind !== 'goo') continue;
      const b = pts[i + 1];
      ctx.fillStyle = tier.goo;
      ctx.beginPath();
      ctx.moveTo(a.x, bottom);
      for (let x = a.x; x <= b.x; x += 8) ctx.lineTo(x, a.y - 6 + Math.sin(x * 0.08 + this.time * 3) * 3);
      ctx.lineTo(b.x, a.y - 6);
      ctx.lineTo(b.x, bottom);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let k = 0; k < 4; k++) {
        const bx = a.x + ((k * 53 + this.time * 20) % Math.max(10, b.x - a.x));
        const by = a.y + 10 + ((k * 31 + this.time * 30) % 40);
        ctx.beginPath();
        ctx.arc(bx, by, 3 + (k % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }


    // Pebbles in the soil.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    const cell = 46;
    for (let c = Math.floor(x0 / cell); c < x1 / cell; c++) {
      const hsh = Math.sin(c * 12.9898) * 43758.5453;
      const fr = hsh - Math.floor(hsh);
      const px = c * cell + fr * cell;
      const gy = f.run.track.heightAt(px);
      ctx.beginPath();
      ctx.ellipse(px, gy + 22 + fr * 40, 3 + fr * 4, 2 + fr * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grass / crust along walkable faces only.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [width, color, dy] of [[14, tier.ground, 4], [3, tier.edge, 0]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = i0; i < i1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (a.kind === 'goo' || Math.abs(b.x - a.x) < 1) continue;
        ctx.moveTo(a.x, a.y + dy);
        ctx.lineTo(b.x, b.y + dy);
      }
      ctx.stroke();
    }

    for (const pr of f.run.track.props) {
      if (pr.x > x1 || pr.x + pr.w < x0) continue;
      if (pr.kind === 'cube') this.cube(pr.x, pr.y, pr.w, pr.h);
      else this.log(pr.x + pr.h, pr.y, pr.h);
    }

    for (let i = i0; i < i1; i++) if (pts[i].kind === 'spring') this.spring(pts[i].x, pts[i].y, pts[i + 1].x, f.run.ticks);

    const run = f.run;
    const signStart = Math.max(100, Math.ceil(x0 / PX_PER_M / 100) * 100);
    for (let m = signStart; m * PX_PER_M < x1; m += 100) this.sign(m * PX_PER_M, run.track.heightAt(m * PX_PER_M), `${m} m`, m === tier.goal);
    const goalX = tier.goal * PX_PER_M;
    if (goalX > x0 - 100 && goalX < x1 + 100) this.goalArch(goalX, run.track.heightAt(goalX), tier.goal);
    const best = f.save.best[run.tier] ?? 0;
    const bestX = best * PX_PER_M;
    if (best > 0 && bestX > x0 && bestX < x1 && f.scene !== 'title') this.bestFlag(bestX, run.track.heightAt(bestX));

    for (const d of run.track.droplets) {
      if (d.taken || d.x < x0 || d.x > x1) continue;
      this.droplet(d.x, d.y + Math.sin(this.time * 3 + d.x) * 3);
    }
  }

  private spring(x1: number, y: number, x2: number, ticks: number): void {
    const { ctx } = this;
    const squash = Math.sin(ticks * 0.3) * 1.5;
    ctx.fillStyle = '#555a6e';
    ctx.fillRect(x1 + 2, y - 3, x2 - x1 - 4, 6);
    ctx.strokeStyle = '#c9ced9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = x1 + 8; x < x2 - 6; x += 12) {
      ctx.moveTo(x, y - 2);
      ctx.lineTo(x + 6, y - 9 - squash);
      ctx.lineTo(x + 12, y - 2);
    }
    ctx.stroke();
    ctx.fillStyle = '#ff5d73';
    this.roundRect(x1, y - 14 - squash, x2 - x1, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BOING', (x1 + x2) / 2, y - 17 - squash);
  }

  private cube(x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#fbfaf4';
    ctx.strokeStyle = '#8f8aa3';
    ctx.lineWidth = 2;
    this.roundRect(x - 1, y - h - 3, w + 2, h + 6, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e4e1ee';
    ctx.fillRect(x + w * 0.62, y - h + 2, w * 0.3, h);
    ctx.fillStyle = '#c8c3d8';
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 5 + ((i * 13) % (w - 10)), y - h + 4 + ((i * 7) % Math.max(4, h - 8)), 2, 2);
  }

  private log(cx: number, cy: number, r: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#9a6633';
    ctx.strokeStyle = '#5a3a1c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d9a86a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
    ctx.moveTo(cx + r * 0.25, cy);
    ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  private sign(x: number, y: number, label: string, isGoal: boolean): void {
    if (isGoal) return;
    const { ctx } = this;
    ctx.fillStyle = '#6b4526';
    ctx.fillRect(x - 2, y - 44, 4, 44);
    ctx.fillStyle = '#c98c4f';
    this.roundRect(x - 24, y - 58, 48, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#6b4526';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3b2412';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 49);
    ctx.textBaseline = 'alphabetic';
  }

  private goalArch(x: number, y: number, goal: number): void {
    const { ctx } = this;
    for (const px of [x - 70, x + 70]) {
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 ? '#fff' : INK;
        ctx.fillRect(px - 4, y - 150 + k * 19, 8, 19);
      }
    }
    ctx.fillStyle = '#ff5d73';
    this.roundRect(x - 84, y - 176, 168, 34, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    this.outlined(`GOAL ${goal} m`, x, y - 152, 20, '#fff');
  }

  private bestFlag(x: number, y: number): void {
    const { ctx } = this;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 62);
    ctx.stroke();
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath();
    ctx.moveTo(x, y - 62);
    ctx.lineTo(x + 34, y - 54);
    ctx.lineTo(x, y - 44);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `bold 9px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('BEST', x + 3, y - 50);
  }

  private droplet(x: number, y: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#3aa7f0';
    ctx.strokeStyle = '#0d5f9c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.bezierCurveTo(x + 4, y - 6, x + 8, y - 2, x + 8, y + 3);
    ctx.arc(x, y + 3, 8, 0, Math.PI);
    ctx.bezierCurveTo(x - 8, y - 2, x - 4, y - 6, x, y - 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(x - 3, y + 1, 2, 3.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ----------------------------------------------------------------- kart

  private kart(k: Kart, steamRatio: number, ticks: number): void {
    const { ctx } = this;
    const ang = Math.atan2(k.fw.y - k.rw.y, k.fw.x - k.rw.x) - Math.atan2(3, 46);
    const backIdx = 1;
    this.limb(k.hip, k.knees[backIdx], k.feet[backIdx], '#55536a');
    this.limb(k.neck, k.elbows[backIdx], k.hands[backIdx], '#55536a');

    ctx.save();
    ctx.translate(k.rw.x, k.rw.y);
    ctx.rotate(ang);
    const rumble = k.attached ? Math.sin(ticks * 0.9) * 0.6 : 0;
    ctx.translate(0, rumble);
    // struts
    ctx.strokeStyle = '#4a3a2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(0, 0);
    ctx.moveTo(38, -10);
    ctx.lineTo(46, 3);
    ctx.stroke();
    // spout
    ctx.fillStyle = '#c4692e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(36, -26);
    ctx.quadraticCurveTo(50, -24, 56, -32);
    ctx.lineTo(61, -28);
    ctx.quadraticCurveTo(54, -14, 38, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // body
    const body = ctx.createRadialGradient(15, -30, 3, 22, -22, 26);
    body.addColorStop(0, '#ffcf9a');
    body.addColorStop(0.35, '#e8894a');
    body.addColorStop(1, '#a34c1f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(22, -22, 21, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7d3a17';
    this.roundRect(4, -11, 36, 7, 3);
    ctx.fill();
    ctx.stroke();
    // lid + knob
    ctx.fillStyle = '#d8783c';
    ctx.beginPath();
    ctx.ellipse(21, -38, 10, 5, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2f2a3d';
    ctx.beginPath();
    ctx.arc(21, -44, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // handlebar post
    ctx.strokeStyle = '#2f2a3d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(30, -34);
    ctx.lineTo(35, -47);
    ctx.stroke();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.arc(35, -47, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // pressure gauge
    ctx.fillStyle = '#fdf6e3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(14, -22, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const needle = Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, steamRatio)));
    ctx.strokeStyle = '#d0263a';
    ctx.beginPath();
    ctx.moveTo(14, -22);
    ctx.lineTo(14 + Math.cos(needle) * 4.5, -22 + Math.sin(needle) * 4.5);
    ctx.stroke();
    ctx.restore();

    this.wheel(k.rw);
    this.wheel(k.fw);

    // Stickley
    this.limb(k.hip, k.knees[0], k.feet[0], INK);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(k.hip.x, k.hip.y);
    ctx.lineTo(k.neck.x, k.neck.y);
    ctx.lineTo(k.head.x, k.head.y);
    ctx.stroke();
    this.limb(k.neck, k.elbows[0], k.hands[0], INK);
    this.head(k);
  }

  private limb(a: Particle, b: Particle, c: Particle, color: string): void {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
  }

  private head(k: Kart): void {
    const { ctx } = this;
    const h = k.head;
    const up = Math.atan2(h.y - k.neck.y, h.x - k.neck.x) + Math.PI / 2;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(up);
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    if (k.attached) {
      ctx.beginPath();
      ctx.arc(2, -2, 1.4, 0, Math.PI * 2);
      ctx.arc(6, -2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4, 1.5, 2.8, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      for (const ex of [1.5, 6]) {
        ctx.beginPath();
        ctx.moveTo(ex - 1.6, -3.6);
        ctx.lineTo(ex + 1.6, -0.4);
        ctx.moveTo(ex + 1.6, -3.6);
        ctx.lineTo(ex - 1.6, -0.4);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(4, 3, 1.6, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (!k.attached) {
      ctx.fillStyle = '#ffd84a';
      for (let i = 0; i < 3; i++) {
        const t = this.time * 4 + (i * Math.PI * 2) / 3;
        this.star(h.x + Math.cos(t) * 13, h.y - 14 + Math.sin(t) * 4, 3.5);
      }
    }

    const hat = k.hat;
    const ha = k.attached ? up : Math.atan2(hat.y - h.y, hat.x - h.x) + Math.PI / 2;
    const hx = k.attached ? h.x + Math.sin(up) * 6 : hat.x;
    const hy = k.attached ? h.y - Math.cos(up) * 6 : hat.y;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ha);
    ctx.fillStyle = '#e8364f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 8.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-8.5, -1, 17, 3);
    ctx.beginPath();
    ctx.arc(0, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private wheel(p: Particle): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#2a2633';
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e6c27a';
    ctx.beginPath();
    ctx.arc(0, 0, p.r - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(p.angle);
    ctx.strokeStyle = '#7a5a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(t) * (p.r - 4), Math.sin(t) * (p.r - 4));
    }
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // -------------------------------------------------------------- effects

  private puffLayer(puffs: Puff[]): void {
    const { ctx } = this;
    for (const p of puffs) {
      const t = p.life / p.max;
      ctx.fillStyle = `rgba(255,255,255,${0.75 * t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.8 - t), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private burstLayer(bursts: Burst[]): void {
    const { ctx } = this;
    for (const b of bursts) {
      if (b.t > 1.8) continue;
      const s = b.t < 0.15 ? b.t / 0.15 * 1.2 : 1 + Math.sin(b.t * 10) * 0.03;
      const alpha = b.t > 1.4 ? 1 - (b.t - 1.4) / 0.4 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(b.x, b.y - 30 - b.t * 10);
      ctx.scale(s, s);
      ctx.rotate(-0.12);
      ctx.fillStyle = '#ffd84a';
      ctx.strokeStyle = '#e8364f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const r = i % 2 ? 30 : 50;
        const t = (i / 24) * Math.PI * 2;
        ctx.lineTo(Math.cos(t) * r * 1.5, Math.sin(t) * r * 0.85);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.outlined(b.text, 0, 9, 26, '#e8364f', '#fff');
      ctx.restore();
    }
  }

  private confettiLayer(): void {
    const { ctx } = this;
    for (const c of this.confettiList) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }

  private toastLayer(toasts: Toast[]): void {
    toasts.forEach((t, i) => {
      const age = t.max - t.life;
      const pop = age < 0.12 ? age / 0.12 : 1;
      this.ctx.globalAlpha = Math.min(1, t.life / 0.4);
      this.outlined(t.text, this.w / 2, 112 + i * 32 - (1 - pop) * 10, t.big ? 32 : 20, t.color);
      this.ctx.globalAlpha = 1;
    });
  }

  // ------------------------------------------------------------------ HUD

  private hud(f: Frame, tier: Tier): void {
    const { ctx, w } = this;
    const run = f.run;
    const best = f.save.best[run.tier] ?? 0;

    ctx.fillStyle = 'rgba(20,18,35,0.45)';
    this.roundRect(12, 10, 170, 64, 10);
    ctx.fill();
    ctx.textAlign = 'left';
    this.outlined(`${run.distance} m`, 24, 46, 30, '#fff', INK, 'left');
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`BEST ${Math.max(best, run.distance)} m`, 24, 64);
    ctx.fillStyle = '#cfd3ff';
    ctx.textAlign = 'right';
    ctx.fillText(`flips ${run.flips}`, 172, 64);

    // Goal progress bar
    const bx = 250;
    const bw = 300;
    const prog = Math.min(1, run.distance / tier.goal);
    ctx.fillStyle = 'rgba(20,18,35,0.45)';
    this.roundRect(bx - 10, 14, bw + 20, 34, 10);
    ctx.fill();
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    const cleared = f.save.cleared[run.tier];
    ctx.fillText(cleared ? `${tier.name.toUpperCase()} · CLEARED · ENDLESS` : `${tier.name.toUpperCase()} · GOAL ${tier.goal} m`, bx + bw / 2, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    this.roundRect(bx, 34, bw, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = cleared ? '#5ee0a0' : '#ffd84a';
    this.roundRect(bx, 34, Math.max(7, bw * prog), 7, 3.5);
    ctx.fill();

    // Steam dial
    const cx = w - 52;
    const cy = 50;
    const ratio = Math.max(0, run.steam / f.steamMax);
    const low = ratio < 0.2;
    ctx.fillStyle = 'rgba(20,18,35,0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, 27, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    ctx.strokeStyle = low ? (Math.sin(this.time * 14) > 0 ? '#ff5d73' : '#ffb3bd') : ratio < 0.5 ? '#ffd84a' : '#6cc7ff';
    ctx.beginPath();
    ctx.arc(cx, cy, 27, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * ratio));
    ctx.stroke();
    const na = Math.PI * (0.75 + 1.5 * ratio);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * 20, cy + Math.sin(na) * 20);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('STEAM', cx, cy + 26);
    if (low && f.scene === 'playing') this.outlined('LOW STEAM! grab water', cx - 40, cy + 58, 13, '#ff8a9a', INK, 'center');

    if (f.scene === 'playing' && run.ticks < 60 * 6) {
      ctx.globalAlpha = Math.min(1, (60 * 6 - run.ticks) / 60);
      ctx.fillStyle = 'rgba(20,18,35,0.55)';
      this.roundRect(w / 2 - 270, this.h - 44, 540, 30, 10);
      ctx.fill();
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText('↑ steam ahead   ↓ brake   ◀ ▶ lean   SPACE hop   P pause', w / 2, this.h - 24);
      ctx.globalAlpha = 1;
    }
    if (f.muted) {
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', w - 12, this.h - 10);
    }
  }

  private paused(): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(20,18,35,0.55)';
    ctx.fillRect(0, 0, w, h);
    this.outlined('PAUSED', w / 2, h / 2 - 10, 44, '#fff');
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText('P / SPACE continue   ·   ESC track select   ·   M sound', w / 2, h / 2 + 26);
  }

  private results(f: Frame, tier: Tier): void {
    const run = f.run;
    const t = run.endTimer;
    if (t < 0.9) return;
    const { ctx, w, h } = this;
    const a = Math.min(1, (t - 0.9) / 0.3);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(20,18,35,0.45)';
    ctx.fillRect(0, 0, w, h);
    const pw = 440;
    const ph = 250;
    const cxp = w * 0.62;
    const px = cxp - pw / 2;
    const py = h / 2 - ph / 2 + (1 - a) * 20 + 10;
    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    this.roundRect(px, py, pw, ph, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8364f';
    this.roundRect(px, py, pw, 44, 18);
    ctx.fill();
    ctx.fillRect(px, py + 24, pw, 20);
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(px, py + 44);
    ctx.lineTo(px + pw, py + 44);
    ctx.stroke();
    const head = { bonk: 'BONK!', splosh: 'SPLOSH!', topple: 'KER-FLUMP!', eject: 'WHOOPS!', dry: 'OUT OF STEAM' }[run.cause ?? 'bonk'];
    this.outlined(head, cxp, py + 33, 26, '#fff');
    const pool = LINES[run.cause ?? 'bonk'];
    const line = pool[(this.lineSeed + run.distance) % pool.length].replace('{goo}', tier.gooName);
    ctx.font = `italic 14px ${FONT}`;
    ctx.fillStyle = '#5a5470';
    ctx.textAlign = 'center';
    ctx.fillText(line, cxp, py + 68);

    this.outlined(`${run.distance} m`, cxp, py + 118, 44, '#ffd84a');
    const best = f.save.best[run.tier] ?? 0;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.fillText(`best ${best} m   ·   flips ${run.flips}   ·   water ${run.water}`, cxp, py + 146);
    if (run.newBest && run.distance === best && run.distance > 0) {
      ctx.save();
      ctx.translate(px + pw - 62, py + 98);
      ctx.rotate(0.25);
      ctx.fillStyle = '#5ee0a0';
      this.roundRect(-40, -13, 80, 26, 8);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      this.outlined('NEW BEST', 0, 6, 14, '#fff');
      ctx.restore();
    }
    let msg: string;
    if (run.clearedNow) {
      const next = TIERS[run.tier + 1];
      msg = next ? `Track cleared! ${next.name} is now open.` : 'Every track cleared. Stickley salutes you!';
    } else if (f.save.cleared[run.tier]) msg = 'Track cleared. Now it is just you versus your best.';
    else msg = `${Math.max(0, tier.goal - run.distance)} m to go until the goal at ${tier.goal} m.`;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = run.clearedNow ? '#1f9a5e' : '#7a6f8f';
    ctx.fillText(msg, cxp, py + 176);

    const blink = Math.sin(this.time * 5) > -0.3;
    ctx.fillStyle = INK;
    this.roundRect(px + 40, py + 196, pw - 80, 36, 10);
    ctx.fill();
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = blink ? '#ffd84a' : '#fff';
    ctx.fillText('SPACE ride again     ESC track select', cxp, py + 219);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- title

  private title(f: Frame): void {
    const { ctx, w } = this;
    const t = f.titleTime;
    const word = 'KETTLE RATTLE';
    ctx.font = `900 62px ${FONT}`;
    const total = ctx.measureText(word).width + (word.length - 1) * 2;
    let x = w / 2 - total / 2;
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const cw = ctx.measureText(ch).width;
      const y = 92 + Math.sin(t * 3 + i * 0.6) * 4;
      const rot = Math.sin(t * 2.2 + i) * 0.05;
      ctx.save();
      ctx.translate(x + cw / 2, y);
      ctx.rotate(rot);
      ctx.lineWidth = 12;
      ctx.strokeStyle = INK;
      ctx.strokeText(ch, -cw / 2, 0);
      ctx.fillStyle = i < 6 ? '#ff8a3d' : '#ffd84a';
      ctx.fillText(ch, -cw / 2, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillText(ch, -cw / 2, -3);
      ctx.fillStyle = i < 6 ? '#ff8a3d' : '#ffd84a';
      ctx.fillText(ch, -cw / 2, 1);
      ctx.restore();
      x += cw + 2;
    }
    ctx.fillStyle = 'rgba(20,18,35,0.6)';
    this.roundRect(w / 2 - 230, 110, 460, 26, 13);
    ctx.fill();
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Stickley, one steam-powered kettle kart, and a lot of bad ideas', w / 2, 128);

    // Tier cards
    const cw = 236;
    const gap = 16;
    const cy = 318;
    const startX = w / 2 - (cw * 3 + gap * 2) / 2;
    TIERS.forEach((tier, i) => {
      const cx = startX + i * (cw + gap);
      const locked = i >= f.save.unlocked;
      const sel = i === f.selected;
      const lift = sel ? -6 - Math.sin(t * 4) * 2 : 0;
      ctx.save();
      ctx.translate(0, lift);
      const g = ctx.createLinearGradient(0, cy, 0, cy + 108);
      g.addColorStop(0, tier.sky[0]);
      g.addColorStop(1, tier.ground);
      ctx.fillStyle = g;
      ctx.strokeStyle = sel ? '#ffd84a' : INK;
      ctx.lineWidth = sel ? 5 : 3;
      this.roundRect(cx, cy, cw, 108, 14);
      ctx.fill();
      ctx.stroke();
      if (sel) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        this.roundRect(cx - 4, cy - 4, cw + 8, 116, 17);
        ctx.stroke();
      }
      this.outlined(`${i + 1}. ${tier.name}`, cx + cw / 2, cy + 28, 18, '#fff');
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,18,35,0.55)';
      this.roundRect(cx + 10, cy + 40, cw - 20, 58, 9);
      ctx.fill();
      ctx.fillStyle = '#fff';
      if (locked) {
        this.lock(cx + 34, cy + 70);
        ctx.textAlign = 'left';
        ctx.fillText('LOCKED', cx + 56, cy + 62);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(`Reach ${TIERS[i - 1].goal} m in`, cx + 56, cy + 77);
        ctx.fillText(TIERS[i - 1].name, cx + 56, cy + 91);
      } else {
        ctx.fillText(tier.tagline, cx + cw / 2, cy + 58);
        const best = f.save.best[i] ?? 0;
        ctx.fillStyle = '#ffe9a8';
        ctx.font = `bold 13px ${FONT}`;
        ctx.fillText(`best ${best} m  ·  goal ${tier.goal} m`, cx + cw / 2, cy + 77);
        ctx.font = `bold 11px ${FONT}`;
        ctx.fillStyle = f.save.cleared[i] ? '#5ee0a0' : '#cfd3ff';
        ctx.fillText(f.save.cleared[i] ? '★ CLEARED · endless mode' : 'clear the goal to unlock the next', cx + cw / 2, cy + 92);
      }
      ctx.restore();
    });

    const blink = Math.sin(t * 5) > -0.2;
    const locked = f.selected >= f.save.unlocked;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    const label = locked ? 'That track is still locked' : '◀ ▶ pick a track    SPACE to ride';
    ctx.fillStyle = 'rgba(20,18,35,0.6)';
    this.roundRect(w / 2 - 170, 274, 340, 30, 15);
    ctx.fill();
    ctx.fillStyle = locked ? '#ffb3bd' : blink ? '#ffd84a' : '#fff';
    ctx.fillText(label, w / 2, 295);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = 'rgba(20,18,35,0.75)';
    ctx.fillText('↑ steam   ↓ brake   ◀ ▶ lean   SPACE hop   M mute', w / 2, 446);
  }

  // -------------------------------------------------------------- helpers

  private lock(x: number, y: number): void {
    const { ctx } = this;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 6, 7, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    this.roundRect(x - 11, y - 6, 22, 17, 3);
    ctx.fill();
  }

  private star(x: number, y: number, r: number): void {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const t = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  private outlined(text: string, x: number, y: number, size: number, fill: string, stroke = INK, align: CanvasTextAlign = 'center'): void {
    const { ctx } = this;
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size / 5);
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
}
