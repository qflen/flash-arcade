import { ink, white, mint, red, rand, resetSeed, at, G, oval, dot, box, path, clip, poly, text } from './pen';
export function cloud(x: number, y: number, s: number) {
  at(x, y, s, () => {
    path(
      'M-162 8 Q-158 0 -136 2 Q-118 -14 -99 -9 Q-83 -45 -54 -30 Q-30 -81 13 -55 Q27 -48 31 -34 Q68 -46 77 -15 Q105 -23 114 1 Q149 -1 157 10 L83 13 L94 17 L-58 16 L-32 12Z',
      G(-60, 15, '#fffef4', '#fcfffc', '#cfedf0'),
    );
    path(
      'M-107 1 Q-92 -35 -58 -23 Q-46 -49 -20 -48 Q-48 -41 -41 -19 Q-61 -18 -62 -9 Q-86 -15 -107 1Z',
      '#fffefa',
    );
    path('M-152 21 L-93 19 L-102 22Z M62 24 L125 20 L90 26Z M-95 31 L-53 29 L-70 32Z', '#effffe');
  });
}
export function daisy(x: number, y: number, s: number, a = 0) {
  at(
    x,
    y,
    s,
    () => {
      path('M0 0 Q20 48 -18 139', null, '#527e38', 6);
      path('M6 84 Q-33 75 -34 47 Q2 51 6 84 M9 59 Q11 27 49 21 Q36 53 9 59', '#7bb538', '#588d3c', 2);
      for (let i = 0; i < 11; i++)
        at(
          0,
          0,
          1,
          () => {
            oval(0, -22, 10, 22, G(-44, -9, '#fffdea', '#fffdf6', '#cfceb2'), '#b2b79e', 1.4);
            path('M-4 -24 L0 -9 L2 -26 L4 -19 L-4 -9', '#dfd7a5');
          },
          i * 0.571,
        );
      dot(0, 0, 17, G(-16, 14, '#ffef42', '#fdb523', '#ed861b'), '#c17c2a', 2);
      for (let j = 0; j < 12; j++) {
        let a = j * 2.4;
        dot(Math.cos(a) * j, Math.sin(a) * j, 1.7, '#f5d944');
      }
    },
    a,
  );
}
function bunting(x: number, y: number, w: number, d: number, angle: number) {
  at(
    x,
    y,
    1,
    () => {
      let f = (i: number) => 4 * d * i * (1 - i);
      path(`M0 0 Q${w / 2} ${2 * d} ${w} 0`, null, '#736052', 1.6);
      for (let i = 10, j = 0; i < w - 16; i += 29, j++)
        at(
          i,
          f(i / w),
          1,
          () => {
            poly([0, 0, 21, 0, 7, 26], ['#ea5c39', '#f6c525', '#0aaeb9', '#fff4c1'][j % 4]);
            poly([2, 2, 8, 19, 6, 4], '#ffffff70');
          },
          Math.atan((f((i + 21) / w) - f(i / w)) / 21),
        );
    },
    angle,
  );
}
function fan(x: number, y: number, s: number, t: number) {
  const col = ['#72af3a', '#e29841', '#db5044', '#5499a3', '#b2be49', '#aa7394', '#79b481'][t % 7],
    k = '#423545';
  at(
    x,
    y,
    s,
    () => {
      if (t % 3 === 0) {
        for (let i of [-1, 1]) {
          path(`M${i * 6} -4 l${i * 4} -13`, null, k, 2.8);
          dot(i * 10, -17, 4.7, white, k, 1.8);
          dot(i * 10, -16, 2, k);
        }
        oval(0, 0, 11, 9, col, k, 1.7);
        path('M-6 -2 Q1 7 6 -3 Q1 11 -6 -2', k);
      } else {
        if (t % 3 === 1)
          for (let i of [-1, 1]) {
            path(`M${i * 5} -4 l${i * 6} -14`, null, k, 1.7);
            dot(i * 11, -18, 2.7, k);
          }
        oval(0, 0, 13, 11, col, k, 1.6);
        for (let i of [-1, 1]) {
          dot(i * 6, t % 3 === 2 ? -8 : -3, 5, white, k, 1.4);
          oval(i * 5, t % 3 === 2 ? -7 : -3, 2, 3, k);
        }
        if (t % 2) oval(0, 5, 4, 3, k);
        else path('M-7 2 Q0 8 7 2', null, k, 1.5);
      }
      if (t % 4 === 0) {
        box(-13, 6, 26, 6, '#fbf3c2', k, 1.2);
        for (let j = -11; j < 12; j += 9) box(j, 6, 5, 6, '#c9383c');
      }
    },
    (rand() - 0.5) * 0.43,
  );
}
function boards() {
  box(0, 358, 960, 37, '#405a50');
  const ads = [
    ['MULCHMORE', '#d1eab8', '#367142'],
    ['GRUB   UNITED', '#6d3449', '#ffe8b7'],
    ['PEA SHOOT!', '#f0ce60', '#37643c'],
    ['DORIS’S MARROWS', '#346876', '#fff0c2'],
    ['WORM   FM', '#dc6f47', '#fff1c5'],
    ['MULCHMORE', '#d1eab8', '#367142'],
  ];
  for (let i = 0; i < 6; i++)
    at(160 * i, 361, 1, () => {
      let [t, b, f] = ads[i];
      box(1, 0, 158, 29, b, '#2e4552', 1);
      box(2, 1, 156, 2, '#ffffff97');
      text(t, 79, 15, 18, f, 139, f, 0.55, 0.12, i === 3 ? 'Georgia,serif' : undefined);
    });
  box(0, 391, 960, 3, '#24384287');
}
export function garden(menu = false) {
  resetSeed(9252);
  box(0, 0, 960, 390, G(0, 305, '#239de3', '#6bd4f6', '#b8eaf4', '#fff6cd'));
  cloud(79, 92, 0.99);
  cloud(223, 132, 0.59);
  cloud(504, 195, 1.39);
  cloud(845, 90, 1.24);
  cloud(635, 122, 0.4);
  for (let j = 0; j < 3; j++) {
    for (let i = -65; i < 1020; i += 26 + rand(22))
      oval(i, 277 + j * 25, 61, rand(64) + 44, ['#96cdac', '#70b39a', '#659a5f'][j]);
  }
  for (let x of [74, 244, 540, 789, 896])
    at(
      x,
      209 + rand(40),
      0.69 + rand(0.55),
      () => {
        box(-58, -7, 104, 80, '#edc490');
        box(22, -74, 15, 47, '#bc8470');
        box(19, -77, 21, 6, '#996e62');
        path('M-75 -6 L-23 -57 L28 -56 L66 -8Z', '#c46e51', '#91665b', 2);
        path('M-17 -54 L-64 -8 L-73 -8 L-22 -57 L23 -56Z', '#f4b76d');
        path('M-24 -54 L18 -4 L-64 -4Z', '#f3cf9f');
        path('M-71 -5 L-23 -54 L22 -4', null, '#fff1c5', 5);
        for (let i of [-43, -13, 19]) {
          box(i, 1, 16, 27, '#6693a1', '#fff1d4', 3);
          box(i + 7, 1, 2, 26, white);
          box(i, 13, 16, 2, white);
        }
        dot(-23, -21, 8, '#748d97', '#ffeed2', 3);
      },
      (rand() - 0.5) * 0.09,
    );
  for (let x = -10; x < 980; x += 24)
    at(
      x,
      219 + rand(22),
      1,
      () => {
        path('M0 77 L0 3 L10 -5 L22 3 L22 85', G(0, 76, '#e5b776', '#bc865a'), '#a7744d', 1.4);
        path('M4 61 L3 4 L9 -2 M15 12 L15 30', null, '#ffe6a3', 2);
        dot(11, 22, 2, '#946351');
      },
      (rand() - 0.5) * 0.12,
    );
  for (let x = -30; x < 1000; x += 15)
    dot(x, 263 + rand(14), 19 + rand(18), ['#8dbd3d', '#b8d73a', '#67a843'][Math.floor(rand(3))]);
  daisy(106, 165, 1.18, 0.11);
  daisy(47, 204, 0.84, -0.2);
  daisy(195, 210, 0.62, 0.4);
  daisy(868, 156, 1.33, -0.1);
  daisy(934, 203, 0.83, 0.46);
  daisy(699, 220, 0.59, -0.25);
  box(0, 120, 960, 170, G(120, 275, '#e6faff00', '#dcf3e344', '#f7f8dc47'));
  for (let inv of [false, true])
    at(
      inv ? 960 : 0,
      0,
      inv ? -1 : 1,
      () => {
        path('M16 299 L34 56 M236 290 L241 157', null, '#734f44', 5);
        path('M17 299 L35 56 M237 290 L242 157', null, '#ffc872', 2);
        dot(34, 56, 5.5, '#e8a34c', '#745039', 1);
        path('M35 62 Q63 53 81 69 L64 70 L74 81 Q55 72 33 81Z', inv ? '#e14531' : '#1097a2', '#734535', 1);
        bunting(33, 80, 226, 19, 0.37);
        bunting(241, 163, 272, 33, 0.062);
      },
      0,
      1,
    );
  for (let j = 0; j < 4; j++) {
    let y = 280 + j * 24;
    box(0, y - 3, 960, 28, G(y - 4, y + 26, '#5a3d3d', '#b67e4c', '#e8a95a'));
    for (let x = -5; x < 990; x += 15 + j * 2.4) {
      fan(x, y - 4 + rand(7), 0.65 + j * 0.096, Math.floor(rand(30)));
    }
    box(0, y + 5, 960, 6, '#916443', '#492f38', 1);
    box(0, y + 5, 960, 1.5, '#ffe09b');
  }
  for (let [x, t, b, f, a] of [
    [179, 'GO CLOD!', '#fff4ab', '#126954', -0.16],
    [771, 'PIP! PIP!', '#ffe8a0', '#b14139', 0.09],
    [menu ? 495 : 363, 'GOAL?', '#fffbea', '#63412b', -0.08],
  ] as const)
    at(
      x,
      291,
      1,
      () => {
        box(-3, 0, 6, 31, '#a57542', ink, 1);
        box(-41, -16, 82, 28, b, ink, 2);
        text(t, 0, -2, 18, f, 75, f, 0.5, 0.13);
      },
      a,
    );
  for (let [x, y, a, t] of [
    [242, 315, -0.17, mint],
    [489, 336, 0.09, red],
    [598, 293, -0.18, red],
    [149, 334, 0.09, mint],
    [803, 349, 0.07, red],
  ] as const) {
    at(
      x,
      y,
      1,
      () => {
        path('M-18 11L-23 -7M18 11L23 -7', null, '#412332', 4);
        path('M-26 -1V-12H26V-1L31 6L22 9L18 -3Q0 0 -19 -3L-22 9L-31 6Z', t[2], ink, 1.4);
        for (let j = -2; j <= 2; j++) box(j * 11 - 2, -11, 4, 8, white);
      },
      a,
    );
  }
  boards();
  box(0, 245, 960, 149, G(245, 394, '#48655d30', '#43556599', '#4b796e66'));
}
export function grass() {
  box(0, 394, 960, 146, G(394, 541, '#619639', '#b0d532', '#8cc52b', '#5aab32', '#347f38'));
  for (let i = -6; i < 6; i += 2)
    poly(
      [480 + i * 93, 394, 480 + (i + 1) * 93, 394, 480 + (i + 1) * 228, 540, 480 + i * 228, 540],
      '#377f3538',
    );
  box(0, 394, 960, 7, G(394, 401, '#2f5a32ab', '#44682300'));
  for (let j = 0; j < 2000; j++) {
    let x = rand(960),
      y = rand(145) + 394;
    box(x, y, rand(6) + 1, rand(2) + 0.45, j % 2 ? '#f9f86042' : '#385c3524');
  }
  let chalk = '#f7fecdd9';
  oval(480, 461, 139, 30, null, chalk, 3.5);
  box(478, 404, 4, 123, chalk);
  box(0, 404, 960, 2.5, chalk);
  dot(480, 461, 5, chalk);
  for (let inv of [0, 1])
    at(inv ? 960 : 0, 0, inv ? -1 : 1, () => path('M-4 425 L176 425 L78 511', null, chalk, 3), 0, 1);
  for (let j = 0; j < 180; j++) {
    let x = rand(960),
      y = rand(44) + 485;
    at(x, y, 0.3 + rand(0.67), () =>
      path('M-8 0 L-14 -9 L-3 -2 L-6 -15 L0 -4 L8 -10 L5 -2 L14 -7 L7 1Z', j % 3 ? '#347a3b88' : '#d4e83c99'),
    );
  }
}
export function goal(inv: number) {
  at(
    inv ? 960 : 0,
    0,
    inv ? -1 : 1,
    () => {
      oval(45, 468, 75, 9, '#173c367d');
      let p = path('M-18 464 L5 313 L96 302 L96 464Z', '#1d435777', '#183547', 3);
      clip(p, () => {
        for (let j = -22; j < 24; j++) {
          let y = 304 + j * 17;
          path(`M-15 ${y} l135 -155 M-15 ${y} l135 155`, null, '#fff7d0b8', 1.9);
        }
      });
      path('M-11 460 Q32 404 9 326 Q-7 297 35 300 L95 300 L95 466', null, ink, 15);
      for (let i = 0; i < 3; i++)
        path(
          `M-11 460 Q32 404 9 326 Q-7 ${297 - i} 35 ${300 - i} L${95 - i} ${300 - i} L${95 - i} 466`,
          null,
          ['#508719', '#abe11f', '#f3ff92'][i],
          [11, 7, 2][i],
        );
      for (let y = 315; y < 452; y += 28) {
        box(89, y, 12, 14, inv ? '#f44a20' : '#04beb4', ink, 1.4);
        box(91, y + 1, 2, 11, '#fff9');
        box(89, y + 14, 12, 14, white, ink, 1.4);
      }
      path(
        'M36 301 Q10 273 0 265 Q37 253 46 294 Q49 248 74 252 Q76 277 44 301Z',
        G(252, 300, '#baf821', '#3c9a2b'),
        ink,
        3,
      );
      path(
        'M77 304 Q56 279 67 253 L82 260 L95 240 L108 263 L130 249 Q133 299 100 305Z',
        G(248, 300, '#ffea52', '#fc6d1c', '#d12638'),
        ink,
        3.4,
      );
      path('M67 254 Q104 268 100 303 Q69 299 67 254Z', G(256, 300, '#ffb022', '#ed3028', '#af1633'), ink, 2);
      path('M73 261 Q73 281 86 289 L77 264 M117 266 L110 287 L124 259Z', '#fff392');
      path('M95 298 Q84 278 67 290 Q79 306 96 307 Q116 307 121 292 Q105 286 95 298Z', '#87cb29', ink, 2.5);
      path(
        'M62 471 Q67 452 43 439 Q70 433 85 458 Q70 428 91 421 Q101 448 99 458 Q108 435 129 438 L104 471Z',
        G(424, 471, '#daf042', '#399721'),
        ink,
        2.5,
      );
    },
    0,
    1,
  );
}
