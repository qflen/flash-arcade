import { at, bevel, c, clip, col, cream, dot, G, ink, layer, line, oval, path, rect, screw, steel, v } from './pen';

export type Paint = { ink: string[]; panel: string[]; hull: string };

/** Five enamels. Four flat tones each: light, mid, dark, shade. */
export const PAINTS: Record<string, Paint> = {
  tiger: { ink: ['#fff6c8', '#ffd14f', '#f5901d', '#b8501d', '#6d2318'], panel: ['#fff6c8', '#ffcf55', '#e8851b'], hull: '#c25a1c' },
  shark: { ink: ['#eefbff', '#8ed9ef', '#25a4c9', '#1a6b93', '#123a55'], panel: ['#eefbff', '#9de0f2', '#3aa8c6'], hull: '#1a7ea8' },
  brass: { ink: ['#fff9c2', '#f9d863', '#d19c2c', '#8f5c1a', '#4a2e10'], panel: ['#fff9c2', '#f2ca4e', '#c08c22'], hull: '#c99a2e' },
  plum: { ink: ['#ffddf0', '#f796cd', '#cd4a92', '#872563', '#421a33'], panel: ['#ffddf0', '#f6a6d4', '#cc5f9e'], hull: '#b8407f' },
  moss: { ink: ['#eefbc6', '#b8dd6f', '#77a93b', '#456b26', '#213318'], panel: ['#eefbc6', '#c6e584', '#8fb552'], hull: '#7aa83c' },
  tin: { ink: ['#f8f4e6', '#d8d4c4', '#adaa9a', '#7c7970', '#4e4b42'], panel: ['#f8f4e6', '#d6d2c0', '#a8a492'], hull: '#a8a492' },
};

const bounds = new Map<string, { x: number; y: number; w: number; h: number }>();

/** The drawn extent of a toy at scale 1, measured once from its own pixels. */
export function toyBounds(paint: Paint, flip = false) {
  const key = `${paint.hull}:${flip}`;
  const cached = bounds.get(key);
  if (cached) return cached;
  const size = 300;
  const image = layer(size * 2, size * 2, () => at(size, size, 1, 0, () => tinToy(paint, flip)));
  const data = image.getContext('2d')!.getImageData(0, 0, size * 2, size * 2).data;
  let minX = size * 2, minY = size * 2, maxX = 0, maxY = 0;
  for (let y = 0; y < size * 2; y++) {
    for (let x = 0; x < size * 2; x++) {
      if (data[(y * size * 2 + x) * 4 + 3] < 24) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const box = { x: minX - size, y: minY - size, w: maxX - minX + 1, h: maxY - minY + 1 };
  bounds.set(key, box);
  return box;
}

/** The two-loop wind-up key, drawn about its shaft foot. */
export function winder(x: number, y: number, s = 1, a = 0) {
  at(x, y, s, a, () => {
    rect(-4, -2, 8, 26, '#f7c85a', 1, ink, 3);
    const bow = 'M0 -8 C-26 -34 -36 16 -5 6 L-5 10 H5 V6 C36 16 26 -34 0 -8Z';
    path(bow, '#f7c85a', ink, 3.4);
    path('M-8 -4 C-13 4 -22 2 -19 -4 C-16 -10 -12 -7 -8 -4Z', '#ffe693', ink, 1.6);
    path('M8 -4 C13 -10 19 -8 19 -2 C19 4 12 5 8 3Z', '#ffe693', ink, 1.6);
    line('M-16 -8 Q-10 -18 -4 -8', '#fffbe0', 2);
  });
}

function treadBand(x: number, y: number, w: number, h: number, p: Paint, wheels: number) {
  rect(x, y, w, h, v(y, y + h, '#5d5a52', '#2c2933'), Math.min(10, h / 2), ink, 4);
  for (let i = 0; i < wheels; i++) {
    const r = h * 0.36;
    const cx = x + h * 0.44 + (i * (w - h * 0.88)) / Math.max(1, wheels - 1);
    dot(cx, y + h / 2, r, '#f7c85a', ink, 2.6);
    dot(cx, y + h / 2, r * 0.46, p.ink[2], ink, 2);
  }
  rect(x + 3, y + h * 0.2, w - 6, 2.4, '#a9a598');
  for (let i = 6; i < w - 6; i += 10) line(`M${x + i} ${y + h - 3} v3`, '#14131b', 1.6);
}

/** The box-art toy: side-on, nose left, dome turret, printed face, twin key behind. */
export function tinToy(p: Paint, rival = false) {
  const light = p.ink[0], mid = p.ink[1], dark = p.ink[2], shade = p.ink[3];
  oval(-8, 60, 124, 16, '#33241c2e', null, 0);

  treadBand(-118, 14, 236, 46, p, 4);

  // gun: a stubby tapered barrel out of the turret's front, brass collar at the root
  at(-24, -46, 1, -0.1, () => {
    path('M6 -17 L-92 -23 L-92 19 L6 15Z', steel(-92, 6), ink, 4.2);
    rect(-96, -25, 14, 46, '#f7c85a', 3, ink, 3.6);
    oval(-98, -3, 8, 15, '#2b2a36', ink, 2.6);
    oval(-98, -3, 4, 8, '#12111b', null, 0);
    line('M-88 -14 L-6 -9', '#fffce8', 3.4);
  });

  const hull = new Path2D();
  hull.roundRect(-124, -22, 240, 46, 11);
  c.fillStyle = v(-22, 24, mid, dark);
  c.fill(hull);
  c.strokeStyle = ink;
  c.lineWidth = 4.4;
  c.stroke(hull);
  rect(-120, -20, 232, 8, light, 5);
  rect(-120, 12, 232, 8, shade, 5);
  line('M-114 -22 H108', ink, 2.6);
  for (const x of [-92, -40, 30, 92]) dot(x, -8, 2.6, '#ffffffcc');

  winder(70, -62, 1.1, -0.38);

  const dome = new Path2D();
  dome.arc(-16, -62, 60, 0, Math.PI * 2);
  c.fillStyle = v(-122, -2, light, [0.14, mid], [0.6, dark], [0.88, shade]);
  c.fill(dome);
  c.strokeStyle = ink;
  c.lineWidth = 4.6;
  c.stroke(dome);
  c.save();
  c.clip(dome);
  path('M-76 -96 Q-16 -124 46 -92 L50 -80 Q-16 -108 -78 -78Z', light);
  path('M-72 2 Q-16 26 44 4 L44 30 Q-16 46 -72 26Z', shade);
  if (!rival) {
    for (const [a, len] of [
      [2.5, 52],
      [3.05, 58],
      [3.62, 56],
      [4.2, 54],
      [5.7, 52],
    ] as const)
      at(-16, -62, 1, a, () => path(`M14 -5 L${len} -9 L${len} 9 L14 5Z`, ink));
  } else {
    path('M-78 -46 Q-16 -22 46 -50 L46 -36 L-78 -30Z', cream);
    for (let i = 0; i < 2; i++) path(`M${-40 + i * 30} -84 l-12 16 l14 3 l-11 14`, ink, ink, 3);
  }
  c.restore();

  const face = new Path2D();
  face.roundRect(-56, -90, 82, 60, 24);
  c.fillStyle = cream;
  c.fill(face);
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke(face);
  if (!rival) {
    for (const x of [-32, 4]) {
      dot(x, -72, 6.4, ink);
      dot(x - 1.6, -75, 2, cream);
    }
    path('M-40 -58 Q-14 -46 16 -58 Q-14 -40 -40 -58Z', ink);
    path('M-30 -54 L-26 -46 L-22 -54Z M-12 -52 L-8 -45 L-4 -52Z M8 -54 L12 -46 L16 -54Z', cream);
    for (const [x, y] of [
      [-48, -60],
      [-48, -67],
      [26, -60],
      [26, -67],
    ])
      dot(x, y, 1.6, ink);
  } else {
    for (const x of [-30, 6]) {
      dot(x, -70, 9, cream, ink, 2.6);
      dot(x, -70, 4.6, ink);
      dot(x - 2.4, -73.4, 1.8, cream);
    }
    path('M-38 -52 Q-12 -42 14 -54 Q-12 -36 -38 -52Z', ink);
    path('M-24 -50 L-21 -44 L-18 -50Z M-6 -47 L-3 -42 L0 -47Z M10 -49 L13 -44 L16 -49Z', cream);
  }
  bevel(-56, -90, 82, 60, 24, '#ffffff90', '#00000026');
  screw(-44, -30, 3);
  screw(24, -30, 3);
  void oval;
  void G;
  void clip;
}

const sprites = new Map<string, HTMLCanvasElement>();

/** The play-scale toy, baked once per paint and seat, then turned into place. */
export function tankTop(p: Paint, seat: number) {
  const key = `${p.hull}|${seat}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = layer(96, 96, () => at(48, 50, 1, 0, () => tankArt(p, seat)));
    sprites.set(key, sprite);
  }
  c.drawImage(sprite, -48, -50);
}

/**
 * The play-scale toy, flat and legible: tracks either side, a lit hull, the
 * printed face on the turret, the twin key behind it.
 */
function tankArt(p: Paint, seat: number) {
  const light = p.ink[0], mid = p.ink[1], dark = p.ink[2], shade = p.ink[3];
  dot(1, 10, 19, '#2b24264d', null, 0);
  for (const side of [-1, 1]) {
    rect(side * 16 - 5.5, -16, 11, 32, '#33313b', 4, ink, 2);
    rect(side * 16 - 3.4, -13, 6.8, 26, '#5f5d55', 3);
    for (let j = -11; j < 15; j += 6) rect(side * 16 - 3.4, j, 6.8, 2.6, '#26242e', 1);
  }
  rect(-15, -17, 30, 35, mid, 7, ink, 2.4);
  rect(-15, -17, 30, 9, light, 6);
  rect(-15, 9, 30, 9, shade, 5);
  line('M-15 6 H15', ink, 1.4);
  for (const side of [-1, 1]) for (let i = 0; i < 2; i++) rect(side * 15 - (side > 0 ? 4 : 0), -3 + i * 5, 4, 2.2, dark, 1);

  rect(-4.4, -32, 8.8, 17, '#e9e6cf', 2, ink, 1.8);
  rect(-6.2, -33.5, 12.4, 5, dark, 2, ink, 1.6);
  line('M-3 -29 V-19', '#9d9b8c', 1.2);

  at(0, -21, 1, 0, () => {
    for (const side of [-1, 1]) path(`M${side * 5} -5 L${side * 13} -11 L${side * 12} -1Z`, dark, ink, 1.4);
    const face = new Path2D();
    face.roundRect(-12, -11, 24, 21, 8);
    c.fillStyle = v(-11, 10, light, mid);
    c.fill(face);
    c.strokeStyle = ink;
    c.lineWidth = 1.8;
    c.stroke(face);
    if (seat === 0) {
      path('M-7 -4 L-3 -2.6 L-7 -1.2Z M7 -4 L3 -2.6 L7 -1.2Z', ink);
      path('M-6 2 Q0 7 6 2 Q0 9 -6 2Z', cream, ink, 1.2);
      path('M-3.4 3.6 L-2.6 5.4 L-1.8 3.6Z M2.6 3.6 L1.8 5.4 L1 3.6Z', ink);
    } else {
      dot(-5, -3, 3, cream, ink, 1.2);
      dot(-5, -3, 1.5, ink);
      dot(5, -3, 3, cream, ink, 1.2);
      dot(5, -3, 1.5, ink);
      path('M-7 3.4 Q0 8 7 3.4 Q0 5.4 -7 3.4Z', ink);
      path('M-4.4 4 L-3.4 6.2 L-2.4 4Z M3.4 4 L4.4 6.2 L5.4 4Z', cream);
    }
  });

  at(0, 17, 1, 0.96, () => {
    for (const i of [-6.5, 6.5]) {
      dot(i, 1, 5, '#f7c85a', ink, 1.5);
      dot(i, 1, 2, '#3b2a12');
    }
    rect(-6.5, -1.4, 13, 3.4, '#e0a93a', 1.2, ink, 1);
  });
}

export { col };
