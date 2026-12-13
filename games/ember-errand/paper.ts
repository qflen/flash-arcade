/**
 * Papercraft toolkit for Ember Errand: seeded randomness, scissor-cut outlines, paper fibre
 * texture, the Flash-style soft drop shadow, tape strips, brass tacks, stitching and a
 * watercolour wash. Everything is drawn with Canvas 2D; nothing is loaded.
 */

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

export const INK = {
  paper: '#f3f1ea',
  fibre: '#dcd8cc',
  wash: '#9fb8cc',
  washDeep: '#6f8fa8',
  pine: '#2f5a4a',
  pineLight: '#3f7a5e',
  bark: '#6a4a34',
  barkDark: '#4a3222',
  ember: '#ff7a2a',
  emberHeart: '#ffd25a',
  glow: '#ffb060',
  coal: '#7a2318',
  coalDark: '#4e140e',
  wool: '#b23a3a',
  woolDark: '#7c2424',
  ice: '#cfe9f6',
  iceEdge: '#8ab8d0',
  melt: '#5a9ad0',
  stone: '#a9b7c2',
  stoneDark: '#7b8d9b',
  pencil: '#5d5a55',
  brass: '#c9a24a',
};

export const UI_FONT = '"Trebuchet MS", "Verdana", "DejaVu Sans", sans-serif';

export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/**
 * A scissor cut along a closed polygon: long edges are split into a few straight snips that
 * wander by up to `jag` px, the way a hand cut never quite follows the pencil line.
 */
export function cutOutline(pts: Pt[], seed: number, jag = 1.2, snip = 14): Pt[] {
  const r = rng(seed);
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / snip));
    const nx = -(by - ay) / (len || 1);
    const ny = (bx - ax) / (len || 1);
    out.push([ax + (r() - 0.5) * jag * 0.6, ay + (r() - 0.5) * jag * 0.6]);
    for (let k = 1; k < n; k++) {
      const t = (k + (r() - 0.5) * 0.5) / n;
      const off = (r() - 0.5) * jag;
      out.push([ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off]);
    }
  }
  return out;
}

export function polyPath(ctx: Ctx | Path2D, pts: Pt[]): void {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** A rectangle as a cut polygon, centred on (0, 0). */
export function cutRect(w: number, h: number, seed: number, jag = 1.2): Pt[] {
  return cutOutline(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    seed,
    jag,
  );
}

/** A lumpy closed blob (coal, puffs, snowballs): `n` points around an ellipse. */
export function blob(rx: number, ry: number, seed: number, wobble = 0.18, n = 11): Pt[] {
  const r = rng(seed);
  const pts: Pt[] = [];
  const start = r() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2;
    const k = 1 + (r() - 0.5) * 2 * wobble;
    pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
  }
  return pts;
}

let fibreCanvas: HTMLCanvasElement | null = null;

/** 256 px tile of paper: faint mottling plus short curly fibres, multiplied over surfaces. */
export function fibreTile(): HTMLCanvasElement {
  if (fibreCanvas) return fibreCanvas;
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d')!;
  const r = rng(91);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 6 + r() * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const a = 0.025 + r() * 0.04;
    grad.addColorStop(0, `rgba(150,140,120,${a})`);
    grad.addColorStop(1, 'rgba(150,140,120,0)');
    g.fillStyle = grad;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox + rad < 0 || x + ox - rad > S || y + oy + rad < 0 || y + oy - rad > S) continue;
      g.save();
      g.translate(ox, oy);
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      g.restore();
    }
  }
  g.lineCap = 'round';
  for (let i = 0; i < 380; i++) {
    const x = r() * S;
    const y = r() * S;
    const len = 3 + r() * 11;
    const a = r() * Math.PI * 2;
    const bend = (r() - 0.5) * 6;
    g.strokeStyle = r() < 0.7 ? `rgba(150,140,118,${0.08 + r() * 0.16})` : `rgba(255,255,255,${0.5 + r() * 0.4})`;
    g.lineWidth = 0.5 + r() * 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 - Math.sin(a) * bend, y + Math.sin(a) * len * 0.5 + Math.cos(a) * bend, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(120,110,95,0.10)' : 'rgba(255,255,255,0.25)';
    g.fillRect(r() * S, r() * S, 1, 1);
  }
  fibreCanvas = c;
  return c;
}

const patterns = new WeakMap<Ctx, CanvasPattern>();

/** Multiplies paper fibre over whatever is in the current clip. */
export function grain(ctx: Ctx, x: number, y: number, w: number, h: number, alpha = 1): void {
  let p = patterns.get(ctx);
  if (!p) {
    p = ctx.createPattern(fibreTile(), 'repeat')!;
    patterns.set(ctx, p);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = p;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** The Flash Drop Shadow filter: 3-4 px down-right, soft, 25 %. */
export function withShadow(ctx: Ctx, fn: () => void, dist = 3.5, blur = 4, alpha = 0.25): void {
  ctx.save();
  ctx.shadowColor = `rgba(30,36,48,${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = dist * 0.8;
  ctx.shadowOffsetY = dist;
  fn();
  ctx.restore();
}

/**
 * One cut-paper piece: drop shadow, flat fill, fibre, and a thin lighter edge where the
 * scissors bruised the paper. `pts` are in the current transform.
 */
export function paperPiece(ctx: Ctx, pts: Pt[], fill: string | CanvasGradient, o: { shadow?: number; grain?: number; edge?: string; holes?: Pt[][] } = {}): void {
  const path = new Path2D();
  polyPath(path, pts);
  for (const h of o.holes ?? []) polyPath(path, h);
  if ((o.shadow ?? 1) > 0) {
    withShadow(ctx, () => {
      ctx.fillStyle = fill;
      ctx.fill(path, 'evenodd');
    }, 3.5 * (o.shadow ?? 1), 4 * (o.shadow ?? 1));
  } else {
    ctx.fillStyle = fill;
    ctx.fill(path, 'evenodd');
  }
  if ((o.grain ?? 0.9) > 0) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    ctx.save();
    ctx.clip(path, 'evenodd');
    grain(ctx, minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4, o.grain ?? 0.9);
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = o.edge ?? 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.8;
  ctx.lineJoin = 'round';
  ctx.stroke(path);
  ctx.restore();
}

/** A strip of matt beige tape with serrated ends, at (x, y), length `len`, angle `a`. */
export function tape(ctx: Ctx, x: number, y: number, len: number, a: number, seed: number, w = 16): void {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  const teeth = 5;
  ctx.moveTo(-len / 2, -w / 2);
  ctx.lineTo(len / 2, -w / 2);
  for (let i = 1; i <= teeth; i++) ctx.lineTo(len / 2 + (i % 2 ? 2 + r() * 1.5 : -r()), -w / 2 + (i * w) / teeth);
  ctx.lineTo(-len / 2, w / 2);
  for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(-len / 2 + (i % 2 ? -2 - r() * 1.5 : r()), -w / 2 + (i * w) / teeth);
  ctx.closePath();
  ctx.fillStyle = 'rgba(236,226,196,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,145,110,0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-len / 2 + 2, -w / 2 + 2, len - 4, 3);
  ctx.restore();
}

/** A brass drawing pin seen from above, with a soft shadow and a hot highlight. */
export function tack(ctx: Ctx, x: number, y: number, r = 5, hue: 'brass' | 'red' = 'brass'): void {
  ctx.save();
  ctx.fillStyle = 'rgba(30,30,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.55, y + r * 0.7, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (hue === 'brass') {
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.35, '#e2bd62');
    g.addColorStop(1, '#8a6420');
  } else {
    g.addColorStop(0, '#ffd0c0');
    g.addColorStop(0.35, '#d0483a');
    g.addColorStop(1, '#6e1a14');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hue === 'brass' ? 'rgba(90,60,15,0.7)' : 'rgba(70,15,10,0.7)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.38, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Running stitch along a closed or open polyline, inset by the caller. */
export function stitch(ctx: Ctx, pts: Pt[], color: string, closed = true, dash: [number, number] = [4, 3.5], width = 1.3): void {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = width;
  ctx.translate(0.6, 0.8);
  ctx.stroke();
  ctx.translate(-0.6, -0.8);
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

/** Shrinks a polygon towards its centroid (good enough for stitching lines on convex-ish felt). */
export function inset(pts: Pt[], d: number): Pt[] {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= pts.length;
  cy /= pts.length;
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const l = Math.hypot(dx, dy) || 1;
    return [x - (dx / l) * d, y - (dy / l) * d] as Pt;
  });
}

/**
 * Watercolour wash over `path`: a translucent fill laid twice slightly off-register, a pooled
 * darker rim, and pigment granulation. Meant for cached layers (it uses a blur filter).
 */
export function wash(ctx: Ctx, path: Path2D, color: string, seed: number, alpha = 0.45): void {
  const r = rng(seed);
  ctx.save();
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate((r() - 0.5) * 5, (r() - 0.5) * 4);
    ctx.globalAlpha = alpha * (k ? 0.55 : 0.8);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.restore();
  }
  ctx.globalAlpha = alpha * 0.9;
  ctx.filter = 'blur(1.4px)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke(path);
  ctx.filter = 'none';
  ctx.restore();
}

/** Short pencil line with a little wobble. */
export function pencil(ctx: Ctx, pts: Pt[], seed: number, width = 1, color = 'rgba(80,76,70,0.75)'): void {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = pass ? 0.45 : 0.9;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = x + (r() - 0.5) * 0.9;
      const jy = y + (r() - 0.5) * 0.9;
      if (i === 0) ctx.moveTo(jx, jy);
      else ctx.lineTo(jx, jy);
    });
    ctx.stroke();
  }
  ctx.restore();
}

/** Pencilled handwriting in a system font, slightly rotated and doubled for graphite sheen. */
export function pencilText(ctx: Ctx, s: string, x: number, y: number, size: number, rot = 0, align: CanvasTextAlign = 'left', color = 'rgba(78,74,68,0.82)'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `italic ${size}px "Comic Sans MS", "Chalkboard SE", "Trebuchet MS", "DejaVu Sans", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, 0, 0);
  ctx.globalAlpha = 0.35;
  ctx.fillText(s, 0.6, 0.3);
  ctx.restore();
}

/** A small six-armed paper snowflake (cut, so it is white with a soft shadow). */
export function snowflake(ctx: Ctx, x: number, y: number, r: number, rot: number, shadow = true): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const path = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = r * 0.16;
    const pts: Pt[] = [
      [-w * s, w * c],
      [r * c - w * 0.6 * s, r * s + w * 0.6 * c],
      [r * c + w * 0.6 * s, r * s - w * 0.6 * c],
      [w * s, -w * c],
    ];
    polyPath(path, pts);
    const bx = c * r * 0.55;
    const by = s * r * 0.55;
    for (const side of [-1, 1]) {
      const b = a + side * 0.75;
      path.moveTo(bx, by);
      path.lineTo(bx + Math.cos(b) * r * 0.35 - Math.sin(b) * w * 0.5, by + Math.sin(b) * r * 0.35 + Math.cos(b) * w * 0.5);
      path.lineTo(bx + Math.cos(b) * r * 0.35 + Math.sin(b) * w * 0.5, by + Math.sin(b) * r * 0.35 - Math.cos(b) * w * 0.5);
      path.closePath();
    }
  }
  path.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  if (shadow) {
    ctx.fillStyle = 'rgba(40,60,80,0.22)';
    ctx.translate(0.8, 1.1);
    ctx.fill(path, 'nonzero');
    ctx.translate(-0.8, -1.1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fill(path, 'nonzero');
  ctx.restore();
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
