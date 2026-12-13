/**
 * Cached layers for the studio splash, the title diorama, the hearth path (level select) and
 * the blue paper desk under each level sheet.
 */
import { drawHearth, feltTree, paperFire, paperFox } from './art';
import { drawCutNumber, drawCutWord, wordWidth } from './glyphs';
import { cutOutline, cutRect, grain, INK, paperPiece, pencil, pencilText, rng, snowflake, stitch, tack, tape, UI_FONT, wash, type Ctx, type Pt } from './paper';

const W = 960;
const H = 600;

function skyWash(c: Ctx, seed: number, bands = 3, depth = 230, strength = 1): void {
  const q = rng(seed);
  c.fillStyle = INK.paper;
  c.fillRect(0, 0, W, H);
  for (let band = 0; band < bands; band++) {
    const p = new Path2D();
    p.moveTo(-20, -20 + band * 30);
    p.lineTo(W + 20, -20 + band * 30);
    const bottom = depth * (0.55 + band * 0.32) + q() * 30;
    for (let x = W + 20; x >= -20; x -= 30) p.lineTo(x, bottom + Math.sin(x * 0.01 + band * 1.7 + seed) * 26 + (q() - 0.5) * 12);
    p.closePath();
    wash(c, p, band === 0 ? INK.washDeep : INK.wash, seed + band, (band === 0 ? 0.24 : 0.17) * strength);
  }
  for (let i = 0; i < 6; i++) {
    const x = q() * W;
    const y = 30 + q() * depth * 0.6;
    const g = c.createRadialGradient(x, y, 0, x, y, 50 + q() * 60);
    g.addColorStop(0, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - 120, y - 120, 240, 240);
  }
}

function hill(base: number, amp: number, seed: number): Pt[] {
  const q = rng(seed);
  const pts: Pt[] = [];
  const f1 = 0.004 + q() * 0.003;
  const p1 = q() * 6;
  for (let x = -20; x <= W + 20; x += 16) pts.push([x, base - Math.sin(x * f1 + p1) * amp - Math.sin(x * 0.013 + p1 * 2) * amp * 0.3 + (q() - 0.5) * 1.4]);
  return [...pts, [W + 20, H + 20], [-20, H + 20]];
}

function hillY(pts: Pt[], x: number): number {
  const i = Math.max(0, Math.min(pts.length - 3, Math.round((x + 20) / 16)));
  return pts[i][1];
}

// ------------------------------------------------------------ splash

export function paintSplash(c: Ctx): void {
  c.fillStyle = INK.paper;
  c.fillRect(0, 0, W, H);
  grain(c, 0, 0, W, H, 0.6);
  const card: Pt[] = cutOutline([[318, 206], [652, 200], [656, 384], [314, 390]], 3, 1.2, 20);
  paperPiece(c, card, '#fbf8ef', { grain: 1, shadow: 1.4 });
  stitch(c, [[330, 218], [640, 213], [643, 372], [327, 377]], INK.wool, true, [5, 4], 1.4);
  c.save();
  c.translate(372, 312);
  c.rotate(0.12);
  const stick: Pt[] = cutRect(9, 74, 4, 0.5).map(([x, y]) => [x, y + 18] as Pt);
  paperPiece(c, stick, '#d9b98a', { grain: 1, shadow: 0.8 });
  paperPiece(c, cutOutline([[-7, -24], [7, -24], [8, -14], [-8, -14]], 5, 0.4, 6), '#8f2a14', { shadow: 0.4 });
  paperFire(c, 0, -26, 9, 30, 2, 17, true);
  c.restore();
  c.fillStyle = '#4a3222';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.font = `bold 38px ${UI_FONT}`;
  c.fillText('tack & tinder', 404, 278);
  c.font = `bold 15px ${UI_FONT}`;
  c.fillStyle = '#6a6055';
  c.fillText('paper games for small hands', 408, 318);
  pencilText(c, 'presents...', 560, 350, 14, -0.04, 'left');
  tack(c, 482, 214, 6);
}

// ------------------------------------------------------------ title

export function paintTitle(c: Ctx): void {
  skyWash(c, 21, 3, 250, 2);
  const q = rng(33);
  for (const [x, y, r] of [[60, 200, 10], [262, 168, 11], [900, 220, 12], [612, 196, 8]] as const) {
    snowflake(c, x, y, r, q() * 3);
  }
  const moon: Pt[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    moon.push([800 + Math.cos(a) * 44, 96 + Math.sin(a) * 44]);
  }
  paperPiece(c, cutOutline(moon, 8, 1, 10), '#f7f0d8', { grain: 1, shadow: 1 });
  stitch(c, moon.map(([x, y]) => [800 + (x - 800) * 0.86, 96 + (y - 96) * 0.86] as Pt), '#d6c79a', true, [3, 3], 1);
  wash(c, (() => { const p = new Path2D(); p.arc(786, 86, 10, 0, Math.PI * 2); p.arc(812, 112, 6, 0, Math.PI * 2); return p; })(), '#c9bd96', 4, 0.5);
  tack(c, 800, 58, 5);
  for (const [x, len, r] of [[150, 120, 20], [700, 190, 14]] as const) {
    c.strokeStyle = 'rgba(90,90,100,0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 2, len - r);
    c.stroke();
    snowflake(c, x + 2, len, r, x);
  }
  const back = hill(452, 30, 5);
  paperPiece(c, back, '#b2c6d6', { grain: 1, shadow: 0.9 });
  feltTree(c, 150, hillY(back, 150) + 70, 96, 4, 1);
  feltTree(c, 228, hillY(back, 228) + 84, 130, 8, 0);
  feltTree(c, 662, hillY(back, 662) + 60, 86, 12, 1);
  paperFox(c, 246, hillY(back, 246) + 44, 1.05, false);
  feltTree(c, 930, hillY(back, 930) + 92, 168, 15, 0);
  const front = hill(540, 12, 9);
  paperPiece(c, front, '#fbfaf6', { grain: 0.7, shadow: 1.3 });
  for (let i = 0; i < 8; i++) {
    const px = 560 + i * 26;
    const py = hillY(front, px) + 22 + (i % 2) * 7;
    c.fillStyle = 'rgba(120,140,160,0.24)';
    c.beginPath();
    c.ellipse(px, py, 4.5, 2.4, 0.15, 0, Math.PI * 2);
    c.fill();
  }

  // the bent twig the ember hangs from, pinned to the sky
  const twig: Pt[] = [[318, 266], [380, 254], [452, 258], [500, 248], [566, 246], [628, 236], [660, 240], [628, 244], [566, 254], [500, 257], [452, 266], [380, 262]];
  paperPiece(c, cutOutline(twig, 71, 0.8, 12), INK.bark, { grain: 1, shadow: 1.2, edge: 'rgba(255,220,180,0.3)' });
  paperPiece(c, cutOutline([[520, 250], [548, 222], [553, 226], [528, 252]], 72, 0.5, 8), INK.barkDark, { grain: 1, shadow: 0.8 });
  paperPiece(c, cutOutline([[392, 254], [404, 250], [436, 252], [446, 256], [412, 257]], 73, 0.6, 8), '#ffffff', { grain: 0.4, shadow: 0.5 });
  paperPiece(c, cutOutline([[580, 242], [604, 238], [620, 239], [596, 244]], 74, 0.6, 8), '#ffffff', { grain: 0.4, shadow: 0.5 });
  tack(c, 330, 263, 6.5);
  tack(c, 644, 240, 6.5);

  // title: EMBER in warm card over ERRAND in blue card, pinned
  const ember = 'EMBER';
  const errand = 'ERRAND';
  const s1 = 104;
  const s2 = 78;
  const w1 = wordWidth(ember, s1, -3);
  const w2 = wordWidth(errand, s2, -2);
  c.save();
  c.translate(480, 0);
  c.rotate(0.035);
  drawCutWord(c, errand, -w2 / 2 + 34, 140, s2, { face: '#86aecb', back: '#3e5d78', offset: 3, track: -2, seed: 12, tilt: 0.07, hop: 5 });
  c.restore();
  c.save();
  c.translate(480, 0);
  c.rotate(-0.045);
  const g = (h: number) => {
    const gr = c.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, '#ffa04a');
    gr.addColorStop(1, '#f2711f');
    return gr;
  };
  const centres = drawCutWord(c, ember, -w1 / 2 - 22, 30, s1, { face: g, back: '#8f2a14', offset: 3.5, track: -3, seed: 4, tilt: 0.08, hop: 6 });
  c.restore();
  const pinA = centres[0];
  const pinB = centres[3];
  tack(c, 480 + pinA.x + 2, 52 + pinA.x * -0.045, 6);
  tack(c, 480 + pinB.x - 4, 44 + pinB.x * -0.045, 6);
  tack(c, 480 + 34 + w2 / 2 - 30, 160 + (w2 / 2) * 0.035, 5.5);

  pencilText(c, 'tack & tinder  ·  2010', 18, 586, 13, 0, 'left');
  grain(c, 0, 0, W, H, 0.35);
}

/** The two wool cords on the title, from their knots on the twig to the ember. */
export function titleCords(ex: number, ey: number): Array<Array<{ x: number; y: number }>> {
  const ends: Array<[number, number, number]> = [
    [414, 260, -30],
    [566, 252, 28],
  ];
  return ends.map(([ax, ay, dx]) => {
    const bx = ex + dx;
    const by = ey - 34;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t + Math.sin(t * Math.PI) * 4 });
    }
    return pts;
  });
}

// ------------------------------------------------------------ hearth path (level select)

export const PATH: Array<[number, number]> = (() => {
  const q = rng(77);
  const out: Array<[number, number]> = [];
  for (let i = 0; i < 25; i++) {
    const row = Math.floor(i / 5);
    const col = row % 2 ? 4 - (i % 5) : i % 5;
    const x = 168 + col * 156 + (q() - 0.5) * 22;
    const y = 146 + row * 80 + (col - 2) * (row % 2 ? -6 : 6) + (q() - 0.5) * 10;
    out.push([x, y]);
  }
  return out;
})();

function padlock(c: Ctx, x: number, y: number): void {
  c.save();
  c.strokeStyle = 'rgba(30,30,40,0.25)';
  c.lineWidth = 3.4;
  c.beginPath();
  c.arc(x + 1.2, y - 4 + 1.5, 6, Math.PI, 0);
  c.stroke();
  c.strokeStyle = '#8b96a0';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, y - 4, 6, Math.PI, 0);
  c.stroke();
  c.restore();
  paperPiece(c, cutOutline([[x - 9, y - 4], [x + 9, y - 4], [x + 9, y + 9], [x - 9, y + 9]], Math.round(x), 0.5, 6), INK.brass, { grain: 0.8, shadow: 0.8 });
  c.fillStyle = '#4a3222';
  c.beginPath();
  c.arc(x, y + 1.5, 2, 0, Math.PI * 2);
  c.fill();
  c.fillRect(x - 0.8, y + 2, 1.6, 4);
}

export function paintSelect(c: Ctx, unlocked: number, sparks: number[], totals: number[]): void {
  skyWash(c, 55, 2, 150, 1.6);
  const terraces = [hill(150, 14, 31), hill(232, 12, 32), hill(312, 14, 33), hill(392, 12, 34), hill(470, 14, 35)];
  terraces.forEach((t, i) => {
    paperPiece(c, t.map(([x, y]) => [x, y + 6] as Pt), i % 2 ? '#c4d3df' : '#b3c6d6', { grain: 1, shadow: 0.6 });
    paperPiece(c, t.map(([x, y]) => [x, y + 14] as Pt), i % 2 ? '#fbfaf6' : '#f6f4ee', { grain: 0.7, shadow: 1 });
  });
  feltTree(c, 40, 230, 90, 101, 1);
  feltTree(c, 924, 316, 100, 102, 1);
  feltTree(c, 52, 470, 110, 103, 0);
  feltTree(c, 912, 548, 120, 104, 0);
  paperFox(c, 70, 450, 0.8, false);

  const pts: Pt[] = [];
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, ay] = PATH[i];
    const [bx, by] = PATH[i + 1];
    const turn = Math.floor(i / 5) !== Math.floor((i + 1) / 5);
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const bend = turn ? Math.sin(t * Math.PI) * (Math.floor(i / 5) % 2 ? -60 : 60) : Math.sin(t * Math.PI) * 6;
      pts.push([ax + (bx - ax) * t + bend, ay + (by - ay) * t + 20]);
    }
  }
  pts.push([PATH[24][0], PATH[24][1] + 20]);
  c.save();
  c.setLineDash([2, 7]);
  pencil(c, pts, 5, 2.2, 'rgba(110,125,140,0.55)');
  c.restore();

  const header: Pt[] = cutOutline([[340, 12], [622, 8], [626, 64], [336, 68]], 91, 1, 18);
  paperPiece(c, header, '#fbf8ef', { grain: 1, shadow: 1.2 });
  c.font = `bold 30px ${UI_FONT}`;
  c.fillStyle = '#4a3222';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('The Hearth Path', 481, 33);
  let score = 0;
  for (const sp of sparks) if (typeof sp === 'number' && sp >= 0) score += 100 + sp * 50;
  pencilText(c, `score ${score}`, 481, 56, 13, 0, 'center');
  tape(c, 346, 16, 36, -0.7, 2, 14);
  tape(c, 618, 14, 36, 0.7, 3, 14);

  for (let i = 0; i < PATH.length; i++) {
    const [x, y] = PATH[i];
    const best = typeof sparks[i] === 'number' ? sparks[i] : -1;
    const locked = i >= unlocked;
    drawHearth(c, x, y, best >= 0 ? 1 : 0, 0, 0.42, locked);
    if (locked) padlock(c, x + 16, y + 4);
    drawCutNumber(c, i + 1, x - 34, y + 12, 22, locked ? { face: '#a9bac7', back: '#5f7586', offset: 1.5, seed: i + 3, tilt: 0.1, hop: 1 } : { face: INK.ember, back: '#8f2a14', offset: 1.5, seed: i + 3, tilt: 0.1, hop: 1 });
    if (best >= 0) {
      for (let k = 0; k < totals[i]; k++) {
        c.save();
        c.translate(x - 8 + k * 9, y + 26);
        if (k < best) paperFire(c, 0, 0, 3, 9, 0, 40 + k, false);
        else {
          c.strokeStyle = 'rgba(90,85,80,0.5)';
          c.lineWidth = 0.9;
          c.beginPath();
          c.arc(0, -2, 2.6, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }
    }
  }
  pencilText(c, 'arrows: walk  ·  space: light  ·  esc: title', 20, 586, 13, 0, 'left');
  grain(c, 0, 0, W, H, 0.3);
}

// ------------------------------------------------------------ desk under a level sheet

export function paintDesk(c: Ctx, seed: number): void {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#6f8fa8');
  g.addColorStop(1, '#5f7f97');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  grain(c, 0, 0, W, H, 1);
  const q = rng(seed + 400);
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(q() * W, 0);
  c.lineTo(q() * W, H);
  c.stroke();
  for (let i = 0; i < 3; i++) snowflake(c, 70 + q() * 860, 590 + q() * 6, 4 + q() * 3, q() * 3);
}
