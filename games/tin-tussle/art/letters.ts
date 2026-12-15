import { c, cream, grade, ink, rnd } from './pen';

/**
 * Toy-box lettering set from a narrow grotesque, printed in tight caps like a
 * 1950s tin box: one ink plate, an off-register colour plate under it and a
 * cream key so the words hold up over the halftone.
 *
 * A condensed system face is used on purpose (no web fonts, no art assets):
 * Arial Narrow / Nimbus Sans Narrow covers Mac, Windows and Linux, with Impact
 * as the heavy fallback.
 */
export type Lettering = {
  col?: string;
  key?: string | null;
  weight?: number;
  track?: number;
  slant?: number;
  jitter?: number;
  arc?: number;
  plate?: [number, number, string];
  /** Lit top edge and shaded under edge, the way Flash's Bevel filter sat on a title. */
  bevel?: [string, string];
  /** A single blurred impression behind the ink, as the Glow filter did it. */
  glow?: [string, number];
};

export const capHeight = 100;
/** Condenses the host face to one printed proportion on every platform. */
export const squeeze = 0.74;
export const face = 'Impact, Haettenschweiler, "Arial Narrow", "Nimbus Sans Narrow", "Liberation Sans Narrow", "DejaVu Sans Condensed", sans-serif';
export const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:!?-/+×&()';

/** Pairs that print tighter than the default, in 1/1000 em. */
const kerning: Record<string, number> = {
  AV: -55, VA: -55, AT: -50, TA: -45, AW: -60, WA: -60, AY: -55, YA: -50, LT: -45, LY: -45,
  PA: -45, FA: -45, TO: -40, RT: -25, KY: -40, VO: -35, '11': -30, '//': -60, 'T.': -40, 'T,': -40,
};

type Run = { text: string; x: number; width: number };
const fresh = new Map<string, string>();

function stack(weight: number, size: number) {
  return `${weight} ${size.toFixed(2)}px ${face}`;
}

/** Size whose cap height is exactly `h`, and the ink offset a plate wants. */
function fit(weight: number, h: number) {
  const key = `${weight}:${h}`;
  const cached = fresh.get(key);
  if (cached) return Number(cached);
  const probe = 100;
  c.font = stack(weight, probe);
  const measured = c.measureText('H').actualBoundingBoxAscent || probe * 0.72;
  const size = (probe * h) / measured;
  fresh.set(key, String(size));
  return size;
}

function layout(text: string, size: number, weight: number, track: number, em: number) {
  c.font = stack(weight, size);
  const runs: Run[] = [];
  let width = 0;
  let previous = '';
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') {
      width += c.measureText(' ').width * squeeze + track * 2;
      previous = '';
      continue;
    }
    const kern = (kerning[previous + ch] ?? 0) / 1000 * em;
    const w = c.measureText(ch).width * squeeze;
    runs.push({ text: ch, x: width, width: w + track + kern });
    width += w + track + kern;
    previous = ch;
  }
  return { runs, width };
}

export function letters(text: string, x: number, y: number, h: number, o: Lettering = {}) {
  const weight = o.weight ?? 700;
  const size = fit(weight, h);
  const em = size;
  const track = ((o.track ?? 6) / capHeight) * h;
  const { runs, width } = layout(text, size, weight, track, em);
  const key = o.key === null ? null : (o.key ?? cream);
  const base = h;

  c.save();
  c.translate(x, y);
  c.rotate(o.slant ?? 0);
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.font = stack(weight, size);
  c.lineJoin = 'round';
  c.miterLimit = 2;

  const at = (dx: number, dy: number, run: Run, cx: number, tilt: number) => {
    c.save();
    c.translate(cx + dx, dy);
    if (tilt) {
      c.translate(run.width / 2, 0);
      c.rotate(tilt);
      c.translate(-run.width / 2, 0);
    }
    c.scale(squeeze, 1);
    c.fillText(run.text, 0, base);
    c.strokeText(run.text, 0, base);
    c.restore();
  };

  if (o.glow && grade.level) {
    c.save();
    c.shadowColor = o.glow[0];
    c.shadowBlur = o.glow[1];
    c.globalAlpha = 0.9;
    c.fillStyle = o.glow[0];
    for (const run of runs) at(0, 0, run, run.x, 0);
    c.restore();
  }

  for (const run of runs) {
    const cx = run.x;
    const spread = width > 0 ? cx / width : 0;
    const lift = o.arc ? -Math.sin(spread * Math.PI) * o.arc * (h / capHeight) : 0;
    const tilt = o.jitter ? rnd(-o.jitter, o.jitter) * 0.004 : 0;
    const dy = lift + (o.jitter ? rnd(-o.jitter, o.jitter) * (h / capHeight) : 0);

    if (key) {
      c.strokeStyle = key;
      c.lineWidth = Math.max(1.1, h * 0.1);
      c.save();
      c.translate(cx, dy);
      c.scale(squeeze, 1);
      c.strokeText(run.text, 0, base);
      c.restore();
    }
    if (o.plate) at(o.plate[0] * (h / capHeight), o.plate[1] * (h / capHeight), run, cx, tilt);
    if (o.bevel) {
      c.save();
      c.translate(cx, dy);
      c.scale(squeeze, 1);
      c.lineJoin = 'round';
      c.strokeStyle = o.bevel[1];
      c.lineWidth = Math.max(2, h * 0.13);
      c.strokeText(run.text, 1.6, base + 2);
      c.strokeStyle = o.bevel[0];
      c.strokeText(run.text, -1.4, base - 1.6);
      c.restore();
    }
    c.fillStyle = o.col ?? ink;
    c.strokeStyle = o.col ?? ink;
    c.lineWidth = Math.max(0.6, h * 0.035);
    at(0, dy, run, cx, tilt);
  }
  c.restore();
  return width;
}

export function lettersWidth(text: string, h: number, o: Lettering = {}) {
  const weight = o.weight ?? 700;
  const size = fit(weight, h);
  const track = ((o.track ?? 6) / capHeight) * h;
  return layout(text, size, weight, track, size).width;
}
