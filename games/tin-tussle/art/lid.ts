import { at, c, chrome, clip, crimp, cream, deep, dot, ink, line, path, R, rect, red, resetSeed, rnd, screen, screw, shade, star, v, wear } from './pen';
import { letters, lettersWidth } from './letters';

/** A rag rug in oatmeal and grey-green, so both toy paints read against it. */
export function rug() {
  rect(-40, -40, 1040, 680, R(446, 317, 700, '#e0cfa8', '#d6c39a', '#a2937a', '#6d6152'));
  const weave = (() => {
    c.save();
    const p = c.createPattern(
      (() => {
        const cv = document.createElement('canvas');
        cv.width = 96;
        cv.height = 96;
        const g = cv.getContext('2d')!;
        g.fillStyle = '#d9c9a8';
        g.fillRect(0, 0, 96, 96);
        for (let i = 0; i < 96; i += 4) {
          g.fillStyle = '#c9b791';
          g.fillRect(0, i, 96, 2);
          g.fillStyle = '#e6d8ba';
          g.fillRect(0, i + 2, 96, 1);
          g.fillStyle = '#c9b791';
          g.fillRect(i, 0, 2, 96);
          g.fillStyle = '#e6d8ba';
          g.fillRect(i + 2, 0, 1, 96);
        }
        for (let i = 0; i < 240; i++) {
          g.fillStyle = i % 6 === 0 ? '#efe3c6' : '#b2a184';
          g.fillRect((i * 37) % 96, (i * 59) % 96, 3, 1.2);
        }
        g.fillStyle = '#b8a684';
        g.fillRect(0, 30, 96, 4);
        g.fillRect(0, 70, 96, 3);
        return cv;
      })(),
      'repeat',
    )!;
    c.fillStyle = p;
    c.fillRect(-40, -40, 1040, 680);
    c.restore();
  })();
  void weave;
  rect(-40, -40, 1040, 680, R(446, 317, 700, '#fff6d800', '#fff6d800', '#5a4a3260'));
}

function wrapper() {
  const p = c.createPattern(
    (() => {
      const cv = document.createElement('canvas');
      cv.width = 96;
      cv.height = 96;
      const g = cv.getContext('2d')!;
      g.fillStyle = '#e8d9b2';
      g.fillRect(0, 0, 96, 96);
      g.strokeStyle = '#c8b489';
      g.lineWidth = 2;
      for (let i = -96; i < 192; i += 18) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 96, 96);
        g.stroke();
      }
      for (let i = 0; i < 200; i++) {
        g.fillStyle = i % 4 ? '#d9c69b' : '#f4e8c6';
        g.fillRect((i * 29) % 96, (i * 71) % 96, 2, 1.6);
      }
      return cv;
    })(),
    'repeat',
  )!;
  rect(-20, -20, 1000, 640, p);
}

/** Enamelled lid with a crimped rim, printed wrapper and worn corners. */
export function lidBox(draw: () => void) {
  rug();
  shade(18, 4, 13, '#1b171fb8', () => rect(23, 19, 914, 561, v(19, 561, ...chrome), 30, ink, 3.5));
  rect(22, 14, 914, 561, v(14, 561, '#f0c977', '#9d5230', '#6f1e1c', '#e0aa4a'), 32, ink, 2.6);
  rect(26, 18, 906, 553, v(18, 553, '#f4673d', [0.03, '#cf3322'], [0.5, '#b4251e'], [0.94, '#c93a1d'], '#f2863f'), 29, '#5f2419', 2);
  rect(38, 30, 882, 529, null, 20, '#f8dda0', 3);
  rect(44, 36, 870, 517, null, 17, '#8d2a1c', 1.6);
  clip(rect(44, 36, 870, 517, null, 17), () => {
    wrapper();
    screen(-20, -20, 1100, 680, '#a98a4c33', 4);
    draw();
    for (let i = 0; i < 700; i++) {
      const x = rnd(-10, 970);
      const y = rnd(-10, 610);
      dot(x, y, rnd(0.5, 1.6), rnd() < 0.5 ? '#fff6d34a' : '#6b4a3338');
    }
  });
  rect(44, 36, 870, 517, null, 17, '#6f2a1c', 1.8);
  for (const [x, y] of [
    [36, 29],
    [924, 29],
    [36, 557],
    [924, 557],
  ])
    screw(x, y, 6);
  clip(rect(22, 13, 914, 563, null, 32), () => {
    crimp(24, 15, 906, 8);
    crimp(24, 559, 906, 8);
    line('M30 33 H928 M30 558 H928', '#ffd9a2aa', 1.4);
    wear(24, 14, 908, 560, 2400, '#fffbe8a8', '#2a101410');
    for (const x of [23, 924]) wear(x, 40, 6, 500, 200);
    path('M70 17 L231 17 L71 563 L22 559 L22 196Z M265 17 L310 17 L139 563 L102 563Z', '#fffdf00e');
  });
  rect(-20, -20, 1000, 640, R(446, 300, 620, '#7c5a2400', '#7c5a2400', '#33240f3d'));
}

/** Litho landscape: flat plates and halftone steps, no smooth digital sky. */
export function backdrop() {
  rect(45, 36, 870, 520, '#f2e5bd');
  rect(45, 36, 870, 210, '#8ec6c0');
  screen(45, 120, 870, 74, '#5fa9a680', 4);
  rect(45, 246, 870, 76, '#c9d9b4');
  screen(45, 300, 870, 26, '#9dbb8f88', 4);
  rect(45, 322, 870, 48, '#e6c48a');
  rect(45, 370, 870, 186, '#d9a25f');
  rect(45, 468, 870, 88, '#bd7f45');
  screen(45, 432, 870, 42, '#a9683a66', 5);
  for (let i = 0; i < 22; i++) {
    const y = rnd(190, 400);
    at(rnd(45, 760), y, 1, -0.06, () =>
      path(`M0 0 l${rnd(70, 340)} -12 L0 ${rnd(1, 7)}Z`, rnd() < 0.5 ? '#fffce4a0' : '#9b7a4a44'),
    );
  }
  for (let i = 0; i < 6; i++) {
    const x = rnd(60, 880);
    const y = rnd(196, 250);
    star(x, y, rnd(4, 8), '#fffce8a8', null, 1, 0.4, 4, 0.25);
  }
}

export function cloud(x: number, y: number, s: number, col = '#f7efd2') {
  at(x, y, s, 0, () => {
    const body =
      'M-8 78 Q-6 49 21 54 Q11 27 51 31 C53 -1 108 -16 130 24 Q157 7 167 48 Q192 39 201 69 Q236 58 246 86 L-7 93Z';
    path(body, '#8a6b3f55');
    at(1, -3, 1, 0, () => {
      path(body, col, '#b08a5580', 1.4);
      path('M14 80 Q26 66 45 69 Q59 49 79 66 Q108 47 134 69 Q165 60 184 78 L215 84 H14Z', '#b7936150');
      screen(10, 60, 214, 26, '#a67f4e55', 4);
    });
  });
}

export function logo(x: number, y: number, h = 96, room = 700) {
  resetSeed(4417);
  const track = 14;
  const natural = lettersWidth('TIN TUSSLE', h, { track });
  if (natural > room) h *= room / natural;
  const width = lettersWidth('TIN TUSSLE', h, { track });
  at(x, y, 1, -0.028, () => {
    c.save();
    c.translate(width / 2, 0);
    letters('TIN TUSSLE', -width / 2, 0, h, { col: red, key: cream, weight: 700, track: 12, arc: 5, plate: [1.6, 2, '#1f4a63'] });
    c.restore();
    for (let i = 0; i < 70; i++) {
      const px = rnd(0, width);
      const py = rnd(-4, h + 2);
      dot(px, py, rnd(0.4, 1.4), rnd() < 0.6 ? '#fff5c9bb' : '#7d221c88');
    }
  });
  return width;
}

/** The studio mark, as printed on the box: a little plate with a number and a key. */
export function badge(x: number, y: number, s = 1) {
  at(x, y, s, -0.02, () => {
    path('M-62 -26 L62 -26 L70 0 L62 26 L-62 26 L-70 0Z', '#22394a', ink, 2);
    path('M-57 -21 L57 -21 L63 0 L57 21 L-57 21 L-63 0Z', '#efdfb6', null, 0);
    clip(new Path2D('M-57 -21 L57 -21 L63 0 L57 21 L-57 21 L-63 0Z'), () => {
      dot(-32, 0, 16, red);
      letters('7', -40, -12, 26, { col: cream, key: null, weight: 22, track: 0 });
      letters('PENNYCOIL', -8, -10, 10, { col: '#22394a', track: 4, weight: 26 });
      line('M-8 3 H52', '#22394a66', 1);
      letters('WORKS', -8, 5, 10, { col: '#22394a', track: 9, weight: 26 });
    });
    wear(-57, -21, 114, 42, 26);
  });
}

export function sticker(x: number, y: number, s = 1, a = -0.1) {
  at(x, y, s, a, () => {
    star(0, 0, 44, '#f2e7c6', '#2a4a3a', 2.4, 0.3, 14, 0.86);
    star(0, 0, 38, null, '#c0492f88', 1.2, 0.3, 14, 0.86);
    const wind = lettersWidth('WIND-UP', 12, { track: 3 });
    letters('WIND-UP', -wind / 2, -16, 12, { col: '#2a4a3a', track: 3, weight: 24 });
    const action = lettersWidth('ACTION!', 14, { track: 2 });
    letters('ACTION!', -action / 2, 4, 14, { col: '#c0492f', track: 2, weight: 24 });
  });
}

/** A pressed tin plate, the shop's one red action. */
export function pressed(x: number, y: number, w: number, h: number, label: string, size = 26, lit = true, ink2 = red) {
  const a = -w / 2;
  const b = -h / 2;
  at(x, y, 1, 0, () => {
  shade(5, 2, 4, '#3a181d99', () => rect(a - 3, b - 1, w + 6, h + 8, v(b - 1, h + 9, ...chrome), 5, ink, 2));
  rect(a, b + 3, w, h, '#7c2019', 5, ink, 1.6);
  rect(a, b, w, h, v(b, h, lit ? '#ea845a' : '#8e8f7e', lit ? ink2 : '#5d5f55', lit ? '#9c1d17' : '#3f4239'), 5, ink, 2.2);
  rect(a + 3, b + 3, w - 6, h * 0.42, '#ffffff26', 3);
  crimp(a + 4, b + h - 6, w - 8, 7);
    let type = Math.min(h * 0.46, size);
    const track = Math.max(6, Math.round(type * 0.34));
    const room = w - 40;
    const wide = lettersWidth(label, type, { track });
    if (wide > room) type *= room / wide;
    const total = lettersWidth(label, type, { track });
    letters(label, -total / 2, b + (h - type) / 2 + type * 0.1, type, {
      col: lit ? '#fff2cc' : '#dedcbf',
      key: null,
      track,
      weight: 26,
    });
    wear(a, b, w, h, 22);
  });
}

/** Square tin toggle with a printed legend. */
export function toggle(x: number, y: number, size: number, draw: () => void) {
  rect(x - size / 2, y - size / 2, size, size, v(-size / 2, size, '#c9c2ab', '#8e8a7c', '#6a675d'), 2, ink, 2);
  rect(x - size / 2 + 3, y - size / 2 + 3, size - 6, size - 6, null, 1, '#f4e9c9', 1);
  at(x, y, 1, 0, draw);
  wear(x - size / 2, y - size / 2, size, size, 10);
}

/** One flip drum, drawn about its own centre. */
export function drum(ch: string, x: number, y: number, w: number, h: number) {
  const cap = h * 0.6;
  const wide = lettersWidth(ch, cap, { track: 0 });
  at(x, y, 1, 0, () => {
    rect(-w / 2, -h / 2, w, h, v(-h / 2, h, '#8d6134', '#edd094', '#fffbe0', '#fdefc8', '#e2c286', '#946a38'), 3);
    letters(ch, -wide / 2, -cap / 2, cap, { col: deep, key: null, track: 0, weight: 700 });
    rect(-w / 2, -h * 0.26, w, h * 0.04, '#ffffff3a');
    rect(-w / 2, h * 0.01, w, h * 0.016, '#7a3a2438');
    wear(-w / 2, -h / 2, w, h, 6);
  });
}

/** Flip drums: the party code, and the score. */
export function reels(code: string, y: number, size = 56) {
  const w = code.length * (size + 3);
  at(480, y, 1, 0, () => {
    shade(4, 2, 4, '#502118b8', () => rect(-w / 2 - 14, -size * 0.9, w + 28, size * 1.8, v(0, size * 1.8, ...chrome), 8, ink, 2.6));
    rect(-w / 2 - 8, -size * 0.78, w + 16, size * 1.56, ink, 5, '#e8c77d', 1.4);
    Array.from(code).forEach((ch, i) => {
      drum(ch, -w / 2 + size / 2 + 1 + i * (size + 3), 0, size, size * 1.36);
    });
  });
}

/** The rewind dial: a real instrument, and it never predicts anything. */
export function dial(time: string) {
  at(480, 232, 1, 0, () => {
    const d = 'M-158 6 Q0 -96 158 6 L124 76 H-124Z';
    shade(6, 2, 5, '#22213096', () => path(d, v(-56, 140, ...chrome), ink, 3.4));
    at(0, 4, 0.92, 0, () => path(d, v(-48, 112, '#b07a42', '#f6e9c2', '#fdf3d6', '#e5b470'), ink, 3.4), 0.88);
    for (let i = -10; i <= 10; i++)
      at(0, 202, 1, i * 0.056, () => {
        rect(-1, -236, i % 5 ? 2 : 4, i % 5 ? 10 : 20, i === 10 ? red : deep, 0);
      });
    at(0, 66, 1, 1.05, () => {
      path('M-5 11 L0 -116 L5 11Z', '#b6372a', '#6a161b', 1.6);
      screw(0, 0, 9);
    });
    letters(time, -lettersWidth(time, 46) / 2, -14, 46, { col: deep, key: '#fdf3d6', weight: 18, track: 8 });
    for (const x of [-136, 136]) screw(x, 12, 5);
    wear(-120, -30, 240, 90, 40);
  });
}

export function crown(x: number, y: number, s = 1, a = 0.25) {
  at(x, y, s, a, () => {
    path('M-35 12 L-49 -30 L-19 -14 L-3 -43 L16 -13 L45 -34 L35 12Z', v(-39, 56, '#fff5b8', '#f2c85e', '#b8862f', '#6f451c'), ink, 3.4);
    for (const [px, py] of [
      [-49, -30],
      [-3, -43],
      [45, -34],
    ])
      dot(px, py, 5, '#ffe97a', ink, 2);
    rect(-37, 4, 74, 11, v(4, 11, '#ffe9a0', '#d9a340'), 3, ink, 3);
    star(-2, -9, 10, red, ink, 2);
    wear(-40, -34, 80, 46, 18);
  });
}

export { cream, ink, red };
