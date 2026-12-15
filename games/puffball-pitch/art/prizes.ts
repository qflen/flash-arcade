import { at, blue, box, c, clip, dot, G, golden, ink, oval, path, PI, poly, star, white } from './pen';

export function boost(x: number, y: number, id: number, s = 1) {
  at(
    x,
    y,
    s,
    () => {
      const color = ['', '#fa7512', '#1770e0', '#389213'][id];
      const badge: number[] = [];
      for (let j = 0; j < 6; j++) badge.push(Math.sin((j * PI) / 3) * 20, Math.cos((j * PI) / 3) * 20);
      poly(badge, golden, ink, 4);
      at(0, 0, 0.86, () => poly(badge, G(-17, 17, color, '#2d2141', color), white, 1.4));
      if (id === 1) {
        path('M-10 -9H1V-4L11 0L12 6L-9 7Z', G(-9, 7, '#ffffbf', '#ffad13'), ink, 1.5);
        path('M-8 5H9M-8 -6H-1M-4 5V9M6 5V9', null, white, 2);
      } else if (id === 2) {
        path('M0 -13H10L3 -3H10L-7 14L-3 3H-11Z', '#ffe424', white, 1.7);
      } else {
        path('M-8 8L-1 10L8 5L-8 1L7 -3L-7 -7L4 -11', null, '#e2ffae', 2.6);
      }
      path('M-15 -7L-9 -14L-8 -9L-5 -13Z', white);
    },
    -0.14,
  );
}

export function can(x: number, y: number, s: number, glints = true) {
  at(
    x,
    y,
    s,
    () => {
      const brass = G(-50, 34, '#fff7a1', '#f4aa0a', '#ffef61', '#e68605', '#995305');
      path('M-25 -8 C-38 -58 30 -60 21 -13 M23 -9 C63 -45 58 22 24 17', null, ink, 11);
      path('M-25 -8 C-38 -58 30 -60 21 -13 M23 -9 C63 -45 58 22 24 17', null, brass, 6);
      path('M-16 25L-63 -15L-54 -23L-20 1Z', brass, ink, 3);
      at(
        -60,
        -19,
        1,
        () => {
          box(-8, -9, 14, 20, brass, ink, 2);
          oval(-7, 1, 7, 16, brass, ink, 3);
          for (let j of [-7, 1, 9]) dot(-8, j, 1.5, ink);
        },
        -0.84,
      );
      path('M-30 -18H30L35 25Q6 36 -32 26Z', brass, ink, 4);
      oval(0, -17, 31, 6, '#8e4c17', ink, 3);
      path('M-26 -7L-19 -5L-20 24L-25 22Z M-20 -15L25 -16Q-2 -10 -20 -15Z', white);
      star(6, 7, 16, 5, 0.55, '#fff680', '#ac591b', 2);
      box(-16, 30, 35, 8, brass, ink, 2);
      box(-29, 38, 62, 13, '#472339', ink, 2, 2);
      box(-16, 41, 34, 7, golden);
      if (glints)
        for (const [dx, dy] of [
          [-30, -22],
          [35, 15],
          [20, -37],
        ])
          star(dx, dy, 8, 4, 0.18, white);
    },
    -0.12,
  );
}

export function medal(i: number, won: boolean, glints = true) {
  if (i === 5) {
    if (!won) c.filter = 'grayscale(1) brightness(.62)';
    can(6, 0, 0.86, glints);
    return;
  }
  for (const d of [-1, 1])
    at(
      0,
      0,
      d,
      () => {
        path('M0 11L12 -39L42 -34L15 15Z', i % 2 ? '#c1262b' : '#2368a7', ink, 3);
        path('M7 -4L20 -36L26 -35L11 1Z', white);
      },
      0,
      1,
    );
  const metal = won
    ? ['#fff4ad', '#fe9c0a', '#ffe15c', '#a96615']
    : ['#9695a2', '#4f5c69', '#666d77', '#383c49'];
  dot(0, 13, 36, G(-23, 48, ...metal), ink, 3);
  dot(0, 13, 29, null, won ? '#925223' : ink, 2);
  clip(dot(0, 13, 27), () => {
    if (!won) box(-26, -15, 52, 55, '#303544');
    const f = won ? '#b36011' : '#68788b';
    if (i === 0) star(0, 13, 24, 5, 0.57, f);
    if (i === 1) path('M0 33Q-25 27 -18 5L-9 14L-2 -9L6 12L20 1Q23 25 0 33Z', f);
    if (i === 2) path('M-20 0L-17 18Q-14 29 0 35Q17 26 18 15L19 0L0 -7Z M-10 11L-5 7L0 13L9 4L12 8L0 22Z', f);
    if (i === 3) path('M0 -9L-19 16H-5L-12 35L21 7H4L14 -9Z', f);
    if (i === 4) {
      dot(0, 13, 21, null, f, 4);
      oval(0, 13, 9, 21, null, f, 3);
      path('M-20 14H20M-17 3H17M-17 23H17', null, f, 3);
    }
  });
  if (won && glints) star(-21, -10, 12, 4, 0.2, white, blue, 0.45);
}
