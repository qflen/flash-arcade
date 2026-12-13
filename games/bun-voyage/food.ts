import type { Comp, Item } from './data';
import { C, INK, cel, curve, ell, line, poly, rr, type Ctx, type Pt } from './ink';

/** Food in the house style: even ink, a cel shadow, a highlight and one appetising detail each. */

const BUN = '#fdf3df';
const BUN_SH = '#ecd3a8';
const lwFor = (s: number) => Math.max(1, Math.min(2, s * 0.045));

export function drawItem(ctx: Ctx, item: Item, x: number, y: number, s: number): void {
  if (item.kind === 'bao') drawBao(ctx, item.comps, x, y, s);
  else if (item.kind === 'fries') drawFries(ctx, x, y, s);
  else if (item.kind === 'fizz') drawFizz(ctx, x, y, s);
  else drawShake(ctx, x, y, s);
}

function sesame(ctx: Ctx, x: number, y: number, s: number, n: number, spread: number): void {
  const spots: Pt[] = [[-0.22, -0.05], [0.05, -0.14], [0.24, -0.02], [-0.06, 0.04], [0.15, 0.07], [-0.3, 0.06]];
  ctx.fillStyle = '#fffdf6';
  ctx.strokeStyle = 'rgba(58,36,24,0.55)';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < n; i++) {
    const [dx, dy] = spots[i];
    ctx.beginPath();
    ctx.ellipse(x + dx * spread, y + dy * spread * 0.6, s * 0.03, s * 0.016, 0.5 + i, 0, Math.PI * 2);
    ctx.fill();
    if (s > 30) ctx.stroke();
  }
}

/** A folded gua bao, side on: bun lip below, the fillings, the fold on top. */
function drawBao(ctx: Ctx, comps: Comp[], x: number, y: number, s: number): void {
  const lw = lwFor(s);
  const w = s * 0.5;
  const lipY = y + s * 0.08;
  // lower half of the fold
  const low = new Path2D();
  low.moveTo(x - w, lipY);
  low.bezierCurveTo(x - w * 0.95, lipY + s * 0.32, x + w * 0.95, lipY + s * 0.34, x + w * 1.02, lipY - s * 0.02);
  low.closePath();
  cel(ctx, low, BUN, { shade: BUN_SH, dx: 0, dy: -s * 0.06, lw });
  let top = lipY;
  if (comps.includes('pickle')) {
    for (let i = 0; i < 3; i++) {
      const px = x - w * 0.55 + i * w * 0.55;
      const p = ell(px, top - s * 0.01, s * 0.12, s * 0.06, (i - 1) * 0.15);
      cel(ctx, p, '#b8cf4a', { shade: '#86a12c', dx: 0, dy: -s * 0.025, lw: lw * 0.8 });
      ctx.fillStyle = '#e6efa4';
      ctx.beginPath();
      ctx.ellipse(px, top - s * 0.015, s * 0.06, s * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    top -= s * 0.06;
  }
  if (comps.includes('patty')) {
    const p = rr(x - w * 0.98, top - s * 0.1, w * 1.96, s * 0.15, s * 0.07);
    cel(ctx, p, '#8c4a28', { shade: '#5e2d17', dx: 0, dy: -s * 0.04, lw });
    ctx.strokeStyle = '#4a2010';
    ctx.lineWidth = Math.max(0.8, s * 0.025);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * w * 0.32 - s * 0.03, top - s * 0.07);
      ctx.lineTo(x + k * w * 0.32 + s * 0.03, top + s * 0.02);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,220,180,0.5)';
    ctx.fillRect(x - w * 0.6, top - s * 0.085, w * 0.5, s * 0.02);
    top -= s * 0.1;
  }
  if (comps.includes('greens')) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) pts.push([x - w * 1.06 + (i / 10) * w * 2.12, top + (i % 2 ? -s * 0.05 : s * 0.04)]);
    for (let i = 10; i >= 0; i--) pts.push([x - w * 0.95 + (i / 10) * w * 1.9, top - s * 0.08]);
    const p = curve(pts, true);
    cel(ctx, p, '#6cbf3f', { shade: '#3f8f2c', dx: 0, dy: -s * 0.03, lw: lw * 0.85 });
    top -= s * 0.05;
  }
  // upper fold
  const up = new Path2D();
  up.moveTo(x - w * 1.02, top + s * 0.02);
  up.bezierCurveTo(x - w * 1.05, top - s * 0.42, x + w * 0.95, top - s * 0.46, x + w * 1.0, top - s * 0.02);
  up.quadraticCurveTo(x, top + s * 0.05, x - w * 1.02, top + s * 0.02);
  cel(ctx, up, BUN, { shade: BUN_SH, dx: -s * 0.05, dy: -s * 0.07, lw });
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.42, top - s * 0.22, s * 0.1, s * 0.04, -0.45, 0, Math.PI * 2);
  ctx.fill();
  sesame(ctx, x + w * 0.1, top - s * 0.2, s, s > 26 ? 5 : 3, s * 0.9);
  if (comps.includes('chili')) {
    const p = new Path2D();
    p.moveTo(x - w * 0.5, top - s * 0.24);
    p.bezierCurveTo(x - w * 0.1, top - s * 0.34, x + w * 0.4, top - s * 0.32, x + w * 0.7, top - s * 0.18);
    p.lineTo(x + w * 0.72, top - s * 0.06);
    p.quadraticCurveTo(x + w * 0.66, top + s * 0.03, x + w * 0.6, top - s * 0.08);
    p.quadraticCurveTo(x + w * 0.2, top - s * 0.18, x - w * 0.05, top - s * 0.18);
    p.lineTo(x - w * 0.1, top - s * 0.06);
    p.quadraticCurveTo(x - w * 0.16, top + s * 0.0, x - w * 0.2, top - s * 0.1);
    p.quadraticCurveTo(x - w * 0.4, top - s * 0.16, x - w * 0.5, top - s * 0.24);
    cel(ctx, p, '#e23a2a', { shade: '#a8211a', dx: 0, dy: -s * 0.03, lw: lw * 0.8 });
    ctx.fillStyle = '#ffb3a0';
    ctx.fillRect(x - w * 0.1, top - s * 0.28, s * 0.07, s * 0.02);
  }
  if (comps.includes('choco')) {
    const p = new Path2D();
    p.moveTo(x - w * 0.7, top - s * 0.2);
    p.bezierCurveTo(x - w * 0.3, top - s * 0.4, x + w * 0.3, top - s * 0.38, x + w * 0.75, top - s * 0.15);
    p.lineTo(x + w * 0.6, top - s * 0.02);
    p.quadraticCurveTo(x + w * 0.52, top + s * 0.08, x + w * 0.46, top - s * 0.06);
    p.quadraticCurveTo(x + w * 0.1, top - s * 0.2, x - w * 0.25, top - s * 0.14);
    p.quadraticCurveTo(x - w * 0.3, top + s * 0.02, x - w * 0.38, top - s * 0.1);
    p.quadraticCurveTo(x - w * 0.55, top - s * 0.1, x - w * 0.7, top - s * 0.2);
    cel(ctx, p, '#6b3b22', { shade: '#45220f', dx: 0, dy: -s * 0.03, lw: lw * 0.8 });
    ctx.fillStyle = 'rgba(255,235,210,0.6)';
    ctx.fillRect(x - w * 0.2, top - s * 0.3, s * 0.12, s * 0.02);
  }
}

function drawFries(ctx: Ctx, x: number, y: number, s: number): void {
  const lw = lwFor(s);
  const heights = [0.42, 0.52, 0.47, 0.56, 0.44, 0.5];
  for (let i = 0; i < 6; i++) {
    const fx = x - s * 0.24 + i * s * 0.095;
    const h = s * heights[i];
    const a = (i - 2.5) * 0.09;
    ctx.save();
    ctx.translate(fx, y - s * 0.05);
    ctx.rotate(a);
    const p = new Path2D();
    const fw = s * 0.075;
    p.moveTo(-fw / 2, 0);
    p.lineTo(-fw / 2, -h);
    for (let k = 0; k <= 3; k++) p.lineTo(-fw / 2 + (k / 3) * fw, -h - (k % 2 ? s * 0.025 : 0));
    p.lineTo(fw / 2, 0);
    p.closePath();
    cel(ctx, p, '#f6c544', { shade: '#d99a2b', dx: -fw * 0.4, dy: 0, lw: lw * 0.75 });
    ctx.restore();
  }
  const cone = poly([[x - s * 0.36, y - s * 0.14], [x + s * 0.36, y - s * 0.14], [x + s * 0.24, y + s * 0.44], [x - s * 0.24, y + s * 0.44]]);
  cel(ctx, cone, C.tomato, { shade: C.tomatoSh, dx: -s * 0.08, dy: 0, lw });
  ctx.save();
  ctx.clip(cone);
  ctx.fillStyle = C.cream;
  ctx.fillRect(x - s * 0.4, y + s * 0.04, s * 0.8, s * 0.07);
  ctx.restore();
  line(ctx, poly([[x - s * 0.33, y + s * 0.04], [x + s * 0.33, y + s * 0.04]], false), lw * 0.6);
  line(ctx, poly([[x - s * 0.32, y + s * 0.11], [x + s * 0.32, y + s * 0.11]], false), lw * 0.6);
}

function cup(x: number, y: number, s: number): Path2D {
  return poly([[x - s * 0.28, y - s * 0.26], [x + s * 0.28, y - s * 0.26], [x + s * 0.21, y + s * 0.44], [x - s * 0.21, y + s * 0.44]]);
}

function drawFizz(ctx: Ctx, x: number, y: number, s: number): void {
  const lw = lwFor(s);
  const body = cup(x, y, s);
  // straw behind the rim
  line(ctx, poly([[x + s * 0.05, y - s * 0.1], [x + s * 0.17, y - s * 0.56], [x + s * 0.3, y - s * 0.6]], false), s * 0.09 + lw * 2);
  line(ctx, poly([[x + s * 0.05, y - s * 0.1], [x + s * 0.17, y - s * 0.56], [x + s * 0.3, y - s * 0.6]], false), s * 0.09, '#5cbdb4');
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = 'rgba(232,248,250,0.95)';
  ctx.fill(body);
  ctx.fillStyle = '#ffe05a';
  ctx.fillRect(x - s * 0.4, y - s * 0.14, s * 0.8, s * 0.7);
  ctx.fillStyle = '#f0b92a';
  ctx.fillRect(x + s * 0.08, y - s * 0.14, s * 0.3, s * 0.7);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [bx, by, br] of [[-0.08, 0.1, 0.035], [0.02, 0.24, 0.025], [-0.12, 0.3, 0.02], [0.08, 0.02, 0.025]]) {
    ctx.beginPath();
    ctx.arc(x + bx * s, y + by * s, br * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(x - s * 0.2, y - s * 0.22, s * 0.06, s * 0.55);
  ctx.restore();
  line(ctx, body, lw);
  // lemon wheel on the rim
  const lem = ell(x - s * 0.27, y - s * 0.26, s * 0.13, s * 0.13);
  cel(ctx, lem, '#fff07a', { lw: lw * 0.8 });
  ctx.strokeStyle = '#e3c23a';
  ctx.lineWidth = Math.max(0.6, s * 0.015);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.27 - Math.cos(a) * s * 0.09, y - s * 0.26 - Math.sin(a) * s * 0.09);
    ctx.lineTo(x - s * 0.27 + Math.cos(a) * s * 0.09, y - s * 0.26 + Math.sin(a) * s * 0.09);
    ctx.stroke();
  }
}

function drawShake(ctx: Ctx, x: number, y: number, s: number): void {
  const lw = lwFor(s);
  const body = cup(x, y, s);
  line(ctx, poly([[x - s * 0.02, y - s * 0.3], [x - s * 0.12, y - s * 0.66]], false), s * 0.09 + lw * 2);
  line(ctx, poly([[x - s * 0.02, y - s * 0.3], [x - s * 0.12, y - s * 0.66]], false), s * 0.09, C.tomato);
  // whipped cream swirl
  const cream = curve([[x - s * 0.3, y - s * 0.25], [x - s * 0.24, y - s * 0.42], [x - s * 0.05, y - s * 0.46], [x + s * 0.02, y - s * 0.58], [x + s * 0.16, y - s * 0.46], [x + s * 0.3, y - s * 0.38], [x + s * 0.3, y - s * 0.25]], true);
  cel(ctx, body, '#ffa53a', { shade: '#e07a1c', dx: -s * 0.07, dy: 0, lw });
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = C.cream;
  ctx.fillRect(x - s * 0.4, y + s * 0.02, s * 0.8, s * 0.06);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x - s * 0.19, y - s * 0.2, s * 0.05, s * 0.55);
  ctx.restore();
  line(ctx, poly([[x - s * 0.26, y + s * 0.02], [x + s * 0.26, y + s * 0.02]], false), lw * 0.5);
  cel(ctx, cream, '#fffaf0', { shade: '#e8dccb', dx: -s * 0.03, dy: -s * 0.04, lw });
  // mango cube
  const cube = rr(x + s * 0.05, y - s * 0.6, s * 0.14, s * 0.12, s * 0.03);
  cel(ctx, cube, '#ffc23a', { shade: '#e5952a', dx: -s * 0.03, dy: -s * 0.02, lw: lw * 0.8 });
}

export function drawComp(ctx: Ctx, comp: Comp | 'bun', x: number, y: number, s: number): void {
  const lw = lwFor(s);
  switch (comp) {
    case 'bun': {
      const p = new Path2D();
      p.moveTo(x - s * 0.44, y + s * 0.16);
      p.bezierCurveTo(x - s * 0.46, y - s * 0.3, x + s * 0.42, y - s * 0.34, x + s * 0.45, y + s * 0.15);
      p.quadraticCurveTo(x, y + s * 0.24, x - s * 0.44, y + s * 0.16);
      cel(ctx, p, BUN, { shade: BUN_SH, dx: -s * 0.05, dy: -s * 0.06, lw });
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(x - s * 0.16, y - s * 0.1, s * 0.09, s * 0.035, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'patty': {
      const p = ell(x, y, s * 0.42, s * 0.2);
      cel(ctx, p, '#8c4a28', { shade: '#5e2d17', dx: 0, dy: -s * 0.06, lw });
      ctx.strokeStyle = '#4a2010';
      ctx.lineWidth = Math.max(0.8, s * 0.04);
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * s * 0.15 - s * 0.06, y - s * 0.1);
        ctx.lineTo(x + k * s * 0.15 + s * 0.06, y + s * 0.08);
        ctx.stroke();
      }
      break;
    }
    case 'greens': {
      const pts: Pt[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = s * (i % 2 ? 0.3 : 0.4);
        pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.62]);
      }
      cel(ctx, curve(pts), '#6cbf3f', { shade: '#3f8f2c', dx: -s * 0.05, dy: -s * 0.05, lw });
      line(ctx, poly([[x - s * 0.25, y + s * 0.1], [x + s * 0.25, y - s * 0.1]], false), lw * 0.7, '#2f6d22');
      break;
    }
    case 'pickle': {
      cel(ctx, ell(x, y, s * 0.32, s * 0.3), '#b8cf4a', { shade: '#86a12c', dx: -s * 0.05, dy: -s * 0.05, lw });
      ctx.fillStyle = '#e6efa4';
      ctx.beginPath();
      ctx.arc(x - s * 0.02, y - s * 0.02, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8aa83a';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * s * 0.1, y + Math.sin(a) * s * 0.1, s * 0.03, s * 0.018, a, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'chili': {
      const p = new Path2D();
      p.moveTo(x - s * 0.3, y - s * 0.12);
      p.bezierCurveTo(x + s * 0.1, y - s * 0.24, x + s * 0.4, y + s * 0.05, x + s * 0.38, y + s * 0.34);
      p.bezierCurveTo(x + s * 0.2, y + s * 0.12, x - s * 0.05, y + s * 0.08, x - s * 0.3, y + s * 0.1);
      p.closePath();
      cel(ctx, p, '#e23a2a', { shade: '#a8211a', dx: -s * 0.03, dy: -s * 0.05, lw });
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.08, s * 0.1, s * 0.025, -0.2, 0, Math.PI * 2);
      ctx.fill();
      const stem = new Path2D();
      stem.moveTo(x - s * 0.28, y - s * 0.1);
      stem.quadraticCurveTo(x - s * 0.42, y - s * 0.12, x - s * 0.44, y - s * 0.26);
      line(ctx, stem, s * 0.08 + lw * 2);
      line(ctx, stem, s * 0.08, '#4f9a35');
      break;
    }
    case 'choco': {
      const p = new Path2D();
      p.moveTo(x, y - s * 0.4);
      p.bezierCurveTo(x + s * 0.12, y - s * 0.15, x + s * 0.32, y + s * 0.02, x + s * 0.3, y + s * 0.18);
      p.bezierCurveTo(x + s * 0.28, y + s * 0.36, x - s * 0.28, y + s * 0.36, x - s * 0.3, y + s * 0.18);
      p.bezierCurveTo(x - s * 0.32, y + s * 0.02, x - s * 0.12, y - s * 0.15, x, y - s * 0.4);
      cel(ctx, p, '#6b3b22', { shade: '#45220f', dx: -s * 0.05, dy: -s * 0.05, lw });
      ctx.fillStyle = 'rgba(255,235,210,0.7)';
      ctx.beginPath();
      ctx.ellipse(x - s * 0.1, y + s * 0.08, s * 0.05, s * 0.09, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/** A soft white steam wisp rising from (x, y). */
export function steam(ctx: Ctx, x: number, y: number, h: number, t: number, alpha = 0.7): void {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const ph = t * 1.6 + k * 1.9;
    ctx.lineWidth = 3 - k;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const px = x + (k - 0.5) * 8 + Math.sin(ph + f * 5) * 5 * f;
      const py = y - f * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export { INK };
