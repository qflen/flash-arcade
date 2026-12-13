import type { Scenery } from './data';
import { C, INK, cel, curve, ell, lin, line, makeCanvas, poly, rad, rng, rr, type Ctx, type Pt } from './ink';

/** The twelve stops, painted once per day into an offscreen layer. */

interface Sky { top: string; bottom: string; sun?: [number, number, string]; night?: boolean }

const SKIES: Record<Scenery, Sky> = {
  harbor: { top: C.sky[0], bottom: C.sky[1], sun: [820, 40, '#fff6c8'] },
  beach: { top: '#7fc8ec', bottom: '#eefaf8', sun: [130, 36, '#fff6c8'] },
  market: { top: C.sky[0], bottom: '#f4f0dc', sun: [760, 50, '#fff6c8'] },
  bridge: { top: C.dusk[0], bottom: C.dusk[1], sun: [700, 120, '#fff0b8'] },
  fair: { top: '#86cdea', bottom: '#f2f8e4', sun: [880, 40, '#fff6c8'] },
  town: { top: '#9cc8e4', bottom: '#eef2f0' },
  river: { top: C.sky[0], bottom: C.sky[1], sun: [90, 50, '#fff6c8'] },
  snow: { top: '#a9c4e0', bottom: '#f4f8fc' },
  night: { top: '#1c1838', bottom: '#4a3460', night: true },
  lighthouse: { top: C.dusk[0], bottom: C.dusk[1], sun: [300, 130, '#fff0b8'] },
  canyon: { top: '#e9905a', bottom: C.dusk[1], sun: [520, 110, '#fff0b8'] },
  fest: { top: '#3a2a62', bottom: '#e8806a', night: true },
};

export function isDusk(s: Scenery): boolean {
  return s === 'bridge' || s === 'lighthouse' || s === 'canyon';
}

function sky(g: Ctx, s: Scenery, w: number, h: number): void {
  const k = SKIES[s];
  g.fillStyle = lin(g, 0, 0, 0, h, [k.top, k.bottom]);
  g.fillRect(0, 0, w, h);
  if (k.sun) {
    const [sx, sy, col] = k.sun;
    g.fillStyle = rad(g, sx, sy, 10, 90, [[0, 'rgba(255,250,220,0.75)'], [1, 'rgba(255,250,220,0)']]);
    g.fillRect(sx - 90, sy - 90, 180, 180);
    cel(g, ell(sx, sy, 26, 26), col, { lw: 0 });
  }
  if (k.night) {
    const r = rng(7);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,250,230,${0.3 + r() * 0.6})`;
      g.fillRect(r() * w, r() * h * 0.6, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
    }
    cel(g, ell(140, 40, 16, 16), '#fff6d8', { lw: 1.4 });
    g.fillStyle = k.top;
    g.beginPath();
    g.arc(148, 34, 14, 0, Math.PI * 2);
    g.fill();
  }
}

/** Long flat Flash cloud: a lumpy top, a flat inked base and a shaded underside. */
function cloud(g: Ctx, x: number, y: number, w: number, seed: number, tint = '#ffffff', shade = '#dcecf2'): void {
  const r = rng(seed);
  const pts: Pt[] = [[x, y]];
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const bump = Math.sin(f * Math.PI) * (12 + r() * 14) + 4;
    pts.push([x + f * w, y - bump]);
  }
  pts.push([x + w, y]);
  const p = curve(pts, true);
  cel(g, p, tint, { shade, dx: 0, dy: -6, lw: 1.5 });
}

function ground(g: Ctx, y: number, w: number, h: number, base: string, shade: string): void {
  g.fillStyle = lin(g, 0, y, 0, h, [base, shade]);
  g.fillRect(0, y, w, h - y);
  line(g, poly([[0, y], [w, y]], false), 1.75);
}

function sea(g: Ctx, y: number, w: number, h: number, top = '#3f9fc4', bottom = '#2a7aa0', t = 0): void {
  g.fillStyle = lin(g, 0, y, 0, h, [top, bottom]);
  g.fillRect(0, y, w, h - y);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 1.5;
  const r = rng(31 + t);
  for (let i = 0; i < 26; i++) {
    const wx = r() * w, wy = y + 6 + r() * (h - y - 10);
    g.beginPath();
    g.moveTo(wx, wy);
    g.quadraticCurveTo(wx + 6, wy - 3, wx + 12, wy);
    g.quadraticCurveTo(wx + 18, wy + 3, wx + 24, wy);
    g.stroke();
  }
  line(g, poly([[0, y], [w, y]], false), 1.5);
}

function building(g: Ctx, x: number, base: number, w: number, h: number, wall: string, shade: string, roof: string, seed: number, lit = false): void {
  const body = rr(x, base - h, w, h, 1);
  cel(g, body, wall, { shade, dx: 5, dy: 0 });
  const roofP = poly([[x - 5, base - h + 2], [x + w * 0.5 + (seed % 3 - 1) * 4, base - h - w * 0.32], [x + w + 5, base - h + 2]]);
  cel(g, roofP, roof, { shade: 'rgba(0,0,0,0.25)', dx: 4, dy: 0 });
  const r = rng(seed);
  const cols = Math.max(1, Math.floor(w / 18));
  const rows = Math.max(1, Math.floor((h - 12) / 22));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (r() < 0.25) continue;
      const wx = x + 5 + i * ((w - 10) / cols) + 2;
      const wy = base - h + 8 + j * 22;
      const on = lit && r() < 0.7;
      cel(g, rr(wx, wy, 9, 12, 1), on ? '#ffd88a' : '#4c6a84', { lw: 1.2 });
      if (!on) {
        g.fillStyle = 'rgba(255,255,255,0.45)';
        g.fillRect(wx + 1.5, wy + 1.5, 2, 5);
      }
    }
  }
}

function tree(g: Ctx, x: number, base: number, s: number, leaf = '#5aa84a', leafSh = '#3d8034', seed = 1): void {
  cel(g, poly([[x - s * 0.06, base], [x - s * 0.04, base - s * 0.6], [x + s * 0.04, base - s * 0.6], [x + s * 0.07, base]]), '#7a5232', { lw: 1.4 });
  const r = rng(seed);
  const pts: Pt[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rr2 = s * (0.32 + r() * 0.1);
    pts.push([x + Math.cos(a) * rr2 * 1.1, base - s * 0.75 + Math.sin(a) * rr2 * 0.85]);
  }
  cel(g, curve(pts, true), leaf, { shade: leafSh, dx: -s * 0.08, dy: -s * 0.08 });
}

function pine(g: Ctx, x: number, base: number, s: number, col = '#3f7a5a', sh = '#2c5a42', snow = false): void {
  cel(g, rr(x - 3, base - s * 0.2, 6, s * 0.2, 1), '#6a4a30', { lw: 1.3 });
  for (let k = 0; k < 3; k++) {
    const y = base - s * 0.15 - k * s * 0.25;
    const ww = s * (0.38 - k * 0.09);
    const p = poly([[x - ww, y], [x + ww * 0.1, y - s * 0.36], [x + ww, y]]);
    cel(g, p, col, { shade: sh, dx: -5, dy: 0 });
    if (snow) {
      g.fillStyle = '#ffffff';
      g.fill(poly([[x - ww * 0.4, y - s * 0.2], [x + ww * 0.1, y - s * 0.36], [x + ww * 0.45, y - s * 0.18], [x, y - s * 0.22]]));
    }
  }
}

function bunting(g: Ctx, x0: number, y0: number, x1: number, y1: number, colors: string[], sag = 14): void {
  const n = Math.floor((x1 - x0) / 22);
  const at = (f: number): Pt => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * sag];
  line(g, curve(Array.from({ length: 9 }, (_, i) => at(i / 8)), false), 1.2);
  for (let i = 0; i < n; i++) {
    const [fx, fy] = at((i + 0.5) / n);
    cel(g, poly([[fx - 7, fy], [fx + 7, fy], [fx + 1, fy + 14]]), colors[i % colors.length], { lw: 1.2 });
  }
}

function stringLights(g: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, n: number, glow = true): void {
  const at = (f: number): Pt => [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * sag];
  line(g, curve(Array.from({ length: 9 }, (_, i) => at(i / 8)), false), 1.2);
  for (let i = 0; i < n; i++) {
    const [lx, ly] = at((i + 0.5) / n);
    if (glow) {
      g.fillStyle = rad(g, lx, ly + 5, 1, 14, [[0, 'rgba(255,220,140,0.7)'], [1, 'rgba(255,220,140,0)']]);
      g.fillRect(lx - 14, ly - 9, 28, 28);
    }
    cel(g, ell(lx, ly + 5, 3.5, 5), i % 3 === 0 ? '#ffe08a' : i % 3 === 1 ? '#ffb06a' : '#fff4c8', { lw: 1.1 });
  }
}

function boat(g: Ctx, x: number, y: number, s: number, hull: string, seed: number): void {
  const p = poly([[x - s, y - s * 0.3], [x + s, y - s * 0.3], [x + s * 0.7, y + s * 0.1], [x - s * 0.8, y + s * 0.1]]);
  cel(g, p, hull, { shade: 'rgba(0,0,0,0.25)', dx: 0, dy: -4 });
  g.fillStyle = '#fff';
  g.fillRect(x - s * 0.85, y - s * 0.24, s * 1.7, s * 0.06);
  line(g, poly([[x, y - s * 0.3], [x, y - s * 1.6]], false), 1.6);
  if (seed % 2) cel(g, poly([[x + 2, y - s * 1.5], [x + s * 0.8, y - s * 0.4], [x + 2, y - s * 0.4]]), '#fffaf0', { shade: '#e6dcc8', dx: -3, dy: 0 });
  else cel(g, rr(x - s * 0.4, y - s * 0.7, s * 0.6, s * 0.4, 2), '#fffaf0', { lw: 1.4 });
}

function gull(g: Ctx, x: number, y: number, s: number): void {
  const p = new Path2D();
  p.moveTo(x - s, y);
  p.quadraticCurveTo(x - s * 0.5, y - s * 0.6, x, y);
  p.quadraticCurveTo(x + s * 0.5, y - s * 0.6, x + s, y);
  line(g, p, 1.6);
}

function lamp(g: Ctx, x: number, base: number, h: number, on: boolean): void {
  cel(g, rr(x - 2.5, base - h, 5, h, 2), '#3a4a52', { lw: 1.3 });
  if (on) {
    g.fillStyle = rad(g, x, base - h, 2, 30, [[0, 'rgba(255,220,140,0.8)'], [1, 'rgba(255,220,140,0)']]);
    g.fillRect(x - 30, base - h - 30, 60, 60);
  }
  cel(g, poly([[x - 7, base - h], [x + 7, base - h], [x + 4, base - h - 12], [x - 4, base - h - 12]]), on ? '#ffe08a' : '#e8eef0', { lw: 1.4 });
  cel(g, poly([[x - 9, base - h - 12], [x + 9, base - h - 12], [x, base - h - 18]]), '#3a4a52', { lw: 1.3 });
}

const STALL_COLS = [C.tomato, '#2f9c95', '#f2b632', '#7a5bb5'];

function stall(g: Ctx, x: number, base: number, w: number, col: string, seed: number): void {
  cel(g, rr(x, base - 40, w, 40, 1), '#c9a070', { shade: '#a07a4e', dx: 4, dy: 0 });
  const r = rng(seed);
  for (let i = 0; i < 5; i++) cel(g, ell(x + 8 + i * (w - 16) / 4, base - 42, 6, 5), ['#e0483a', '#f2b632', '#6cbf3f', '#ff9a3a'][Math.floor(r() * 4)], { lw: 1.1 });
  line(g, poly([[x + 3, base - 40], [x + 3, base - 74]], false), 2);
  line(g, poly([[x + w - 3, base - 40], [x + w - 3, base - 74]], false), 2);
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const sx = x - 4 + i * (w + 8) / stripes;
    const p = new Path2D();
    p.moveTo(sx, base - 84);
    p.lineTo(sx + (w + 8) / stripes, base - 84);
    p.lineTo(sx + (w + 8) / stripes, base - 70);
    p.arc(sx + (w + 8) / stripes / 2, base - 70, (w + 8) / stripes / 2, 0, Math.PI);
    p.closePath();
    g.fillStyle = i % 2 ? '#fff2dc' : col;
    g.fill(p);
    line(g, p, 1.2);
  }
}

export function paintScenery(s: Scenery, w: number, h: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(w, h);
  sky(g, s, w, h);
  const r = rng(s.length * 97 + s.charCodeAt(0));
  switch (s) {
    case 'harbor': {
      cloud(g, 60, 52, 170, 3);
      cloud(g, 560, 40, 120, 5);
      // far headland and lighthouse stub
      cel(g, curve([[0, 110], [120, 86], [260, 96], [330, 112], [0, 112]], true), '#8fb4a0', { shade: '#749986', lw: 1.5 });
      sea(g, 110, w, h, '#4aa8cc', '#2f86aa');
      // crane
      cel(g, rr(700, 40, 8, 74, 1), '#e0483a', { lw: 1.4 });
      cel(g, rr(640, 40, 120, 7, 1), '#e0483a', { lw: 1.4 });
      line(g, poly([[650, 47], [650, 76]], false), 1.2);
      boat(g, 180, 140, 30, '#e0483a', 1);
      boat(g, 420, 132, 22, '#2f9c95', 2);
      boat(g, 860, 138, 26, '#f2b632', 3);
      // quay wall with bollards and crates
      cel(g, rr(-4, 150, w + 8, h - 150, 0), '#b9ad9a', { shade: '#968a76', dx: 0, dy: 6 });
      for (let x = 0; x < w; x += 46) line(g, poly([[x + (x % 92 ? 0 : 23), 150], [x + (x % 92 ? 0 : 23), 170]], false), 1, 'rgba(58,36,24,0.4)');
      for (const bx of [60, 520, 920]) cel(g, rr(bx - 9, 132, 18, 20, [8, 8, 2, 2]), '#3a4a52', { lw: 1.4 });
      cel(g, rr(300, 116, 40, 34, 2), '#b07a4a', { shade: '#8a5a33', dx: 4, dy: 0 });
      line(g, poly([[300, 133], [340, 133]], false), 1.2);
      gull(g, 520, 70, 10);
      gull(g, 548, 82, 7);
      break;
    }
    case 'beach': {
      cloud(g, 300, 46, 200, 11);
      sea(g, 98, w, h, '#4cc0d8', '#2e9cbc');
      // breaking surf line
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillRect(0, 128, w, 5);
      ground(g, 134, w, h, '#f2d79a', '#e0bf7c');
      // umbrellas and a lifeguard chair
      for (const [ux, col] of [[120, C.tomato], [600, '#2f9c95'], [840, '#f2b632']] as const) {
        line(g, poly([[ux, 160], [ux + 4, 104]], false), 2);
        const p = new Path2D();
        p.moveTo(ux - 42, 112);
        p.quadraticCurveTo(ux + 2, 72, ux + 46, 104);
        p.closePath();
        cel(g, p, col, { shade: 'rgba(0,0,0,0.2)', dx: 0, dy: -5 });
        line(g, poly([[ux + 2, 92], [ux - 14, 110]], false), 1);
        line(g, poly([[ux + 2, 92], [ux + 22, 106]], false), 1);
      }
      cel(g, rr(360, 60, 40, 18, 2), '#ffffff', { shade: '#dfe3e6', dx: 3, dy: 0 });
      cel(g, poly([[356, 60], [404, 60], [396, 50], [364, 50]]), C.tomato, { lw: 1.4 });
      line(g, poly([[364, 78], [356, 150]], false), 2.5);
      line(g, poly([[396, 78], [404, 150]], false), 2.5);
      line(g, poly([[360, 112], [400, 112]], false), 2);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = 'rgba(160,120,70,0.35)';
        g.fillRect(r() * w, 150 + r() * 50, 3, 2);
      }
      gull(g, 700, 60, 9);
      break;
    }
    case 'market': {
      cloud(g, 80, 40, 150, 21);
      // the old mill with its wheel
      cel(g, rr(760, 40, 130, 110, 2), '#d8c2a0', { shade: '#b8a07c', dx: 5, dy: 0 });
      cel(g, poly([[750, 42], [825, -8], [900, 42]]), '#8a4a3a', { shade: '#6a3428', dx: 4, dy: 0 });
      g.save();
      g.translate(740, 110);
      cel(g, ell(0, 0, 42, 42), '#8a5a33', { shade: '#6a4224', dx: -4, dy: -4 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        line(g, poly([[0, 0], [Math.cos(a) * 40, Math.sin(a) * 40]], false), 2.5);
      }
      cel(g, ell(0, 0, 8, 8), '#6a4224', { lw: 1.4 });
      g.restore();
      for (let i = 0; i < 4; i++) cel(g, rr(790 + i * 26, 70, 12, 16, 1), '#4c6a84', { lw: 1.2 });
      ground(g, 150, w, h, '#c9b08a', '#ad936c');
      for (let i = 0; i < 4; i++) stall(g, 30 + i * 175, 150, 120, STALL_COLS[i], 40 + i);
      bunting(g, 0, 40, 960, 50, [C.tomato, '#f2b632', '#2f9c95', '#fff2dc'], 26);
      break;
    }
    case 'bridge': {
      cloud(g, 120, 60, 160, 31, '#ffe6c8', '#f2c49c');
      // river under a stone arch bridge lit with paper lanterns
      sea(g, 140, w, h, '#5a7aa8', '#3e5a86');
      const deck = new Path2D();
      deck.moveTo(-10, 100);
      deck.lineTo(970, 100);
      deck.lineTo(970, 146);
      for (let k = 3; k >= 0; k--) {
        const ax = 120 + k * 240;
        deck.lineTo(ax + 90, 146);
        deck.quadraticCurveTo(ax, 86, ax - 90, 146);
      }
      deck.lineTo(-10, 146);
      deck.closePath();
      cel(g, deck, '#b8a898', { shade: '#968676', dx: 0, dy: 5 });
      for (let x = 0; x < w; x += 30) line(g, poly([[x, 100], [x, 92]], false), 2);
      line(g, poly([[0, 92], [w, 92]], false), 2);
      for (let k = 0; k < 9; k++) {
        const lx = 50 + k * 110;
        line(g, poly([[lx, 92], [lx, 62]], false), 1.5);
        g.fillStyle = rad(g, lx, 72, 2, 24, [[0, 'rgba(255,200,120,0.6)'], [1, 'rgba(255,200,120,0)']]);
        g.fillRect(lx - 24, 48, 48, 48);
        cel(g, ell(lx, 72, 8, 10), k % 2 ? C.tomato : '#f2b632', { lw: 1.3 });
      }
      break;
    }
    case 'fair': {
      cloud(g, 40, 40, 140, 41);
      // ferris wheel
      g.save();
      g.translate(780, 100);
      line(g, ell(0, 0, 76, 76), 3);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        line(g, poly([[0, 0], [Math.cos(a) * 76, Math.sin(a) * 76]], false), 1.2);
        cel(g, rr(Math.cos(a) * 76 - 7, Math.sin(a) * 76, 14, 11, 2), STALL_COLS[k % 4], { lw: 1.2 });
      }
      g.restore();
      line(g, poly([[740, 200], [780, 100], [820, 200]], false), 3);
      ground(g, 150, w, h, '#a9cc72', '#86ab52');
      // sunflower rows
      for (let i = 0; i < 16; i++) {
        const fx = 10 + i * 42 + r() * 10;
        const fy = 118 + r() * 14;
        line(g, poly([[fx, fy], [fx + 2, 170]], false), 2.5, '#3f8f2c');
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          cel(g, ell(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 6, 3, a), '#f6c53a', { lw: 0.9 });
        }
        cel(g, ell(fx, fy, 6, 6), '#6a3a1a', { lw: 1.2 });
      }
      bunting(g, 0, 44, 620, 40, ['#f2b632', C.tomato, '#7a5bb5'], 20);
      break;
    }
    case 'town': {
      cloud(g, 500, 44, 160, 51);
      // clock tower
      cel(g, rr(110, 10, 70, 150, 1), '#d8c8b0', { shade: '#b8a68c', dx: 5, dy: 0 });
      cel(g, poly([[104, 12], [145, -40], [186, 12]]), '#4f6a8a', { shade: '#3a5070', dx: 4, dy: 0 });
      cel(g, ell(145, 48, 22, 22), '#fffaf0', { lw: 1.75 });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        line(g, poly([[145 + Math.cos(a) * 17, 48 + Math.sin(a) * 17], [145 + Math.cos(a) * 20, 48 + Math.sin(a) * 20]], false), 1.2);
      }
      line(g, poly([[145, 48], [145, 34]], false), 2);
      line(g, poly([[145, 48], [156, 52]], false), 2);
      const walls = ['#e8b88a', '#c8d8c0', '#f0d8a0', '#d8b0b0', '#b8c8d8'];
      for (let i = 0; i < 9; i++) {
        const bx = 200 + i * 86;
        building(g, bx, 160, 72, 60 + r() * 40, walls[i % 5], 'rgba(0,0,0,0.12)', i % 2 ? '#a84a3a' : '#4f6a8a', 60 + i);
      }
      ground(g, 160, w, h, '#b4aca0', '#968e82');
      for (let x = 0; x < w; x += 24) line(g, poly([[x, 172], [x + 12, 172]], false), 1, 'rgba(58,36,24,0.3)');
      lamp(g, 60, 160, 70, false);
      break;
    }
    case 'river': {
      cloud(g, 260, 40, 200, 61);
      cel(g, curve([[0, 96], [200, 70], [420, 90], [640, 64], [960, 92], [960, 112], [0, 112]], true), '#8cc47e', { shade: '#6ea460', dx: 0, dy: 5 });
      for (let i = 0; i < 9; i++) tree(g, 30 + i * 110 + r() * 30, 108, 36 + r() * 14, '#5aa84a', '#3d8034', 70 + i);
      sea(g, 110, w, h, '#4cb4c8', '#3290a8');
      // regatta rowing boats with pennants
      for (const [bx, by, col] of [[180, 140, C.tomato], [520, 130, '#f2b632'], [800, 148, '#7a5bb5']] as const) {
        cel(g, poly([[bx - 60, by], [bx + 60, by], [bx + 50, by + 8], [bx - 50, by + 8]]), col, { lw: 1.5 });
        for (let k = -2; k <= 2; k++) {
          cel(g, ell(bx + k * 20, by - 8, 4, 8), '#efe4d4', { lw: 1.2 });
          line(g, poly([[bx + k * 20 - 2, by - 4], [bx + k * 20 - 14, by + 14]], false), 1.4);
        }
      }
      bunting(g, 0, 36, 960, 36, [C.tomato, '#fff2dc', '#2f9c95'], 30);
      break;
    }
    case 'snow': {
      cel(g, poly([[0, 120], [140, 30], [260, 100], [380, 20], [540, 110], [700, 40], [860, 100], [960, 60], [960, 130], [0, 130]]), '#c8d8ea', { shade: '#a8bcd4', dx: -6, dy: 0 });
      for (const [mx, my] of [[140, 30], [380, 20], [700, 40]] as const) {
        g.fillStyle = '#ffffff';
        g.fill(poly([[mx - 30, my + 20], [mx, my], [mx + 34, my + 22], [mx + 10, my + 16]]));
      }
      ground(g, 128, w, h, '#f4f8fc', '#dce6f0');
      // the lodge
      cel(g, rr(640, 70, 160, 70, 1), '#8a5a3a', { shade: '#6a4224', dx: 5, dy: 0 });
      for (let k = 0; k < 6; k++) line(g, poly([[640, 80 + k * 11], [800, 80 + k * 11]], false), 1, 'rgba(58,36,24,0.5)');
      cel(g, poly([[628, 72], [720, 24], [812, 72]]), '#f4f8fc', { shade: '#d4dee8', dx: 4, dy: 0 });
      for (const wx of [660, 760]) cel(g, rr(wx, 96, 22, 20, 1), '#ffd88a', { lw: 1.4 });
      cel(g, rr(705, 100, 26, 40, 1), '#5a3a22', { lw: 1.4 });
      for (let i = 0; i < 9; i++) pine(g, 20 + i * 70 + r() * 20, 140, 70 + r() * 30, '#3f7a5a', '#2c5a42', true);
      break;
    }
    case 'night': {
      for (let i = 0; i < 12; i++) building(g, i * 84 - 10, 170, 74, 70 + r() * 70, ['#3a3060', '#2c2650', '#443468'][i % 3], 'rgba(0,0,0,0.3)', '#221c40', 80 + i, true);
      // neon signs
      for (const [nx, ny, col, word] of [[160, 70, '#ff5a8a', 'NOODLE'], [520, 56, '#5ae0e0', 'OPEN'], [800, 80, '#ffd25a', 'KARAOKE']] as const) {
        g.save();
        g.shadowColor = col;
        g.shadowBlur = 12;
        g.font = `bold 16px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
        g.textAlign = 'center';
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.strokeText(word, nx, ny);
        g.restore();
        g.font = `bold 16px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.fillText(word, nx, ny);
      }
      ground(g, 170, w, h, '#3a3350', '#2a2440');
      stringLights(g, 0, 30, 480, 40, 30, 12);
      stringLights(g, 480, 40, 960, 28, 30, 12);
      break;
    }
    case 'lighthouse': {
      cloud(g, 520, 50, 180, 91, '#ffe6c8', '#f2c49c');
      sea(g, 120, w, h, '#5a86a8', '#3e668a');
      // cliff and the lighthouse
      cel(g, curve([[540, 220], [600, 120], [700, 96], [900, 90], [970, 100], [970, 220]], true), '#8a7a62', { shade: '#6a5c48', dx: -6, dy: 0 });
      g.fillStyle = '#7fae6a';
      g.fill(curve([[610, 112], [700, 92], [900, 86], [970, 96], [970, 104], [700, 104]], true));
      cel(g, poly([[770, 96], [810, 96], [802, 10], [778, 10]]), '#fffaf0', { shade: '#e6dcc8', dx: 4, dy: 0 });
      for (const by of [70, 40]) {
        g.save();
        g.clip(poly([[770, 96], [810, 96], [802, 10], [778, 10]]));
        g.fillStyle = C.tomato;
        g.fillRect(760, by, 60, 14);
        g.restore();
      }
      line(g, poly([[770, 96], [810, 96], [802, 10], [778, 10]]), 1.75);
      cel(g, rr(774, -6, 32, 18, 2), '#ffe08a', { lw: 1.5 });
      g.fillStyle = 'rgba(255,240,180,0.25)';
      g.fill(poly([[790, 0], [300, -40], [300, 60]]));
      boat(g, 260, 150, 22, '#2f9c95', 4);
      gull(g, 420, 60, 9);
      break;
    }
    case 'canyon': {
      cel(g, poly([[0, 140], [0, 60], [90, 60], [110, 40], [200, 40], [230, 140]]), '#c8683a', { shade: '#a44a26', dx: -6, dy: 0 });
      cel(g, poly([[600, 140], [640, 70], [700, 50], [820, 50], [850, 70], [900, 140]]), '#d27a44', { shade: '#ae5a2c', dx: -6, dy: 0 });
      for (let k = 0; k < 4; k++) line(g, poly([[0, 76 + k * 16], [210, 76 + k * 16]], false), 1, 'rgba(58,36,24,0.3)');
      ground(g, 138, w, h, '#e0a06a', '#c4824a');
      // cactus and rally flags
      for (const cx of [300, 560]) {
        cel(g, rr(cx - 7, 80, 14, 60, 7), '#5a9a4a', { shade: '#3d7a32', dx: 3, dy: 0 });
        cel(g, rr(cx + 7, 100, 16, 9, 4), '#5a9a4a', { lw: 1.3 });
        cel(g, rr(cx + 16, 86, 9, 22, 4), '#5a9a4a', { lw: 1.3 });
      }
      for (let i = 0; i < 6; i++) {
        const fx = 380 + i * 34;
        line(g, poly([[fx, 140], [fx, 100]], false), 1.5);
        g.fillStyle = i % 2 ? '#2a2a2a' : '#fff';
        g.fillRect(fx, 100, 16, 10);
        line(g, rr(fx, 100, 16, 10, 0), 1.1);
      }
      break;
    }
    case 'fest': {
      // big top tents, bunting and lanterns at dusk
      for (const [tx, tw, col] of [[120, 220, C.tomato], [560, 260, '#2f9c95'], [860, 180, '#f2b632']] as const) {
        const tent = poly([[tx - tw / 2, 160], [tx - tw / 2 + 20, 90], [tx, 40], [tx + tw / 2 - 20, 90], [tx + tw / 2, 160]]);
        cel(g, tent, '#fff2dc', { shade: '#e6d2b0', dx: -5, dy: 0 });
        g.save();
        g.clip(tent);
        g.fillStyle = col;
        for (let k = -4; k < 4; k++) {
          g.beginPath();
          g.moveTo(tx, 40);
          g.lineTo(tx + k * 40, 170);
          g.lineTo(tx + k * 40 + 20, 170);
          g.closePath();
          g.fill();
        }
        g.restore();
        line(g, tent, 1.75);
        line(g, poly([[tx, 40], [tx, 24]], false), 1.5);
        cel(g, poly([[tx, 24], [tx + 14, 29], [tx, 34]]), '#f2b632', { lw: 1.1 });
      }
      ground(g, 160, w, h, '#7a6a8c', '#5a4c6c');
      stringLights(g, 0, 50, 960, 54, 40, 22);
      break;
    }
  }
  return c;
}

// ------------------------------------------------------------------ the truck (title, results, win)

export interface TruckOpts {
  t: number;
  stickers: number;
  hatchOpen: boolean;
}

/** Sticker for a visited stop, drawn on the back door. */
const STICKER_COLS = [C.tomato, '#f2b632', '#2f9c95', '#7a5bb5', '#e07a32', '#5aa84a'];
function sticker(g: Ctx, x: number, y: number, i: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(((i * 37) % 9 - 4) * 0.06);
  const col = STICKER_COLS[i % STICKER_COLS.length];
  if (i % 3 === 0) cel(g, ell(0, 0, 11, 11), col, { lw: 1.3 });
  else if (i % 3 === 1) cel(g, rr(-12, -8, 24, 16, 3), col, { lw: 1.3 });
  else cel(g, poly([[0, -12], [12, 8], [-12, 8]]), col, { lw: 1.3 });
  g.font = `bold 8px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  g.fillStyle = '#fffaf0';
  g.textAlign = 'center';
  g.fillText(String(i + 1), 0, 4);
  g.restore();
}

/** Draws the truck body (no Juno, no sign): back box from x0..x1, cab to the right. */
export function drawTruckBody(g: Ctx, o: TruckOpts): void {
  const top = 214, bot = 488;
  // undercarriage shadow
  g.fillStyle = 'rgba(40,40,50,0.28)';
  g.beginPath();
  g.ellipse(340, 540, 330, 18, 0, 0, Math.PI * 2);
  g.fill();
  // cab
  const cab = curve([[488, 292], [560, 292], [600, 318], [650, 400], [660, 470], [650, 490], [488, 490]], true);
  g.save();
  cel(g, cab, lin(g, 488, 292, 660, 490, [C.tealHi, C.teal, C.tealSh]), { shade: C.tealSh, dx: -6, dy: 4 });
  g.restore();
  const glass = curve([[516, 304], [556, 304], [588, 328], [622, 392], [516, 392]], true);
  cel(g, glass, lin(g, 516, 304, 620, 392, ['#d6f0f6', '#8fc6d6']), { lw: 1.75 });
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fill(poly([[540, 310], [556, 310], [532, 386], [518, 386]]));
  line(g, poly([[500, 404], [652, 404]], false), 1.4, C.tealSh);
  cel(g, rr(560, 414, 22, 6, 3), C.steel, { lw: 1.3 });
  // headlight and bumper
  cel(g, ell(650, 440, 10, 14), '#fff6c8', { lw: 1.6 });
  cel(g, rr(600, 476, 72, 16, 5), C.steel, { shade: C.steelSh, dx: 0, dy: -4 });
  // box body with soft gradient panels
  const box = rr(28, top, 468, bot - top, [22, 14, 4, 8]);
  cel(g, box, lin(g, 0, top, 0, bot, [C.tealHi, C.teal, [0.75, C.teal], C.tealSh]), { shade: C.tealSh, dx: -8, dy: 0 });
  // cream belt line
  cel(g, rr(28, 404, 468, 22, 0), C.cream, { shade: C.creamSh, dx: 0, dy: -4 });
  line(g, poly([[28, 426], [496, 426]], false), 1.75);
  // panel seams and rivets
  for (const sx of [120, 470]) line(g, poly([[sx, top + 6], [sx, 404]], false), 1.3, C.tealSh);
  g.fillStyle = C.tealSh;
  for (let x = 40; x < 490; x += 28) {
    g.beginPath();
    g.arc(x, top + 10, 1.8, 0, Math.PI * 2);
    g.fill();
  }
  // back door with stop stickers
  cel(g, rr(38, 236, 72, 160, 4), C.teal, { shade: C.tealSh, dx: -3, dy: 0 });
  cel(g, rr(96, 304, 8, 22, 3), C.steel, { lw: 1.3 });
  for (let i = 0; i < Math.min(12, o.stickers); i++) sticker(g, 54 + (i % 3) * 20, 256 + Math.floor(i / 3) * 30, i);
  // the hatch opening
  const hatch = rr(150, 250, 300, 136, 4);
  if (o.hatchOpen) {
    g.fillStyle = lin(g, 0, 250, 0, 386, ['#3d2a20', '#5a3e2c']);
    g.fill(hatch);
    // shelves and jars inside
    g.fillStyle = '#6e4e36';
    g.fillRect(160, 290, 280, 5);
    const jars = ['#e0483a', '#f2b632', '#6cbf3f', '#fff2dc', '#e07a32'];
    for (let i = 0; i < 9; i++) cel(g, rr(166 + i * 30, 272, 16, 18, 3), jars[i % 5], { lw: 1.2 });
    for (let i = 0; i < 4; i++) line(g, poly([[300 + i * 30, 300], [300 + i * 30, 330]], false), 2, '#c9d0d6');
  }
  line(g, hatch, 2);
  // counter flap
  cel(g, rr(140, 382, 320, 16, 3), C.wood, { shade: C.woodSh, dx: 0, dy: -5 });
  // painted name on the panel below
  g.font = `bold 13px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  g.fillStyle = C.tealSh;
  g.textAlign = 'center';
  g.fillText('STEAMED  ·  GRILLED  ·  FRIED  ·  POURED', 300, 420);
  // wheels
  for (const wx of [170, 560]) {
    cel(g, ell(wx, 498, 50, 50), '#2b2630', { lw: 2 });
    g.fillStyle = C.tealSh;
    g.fill(new Path2D(`M${wx - 62} 498 A62 62 0 0 1 ${wx + 62} 498 Z`));
    line(g, new Path2D(`M${wx - 62} 498 A62 62 0 0 1 ${wx + 62} 498`), 1.75);
    cel(g, ell(wx, 498, 46, 46), '#2b2630', { lw: 1.75 });
    cel(g, ell(wx, 498, 22, 22), C.steel, { shade: C.steelSh, dx: -3, dy: -3 });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(wx + Math.cos(a) * 12, 498 + Math.sin(a) * 12, 2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // exhaust and roof vent
  cel(g, rr(410, 190, 22, 26, 3), C.steel, { shade: C.steelSh, dx: -3, dy: 0 });
}

export { bunting, stringLights, cloud, gull, lamp, pine, tree, sea, ground, building };
