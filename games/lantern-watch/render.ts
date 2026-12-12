import { COLS, ENEMIES, MAP_H, MAP_W, ROWS, TILE, TOWERS, type EnemyKind, type TowerKind } from './data';
import type { Enemy, World } from './sim';

export type Ctx = CanvasRenderingContext2D;

/** Small deterministic PRNG so map decoration is stable between frames and reloads. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const glowCache = new Map<string, HTMLCanvasElement>();

/** Pre-rendered soft radial glow, drawn with 'lighter' compositing. */
export function glow(color: string, size = 128): HTMLCanvasElement {
  const key = color + size;
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color.replace(/[\d.]+\)$/, (m) => String(Number(m.slice(0, -1)) * 0.45) + ')'));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
}

export function drawGlow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(glow(color), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

/** Paints the static ground (grass, road, water, rocks) once per map. */
export function paintBackground(world: World): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = MAP_W;
  canvas.height = MAP_H;
  const ctx = canvas.getContext('2d')!;
  const { map, grid } = world;
  const rand = rng(world.mapIndex * 977 + 13);

  ctx.fillStyle = map.grass;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = map.grassDark;
        ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      }
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = rand() * MAP_W;
    const y = rand() * MAP_H;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(120,200,160,0.12)' : 'rgba(10,20,25,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - 3 - rand() * 3);
    ctx.stroke();
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c * TILE;
      const y = r * TILE;
      const v = grid[r][c];
      if (v === 2) {
        const g = ctx.createLinearGradient(x, y, x, y + TILE);
        g.addColorStop(0, '#123a57');
        g.addColorStop(1, '#0d2c45');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, TILE, TILE);
      }
    }
  }
  // soft shore edges
  ctx.strokeStyle = 'rgba(160,220,255,0.18)';
  ctx.lineWidth = 2;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 2) continue;
      const x = c * TILE;
      const y = r * TILE;
      const edge = (dc: number, dr: number) => {
        const v = grid[r + dr]?.[c + dc];
        return v !== undefined && v !== 2;
      };
      ctx.beginPath();
      if (edge(0, -1)) (ctx.moveTo(x, y + 1), ctx.lineTo(x + TILE, y + 1));
      if (edge(0, 1)) (ctx.moveTo(x, y + TILE - 1), ctx.lineTo(x + TILE, y + TILE - 1));
      if (edge(-1, 0)) (ctx.moveTo(x + 1, y), ctx.lineTo(x + 1, y + TILE));
      if (edge(1, 0)) (ctx.moveTo(x + TILE - 1, y), ctx.lineTo(x + TILE - 1, y + TILE));
      ctx.stroke();
    }
  }

  // road: a wide soft stroke along each lane, then cobbles on the path cells
  for (const lane of world.lanes) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'square';
    ctx.strokeStyle = '#3d3326';
    ctx.lineWidth = TILE + 2;
    ctx.beginPath();
    lane.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = '#5a4a36';
    ctx.lineWidth = TILE - 6;
    ctx.stroke();
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1 && grid[r][c] !== 4) continue;
      const bridge = map.water.some(([wc, wr]) => Math.abs(wc - c) + Math.abs(wr - r) === 1) && grid[r][c] === 1;
      for (let i = 0; i < 6; i++) {
        const x = c * TILE + 5 + rand() * (TILE - 10);
        const y = r * TILE + 5 + rand() * (TILE - 10);
        ctx.fillStyle = rand() < 0.5 ? 'rgba(120,100,72,0.6)' : 'rgba(40,30,20,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 3 + rand() * 3, 2 + rand() * 2, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (bridge) {
        const vertical = map.water.some(([wc, wr]) => wc === c && Math.abs(wr - r) === 1);
        ctx.fillStyle = '#6b4a2b';
        ctx.fillRect(c * TILE, r * TILE + 2, TILE, TILE - 4);
        ctx.strokeStyle = '#4a311b';
        ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          if (vertical) {
            ctx.moveTo(c * TILE + 2, r * TILE + 4 + k * 8);
            ctx.lineTo(c * TILE + TILE - 2, r * TILE + 4 + k * 8);
          } else {
            ctx.moveTo(c * TILE + 4 + k * 8, r * TILE + 2);
            ctx.lineTo(c * TILE + 4 + k * 8, r * TILE + TILE - 2);
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#8a643c';
        ctx.fillRect(c * TILE, r * TILE, TILE, 3);
        ctx.fillRect(c * TILE, r * TILE + TILE - 3, TILE, 3);
      }
    }
  }

  // rocks
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 3) continue;
      const cx = c * TILE + TILE / 2;
      const cy = r * TILE + TILE / 2 + 3;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 8, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d6470';
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy + 8);
      ctx.lineTo(cx - 12, cy - 6);
      ctx.lineTo(cx - 2, cy - 12);
      ctx.lineTo(cx + 10, cy - 8);
      ctx.lineTo(cx + 15, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7d8592';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 6);
      ctx.lineTo(cx - 2, cy - 12);
      ctx.lineTo(cx + 4, cy - 2);
      ctx.lineTo(cx - 8, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4e7a4a';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy - 7, 6, 3, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // little flowers on open grass
  for (let i = 0; i < 70; i++) {
    const c = Math.floor(rand() * COLS);
    const r = Math.floor(rand() * ROWS);
    if (grid[r][c] !== 0) continue;
    const x = c * TILE + 6 + rand() * (TILE - 12);
    const y = r * TILE + 6 + rand() * (TILE - 12);
    ctx.fillStyle = ['#e9a6ff', '#9fd0ff', '#ffe08a'][Math.floor(rand() * 3)];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // entry markers: dark ink pools where the Murk seeps in
  for (const lane of world.lanes) {
    const p = lane.points[0];
    const q = lane.points[1];
    const ex = Math.max(0, Math.min(MAP_W, p.x + (q.x > p.x ? 20 : q.x < p.x ? -20 : 0)));
    const ey = Math.max(0, Math.min(MAP_H, p.y + (q.y > p.y ? 20 : q.y < p.y ? -20 : 0)));
    const g = ctx.createRadialGradient(ex, ey, 2, ex, ey, 36);
    g.addColorStop(0, 'rgba(20,6,40,0.95)');
    g.addColorStop(1, 'rgba(20,6,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, 36, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

export function drawWater(ctx: Ctx, world: World, time: number): void {
  ctx.strokeStyle = 'rgba(170,220,255,0.16)';
  ctx.lineWidth = 1.5;
  for (const [c, r] of world.map.water) {
    if (world.grid[r]?.[c] !== 2) continue;
    const x = c * TILE;
    const y = r * TILE;
    for (let k = 0; k < 2; k++) {
      const yy = y + 12 + k * 16 + Math.sin(time * 1.5 + c * 1.7 + k) * 2;
      const xx = x + 8 + ((time * 6 + c * 13 + r * 7 + k * 11) % 16);
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.quadraticCurveTo(xx + 5, yy - 3, xx + 10, yy);
      ctx.stroke();
    }
  }
}

/** The Great Lantern the Murk wants to snuff out; brightness follows remaining lives. */
export function drawGreatLantern(ctx: Ctx, x: number, y: number, time: number, strength: number, scale = 1): void {
  const sway = Math.sin(time * 1.3) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, 0, -10, 70 + 20 * strength + Math.sin(time * 3) * 3, 'rgba(255,190,90,0.9)', 0.35 + 0.6 * strength);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(-3, -30, 6, 46);
  ctx.fillRect(-14, -32, 28, 4);
  ctx.rotate(sway);
  ctx.strokeStyle = '#2a1d12';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(0, -24);
  ctx.stroke();
  const lit = 0.35 + 0.65 * strength;
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, `rgba(200,70,40,${lit})`);
  body.addColorStop(0.5, `rgba(255,${150 + 80 * strength},${90 + 60 * strength},1)`);
  body.addColorStop(1, `rgba(200,70,40,${lit})`);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -8, 14, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,10,0.55)';
  ctx.lineWidth = 1;
  for (const k of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.ellipse(0, -8, Math.abs(k) === 8 ? 9 : 2, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a1d12';
  ctx.fillRect(-7, -26, 14, 4);
  ctx.fillRect(-7, 6, 14, 4);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-1, 10, 2, 6);
  ctx.restore();
}

const TOWER_GLOW: Record<TowerKind, string> = {
  wick: 'rgba(255,200,100,0.9)',
  firefly: 'rgba(200,255,120,0.9)',
  bell: 'rgba(140,215,255,0.9)',
  kite: 'rgba(255,120,70,0.9)',
  prism: 'rgba(230,150,255,0.9)',
  sunstone: 'rgba(255,240,160,0.9)',
};

export function towerGlowColor(kind: TowerKind): string {
  return TOWER_GLOW[kind];
}

function plinth(ctx: Ctx, level: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = level >= 2 ? '#8a7f9c' : level === 1 ? '#7a7f8c' : '#6b6f78';
  ctx.beginPath();
  ctx.ellipse(0, 9, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = level >= 2 ? '#b3a7c9' : level === 1 ? '#9aa0ad' : '#8a8f99';
  ctx.beginPath();
  ctx.ellipse(0, 7, 13, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i <= level; i++) {
    ctx.fillStyle = level >= 2 ? '#ffe28a' : '#f4f1e8';
    ctx.beginPath();
    ctx.arc(-6 + i * 6, 14, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws a tower centred at (x, y). Used on the map, in the shop and on the title screen. */
export function drawTower(ctx: Ctx, kind: TowerKind, level: number, x: number, y: number, time: number, aim = -Math.PI / 2, flash = 0): void {
  ctx.save();
  ctx.translate(x, y);
  plinth(ctx, level);
  const s = 1 + level * 0.08;
  switch (kind) {
    case 'wick': {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(-3 * s, -14 * s, 6 * s, 22 * s);
      ctx.fillStyle = '#8a643c';
      ctx.fillRect(-6 * s, -14 * s, 12 * s, 3);
      ctx.fillStyle = '#efe3c6';
      ctx.fillRect(-3, -22 * s, 6, 8 * s);
      const f = 1 + Math.sin(time * 18 + x) * 0.15 + flash * 3;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(0, -25 * s, 3.5 * f, 6 * f, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2c2';
      ctx.beginPath();
      ctx.ellipse(0, -24 * s, 1.6 * f, 3 * f, 0, 0, Math.PI * 2);
      ctx.fill();
      if (level >= 1) {
        ctx.strokeStyle = '#d9a441';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -24 * s, 8 + level * 2, Math.PI * 0.15, Math.PI * 0.85, true);
        ctx.stroke();
      }
      break;
    }
    case 'firefly': {
      ctx.fillStyle = 'rgba(180,230,210,0.28)';
      ctx.strokeStyle = 'rgba(210,255,235,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-9 * s, -18 * s, 18 * s, 24 * s, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8a643c';
      ctx.fillRect(-7 * s, -22 * s, 14 * s, 5);
      const n = 4 + level * 2;
      for (let i = 0; i < n; i++) {
        const a = time * (2 + (i % 3)) + i * 2.1;
        const fx = Math.cos(a) * 5 * s;
        const fy = -7 * s + Math.sin(a * 1.3) * 7 * s;
        ctx.fillStyle = i % 2 ? '#e8ff8a' : '#b6ff5a';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'bell': {
      ctx.fillStyle = '#4a3a5a';
      ctx.fillRect(-11 * s, -20 * s, 3, 26 * s);
      ctx.fillRect(8 * s, -20 * s, 3, 26 * s);
      ctx.fillStyle = '#2f5d7a';
      ctx.beginPath();
      ctx.moveTo(-16 * s, -18 * s);
      ctx.lineTo(0, -30 * s);
      ctx.lineTo(16 * s, -18 * s);
      ctx.closePath();
      ctx.fill();
      const swing = Math.sin(time * 6) * (0.08 + flash);
      ctx.save();
      ctx.translate(0, -18 * s);
      ctx.rotate(swing);
      const bell = ctx.createLinearGradient(-7, 0, 7, 0);
      bell.addColorStop(0, '#5fa8c8');
      bell.addColorStop(0.5, '#c8f0ff');
      bell.addColorStop(1, '#5fa8c8');
      ctx.fillStyle = bell;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.quadraticCurveTo(-7 * s, 6, -8 * s, 14 * s);
      ctx.lineTo(8 * s, 14 * s);
      ctx.quadraticCurveTo(7 * s, 6, 3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'kite': {
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(0, -12);
      ctx.lineTo(10, 6);
      ctx.stroke();
      ctx.save();
      ctx.translate(0, -14 * s);
      ctx.rotate(aim + Math.PI / 2);
      ctx.fillStyle = level >= 2 ? '#ff5a3a' : '#e8603c';
      ctx.beginPath();
      ctx.moveTo(0, -13 * s);
      ctx.lineTo(8 * s, 0);
      ctx.lineTo(0, 9 * s);
      ctx.lineTo(-8 * s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -13 * s);
      ctx.lineTo(0, 9 * s);
      ctx.moveTo(-8 * s, 0);
      ctx.lineTo(8 * s, 0);
      ctx.stroke();
      ctx.strokeStyle = '#ffb36b';
      ctx.beginPath();
      ctx.moveTo(0, 9 * s);
      ctx.quadraticCurveTo(4, 14, -2, 19);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'prism': {
      const spin = time * 0.8;
      ctx.fillStyle = '#3b2d4f';
      ctx.fillRect(-6, -2, 12, 8);
      const top = -30 * s;
      const pts = [0, 1, 2].map((i) => {
        const a = spin + (i * Math.PI * 2) / 3;
        return { x: Math.cos(a) * 11 * s, y: -4 + Math.sin(a) * 4 };
      });
      const colors = ['#c88cff', '#f0b8ff', '#9a5ad8'];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % 3];
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.lineTo(0, top);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(0, top + 4, 1.8 + flash * 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sunstone': {
      ctx.fillStyle = '#7a6a4f';
      ctx.beginPath();
      ctx.moveTo(-9 * s, 6);
      ctx.lineTo(-5 * s, -26 * s);
      ctx.lineTo(5 * s, -26 * s);
      ctx.lineTo(9 * s, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8946c';
      ctx.beginPath();
      ctx.moveTo(-9 * s, 6);
      ctx.lineTo(-5 * s, -26 * s);
      ctx.lineTo(0, -26 * s);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8c45a';
      ctx.fillRect(-7 * s, -8 * s, 14 * s, 3);
      const pulse = 1 + Math.sin(time * 2.5) * 0.08 + flash * 2;
      const orb = ctx.createRadialGradient(0, -32 * s, 1, 0, -32 * s, 8 * s * pulse);
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.5, '#fff0a0');
      orb.addColorStop(1, '#e0a030');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(0, -32 * s, 6.5 * s * pulse, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

const INK = '#1a0f2e';

function blob(ctx: Ctx, r: number, wobble: number, points = 9, amp = 0.12): void {
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 + Math.sin(wobble + i * 2.3) * amp);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 0.9;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function eyes(ctx: Ctx, angle: number, r: number, color: string, spread = 0.45, size = 2.2): void {
  for (const side of [-1, 1]) {
    const a = angle + side * spread;
    const ex = Math.cos(a) * r * 0.5;
    const ey = Math.sin(a) * r * 0.5 - r * 0.15;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(ex, ey, size, size * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws one enemy at the origin (caller translates). */
export function drawEnemyShape(ctx: Ctx, kind: EnemyKind, wobble: number, angle: number, hitFlash = 0): void {
  const def = ENEMIES[kind];
  const r = def.radius;
  const body = hitFlash > 0 ? '#e6dcff' : INK;
  if (!def.flying) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(1, r * 0.75, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  switch (kind) {
    case 'smudge':
    case 'droplet':
    case 'blotch': {
      ctx.fillStyle = kind === 'blotch' ? '#2b1640' : '#3b1f5c';
      blob(ctx, r + 2, wobble, 9, 0.14);
      ctx.fill();
      ctx.fillStyle = body;
      blob(ctx, r, wobble + 1, 9, 0.12);
      ctx.fill();
      if (kind === 'blotch') {
        ctx.fillStyle = '#5a3a86';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(Math.cos(i * 2.1 + wobble * 0.3) * r * 0.45, Math.sin(i * 2.1) * r * 0.45, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      eyes(ctx, angle, r, '#ffe066', 0.5, kind === 'droplet' ? 1.4 : 2);
      break;
    }
    case 'skitter': {
      ctx.strokeStyle = '#2b1640';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        for (const side of [-1, 1]) {
          const base = angle + side * (Math.PI / 2) + (i - 1) * 0.5 * side;
          const kick = Math.sin(wobble + i * 2 + (side > 0 ? 1 : 0)) * 0.3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(base + kick) * (r + 6), Math.sin(base + kick) * (r + 6));
          ctx.stroke();
        }
      }
      ctx.fillStyle = body;
      blob(ctx, r, wobble, 7, 0.2);
      ctx.fill();
      eyes(ctx, angle, r, '#ff8a5c', 0.35, 1.6);
      break;
    }
    case 'hulk': {
      ctx.fillStyle = '#2b1640';
      blob(ctx, r + 2, wobble * 0.6, 11, 0.06);
      ctx.fill();
      ctx.fillStyle = body;
      blob(ctx, r, wobble * 0.6 + 1, 11, 0.05);
      ctx.fill();
      ctx.strokeStyle = '#7d8aa8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r - 2, angle + Math.PI * 0.6, angle + Math.PI * 1.4);
      ctx.stroke();
      ctx.fillStyle = '#9aa6c2';
      for (const k of [-0.25, 0, 0.25]) {
        const a = angle + Math.PI + k * 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2), 2, 0, Math.PI * 2);
        ctx.fill();
      }
      eyes(ctx, angle, r, '#ffb347', 0.4, 2.4);
      break;
    }
    case 'moth': {
      const flap = Math.abs(Math.sin(wobble * 2.2));
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(4, 16, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#4b2f6e';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * (5 + flap * 3), -2, 7 * (0.5 + flap * 0.6), 9, side * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(side * 4, 6, 4 * (0.5 + flap * 0.6), 5, -side * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#c9a6ff';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * (5 + flap * 3), -3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      eyes(ctx, angle, 6, '#e6c8ff', 0.6, 1.3);
      break;
    }
    case 'warden':
    case 'matron': {
      const big = kind === 'matron';
      ctx.fillStyle = big ? '#40104a' : '#2b1640';
      for (let i = 0; i < (big ? 7 : 5); i++) {
        const a = (i / (big ? 7 : 5)) * Math.PI * 2 + wobble * 0.2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.8, r * 0.35, r * 0.22, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = body;
      blob(ctx, r, wobble * 0.5, 13, 0.07);
      ctx.fill();
      ctx.fillStyle = big ? '#a8326e' : '#6a4a9a';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.3, -r * 0.7);
        ctx.lineTo(side * r * 0.65, -r * 1.35);
        ctx.lineTo(side * r * 0.65, -r * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      eyes(ctx, angle, r, '#ff4d6d', 0.45, 3.2);
      if (big) {
        ctx.fillStyle = '#ffb3c6';
        for (const [ex, ey] of [[0, -r * 0.45], [-r * 0.35, r * 0.15], [r * 0.35, r * 0.15]]) {
          ctx.beginPath();
          ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }
}

export function drawEnemy(ctx: Ctx, e: Enemy): void {
  const def = ENEMIES[e.kind];
  const lift = def.flying ? -10 + Math.sin(e.wobble) * 2 : Math.abs(Math.sin(e.wobble)) * -1.5;
  ctx.save();
  ctx.translate(e.x, e.y + lift);
  drawEnemyShape(ctx, e.kind, e.wobble, e.angle, e.hitFlash);
  if (e.slowFactor < 1) {
    ctx.strokeStyle = 'rgba(140,215,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, def.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (e.hp < e.maxHp) {
    const w = def.boss ? 44 : Math.max(16, def.radius * 2);
    const x = e.x - w / 2;
    const y = e.y + lift - def.radius - (def.boss ? 22 : 9);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    const k = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = k > 0.5 ? '#8be37a' : k > 0.25 ? '#f2c84b' : '#ef5b5b';
    ctx.fillRect(x, y, w * k, 3);
  }
}

export function towerColor(kind: TowerKind): string {
  return TOWERS[kind].color;
}
