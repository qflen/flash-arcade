import { C, INK, UI, cel, curve, ell, lin, line, poly, rng, rr, txt, type Ctx, type Pt } from './ink';

/** Paper and metal furniture for menus and the HUD: tickets, clips, stamps, the bell, receipts. */

/** Zig-zag torn bottom edge shape for paper. */
export function paperPath(x: number, y: number, w: number, h: number, seed = 1, tornTop = false): Path2D {
  const r = rng(seed);
  const pts: Pt[] = [];
  if (tornTop) {
    for (let k = 0; k <= 10; k++) pts.push([x + (k / 10) * w, y + (k % 2 ? 3 : 0) + r()]);
  } else {
    pts.push([x, y], [x + w, y]);
  }
  const teeth = Math.max(4, Math.round(w / 8));
  for (let k = teeth; k >= 0; k--) pts.push([x + (k / teeth) * w, y + h - (k % 2 ? 4 : 0) - r() * 1.5]);
  return poly(pts);
}

export function clip(g: Ctx, x: number, y: number, s = 1): void {
  // a bent-wire bulldog clip
  cel(g, rr(x - 10 * s, y - 6 * s, 20 * s, 12 * s, 2 * s), '#b4bcc3', { shade: '#8a949c', dx: 0, dy: -3 * s, lw: 1.5 });
  const loop = new Path2D();
  loop.moveTo(x - 6 * s, y - 6 * s);
  loop.quadraticCurveTo(x - 8 * s, y - 16 * s, x, y - 16 * s);
  loop.quadraticCurveTo(x + 8 * s, y - 16 * s, x + 6 * s, y - 6 * s);
  line(g, loop, 1.6);
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(x - 8 * s, y - 4 * s, 12 * s, 1.5 * s);
}

export interface TicketOpts {
  header?: string;
  headerColor?: string;
  seed?: number;
  selected?: boolean;
  clip?: boolean;
  shadow?: boolean;
}

/** Order ticket: off-white paper, a red band with a number, torn bottom, clipped at the top. */
export function ticket(g: Ctx, x: number, y: number, w: number, h: number, o: TicketOpts = {}): void {
  const p = paperPath(x, y, w, h, o.seed ?? 3);
  if (o.shadow !== false) {
    g.save();
    g.translate(3, 4);
    g.fillStyle = 'rgba(40,20,10,0.22)';
    g.fill(p);
    g.restore();
  }
  g.fillStyle = lin(g, x, y, x, y + h, [C.paper, '#f7efdc']);
  g.fill(p);
  g.save();
  g.clip(p);
  g.fillStyle = o.headerColor ?? C.ticketRed;
  g.fillRect(x, y, w, 16);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(x, y + 2, w, 2);
  // faint ruled lines
  g.strokeStyle = 'rgba(80,140,200,0.18)';
  g.lineWidth = 1;
  for (let ly = y + 30; ly < y + h - 6; ly += 14) {
    g.beginPath();
    g.moveTo(x + 4, ly);
    g.lineTo(x + w - 4, ly);
    g.stroke();
  }
  g.restore();
  line(g, p, o.selected ? 2.4 : 1.6);
  if (o.clip !== false) clip(g, x + w - 14, y + 2, 0.8);
  if (o.header) txt(g, o.header, x + 5, y + 12.5, 10, '#fffaf0', { align: 'left', maxW: w - 30 });
}

/** Rubber stamp: double border, uneven ink. */
export function stamp(g: Ctx, s: string, x: number, y: number, size: number, color: string, angle = -0.15, alpha = 0.85): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.globalAlpha = alpha;
  g.font = `bold ${size}px ${UI}`;
  const w = g.measureText(s).width + size * 0.9;
  const h = size * 1.5;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, 6);
  g.stroke();
  g.lineWidth = 1.2;
  g.beginPath();
  g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 4);
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, 0, 1);
  // knock ink out in specks so it reads as a real stamp
  g.globalCompositeOperation = 'destination-out';
  const r = rng(s.length * 11 + size);
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = 0.4 + r() * 0.4;
    g.beginPath();
    g.arc((r() - 0.5) * w, (r() - 0.5) * h, 0.4 + r() * 1.1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Brass counter bell. Muted: a small cross through it. */
export function bell(g: Ctx, x: number, y: number, s: number, muted: boolean, ring = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(Math.sin(ring * 40) * ring * 0.4);
  cel(g, rr(-12 * s, 6 * s, 24 * s, 5 * s, 2 * s), '#5a3e2c', { lw: 1.4 });
  const dome = new Path2D();
  dome.moveTo(-10 * s, 6 * s);
  dome.bezierCurveTo(-10 * s, -8 * s, 10 * s, -8 * s, 10 * s, 6 * s);
  dome.closePath();
  cel(g, dome, lin(g, -10 * s, -6 * s, 10 * s, 6 * s, ['#ffe08a', C.gold, C.goldSh]), { shade: C.goldSh, dx: -2, dy: -2, lw: 1.5 });
  cel(g, rr(-2 * s, -9 * s, 4 * s, 4 * s, 1), C.goldSh, { lw: 1.2 });
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.ellipse(-4 * s, -1 * s, 2 * s, 3.5 * s, 0.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
  if (muted) {
    line(g, poly([[x - 12 * s, y - 10 * s], [x + 12 * s, y + 10 * s]], false), 4, '#fffaf0');
    line(g, poly([[x - 12 * s, y - 10 * s], [x + 12 * s, y + 10 * s]], false), 2.2, C.ticketRed);
  } else if (ring > 0) {
    for (const sgn of [-1, 1]) line(g, curve([[x + sgn * 15 * s, y - 8 * s], [x + sgn * 19 * s, y - 2 * s], [x + sgn * 16 * s, y + 4 * s]], false), 1.4);
  }
}

/** Red PAUSE lettering button, period style. */
export function pauseButton(g: Ctx, x: number, y: number, hot: boolean): void {
  txt(g, 'PAUSE', x, y, 15, hot ? '#ff6a5a' : '#e0302a', { stroke: '#fffaf0', sw: 4, weight: '900' });
}

/** Speech bubble with a hand-drawn tail pointing to (tx, ty). */
export function speech(g: Ctx, s: string, x: number, y: number, tx: number, ty: number, alpha = 1): void {
  g.save();
  g.globalAlpha = alpha;
  g.font = `bold 12px ${UI}`;
  const w = g.measureText(s).width + 18;
  const h = 24;
  const p = new Path2D();
  p.roundRect(x - w / 2, y - h / 2, w, h, 10);
  const tail = new Path2D();
  tail.moveTo(x - 6, y + h / 2 - 2);
  tail.quadraticCurveTo(x - 2, y + h / 2 + 6, tx, ty);
  tail.quadraticCurveTo(x + 6, y + h / 2 + 2, x + 6, y + h / 2 - 2);
  tail.closePath();
  g.lineWidth = 3.4;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.stroke(p);
  g.stroke(tail);
  g.fillStyle = '#fffdf6';
  g.fill(p);
  g.fill(tail);
  txt(g, s, x, y + 4, 12, C.text);
  g.restore();
}

/** A tip coin with a stamped value on its face. */
export function coin(g: Ctx, x: number, y: number, r: number, label?: string, spin = 1): void {
  const p = ell(x, y, r * Math.max(0.15, Math.abs(spin)), r);
  cel(g, p, lin(g, x - r, y - r, x + r, y + r, ['#ffe08a', C.gold, C.goldSh]), { shade: C.goldSh, dx: -r * 0.18, dy: -r * 0.18, lw: 1.5 });
  if (Math.abs(spin) > 0.6) {
    line(g, ell(x, y, r * 0.74 * Math.abs(spin), r * 0.74), 1, C.goldSh);
    if (label) txt(g, label, x, y + r * 0.32, r * (label.length > 3 ? 0.62 : 0.8), '#7a4a10', { weight: '900' });
  }
}

export function ribbon(g: Ctx, x: number, y: number, w: number, h: number, fill: string, shade: string): void {
  for (const s of [-1, 1]) {
    const tailX = s < 0 ? x - 14 : x + w + 14;
    const edge = s < 0 ? x + 8 : x + w - 8;
    const tail = poly([[edge, y + 8], [tailX, y + 8], [tailX + s * -8, y + 8 + h / 2], [tailX, y + h + 8], [edge, y + h + 8]]);
    cel(g, tail, shade, { lw: 1.6 });
  }
  const band = new Path2D();
  band.moveTo(x, y);
  band.quadraticCurveTo(x + w / 2, y - 8, x + w, y);
  band.lineTo(x + w, y + h);
  band.quadraticCurveTo(x + w / 2, y + h - 8, x, y + h);
  band.closePath();
  cel(g, band, fill, { shade, dx: 0, dy: -4, lw: 1.75 });
}

/** Little cartoon star for ratings. */
export function star(g: Ctx, x: number, y: number, r: number, on: boolean): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr2 = i % 2 ? r * 0.48 : r;
    pts.push([x + Math.cos(a) * rr2, y + Math.sin(a) * rr2]);
  }
  cel(g, poly(pts), on ? C.gold : 'rgba(255,250,240,0.6)', { shade: on ? C.goldSh : 'rgba(150,130,110,0.4)', dx: -r * 0.15, dy: -r * 0.15, lw: Math.max(1.2, r / 8) });
}

export function rings(g: Ctx, x: number, y: number, h: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const ry = y + (i + 0.5) * (h / n);
    cel(g, ell(x, ry, 5, 5), '#3a2418', { lw: 0 });
    const loop = new Path2D();
    loop.ellipse(x, ry - 1, 13, 6, 0, Math.PI * 0.95, Math.PI * 2.05);
    line(g, loop, 4.4);
    line(g, loop, 2.4, '#c9d0d6');
  }
}

export function corkboard(g: Ctx, x: number, y: number, w: number, h: number): void {
  cel(g, rr(x - 10, y - 10, w + 20, h + 20, 6), C.wood, { shade: C.woodSh, dx: -4, dy: -4 });
  g.fillStyle = lin(g, x, y, x, y + h, ['#c89a64', '#b5844e']);
  g.fillRect(x, y, w, h);
  const r = rng(5);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(120,80,40,0.35)' : 'rgba(240,210,160,0.35)';
    g.fillRect(x + r() * w, y + r() * h, 1.5, 1.5);
  }
  line(g, rr(x, y, w, h, 1), 1.5);
}

export function pin(g: Ctx, x: number, y: number, col: string): void {
  cel(g, ell(x, y, 5, 5), col, { shade: 'rgba(0,0,0,0.3)', dx: -1.5, dy: -1.5, lw: 1.3 });
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.arc(x - 1.5, y - 1.5, 1.4, 0, Math.PI * 2);
  g.fill();
}
