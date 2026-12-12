/** Procedural art for Ember Errand: everything is drawn with Canvas 2D paths and gradients. */
import { EMBER_R, HEARTH_R, SPARK_R, WORLD_H, WORLD_W, type Solid, type ZoneDef } from './physics';

export type Ctx = CanvasRenderingContext2D;

export const PALETTE = {
  skyTop: '#0b1030',
  skyMid: '#1b1f4d',
  skyLow: '#3a2f5e',
  snow: '#e9f1ff',
  ember: '#ffb347',
  emberHot: '#fff2c4',
  stone: '#4a5470',
  stoneDark: '#2c3248',
  ice: '#9fe6ff',
  text: '#fff4dc',
  accent: '#ffcf6b',
};

function rand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** Night sky, aurora, moon, layered pine silhouettes and snowy hills, rendered once. */
export function paintBackdrop(ctx: Ctx, seed = 7): void {
  const r = rand(seed);
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let band = 0; band < 3; band++) {
    const g = ctx.createLinearGradient(0, 40, 0, 240);
    const hue = [165, 190, 280][band];
    g.addColorStop(0, `hsla(${hue}, 90%, 60%, 0)`);
    g.addColorStop(0.5, `hsla(${hue}, 90%, 60%, 0.07)`);
    g.addColorStop(1, `hsla(${hue}, 90%, 60%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 120 + band * 30);
    for (let x = 0; x <= WORLD_W; x += 40) ctx.lineTo(x, 90 + band * 30 + Math.sin(x / 130 + band * 2) * 40);
    for (let x = WORLD_W; x >= 0; x -= 40) ctx.lineTo(x, 200 + band * 20 + Math.sin(x / 90 + band) * 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < 140; i++) {
    const x = r() * WORLD_W;
    const y = r() * WORLD_H * 0.7;
    const s = r() * 1.6 + 0.3;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
    ctx.fillRect(x, y, s, s);
  }

  const mx = 884;
  const my = 62;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 120);
  halo.addColorStop(0, 'rgba(255,248,220,0.35)');
  halo.addColorStop(1, 'rgba(255,248,220,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 130, my - 130, 260, 260);
  ctx.fillStyle = '#fbf3da';
  ctx.beginPath();
  ctx.arc(mx, my, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyMid;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(mx + 12, my - 6, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const layers: Array<[string, number, number, number]> = [
    ['#232552', 380, 90, 0.8],
    ['#1a1b3f', 440, 120, 1],
    ['#121230', 500, 140, 1.2],
  ];
  for (const [color, base, height, scale] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 20) ctx.lineTo(x, base + Math.sin(x / 140 + scale * 3) * 18);
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.fill();
    let x = -20 + r() * 30;
    while (x < WORLD_W + 30) {
      const h = (height * (0.5 + r() * 0.6)) * 0.6;
      const w = h * 0.42;
      const y = base + Math.sin(x / 140 + scale * 3) * 18 + 6;
      pine(ctx, x, y, w, h, color);
      x += w * (0.7 + r() * 1.1);
    }
  }

  ctx.fillStyle = 'rgba(233,241,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  for (let x = 0; x <= WORLD_W; x += 20) ctx.lineTo(x, 560 + Math.sin(x / 70) * 8);
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.fill();
}

function pine(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const ty = y - h * (0.2 + t0 * 0.8);
    const bw = w * (1 - t0 * 0.7);
    ctx.moveTo(x, ty - h * 0.28);
    ctx.lineTo(x + bw / 2, ty + h * 0.05);
    ctx.lineTo(x - bw / 2, ty + h * 0.05);
    ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(233,241,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 1.08);
  ctx.lineTo(x + w * 0.12, y - h * 0.96);
  ctx.lineTo(x - w * 0.12, y - h * 0.96);
  ctx.fill();
}

function boxPath(ctx: Ctx, s: Solid, inset = 0, radius = 4): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  ctx.beginPath();
  ctx.roundRect(-s.w / 2 + inset, -s.h / 2 + inset, s.w - inset * 2, s.h - inset * 2, Math.min(radius, s.h / 2, s.w / 2));
  ctx.restore();
}

/** Stone slabs with a soft snow cap on top. */
export function drawWall(ctx: Ctx, s: Solid): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  const g = ctx.createLinearGradient(0, -s.h / 2, 0, s.h / 2);
  g.addColorStop(0, '#5d6888');
  g.addColorStop(1, PALETTE.stoneDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, Math.min(5, s.h / 2, s.w / 2));
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,30,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (s.w > 40 && s.h > 40) {
    ctx.strokeStyle = 'rgba(20,24,44,0.35)';
    ctx.lineWidth = 1.5;
    for (let y = -s.h / 2 + 26; y < s.h / 2 - 6; y += 26) {
      ctx.beginPath();
      ctx.moveTo(-s.w / 2 + 3, y);
      ctx.lineTo(s.w / 2 - 3, y);
      ctx.stroke();
      const off = (Math.round(y / 26) % 2) * 22;
      for (let x = -s.w / 2 + 18 + off; x < s.w / 2 - 6; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 26);
        ctx.stroke();
      }
    }
  }
  const capped = Math.abs(Math.cos(s.angle)) > 0.6 && s.w > 24;
  if (capped) {
    ctx.fillStyle = PALETTE.snow;
    ctx.beginPath();
    ctx.moveTo(-s.w / 2 - 1, -s.h / 2 + 3);
    for (let x = -s.w / 2; x <= s.w / 2; x += 12) ctx.lineTo(x, -s.h / 2 - 3 - Math.abs(Math.sin(x * 0.37)) * 3);
    ctx.lineTo(s.w / 2 + 1, -s.h / 2 + 3);
    ctx.quadraticCurveTo(0, -s.h / 2 + 6, -s.w / 2 - 1, -s.h / 2 + 3);
    ctx.fill();
  }
  ctx.restore();
}

/** Translucent ice with frost streaks; `glow` highlights the selected block. */
export function drawIce(ctx: Ctx, s: Solid, glow: number, t: number): void {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = 'rgba(160,240,255,0.95)';
    ctx.shadowBlur = 10 + glow * 10;
  }
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  const g = ctx.createLinearGradient(-s.w / 2, -s.h / 2, s.w / 2, s.h / 2);
  g.addColorStop(0, 'rgba(210,248,255,0.92)');
  g.addColorStop(0.5, 'rgba(130,215,250,0.78)');
  g.addColorStop(1, 'rgba(90,170,230,0.85)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = glow > 0 ? `rgba(255,255,255,${0.7 + glow * 0.3})` : 'rgba(235,252,255,0.85)';
  ctx.lineWidth = glow > 0 ? 2.5 : 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const long = Math.max(s.w, s.h);
  for (let i = 0; i < long / 30; i++) {
    const p = -long / 2 + 10 + i * 30;
    if (s.w >= s.h) {
      ctx.moveTo(p, -s.h / 2 + 3);
      ctx.lineTo(p + 8, s.h / 2 - 3);
    } else {
      ctx.moveTo(-s.w / 2 + 3, p);
      ctx.lineTo(s.w / 2 - 3, p + 8);
    }
  }
  ctx.stroke();
  const sweep = ((t * 0.6) % 2) - 0.5;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  if (s.w >= s.h) ctx.rect(sweep * s.w - 6, -s.h / 2 + 2, 5, s.h - 4);
  else ctx.rect(-s.w / 2 + 2, sweep * s.h - 6, s.w - 4, 5);
  ctx.fill();
  ctx.restore();
}

/** Drum fungus: a springy cap on a short stalk. `squash` 0..1 animates a bounce. */
export function drawSpring(ctx: Ctx, s: Solid, squash: number): void {
  ctx.save();
  ctx.translate(s.cx, s.cy);
  ctx.rotate(s.angle);
  const k = 1 - squash * 0.35;
  ctx.fillStyle = '#d8c9b0';
  ctx.beginPath();
  ctx.roundRect(-s.w * 0.12, 0, s.w * 0.24, 26, 6);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -s.h, 0, s.h / 2);
  g.addColorStop(0, '#ff7ab8');
  g.addColorStop(1, '#a8327a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, s.h / 2 - 2, s.w / 2 + 4, (s.h + 6) * k, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c1644';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,250,0.9)';
  for (const [x, y, r] of [[-0.28, -0.45, 4], [0.05, -0.7, 5], [0.3, -0.35, 3.5]] as const) {
    ctx.beginPath();
    ctx.arc(x * s.w, s.h / 2 - 2 + y * (s.h + 6) * k, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPool(ctx: Ctx, z: ZoneDef, t: number): void {
  const [x, y, w, h] = z;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(70,150,255,0.85)');
  g.addColorStop(1, 'rgba(20,40,120,0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let px = x; px <= x + w; px += 8) ctx.lineTo(px, y + Math.sin(px / 18 + t * 2.4) * 2.5);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,235,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let px = x; px <= x + w; px += 8) {
    const py = y + Math.sin(px / 18 + t * 2.4) * 2.5;
    if (px === x) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

export function drawThorns(ctx: Ctx, z: ZoneDef): void {
  const [x, y, w, h] = z;
  ctx.fillStyle = '#2a1d4a';
  ctx.fillRect(x, y + Math.min(10, h * 0.5), w, h);
  const vertical = h > w;
  ctx.fillStyle = '#c7b8ff';
  ctx.strokeStyle = '#6f5bc9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (!vertical) {
    const n = Math.max(2, Math.round(w / 16));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const bx = x + i * step;
      const tip = y - 6 - ((i * 7) % 3) * 3;
      ctx.moveTo(bx, y + 12);
      ctx.lineTo(bx + step / 2, tip);
      ctx.lineTo(bx + step, y + 12);
    }
  } else {
    const n = Math.max(2, Math.round(h / 16));
    const step = h / n;
    for (let i = 0; i < n; i++) {
      const by = y + i * step;
      ctx.moveTo(x + 10, by);
      ctx.lineTo(x - 6 - ((i * 7) % 3) * 3, by + step / 2);
      ctx.lineTo(x + 10, by + step);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawVentBase(ctx: Ctx, z: ZoneDef, t: number): void {
  const [x, y, w, h] = z;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,190,120,0)');
  g.addColorStop(1, 'rgba(255,170,110,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,210,160,0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const px = x + w * (0.25 + i * 0.25);
    ctx.beginPath();
    for (let py = y + h; py > y; py -= 12) {
      const off = Math.sin(py / 30 - t * 4 + i * 2) * 6;
      if (py === y + h) ctx.moveTo(px + off, py);
      else ctx.lineTo(px + off, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#3b2f3a';
  ctx.fillRect(x - 6, y + h - 14, w + 12, 14);
  ctx.fillStyle = '#ff9a55';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 4 + (i * (w - 8)) / 5, y + h - 10, (w - 8) / 5 - 6, 4);
}

/** The ember: a glowing coal with a face that looks where it is heading. */
export function drawEmber(ctx: Ctx, x: number, y: number, vx: number, vy: number, t: number, glowSprite: HTMLCanvasElement, roll: number, mood: 'happy' | 'worried' | 'calm' = 'calm'): void {
  const flick = 1 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.03;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gs = 110 * flick;
  ctx.drawImage(glowSprite, x - gs / 2, y - gs / 2, gs, gs);
  ctx.restore();

  const g = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, EMBER_R);
  g.addColorStop(0, PALETTE.emberHot);
  g.addColorStop(0.45, '#ffb347');
  g.addColorStop(1, '#e8541e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, EMBER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,10,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, EMBER_R - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(160,40,10,0.35)';
  ctx.lineWidth = 2;
  const a = roll / EMBER_R;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
    ctx.lineTo(x + Math.cos(ang + 0.4) * 13, y + Math.sin(ang + 0.4) * 13);
    ctx.stroke();
  }
  ctx.restore();

  const sp = Math.hypot(vx, vy);
  const lx = sp > 0.5 ? (vx / sp) * 3 : 0;
  const ly = sp > 0.5 ? (vy / sp) * 2.5 : 0;
  const blink = Math.sin(t * 1.7) > 0.985 ? 0.2 : 1;
  ctx.fillStyle = '#3a0f06';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * 4.6 + lx, y - 2 + ly, 2.1, (mood === 'worried' ? 3.2 : 2.6) * blink, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#3a0f06';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (mood === 'worried') ctx.arc(x + lx, y + 6 + ly, 2.4, Math.PI * 1.1, Math.PI * 1.9);
  else ctx.arc(x + lx, y + 3 + ly, mood === 'happy' ? 3.4 : 2.4, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

export function makeGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,200,110,0.85)');
  grad.addColorStop(0.3, 'rgba(255,140,60,0.35)');
  grad.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/** Stone brazier: a cold bowl of grey coals that blooms into flame when `lit` > 0. */
export function drawHearth(ctx: Ctx, hx: number, hy: number, lit: number, t: number, glowSprite: HTMLCanvasElement): void {
  if (lit > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const s = 220 * Math.min(1, lit) * (1 + Math.sin(t * 9) * 0.05);
    ctx.drawImage(glowSprite, hx - s / 2, hy - s / 2 - 10, s, s);
    ctx.restore();
  } else {
    ctx.save();
    ctx.globalAlpha = 0.25 + Math.sin(t * 3) * 0.1;
    ctx.strokeStyle = PALETTE.accent;
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, HEARTH_R + 6 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#3d4660';
  ctx.strokeStyle = '#1b2033';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 50, hy - 14);
  ctx.lineTo(hx - 38, hy + 22);
  ctx.quadraticCurveTo(hx, hy + 30, hx + 38, hy + 22);
  ctx.lineTo(hx + 50, hy - 14);
  ctx.lineTo(hx + 40, hy - 16);
  ctx.lineTo(hx + 30, hy + 12);
  ctx.quadraticCurveTo(hx, hy + 18, hx - 30, hy + 12);
  ctx.lineTo(hx - 40, hy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2b3146';
  ctx.fillRect(hx - 30, hy + 26, 60, 9);
  ctx.fillStyle = PALETTE.snow;
  ctx.beginPath();
  ctx.ellipse(hx - 45, hy - 16, 8, 3, -0.3, 0, Math.PI * 2);
  ctx.ellipse(hx + 45, hy - 16, 8, 3, 0.3, 0, Math.PI * 2);
  ctx.fill();
  const coal = lit > 0 ? '#ff8a3c' : '#565c6e';
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 ? coal : lit > 0 ? '#ffb85c' : '#6b7184';
    ctx.beginPath();
    ctx.arc(hx + i * 9, hy + 12 - Math.abs(i) * 1.5, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lit > 0) {
    const h = 46 * Math.min(1, lit);
    for (let i = 0; i < 3; i++) {
      const fx = hx + (i - 1) * 12;
      const fh = h * (0.7 + 0.3 * Math.sin(t * 11 + i * 2));
      const g = ctx.createLinearGradient(0, hy + 10 - fh, 0, hy + 12);
      g.addColorStop(0, 'rgba(255,240,180,0)');
      g.addColorStop(0.4, 'rgba(255,190,80,0.9)');
      g.addColorStop(1, 'rgba(255,90,30,0.95)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx - 9, hy + 12);
      ctx.quadraticCurveTo(fx - 10, hy - fh * 0.3, fx + Math.sin(t * 7 + i) * 4, hy + 10 - fh);
      ctx.quadraticCurveTo(fx + 10, hy - fh * 0.3, fx + 9, hy + 12);
      ctx.fill();
    }
  }
}

export function drawSpark(ctx: Ctx, x: number, y: number, t: number): void {
  const s = SPARK_R * (0.85 + Math.sin(t * 5 + x) * 0.15);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.8);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.8);
  g.addColorStop(0, 'rgba(255,240,170,0.7)');
  g.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-s * 2, -s * 2, s * 4, s * 4);
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? s : s * 0.32;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawAnchor(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = '#6b4a2e';
  ctx.strokeStyle = '#2e1d10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 9, 18, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#b9c2d6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y + 3, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.snow;
  ctx.beginPath();
  ctx.ellipse(x, y - 9, 9, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A twisted cord along `pts`. */
export function drawCord(ctx: Ctx, pts: Array<{ x: number; y: number }>, from: number, to: number, selected: number): void {
  if (to - from < 1) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (selected > 0) {
    ctx.strokeStyle = `rgba(255,220,140,${0.35 + selected * 0.35})`;
    ctx.lineWidth = 9;
    trace(ctx, pts, from, to);
  }
  ctx.strokeStyle = '#7a5532';
  ctx.lineWidth = 4;
  trace(ctx, pts, from, to);
  ctx.strokeStyle = '#c99a63';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 4]);
  trace(ctx, pts, from, to);
  ctx.setLineDash([]);
}

function trace(ctx: Ctx, pts: Array<{ x: number; y: number }>, from: number, to: number): void {
  ctx.beginPath();
  ctx.moveTo(pts[from].x, pts[from].y);
  for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

export { boxPath };
