import { DAYS, DISHES, type DishId, type Upgrades } from './data';
import type { StationState } from './logic';
import { drawComp, drawItem, steam } from './food';
import { C, COL_W, INK, SpriteCache, W, cel, curve, ell, lin, line, makeCanvas, poly, rad, rng, rr, steelPlate, txt, type Ctx } from './ink';

/** The inside of the truck: back wall, the steel counter and the appliances on it. */

export const WALL_Y = 276;
export const COUNTER_Y = 452;
export const FACE_Y = 470;
export const FOOT_Y = 580;

/** Chalk version of a food drawing: white, grainy, a little smudged. */
function chalkify(src: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const r = rng(seed);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    const dark = lum < 0.3;
    const v = dark ? 245 : 200 + lum * 50;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v * 0.97;
    d[i + 3] = d[i + 3] * (dark ? 0.95 : 0.35 + lum * 0.25) * (r() < 0.22 ? 0.3 : 1);
  }
  g.putImageData(img, 0, 0);
  return c;
}

function chalkItem(dish: DishId, size: number, seed: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(size * 1.6, size * 1.6);
  drawItem(g, DISHES[dish].item, size * 0.8, size * 0.85, size);
  return chalkify(c, seed);
}

/** Chalk lettering: the UI face with a dusty, broken fill. */
export function chalkText(g: Ctx, s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', color = '#f4f1e8'): void {
  g.save();
  g.font = `bold ${size}px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
  g.textAlign = align;
  g.fillStyle = color;
  g.globalAlpha = 0.85;
  g.fillText(s, x, y);
  g.globalAlpha = 0.35;
  g.fillText(s, x + 0.8, y + 0.6);
  g.restore();
}

export function chalkboard(g: Ctx, x: number, y: number, w: number, h: number, seed = 3): void {
  cel(g, rr(x - 6, y - 6, w + 12, h + 12, 4), C.wood, { shade: C.woodSh, dx: -3, dy: -3 });
  g.fillStyle = lin(g, x, y, x + w, y + h, ['#34463c', '#2a3a32']);
  g.fillRect(x, y, w, h);
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(240,240,230,${0.04 + r() * 0.06})`;
    g.beginPath();
    g.ellipse(x + r() * w, y + r() * h, 10 + r() * 30, 3 + r() * 6, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  line(g, rr(x, y, w, h, 1), 1.5);
}

/** Back wall of the kitchen for a day: tiles, the chalk menu, shelves, and the upgrades you own. */
export function paintWall(day: number, up: Upgrades): HTMLCanvasElement {
  const h = COUNTER_Y - WALL_Y;
  const [c, g] = makeCanvas(W, h);
  // cream tiles with warm grout
  g.fillStyle = '#f3e6cc';
  g.fillRect(0, 0, W, h);
  g.strokeStyle = 'rgba(150,110,70,0.25)';
  g.lineWidth = 1;
  for (let y = 0; y < h; y += 18) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
    for (let x = (y / 18) % 2 ? 0 : 18; x < W; x += 36) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 18);
      g.stroke();
    }
  }
  // soft shade under the window ledge
  g.fillStyle = lin(g, 0, 0, 0, 40, ['rgba(60,30,10,0.28)', 'rgba(60,30,10,0)']);
  g.fillRect(0, 0, W, 40);
  // grease splatter behind the grill and fryer
  const r = rng(day * 13);
  for (const gx of [COL_W * 1.5, COL_W * 6.5]) {
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(150,100,40,${0.08 + r() * 0.14})`;
      g.beginPath();
      g.ellipse(gx + (r() - 0.5) * 70, h - 30 - r() * 60, 2 + r() * 6, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  // chalk menu board across the top
  const menu = Object.keys(DAYS[day - 1].menu) as DishId[];
  const bx = 14, by = 10, bw = W - 28, bh = 54;
  chalkboard(g, bx, by, bw, bh, day);
  const cell = bw / menu.length;
  menu.forEach((id, i) => {
    const cx = bx + cell * i + cell / 2;
    const size = Math.min(30, cell * 0.36);
    const img = chalkItem(id, size, day * 31 + i);
    const iconX = cell >= 150 ? cx - cell / 2 + 8 : cx - img.width / 2;
    g.drawImage(img, iconX, by + (cell >= 150 ? 4 : 1));
    if (cell >= 150) {
      chalkText(g, DISHES[id].name, iconX + img.width + 2, by + 24, 13);
      chalkText(g, `$${DISHES[id].price}`, iconX + img.width + 2, by + 42, 13, 'left', '#ffe08a');
    } else {
      chalkText(g, DISHES[id].name, cx, by + bh - 5, 10, 'center');
      chalkText(g, `$${DISHES[id].price}`, cx + cell / 2 - 6, by + 14, 10, 'right', '#ffe08a');
    }
    if (i > 0) {
      g.strokeStyle = 'rgba(240,240,230,0.25)';
      g.setLineDash([3, 4]);
      g.beginPath();
      g.moveTo(bx + cell * i, by + 8);
      g.lineTo(bx + cell * i, by + bh - 8);
      g.stroke();
      g.setLineDash([]);
    }
  });
  // shelf with jars, the radio and the tip jar
  const sy = 104;
  cel(g, rr(10, sy, W - 20, 7, 2), C.wood, { shade: C.woodSh, dx: 0, dy: -3 });
  for (const bx2 of [40, W - 40]) line(g, poly([[bx2, sy + 7], [bx2 + 8, sy + 22]], false), 3, C.woodSh);
  const jars: [number, string][] = [[60, '#e0483a'], [84, '#6cbf3f'], [108, '#f2b632'], [470, '#fff2dc'], [494, '#b8cf4a']];
  for (const [jx, col] of jars) {
    cel(g, rr(jx - 9, sy - 26, 18, 26, 4), 'rgba(220,240,245,0.85)', { lw: 1.4 });
    g.fillStyle = col;
    g.fillRect(jx - 7, sy - 15, 14, 13);
    cel(g, rr(jx - 10, sy - 30, 20, 6, 2), '#c9d0d6', { lw: 1.3 });
    line(g, rr(jx - 9, sy - 26, 18, 26, 4), 1.4);
  }
  if ((up.music ?? 0) > 0) {
    cel(g, rr(200, sy - 30, 56, 30, 5), '#c86a3a', { shade: '#9a4c22', dx: -3, dy: -3 });
    cel(g, ell(216, sy - 15, 9, 9), '#3a2418', { lw: 1.2 });
    cel(g, rr(232, sy - 24, 18, 6, 2), '#fff2dc', { lw: 1 });
    line(g, poly([[246, sy - 30], [262, sy - 56]], false), 1.5);
    txt(g, '♪', 272, sy - 40, 14, C.text);
  }
  if ((up.jar ?? 0) > 0) {
    cel(g, rr(380, sy - 34, 34, 34, 8), 'rgba(220,240,245,0.75)', { lw: 1.5 });
    for (let k = 0; k < 6; k++) cel(g, ell(388 + (k % 3) * 9, sy - 6 - Math.floor(k / 3) * 6, 5, 2.5), C.gold, { lw: 0.9 });
    cel(g, rr(386, sy - 30, 22, 9, 1), '#fff', { lw: 1 });
    txt(g, 'TIPS', 397, sy - 23, 7, C.text);
  }
  // hanging utensils
  line(g, poly([[600, sy + 26], [900, sy + 26]], false), 2.5, '#8a949c');
  const tools = ['ladle', 'whisk', 'spatula', 'tongs', 'ladle'];
  tools.forEach((k, i) => {
    const ux = 630 + i * 60;
    line(g, poly([[ux, sy + 26], [ux, sy + 34]], false), 1.2);
    if (k === 'ladle') {
      cel(g, rr(ux - 2, sy + 34, 4, 38, 2), C.steel, { lw: 1.2 });
      cel(g, ell(ux, sy + 74, 9, 6, 0, 0, Math.PI), C.steel, { shade: C.steelSh, lw: 1.3 });
    } else if (k === 'whisk') {
      cel(g, rr(ux - 3, sy + 34, 6, 16, 2), '#b07a4a', { lw: 1.2 });
      for (let j = -2; j <= 2; j++) line(g, curve([[ux, sy + 50], [ux + j * 4, sy + 64], [ux, sy + 76]], false), 1, '#6a747c');
    } else if (k === 'spatula') {
      cel(g, rr(ux - 2, sy + 34, 4, 26, 2), '#3a2418', { lw: 1 });
      cel(g, rr(ux - 8, sy + 58, 16, 18, 2), C.steel, { shade: C.steelSh, lw: 1.3 });
    } else {
      line(g, poly([[ux - 4, sy + 34], [ux - 7, sy + 76]], false), 2.5, '#8a949c');
      line(g, poly([[ux + 4, sy + 34], [ux + 7, sy + 76]], false), 2.5, '#8a949c');
    }
  });
  // a postcard from yesterday's stop
  if (day > 1) {
    g.save();
    g.translate(300, sy + 50);
    g.rotate(-0.08);
    cel(g, rr(-26, -18, 52, 36, 2), '#fffaf0', { lw: 1.3 });
    g.fillStyle = '#8fd0e8';
    g.fillRect(-22, -14, 44, 20);
    g.fillStyle = '#3f8f2c';
    g.fillRect(-22, 0, 44, 6);
    txt(g, DAYS[day - 2].name, 0, 14, 6, C.text, { maxW: 46 });
    cel(g, ell(0, -20, 3, 3), C.tomato, { lw: 1 });
    g.restore();
  }
  return c;
}

/** Steel faces of every station column, the counter top and the floor strip. Static per day. */
export function paintCounter(stations: StationState[]): HTMLCanvasElement {
  const h = FOOT_Y - COUNTER_Y;
  const [c, g] = makeCanvas(W, h);
  // counter top
  g.drawImage(steelPlate(W, FACE_Y - COUNTER_Y, 2, '#d6dce1'), 0, 0);
  line(g, poly([[0, 0.5], [W, 0.5]], false), 1.75);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillRect(0, 2, W, 2);
  for (const st of stations) {
    const x = st.col * COL_W;
    const fy = FACE_Y - COUNTER_Y;
    g.drawImage(steelPlate(COL_W, h - fy, 10 + st.col), x, fy);
    line(g, poly([[x + COL_W - 0.5, fy], [x + COL_W - 0.5, h]], false), 1.5);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(x + 1, fy, 1.5, h - fy);
    // rivets
    for (const [rx, ry] of [[6, 6], [COL_W - 7, 6], [6, h - fy - 7], [COL_W - 7, h - fy - 7]]) {
      cel(g, ell(x + rx, fy + ry, 2, 2), '#e8ecef', { lw: 1 });
    }
    // name plate
    const label = st.def.name.toUpperCase();
    g.font = `bold 10px "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
    const lw = Math.min(COL_W - 16, g.measureText(label).width + 12);
    cel(g, rr(x + COL_W / 2 - lw / 2, fy + 7, lw, 15, 2), '#fff2dc', { shade: '#e6d2b0', dx: 0, dy: -2, lw: 1.3 });
    txt(g, label, x + COL_W / 2, fy + 18, 10, C.text, { maxW: lw - 6 });
  }
  line(g, poly([[0, FACE_Y - COUNTER_Y], [W, FACE_Y - COUNTER_Y]], false), 1.75);
  return c;
}

/** Round timer dial on a station face. `frac` 0..1 progress; state colours the bezel. */
export function dial(g: Ctx, x: number, y: number, r: number, frac: number, mode: 'idle' | 'cook' | 'ready' | 'warn' | 'burnt', t: number): void {
  cel(g, ell(x, y, r + 3, r + 3), '#8a949c', { shade: '#6a747c', dx: -2, dy: -2, lw: 1.5 });
  g.fillStyle = mode === 'burnt' ? '#3a2a22' : '#fffaf0';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (mode === 'cook') {
    g.fillStyle = '#f2b632';
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    g.closePath();
    g.fill();
  } else if (mode === 'ready' || mode === 'warn') {
    const flash = mode === 'warn' && (t * 6) % 1 < 0.5;
    g.fillStyle = mode === 'warn' ? (flash ? '#e0483a' : '#ff9f3a') : '#6cbf3f';
    g.beginPath();
    g.arc(x, y, r - 1, 0, Math.PI * 2);
    g.fill();
  }
  // tick marks
  g.strokeStyle = INK;
  g.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.stroke();
  }
  if (mode === 'cook' || mode === 'idle') {
    const a = -Math.PI / 2 + Math.PI * 2 * (mode === 'cook' ? frac : 0);
    line(g, poly([[x, y], [x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)]], false), 2);
  } else if (mode === 'ready') {
    line(g, poly([[x - r * 0.4, y], [x - r * 0.1, y + r * 0.35], [x + r * 0.45, y - r * 0.35]], false), 2.4, '#fffaf0');
  } else if (mode === 'warn') {
    txt(g, '!', x, y + r * 0.45, r * 1.3, '#fffaf0');
  } else {
    line(g, poly([[x - r * 0.4, y - r * 0.4], [x + r * 0.4, y + r * 0.4]], false), 2.4, '#e0483a');
    line(g, poly([[x + r * 0.4, y - r * 0.4], [x - r * 0.4, y + r * 0.4]], false), 2.4, '#e0483a');
  }
  cel(g, ell(x, y, 2.5, 2.5), INK, { lw: 0 });
  line(g, ell(x, y, r, r), 1.5);
}

function knob(g: Ctx, x: number, y: number, a: number): void {
  cel(g, ell(x, y, 6, 6), '#3a3a44', { shade: '#22222a', dx: -1.5, dy: -1.5, lw: 1.3 });
  line(g, poly([[x, y], [x + Math.cos(a) * 5, y + Math.sin(a) * 5]], false), 1.6, '#fffaf0');
}

/** Everything about one station that changes: the appliance on the counter, its contents and its dials. */
function drawStation(g: Ctx, st: StationState, active: boolean, t: number): void {
  const x = st.col * COL_W;
  const cx = x + COL_W / 2;
  const top = COUNTER_Y;
  if (st.locked) {
    // roller shutter with a padlock and the unlock day
    g.drawImage(steelPlate(COL_W - 8, FOOT_Y - FACE_Y - 30, 99, '#aab2b9'), x + 4, FACE_Y + 26);
    for (let k = 0; k < 7; k++) line(g, poly([[x + 4, FACE_Y + 30 + k * 11], [x + COL_W - 4, FACE_Y + 30 + k * 11]], false), 1, 'rgba(58,36,24,0.45)');
    line(g, rr(x + 4, FACE_Y + 26, COL_W - 8, FOOT_Y - FACE_Y - 30, 1), 1.5);
    padlock(g, cx, FACE_Y + 64, 1);
    cel(g, rr(cx - 26, top - 30, 52, 26, 3), '#fffaf0', { lw: 1.4 });
    txt(g, `Day ${st.def.unlock}`, cx, top - 12, 12, C.text);
    return;
  }
  const n = st.slots.length;
  const slotX = (i: number) => cx + (i - (n - 1) / 2) * (n === 1 ? 0 : n === 2 ? 34 : 26);
  const id = st.def.id;
  switch (id) {
    case 'steamer': {
      for (let i = 0; i < n; i++) {
        const sx = slotX(i);
        const s = n === 3 ? 0.62 : n === 2 ? 0.8 : 1;
        const slot = st.slots[i];
        const bw = 38 * s;
        const bh = 26 * s;
        // round bamboo basket seen from the side, rim on top
        const base = rr(sx - bw, top - bh, bw * 2, bh, [3, 3, 6, 6]);
        cel(g, base, lin(g, sx - bw, 0, sx + bw, 0, ['#e6c48c', '#d8b07a', '#b08650']), { shade: '#a07a44', dx: 4, dy: 0 });
        for (let k2 = 1; k2 < 4; k2++) line(g, poly([[sx - bw + 2, top - bh + k2 * (bh / 4)], [sx + bw - 2, top - bh + k2 * (bh / 4)]], false), 0.8, '#9a7444');
        for (let k2 = -2; k2 <= 2; k2++) line(g, poly([[sx + k2 * bw * 0.4, top - bh + 2], [sx + k2 * bw * 0.4, top - 2]], false), 0.6, 'rgba(120,80,40,0.45)');
        cel(g, rr(sx - bw - 2, top - bh - 4, bw * 2 + 4, 6, 3), '#c89a5e', { lw: 1.4 });
        if (slot?.state === 'cooking') {
          const lid = curve([[sx - bw - 3, top - bh - 2], [sx - bw * 0.6, top - bh - 18 * s], [sx + bw * 0.6, top - bh - 18 * s], [sx + bw + 3, top - bh - 2]], true);
          cel(g, lid, '#e0c08a', { shade: '#b89058', dx: -3, dy: -3 });
          for (let k2 = -1; k2 <= 1; k2++) line(g, poly([[sx + k2 * bw * 0.4, top - bh - 4], [sx + k2 * bw * 0.35, top - bh - 14 * s]], false), 0.7, '#9a7444');
          cel(g, ell(sx, top - bh - 18 * s, 5, 3), '#9a7444', { lw: 1.2 });
        } else if (slot?.state === 'ready') {
          drawComp(g, 'bun', sx, top - bh - 6 * s, 40 * s);
        }
      }
      break;
    }
    case 'grill': {
      const gw = COL_W - 12;
      // backsplash with a vent hood
      cel(g, rr(x + 4, top - 40, COL_W - 8, 28, 3), '#8a949c', { shade: '#6a747c', dx: -3, dy: 0 });
      for (let k2 = 0; k2 < 3; k2++) line(g, poly([[x + 16, top - 34 + k2 * 7], [x + COL_W - 16, top - 34 + k2 * 7]], false), 1.2, '#5a646c');
      g.fillStyle = 'rgba(120,80,30,0.45)';
      g.beginPath();
      g.ellipse(x + 30, top - 24, 9, 5, 0.3, 0, Math.PI * 2);
      g.ellipse(x + 62, top - 22, 5, 3, 0, 0, Math.PI * 2);
      g.fill();
      const plate = rr(x + 6, top - 14, gw, 14, 2);
      cel(g, plate, '#4a4a52', { shade: '#2e2e34', dx: 0, dy: -3 });
      // grease stains
      g.fillStyle = 'rgba(120,80,30,0.55)';
      g.beginPath();
      g.ellipse(x + 20, top - 6, 6, 2, 0, 0, Math.PI * 2);
      g.ellipse(x + 72, top - 4, 4, 1.5, 0, 0, Math.PI * 2);
      g.fill();
      for (let k = 0; k < 7; k++) line(g, poly([[x + 12 + k * 12, top - 11], [x + 12 + k * 12, top - 2]], false), 1, '#6a6a74');
      st.slots.forEach((slot, i) => {
        if (!slot) return;
        const sx = slotX(i);
        const cook = st.def.cookTime ?? 1;
        const k = slot.state === 'cooking' ? Math.min(1, slot.t / cook) : 1;
        const col = slot.state === 'burnt' ? '#241a16' : mixHex('#d98a7a', '#8c4a28', k);
        cel(g, ell(sx, top - 14, n === 3 ? 12 : 15, 6), col, { shade: slot.state === 'burnt' ? '#120c0a' : '#5e2d17', dx: 0, dy: -2 });
      });
      break;
    }
    case 'fryer': {
      const body = rr(x + 8, top - 28, COL_W - 16, 28, 3);
      g.save();
      g.clip(body);
      g.drawImage(steelPlate(COL_W - 16, 28, 41), x + 8, top - 28);
      g.restore();
      line(g, body, 1.75);
      g.fillStyle = lin(g, 0, top - 24, 0, top - 16, ['#f2c04a', '#c88a1a']);
      g.fillRect(x + 14, top - 24, COL_W - 28, 8);
      line(g, poly([[x + 14, top - 24], [x + COL_W - 14, top - 24]], false), 1.2);
      st.slots.forEach((slot, i) => {
        const sx = slotX(i);
        // the basket (the left one has a dent)
        const dent = i === 0 ? 3 : 0;
        const bp = poly([[sx - 14, top - 34], [sx + 14, top - 34], [sx + 12, top - 20], [sx + 2, top - 20 + dent], [sx - 12, top - 20]]);
        if (slot && slot.state !== 'cooking') {
          if (slot.state === 'ready') drawItem(g, { kind: 'fries', comps: [] }, sx, top - 40, 26);
          else {
            cel(g, rr(sx - 10, top - 46, 20, 12, 3), '#3a2a1a', { lw: 1.3 });
          }
        }
        g.strokeStyle = '#6a747c';
        g.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.moveTo(sx - 13 + k * 6.5, top - 34);
          g.lineTo(sx - 11 + k * 5.5, top - 20);
          g.stroke();
        }
        line(g, bp, 1.5);
        line(g, poly([[sx + 14, top - 34], [sx + 22, top - 46]], false), 2.5);
      });
      break;
    }
    case 'tap': {
      // tower with a lemon badge and a drip
      cel(g, rr(cx - 8, top - 64, 16, 64, 3), C.steel, { shade: C.steelSh, dx: -3, dy: 0 });
      cel(g, rr(cx - 34, top - 66, 68, 12, 4), C.steel, { shade: C.steelSh, dx: 0, dy: -3 });
      cel(g, ell(cx, top - 76, 9, 9), '#fff07a', { lw: 1.4 });
      txt(g, 'FIZZ', cx, top - 73, 6, C.text);
      cel(g, rr(cx - 40, top - 4, 80, 4, 1), '#8a949c', { lw: 1.2 });
      st.slots.forEach((slot, i) => {
        const sx = slotX(i);
        cel(g, rr(sx - 3, top - 56, 6, 10, 1), '#3a3a44', { lw: 1.2 });
        if (slot) {
          const cook = st.def.cookTime ?? 1;
          const f = slot.state === 'cooking' ? slot.t / cook : 1;
          g.globalAlpha = 0.5 + f * 0.5;
          drawItem(g, { kind: 'fizz', comps: [] }, sx, top - 18, 26);
          g.globalAlpha = 1;
        }
      });
      break;
    }
    case 'blender': {
      st.slots.forEach((slot, i) => {
        const sx = slotX(i);
        const s = n > 1 ? 0.85 : 1;
        cel(g, rr(sx - 16 * s, top - 16 * s, 32 * s, 16 * s, 3), '#3a3a44', { shade: '#22222a', dx: 0, dy: -3 });
        cel(g, ell(sx, top - 8 * s, 3, 3), slot?.state === 'cooking' ? '#6cbf3f' : '#e0483a', { lw: 1 });
        const jar = poly([[sx - 13 * s, top - 58 * s], [sx + 13 * s, top - 58 * s], [sx + 10 * s, top - 16 * s], [sx - 10 * s, top - 16 * s]]);
        g.fillStyle = 'rgba(220,240,245,0.6)';
        g.fill(jar);
        if (slot) {
          const cook = st.def.cookTime ?? 1;
          const f = slot.state === 'cooking' ? slot.t / cook : 1;
          g.save();
          g.clip(jar);
          g.fillStyle = '#ffa53a';
          const lvl = top - 16 * s - 40 * s * Math.min(1, 0.3 + f);
          g.fillRect(sx - 20, lvl, 40, 60);
          g.restore();
        }
        line(g, jar, 1.5);
        cel(g, rr(sx - 14 * s, top - 62 * s, 28 * s, 6, 2), '#3a3a44', { lw: 1.3 });
      });
      break;
    }
    case 'bin': {
      const body = poly([[cx - 22, top - 40], [cx + 22, top - 40], [cx + 18, top + 2], [cx - 18, top + 2]]);
      g.save();
      g.clip(body);
      g.drawImage(steelPlate(48, 44, 77, '#b4bcc3'), cx - 24, top - 41);
      g.restore();
      line(g, body, 1.75);
      for (let k = -1; k <= 1; k++) line(g, poly([[cx + k * 10, top - 34], [cx + k * 9, top - 4]], false), 1.2, '#7a848c');
      const open = st.flash > 0 ? 0.6 : 0;
      g.save();
      g.translate(cx - 24, top - 42);
      g.rotate(-open);
      cel(g, rr(0, -4, 48, 8, 3), '#9aa4ad', { shade: '#7a848c', dx: 0, dy: -2 });
      g.restore();
      break;
    }
    default: {
      // topping bowl set into the counter
      const comp = st.def.comp!;
      const bowl = ell(cx, top - 2, 36, 12, 0, 0, Math.PI);
      cel(g, rr(cx - 38, top - 8, 76, 8, 3), C.steel, { shade: C.steelSh, dx: 0, dy: -2 });
      const heap = curve([[cx - 32, top - 6], [cx - 20, top - 20], [cx, top - 24], [cx + 22, top - 18], [cx + 32, top - 6]], true);
      const heapCol: Record<string, [string, string]> = { greens: ['#6cbf3f', '#3f8f2c'], pickle: ['#b8cf4a', '#86a12c'], chili: ['#e23a2a', '#a8211a'], choco: ['#6b3b22', '#45220f'] };
      const [hc, hs] = heapCol[comp];
      cel(g, heap, hc, { shade: hs, dx: -3, dy: -4 });
      const r = rng(st.col * 7);
      for (let k = 0; k < 4; k++) drawComp(g, comp, cx - 18 + k * 12 + r() * 4, top - 14 - (k % 2) * 6, 14);
      line(g, bowl, 1.5);
      if (comp === 'choco') {
        cel(g, rr(cx + 20, top - 44, 12, 30, 4), '#6b3b22', { lw: 1.4 });
        cel(g, poly([[cx + 22, top - 44], [cx + 30, top - 44], [cx + 26, top - 52]]), '#fffaf0', { lw: 1.2 });
      }
    }
  }
  // the face: dials for cookers, an icon window for bowls
  const iy = FACE_Y + 62;
  if (st.def.kind === 'cook') {
    st.slots.forEach((slot, i) => {
      const rx = cx + (i - (n - 1) / 2) * (n === 1 ? 0 : n === 2 ? 38 : 27);
      const r = n === 3 ? 11 : 14;
      const cook = st.def.cookTime ?? 1;
      if (!slot) dial(g, rx, iy, r, 0, 'idle', t);
      else if (slot.state === 'cooking') dial(g, rx, iy, r, Math.min(1, slot.t / cook), 'cook', t);
      else if (slot.state === 'ready') {
        const burnIn = st.def.burnAfter !== undefined ? st.def.burnAfter - slot.t : Infinity;
        dial(g, rx, iy, r, 1, burnIn < 3 ? 'warn' : 'ready', t);
      } else dial(g, rx, iy, r, 1, 'burnt', t);
    });
    knob(g, cx - 30, FOOT_Y - 16, 0.6 + st.col);
    knob(g, cx + 30, FOOT_Y - 16, 2.1 + st.col);
    const icon = st.def.output!;
    g.save();
    g.globalAlpha = 0.9;
    if (icon === 'bun' || icon === 'patty') drawComp(g, icon, cx, FOOT_Y - 16, 16);
    else drawItem(g, { kind: icon, comps: [] }, cx, FOOT_Y - 18, 15);
    g.restore();
  } else if (st.def.kind === 'topping') {
    cel(g, rr(cx - 22, iy - 20, 44, 40, 6), '#fffaf0', { shade: '#e6dcc8', dx: 0, dy: -3, lw: 1.5 });
    drawComp(g, st.def.comp!, cx, iy, 26);
    txt(g, 'ADD', cx, FOOT_Y - 8, 9, '#5a646c');
  } else {
    cel(g, rr(cx - 22, iy - 14, 44, 28, 6), '#fffaf0', { lw: 1.5 });
    txt(g, 'TOSS', cx, iy + 5, 12, C.text);
  }
  if (st.flash > 0) {
    g.fillStyle = `rgba(255,250,220,${st.flash * 1.6})`;
    g.fillRect(x, COUNTER_Y, COL_W, FOOT_Y - COUNTER_Y);
  }
  if (active) {
    // a ticket-red marker under Juno's feet on the counter edge
    cel(g, poly([[cx - 10, FACE_Y + 1], [cx + 10, FACE_Y + 1], [cx, FACE_Y + 11]]), C.tomato, { lw: 1.4 });
    g.fillStyle = rad(g, cx, FACE_Y + 40, 10, 70, [[0, 'rgba(255,240,200,0.28)'], [1, 'rgba(255,240,200,0)']]);
    g.fillRect(x, FACE_Y, COL_W, FOOT_Y - FACE_Y);
  }
}

export function padlock(g: Ctx, x: number, y: number, s: number): void {
  const shackle = new Path2D();
  shackle.arc(x, y - 6 * s, 8 * s, Math.PI, 0);
  line(g, shackle, 5 * s + 3.5);
  line(g, shackle, 5 * s, '#b4bcc3');
  cel(g, rr(x - 12 * s, y - 6 * s, 24 * s, 20 * s, 3 * s), '#f2b632', { shade: '#c4861b', dx: -3 * s, dy: -3 * s });
  cel(g, ell(x, y + 2 * s, 2.5 * s, 2.5 * s), INK, { lw: 0 });
  g.fillStyle = INK;
  g.fillRect(x - s, y + 2 * s, 2 * s, 6 * s);
}

function mixHex(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

const slotXOf = (st: StationState, i: number) => {
  const n = st.slots.length;
  return st.col * COL_W + COL_W / 2 + (i - (n - 1) / 2) * (n === 1 ? 0 : n === 2 ? 34 : 26);
};

/** Moving bits drawn live over the cached appliance: steam, sizzle, bubbles, the pour and the drip. */
function stationFx(g: Ctx, st: StationState, t: number, emitSmoke: (x: number, y: number) => void): void {
  if (st.locked) return;
  const top = COUNTER_Y;
  const n = st.slots.length;
  st.slots.forEach((slot, i) => {
    const sx = slotXOf(st, i);
    switch (st.def.id) {
      case 'steamer': {
        const s = n === 3 ? 0.62 : n === 2 ? 0.8 : 1;
        if (slot?.state === 'cooking') steam(g, sx - 6, top - 26 * s - 20 * s, 26, t + i);
        else if (slot?.state === 'ready') steam(g, sx + 4, top - 26 * s - 14 * s, 16, t + i, 0.5);
        break;
      }
      case 'grill':
        if (slot?.state === 'cooking' && (t * 5 + i) % 1 < 0.5) {
          g.fillStyle = 'rgba(255,200,120,0.85)';
          g.fillRect(sx - 8 + ((t * 40) % 16), top - 24, 2, 2);
        }
        if (slot?.state === 'burnt' && (t * 3 + i) % 1 < 0.1) emitSmoke(sx, top - 20);
        break;
      case 'fryer':
        if (slot?.state === 'burnt' && (t * 3 + i) % 1 < 0.1) emitSmoke(sx, top - 50);
        if (slot?.state === 'cooking') {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          for (let k = 0; k < 3; k++) {
            g.beginPath();
            g.arc(sx - 8 + ((k * 7 + t * 30) % 18), top - 22 - ((t * 20 + k * 5) % 6), 1.5, 0, Math.PI * 2);
            g.fill();
          }
        }
        break;
      case 'tap':
        if (slot?.state === 'cooking') {
          g.fillStyle = '#ffe05a';
          g.fillRect(sx - 1.5, top - 46, 3, 14);
        } else if (!slot) {
          g.fillStyle = 'rgba(255,224,90,0.9)';
          g.beginPath();
          g.ellipse(sx, top - 44 + ((t * 0.7 + i * 0.4) % 1) * 40, 1.8, 2.6, 0, 0, Math.PI * 2);
          g.fill();
        }
        break;
      case 'blender':
        if (slot?.state === 'cooking' && (t * 8) % 1 < 0.5) {
          g.fillStyle = 'rgba(255,255,255,0.7)';
          g.fillRect(sx - 6, top - 46, 12, 2);
        }
        break;
    }
  });
}

const stationSprites = new SpriteCache(80);
const ST_TOP = COUNTER_Y - 92;

/** The station drawn from a cached raster keyed by everything that changes its look, plus live effects. */
export function drawStationCached(g: Ctx, st: StationState, active: boolean, t: number, emitSmoke: (x: number, y: number) => void): void {
  const slots = st.slots.map((s) => {
    if (!s) return '-';
    if (s.state === 'cooking') return `c${Math.floor((s.t / (st.def.cookTime ?? 1)) * 24)}`;
    if (s.state === 'ready') {
      const burnIn = st.def.burnAfter !== undefined ? st.def.burnAfter - s.t : Infinity;
      return burnIn < 3 ? `w${(t * 6) % 1 < 0.5 ? 1 : 0}` : 'r';
    }
    return 'b';
  }).join(',');
  const key = `${st.col}|${st.def.id}|${st.locked}|${active}|${slots}|${Math.ceil(st.flash * 12)}`;
  const img = stationSprites.get(key, COL_W, FOOT_Y - ST_TOP, (c) => {
    c.translate(-st.col * COL_W, -ST_TOP);
    drawStation(c, st, active, t);
  });
  g.drawImage(img, st.col * COL_W, ST_TOP);
  stationFx(g, st, t, emitSmoke);
}
