/** Room-drawing helpers on top of the Flash kit: flat fills, one cel shadow, warm brown ink. */
import { BRASS, CREAM, INK, ball, ellipsePath, flat, hudText, inked, mix, rng, shadowOf, lightOf, slab, wobblyRect } from './flash-art';

export { rng };

export function cached(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

/** Flat wall with soft vertical stripes in a slightly darker tint (no gradient). */
export function wall(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, stripe: string, step = 48, band = 22): void {
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = stripe;
  for (let xx = x; xx < x + w; xx += step) g.fillRect(xx, y, band, h);
}

/** Polka-dot wallpaper on a flat wall. */
export function dots(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, step = 44, r = 5): void {
  g.fillStyle = color;
  for (let yy = y + step / 2, row = 0; yy < y + h; yy += step, row++) {
    for (let xx = x + (row % 2 ? step / 2 : 0) + step / 4; xx < x + w; xx += step) {
      g.beginPath();
      g.arc(xx, yy, r, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** Cartoon wooden boards: flat planks, one darker band each, ink seams and a few knots. */
export function boards(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, vertical: boolean, size: number, seed: number): void {
  const r = rng(seed);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  const n = Math.ceil((vertical ? w : h) / size);
  const dark = shadowOf(base, 0.18);
  for (let i = 0; i < n; i++) {
    const o = i * size;
    g.fillStyle = i % 2 ? mix(base, '#fffbe6', 0.06) : base;
    if (vertical) g.fillRect(x + o, y, size, h);
    else g.fillRect(x, y + o, w, size);
    g.fillStyle = dark;
    if (vertical) g.fillRect(x + o + size - 7, y, 7, h);
    else g.fillRect(x, y + o + size - 5, w, 5);
    if (r() < 0.6) {
      g.fillStyle = dark;
      const kx = vertical ? x + o + size * (0.3 + r() * 0.3) : x + r() * w;
      const ky = vertical ? y + r() * h : y + o + size * 0.45;
      g.beginPath();
      g.ellipse(kx, ky, vertical ? 3 : 7, vertical ? 7 : 3, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 1; i < n; i++) {
    if (vertical) { g.moveTo(x + i * size, y); g.lineTo(x + i * size, y + h); }
    else { g.moveTo(x, y + i * size); g.lineTo(x + w, y + i * size); }
  }
  g.stroke();
  g.restore();
}

/** A floor of perspective boards from y down to the bottom of the scene. */
export function floorBoards(g: CanvasRenderingContext2D, y: number, h: number, base: string): void {
  g.fillStyle = base;
  g.fillRect(0, y, 960, h);
  g.fillStyle = shadowOf(base, 0.14);
  for (let i = 0; i < 4; i++) g.fillRect(0, y + 10 + i * 14, 960, 4);
  g.strokeStyle = INK;
  g.lineWidth = 2.5;
  g.beginPath();
  for (let x = -400; x < 1400; x += 80) {
    g.moveTo(x + (x - 480) * 0.0, y);
    g.lineTo(x + (x - 480) * 0.35, y + h);
  }
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(960, y);
  g.stroke();
}

/** A flat light: yellow source plus solid lighter halo rings (no blur). */
export function halo(g: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#fff2a8', alpha = 0.22): void {
  g.save();
  g.fillStyle = color;
  g.globalAlpha = alpha;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = alpha * 1.3;
  g.beginPath();
  g.arc(x, y, r * 0.62, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export interface ClockStyle {
  face?: string;
  rim?: string;
  ink?: string;
  /** Show numbers 1-12 (on big faces). */
  roman?: boolean;
  minute?: number;
  line?: number;
}

/** A cartoon clock showing `hour` (1-12): inked brass rim, cream face, fat ink hands. */
export function clock(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, hour: number, st: ClockStyle = {}): void {
  const line = st.line ?? Math.max(2.5, Math.min(6, r * 0.07));
  ball(g, cx, cy, r, r, st.rim ?? BRASS, { line, shade: 0.14, gloss: r > 20 });
  const fr = r * 0.8;
  flat(g, ellipsePath(cx, cy, fr, fr), st.face ?? CREAM, line * 0.8);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.fillStyle = INK;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    if (st.roman && r > 40 && (r >= 100 || i % 3 === 0)) {
      const n = i === 0 ? 12 : i;
      g.font = `900 ${Math.max(15, Math.round(r * (r >= 100 ? 0.2 : 0.26)))}px "Arial Black", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(n), cx + Math.cos(a) * fr * 0.76, cy + Math.sin(a) * fr * 0.76 + 1);
    } else {
      g.lineWidth = i % 3 === 0 ? Math.max(2, r * 0.09) : Math.max(1.5, r * 0.05);
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * fr * 0.7, cy + Math.sin(a) * fr * 0.7);
      g.lineTo(cx + Math.cos(a) * fr * 0.86, cy + Math.sin(a) * fr * 0.86);
      g.stroke();
    }
  }
  const minute = st.minute ?? 0;
  const ha = (((hour % 12) + minute / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const ma = (minute / 60) * Math.PI * 2 - Math.PI / 2;
  const hand = (a: number, len: number, w: number, color: string) => {
    g.lineWidth = w + Math.max(2, w * 0.6);
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.stroke();
    g.lineWidth = w;
    g.strokeStyle = color;
    g.stroke();
  };
  hand(ma, fr * (st.roman && r > 40 ? 0.6 : 0.78), Math.max(1.5, r * 0.06), '#ff6b3d');
  hand(ha, fr * 0.52, Math.max(2.5, r * 0.11), INK);
  g.restore();
  ball(g, cx, cy, Math.max(2.5, r * 0.09), Math.max(2.5, r * 0.09), st.rim ?? BRASS, { line: Math.max(1.5, line * 0.6), gloss: false, shade: 0 });
}

/** A brass cog with an ink outline and cel shadow. */
export function gear(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, teeth: number, angle: number, color: string = BRASS, line = 3): void {
  const p = new Path2D();
  for (let i = 0; i < teeth; i++) {
    const a0 = angle + (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const pts = [[a0, r * 0.8], [a0 + step * 0.12, r], [a0 + step * 0.42, r], [a0 + step * 0.54, r * 0.8]];
    for (const [a, rad] of pts) {
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0 && a === a0) p.moveTo(x, y); else p.lineTo(x, y);
    }
  }
  p.closePath();
  p.moveTo(cx + r * 0.3, cy);
  p.arc(cx, cy, r * 0.3, 0, Math.PI * 2, true);
  g.save();
  g.fillStyle = color;
  g.fill(p, 'evenodd');
  g.clip(p, 'evenodd');
  g.fillStyle = shadowOf(color, 0.3);
  g.beginPath();
  g.arc(cx + r * 0.12, cy + r * 0.16, r * 1.1, 0, Math.PI * 2);
  g.arc(cx - r * 0.04, cy - r * 0.02, r * 0.92, 0, Math.PI * 2, true);
  g.fill('evenodd');
  g.restore();
  g.lineJoin = 'round';
  g.lineWidth = line;
  g.strokeStyle = INK;
  g.stroke(p);
}

/** The board every close-up sits on: a dimmed room behind a wooden frame with a bright painted face. */
export function closeupPanel(g: CanvasRenderingContext2D, face = '#7ed3b6'): void {
  g.fillStyle = 'rgba(43,21,8,0.45)';
  g.fillRect(0, 0, 960, 440);
  g.save();
  g.fillStyle = 'rgba(43,21,8,0.35)';
  g.fill(wobblyRect(158, 26, 660, 410, 26, 2, 5));
  g.restore();
  slab(g, 150, 16, 660, 410, '#d08a46', { r: 26, line: 5, wobble: 2, seed: 5, shade: 0.06 });
  slab(g, 168, 32, 624, 378, face, { r: 18, line: 4, wobble: 1.5, seed: 6, shade: 0.04 });
  for (const [x, y] of [[166, 30], [794, 30], [166, 412], [794, 412]]) ball(g, x, y, 7, 7, BRASS, { line: 2.5, shade: 0.2 });
}

/** Big outlined label on a close-up. */
export function caption(g: CanvasRenderingContext2D, text: string, x: number, y: number, size = 18, color = '#ffffff'): void {
  hudText(g, text, x, y, Math.max(16, size), color, INK, 'center');
}

/** A plain cream note/sign card. */
export function card(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rot: number, fill = CREAM, seed = 2): Path2D {
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate(rot);
  const p = slab(g, -w / 2, -h / 2, w, h, fill, { r: 4, line: 3, wobble: 1, seed, shade: 0.1 });
  g.restore();
  return p;
}

/** A door with panels and an inked frame. */
export function door(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, wood: string, arch = false, seed = 3): void {
  slab(g, x, y, w, h, shadowOf(wood, 0.4), { r: 6, line: 4, seed, shade: 0 });
  const ix = x + 10, iy = y + 10, iw = w - 20, ih = h - 10;
  const body = new Path2D();
  if (arch) {
    body.moveTo(ix, iy + ih);
    body.lineTo(ix, iy + iw * 0.5);
    body.quadraticCurveTo(ix + iw / 2, iy - iw * 0.35, ix + iw, iy + iw * 0.5);
    body.lineTo(ix + iw, iy + ih);
    body.closePath();
  } else body.addPath(wobblyRect(ix, iy, iw, ih, 6, 1, seed));
  inked(g, body, wood, { b: { x: ix, y: iy, w: iw, h: ih }, ink: INK, line: 4, shade: 0.06, gloss: false });
  g.save();
  g.clip(body);
  g.fillStyle = lightOf(wood, 0.15);
  const pw = (iw - 30) / 2;
  for (const [px, py, ph] of [[ix + 10, iy + (arch ? iw * 0.45 : 14), ih * 0.34], [ix + 20 + pw, iy + (arch ? iw * 0.45 : 14), ih * 0.34], [ix + 10, iy + ih * 0.52, ih * 0.42], [ix + 20 + pw, iy + ih * 0.52, ih * 0.42]]) {
    const p = wobblyRect(px, py, pw, ph, 6, 1, px);
    inked(g, p, shadowOf(wood, 0.12), { b: { x: px, y: py, w: pw, h: ph }, ink: INK, line: 3, shade: 0.12, gloss: false, shadow: lightOf(wood, 0.2) });
  }
  g.restore();
}

export { BRASS, CREAM, INK };
