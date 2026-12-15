import { at, c, chrome, clip, crimp, cream, dot, G, ink, layer, line, path, R, rect, screen, screw, v, wear } from './pen';

export type Paint = { ink: string[]; panel: string[]; hull: string };

export const PAINTS: Record<string, Paint> = {
  tiger: {
    ink: ['#ffeeb0', '#ffd35e', '#f2912b', '#b9552a', '#6d2823'],
    panel: ['#fff3bd', '#ffd97a', '#f2a444', '#c46a33'],
    hull: '#2a2826',
  },
  shark: {
    ink: ['#e2f8f4', '#84d8e2', '#31a7bb', '#2b6a8b', '#1d3b54'],
    panel: ['#eafaf6', '#9fe2e8', '#45b4c6', '#2c7896'],
    hull: '#26262c',
  },
  brass: {
    ink: ['#fff8c4', '#f5d269', '#c19238', '#8a5c22', '#4c3316'],
    panel: ['#ffeeb0', '#e8c364', '#b98b34'],
    hull: '#332a22',
  },
  plum: {
    ink: ['#ffdcef', '#f391c6', '#c5498f', '#8a2f66', '#4a1c3a'],
    panel: ['#ffe3f2', '#f7aed4', '#cf6aa4'],
    hull: '#2c2028',
  },
  tin: {
    ink: ['#f2f0e7', '#cdcabf', '#a5a299', '#7c7972', '#565349'],
    panel: ['#efece1', '#cbc7ba', '#a6a295'],
    hull: '#3d3b34',
  },
  moss: {
    ink: ['#eafbc8', '#b8dc70', '#79a83f', '#4a6f2e', '#27381c'],
    panel: ['#f2ffd8', '#c9e687', '#8fb552'],
    hull: '#262b20',
  },
};

const bounds = new Map<string, { x: number; y: number; w: number; h: number }>();

/** The drawn extent of a toy at scale 1, measured once from its own pixels. */
export function toyBounds(paint: Paint, flip = false) {
  const key = `${paint.hull}:${flip}`;
  const cached = bounds.get(key);
  if (cached) return cached;
  const size = 460;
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

export function winder(x: number, y: number, s = 1, a = 0) {
  at(x, y, s, a, () => {
    rect(-8, -4, 16, 61, v(-4, 57, '#fff6c0', '#e2ae52', '#9a6a2c'), 2, ink, 4);
    const key =
      'M0 -11 C-52 -71 -76 47 -8 14 L-8 22 H8 V14 C77 46 54 -71 0 -11Z M-16 -6 C-22 11 -43 5 -37 -10 C-32 -22 -23 -15 -16 -6Z M16 -6 C23 -16 33 -20 37 -9 C42 6 21 9 16 -6Z';
    at(4, 4, 1, 0, () => path(key, '#8f5a26', ink, 5));
    path(key, v(-32, 57, '#f7ab2e', '#ffe98d', '#f9b13a', '#a9651c', '#ffe070'), ink, 4);
    line('M-45 -10 Q-35 -39 -9 -16 M7 -15 Q29 -38 42 -16 M-3 0 L-3 18', '#fffbd0', 3);
    line('M-41 9 Q-30 22 -12 5 M11 4 Q26 19 39 10', '#f3bc3c', 2);
  });
}

function wheel(x: number, y: number, r: number, p: Paint) {
  at(x, y, r / 36, 0, () => {
    dot(0, 0, 36, v(-36, 72, '#9c9a86', '#4a3a3c', ink), ink, 4);
    dot(0, 0, 29, v(-30, 60, p.ink[0], p.ink[2], p.ink[4], p.ink[3]), ink, 3);
    dot(0, 0, 22, null, p.ink[4], 2);
    for (let i = 0; i < 6; i++)
      at(0, 0, 1, (i * Math.PI) / 3, () => {
        dot(0, -16, 4, p.ink[0]);
        dot(0, -17, 4.5, ink);
      });
    dot(0, 0, 9, v(-10, 20, ...chrome), ink, 3);
    dot(-2, -3, 2, cream);
  });
}

function tread(x: number, y: number, s: number, a: number, p: Paint) {
  at(x, y, s, a, () => {
    path(
      'M6 1 L173 -6 C219 -10 244 30 214 65 L172 97 Q161 106 144 107 L24 107 Q6 106 -6 98 L-45 76 Q-74 53 -61 22 Q-53 0 -25 0Z',
      v(0, 108, '#767a70', '#302d36', '#47464f', '#161720', '#282331'),
      ink,
      6,
    );
    for (let i = 0; i < 8; i++) {
      const px = [-56, -63, -66, -64, -59, -50, -40, -28][i];
      const py = [7, 17, 30, 45, 58, 69, 79, 87][i];
      at(px, py, 1, 0.06 * i - 0.28, () => {
        path('M0 -2 L52 2 L57 11 L0 7Z', v(-2, 11, i < 2 ? '#e0dcba' : '#868683', '#36333d', '#252532'), ink, 2);
        line('M4 0 L18 1 M21 1 L41 3', '#e9e9cc', 1.5);
      });
    }
    path('M-12 50 Q-13 7 37 5 L181 0 C225 0 236 41 208 64 L172 93 Q164 100 148 100 H40 Q-6 98 -12 50Z', '#141a26', '#79776a', 3);
    crimp(-40, 44, 96, 6);
    for (let i = 0; i < 10; i++) rect(29 + i * 13, 102, 6, 4, '#4f4e58', 1);
    for (let i = 0; i < 4; i++)
      at(173 + i * 12, 97 - i * 10, 1, -0.68, () => rect(0, -4, 9, 6, '#66656b', 1, ink, 1.5));
    wheel(184, 35, 29, p);
    wheel(139, 63, 32, p);
    wheel(90, 65, 30, p);
    wheel(37, 53, 42, p);
    path('M39 15 Q103 22 201 8 L219 23 Q128 28 25 33Z', '#141a2699');
  });
}

/** The box-art toy, three-quarter, nose to the left. */
export function tinToy(p: Paint, rival = false) {
  const body = v(167, 102, p.ink[0], p.ink[1], p.ink[2], p.ink[3], p.ink[4]);
  tread(99, 190, 0.94, 0.12, p);
  path('M49 198 L193 171 L424 211 L380 284 L160 281 L60 246Z', v(180, 94, ...p.ink), ink, 6);
  path('M64 217 L191 240 L196 273 L48 238Z', v(202, 258, p.ink[2], p.ink[4]), ink, 4);
  for (let i = 0; i < 6; i++)
    at(79 + i * 12, 230 + i * 2, 1, 0.18, () => {
      rect(-3, -5, 6, 19, p.ink[1], 3);
      rect(-4, -7, 7, 20, ink, 3);
    });
  tread(220, 216, 1.04, -0.04, p);
  path(
    'M31 200 Q37 179 64 175 L267 153 Q311 152 351 165 L434 193 L457 221 L446 231 L183 238 L146 219 L34 213Z',
    body,
    ink,
    6,
  );
  path('M42 194 L180 202 L427 194 L337 163 L187 158 L61 178Z', v(161, 46, p.ink[0], p.ink[1], p.ink[2]), ink, 2);
  path('M182 204 L431 195 L451 219 L189 227Z', v(193, 37, p.ink[0], p.ink[2], p.ink[3]), ink, 3);
  line('M37 198 L173 206 M192 206 L428 197 L440 211', cream, 4);
  line('M193 231 L447 224 M41 207 L143 215', p.ink[2], 3);
  path('M229 207 L304 204 L265 218 L218 219 Z M409 200 L420 200 L404 218 L391 218Z M388 201 L398 201 L382 218 L369 219Z', cream);
  const head = new Path2D();
  head.ellipse(110, 206, 16, 14, 0, 0, Math.PI * 2);
  c.fillStyle = v(190, 221, ...chrome);
  c.fill(head);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke(head);
  dot(110, 206, 10, R(104, 201, 14, '#fffef1', '#ffeead', '#f5a41b'), ink, 2);
  for (const x of [206, 354, 431]) screw(x, 216 - (x - 206) * 0.035, 4);
  path('M70 190 Q123 157 327 177 L396 193 Q162 216 70 190', '#32202bb0');
  const ring = new Path2D();
  ring.ellipse(219, 180, 134, 20, 0, 0, Math.PI * 2);
  c.fillStyle = v(155, 47, ...chrome);
  c.fill(ring);
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.stroke(ring);

  if (rival) path('M202 82 Q227 16 316 17 Q257 56 281 98Z', v(15, 80, ...p.ink), ink, 6);
  else {
    path('M122 108 Q116 12 144 39 L202 83Z', v(43, 60, ...p.ink), ink, 6);
    path('M130 88 L135 51 L165 79Z', ink);
  }
  if (rival) winder(335, 62, 0.89, 0.56);
  else winder(295, 42, 1.02, 0.24);
  const dome = new Path2D();
  dome.moveTo(82, 166);
  dome.bezierCurveTo(81, 116, 116, 82, 154, 64);
  dome.bezierCurveTo(196, 47, 265, 49, 307, 82);
  dome.bezierCurveTo(342, 109, 349, 140, 349, 174);
  dome.bezierCurveTo(339, 199, 106, 203, 82, 166);
  dome.closePath();
  c.fillStyle = G(179, 61, 161, 201, p.ink[0], [0.16, p.ink[1]], [0.48, p.ink[2]], [0.73, p.ink[3]], [0.93, p.ink[4]], p.ink[2]);
  c.fill(dome);
  c.strokeStyle = ink;
  c.lineWidth = 6;
  c.stroke(dome);
  c.save();
  c.clip(dome);
  path('M85 114 Q175 57 330 105 L343 138 Q178 103 92 148Z', G(86, 114, 56, 148, p.ink[0] + 'be', p.ink[0] + '00'));
  path('M319 69 Q370 157 322 193 L360 185 L355 87Z', p.ink[4] + '90');
  line('M97 161 Q164 195 345 168 M335 134 L341 164', p.ink[1], 3);
  if (!rival)
    path(
      'M143 54 L165 57 L169 93 L154 75 L155 82Z M181 52 L217 59 L203 78 L205 70 L191 85 L193 70Z M261 49 L292 67 L247 102 L258 77 L238 84Z M349 97 L302 113 L315 113 L286 128 L346 116Z M354 127 L313 141 L326 141 L301 153 L354 145Z M354 167 L305 170 L324 179 L345 177Z',
      ink,
    );
  else {
    path('M117 133 Q229 182 343 140 L353 199 L91 198Z', cream);
    for (let i = 0; i < 3; i++) at(292 + i * 14, 112 + i * 2, 1, 0, () => path('M5 0 Q-16 11 1 31 Q-4 12 5 0', ink));
  }
  line('M127 86 Q167 59 234 68 M248 69 L267 74', '#fffbd6', 5);
  for (let i = 0; i < 3; i++) line(`M${304 + i * 4} 102 l7 -7`, '#fff4c0', 1);
  wear(99, 65, 241, 123, 130);
  path('M314 157 Q321 150 328 157 Q321 167 314 157', v(153, 10, '#451829ad', '#a5392344', '#fff7b8da'));
  line('M313 155 l6 -2 M320 163 l5 -2', cream, 1);
  c.restore();
  if (!rival) {
    path('M258 88 Q318 16 321 53 Q327 95 304 103', G(0, 48, 48, 103, ...p.ink), ink, 5);
    path('M273 89 Q311 46 311 60 Q313 91 299 96Z', ink);
    line('M281 69 Q301 46 311 45', cream, 3);
  }
  if (rival) {
    path('M159 135 Q185 163 282 133 Q210 206 159 135Z', ink, ink, 4);
    path('M176 146 L192 161 L198 149 L212 166 L218 149 L230 162 L239 145 L248 155 L259 140Z', cream);
    dot(214, 110, 21, cream, ink, 5);
    dot(206, 113, 12, ink);
    dot(204, 107, 3, cream);
  } else {
    path('M142 136 Q189 110 233 145 L284 136 Q251 204 172 170Z', cream, ink, 4);
    path('M160 141 Q215 157 280 135 Q224 201 160 141Z', '#7f2029', ink, 3);
    path('M181 146 L195 165 L201 149 L212 160 L219 148 L228 159 L235 146 L243 159 L253 142 L267 140Z', '#fffdf0', ink, 2);
    path('M179 99 Q196 100 236 126 C201 139 183 127 179 99Z', '#fffdf0', ink, 4);
    const eye = new Path2D();
    eye.ellipse(193, 113, 7.7, 11, 0, 0, Math.PI * 2);
    c.fillStyle = ink;
    c.fill(eye);
    dot(196, 109, 2.6, '#fffdf0');
    path('M168 87 Q191 96 244 126 L253 122 L244 133 L221 123 Q176 111 168 87Z', ink);
    path('M220 118 L269 106 L249 117 L259 117 L239 124Z M241 129 L264 126 L249 132Z', ink);
    for (let i = 0; i < 3; i++) dot(187 + i * 8, 135 + (i % 2) * 4, 1.8, ink);
  }
  screw(293, 163, 6);
  at(129, 132, 1, -0.32, () => {
    const mantlet = new Path2D();
    mantlet.ellipse(0, 0, 34, 41, 0, 0, Math.PI * 2);
    c.fillStyle = G(-32, 0, 68, 0, ...chrome);
    c.fill(mantlet);
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.stroke(mantlet);
    const hole = new Path2D();
    hole.ellipse(-8, -1, 24, 35, 0, 0, Math.PI * 2);
    c.fillStyle = ink;
    c.fill(hole);
    path(
      'M-9 -21 L-94 -31 L-94 30 L-9 21 Q6 5 -9 -21Z',
      v(-31, 63, '#2f3042', '#a9c0c3', '#fdfbc4', '#667a84', '#3e404f', '#212538', '#69767e'),
      ink,
      5,
    );
    path('M-48 -25 Q-33 -12 -45 24 L-65 27 Q-53 -4 -67 -27Z', v(-26, 54, ...p.ink), ink, 3);
    line('M-75 -13 L-21 -12', '#fffde6', 4);
    path('M-68 -35 L-103 -37 L-106 39 L-68 36 C-47 31 -44 -24 -68 -35Z', v(-35, 74, ...p.ink), ink, 5);
    line('M-96 -20 L-65 -19', cream, 4);
    const muzzle = new Path2D();
    muzzle.ellipse(-103, 1, 29, 38, 0, 0, Math.PI * 2);
    c.fillStyle = G(-37, 0, 78, 0, ...chrome);
    c.fill(muzzle);
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.stroke(muzzle);
    const bore = new Path2D();
    bore.ellipse(-104, 1, 20, 29, 0, 0, Math.PI * 2);
    c.fillStyle = G(-27, 0, 56, 0, ink, '#141224', '#41445a');
    c.fill(bore);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke(bore);
    path('M-120 18 Q-105 33 -88 9 Q-99 39 -120 18', '#829095');
  });
}

const sprites = new Map<string, HTMLCanvasElement>();

/** The play-scale toy, baked once per paint and seat, then turned into place. */
export function tankTop(p: Paint, seat: number) {
  const key = `${p.hull}|${seat}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    sprite = layer(96, 96, () => at(48, 52, 1, 0, () => tankArt(p, seat)));
    sprites.set(key, sprite);
  }
  c.drawImage(sprite, -48, -52);
}

/**
 * The play-scale toy: nose up, tracks down the sides, the printed face on the turret.
 */
function tankArt(p: Paint, seat: number) {
  const dark = '#1d1b25';
  const shadow = new Path2D();
  shadow.ellipse(2, 8, 21, 18, 0, 0, Math.PI * 2);
  c.fillStyle = '#221f142b';
  c.fill(shadow);
  for (const side of [-1, 1]) {
    rect(side * 21 - 4.5, -15, 9, 34, v(-15, 34, '#7b7862', '#2b2934', '#3a3536', dark), 3, ink, 1.6);
    for (let j = -12; j < 18; j += 7) rect(side * 21 - 3.4, j, 6.8, 3.4, dark, 1);
    rect(side * 21 - 2.4, -13, 1.6, 30, '#a9a389');
  }
  rect(-17, -14, 34, 36, v(-14, 36, p.ink[1], p.ink[2], p.ink[3], p.ink[4], p.ink[3]), 6, ink, 2.2);
  clip(rect(-17, -14, 34, 36, null, 6), () => {
    rect(-17, -14, 34, 8, p.panel[1], 0);
    line('M-17 -6 H17', cream, 1.4);
    rect(-17, -12, 34, 1.4, p.panel[0], 0);
    rect(-17, 13, 34, 9, p.ink[3], 0);
    line('M-17 12 H17', cream, 1.2);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) rect(side * 17 - (side > 0 ? 5 : 0), -4 + i * 6, 5, 2.6, p.ink[3], 1);
    screen(-17, -7, 34, 19, '#5a3b2a20', 4);
    wear(-17, -14, 34, 36, 24, '#fffbe0b0', '#3a23201a');
  });
  screw(-11, 17, 3);
  screw(11, 17, 3);
  rect(-5.6, -33, 11.2, 22, G(-5.6, -33, 5.6, -11, '#e6e4c9', '#8f9a97', '#3f4049', '#22222c'), 1.6, ink, 2);
  rect(-7.4, -34.5, 14.8, 6, v(-34, -28, p.ink[1], p.ink[3]), 1.6, ink, 1.8);
  rect(-5.2, -33, 10.4, 2, cream);
  rect(-5.2, -21, 10.4, 2.4, '#2b2b36');
  at(0, -20, 1, 0, () => {
    for (const side of [-1, 1]) {
      path(`M${side * 6} -6 L${side * 15} -13 L${side * 14} -2Z`, p.ink[2], ink, 1.4);
      path(`M${side * 8} -6 L${side * 13} -10 L${side * 12} -4Z`, p.ink[0]);
    }
    const face = new Path2D();
    face.roundRect(-13, -11, 26, 22, 9);
    c.fillStyle = v(-11, 11, p.ink[0], p.ink[1], p.ink[2]);
    c.fill(face);
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.stroke(face);
    c.save();
    c.clip(face);
    for (const [y, w] of [[-9, 9], [-4, 11], [2, 7]]) {
      for (const side of [-1, 1]) rect(side * 13 - 1, y, w * side, 2.4, ink, 0);
    }
    c.restore();
    if (seat === 0) {
      path('M-8 -5 L-3 -3.4 L-8 -1.8Z M8 -5 L3 -3.4 L8 -1.8Z', ink);
      dot(-6, -4.6, 1, cream);
      dot(6, -4.6, 1, cream);
      path('M-7 3 Q0 8 7 3 Q0 10 -7 3Z', cream, ink, 1.2);
      path('M-4 4.6 L-3 6.4 L-2 4.6Z M2 4.6 L3 6.4 L4 4.6Z', ink);
    } else {
      dot(-5.4, -3, 3.2, cream, ink, 1.2);
      dot(-5.4, -3, 1.5, ink);
      dot(5.4, -3, 3.2, cream, ink, 1.2);
      dot(5.4, -3, 1.5, ink);
      path('M-8 4 Q0 9 8 4 Q0 6.4 -8 4Z', ink);
      path('M-5 4.4 L-4 6.6 L-3 4.4Z M3 4.4 L4 6.6 L5 4.4Z', cream);
      for (const side of [-1, 1]) path(`M${side * 10} -1 l${side * 3} 3 l${-side * 3} 3`, ink, ink, 1);
    }
  });
  at(0, 19, 1, 0.94, () => {
    rect(-1.2, -4, 2.4, 8, '#c8912f');
    for (const i of [-7.5, 7.5]) {
      dot(i, 1.4, 5.6, v(-4, 7, '#fff4b6', '#e2af52', '#96672a'), ink, 1.5);
      dot(i, 1.4, 2.6, '#2a1d14');
      dot(i - 1.8, -2.4, 1.1, cream);
    }
    rect(-7.4, -2.2, 14.8, 4.6, v(-3, 3, '#ffe293', '#c99539'), 1.4, ink, 1.2);
  });
}
