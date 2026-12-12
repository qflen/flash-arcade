import type { Comp, Item, Scenery } from './data';
import type { Customer } from './logic';

export const W = 960;
export const H = 600;
export const COL_W = 96;
export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, system-ui, sans-serif';

type Ctx = CanvasRenderingContext2D;

export function text(
  ctx: Ctx, str: string, x: number, y: number, size: number, color: string,
  opts: { align?: CanvasTextAlign; weight?: string; stroke?: string; strokeWidth?: number; baseline?: CanvasTextBaseline } = {},
): void {
  ctx.font = `${opts.weight ?? 'bold'} ${size}px ${FONT}`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  if (opts.stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.strokeWidth ?? Math.max(3, size / 6);
    ctx.strokeStyle = opts.stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, fill = '#fff7e8', edge = '#5a3a2a'): void {
  ctx.fillStyle = 'rgba(40,20,10,0.25)';
  rrect(ctx, x + 4, y + 6, w, h, 18);
  ctx.fill();
  ctx.fillStyle = fill;
  rrect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

// ---------------------------------------------------------------- food

const BUN = '#fbf1de';
const BUN_EDGE = '#d9b98f';

export function drawItem(ctx: Ctx, item: Item, x: number, y: number, s: number): void {
  if (item.kind === 'bao') drawBao(ctx, item.comps, x, y, s);
  else if (item.kind === 'fries') drawFries(ctx, x, y, s);
  else if (item.kind === 'fizz') drawCup(ctx, x, y, s, '#ffe066', false);
  else drawCup(ctx, x, y, s, '#ff9f43', true);
}

function drawBao(ctx: Ctx, comps: Comp[], x: number, y: number, s: number): void {
  const w = s * 0.5;
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.strokeStyle = BUN_EDGE;
  ctx.fillStyle = BUN;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.2, w, s * 0.17, 0, 0, Math.PI);
  ctx.lineTo(x - w, y + s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  let ly = y + s * 0.16;
  if (comps.includes('pickle')) {
    ctx.fillStyle = '#b9d14a';
    ctx.strokeStyle = '#7d9a2c';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(x + i * w * 0.55, ly, s * 0.11, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ly -= s * 0.07;
  }
  if (comps.includes('patty')) {
    ctx.fillStyle = '#8a4b2a';
    rrect(ctx, x - w * 0.95, ly - s * 0.08, w * 1.9, s * 0.14, s * 0.07);
    ctx.fill();
    ctx.fillStyle = '#a8653a';
    ctx.fillRect(x - w * 0.7, ly - s * 0.05, w * 1.4, s * 0.025);
    ly -= s * 0.1;
  }
  if (comps.includes('greens')) {
    ctx.strokeStyle = '#3fa34d';
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = x - w * 0.95 + (i / 8) * w * 1.9;
      const py = ly + (i % 2 ? -s * 0.04 : s * 0.02);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ly -= s * 0.06;
  }
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.strokeStyle = BUN_EDGE;
  ctx.fillStyle = BUN;
  ctx.beginPath();
  ctx.ellipse(x, ly, w, s * 0.3, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.35, ly - s * 0.18, s * 0.1, s * 0.05, -0.4, 0, Math.PI * 2);
  ctx.fill();
  if (comps.includes('chili') || comps.includes('choco')) {
    ctx.strokeStyle = comps.includes('chili') ? '#e63946' : '#5b3420';
    ctx.lineWidth = s * 0.06;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const px = x - w * 0.6 + (i / 6) * w * 1.2;
      const py = ly - s * 0.13 + (i % 2 ? -s * 0.06 : s * 0.02);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    if (comps.includes('chili') && comps.includes('choco')) {
      ctx.strokeStyle = '#5b3420';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, ly - s * 0.05);
      ctx.lineTo(x + w * 0.5, ly - s * 0.05);
      ctx.stroke();
    }
  }
}

function drawFries(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.fillStyle = '#f7c948';
  ctx.strokeStyle = '#c9952a';
  ctx.lineWidth = Math.max(1, s * 0.03);
  for (let i = 0; i < 6; i++) {
    const fx = x - s * 0.26 + i * s * 0.1;
    const h = s * (0.38 + ((i * 37) % 5) * 0.03);
    ctx.save();
    ctx.translate(fx, y);
    ctx.rotate((i - 2.5) * 0.08);
    ctx.fillRect(-s * 0.04, -h, s * 0.08, h);
    ctx.strokeRect(-s * 0.04, -h, s * 0.08, h);
    ctx.restore();
  }
  ctx.fillStyle = '#e63946';
  ctx.strokeStyle = '#a4262f';
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.36, y - s * 0.12);
  ctx.lineTo(x + s * 0.36, y - s * 0.12);
  ctx.lineTo(x + s * 0.24, y + s * 0.42);
  ctx.lineTo(x - s * 0.24, y + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(x, y + s * 0.13, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawCup(ctx: Ctx, x: number, y: number, s: number, juice: string, shake: boolean): void {
  const top = y - s * 0.3;
  const bot = y + s * 0.42;
  ctx.strokeStyle = '#e85d75';
  ctx.lineWidth = s * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.06, top + s * 0.1);
  ctx.lineTo(x + s * 0.2, top - s * 0.28);
  ctx.stroke();
  if (shake) {
    ctx.fillStyle = '#fff8ee';
    ctx.beginPath();
    ctx.ellipse(x, top, s * 0.3, s * 0.16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = shake ? juice : 'rgba(220,240,255,0.8)';
  ctx.strokeStyle = '#6b7f99';
  ctx.lineWidth = Math.max(1.5, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, top);
  ctx.lineTo(x + s * 0.3, top);
  ctx.lineTo(x + s * 0.22, bot);
  ctx.lineTo(x - s * 0.22, bot);
  ctx.closePath();
  ctx.fill();
  if (!shake) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = juice;
    ctx.fillRect(x - s * 0.4, top + s * 0.14, s * 0.8, s);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x - s * 0.1 + i * s * 0.1, top + s * (0.3 + i * 0.12), s * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - s * 0.24, y, s * 0.48, s * 0.06);
  }
  ctx.stroke();
  if (!shake) {
    ctx.fillStyle = '#ffe94d';
    ctx.strokeStyle = '#d9b400';
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.arc(x - s * 0.3, top + s * 0.02, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawComp(ctx: Ctx, comp: Comp | 'bun', x: number, y: number, s: number): void {
  ctx.lineWidth = Math.max(1, s * 0.06);
  switch (comp) {
    case 'bun':
      ctx.fillStyle = BUN;
      ctx.strokeStyle = BUN_EDGE;
      ctx.beginPath();
      ctx.ellipse(x, y + s * 0.1, s * 0.45, s * 0.32, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'patty':
      ctx.fillStyle = '#8a4b2a';
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.42, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b97a4e';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, y - s * 0.04);
      ctx.lineTo(x + s * 0.2, y - s * 0.04);
      ctx.stroke();
      break;
    case 'greens':
      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.42, s * 0.2, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e7d32';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.3, y + s * 0.15);
      ctx.lineTo(x + s * 0.3, y - s * 0.15);
      ctx.stroke();
      break;
    case 'pickle':
      ctx.fillStyle = '#b9d14a';
      ctx.strokeStyle = '#6f8a22';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8f0a0';
      ctx.beginPath();
      ctx.arc(x, y, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'chili':
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.35, y - s * 0.12);
      ctx.quadraticCurveTo(x + s * 0.1, y - s * 0.2, x + s * 0.38, y + s * 0.3);
      ctx.quadraticCurveTo(x, y + s * 0.12, x - s * 0.35, y + s * 0.08);
      ctx.fill();
      ctx.fillStyle = '#3fa34d';
      ctx.fillRect(x - s * 0.45, y - s * 0.08, s * 0.14, s * 0.12);
      break;
    case 'choco':
      ctx.fillStyle = '#5b3420';
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.38);
      ctx.quadraticCurveTo(x + s * 0.34, y + s * 0.05, x, y + s * 0.3);
      ctx.quadraticCurveTo(x - s * 0.34, y + s * 0.05, x, y - s * 0.38);
      ctx.fill();
      break;
  }
}

// ---------------------------------------------------------------- characters

export function drawChef(ctx: Ctx, x: number, y: number, t: number, opts: { hop: number; serving: number; facing: number }): void {
  const bob = Math.sin(t * 3) * 1.5 - Math.sin(opts.hop * Math.PI) * 10;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(opts.facing, 1);
  // tail
  ctx.save();
  ctx.translate(-26, 40);
  ctx.rotate(-0.7 + Math.sin(t * 4) * 0.12);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#7a2e12' : '#d9572b';
    rrect(ctx, -9, -i * 11 - 11, 18, 12, 6);
    ctx.fill();
  }
  ctx.restore();
  // body
  ctx.fillStyle = '#b8461f';
  rrect(ctx, -26, 18, 52, 66, 22);
  ctx.fill();
  ctx.fillStyle = '#2a9d8f';
  rrect(ctx, -19, 30, 38, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#e9c46a';
  rrect(ctx, -9, 44, 18, 12, 4);
  ctx.fill();
  // arms
  const armUp = opts.serving > 0 ? -1 : 0;
  ctx.fillStyle = '#7a2e12';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 25, 34);
    ctx.rotate(side * (0.35 + armUp * -2.1 * Math.min(1, opts.serving * 4)));
    rrect(ctx, -7, 0, 14, 30, 7);
    ctx.fill();
    ctx.restore();
  }
  // head
  ctx.fillStyle = '#d9572b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 30, -10);
    ctx.lineTo(side * 18, -38);
    ctx.lineTo(side * 8, -20);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3e2';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, -14);
    ctx.lineTo(side * 18, -30);
    ctx.lineTo(side * 12, -20);
    ctx.fill();
  }
  ctx.fillStyle = '#d9572b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e2';
  ctx.beginPath();
  ctx.ellipse(0, 12, 17, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 13, -7, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a2e12';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 14, 3, 6, 9, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const blink = (t % 3.7) < 0.12;
  ctx.fillStyle = '#1d1d1d';
  for (const side of [-1, 1]) {
    if (blink) ctx.fillRect(side * 12 - 4, 2, 8, 2);
    else {
      ctx.beginPath();
      ctx.arc(side * 12, 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.ellipse(0, 11, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1d1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 14, 5, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // chef hat
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#d6d6d6';
  ctx.lineWidth = 2;
  rrect(ctx, -18, -36, 36, 14, 4);
  ctx.fill();
  ctx.stroke();
  for (const [hx, hy, r] of [[-11, -44, 12], [11, -44, 12], [0, -52, 14]] as const) {
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCustomer(ctx: Ctx, c: Customer, x: number, baseY: number, t: number): void {
  const L = c.look;
  const frac = c.patience / c.maxPatience;
  let dy = 0;
  let alpha = 1;
  if (c.phase === 'in') dy = (1 - Math.min(1, c.t / 0.6)) * 70;
  if (c.phase === 'out') {
    dy = Math.min(1, c.t / 0.8) * 70;
    alpha = 1 - Math.min(1, c.t / 0.8);
  }
  const bounce = c.bounce > 0 ? -Math.sin((c.bounce / 0.35) * Math.PI) * 10 : 0;
  const idle = Math.sin(t * 2 + c.id) * 2;
  const shake = c.phase === 'wait' && frac < 0.25 ? Math.sin(t * 40) * 1.5 : 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + shake, baseY + dy + bounce + idle);
  ctx.scale(L.size * 1.3, L.size * 1.3);
  const body = `hsl(${L.hue},55%,62%)`;
  const dark = `hsl(${L.hue},45%,40%)`;
  const light = `hsl(${L.hue},70%,86%)`;
  // ears
  ctx.fillStyle = body;
  if (L.ears === 0) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 30, -98, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (L.ears === 1) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 16, -122, 9, 26, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (L.ears === 2) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 40, -80);
      ctx.lineTo(s * 30, -118);
      ctx.lineTo(s * 12, -96);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -106);
    ctx.quadraticCurveTo(10, -128, 4, -134);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(4, -134, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // bean body
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.bezierCurveTo(-48, -70, -40, -108, 0, -108);
  ctx.bezierCurveTo(40, -108, 48, -70, 42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(0, -18, 26, 22, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // face
  ctx.fillStyle = '#222';
  const eyeY = -68;
  const blink = ((t + c.id * 1.3) % 4.1) < 0.12;
  for (const s of [-1, 1]) {
    if (blink || (c.happy && c.phase === 'out')) {
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s * 14, eyeY + 2, 5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (L.eyes === 0) {
      ctx.beginPath();
      ctx.arc(s * 14, eyeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s * 14, eyeY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(s * 14 + 1, eyeY + 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,120,140,0.45)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 25, -55, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const mood = c.phase === 'out' ? (c.happy ? 1 : -1) : frac > 0.5 ? 1 : frac > 0.25 ? 0 : -1;
  if (mood > 0) ctx.arc(0, -56, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 0) {
    ctx.moveTo(-6, -50);
    ctx.lineTo(6, -50);
  } else ctx.arc(0, -42, 8, 1.2 * Math.PI, 1.8 * Math.PI);
  ctx.stroke();
  if (mood < 0 && c.phase === 'wait') {
    ctx.fillStyle = '#7fd3ff';
    ctx.beginPath();
    ctx.ellipse(30, -84 + ((t * 30) % 10), 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // hats
  if (L.hat === 1) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(0, -100, 34, 16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, -118, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (L.hat === 2) {
    ctx.fillStyle = `hsl(${(L.hue + 180) % 360},60%,50%)`;
    ctx.beginPath();
    ctx.ellipse(0, -100, 30, 14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    rrect(ctx, 0, -104, 40, 7, 3);
    ctx.fill();
  } else if (L.hat === 3) {
    ctx.fillStyle = '#ff6b9a';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(22 + Math.cos(a) * 6, -96 + Math.sin(a) * 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(22, -96, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- truck (title screen)

export function drawTruck(ctx: Ctx, x: number, y: number, t: number, chefWave: boolean): void {
  const bounce = Math.abs(Math.sin(t * 7)) * 2;
  ctx.save();
  ctx.translate(x, y - bounce);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(10, 170 + bounce, 250, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = '#2a9d8f';
  rrect(ctx, -240, -40, 440, 200, 30);
  ctx.fill();
  ctx.fillStyle = '#21867a';
  rrect(ctx, -240, 110, 440, 50, [0, 0, 30, 30]);
  ctx.fill();
  // cab
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(190, -10);
  ctx.lineTo(240, -10);
  ctx.quadraticCurveTo(290, 0, 300, 70);
  ctx.lineTo(300, 140);
  ctx.quadraticCurveTo(300, 160, 280, 160);
  ctx.lineTo(190, 160);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(210, 5);
  ctx.lineTo(238, 5);
  ctx.quadraticCurveTo(275, 12, 284, 70);
  ctx.lineTo(210, 70);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.moveTo(222, 10);
  ctx.lineTo(236, 10);
  ctx.lineTo(220, 60);
  ctx.lineTo(214, 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  rrect(ctx, 286, 100, 18, 14, 5);
  ctx.fill();
  // cream stripe
  ctx.fillStyle = '#fff1d6';
  ctx.fillRect(-240, 88, 530, 18);
  ctx.fillStyle = '#e76f51';
  ctx.fillRect(-240, 106, 530, 6);
  // hatch
  ctx.fillStyle = '#5b3a29';
  rrect(ctx, -200, -10, 330, 92, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe8c2';
  rrect(ctx, -192, -2, 314, 76, 6);
  ctx.fill();
  // chef inside
  ctx.save();
  ctx.beginPath();
  ctx.rect(-192, -2, 314, 76);
  ctx.clip();
  drawChef(ctx, -40, 50, t, { hop: 0, serving: chefWave ? ((t % 1.6) < 0.8 ? 0.3 : 0) : 0, facing: 1 });
  ctx.fillStyle = '#d0d6dd';
  ctx.fillRect(40, 30, 60, 44);
  ctx.fillStyle = '#9aa5b1';
  for (let i = 0; i < 3; i++) ctx.fillRect(46 + i * 18, 36, 12, 32);
  ctx.restore();
  // counter ledge
  ctx.fillStyle = '#c8a27a';
  rrect(ctx, -210, 72, 350, 14, 6);
  ctx.fill();
  drawBao(ctx, ['patty', 'greens'], -150, 56, 34);
  drawCup(ctx, -110, 58, 26, '#ffe066', false);
  // awning
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#fff1d6' : '#e76f51';
    const sx = -215 + i * 33;
    ctx.beginPath();
    ctx.moveTo(sx, -30);
    ctx.lineTo(sx + 33, -30);
    ctx.lineTo(sx + 33, -4);
    ctx.arc(sx + 16.5, -4, 16.5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  // roof sign: a giant bun
  ctx.save();
  ctx.translate(-40, -70);
  ctx.rotate(Math.sin(t * 2) * 0.03);
  ctx.fillStyle = '#5b3a29';
  ctx.fillRect(-60, 18, 8, 20);
  ctx.fillRect(52, 18, 8, 20);
  drawBao(ctx, ['patty', 'greens'], 0, 0, 120);
  ctx.restore();
  // chimney + steam
  ctx.fillStyle = '#6c757d';
  ctx.fillRect(120, -78, 22, 40);
  ctx.fillStyle = '#495057';
  ctx.fillRect(116, -84, 30, 10);
  for (let i = 0; i < 5; i++) {
    const p = (t * 0.6 + i / 5) % 1;
    ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(131 + Math.sin(p * 6 + i) * 10 - p * 50, -90 - p * 90, 8 + p * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  // wheels
  for (const wx of [-150, 210]) {
    ctx.fillStyle = '#212529';
    ctx.beginPath();
    ctx.arc(wx, 160, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath();
    ctx.arc(wx, 160, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 4;
    for (let k = 0; k < 4; k++) {
      const a = -t * 9 + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(wx, 160);
      ctx.lineTo(wx + Math.cos(a) * 16, 160 + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- scenery

interface Palette {
  skyTop: string;
  skyBottom: string;
  far: string;
  near: string;
  ground: string;
  sun: string | null;
  night?: boolean;
}

const PALETTES: Record<Scenery, Palette> = {
  harbor: { skyTop: '#7ec8f2', skyBottom: '#d7f0ff', far: '#7aa6c2', near: '#3e7ca6', ground: '#b9a68f', sun: '#fff4b0' },
  beach: { skyTop: '#5ec4f0', skyBottom: '#c9f2ff', far: '#3fb0d9', near: '#1c8dbf', ground: '#f2d99c', sun: '#fff7c2' },
  market: { skyTop: '#f6b37c', skyBottom: '#ffe3b8', far: '#d39a72', near: '#a86b4f', ground: '#c9a98a', sun: '#fff0c4' },
  bridge: { skyTop: '#6c5b9e', skyBottom: '#f2a6a0', far: '#8a6fa8', near: '#4b3f72', ground: '#9a8f9e', sun: '#ffd6a5' },
  fair: { skyTop: '#73c7ef', skyBottom: '#e3f7ff', far: '#9ed39a', near: '#5fae5a', ground: '#a8c97f', sun: '#fff7a8' },
  town: { skyTop: '#9cc9e8', skyBottom: '#f0f4ff', far: '#a6a3c4', near: '#6f6a92', ground: '#b4aca4', sun: '#ffffff' },
  river: { skyTop: '#6fd0e0', skyBottom: '#e6fbff', far: '#86c48a', near: '#3b9aa8', ground: '#a7c48f', sun: '#fffbd0' },
  snow: { skyTop: '#a9c7e6', skyBottom: '#f4f8ff', far: '#d8e4f2', near: '#9fb6cf', ground: '#eef4fb', sun: '#ffffff' },
  night: { skyTop: '#140e33', skyBottom: '#4a2a6b', far: '#2b1f4d', near: '#1d1538', ground: '#3a3350', sun: null, night: true },
  lighthouse: { skyTop: '#f08a5d', skyBottom: '#ffd29d', far: '#c96b6b', near: '#6a4c63', ground: '#bba58f', sun: '#ffe9a6' },
  canyon: { skyTop: '#f4a259', skyBottom: '#ffe0a8', far: '#d1663f', near: '#a8432a', ground: '#d99a6c', sun: '#fff1b3' },
  fest: { skyTop: '#2c1a5c', skyBottom: '#e86f80', far: '#563a7c', near: '#33245a', ground: '#7a6a8c', sun: null, night: true },
};

export function paletteOf(s: Scenery): Palette {
  return PALETTES[s];
}

function rngFrom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function hills(ctx: Ctx, color: string, base: number, amp: number, seed: number, w: number): void {
  const r = rngFrom(seed);
  const p = [r() * 6, r() * 6, r() * 6];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, base + 200);
  for (let x = 0; x <= w; x += 8) {
    const y = base - amp * (0.5 + 0.3 * Math.sin(x / 140 + p[0]) + 0.15 * Math.sin(x / 55 + p[1]) + 0.05 * Math.sin(x / 23 + p[2]));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, base + 200);
  ctx.fill();
}

function buildings(ctx: Ctx, color: string, base: number, seed: number, w: number, windows: string | null, maxH = 90): void {
  const r = rngFrom(seed);
  let x = -10;
  while (x < w) {
    const bw = 40 + r() * 60;
    const bh = 30 + r() * maxH;
    ctx.fillStyle = color;
    ctx.fillRect(x, base - bh, bw, bh + 200);
    if (r() < 0.4) {
      ctx.beginPath();
      ctx.moveTo(x - 4, base - bh);
      ctx.lineTo(x + bw / 2, base - bh - 18);
      ctx.lineTo(x + bw + 4, base - bh);
      ctx.fill();
    }
    if (windows) {
      ctx.fillStyle = windows;
      for (let wy = base - bh + 10; wy < base - 12; wy += 18) {
        for (let wx = x + 8; wx < x + bw - 12; wx += 16) {
          if (r() < 0.6) ctx.fillRect(wx, wy, 7, 9);
        }
      }
    }
    x += bw + 4 + r() * 10;
  }
}

function sea(ctx: Ctx, y: number, top: string, bottom: string, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, y, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, h - y);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  const r = rngFrom(y);
  for (let i = 0; i < 30; i++) {
    const sx = r() * w;
    const sy = y + 6 + r() * (h - y - 10);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 14 + r() * 20, sy);
    ctx.stroke();
  }
}

function tree(ctx: Ctx, x: number, base: number, s: number, color: string, pine = false): void {
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(x - 3 * s, base - 16 * s, 6 * s, 16 * s);
  ctx.fillStyle = color;
  if (pine) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - (20 - i * 4) * s, base - (12 + i * 14) * s);
      ctx.lineTo(x, base - (40 + i * 14) * s);
      ctx.lineTo(x + (20 - i * 4) * s, base - (12 + i * 14) * s);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(x, base - 30 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x - 12 * s, base - 22 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(x + 12 * s, base - 22 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bunting(ctx: Ctx, y: number, w: number, colors: string[]): void {
  ctx.strokeStyle = 'rgba(60,40,30,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= w; x += 20) ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 3) * 8);
  ctx.stroke();
  for (let x = 10, i = 0; x < w; x += 30, i++) {
    const yy = y + Math.sin((x / w) * Math.PI * 3) * 8;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x - 9, yy);
    ctx.lineTo(x + 9, yy);
    ctx.lineTo(x, yy + 18);
    ctx.fill();
  }
}

/** Paints the street view seen through the hatch into an offscreen canvas (w x h). */
export function paintScenery(s: Scenery, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const p = PALETTES[s];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(1, p.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rngFrom(s.length * 977 + s.charCodeAt(0));
  if (p.night) {
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
      ctx.fillRect(r() * w, r() * h * 0.6, 2, 2);
    }
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.skyTop;
    ctx.beginPath();
    ctx.arc(w * 0.82 + 10, h * 0.2, 19, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.sun) {
    ctx.fillStyle = p.sun;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.25, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.25, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i++) {
      const cx = r() * w;
      const cy = 20 + r() * 60;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 40, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy - 8, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const ground = h - 46;
  switch (s) {
    case 'harbor':
      sea(ctx, h * 0.48, '#5aa9d6', '#2f7fb3', w, h);
      for (let i = 0; i < 3; i++) {
        const bx = 120 + i * 300 + r() * 80;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(bx, h * 0.5 - 4);
        ctx.lineTo(bx + 4, h * 0.5 - 50);
        ctx.lineTo(bx + 30, h * 0.5 - 4);
        ctx.fill();
        ctx.fillStyle = '#e76f51';
        ctx.fillRect(bx - 18, h * 0.5 - 4, 56, 10);
      }
      ctx.fillStyle = '#6b4a35';
      for (let x = 20; x < w; x += 90) ctx.fillRect(x, ground - 34, 10, 40);
      break;
    case 'beach':
      sea(ctx, h * 0.5, '#2fb6e0', '#1b8fc2', w, h);
      ctx.fillStyle = p.ground;
      ctx.fillRect(0, ground - 20, w, 80);
      for (let i = 0; i < 4; i++) {
        const ux = 80 + i * 240 + r() * 60;
        ctx.fillStyle = '#6b4a35';
        ctx.fillRect(ux - 2, ground - 70, 4, 52);
        ctx.fillStyle = i % 2 ? '#ff6b6b' : '#ffd166';
        ctx.beginPath();
        ctx.arc(ux, ground - 66, 34, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'market':
      buildings(ctx, p.far, ground - 30, 11, w, '#ffe7b8');
      for (let i = 0; i < 6; i++) {
        const sx = i * 170 + 10;
        ctx.fillStyle = '#8c5a3c';
        ctx.fillRect(sx, ground - 60, 130, 60);
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = k % 2 ? '#fff1d6' : ['#e63946', '#2a9d8f', '#f4a261'][i % 3];
          ctx.fillRect(sx - 6 + k * 24, ground - 80, 24, 22);
        }
      }
      break;
    case 'bridge':
      hills(ctx, p.far, h * 0.6, 50, 3, w);
      sea(ctx, h * 0.62, '#7d6aa8', '#4b3f72', w, h);
      ctx.strokeStyle = '#3a2f55';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(-20, h * 0.62);
      ctx.quadraticCurveTo(w / 2, h * 0.05, w + 20, h * 0.62);
      ctx.stroke();
      ctx.fillStyle = '#3a2f55';
      ctx.fillRect(0, h * 0.4, w, 10);
      for (let x = 40; x < w; x += 80) {
        ctx.fillStyle = '#ffcf6b';
        ctx.beginPath();
        ctx.arc(x, h * 0.4 - 8, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'fair':
      hills(ctx, p.far, h * 0.62, 40, 5, w);
      ctx.strokeStyle = '#e76f51';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(w * 0.3, h * 0.38, 70, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.3, h * 0.38);
        ctx.lineTo(w * 0.3 + Math.cos(a) * 70, h * 0.38 + Math.sin(a) * 70);
        ctx.stroke();
        ctx.fillStyle = ['#ffd166', '#4cc9f0', '#f72585'][k % 3];
        ctx.fillRect(w * 0.3 + Math.cos(a) * 70 - 7, h * 0.38 + Math.sin(a) * 70, 14, 12);
      }
      for (let x = 10; x < w; x += 34) {
        ctx.fillStyle = '#3f8f3a';
        ctx.fillRect(x + 4, ground - 40, 3, 40);
        ctx.fillStyle = '#ffc300';
        ctx.beginPath();
        ctx.arc(x + 5, ground - 44, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6b4a35';
        ctx.beginPath();
        ctx.arc(x + 5, ground - 44, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'town':
      buildings(ctx, p.far, ground - 10, 21, w, null, 110);
      ctx.fillStyle = p.near;
      ctx.fillRect(w * 0.6, 20, 60, ground);
      ctx.beginPath();
      ctx.moveTo(w * 0.6 - 8, 22);
      ctx.lineTo(w * 0.6 + 30, -10);
      ctx.lineTo(w * 0.6 + 68, 22);
      ctx.fill();
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath();
      ctx.arc(w * 0.6 + 30, 60, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.6 + 30, 60);
      ctx.lineTo(w * 0.6 + 30, 46);
      ctx.moveTo(w * 0.6 + 30, 60);
      ctx.lineTo(w * 0.6 + 40, 64);
      ctx.stroke();
      buildings(ctx, p.near, ground + 10, 22, w, '#ffe9a8', 50);
      break;
    case 'river':
      hills(ctx, p.far, h * 0.55, 40, 9, w);
      sea(ctx, h * 0.56, '#49b6c6', '#2a8c9c', w, h);
      for (let i = 0; i < 4; i++) {
        const bx = 60 + i * 230 + r() * 60;
        const by = h * 0.62 + r() * 20;
        ctx.fillStyle = ['#ff6b6b', '#ffd166', '#4361ee', '#06d6a0'][i];
        ctx.beginPath();
        ctx.moveTo(bx, by - 6);
        ctx.lineTo(bx + 4, by - 56);
        ctx.lineTo(bx + 32, by - 6);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(bx - 16, by - 6, 56, 9);
      }
      bunting(ctx, 30, w, ['#ff6b6b', '#ffd166', '#4361ee', '#06d6a0']);
      break;
    case 'snow':
      ctx.fillStyle = p.near;
      for (let i = 0; i < 5; i++) {
        const mx = i * 230 - 40;
        ctx.beginPath();
        ctx.moveTo(mx, ground);
        ctx.lineTo(mx + 130, 40 + r() * 40);
        ctx.lineTo(mx + 260, ground);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(mx + 100, 80);
        ctx.lineTo(mx + 130, 44);
        ctx.lineTo(mx + 160, 80);
        ctx.fill();
        ctx.fillStyle = p.near;
      }
      for (let x = 20; x < w; x += 70) tree(ctx, x + r() * 30, ground, 1 + r() * 0.3, '#2d6a4f', true);
      break;
    case 'night':
      buildings(ctx, p.far, ground - 20, 31, w, '#ffde7a', 110);
      for (let i = 0; i < 5; i++) {
        const nx = 40 + i * 190;
        ctx.strokeStyle = ['#ff4fd8', '#4cf2ff', '#ffe14c', '#7cff6b', '#ff7a4c'][i];
        ctx.lineWidth = 4;
        rrect(ctx, nx, 40 + (i % 2) * 30, 90, 34, 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(nx + 45, 57 + (i % 2) * 30, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.quadraticCurveTo(w / 2, 60, w, 20);
      ctx.stroke();
      for (let x = 15; x < w; x += 30) {
        const yy = 20 + 40 * (1 - ((x / w) * 2 - 1) ** 2) * 0.98;
        ctx.fillStyle = ['#ffd166', '#ff6b9a', '#4cc9f0'][(x / 30) % 3 | 0];
        ctx.beginPath();
        ctx.arc(x, yy + 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'lighthouse':
      sea(ctx, h * 0.55, '#d9776a', '#7b4c6b', w, h);
      ctx.fillStyle = p.near;
      ctx.beginPath();
      ctx.moveTo(w * 0.55, h);
      ctx.lineTo(w * 0.62, h * 0.45);
      ctx.lineTo(w * 0.85, h * 0.42);
      ctx.lineTo(w * 0.95, h);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(w * 0.72, h * 0.12, 26, h * 0.32);
      ctx.fillStyle = '#e63946';
      for (let k = 0; k < 3; k++) ctx.fillRect(w * 0.72, h * 0.16 + k * 22, 26, 10);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(w * 0.72 + 4, h * 0.06, 18, 14);
      ctx.fillStyle = 'rgba(255,240,150,0.35)';
      ctx.beginPath();
      ctx.moveTo(w * 0.72 + 13, h * 0.09);
      ctx.lineTo(w * 0.4, h * 0.0);
      ctx.lineTo(w * 0.4, h * 0.2);
      ctx.fill();
      break;
    case 'canyon':
      ctx.fillStyle = p.far;
      for (let i = 0; i < 4; i++) {
        const mx = i * 260 + r() * 60;
        const mh = 70 + r() * 60;
        ctx.fillRect(mx, ground - mh, 140 + r() * 60, mh + 40);
        ctx.fillStyle = p.near;
        ctx.fillRect(mx - 10, ground - mh, 170, 10);
        ctx.fillStyle = p.far;
      }
      for (let x = 50; x < w; x += 200) {
        const cx = x + r() * 80;
        ctx.fillStyle = '#4f8a3c';
        rrect(ctx, cx - 6, ground - 60, 12, 60, 6);
        ctx.fill();
        rrect(ctx, cx - 22, ground - 46, 10, 24, 5);
        ctx.fill();
        rrect(ctx, cx + 12, ground - 52, 10, 26, 5);
        ctx.fill();
      }
      break;
    case 'fest':
      for (let i = 0; i < 5; i++) {
        const tx = i * 200 + 10;
        ctx.fillStyle = i % 2 ? '#ffd166' : '#ef476f';
        ctx.beginPath();
        ctx.moveTo(tx, ground);
        ctx.lineTo(tx + 80, ground - 90);
        ctx.lineTo(tx + 160, ground);
        ctx.fill();
        ctx.fillStyle = '#fff1d6';
        ctx.beginPath();
        ctx.moveTo(tx + 55, ground);
        ctx.lineTo(tx + 80, ground - 50);
        ctx.lineTo(tx + 105, ground);
        ctx.fill();
      }
      bunting(ctx, 24, w, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2']);
      break;
  }
  ctx.fillStyle = p.ground;
  ctx.fillRect(0, ground, w, h - ground);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let x = 0; x < w; x += 48) ctx.fillRect(x, ground, 2, h - ground);
  return c;
}
