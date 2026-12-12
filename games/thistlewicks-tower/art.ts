/** Small procedural drawing helpers shared by the rooms. Everything is drawn in code. */

export const SERIF = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
export const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function cached(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

/** Wooden planks with a little grain. */
export function planks(
  g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  base: string, seed: number, vertical: boolean, size = 38,
): void {
  const r = rng(seed);
  const n = Math.ceil((vertical ? w : h) / size);
  for (let i = 0; i < n; i++) {
    const k = 0.85 + r() * 0.3;
    g.fillStyle = shade(base, k);
    if (vertical) g.fillRect(x + i * size, y, Math.min(size, x + w - (x + i * size)), h);
    else g.fillRect(x, y + i * size, w, Math.min(size, y + h - (y + i * size)));
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    if (vertical) {
      g.moveTo(x + i * size, y);
      g.lineTo(x + i * size, y + h);
    } else {
      g.moveTo(x, y + i * size);
      g.lineTo(x + w, y + i * size);
    }
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 1;
    for (let j = 0; j < 3; j++) {
      const off = 6 + r() * (size - 12);
      g.beginPath();
      if (vertical) {
        g.moveTo(x + i * size + off, y);
        g.bezierCurveTo(x + i * size + off + 3, y + h * 0.3, x + i * size + off - 3, y + h * 0.6, x + i * size + off, y + h);
      } else {
        g.moveTo(x, y + i * size + off);
        g.bezierCurveTo(x + w * 0.3, y + i * size + off + 2, x + w * 0.6, y + i * size + off - 2, x + w, y + i * size + off);
      }
      g.stroke();
    }
  }
}

/** Repeating diamond wallpaper. */
export function wallpaper(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: string, b: string, seed = 3): void {
  g.fillStyle = a;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = b;
  const s = 40;
  for (let yy = y; yy < y + h + s; yy += s) {
    for (let xx = x + ((yy / s) % 2 ? s / 2 : 0); xx < x + w + s; xx += s) {
      g.beginPath();
      g.moveTo(xx, yy - 9);
      g.lineTo(xx + 6, yy);
      g.lineTo(xx, yy + 9);
      g.lineTo(xx - 6, yy);
      g.closePath();
      g.fill();
    }
  }
  const r = rng(seed);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
    g.fillRect(x + r() * w, y, 2 + r() * 30, h);
  }
  g.restore();
}

export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${rgb},${alpha})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

export function vignette(g: CanvasRenderingContext2D, w: number, h: number, a: number): void {
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (g.measureText(next).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export interface ClockStyle {
  face?: string;
  rim?: string;
  ink?: string;
  roman?: boolean;
  minute?: number;
}

/** A clock face showing `hour` (1-12). */
export function clock(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, hour: number, st: ClockStyle = {}): void {
  const ink = st.ink ?? '#2a1d12';
  g.fillStyle = st.rim ?? '#b8862f';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = st.face ?? '#f1e4c4';
  g.beginPath();
  g.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = Math.max(1, r * 0.03);
  g.stroke();
  g.fillStyle = ink;
  g.strokeStyle = ink;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    if (st.roman && r > 40) {
      g.font = `bold ${Math.round(r * 0.16)}px ${SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ROMAN[i], cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
    } else {
      g.lineWidth = i % 3 === 0 ? Math.max(1.5, r * 0.07) : Math.max(1, r * 0.035);
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
      g.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
      g.stroke();
    }
  }
  const minute = st.minute ?? 0;
  const ha = ((hour % 12) + minute / 60) / 12 * Math.PI * 2 - Math.PI / 2;
  const ma = (minute / 60) * Math.PI * 2 - Math.PI / 2;
  g.lineCap = 'round';
  g.lineWidth = Math.max(2, r * 0.09);
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(ha) * r * 0.45, cy + Math.sin(ha) * r * 0.45);
  g.stroke();
  g.lineWidth = Math.max(1.5, r * 0.05);
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(ma) * r * 0.7, cy + Math.sin(ma) * r * 0.7);
  g.stroke();
  g.lineCap = 'butt';
  g.fillStyle = st.rim ?? '#b8862f';
  g.beginPath();
  g.arc(cx, cy, Math.max(2, r * 0.07), 0, Math.PI * 2);
  g.fill();
}

/** A spinning gear outline, used as decoration. */
export function gear(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, teeth: number, angle: number, color: string): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.82;
    g.lineTo(Math.cos(a0) * rad, Math.sin(a0) * rad);
    g.lineTo(Math.cos(a1) * rad, Math.sin(a1) * rad);
  }
  g.closePath();
  g.moveTo(r * 0.35, 0);
  g.arc(0, 0, r * 0.35, 0, Math.PI * 2, true);
  g.fill('evenodd');
  g.restore();
}

/** Dark panel used behind every close-up. */
export function closeupPanel(g: CanvasRenderingContext2D, color = '#2b1d14'): void {
  g.fillStyle = 'rgba(8,5,3,0.72)';
  g.fillRect(0, 0, 960, 440);
  const grad = g.createLinearGradient(0, 20, 0, 420);
  grad.addColorStop(0, shade(color, 1.25));
  grad.addColorStop(1, shade(color, 0.7));
  rr(g, 150, 16, 660, 410, 18);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = '#c9a25a';
  g.lineWidth = 3;
  g.stroke();
  rr(g, 158, 24, 644, 394, 13);
  g.strokeStyle = 'rgba(201,162,90,0.35)';
  g.lineWidth = 1;
  g.stroke();
}

export function caption(g: CanvasRenderingContext2D, text: string, x: number, y: number, size = 15, color = '#f3e2b8'): void {
  g.font = `italic ${size}px ${SERIF}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillText(text, x + 1, y + 1);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** Drifting dust motes in lamplight. */
export function dust(g: CanvasRenderingContext2D, t: number, cx: number, cy: number, spread: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const px = cx + (r() - 0.5) * spread + Math.sin(t * 0.3 + i) * 18;
    const py = cy + (((r() * spread + t * (4 + r() * 6)) % spread) - spread / 2);
    const a = 0.15 + 0.25 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    g.fillStyle = `rgba(255,226,160,${a})`;
    g.fillRect(px, py, 2, 2);
  }
}
