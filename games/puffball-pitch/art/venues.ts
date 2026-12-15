import {
  at,
  box,
  c,
  clip,
  dot,
  G,
  H,
  ink,
  layer,
  oval,
  path,
  R,
  rand,
  resetSeed,
  text,
  W,
  white,
} from './pen';
import { garden, goal, grass } from './stadium';

const fields: HTMLCanvasElement[] = [];

export function venue(arena: number): void {
  fields[arena] ??= layer(W, H, () => drawGround(arena));
  c.drawImage(fields[arena], 0, 0);
}

export function drawGround(arena: number) {
  if (!arena) garden();
  else {
    resetSeed(1846);
    if (arena === 1) glasshouse();
    else common();
    stands(arena === 1);
  }
  grass();
  goal(0);
  goal(1);
}

function panes() {
  box(0, 0, W, 285, G(0, 260, '#437ca6', '#70b5d1', '#b4e5e8', '#e5f4da'));
  for (let x = -30; x < W + 60; x += 32 + rand(65))
    oval(x, 229 + rand(17), 47 + rand(50), 38 + rand(60), '#639faa45');
  for (let x = -30; x < W + 60; x += 20 + rand(28)) oval(x, 254, 30 + rand(33), 29 + rand(53), '#408e8d5c');
  for (let x = 0; x < W; x += 160) {
    box(x, 0, 80, 245, '#e4fffc14');
    at(x, rand(48), 1, () => {
      path('M-38 185L52 -56H80L-27 201ZM-21 198L81 -48H91ZM72 182L153 -31H172Z', '#edffff35');
    });
  }
  for (let i = 0; i < 240; i++) {
    const x = rand(W),
      y = rand(221);
    at(x, y, 0.3 + rand(0.84), () => {
      if (i % 7 === 0) path('M-2 -3Q1 -13 0 -48L2 -4Z', '#efffff52');
      path('M0 -6Q-6 2 -1 4Q5 5 3 0Z', '#4088a855', '#dcfffc99', 1);
      oval(-0.7, -0.4, 1, 1.6, '#f7ffffd4');
    });
  }
  for (const x of [0, 320, 640, 960])
    at(x, 0, 1, () => {
      const arch = 'M-160 155C-160 -9 160 -9 160 155';
      path(
        'M-160 155H160 M-80 155V263 M80 155V263 M0 155V263 M-119 72L0 155L119 72 M0 32V155',
        null,
        '#548da5',
        5,
      );
      path(
        'M-160 152H160 M-78 155V263 M82 155V263 M2 155V263 M-118 69L0 152L118 69 M2 32V155',
        null,
        '#e0faf7',
        2,
      );
      path('M-160 0H160V155C160 -9 -160 -9 -160 155Z', '#2f6c8561');
      path(arch, null, '#416f87', 12);
      path(arch, null, '#87bebb', 7);
      path(arch, null, '#daf6e8', 2);
      path('M-34 155C-34 117 34 117 34 155Z', '#8cc7d0', '#467f91', 4);
      path('M0 152Q-16 139 0 131Q16 139 0 152M-4 152Q-17 153 -21 141ZM4 152L21 141Q17 153 4 152', '#d9f9ee');
      box(151, -4, 18, 269, '#578c96', '#38667e', 2);
      box(154, 0, 4, 256, '#9cd3cc');
      box(163, 0, 3, 256, '#33687a');
      for (const y of [22, 155]) {
        box(146, y - 10, 28, 18, G(y - 10, y + 8, '#bcdfce', '#7cafa9', '#386577'), '#38667e', 2, 3);
        dot(160, y - 2, 4, '#e0bc70', '#416176', 1.6);
      }
    });
  box(0, 0, W, 265, G(0, 260, '#4a8cb500', '#aedee833', '#d1eee7ae'));
}

function heart(x: number, y: number, s: number, angle: number, light: boolean) {
  at(
    x,
    y,
    s,
    () => {
      path(
        'M0 0C-11 -11 -24 -1 -17 11Q-11 21 2 27Q20 10 17 2Q13 -7 0 0Z',
        G(-5, 28, light ? '#c8dc4f' : '#90ce4f', light ? '#84b53d' : '#399859', '#368050'),
        '#376b47',
        1.7,
      );
      path('M1 25L-2 10L-12 4L-2 7L-1 1L2 11L12 3L2 15Z', '#d5f078');
      path('M-15 6Q-14 -3 -7 0Q-12 2 -15 6', '#f5ffae');
    },
    angle,
  );
}

function blossom(x: number, y: number, s: number, angle: number) {
  at(
    x,
    y,
    s,
    () => {
      path(
        'M-2 0Q-19 -3 -13 -17Q-10 -22 -4 -17Q0 -27 7 -20Q20 -20 12 -8Q9 -1 -2 0Z',
        G(-22, 0, '#ffb583', '#fb6152', '#c13c51'),
        '#a64345',
        1.4,
      );
      path('M-3 -1L-10 -13L-3 -8L0 -17L2 -8L10 -13L3 -2Z', '#ffcb40');
      path('M0 4Q-7 2 -9 -4L-1 -2L7 -5Q6 1 0 4Z', '#397343');
    },
    angle,
  );
}

function basket(x: number, y: number, s: number) {
  at(x, y, s, () => {
    const hanging = 'M0 -154V-86L-51 4M0 -86L51 4';
    path(hanging, null, '#314f5d', 5);
    path(hanging, null, '#d6c49a', 1.8);
    oval(0, -88, 5, 9, null, '#4b5054', 3);
    for (let j = -2; j <= 2; j++) heart(j * 17, -4, 1.15, 3.14 + j * 0.54, j % 2 === 0);
    path(
      'M-52 -2Q-45 46 -25 49Q0 54 25 49Q45 46 52 -2Z',
      G(4, 50, '#a9443e', '#ed8a4f', '#af4a39'),
      '#683e46',
      2.7,
    );
    path('M-50 1Q-23 24 21 21Q39 21 47 12Q43 44 20 48Q35 39 35 26Q-17 28 -44 21Z', '#88373e7d');
    path('M-41 19Q0 31 41 19L38 26Q0 37 -38 26Z M-30 31Q-25 44 -18 45L-21 33Z', '#ffcc80');
    box(-57, -7, 114, 16, G(-7, 9, '#ffda90', '#e98546', '#c14d3b'), '#673846', 2.6, 5);
    for (let i = -2; i < 3; i++) {
      blossom(i * 19, -14 - rand(10), 0.8 + rand(0.5), i * 0.44);
      heart(i * 16, -8, 0.72 + rand(0.4), -i * 0.45, i % 2 === 0);
    }
    for (const side of [-1, 1])
      at(
        0,
        0,
        side,
        () => {
          path('M43 1Q72 -8 63 24C42 76 96 57 72 88Q62 97 64 86Q67 82 69 87', null, '#397752', 2.5);
          for (const [ox, oy, a] of [
            [48, -1, -1.6],
            [63, 14, 0.49],
            [60, 25, -1.1],
            [58, 40, 0.84],
            [61, 52, -0.86],
            [69, 63, 0.65],
          ])
            heart(ox, oy, 1.1 - oy / 123, a, a > 0);
        },
        0,
        1,
      );
  });
}

function broadLeaf(x: number, y: number, s: number, angle: number) {
  at(
    x,
    y,
    s,
    () => {
      path(
        'M0 1Q-5 -22 -29 -38Q-43 -53 -38 -71L-21 -62Q-39 -80 -29 -99L-15 -88Q-23 -112 -4 -126Q27 -113 24 -90L14 -84Q36 -91 35 -65L16 -55Q39 -59 31 -40Q26 -25 0 1Z',
        G(-123, 0, '#92ce50', '#36a264', '#175e5a'),
        '#25575b',
        2.6,
      );
      path('M-4 -120Q2 -62 0 1Q33 -33 31 -46L9 -46L32 -67L8 -70L22 -94L7 -90Z', '#1a646052');
      path(
        'M-1 0L-7 -49L-32 -64L-7 -55L-9 -76L-26 -94L-8 -84L-5 -117L-2 -73L19 -83L-2 -67L1 -44L28 -51L2 -37Z',
        '#c0e865',
      );
      path('M-17 -103Q-14 -114 -6 -119L-14 -104ZM3 -116Q19 -106 21 -96Q11 -109 3 -108Z', '#e2f497');
      oval(-19, -72, 4, 4.8, '#96d8ba', '#347962', 1);
      dot(-20, -73, 1.6, '#eefeff');
    },
    angle,
  );
}

function glasshouse() {
  panes();
  for (let x = -20; x < W; x += 96) {
    for (let i = 0; i < 8; i++) {
      const y = 207 + rand(18);
      const dx = x + rand(86);
      heart(dx, y + 11, 0.87, 2 + rand(2.5), i % 3 === 0);
      if (i % 3 === 0) blossom(dx, y, 0.64, rand(1.5) - 0.75);
    }
    box(x, 221, 96, 51, G(221, 267, '#854844', '#e89e6d'), '#814e4c', 1.5);
    box(x - 2, 218, 97, 9, '#e59e6a', '#9c5f45', 2);
    path(`M${x + 5} 236l50 -3 -32 4ZM${x + 8} 220h52l-46 2Z`, '#fcd298');
    if (rand() < 0.5)
      at(
        x + 66,
        200,
        0.72,
        () => {
          path('M0 23V-10M-17 -11H16V3H-17Z', '#ffffdc', '#6b7851', 2);
          path('M-13 -6H10M-8 -2H6', null, '#617658', 1);
        },
        rand(0.6) - 0.3,
      );
  }
  box(0, 176, W, 101, G(176, 277, '#76b1b300', '#9fcdc784', '#659fa9'));
  basket(124, 89, 0.98);
  basket(824, 111, 0.89);
  for (const side of [0, 1])
    at(
      side * W,
      0,
      side ? -1 : 1,
      () => {
        for (const [x, y, scale, a] of [
          [0, 266, 1.3, 0.83],
          [17, 255, 1.47 - side * 0.13, 0.14],
          [87, 273, 1.22, 0.9 + side * 0.19],
          [65, 269, 1.01, -0.4],
          [22, 269, 0.9, -0.85],
        ])
          broadLeaf(x, y, scale, a);
        at(
          93,
          254,
          1,
          () => {
            path('M0 0Q23 -23 11 -60M16 -40Q20 -51 34 -51M13 -30Q7 -45 -5 -42', null, '#356847', 3);
            blossom(13, -58, 0.9, -0.25);
            blossom(33, -51, 0.78, 0.81);
            blossom(-4, -42, 0.69, -1);
          },
          side ? -0.19 : 0.21,
        );
      },
      0,
      1,
    );
}

function roofs() {
  for (let x = -80; x < W; x += 75 + rand(41))
    at(
      x,
      208 + rand(34),
      0.6 + rand(0.42),
      () => {
        box(-70, -2, 145, 78, '#e4915f');
        box(-56, -72, 17, 45, '#ac5a4d');
        box(-59, -76, 23, 8, '#894757');
        box(-56, -67, 5, 29, '#ffca74');
        path('M-77 2L-45 -45L39 -45L77 2Z', G(-45, 2, '#b54f48', '#863e54'), '#9f4850', 2);
        path('M-76 1L-46 -46L39 -46L18 -42L-43 -42Z M-36 -38H-17L-42 -34Z M-46 -18H-13L-26 -15Z', '#ffa451');
        path('M-18 2L27 -50L70 2V69H-18Z', '#ffbe70');
        path('M-24 3L27 -53L76 2', null, '#944653', 5);
        path('M-25 0L27 -56L77 -2', null, '#ffde92', 2);
        oval(27, -15, 8, 10, '#954e55', '#fff6a8', 3);
        for (let i = -60; i < 60; i += 28) {
          box(i, 10, 15, 25, '#99515d', '#ffda88', 2);
          box(i + 2, 12, 10, 21, rand() < 0.5 ? '#ffde89' : '#bd7158');
          box(i + 6, 10, 2, 23, '#99515d');
          box(i, 19, 14, 2, '#99515d');
        }
      },
      rand(0.11) - 0.055,
    );
}

function bean(x: number, y: number, s: number, angle: number) {
  at(
    x,
    y,
    s,
    () => {
      path(
        'M3 -6L3 2C16 7 12 18 16 25Q26 51 5 70L4 78L0 68Q8 40 -5 21Q-11 8 -2 2L-3 -9Z',
        G(5, 66, '#dcea54', '#89b826', '#66943d'),
        '#526a30',
        2,
      );
      path('M-2 5Q6 10 2 19Q12 22 8 32Q16 35 10 46Q16 48 5 65Q8 42 -4 18Z', '#4c912a');
      path('M3 7Q9 9 8 16L5 15Z M9 22Q13 26 12 31L9 29Z M12 35Q17 37 14 43L12 40Z', '#fff591');
      path('M-8 4L-3 -2L-4 -11L4 -9V0L11 6L3 3L0 9L-2 4Z', '#6c9135', '#556438', 1.4);
    },
    angle,
  );
}

function trellis() {
  path('M-73 239L36 103L-40 103L72 239 M-26 65H23M-54 132H49M-70 187H67', null, '#794436', 3.2);
  path(
    'M-48 175Q-35 174 -53 154T-26 110Q-7 90 -38 75C-65 64 -52 39 -70 46Q-82 51 -75 60Q-68 65 -66 58',
    null,
    '#52732f',
    2.6,
  );
  path('M28 93C67 99 51 51 73 65Q81 74 73 80Q67 81 68 74', null, '#52732f', 2.4);
  heart(58, 83, 0.69, -1.35, true);
  heart(-52, 60, 0.55, 1.08, false);
  for (const side of [-1, 1])
    at(
      0,
      0,
      side,
      () => {
        path('M-13 -24L-5 -25L77 219L65 221Z', '#ba773a', '#764536', 2.5);
        path('M-12 -22L-9 -22L71 219L67 220Z', '#ffdd79');
        for (let j = 20; j < 190; j += 48) {
          path(`M${j / 3 - 5} ${j + 3}l11 -4`, null, '#884738', 4.7);
          path(`M${j / 3 - 5} ${j + 4}l11 -4`, null, '#ffce67', 1.8);
        }
        path('M62 193Q92 177 48 142T38 99T10 55Q-3 40 9 21', null, '#587033', 4);
        for (let j = 0; j < 7; j++) {
          if ((side === 1 && j === 1) || (side === -1 && j === 2)) continue;
          const y = 36 + j * 26,
            x = y / 3,
            size = 0.74 + j * 0.092;
          heart(x, y, size, -1.9 + rand(0.9), j % 3 === 0);
          heart(x, y, size * 0.9, 2.38 + rand(0.49), j % 2 === 0);
          if (j % 3 === 0) blossom(x + 8, y, size, 0.52);
        }
        bean(43, side > 0 ? 90 : 112, 0.98, -0.24);
        bean(34, side > 0 ? 94 : 121, 0.85, 0.29);
      },
      0,
      1,
    );
  path('M-10 -7L9 1M-11 -2L10 6M-9 6L11 -5', null, '#693e30', 7.4);
  path('M-10 -7L9 1M-11 -2L10 6M-9 6L11 -5', null, '#ffcb69', 3.6);
}

const poles = [
  [244, 129, 0.69],
  [736, 137, 0.68],
  [91, 65, 1.1],
  [867, 86, 1.05],
];

function common() {
  box(0, 0, W, 285, G(0, 265, '#ad6078', '#ff9463', '#ffc653', '#ffed9c'));
  box(0, 0, W, 285, R(601, 163, 387, '#fff5ac', '#ffdc5daf', '#ffb44300'));
  for (const [x, y, s] of [
    [92, 42, 0.96],
    [812, 42, 1.15],
    [328, 122, 0.86],
    [577, 171, 1.45],
    [32, 166, 1.2],
  ])
    at(x, y, s, () => {
      path(
        'M-174 1L-125 -4Q-104 -11 -80 -10Q-65 -25 -43 -21Q-22 -52 6 -34Q14 -29 17 -23Q38 -32 57 -12Q84 -12 88 -7L160 -2L64 2L81 6L-66 7L-43 3Z',
        G(-37, 5, '#ffdb86', '#ffb069', '#eb8465'),
      );
      path(
        'M-131 0L-99 -5L-116 -1L-65 -2Z M-80 -10Q-64 -26 -43 -21Q-20 -50 4 -35Q-22 -42 -40 -16Q-63 -22 -80 -10Z M34 -11L49 -13L77 -7Z M-169 13L-55 10L-95 15ZM42 13L152 8L122 12Z',
        '#ffe59c',
      );
    });
  dot(600, 171, 70, G(101, 205, '#fffcb1', '#ffe97c'));
  path(
    'M468 145L590 142L566 147ZM622 129L733 123L646 131ZM566 168L665 158L704 165L744 165L692 172Z',
    '#ffb354',
  );
  path('M397 138L548 136L517 139ZM626 152L715 150L702 153ZM496 153L566 151L513 155Z', '#fff4a1');
  for (let x = -90; x < W + 120; x += 57) oval(x, 247, 98, 55 + rand(33), '#e8995b');
  roofs();
  box(0, 70, W, 211, G(70, 273, '#ffce7600', '#ffc57742', '#ffca7c9c'));
  box(0, 46, W, 240, R(600, 158, 199, '#ffea6a33', '#ffca4e46', '#ff9e4900'));
  for (let x = -40; x < W + 45; x += 22)
    dot(x, 261 + rand(19), 27 + rand(22), rand() > 0.5 ? '#a3ae41' : '#c8c348');
  path('M91 63L244 130M867 87L736 137', null, '#845432', 7);
  path('M91 61L244 128M867 85L736 135', null, '#ffda7a', 3);
  for (const [x, y, s] of poles)
    at(x, y, s, () => {
      if (s < 1) c.globalAlpha = 0.77;
      trellis();
    });
}

function stands(wet: boolean) {
  resetSeed(9501);
  for (let x = -15; x < W + 30; x += 17) {
    heart(x, 264 + rand(12), 0.56 + rand(0.54), 2.4 + rand(1.45), !wet && rand() > 0.5);
  }
  const edge = '#423043';
  const shells = ['#a5c85c', '#df773b', '#88b6b9', '#db5f43', '#be7298', '#6ba857', '#efb83e'];
  for (let j = 0; j < 4; j++) {
    const y = 278 + 24 * j,
      s = 0.63 + j * 0.09;
    box(0, y - 7, W, 26, G(y - 4, y + 19, '#57384b', '#e6a264'));
    for (let x = -9; x < W + 13; x += 24 * s)
      at(
        x,
        y + rand(6),
        s,
        () => {
          const shell = shells[Math.floor(rand(shells.length))];
          const tall = rand() < 0.31;
          path('M-3 -4L-10 -18M4 -4L11 -19', null, edge, 2.1);
          if (!tall) {
            dot(-10, -18, 2.5, edge);
            dot(11, -19, 2.5, edge);
          }
          oval(0, 0, 13, 11, shell, edge, 1.8);
          path('M-10 -4Q-7 -10 0 -8L-9 -2Z', '#fff9ba94');
          for (const side of [-1, 1]) {
            const ex = side * (tall ? 10 : 5.3),
              ey = tall ? -18 : -5;
            dot(ex, ey, 5.4, '#fff9dd', edge, 1.6);
            oval(ex - 1, ey - 1, 2.1, 3, edge);
          }
          if (rand() < 0.4) oval(0, 4, 4.1, 3.2, edge);
          else path('M-7 1Q-1 6 7 1Q0 10 -7 1', edge);
        },
        rand(0.52) - 0.26,
      );
    box(0, y + 8, W, 6, '#9c694b', edge, 1.5);
    box(0, y + 8, W, 1.5, '#ffd485');
  }
  for (const [x, y, angle] of [
    [164, 335, 0.09],
    [274, 307, -0.12],
    [431, 345, -0.09],
    [531, 301, 0.16],
    [676, 329, -0.08],
    [824, 304, 0.1],
  ])
    at(
      x,
      y,
      1,
      () => {
        path('M-17 9L-21 -6M17 9L21 -6', null, edge, 4);
        path(
          'M-30 3L-25 -13Q-6 -7 25 -13L30 3L22 7L19 -3Q0 0 -19 -3L-23 7Z',
          x < 480 ? '#009b9c' : '#d64340',
          ink,
          1.5,
        );
        for (let i = -2; i <= 2; i++) box(i * 10 - 2, -9 - (i * i) / 2, 4.5, 8, white);
      },
      angle,
    );
  for (const [x, label, tilt] of [
    [175, 'DIG IN!', -0.11],
    [367, 'GOAL?', -0.06],
    [739, wet ? 'GO SLUGS!' : 'BEANS!', 0.1],
  ] as const)
    at(
      x,
      287,
      1,
      () => {
        box(-3, 0, 6, 29, '#b77e44', ink, 1.5);
        box(-42, -15, 84, 29, '#ffe8a0', ink, 2);
        text(label, 0, 0, 18, x < 480 ? '#095553' : '#982831', 76, null, 1, 0.13);
      },
      tilt,
    );
  box(0, 357, W, 37, '#334753');
  const ads = [
    ['WORM FM', '#d86a43', '#ffe6af'],
    ['TURF & SON', '#235463', '#f1e5c5'],
    ['SLUG EXPRESS', '#efc457', '#284963'],
    ['DORIS’S MARROWS', '#773049', '#ffe2b3'],
    ['PEA SHOOT!', '#c6e7a7', '#2a653b'],
    ['WORM FM', '#d86a43', '#ffe6af'],
  ];
  ads.forEach(([label, bg, fg], i) => {
    const x = 160 * i;
    box(x + 1, 361, 158, 29, bg);
    box(x + 1, 361, 158, 2, '#fff9');
    text(label, x + 80, 376, 18, fg, 141, fg, 0.5, 0.13, i === 3 ? 'Georgia,serif' : undefined);
  });
  box(0, 228, W, 166, G(228, 394, '#43556500', wet ? '#3857759e' : '#6349578f', '#495d70a6', '#43696873'));
}

const streamers: HTMLCanvasElement[][] = [[], []];

function streamer(side: number, frame: number) {
  return (streamers[side][frame] ??= layer(86, 44, () => {
    const a = (frame * Math.PI) / 8;
    const crest = 8 + Math.round(9 * Math.sin(a));
    const trough = 20 + Math.round(8 * Math.sin(a - 2));
    const tip = 14 + Math.round(7 * Math.sin(a - 3.6));
    const edge = `M3 14C28 ${crest} 53 ${trough} 83 ${tip}`;
    const fold = `${edge}L70 ${tip + 8}L83 ${tip + 16}C53 ${trough + 16} 28 ${crest + 16} 3 30Z`;
    const silk = side ? G(7, 36, '#ff8642', '#e73d2b', '#a92e36') : G(7, 36, '#65d8c1', '#008f96', '#126276');
    const ribbon = path(fold, silk);
    clip(ribbon, () => {
      path(edge, null, '#ffdf89', 6);
      path('M41 6H61L56 41H48Z', '#ffe496');
    });
    path(fold, null, '#733e39', 1.6);
    path('M4 14L10 15L13 27L4 30Z', '#542b4a6b');
    oval(5, 22, 4.5, 8, '#ffd556', '#784038', 1.5);
  }));
}

const leaves: HTMLCanvasElement[] = [];

function windfall(tick: number, wind: number) {
  const dir = wind < 0 ? -1 : 1;
  for (const [x, y, scale] of poles)
    at(
      x,
      y,
      dir * scale,
      () => {
        c.drawImage(streamer(x > 480 ? 1 : 0, Math.floor(tick / 3 + x) % 16), -5, -22);
      },
      wind ? 0 : 1.25,
      scale,
    );
  if (!wind) return;
  for (let i = 0; i < 12; i++) {
    const phase = tick * 0.063 + i * 47;
    const x = ((i * 277 + tick * (1.9 + (i % 5) * 0.42)) % 1010) - 25;
    const y = ((i * 137 + tick * 0.57) % 305) - 27 + 11 * Math.sin(phase * 0.47);
    const color = i % 3;
    const leaf = (leaves[color] ??= layer(78, 16, () => {
      if (color === 1) path('M1 3Q24 10 53 6Q28 13 1 3M25 12L50 10L39 13Z', '#ffffcd99');
      path('M54 9Q62 9 65 5Q71 1 77 4Q71 15 63 10Z', ['#b08421', '#bf4d25', '#718836'][color]);
      path('M62 9L69 6L75 5L66 9Z', '#ffdb65');
    }));
    at(
      dir > 0 ? x : W - x,
      y,
      dir * (0.55 + (i % 4) * 0.15),
      () => c.drawImage(leaf, -65, -8),
      Math.sin(phase) * (color === 1 ? 0.18 : 0.65),
      Math.cos(phase * 1.36),
    );
  }
}

export function weather(arena: number, tick: number, wind: number): void {
  if (arena === 2) windfall(tick, wind);
  if (arena !== 1) return;
  c.save();
  for (let band = 0; band < 2; band++) {
    c.beginPath();
    for (let i = 0; i < 106; i++) {
      const y = ((i * i * 23 + 11 * i + tick * (4.7 + band * 2.2)) % 219) - 18;
      const x = ((i * 337 + band * 325) % W) - y * 0.16;
      if ((x < 212 || x > 747) && (y > 48 || (x > 66 && x < 897))) continue;
      c.moveTo(x, y);
      c.lineTo(x - 1.6 - band, y + 10 + band * 6);
    }
    c.lineWidth = 1 + band * 0.4;
    c.strokeStyle = band ? '#efffff94' : '#eefaff66';
    c.stroke();
  }
  c.restore();
}
