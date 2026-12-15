import { PI, white, rand, at, G, path, poly, star } from './pen';
export function streaks(x: number, y: number, s: number, angle: number) {
  at(
    x,
    y,
    s,
    () => {
      path(
        'M-217 -37 Q-101 5 8 -37 L15 29 Q-114 44 -217 -37Z',
        G(-38, 38, '#fff9', '#fff', '#ffee58', '#ffac1a'),
      );
      path('M-147 9 Q-63 33 0 16 L-16 34 L-65 44 L-42 38 Q-76 41 -103 35 L-89 33Z', '#fff37c');
      path('M-163 -34 Q-75 -10 -9 -31 Q-56 -7 -163 -34Z M-143 29 L-73 48 L-120 40Z', white);
      path('M-183 -4 L-139 12 L-173 5Z M-212 -47 L-156 -35 L-181 -36Z', '#fff47b');
    },
    angle,
  );
}
export function pop(x: number, y: number, s: number) {
  at(
    x,
    y,
    s,
    () => {
      let p = [];
      for (let i = 0; i < 24; i++) {
        let a = (i * PI) / 12,
          r = i % 2 ? 23 : 43 + rand(31);
        p.push(r * Math.cos(a), r * Math.sin(a));
      }
      poly(p, '#ffdc12', '#fa7b12', 2);
      star(0, 0, 51, 9, 0.39, white);
    },
    -0.1,
  );
}
export function turf(x: number, y: number, s: number, flip = 1) {
  at(
    x,
    y,
    flip * s,
    () => {
      path(
        'M4 0 Q-62 -49 -113 -37 Q-75 -55 -17 -21 L-33 -33 Q-6 -26 4 0 M-3 2 Q-65 -17 -124 8 L-87 1 L-90 6 Q-45 -1 -3 2Z',
        '#fbffa5',
      );
      for (let j = 0; j < 13; j++)
        at(
          -18 - rand(124),
          -rand(57),
          0.42 + rand(),
          () => path('M0 0L-6 -17L4 -9L6 -18L8 -6Z', j % 2 ? '#a0cf16' : '#409143', '#304321', 1.4),
          rand(4),
        );
    },
    0,
    s,
  );
}
