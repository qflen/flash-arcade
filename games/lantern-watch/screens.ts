/** Big painted screens: the title illustration, the parchment region map and the tower book. */
import { MAPS, TOWER_ORDER, TOWERS } from './data';
import { INK, blobPts, brushLine, chain, dabs, gradFill, ink, light, makeCanvas, mix, pathOf, rgba, rng, rough, speckle, wash, type Ctx, type Pt } from './paint';
import { PALETTES, cottage, drawEnemyShape, drawGreatLantern, drawTower, fence, flame, haystack, shadow, tree, well, type MapArt } from './render';
import { carve, carvedWidth, inkText, parchment } from './ui';

export const TW = 960;
export const TH = 600;

/** Where the title's live bits sit, so the scene can animate them over the cached painting. */
export interface TitleArt {
  canvas: HTMLCanvasElement;
  lantern: Pt;
  lamps: Pt[];
  windows: MapArt['windows'];
}

function villager(ctx: Ctx, x: number, y: number, s: number, seed: number, cloak: string, flip: number): Pt {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * flip, s);
  shadow(ctx, 3, 1, 10, 3, 0.35);
  const body: Pt[] = [[-7, 0], [-5, -18], [-3, -24], [4, -25], [6, -18], [8, 0], [1, 2]];
  gradFill(ctx, pathOf(rough(body, 0.6, seed, 4)), mix(cloak, '#ffffff', 0.15), mix(cloak, '#000000', 0.5), -7, -25, 8, 2);
  brushLine(ctx, rough(body, 0.6, seed, 4), 1.6, seed + 1);
  const hood = blobPts(0, -29, 5.5, 6, seed + 2, 0.08, 12);
  gradFill(ctx, pathOf(hood), mix(cloak, '#ffffff', 0.2), mix(cloak, '#000000', 0.4), -5, -35, 5, -23);
  brushLine(ctx, hood, 1.4, seed + 3);
  ctx.fillStyle = '#e8c8a0';
  ctx.beginPath();
  ctx.ellipse(2.5, -28.5, 2.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // arm and pole with a lantern
  ink(ctx, [[4, -18], [10, -20], [14, -28]], { w: 2.6, taper: 0.1, color: mix(cloak, '#000000', 0.3), seed: seed + 4 });
  ink(ctx, [[13, -18], [16, -42]], { w: 1.8, taper: 0.05, color: '#4a2e18', seed: seed + 5 });
  ink(ctx, [[16, -42], [22, -44]], { w: 1.4, taper: 0.05, color: '#2a1a10', seed: seed + 6 });
  const lp = pathOf([[19, -40], [25, -40], [26, -33], [24, -30], [20, -30], [18, -33]]);
  ctx.fillStyle = 'rgba(255,214,120,0.85)';
  ctx.fill(lp);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke(lp);
  ctx.restore();
  return [x + 22 * s * flip, y - 35 * s];
}

export function paintTitle(): TitleArt {
  const c = makeCanvas(TW, TH);
  const ctx = c.getContext('2d')!;
  const R = rng(1911);
  const windows: MapArt['windows'] = [];
  const pal = PALETTES[0];

  // dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, 230);
  sky.addColorStop(0, '#2a2850');
  sky.addColorStop(0.45, '#4e3e6e');
  sky.addColorStop(0.8, '#a8607a');
  sky.addColorStop(1, '#e09a6a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TW, 240);
  for (let i = 0; i < 14; i++) wash(ctx, R() * TW, 60 + R() * 120, 90 + R() * 140, 8 + R() * 12, R() < 0.5 ? '#6a4a7a' : '#f0a888', 0.25, 30 + i, 5);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba('#fff4e0', 0.3 + R() * 0.6);
    ctx.fillRect(R() * TW, R() * 90, 1.3, 1.3);
  }
  // distant hills and woods, layered
  const hills = (base: number, amp: number, col1: string, col2: string, seed: number, bumps: boolean) => {
    const pts: Pt[] = [[-10, TH]];
    const r = rng(seed);
    for (let x = -10; x <= TW + 10; x += 24) {
      const y = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2) * amp * 0.4 - (bumps ? r() * 6 : 0);
      pts.push([x, y]);
    }
    pts.push([TW + 10, TH]);
    gradFill(ctx, pathOf(pts), col1, col2, 0, base - amp, 0, base + 80);
    if (bumps) {
      for (let x = 0; x < TW; x += 9 + r() * 8) {
        const y = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2) * amp * 0.4;
        ctx.fillStyle = col1;
        ctx.beginPath();
        ctx.ellipse(x, y - 2, 6 + r() * 5, 7 + r() * 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ink(ctx, pts.slice(1, -1), { w: 1.6, taper: 0.02, color: rgba('#1e1430', 0.6), seed });
  };
  hills(176, 18, '#6a5a86', '#4a3e6a', 3, false);
  hills(204, 16, '#4a4e70', '#2e3450', 7, true);
  // a far-off watchtower on the ridge
  {
    const tx = 850;
    const ty = 168;
    ctx.fillStyle = '#3a3456';
    ctx.fillRect(tx - 5, ty - 30, 10, 34);
    ctx.beginPath();
    ctx.moveTo(tx - 9, ty - 30);
    ctx.lineTo(tx, ty - 44);
    ctx.lineTo(tx + 8, ty - 29);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,207,90,0.9)';
    ctx.fillRect(tx - 1.5, ty - 24, 3, 4);
  }

  // the village ground seen from above the rooftops
  const ground: Pt[] = [[-10, 236], [200, 222], [480, 230], [760, 220], [TW + 10, 232], [TW + 10, TH + 10], [-10, TH + 10]];
  gradFill(ctx, pathOf(ground), '#4e6a44', '#3a5236', 0, 220, 0, TH);
  for (let i = 0; i < 18; i++) wash(ctx, R() * TW, 250 + R() * 340, 60 + R() * 90, 20 + R() * 40, R() < 0.5 ? pal.hi : pal.lo, 0.25, 60 + i, 12);
  ctx.lineCap = 'round';
  for (let i = 0; i < 1600; i++) {
    const x = R() * TW;
    const y = 236 + R() * (TH - 236);
    ctx.strokeStyle = R() < 0.5 ? pal.tuft : pal.lo;
    ctx.globalAlpha = 0.25 + R() * 0.3;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (R() - 0.5) * 3, y - 3 - R() * 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // roads: one from the woods (lower left) and one up toward the hills, meeting at the square
  const road = (pts: Pt[], w: number, seed: number) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.5;
    ink(ctx, pts, { w: w + 8, taper: 0.02, wob: 3, vary: 0.15, color: '#4a3a2a', seed });
    ctx.globalAlpha = 1;
    ink(ctx, pts, { w: w + 2, taper: 0.02, wob: 2, vary: 0.1, color: '#5a4836', seed: seed + 1 });
    ink(ctx, pts, { w, taper: 0.02, wob: 2, vary: 0.1, color: '#8a7458', seed: seed + 2 });
    ctx.globalAlpha = 0.45;
    ink(ctx, pts, { w: w * 0.35, taper: 0.1, wob: 2, vary: 0.3, color: '#b09870', seed: seed + 3 });
    ctx.restore();
  };
  road([[-20, 600], [90, 560], [220, 520], [360, 486], [480, 470]], 44, 81);
  road([[480, 470], [520, 400], [500, 330], [540, 268], [600, 236]], 30, 85);
  road([[480, 470], [640, 480], [800, 460], [980, 470]], 34, 89);

  // the square
  const sq = blobPts(480, 470, 132, 62, 90, 0.05, 30);
  gradFill(ctx, pathOf(sq), '#b0a084', '#6a5a46', 360, 410, 600, 530);
  ctx.save();
  ctx.clip(pathOf(sq));
  ctx.strokeStyle = 'rgba(50,36,24,0.45)';
  ctx.lineWidth = 1.2;
  for (let k = 1; k < 9; k++) {
    ctx.beginPath();
    ctx.ellipse(480, 470, k * 16, k * 7.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < Math.PI * 2; a += 0.22) {
    ctx.beginPath();
    ctx.moveTo(480 + Math.cos(a) * 16, 470 + Math.sin(a) * 7.6);
    ctx.lineTo(480 + Math.cos(a) * 140, 470 + Math.sin(a) * 66);
    ctx.stroke();
  }
  ctx.restore();
  brushLine(ctx, sq, 2.4, 91);

  // garden plots, hedges and fences between the houses
  for (const [gx, gy, gw, gh, sd] of [[60, 300, 70, 30, 1], [330, 320, 60, 26, 2], [600, 330, 70, 28, 3], [800, 310, 60, 24, 4], [180, 430, 70, 30, 5]] as [number, number, number, number, number][]) {
    const plot = rough([[gx, gy], [gx + gw, gy - 4], [gx + gw + 6, gy + gh], [gx + 4, gy + gh + 3]], 1.5, sd, 8);
    gradFill(ctx, pathOf(plot), '#6a5236', '#4a3826', gx, gy, gx, gy + gh);
    ctx.save();
    ctx.clip(pathOf(plot));
    ctx.strokeStyle = 'rgba(30,20,10,0.5)';
    ctx.lineWidth = 1.2;
    for (let k = 4; k < gh; k += 6) {
      ctx.beginPath();
      ctx.moveTo(gx - 4, gy + k);
      ctx.lineTo(gx + gw + 8, gy + k - 4);
      ctx.stroke();
    }
    const rr = rng(sd + 40);
    for (let k = 0; k < gw / 3; k++) {
      ctx.fillStyle = rr() < 0.6 ? '#6a8a3a' : '#9ab04a';
      ctx.beginPath();
      ctx.arc(gx + rr() * gw, gy + 4 + Math.floor(rr() * (gh / 6)) * 6, 2 + rr() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    brushLine(ctx, plot, 1.6, sd + 9);
    fence(ctx, gx - 2, gy + gh + 8, gx + gw + 8, gy + gh + 4, sd + 50);
  }
  for (const [tx, ty, tr] of [[36, 262, 24], [436, 236, 18], [560, 240, 16], [930, 252, 26], [330, 380, 18], [640, 386, 20], [880, 470, 26], [178, 228, 14], [760, 228, 15]] as [number, number, number][]) tree(ctx, tx, ty, tr, 5000 + tx, pal);
  for (let i = 0; i < 24; i++) {
    const bx = 40 + R() * 880;
    const by = 250 + R() * 260;
    if (Math.abs(bx - 480) < 160 && by > 380) continue;
    const bp = blobPts(bx, by, 8 + R() * 6, 5 + R() * 3, 6000 + i, 0.2, 12);
    gradFill(ctx, pathOf(bp), pal.hi, pal.lo, bx - 8, by - 6, bx + 8, by + 6);
    brushLine(ctx, bp, 1.4, 6100 + i);
  }

  // houses, back to front; their windows glow at runtime
  const houses: [number, number, number][] = [
    [60, 236, 0.9], [210, 232, 0.85], [470, 224, 0.75], [650, 228, 0.85], [880, 236, 0.95],
    [150, 262, 1.45], [262, 244, 1.3], [700, 246, 1.35], [812, 268, 1.5], [372, 266, 1.15], [604, 272, 1.2],
    [96, 360, 1.8], [250, 352, 1.7], [720, 360, 1.75], [868, 372, 1.85],
  ];
  houses.sort((a, b) => a[1] - b[1]);
  for (const [i, [hx, hy, s]] of houses.entries()) {
    const art: MapArt = { canvas: c, windows: [], cats: [], scarecrow: null };
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(s, s);
    cottage(ctx, art, 0, 0, 3000 + i * 7);
    ctx.restore();
    for (const w of art.windows) windows.push({ x: hx + w.x * s, y: hy + w.y * s, w: w.w * s, h: w.h * s, delay: w.delay });
  }
  ctx.save();
  ctx.translate(372, 446);
  ctx.scale(1.3, 1.3);
  well(ctx, 0, 0, 77);
  ctx.restore();
  ctx.save();
  ctx.translate(626, 440);
  ctx.scale(1.4, 1.4);
  haystack(ctx, 0, 0, 78);
  ctx.restore();
  // a few towers already guarding the edges of the square
  drawTower(ctx, 'bell', 1, 300, 470, 0);
  drawTower(ctx, 'sunstone', 2, 676, 500, 0);

  // the dark woods, lower left, where the Murk comes from
  const dark = { ...pal, lo: '#1e2a26', hi: '#3a4a3a' };
  for (const [tx, ty, tr] of [[20, 420, 40], [110, 452, 34], [-10, 520, 46], [60, 560, 40], [170, 590, 38], [210, 520, 26], [130, 610, 30], [-20, 620, 40]] as [number, number, number][]) tree(ctx, tx, ty, tr, 4000 + tx, dark);
  const shade = ctx.createRadialGradient(40, 560, 20, 40, 560, 300);
  shade.addColorStop(0, 'rgba(12,8,22,0.8)');
  shade.addColorStop(1, 'rgba(12,8,22,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 300, 400, 300);

  // the town wall across the front, right
  {
    const wy = 548;
    const wall = rough([[410, wy], [TW + 10, wy - 12], [TW + 10, TH + 10], [400, TH + 10]], 1.5, 95, 12);
    gradFill(ctx, pathOf(wall), '#8a8070', '#4a4238', 400, wy, 400, TH);
    ctx.save();
    ctx.clip(pathOf(wall));
    ctx.strokeStyle = 'rgba(30,22,16,0.7)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) {
      const y = wy + 6 + row * 14 - (row === 0 ? 0 : 0);
      ctx.beginPath();
      ctx.moveTo(400, y + 2);
      ctx.lineTo(TW + 10, y - 10);
      ctx.stroke();
      for (let x = 410 + (row % 2) * 16; x < TW; x += 30 + R() * 8) {
        const yy = y + 2 - ((x - 400) / 560) * 12;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + 1, yy + 14);
        ctx.stroke();
      }
    }
    dabs(ctx, null, [400, wy - 14, TW, TH], '#d8d0c0', 50, 96, 6, 1.4, 0.3, 0);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = R() < 0.5 ? '#4a6a3a' : '#2f4a2a';
      ctx.beginPath();
      ctx.ellipse(410 + R() * 540, wy - 4 + R() * 50, 2 + R() * 4, 1.4 + R() * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    const cap = rough([[404, wy - 4], [TW + 10, wy - 17], [TW + 10, wy - 9], [404, wy + 4]], 1, 97, 10);
    gradFill(ctx, pathOf(cap), '#b8ae9c', '#6a6258', 404, wy - 17, 404, wy + 4);
    brushLine(ctx, cap, 2.2, 98, true);
    brushLine(ctx, rough([[410, wy], [TW + 10, wy - 12]], 1, 99), 2.6, 99, false);
  }
  // dusk settles: darker toward the edges, the square stays readable
  {
    const vg = ctx.createRadialGradient(480, 420, 120, 480, 380, 620);
    vg.addColorStop(0, 'rgba(42,40,80,0)');
    vg.addColorStop(1, 'rgba(26,22,52,0.6)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 200, TW, TH - 200);
  }
  const lamps: Pt[] = [];
  lamps.push(villager(ctx, 520, 548, 1.5, 120, '#5a3a5a', 1));
  lamps.push(villager(ctx, 612, 542, 1.4, 130, '#3a4a6a', -1));

  // carved title hanging on chains under a lantern
  const big = 76;
  const small = 64;
  const w1 = carvedWidth('LANTERN', big, 6);
  const w2 = carvedWidth('WATCH', small, 6);
  const x1 = 480 - w1 / 2 - 4;
  const y1 = 56;
  const x2 = 480 - w2 / 2 + 14;
  const y2 = 152;
  // iron hanging bars behind the letters
  const bar = (x: number, y: number, w: number, tilt: number) => {
    ctx.save();
    ctx.translate(x + w / 2, y);
    ctx.rotate(tilt);
    ctx.fillStyle = INK;
    ctx.fillRect(-w / 2 - 12, -4, w + 24, 8);
    ctx.fillStyle = '#4a4440';
    ctx.fillRect(-w / 2 - 11, -2.6, w + 22, 3);
    for (const sx of [-w / 2 - 6, w / 2 + 6]) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(sx, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a8478';
      ctx.beginPath();
      ctx.arc(sx, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  // the little lantern at the top, from which both chains fall
  chain(ctx, 480 - 2, -4, 480 - 1, 20, 7);
  chain(ctx, 482, 30, x1 - 4, y1 + 6, 8);
  chain(ctx, 478, 30, x1 + w1 + 8, y1 + 2, 8);
  chain(ctx, x1 + 40, y1 + big + 4, x2 + 22, y2 + 2, 8);
  chain(ctx, x1 + w1 - 46, y1 + big, x2 + w2 - 18, y2 - 2, 8);
  {
    const lx = 480;
    const ly = 22;
    const cage = pathOf([[lx - 9, ly], [lx + 9, ly], [lx + 11, ly + 16], [lx + 6, ly + 22], [lx - 6, ly + 22], [lx - 11, ly + 16]]);
    ctx.fillStyle = 'rgba(255,207,90,0.85)';
    ctx.fill(cage);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke(cage);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx, ly + 22);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(lx - 12, ly + 1);
    ctx.lineTo(lx, ly - 7);
    ctx.lineTo(lx + 12, ly + 1);
    ctx.fill();
    lamps.push([lx, ly + 16]);
  }
  bar(x1, y1 + big * 0.5, w1, -0.02);
  bar(x2, y2 + small * 0.5, w2, 0.03);
  ctx.save();
  ctx.translate(480, y1 + big / 2);
  ctx.rotate(-0.02);
  ctx.translate(-480, -(y1 + big / 2));
  carve(ctx, 'LANTERN', x1, y1, big, { seed: 12, tilt: 5 });
  ctx.restore();
  ctx.save();
  ctx.translate(480, y2 + small / 2);
  ctx.rotate(0.035);
  ctx.translate(-480, -(y2 + small / 2));
  carve(ctx, 'WATCH', x2, y2, small, { seed: 19, tilt: 6 });
  ctx.restore();

  // the studio's mark, bottom left
  ctx.save();
  ctx.font = 'italic 12px Georgia, "DejaVu Serif", serif';
  ctx.fillStyle = 'rgba(232,213,168,0.7)';
  ctx.textAlign = 'left';
  ctx.fillText('a Tallowmere Games production', 14, 590);
  ctx.restore();

  return { canvas: c, lantern: [480, 470], lamps, windows };
}

/** The live layer of the title: the blazing Great Lantern, glowing windows, the creeping ink. */
export function drawTitleLive(ctx: Ctx, art: TitleArt, time: number): void {
  ctx.drawImage(art.canvas, 0, 0);
  const [lx, ly] = art.lantern;
  // ink tendrils creeping from the woods toward the square
  for (let i = 0; i < 5; i++) {
    const r = rng(500 + i);
    const reach = 0.55 + 0.25 * Math.sin(time * 0.4 + i * 1.3);
    const sx = 30 + r() * 120;
    const sy = 520 + r() * 70;
    const tx = sx + (300 - sx) * reach * (0.5 + r() * 0.5);
    const ty = sy + (480 - sy) * reach;
    const mid: Pt = [(sx + tx) / 2 + Math.sin(time * 0.8 + i) * 14, (sy + ty) / 2 - 20 + Math.cos(time * 0.6 + i) * 10];
    ink(ctx, [[sx, sy], mid, [tx, ty]], { w: 9 - i, taper: 0.7, wob: 4, vary: 0.5, seed: 520 + i, color: '#120d1e', step: 6 });
    ctx.fillStyle = 'rgba(232,226,255,0.8)';
    if (i % 2 === 0) {
      ctx.fillRect(tx - 3, ty - 2, 2, 1);
      ctx.fillRect(tx + 1, ty - 2.5, 2, 1);
    }
  }
  // a few of the Murk already on the road out of the woods
  const road: Pt[] = [[-20, 600], [90, 560], [220, 520], [330, 492]];
  for (let i = 0; i < 4; i++) {
    const t = ((time * 0.035 + i * 0.27) % 1);
    const seg = Math.min(road.length - 2, Math.floor(t * (road.length - 1)));
    const u = t * (road.length - 1) - seg;
    const x = road[seg][0] + (road[seg + 1][0] - road[seg][0]) * u;
    const y = road[seg][1] + (road[seg + 1][1] - road[seg][1]) * u + (i % 2 ? 8 : -6);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.7, 1.7);
    drawEnemyShape(ctx, (['smudge', 'skitter', 'hulk', 'blotch'] as const)[i], time * 6 + i, -0.35);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(lx, ly - 80);
  ctx.rotate(time * 0.05);
  for (let i = 0; i < 9; i++) {
    ctx.rotate((Math.PI * 2) / 9);
    const g = ctx.createLinearGradient(0, 0, 200, 0);
    g.addColorStop(0, 'rgba(255,207,90,0.22)');
    g.addColorStop(1, 'rgba(255,207,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(210, -16 - (i % 3) * 8);
    ctx.lineTo(210, 16 + (i % 2) * 8);
    ctx.fill();
  }
  ctx.restore();
  light(ctx, lx, ly - 70, 240 + Math.sin(time * 3) * 6, '#ffcf5a', 0.42);
  light(ctx, lx, ly - 70, 90, '#ffe9a8', 0.4);
  for (const [i, [x, y]] of art.lamps.entries()) light(ctx, x, y, 46 + Math.sin(time * 7 + i) * 3, '#ffcf5a', 0.6);
  for (const w of art.windows) light(ctx, w.x + w.w / 2, w.y + w.h / 2, 22, '#ffcf5a', 0.35);
  ctx.restore();
  for (const w of art.windows) {
    ctx.fillStyle = '#ffcf5a';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = 'rgba(255,240,200,0.8)';
    ctx.fillRect(w.x + 1, w.y + 1, w.w * 0.35, w.h * 0.4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
    ctx.beginPath();
    ctx.moveTo(w.x + w.w / 2, w.y);
    ctx.lineTo(w.x + w.w / 2, w.y + w.h);
    ctx.stroke();
  }
  drawGreatLantern(ctx, lx, ly, time, 1, 2.3);
  for (const [i, [x, y]] of art.lamps.entries()) flame(ctx, x, y + 3, 2.2, time, i * 3);
}

// ---------------------------------------------------------------- the region map

export const SPOTS: Pt[] = [
  [236, 368],
  [500, 238],
  [742, 384],
];

export function paintRegionMap(): HTMLCanvasElement {
  const c = makeCanvas(TW, TH);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(0, 0, TW, TH);
  ctx.fillStyle = woodBg(ctx);
  ctx.fillRect(0, 0, TW, TH);
  parchment(ctx, 22, 16, TW - 44, TH - 34, 71, { ruff: 5 });
  const R = rng(72);
  const pen = (pts: Pt[], w = 1.6, seed = 1, color = '#4a2e16') => ink(ctx, pts, { w, taper: 0.2, wob: 0.8, seed, color });
  // river
  const river: Pt[] = [[640, 20], [660, 120], [620, 220], [680, 320], [700, 400], [660, 500], [690, 584]];
  ctx.save();
  ctx.globalAlpha = 0.5;
  ink(ctx, river, { w: 18, taper: 0.1, wob: 4, vary: 0.4, seed: 3, color: '#6a8a9a' });
  ctx.restore();
  pen(river.map(([x, y]) => [x - 9, y] as Pt), 1.4, 4);
  pen(river.map(([x, y]) => [x + 9, y] as Pt), 1.4, 5);
  // hills
  for (let i = 0; i < 26; i++) {
    const x = 60 + R() * 840;
    const y = 50 + R() * 140;
    if (Math.abs(x - 500) < 90 && y > 150) continue;
    const w = 18 + R() * 24;
    pen([[x - w, y], [x - w * 0.3, y - w * 0.6], [x + w * 0.2, y - w * 0.5], [x + w, y]], 1.6, 10 + i);
    ctx.strokeStyle = 'rgba(74,46,22,0.5)';
    ctx.lineWidth = 0.8;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 3, y - w * 0.45 + k * 3);
      ctx.lineTo(x + k * 3 + 5, y - w * 0.3 + k * 4);
      ctx.stroke();
    }
  }
  // forests: clusters of little scribbled trees
  const forest = (fx: number, fy: number, n: number, seed: number, dark = false) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = fx + (r() - 0.5) * n * 7;
      const y = fy + (r() - 0.5) * n * 3.5;
      ctx.fillStyle = dark ? 'rgba(40,30,40,0.55)' : 'rgba(110,130,70,0.45)';
      ctx.beginPath();
      ctx.arc(x, y - 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark ? '#1e140f' : '#4a2e16';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, y - 6, 6, Math.PI * 0.8, Math.PI * 2.2);
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 4);
      ctx.stroke();
    }
  };
  forest(110, 230, 14, 31, true);
  forest(90, 470, 18, 32, true);
  forest(360, 130, 10, 33);
  forest(850, 230, 12, 34);
  forest(420, 520, 10, 35);
  forest(840, 520, 9, 36);
  // the inky wood at the west edge with its murk
  ctx.save();
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 6; i++) ink(ctx, [[30, 200 + i * 60], [70 + R() * 40, 220 + i * 60], [110 + R() * 30, 210 + i * 60 + R() * 20]], { w: 6, taper: 0.7, wob: 3, seed: 40 + i, color: '#120d1e' });
  ctx.restore();
  // dotted roads between the places
  const dots = (pts: Pt[], seed: number) => {
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = '#6a3a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i += 2) ctx.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
    ctx.restore();
    void seed;
  };
  dots([[40, 330], [140, 380], SPOTS[0]], 1);
  dots([SPOTS[0], [330, 250], SPOTS[1]], 2);
  dots([SPOTS[1], [640, 290], SPOTS[2]], 3);
  dots([SPOTS[2], [840, 420], [930, 400]], 4);
  // little vignettes at each place
  {
    const [x, y] = SPOTS[0];
    pen([[x - 40, y + 30], [x - 10, y + 26], [x + 20, y + 34], [x + 44, y + 28]], 1.4, 60);
    pen([[x - 30, y + 40], [x + 10, y + 36], [x + 40, y + 44]], 1.4, 61);
    ink(ctx, [[x - 26, y + 26], [x - 24, y - 4]], { w: 3, taper: 0.1, color: '#4a2e16', seed: 62 });
    for (let k = 0; k < 9; k++) pen([[x - 24 + (k - 4) * 4, y - 6], [x - 26 + (k - 4) * 6, y + 18 + (k % 3) * 3]], 1, 63 + k, '#5a6a30');
  }
  {
    const [x, y] = SPOTS[1];
    ctx.strokeStyle = '#4a2e16';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 34, 46, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y + 34, 28, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90,120,150,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y + 34, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  {
    const [x, y] = SPOTS[2];
    for (const dy of [-22, 30]) {
      pen([[x - 64, y + dy], [x - 44, y + dy - 8], [x - 24, y + dy]], 1.8, 70 + dy);
      pen([[x - 64, y + dy + 6], [x - 24, y + dy + 6]], 1.2, 72 + dy);
    }
  }
  // compass rose
  {
    const cx = 862;
    const cy = 92;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.12);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = i % 2 ? '#7a4a22' : '#e8d5a8';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(7, 0);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a2414';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    inkText(ctx, 'N', cx + 6, cy - 46, 16, '#3a2414', 'center', 'bold');
  }
  // cartouche
  inkText(ctx, 'The Lanternlands', 72, 70, 30, '#3a2414', 'left', 'bold', true);
  inkText(ctx, 'where to stand watch tonight?', 76, 94, 15, '#5a3a1a', 'left', 'normal', true);
  pen([[70, 104], [180, 101], [300, 106]], 1.6, 90);
  for (const [i, m] of MAPS.entries()) {
    const [x, y] = SPOTS[i];
    inkText(ctx, m.name, x + (i === 2 ? 30 : 2), y + (i === 1 ? -36 : 70), 19, '#3a2414', 'center', 'bold', true);
  }
  speckle(ctx, null, [20, 16, TW - 20, TH - 18], '#5a3a1a', 500, 77, 1.2, 0.18);
  return c;
}

function woodBg(ctx: Ctx): CanvasPattern {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2412';
  g.fillRect(0, 0, 256, 256);
  const r = rng(5);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = r() < 0.5 ? 'rgba(10,4,0,0.4)' : 'rgba(140,90,50,0.25)';
    g.lineWidth = 0.5 + r() * 1.5;
    g.beginPath();
    const y = r() * 256;
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + (r() - 0.5) * 8, 170, y + (r() - 0.5) * 8, 256, y);
    g.stroke();
  }
  return ctx.createPattern(c, 'repeat')!;
}

/** A wax seal mark: a tiny lantern pressed into the wax. */
export function sealMark(g: Ctx): void {
  g.strokeStyle = 'rgba(40,6,4,0.7)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-5, -6);
  g.lineTo(5, -6);
  g.lineTo(6, 5);
  g.lineTo(-6, 5);
  g.closePath();
  g.moveTo(-7, -6);
  g.lineTo(0, -11);
  g.lineTo(7, -6);
  g.moveTo(0, -2);
  g.quadraticCurveTo(-3, 2, 0, 4);
  g.quadraticCurveTo(3, 2, 0, -2);
  g.stroke();
}


// ---------------------------------------------------------------- the tower book

export const FLAVOUR: Record<string, string> = {
  wick: 'Burns brighter than it looks.',
  firefly: 'Ten thousand small grudges in one jar.',
  bell: 'One chime and the Murk forgets where it was going.',
  kite: 'Fly it high, drop it hot. Useless against moths.',
  prism: 'Light goes in. Trouble comes out, five ways.',
  sunstone: 'A splinter of noon, kept for emergencies.',
};

export function paintTowerBook(): HTMLCanvasElement {
  const c = makeCanvas(TW, TH);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = woodBg(ctx);
  ctx.fillRect(0, 0, TW, TH);
  parchment(ctx, 40, 24, TW / 2 - 44, TH - 92, 201, { ruff: 4 });
  parchment(ctx, TW / 2 + 4, 26, TW / 2 - 44, TH - 94, 202, { ruff: 4 });
  ctx.fillStyle = 'rgba(40,20,8,0.4)';
  ctx.fillRect(TW / 2 - 3, 30, 6, TH - 100);
  inkText(ctx, 'The Lamplighter\u2019s Book of Towers', 258, 62, 19, '#3a2414', 'center', 'bold', true);
  inkText(ctx, 'press 1-6 in the field to build', 700, 62, 15, '#5a3a1a', 'center', 'normal', true);
  TOWER_ORDER.forEach((kind, i) => {
    const def = TOWERS[kind];
    const col = i < 3 ? 0 : 1;
    const row = i % 3;
    const x = 56 + col * 440;
    const y = 96 + row * 150;
    for (let lv = 0; lv < 3; lv++) {
      ctx.save();
      ctx.translate(x + 24 + lv * 50, y + 100);
      const s = 0.78 + lv * 0.08;
      ctx.scale(s, s);
      drawTower(ctx, kind, lv, 0, 0, 0);
      ctx.restore();
    }
    inkText(ctx, def.key + '. ' + def.name, x + 170, y + 26, 18, '#3a2414', 'left', 'bold');
    const wrapAt = (text: string, font: string, maxW: number) => {
      ctx.font = font;
      const out: string[] = [];
      let line = '';
      for (const word of text.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (ctx.measureText(t).width > maxW && line) {
          out.push(line);
          line = word;
        } else line = t;
      }
      out.push(line);
      return out;
    };
    const fl = wrapAt(FLAVOUR[kind], 'italic 12px Georgia, "DejaVu Serif", serif', 220);
    fl.forEach((l, k) => inkText(ctx, l, x + 170, y + 46 + k * 14, 12, '#6a3a1a', 'left', 'normal', true));
    wrapAt(def.blurb, '12px Georgia, "DejaVu Serif", serif', 220).forEach((l, k) => inkText(ctx, l, x + 170, y + 52 + fl.length * 14 + k * 15, 12, '#3a2414'));
    inkText(ctx, 'Cost ' + def.levels[0].cost + ' · Range ' + def.levels[0].range + (def.hitsAir ? '' : ' · no fliers'), x + 170, y + 118, 12, '#5a3a1a', 'left', 'bold');
    ink(ctx, [[x, y + 130], [x + 200, y + 128], [x + 380, y + 131]], { w: 1, taper: 0.3, color: 'rgba(90,60,30,0.5)', seed: 300 + i });
  });
  return c;
}

